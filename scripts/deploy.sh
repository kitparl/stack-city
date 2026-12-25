#!/usr/bin/env bash
# Stack City deploy. Run on the server, inside the checkout.
#
#   scripts/deploy.sh             pull main, build, publish dist/, health check
#   scripts/deploy.sh --rollback  put the previous build back
#
# Caddy serves dist/ directly, so a deploy never reloads Caddy.
set -euo pipefail
umask 022

SELF=$(readlink -f "$0")
cd "$(dirname "$SELF")/.."
SITE_URL=${STACK_CITY_URL:-https://game.bhosdike.tech/}
STATE=$(dirname "$PWD")/deploy-stack-city # .log, .lock, .last-good (live commit), .previous

log() { echo "$(date '+%F %T') $*"; }
die() { log "ERROR: $*"; exit 1; }

case ${1:-} in
    '' | --rollback) ;;
    *) echo "Usage: deploy.sh [--rollback]" >&2; exit 2 ;;
esac

# Skipped when the script re-runs itself after a pull: log and lock are inherited.
if [[ -z ${STACK_CITY_DEPLOY_CHILD:-} ]]; then
    exec > >(tee -a "$STATE.log") 2>&1
    exec 9>"$STATE.lock"
    flock -n 9 || die "Another deploy is running"
fi

# dist.old exists only while a swap is unfinished. If a run was killed there, undo it.
restore() { rm -rf dist && mv dist.old dist; }
if [[ -d dist.old ]]; then restore; fi

# The live site must serve exactly the files in dist/.
health() {
    local file url type
    for file in dist/index.html dist/assets/worker-*.js dist/assets/sqlite3-*.wasm; do
        url=${file#dist/}
        url=$SITE_URL${url#index.html}
        curl -fsS --max-time 20 --retry 2 "$url" | cmp -s - "$file" || { log "FAIL $url"; return 1; }
        log "ok   $url"
    done
    type=$(curl -fsS --max-time 20 -o /dev/null -w '%{content_type}' "$url")
    [[ $type == application/wasm ]] || { log "FAIL $url Content-Type '$type'"; return 1; }
}

live=$(cat "$STATE.last-good" 2>/dev/null || true)

if [[ ${1:-} == --rollback ]]; then
    [[ -d dist && -d dist.previous ]] || die "No previous build to roll back to"
    previous=$(cat "$STATE.previous" 2>/dev/null || true)
    mv dist dist.old
    mv dist.previous dist
    mv dist.old dist.previous
    echo "$previous" >"$STATE.last-good"
    echo "$live" >"$STATE.previous"
    health || die "Rolled back, but the health check failed. Check Caddy"
    log "Rolled back to ${previous:-the previous build}"
    exit
fi

if [[ -z ${STACK_CITY_DEPLOY_CHILD:-} ]]; then
    [[ $(git branch --show-current) == main ]] || die "Checkout is not on main"
    git diff --quiet HEAD || die "Commit and push your changes first"
    log "Pulling main"
    git pull --ff-only origin main
    STACK_CITY_DEPLOY_CHILD=1 exec bash "$SELF" # the pull may have changed this script
fi

commit=$(git rev-parse HEAD)
if [[ -d dist && $commit == "$live" ]]; then
    log "$commit is already live"
    exit
fi
log "Building $(git log -1 --format='%h %s')"

# Node version from .nvmrc, for this script only. The server default stays as it is.
if [[ -s ${NVM_DIR:=$HOME/.nvm}/nvm.sh ]]; then
    set +eu # nvm.sh does not support them
    . "$NVM_DIR/nvm.sh" --no-use
    nvm install || die "nvm could not install Node $(cat .nvmrc)"
    set -eu
fi

npm ci --ignore-scripts --include=dev --engine-strict --no-audit --no-fund
npm run build -- --outDir "$PWD/dist.next" --emptyOutDir
ls dist.next/index.html dist.next/assets/{worker-*.js,sqlite3-*.wasm} >/dev/null || die "Build is incomplete"
private=$(find dist.next \( -name '.*' -o -name '*.env' -o -name '*.map' -o -iname '*.pdf' -o -type l \) -print -quit)
[[ -z $private ]] || die "Refusing to publish $private"

if [[ -d dist ]]; then mv dist dist.old; fi
mv dist.next dist

if ! health; then
    [[ -d dist.old ]] || die "Health check failed and there is no older build to restore"
    restore
    die "Health check failed. The old build is back"
fi

if [[ -d dist.old ]]; then
    rm -rf dist.previous
    mv dist.old dist.previous
    echo "$live" >"$STATE.previous"
fi
echo "$commit" >"$STATE.last-good"
log "Deployed $commit"
