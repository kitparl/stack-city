# Stack City · Static hosting aur recovery

**Abhi sirf local rehearsal hui hai.** VPS par login, upload, DNS, firewall, certificate, config reload aur release switch ke liye owner ki explicit approval chahiye. Neeche pehla section laptop par hai. Baaki sections future operator ke liye hain.

India data center mein KVM Linux VPS, 4 GB RAM, 2 vCPU, 80 GB NVMe SSD, 600 GB bandwidth allowance, 1 Gbps port, dedicated IPv4, full root access aur free SSL option owner ne bataye hain. Target https://game.bhosdike.tech/ hai. OS version, DNS, TLS issuer, billing window, actual free resources aur doosri sites unknown hain. Browser SQLite, rendering aur simulation sambhalta hai. Server ko sirf static files deni hain. Existing web server reuse karein. Naye dedicated host par ek Caddy process kaafi hai. Build laptop par karein.

## Laptop se game.bhosdike.tech ka deploy command

Project root mein `bash deploy.sh prompt` ek complete Claude prompt print karta hai. Mac par `bash deploy.sh prompt | pbcopy` chalakar VPS wale Claude mein paste karein. Ismein [reviewed config](../deploy/Caddyfile) ka domain aur paths ke saath poora block hai. Claude se config, permissions, certificate aur backup verify karayein. Website pehli release tak 404 de sakti hai.

Laptop ke Bash mein `~/.bashrc` mein ye lines add karein. SSH alias ya non-root username aur verified host set karein. Custom SSH port ke liye SSH config use karein ya STACK_CITY_PORT export karein. Host key fingerprint independently match karke known_hosts aur SSH key login pehle set up karein. Password ya key ka content startup file mein mat rakhein.

```bash
export STACK_CITY_SSH='DEPLOY_USER@VPS_HOST'
source "$HOME/Documents/personal/stack-city/deploy.sh"
```

Zsh mein `~/.zshrc` ke liye export same hai. Source line ki jagah ye wrapper use karein.

```sh
deploy_stack_city() {
    bash "$HOME/Documents/personal/stack-city/deploy.sh" "$@"
}
```

Nayi shell mein `deploy_stack_city check` se local release aur checksum verify karein. Ismein SSH nahi chalta. [README](../README.md) wale dependencies aur populated npm cache required hain. `python3 -B -m unittest tools.test_deploy` isolated transport tests chalata hai.

**Sirf publish karne ka decision lene ke baad** `deploy_stack_city deploy` chalayein. Command current working tree se fresh verified release banata hai. Pehle pending source edits review karein. SCP se sirf archive aur site.py private incoming mein jaate hain. SSH par activation script lock lekar checksums verify karti hai. Atomic switch ke baad origin par TLS, HTML, SQL worker aur WASM check hote hain. Failure par previous link restore hota hai. First activation fail ho toh uska link hata diya jata hai. Interrupted transfers ya failed attempts ke private incoming folders review karein. Retained releases aur shared assets ko in-place edit na karein.

Update ke baad previous ID ke saath rollback command print hota hai. Zaroorat par `deploy_stack_city rollback stack-city-<previous-id>` mein poora actual ID use karein. Browser se public URL aur section 5 ke smoke checks alag verify karein. Script DNS, public proxy, Caddy config ya service reload handle nahi karti. Neeche manual staging alternate procedure hai. Dono methods ek hi release par saath mat chalayein.

## 1. Laptop par approved artifact verify karein

Release ID `stack-city-24cd170653d756cd` ka trusted SHA-256 neeche hai. Upgrade mein naya digest independently approve karein. Archive ke saath aayi checksum file akeli authenticity prove nahi karti.

```sh
RID=stack-city-24cd170653d756cd
SHA=cae56245362180ef55617c5830d8de5d2dfdf2a44324fdaf3702aedd78654681
ARCHIVE="releases/$RID.tar.gz"
(cd releases && shasum -a 256 -c "$RID.tar.gz.sha256")
SC_ROOT="$(mktemp -d)"
export SC_ROOT
python3 -B deploy/site.py "$SC_ROOT" stage "$ARCHIVE" "$SHA"
python3 -B deploy/site.py "$SC_ROOT" switch "$RID"
(cd "$SC_ROOT/current" && shasum -a 256 -c SHA256SUMS)
echo "$SC_ROOT"
sh tools/preview.sh
```

Caddy binary PATH mein ho ya `CADDY` ko uski verified absolute path dein. OpenSSL mein -addext support chahiye. Preview ek temporary self-signed certificate use karta hai aur loopback par 4791, 4792, 4793 sunta hai. Local profile log synthetic traffic ke liye hai. Doosre terminal mein upar printed root aur certificate path use karein.

```sh
python3 -B -m tools.delivery "$SC_ROOT" "$CERT"
```

`CERT` preview ki printed site.pem path hai. [Root](http://127.0.0.1:4791/), [subpath](http://127.0.0.1:4792/stack-city/#TR-02) aur [browser test commands](TEST_REPORT.md) check karein. Ctrl+C se preview band karein. Test certificate ko live ya trust store mein use na karein.

## 2. Approval ke baad read-only preflight

Operator pehle ye variables resolve kare. Real identities aur secrets Git se bahar rakhein.

| Variable | Value ka source |
|---|---|
| HOST, SSH_PORT, DEPLOY_USER | Owner ka verified SSH endpoint, port aur restricted site user. Host key fingerprint independent channel se verify karein |
| SC_SITE, BASE | Approved DNS hostname aur `/` ya `/stack-city/`. Dedicated origin preferred hai, kyunki same origin ki paths browser storage share karti hain |
| SC_ROOT | Is site ki dedicated absolute directory. Example `/srv/stack-city`. Symlink ya kisi existing site ka root use na karein |
| SERVER, CONFIG | Current listener, proxy, managed config aur uska approved reload procedure |
| RID, ARCHIVE, SHA, PREVIOUS | Reviewed build ID, tarball, trusted digest aur saved previous release ID |

Host par authorized operator ye read-only checks chalaye. Output mein sensitive details ho sakti hain. Local review karein.

```sh
cat /etc/os-release
id
uname -m
python3 --version
free -h
uptime
vmstat 1 3
df -h
df -i
ss -lntup
systemctl --type=service --state=running
command -v caddy nginx apachectl ufw nft firewall-cmd
```

Systemd na ho toh installed supervisor check karein. Available server ka actual include tree aur sites review karein. Nginx ho toh `nginx -T`, Apache ho toh `apachectl -S`, Caddy ho toh service ka active config path aur host matchers dekhein. Existing 80/443 listeners, root paths, firewall aur provider ingress, TLS termination, DNS A/AAAA, port conflicts, SSH recovery aur current redirects confirm karein. Relevant firewall ka status hi dekhein. Root access available hone par bhi full stack replace na karein. Agar host shared hai aur headroom, DNS, certificate renewal ya recovery clear nahi hai toh switch rokein.

## 3. Directory, backup aur staging

1. Admin ek baar site directory, private incoming folder aur config backup location banaye. Deploy user ko sirf is directory mein write aur Caddy ko site directories par read/traverse de. Shared read group, setgid directories aur umask 027 suitable hain. Python 3.9+ aur same-filesystem hard links aur atomic rename required hain. Caddy aur deploy user alag rakhein. Repository, SSH key, progress JSON, server key, research aur build cache upload na karein.
2. Existing config, enabled sites, current link target, previous archive aur matching approved digest ko web root se bahar backup karein. Copy ko secondary storage par verify karein. Provider TLS state ko uske documented encrypted backup mechanism se protect karein. Existing host par `readlink "$SC_ROOT/current"` ka result aur `PREVIOUS` record karein. First install par current absent reh sakta hai.
3. Approved machine se sirf tarball aur reviewed helper ko **private incoming** mein copy karein. Helper server process nahi hai. Existing managed transfer route ho toh use prefer karein. Helper ka digest bhi trusted local copy se compare karein.

```sh
shasum -a 256 deploy/site.py
scp -P "$SSH_PORT" -o StrictHostKeyChecking=yes "$ARCHIVE" deploy/site.py \
  "$DEPLOY_USER@$HOST:$SC_ROOT/incoming/"
```

Deploy user ke authorized host session mein approved variables dobara set karein. Digest mismatch, path collision ya failure par ruk jaayein. Failed release ko activate na karein.

```sh
set -eu
umask 027
cd "$SC_ROOT/incoming"
sha256sum site.py
python3 -B site.py "$SC_ROOT" stage "$RID.tar.gz" "$SHA"
(cd "$SC_ROOT/releases/$RID" && sha256sum -c SHA256SUMS)
```

Stage ko current banane se pehle laptop rehearsal pass honi chahiye. Host par unserved staging path ki ownership aur service-user read access bhi verify karein. Directory pehle se ho toh dobara extract na karein. Helper expected file paths, regular files, checksums, size aur duplicates verify karta hai. SHA ko trusted value se hi pass karein.

## 4. Web server aur HTTPS

[Reviewed Caddyfile](../deploy/Caddyfile) dedicated hostname ke root ke liye hai. Existing Caddy ho toh snippet aur approved site block hi merge karein. Service ke startup **aur reload** environment mein SC_SITE aur SC_ROOT set karein. Alternative mein operator audited config mein literal hostname aur site root use kar sakta hai. Undefined variables ke saath config activate na karein. Production mein preview ke global options aur preview logging copy na karein.

Subpath ke liye snippet ek baar define karke existing site ke andar ye matchers merge karein. Sibling routes intact rehne chahiye. Standalone rehearsal mein unmatched routes ko 404 diya tha.

```caddy
redir /stack-city /stack-city/ 308
handle_path /stack-city/* {
    import stack_city
}
```

Existing Nginx/Apache ho toh usi service mein equivalent routes review aur locally test karein. Do listeners ek hi port par na chalayein. Naya server chahiye toh OS identify karne ke baad [official Caddy installation](https://caddyserver.com/docs/install) aur vendor security updates follow karein. Locally [Caddy 2.11.9](https://github.com/caddyserver/caddy/releases/tag/v2.11.9) test hua. macOS binary Linux par transfer na karein.

- Entry aur notices current se revalidate hote hain. Hashed JS, CSS aur WASM shared/assets se ek saal immutable hain. [Precompressed sidecars](https://caddyserver.com/docs/caddyfile/directives/file_server) mein Brotli, phir gzip, phir original bytes serve hote hain. Hash routes browser mein resolve hote hain. Missing files par genuine 404 chahiye. Current, shared, manifests, archive, dotfiles ya repository browse karne ki permission nahi honi chahiye.
- CSP mein same-origin scripts, workers aur asset fetches hain. [WASM-specific permission](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src) SQLite ke liye hai. General JS eval blocked hai. Inline styling scene labels aur controls ke liye allowed hai. Certificate ya CSP issues ko browser security disable karke resolve na karein.
- Provider ka free SSL use karna ho toh domain requirement, issuer, chain, termination point, key custody aur auto-renewal test confirm karein. Edge termination ho toh origin TLS aur forwarded protocol verify karein. Ek hostname ke liye competing certificate managers avoid karein.
- Direct Caddy termination ke liye approved domain ka A record dedicated IPv4 ko point kare. AAAA tabhi jab IPv6 route verified ho. Public validation ke liye required inbound 80/443 aur outbound ACME access confirm karein. Caddy ko persistent writable certificate storage chahiye. [Automatic HTTPS](https://caddyserver.com/docs/automatic-https) se issuance, redirect aur renewal handle hote hain. Dedicated IP aur free SSL offer se live certificate verify nahi hota.

## 5. Switch, smoke aur rollback

Config change ho toh managed path ka backup lekar `caddy validate --config "$CONFIG" --adapter caddyfile` same service environment mein run karein. First install mein hostname enable karne se pehle current set karein. Existing Caddy ka reload sirf approved admin apne service procedure se kare. Normal asset update ke liye service restart ki zaroorat nahi.

```sh
python3 -B "$SC_ROOT/incoming/site.py" "$SC_ROOT" switch "$RID"
readlink "$SC_ROOT/current"
(cd "$SC_ROOT/current" && sha256sum -c SHA256SUMS)
```

Helper immutable files ko shared/assets mein add karke current pointer ko atomic rename se switch karta hai. Purane aur naye tabs ke chunks available rehte hain. Ek time par ek writer rakhein. Existing release aur hard-linked files kabhi in-place edit na karein.

Approval ke baad smoke ke liye ye checks chalayein. BASE mein dono taraf slash honi chahiye.

```sh
URL="https://${SC_SITE}${BASE}"
curl -fsSI "$URL"
curl -sSI "http://${SC_SITE}${BASE}"
WASM=$(awk '/\.wasm$/ {print $2; exit}' "$SC_ROOT/current/SHA256SUMS")
curl -fsSI -H 'Accept-Encoding: br' "$URL$WASM"
curl -sSI "${URL}assets/missing-12345678.js"
openssl s_client -connect "$SC_SITE:443" -servername "$SC_SITE" -verify_hostname "$SC_SITE" -verify_return_error </dev/null
```

- HTTPS chain, hostname, expiry aur renewal logs dekhein. HTTP redirect, entry no-cache, WASM MIME, compression, immutable asset, missing asset 404 aur console/CSP check karein.
- Browser mein #TR-01 open karke replay karein. #TR-02 refresh, query, worker retry, language switch aur progress round trip ek disposable profile mein karein. #TR-03 ke paanch checks aur debrief smoke karein. Existing sites aur old tabs bhi check karein.
- Existing service baseline aur switch ke baad CPU, RSS, swap, disk, status codes, error logs aur outbound bytes compare karein. Agar certificate, CSP, SQL, saves, chunk loading ya existing site regress kare toh turant previous release par lautein.

```sh
python3 -B "$SC_ROOT/incoming/site.py" "$SC_ROOT" switch "$PREVIOUS"
(cd "$SC_ROOT/current" && sha256sum -c SHA256SUMS)
```

Smoke repeat karein. Bad config bhi aayi ho toh prior config restore, validate aur approved reload karein. First install mein previous na ho toh sirf naya site block revert karein. Doosri sites ya services band na karein. Server loss par verified archive, helper, config aur permissions ko clean directory mein restore karke stage, switch aur smoke karein.

## 6. Player recovery aur next updates

- Progress browser ke origin mein `stack-city/save` par hai. Server backup se player data restore nahi hoga. Domain, port, protocol ya device change se pehle JSON export karein. Import preview check karke confirm karein. Import/reset ke baad previous copy restore option hai. Newer format mile toh compatible build kholein, storage clear na karein. Broken record ka original preserve karein aur known-good export se recovery test karein.
- Content update ke liye [authoring guide](AUTHORING.md), fixture tests, migration copies aur clean local build repeat karein. Naya release ID aur digest approve karayein. Staging, switch, smoke aur rollback rehearsal repeat karein. Book updates automatic publish nahi hote.
- Kam se kam current aur previous verified archive rakhein. Active tab compatibility window aur rollback retention define karke hi purane shared assets ka inventory review karein. Helper automatic deletion nahi karta. Disk usage aur bandwidth weekly review karein. Access logging default off rakhein. Service errors ke liye host ki existing capped log rotation use karein, secrets, cookies, drafts aur query text log na karein. Renewal alert aur backup restore drill schedule karein.
