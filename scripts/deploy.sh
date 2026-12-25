#!/usr/bin/env bash
# Stack City deploy. Run on the server, inside the checkout (normally /opt/projects/stack-city).
#
#   scripts/deploy.sh             pull main, build, swap dist/, health check
#   scripts/deploy.sh --force     rebuild and swap even if main has not moved
#   scripts/deploy.sh --rollback  put the previous build (dist.previous/) back
#
# Caddy serves dist/ (Vite's outDir) directly as static files. A deploy never reloads Caddy.
# Log, lock and commit records live next to the checkout, e.g. /opt/projects/deploy-stack-city.*
set -euo pipefail
umask 022
export LC_ALL=C

SELF=$(readlink -f -- "${BASH_SOURCE[0]}")
REPO=$(cd -P -- "$(dirname -- "$SELF")/.." && pwd)
PARENT=$(dirname -- "$REPO")
BRANCH=main
SITE_URL=${STACK_CITY_URL:-https://game.bhosdike.tech/}

LIVE=$REPO/dist           # Caddy root
PREV=$REPO/dist.previous  # rollback target
NEXT=$REPO/dist.next      # new build, not served
HOLD=$REPO/dist.hold      # old rollback target, kept until the new build passes
SWAP=$REPO/dist.swap

LOG=$PARENT/deploy-stack-city.log
LOCK=$PARENT/deploy-stack-city.lock
LAST_GOOD=$PARENT/deploy-stack-city.last-good      # commit in dist/, verified
PREV_COMMIT=$PARENT/deploy-stack-city.previous     # commit in dist.previous/

usage() { sed -n '4,6s/^# *//p' "$SELF"; }

mode=deploy force=
for arg in "$@"; do
    case $arg in
        --rollback) mode=rollback ;;
        --force) force=1 ;;
        -h | --help) usage; exit 0 ;;
        *) usage >&2; exit 2 ;;
    esac
done

# The first run opens the log and takes the lock. A re-exec after git pull inherits both.
if [[ -z ${STACK_CITY_DEPLOY_CHILD:-} ]]; then
    exec > >(tee -a "$LOG") 2>&1
    exec 9>>"$LOCK"
    if ! flock -n 9; then
        echo "Another deploy is running (lock: $LOCK)" >&2
        exit 1
    fi
fi

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
die() { log "ERROR: $*"; exit 1; }
record() { printf '%s\n' "$2" >"$1.tmp" && mv -f -- "$1.tmp" "$1"; }
recorded() { cat -- "$1" 2>/dev/null || true; }

TMP=$(mktemp -d)
trap 'rm -rf -- "$TMP" "$NEXT" "$SWAP"' EXIT

# Exchange two directories. One rename syscall where mv supports --exchange (coreutils 9.5+),
# otherwise three renames with a gap of microseconds.
swap() {
    if mv -T --exchange -- "$1" "$2" 2>/dev/null; then return 0; fi
    rm -rf -- "$SWAP"
    mv -- "$1" "$SWAP"
    mv -- "$2" "$1"
    mv -- "$SWAP" "$2"
}

# Name of the single file in $1/assets matching $2.
asset() {
    # shellcheck disable=SC2206 # $2 is a glob on purpose
    local found=("$1"/assets/$2)
    if [[ ${#found[@]} != 1 || ! -f ${found[0]} ]]; then
        log "Expected exactly one assets/$2 in $1" >&2
        return 1
    fi
    printf '%s\n' "${found[0]##*/}"
}

# Fetch $SITE_URL$1 with certificate verification and compare it with the local file $3.
fetch() {
    local url=$SITE_URL$1 type
    if ! type=$(curl -q -fsS --max-time 20 --retry 2 --retry-delay 2 \
        -o "$TMP/body" -w '%{content_type}' -- "$url"); then
        log "FAIL $url"
        return 1
    fi
    # shellcheck disable=SC2254 # $2 is a pattern on purpose
    case ${type%%;*} in
        $2) ;;
        *) log "FAIL $url Content-Type '$type'"; return 1 ;;
    esac
    if ! cmp -s -- "$TMP/body" "$3"; then
        log "FAIL $url does not match $3"
        return 1
    fi
    log "ok   $url ($type)"
}

health() {
    local worker wasm
    worker=$(asset "$LIVE" 'worker-*.js') || return 1
    wasm=$(asset "$LIVE" 'sqlite3-*.wasm') || return 1
    fetch '' 'text/html' "$LIVE/index.html" &&
        fetch "assets/$worker" '*javascript' "$LIVE/assets/$worker" &&
        fetch "assets/$wasm" 'application/wasm' "$LIVE/assets/$wasm"
}

# Refuse a build that lacks the entry files or carries anything that should not be public.
check_build() {
    local bad
    [[ -f $1/index.html ]] || die "Build has no index.html"
    asset "$1" 'worker-*.js' >/dev/null || die "Build has no SQL worker"
    asset "$1" 'sqlite3-*.wasm' >/dev/null || die "Build has no SQLite wasm"
    bad=$(find "$1" -mindepth 1 \( -name '.*' -o -name '*.env' -o -name SHA256SUMS \
        -o -name '*.map' -o -iname '*.pdf' -o -type l \) -print -quit)
    [[ -z $bad ]] || die "Refusing to publish ${bad#"$1"/}"
}

cd "$REPO"

# A crash after HOLD was taken but before the result was known: put the rollback target back.
if [[ -d $HOLD ]]; then
    if [[ -d $PREV ]]; then rm -rf -- "$HOLD"; else mv -- "$HOLD" "$PREV"; fi
fi

if [[ $mode == rollback ]]; then
    [[ -d $PREV ]] || die "No previous build in $PREV"
    [[ -d $LIVE ]] || die "No live build in $LIVE"
    from=$(recorded "$LAST_GOOD") to=$(recorded "$PREV_COMMIT")
    log "Rollback ${from:-unknown} -> ${to:-unknown}"
    swap "$PREV" "$LIVE"
    record "$LAST_GOOD" "$to"
    record "$PREV_COMMIT" "$from"
    health || die "Rollback is live but the health check failed. Check Caddy and $LOG"
    log "Rolled back. ${to:-unknown} is live. The next deploy rebuilds main unless main is reverted."
    exit 0
fi

if [[ -z ${STACK_CITY_DEPLOY_CHILD:-} ]]; then
    branch=$(git symbolic-ref --quiet --short HEAD) || die "Checkout is not on a branch"
    [[ $branch == "$BRANCH" ]] || die "Checkout is on $branch, expected $BRANCH"
    if ! git diff --quiet || ! git diff --cached --quiet; then
        die "Checkout has local changes to tracked files"
    fi
    before=$(git hash-object -- "$SELF")
    log "Pulling $BRANCH"
    git fetch --prune origin "$BRANCH"
    git pull --ff-only origin "$BRANCH"
    if [[ $(git hash-object -- "$SELF") != "$before" ]]; then
        log "deploy.sh changed in this pull, re-running the new version"
        rm -rf -- "$TMP"
        STACK_CITY_DEPLOY_CHILD=1 exec bash "$SELF" "$@"
    fi
fi

commit=$(git rev-parse HEAD)
live=$(recorded "$LAST_GOOD")
if [[ -z $force && -d $LIVE && $commit == "$live" ]]; then
    log "$commit is already live. Nothing to do. Use --force to rebuild."
    exit 0
fi
log "Building $(git log -1 --format='%h %s')"

# Use the Node major from .nvmrc through nvm, only inside this script. nvm's default alias
# (the server's global Node) is left alone. Without nvm, node on PATH must already match.
want=$(tr -d '[:space:]' <.nvmrc)
export NVM_DIR=${NVM_DIR:-$HOME/.nvm}
if [[ -s $NVM_DIR/nvm.sh ]]; then
    set +eu # nvm.sh is not written for errexit or nounset
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh" --no-use
    nvm install "$want" && nvm use "$want"
    rc=$?
    set -eu
    ((rc == 0)) || die "nvm could not install or use Node $want"
fi
node_version=$(node --version 2>/dev/null) || die "No Node found. Install nvm, or Node $want on PATH"
[[ $node_version == "v$want".* ]] || die "Node $node_version is active, .nvmrc wants $want"
log "Using Node $node_version, npm $(npm --version)"

rm -rf -- "$NEXT"
npm ci --ignore-scripts --include=dev --engine-strict --no-audit --no-fund
npm run build -- --outDir "$NEXT" --emptyOutDir
check_build "$NEXT"

had_live=
rm -rf -- "$HOLD"
if [[ -d $PREV ]]; then mv -- "$PREV" "$HOLD"; fi
if [[ -d $LIVE ]]; then
    had_live=1
    swap "$NEXT" "$LIVE"
    mv -- "$NEXT" "$PREV"
else
    mv -- "$NEXT" "$LIVE"
fi
log "Swapped in $commit, checking $SITE_URL"

if health; then
    rm -rf -- "$HOLD"
    if [[ -n $had_live ]]; then record "$PREV_COMMIT" "${live:-unknown}"; fi
    record "$LAST_GOOD" "$commit"
    log "Deployed $commit. Rollback target: ${live:-none}"
    exit 0
fi

if [[ -z $had_live ]]; then
    if [[ -d $HOLD ]]; then mv -- "$HOLD" "$PREV"; fi
    die "Health check failed and there is no previous build. $commit is left in dist/ but not recorded as good."
fi
log "Health check failed, restoring ${live:-the previous build}"
swap "$PREV" "$LIVE"
rm -rf -- "$PREV"
if [[ -d $HOLD ]]; then mv -- "$HOLD" "$PREV"; fi
health || log "The restored build also fails the health check. Check Caddy and DNS."
die "Deploy of $commit failed and was rolled back"
