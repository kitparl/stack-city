#!/usr/bin/env bash
# Sent via SSH stdin by deploy.sh. Paths and identifiers are validated by the client.
set -euo pipefail
umask 027
root=$1 upload=$2 mode=$3 id=$4 sha=$5 helper=$6 domain=$7
cd "$root/incoming/$upload"
[[ $(pwd -P) == "$root/incoming/$upload" ]] || exit 1
printf '%s  site.py\n' "$helper" | sha256sum -c -
exec 9<"$root/incoming"
flock -n 9 || { echo 'Another deploy is active' >&2; exit 1; }
site() { python3 -I -B site.py "$root" "$@"; }

previous=
if [[ -L $root/current ]]; then
    target=$(readlink "$root/current")
    [[ $target =~ ^releases/stack-city-[0-9a-f]{16}$ && -d $root/current ]] || exit 1
    previous=${target#releases/}
    printf 'Previous release: %s\n' "$previous"
elif [[ -e $root/current ]]; then
    echo 'Unexpected current directory' >&2
    exit 1
fi
if [[ $mode == deploy ]]; then
    printf '%s  %s.tar.gz\n' "$sha" "$id" | sha256sum -c -
    if [[ ! -e $root/releases/$id ]]; then
        site stage "$id.tar.gz" "$sha"
    fi
fi

# switch re-checks the manifest and every file, including on repeat deploys.
site switch "$id"
smoke() {
    local path type
    for path in index.html $(awk '/\.wasm$/ || /\/worker-.*\.js$/ {print $2}' "$root/current/SHA256SUMS"); do
        type=$(curl -q --noproxy '*' --resolve "$domain:443:127.0.0.1" --max-time 15 -fsS \
            -o response -w '%{content_type}' "https://$domain/${path#index.html}") || return 1
        cmp -s response "$root/current/$path" || return 1
        case $path in
            *.wasm) [[ $type == application/wasm* ]] || return 1 ;;
            *.js) [[ $type == *javascript* ]] || return 1 ;;
            *) [[ $type == text/html* ]] || return 1 ;;
        esac
    done
}
if ! smoke; then
    echo 'Origin HTTPS verification failed.' >&2
    if [[ -n $previous && $previous != "$id" ]]; then
        site switch "$previous"
        echo "Restored $previous" >&2
        smoke || echo 'Previous site also failed HTTPS verification.' >&2
    elif [[ -z $previous && $(readlink "$root/current") == "releases/$id" ]]; then
        unlink "$root/current"
        echo 'First activation reverted. Staged release retained.' >&2
    fi
    exit 1
fi
printf 'Verified https://%s/ at origin, release %s\n' "$domain" "$id"
if [[ -n $previous && $previous != "$id" ]]; then
    printf 'Rollback: deploy_stack_city rollback %s\n' "$previous"
fi
rm -f -- response site.py "$id.tar.gz"
cd ..
rmdir "$upload"
