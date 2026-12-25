# Stack City · Deployment

Game poori tarah static hai. Server par repo `/opt/projects/stack-city` mein clone hota hai. `scripts/deploy.sh` wahin `main` pull karke Vite build banata hai. Caddy seedha `/opt/projects/stack-city/dist` ko static files ki tarah serve karta hai. Koi Node service, reverse proxy ya database nahi hai. Nayi deploy par Caddy reload nahi chahiye.

## Server par kya chahiye

- [nvm](https://github.com/nvm-sh/nvm) (`$NVM_DIR`, default `~/.nvm`), git, curl, `flock` (util-linux) aur Caddy 2. Script `.nvmrc` ka Node 24 nvm se khud install aur use karti hai. Ye sirf script ke andar hota hai. nvm ka default Node (jaise 25) nahi badalta. nvm na ho toh PATH par Node 24 hona chahiye.
- Repo private ho toh read-only deploy key use karein. Token ya password repo, script ya remote URL mein mat daalein.
- Caddy service user ko `/opt/projects/stack-city/dist` read karna hai. Isliye `/opt/projects` aur `/opt/projects/stack-city` par traverse (x) permission honi chahiye. Script `umask 022` se build karti hai.

## Pehli baar setup (root)

```sh
mkdir -p /opt/projects
git clone -b main https://github.com/kitparl/stack-city.git /opt/projects/stack-city
```

[deploy/Caddyfile](../deploy/Caddyfile) ka snippet aur `game.bhosdike.tech` block server ke Caddyfile mein ek baar merge karein. Doosri sites aur global options waise hi rehne chahiye. Ismein `root * /opt/projects/stack-city/dist`, `file_server`, security headers, `.wasm` ka `application/wasm` aur dotfiles par 404 hai. Phir validate aur ek baar reload karein.

```sh
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl reload caddy
/opt/projects/stack-city/scripts/deploy.sh
```

Pehli deploy se pehle `dist/` nahi hota, isliye tab tak site 404 degi. DNS ka A record server ki IP par hona chahiye taaki Caddy automatic HTTPS certificate le sake.

## Deploy

```sh
/opt/projects/stack-city/scripts/deploy.sh
```

Script ye karti hai:

1. Lock leti hai, taaki do deploy saath na chalein. Checkout `main` par aur clean hona chahiye.
2. `git fetch` aur `git pull --ff-only` karti hai. Pull mein `deploy.sh` khud badli ho toh naya version dobara chalati hai.
3. nvm load karke `.nvmrc` ka Node chunti hai, phir `npm ci` aur `npm run build` chalati hai. Build `dist.next/` mein banta hai. Build fail ho ya usmein dotfile, `.env`, `SHA256SUMS`, source map, PDF ya symlink ho, toh live `dist/` ko haath nahi lagta.
4. `dist.next/` ko `dist/` se swap karti hai. coreutils 9.5+ par ye ek atomic rename hai, purane mv par teen renames. Pichla build `dist.previous/` mein rehta hai.
5. `https://game.bhosdike.tech/` se HTML, SQL worker JS aur `.wasm` fetch karke local files se compare karti hai. Certificate verification on rehti hai. `.wasm` ka Content-Type `application/wasm` hona chahiye. Check fail ho toh pichla build apne aap wapas lag jaata hai.

Same commit pehle se live ho toh script kuch nahi karti. `--force` se dobara build hota hai.

Log `/opt/projects/deploy-stack-city.log` mein hai. Live verified commit `/opt/projects/deploy-stack-city.last-good` mein aur `dist.previous/` ka commit `/opt/projects/deploy-stack-city.previous` mein hai.

Deploy ke baad purane open tabs naye hashed chunks nahi dhoondh paate. Kuch load na ho toh page refresh karein. Progress browser mein rehti hai, server par nahi.

## Rollback

```sh
/opt/projects/stack-city/scripts/deploy.sh --rollback
```

Ye `dist/` aur `dist.previous/` ko swap karke health check chalata hai. Dobara chalane par aage wala build wapas aa jaata hai. Agli normal deploy phir se `main` build karegi, isliye kharab commit ko `main` par revert karke push karein.

## Local check

```sh
npm run check
sh tools/preview.sh
```

Preview `dist/` ko same Caddyfile se http://127.0.0.1:4791/ aur http://127.0.0.1:4792/stack-city/ par serve karta hai. Browser scripts [test report](TEST_REPORT.md) mein hain.
