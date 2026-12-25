#!/bin/sh
# Local QA only. Serves dist/ through deploy/Caddyfile on http://127.0.0.1:4791/
# and under a subpath on http://127.0.0.1:4792/stack-city/ for the tools/*.cjs browser checks.
set -eu
cd "$(dirname "$0")/.."
test -f dist/index.html || { echo 'Run npm run build first' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export XDG_CONFIG_HOME="$tmp" XDG_DATA_HOME="$tmp"
{
  printf '{\n\tadmin off\n\tdefault_bind 127.0.0.1\n\tauto_https off\n\tpersist_config off\n}\n'
  # Only this local profiling origin logs requests. Do not add logging to the public site.
  sed -e "s|/opt/projects/stack-city/dist|$PWD/dist|" \
    -e 's|^game\.bhosdike\.tech {|http://127.0.0.1:4791 {\
	log {\
		output stdout\
		format json\
	}|' deploy/Caddyfile
  cat <<CONFIG
http://127.0.0.1:4792 {
	redir /stack-city /stack-city/ 308
	handle_path /stack-city/* {
		root * $PWD/dist
		file_server
	}
	handle {
		respond 404
	}
}
CONFIG
} >"$tmp/Caddyfile"
"${CADDY:-caddy}" run --config "$tmp/Caddyfile" --adapter caddyfile
