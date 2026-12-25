#!/bin/sh
# Local rehearsal only. Run from the project root. SC_ROOT points to the staged sandbox.
set -eu
: "${SC_ROOT:?set SC_ROOT to the local rehearsal site folder}"
test -f "$SC_ROOT/current/index.html"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/key.pem" "$tmp/site.pem" "$tmp/Caddyfile"; rmdir "$tmp" 2>/dev/null || true' EXIT
umask 077
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -keyout "$tmp/key.pem" -out "$tmp/site.pem" \
  -subj '/CN=localhost' -addext 'subjectAltName=IP:127.0.0.1,DNS:localhost' 2>/dev/null
export SC_SITE=http://127.0.0.1:4791 XDG_CONFIG_HOME="$tmp" XDG_DATA_HOME="$tmp"
{
  printf '{\n admin off\n default_bind 127.0.0.1\n auto_https off\n persist_config off\n}\n'
  # Only the local profiling origin logs requests. Do not add this to the public site.
  sed '/^{$SC_SITE} {/a\
  log {\
    output stdout\
    format json\
  }
' deploy/Caddyfile
  cat <<CONFIG
http://127.0.0.1:4792 {
  redir /stack-city /stack-city/ 308
  handle_path /stack-city/* {
    import stack_city
  }
  handle {
    respond 404
  }
}
https://127.0.0.1:4793 {
  tls "$tmp/site.pem" "$tmp/key.pem"
  import stack_city
}
CONFIG
} > "$tmp/Caddyfile"
echo "Local certificate: $tmp/site.pem"
"${CADDY:-caddy}" run --config "$tmp/Caddyfile" --adapter caddyfile
