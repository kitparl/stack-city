#!/usr/bin/env bash
# Run through Bash from any directory. Sourcing this file never deploys.
if [[ ${BASH_SOURCE[0]} != "$0" ]]; then
    # Source by absolute path in ~/.bashrc. Keep shell options and cwd untouched.
    deploy_stack_city() { bash "${BASH_SOURCE[0]}" "$@"; }
    return 0
fi
set -euo pipefail
cd -P -- "$(dirname -- "${BASH_SOURCE[0]}")"
export LC_ALL=C
domain=game.bhosdike.tech
root=/srv/stack-city
die() { printf '%s\n' "$*" >&2; exit 1; }
usage() {
    printf '%s\n' 'bash deploy.sh prompt | check | deploy | rollback stack-city-<16 hex digits>'
}
case ${1:-} in
    prompt)
        cat deploy/CLAUDE_VPS.md
        printf '\n```caddy\n'
        sed -e '1d' -e "s|[{][$]SC_ROOT[}]|$root|g" -e "s|[{][$]SC_SITE[}]|$domain|g" deploy/Caddyfile
        printf '```\n'
        exit 0 ;;
    check|deploy) [[ $# == 1 ]] || die 'Unexpected arguments' ;;
    rollback) [[ $# == 2 && $2 =~ ^stack-city-[0-9a-f]{16}$ ]] || die 'Expected the previous release ID' ;;
    ''|help|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
esac

mode=$1
if [[ $mode != check ]]; then
    host=${STACK_CITY_SSH:-}
    [[ $host =~ ^([a-zA-Z_][a-zA-Z0-9_.-]*@)?[a-zA-Z0-9][a-zA-Z0-9_.-]*$ && $host != root@* ]] ||
        die 'Set STACK_CITY_SSH to an unprivileged user@host or SSH config alias.'
    opts=(-o StrictHostKeyChecking=yes -o BatchMode=yes -o ConnectTimeout=12 -o ForwardAgent=no)
    if [[ -n ${STACK_CITY_PORT:-} ]]; then
        [[ $STACK_CITY_PORT =~ ^[1-9][0-9]{0,4}$ && $STACK_CITY_PORT -le 65535 ]] || die 'Invalid SSH port'
        opts+=(-o "Port=$STACK_CITY_PORT")
    fi
fi

if [[ $mode != rollback ]]; then
    log=$(mktemp)
    trap 'rm -f "$log"' EXIT
    npm run release | tee "$log"
    # Select only the archive emitted by this successful build, never the newest file on disk.
    row=$(awk '/^stack-city-[0-9a-f]+\.tar\.gz / { n++; print } END { if(n!=1) exit 1 }' "$log")
    read -r archive size sha extra <<<"$row"
    [[ $archive =~ ^stack-city-[0-9a-f]{16}\.tar\.gz$ && $sha =~ ^[a-f0-9]{64}$ && -z $extra ]] ||
        die 'Invalid release metadata'
    id=${archive%.tar.gz}
    file=releases/$archive
    [[ -f $file && ! -L $file ]] || die 'Missing archive or unsafe link'
    printf '%s  %s\n' "$sha" "$file" | shasum -a 256 -c -
    if [[ $mode == check ]]; then
        printf 'Local verification passed. No connection to %s.\n' "$domain"
        exit 0
    fi
else
    id=$2
    sha=rollback
fi

[[ -f deploy/site.py && ! -L deploy/site.py ]] || die 'Unsafe release helper'
helper=$(shasum -a 256 deploy/site.py | awk '{print $1}')
[[ $helper =~ ^[a-f0-9]{64}$ ]] || die 'Invalid helper digest'
printf '%s %s -> https://%s/ via %s\n' "$mode" "$id" "$domain" "$host"
remote() { ssh -T "${opts[@]}" "$host" "$@"; }
# A private, unique upload directory prevents concurrent transfers from colliding.
upload=$(remote "set -eu; test \"\$(id -u)\" != 0; cd $root/incoming; test \"\$(pwd -P)\" = $root/incoming; umask 077; mktemp -d sc.XXXXXXXXXX")
[[ $upload =~ ^sc\.[a-zA-Z0-9]{10}$ ]] || die 'Unexpected staging path'
files=(deploy/site.py)
if [[ $mode == deploy ]]; then files+=("$file"); fi
scp "${opts[@]}" "${files[@]}" "$host:$root/incoming/$upload/"
remote "bash -s -- $root $upload $mode $id $sha $helper $domain" < deploy/activate.sh
