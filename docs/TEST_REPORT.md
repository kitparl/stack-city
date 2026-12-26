# Stack City · Test report

## Phase 5, 6 aur 7 · 26 December 2026

Base `a3069fd` aur uncommitted changes. Neeche ka Phase 4 section purani release ka record hai.

| Check | Result |
|---|---|
| Vitest | 389/389, 33 files |
| Biome, TypeScript, Vite build | Pass |
| Levels, automated | Har level start par unsolved hai. Har worked solution apna case pass karta hai. Dono languages, ajeeb settings aur repeat run checked |
| Daily incident | Har puzzle ka hal brute force se check hota hai |
| Playthrough, Chromium | 45 levels, base aur twist, worked solution ke saath. 1280 px English, 390 px English aur Hinglish. Page overflow, kata hua dropdown ya console error nahi |
| Production build | Chromium, Firefox, WebKit. Map, SQL-03, KAF-02, daily, sandbox, studio, TR-02, TR-03, debrief. Bahar ki koi request nahi |

- Firefox mein page load ke beech turant reload karne par console mein ruka hua download error dikhta hai. Normal raftaar par 27 page changes mein zero errors.
- MDB-01 ke twist mein phone par do English labels ke box thode paas aate hain. Text padha ja sakta hai.
- Playthrough worked solutions se hua. Asli learner ne levels nahi khele, isliye difficulty ka andaza confirm nahi hai.
- Real phone, screen reader aur live server par check nahi hua.

## Phase 4

26 December 2026 IST · main ke commit `37ca958` aur local R1 changes · release `stack-city-24cd170653d756cd`

**Local candidate functional aur delivery checks mein pass hua.** Public launch ka faisla pending hai. [Performance report](PERFORMANCE.md) mein device aur latency ki limits hain. [Runbook](DEPLOY_VPS.md) mein staging, TLS, rollback aur restore ke steps hain. VPS se koi connection nahi kiya.

## Build aur package

| Check | Result |
|---|---|
| Baseline | 229/229 tests aur build pass |
| Final npm run release | Biome lint 112 files, format 111, TypeScript pass. Vitest 235/235, 27 files, 7.94 s. Python release tests 4/4, 0.110 s |
| Production | Vite 8.4.6 ne 186 modules transform kiye. Local aur fresh offline build 547 ms each. 14 dist files byte-for-byte same |
| Artifact | 2,522,938 bytes. SHA-256 `cae56245362180ef55617c5830d8de5d2dfdf2a44324fdaf3702aedd78654681` |
| Integrity | Archive SHA, 45 per-file hashes, compression round trips aur staged files pass. Ek internal manifest extra hai. Repeat offline packaging mein archive ka SHA-256 same raha |

Node 22.15.0, npm 10.9.2, Python 3.15.0, OpenSSL 4.1.1 aur temporary Caddy 2.11.9 arm64 use kiye. System service install nahi ki. Release tool ki isolated copy mein selected configuration, src aur content/ui hain. Offline npm ci lifecycle scripts disable karta hai. Tested dist se mismatch par package nahi banta. Vite mein publicDir aur envDir off hain.

## Gameplay aur integration

| Area | Verified result |
|---|---|
| TR-01 | Saat fixtures, tick conservation, freshness, budget, invalid route, first divergence, replay aur 0.5×, 1×, 2× par consistent state. Browser mein baseline **600**, warm cache **0**, changed mix **300**, database repair **0** queued |
| TR-02 | Browser-local SQLite WASM. LEFT JOIN aur NOT EXISTS se 4/4, transfer mein 5/5 lists. Schema mein dono tables switch hue. Practice mein active records 1 aur 3, NULL filter par 2 aur original draft restore hua. Seat aur result inspection, invalid join, missing, duplicate, NULL, order, type aur empty result cases. DROP denied, syntax error line 2 par |
| TR-03 | Race ko second write se pehle pause karke do confirmations reproduce kiye. Unsafe 0/5, guarded with volatile result 4/5, durable 5/5, transfer 1/1. Reverse order, retries, changed payload, lost reply, restart, in-flight request aur missing delivery tested |
| Debrief | Wrong answer ka feedback, correct answers, teenon repairs ka combined recheck, stadium unlock, reload aur skill evidence pass |
| Platform | Registration, locale validation, duplicate IDs, graph checks, missing module aur save preservation pass. Database internals, extra SQL exercise, ML aur simulated approval examples test-only hain |
| Language | Trace ke beech switch par tick bacha. Draft, result, refresh aur later visit par English aur Hinglish state sahi rahi. Locale keys aur labels ke automated checks pass |
| Visual review | First visit, jam, repair, query seats, race aur report ke screenshots inspect kiye. Tested snapshots mein page-level horizontal overflow nahi mila. Synthetic captures local reports/ mein hain |

| Browser | Viewport aur path | Result |
|---|---|---|
| Chromium 161.0.8219.4 | 1440 × 900, /stack-city/ | Metal GPU, all missions, export/import pass |
| Chromium 161.0.8219.4 | 1366 × 768, / | WebGL disabled, keyboard se campaign aur debrief pass |
| Firefox 162.0.1 | 1440 × 900, / | Full flow aur JSON round trip pass |
| WebKit 27.2 | 390 × 844, /stack-city/ | Narrow layout aur JSON round trip pass |

Playwright ke reduced-motion runs mein Tab, Enter, Escape focus return, text input aur keyboard se seat selection check kiya. Chhe keyboard screens par axe ke WCAG 2.0/2.1 A aur AA tags se zero violations mile. Role=status mein error aur import feedback verify kiya. Touch emulation mein retry, rotate aur draft persistence 844 × 390, 320 × 650, 683 × 384 aur 390 × 844 par check kiye. 683 px par reflow 1366 px ki aadhi width hai. Real browser zoom, physical reach aur actual screen reader announcements alag verify karein. Automated scan WCAG certification nahi hai.

## Save aur recovery

- Synthetic pre-campaign v1 save mein resume absent tha. Purane TR-01, preferences aur unknown pack ko preserve karke TR-02 add kiya. TR-03 ke optional visited aur tried defaults restore hue. Import original object mutate nahi karta. Exported campaign 4,196 bytes tha. Malformed input ne progress nahi badli. Valid import ke preview, replacement aur reload ke baad records equal the.
- File cap 2,000,000 bytes, JSON cap 500,000 JS characters, nesting 32 levels. Extension, MIME type, non-finite number, unsafe key, oversize, malformed known pack, deep unknown data aur stale asynchronous file read reject hue. Reset cancellation, previous copy aur quota failure ke baad retry pass.
- Stale tab ka test pehle fail hua. Ab storage mein last known text badal gaya ho toh purana session write, import aur reset refuse karta hai. Newer v2 copy par bhi protection pass. Do Chromium tabs mein second draft disk par safe raha aur pehle tab mein unsaved warning ke saath uska apna draft bacha. Browser storage ka compare aur write atomic transaction nahi hai. Ek waqt par ek hi tab mein edit karein. Warning par current work export karke disk copy compare karein.
- Mission JS aur WASM requests alag block ki. Retry ke baad game aur query chale. WebGL context loss par flat fallback aur draft bache. Delayed worker cancel kiya, costly join VM limit par ruka aur fresh run pass hua. Simulated hidden event par booking timeline paused rahi. Refresh par cursor restore hua. Missing subject recoverable tha.
- Do actual builds mein 90c5d6ae5cd78916 → 24cd170653d756cd → previous → current test kiya. Switch ke baad purane khule page se lazy SQL load hua, rollback ke baad naye page se bhi query chali. Draft reload par bacha. Invalid digest, bad archive paths, modified release aur rollback ke synthetic tests bhi pass.

## Dependencies, privacy aur security

- Pehle [npm audit](https://docs.npmjs.com/cli/v10/commands/npm-audit/) mein jsdom aur parse5 par do high findings ek [parse5 advisory](https://github.com/advisories/GHSA-wp8c-jm64-5g84) se linked thi. Test dependency jsdom 26.1.0 se 27.4.0 hui, resolved parse5 8.1.1 hai. Final full audit aur --omit=dev dono mein zero known findings. Runtime packages unchanged hain. Registry ke 157 lock entries HTTPS aur SHA-512 integrity ke saath hain. Optional fsevents ka install script disabled raha. [License list](ASSET_LICENSES.md) dekhein.
- Archive mein index.html, 10 JS, 2 CSS, SQLite WASM aur chhe dependencies ke notices hain. Inke Brotli aur gzip versions aur SHA256SUMS bhi hain. SQLite package ka OPFS helper emit hua lekin measured flow mein request nahi hua. Allowlist aur binary/text scan mein PDF, private material, secret signatures, saved data, maps, test packs ya unexpected files nahi mile. Synthetic canaries aur linked files reject hue. Scanner arbitrary prose ya har possible secret ko identify karne ki guarantee nahi deta. Private library ko build input ya verification corpus nahi banaya.
- Ordinary play mein same-origin GET hi dekhe. URL query strings, remote analytics, learner SQL upload ya unexpected third-party requests nahi mile. Export mein notes aur draft hain. Local browser profile aur exports private rakhein. External reading links player ki action par khulte hain.
- SQLite ke liye disposable worker, in-memory DB, read-only statement, authorizer, function aur table restrictions aur disabled extension loading hain. SQL 8,192 bytes, 16 columns, 256 rows, 65,536 output bytes per dataset, SQLite heap limit 32 MiB, approximately 100,000 VM steps, 12 s startup aur 2 s execution watchdog hain. Worker responsiveness aur cancellation deta hai. Browser origin, parser, engine limits aur CSP bhi zaroori hain.
- Firefox ne pehle Zod ki dynamic code probe block ki. Page aur SQL worker mein jitless validation enable karne par browser suite mein console errors zero rahe. General script eval blocked raha. WASM-specific permission, same-origin worker aur inline styling policy [Caddyfile](../deploy/Caddyfile) mein hain.
- Root HTTP, /stack-city/ HTTP aur temporary local HTTPS par har endpoint ke 45 content responses, 15 conditional 304, 9 missing/blocked paths aur ek POST 405 pass hue. Total 210 checks. WASM MIME, JS MIME, cache headers, CSP, nosniff, referrer policy aur exact body bytes compare kiye. Slash redirect 308 aur HEAD 200 bhi verify kiye. Self-signed TLS ko usi temporary certificate se verify kiya.
- Pehle local preview ne kuch seconds wildcard interfaces par listen kiya. Usse turant band karke explicit loopback binding lagayi. TCP aur UDP par 127.0.0.1 verify kiya. Sirf scanned static assets serve karne ke routes the. Public certificate issuance aur provider renewal abhi unverified hain.

## Repeat kaise karein

Project root se [README](../README.md) ka setup aur ye commands chalayein.

```sh
npm audit --registry=https://registry.npmjs.org/
npm audit --omit=dev --registry=https://registry.npmjs.org/
npm test -- tests/release/recovery.test.ts tests/shared/save.test.ts tests/campaign/progress.test.ts
npm run check
```

Phir `sh tools/preview.sh` se local Caddy preview chalayein ([deployment guide](DEPLOYMENT.md)). Purana archive aur delivery checker hata diya gaya hai. QA packages pehle se available hon toh unka NODE_PATH use karein. Fresh setup ke liye doosre terminal mein temporary directory use kar sakte hain.

```sh
QA="$(mktemp -d)"
npm install --prefix "$QA" --ignore-scripts --no-fund --no-audit --save-exact playwright@1.66.1 @axe-core/playwright@4.14.1
export NODE_PATH="$QA/node_modules"
"$QA/node_modules/.bin/playwright" install chromium firefox webkit
export METAL=1
node tools/browser.cjs keys chromium firefox webkit
node tools/failures.cjs
node tools/memory.cjs
REPORTS=reports/metal-final node tools/profile.cjs
```

METAL sirf supported Mac par set karein. Doosri machines par unset karke renderer verify karein. Real device aur assistive technology, background OS suspension, sustained heap growth, provider billing aur real-host limits pending hain. [Learner playtest](ROADMAP.md#playtest-script--pending) ke liye participants nahi the. In checks ke baad hi live rollout ka decision lein.
