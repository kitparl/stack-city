# Stack City · Performance report

26 December 2026 IST · `stack-city-24cd170653d756cd` · [test commands](TEST_REPORT.md#repeat-kaise-karein)

**First playable transfer aur laptop frame-rate targets meet hue.** Throttled startup mein main thread 526 ms tak busy raha. Physical midrange phone ka 30 FPS target pending hai. VPS capacity ke liye real-host measurements chahiye.

## Phase 5 se 7 ke baad

26 December 2026 ka Vite build. Main JS 477.58 kB (152.56 kB gzip), main CSS 36.47 kB (8.79 kB gzip). City levels 12 alag files mein hain, 6 se 15 kB gzip har ek, aur level kholne par hi load hoti hain. Browser timings dobara nahi naape. Neeche ke numbers Phase 4 build ke hain.

## Measurement ka setup

Apple M1 Pro arm64, 8 CPU cores, 16 GiB RAM, macOS 27.0.1, Chromium 161.0.8219.4, ANGLE Metal GPU, Caddy 2.11.9 aur local HTTP loopback. Har route ke liye alag browser context mein ek cold navigation aur uske baad ek normal reload kiya. TR-01 mein low detail aur 3D preference pehle set ki. Query ke liye NOT EXISTS se 4/4 result ka wait kiya. Measurements reproducible commands ke saath local samples hain. Field percentiles, load test ya India network ka actual result in se establish nahi hota.

- Desktop 1440 × 900, DPR 1, network aur CPU throttle off.
- Phone simulation 390 × 844, DPR 2, touch, CPU 4× slowdown, 9 Mbps down, 3 Mbps up aur 80 ms latency. Page par CDP throttling thi. Worker throttling guaranteed nahi hai. GPU wahi M1 Pro tha.
- `tools/profile.cjs` ne UI selector, scene readiness aur query result tak elapsed time liya. Cold TR-01 briefing aur reload par Run control use hua. Report par arena canvas check hua. Ye browser automation timings hain. Cache hit ke baad bhi JS, GPU initialization aur selector polling ka samay lag sakta hai.
- Raw resource timings, frame intervals, heap aur long tasks local `reports/metal-final/` mein hain. Browser resource entries mein worker durations kuch baar negative dikhe aur WASM worker ke andar fetch hua. Isliye transfer ka source Caddy access log hai. Query timings mein poori user action shamil hai.

## Static delivery

| Public files | Original bytes | Brotli bytes | gzip bytes |
|---|---:|---:|---:|
| 15 including notices | 2,442,713 | 796,892 | 853,410 |

Build par Brotli quality 9 aur gzip level 9 se sidecars bane. 45 files aur 4,185-byte manifest mila kar **4,097,200 bytes** stage hue. Transfer archive **2,522,938 bytes** hai. Do releases, links aur shared assets ne local filesystem par 8,208 KiB liye. Purane tabs ke liye hashed files retain hoti hain. Retention aur cleanup review [runbook](DEPLOY_VPS.md) mein hai.

| Direct open | Cold requests | Cold Brotli body, bytes | Reload requests | Reload body, bytes |
|---|---:|---:|---:|---:|
| TR-01 | 5 | 287,519 | 1 | 0 |
| TR-02 including first SQL | 10 | 757,186 | 1 | 0 |
| TR-03 | 8 | 282,413 | 1 | 0 |
| Report | 5 | 270,286 | 1 | 0 |

Dono profiles mein same transfer mila. Combined 64 HTTP requests, 3,194,808 body bytes aur zero Caddy error log entries the. Har warm route par entry document ne 304 diya. Headers aur transport overhead phir bhi lagte hain. Routes alag cold contexts mein khole gaye the, isliye table ka sum continuous campaign ka download nahi hai.

**Cold load ka breakdown** common HTML 220 B, JS 125,319 B aur CSS 7,171 B hai. Stadium 137,164 B ka lazy chunk hai. TR-01 mein city 17,645 B add hua. First playable 5 MB budget ka lagbhag 5.75% hai. SQL aur booking-specific files TR-01 mein request nahi hue. TR-02 editor aur stand tak 282,029 B aaye. Run query par worker 84,178 B aur WASM 390,979 B add hue. TR-03 mein Race 7,252 B aur report mein arena 412 B hai. Hashed assets ka cache ek saal immutable hai. HTML aur notices revalidate hote hain.

## Browser timings

Har cell mein **UI / scene** milliseconds hain. TR-02 mein **+ query** alag elapsed duration hai. Query ka timer Ctrl+Enter se start hota hai.

| Route | Desktop cold | Desktop warm | Phone simulation cold | Phone simulation warm |
|---|---:|---:|---:|---:|
| TR-01 | 528 / 545 | 390 / 402 | 570 / 2,044 | 989 / 1,042 |
| TR-02 | 839 / 848 + 104 | 824 / 838 + 84 | 804 / 1,295 + 308 | 703 / 736 + 111 |
| TR-03 | 361 / 491 | 832 / 845 | 765 / 1,318 | 678 / 704 |
| Report | 153 / 164 | 113 / 123 | 523 / 920 | 409 / 440 |

Navigation se ready check ke 350 ms baad tak PerformanceObserver ne ye 50 ms se bade tasks report kiye. SQL route mein query bhi window ka hissa thi.

| Route | Desktop cold | Desktop warm | Phone simulation cold | Phone simulation warm |
|---|---|---|---|---|
| TR-01 | 162, 248 | 186, 144 | 73, 526, 235 | 481, 208 |
| TR-02 | 74 | 53 | 200 | 180 |
| TR-03 | 68 | 59 | 99, 232 | 156 |
| Report | 75 | Koi nahi | 207 | 153 |

### Gameplay aur rendering

TR-01 reload ke baad play karke 6 seconds ke requestAnimationFrame callbacks liye. FPS browser callback rate hai. Screen par physically present hue frames ka direct measurement nahi hai.

| Low detail | Samples | FPS | Frame p50 / p95 / max, ms | Draw calls | Triangles | Play mein long tasks |
|---|---:|---:|---:|---:|---:|---:|
| Desktop | 361 | 60.1 | 16.6 / 17.7 / 20.3 | 84 | 178,208 | 0 |
| Phone simulation | 361 | 60.1 | 16.6 / 19.1 / 20.9 | 83 | 178,032 | 0 |

Dono mein renderer ka reported frame time 16.7 ms tha. Pehle candidate 90c5d6ae5cd78916 mein throttled startup 828 ms aur play mein 58 aur 85 ms ke do stalls bhi mile the. Single runs ka difference optimization ka proof nahi hai. Pehle diagnostic build 87f25874175d9384 par software SwiftShader desktop low mode sirf 3.3 FPS tha. 21 frames mein p50 293.2, p95 413.7, max 563.4 ms aur cold startup lagbhag 7.5 s tha. Slow GPU par Map ya flat view use karein.

### Memory aur failure recovery

Chromium CDP se garbage collection ke baad main page ka JS heap liya. Worker ke peak allocations, full browser RSS, native aur GPU memory is metric mein nahi hain.

| SQL runs | Heap bytes | DOM nodes | Active workers |
|---|---|---|---|
| Har draft edit ke saath 0, 5, 10, 15, 20 | 7,516,304 → 8,098,892 → 8,226,800 → 8,285,132 → 8,286,232 | 489 → 494 → 499 → 504 → 509 | Har sample par 0 |
| Same query ke saath 0, 20, 40, 60, 80, 100 | 7,330,820 → 8,090,580 → 8,206,072 → 8,220,636 → 8,262,960 → 8,434,420 | Har sample par 499 | Har sample par 0 |

20 edited submissions mein p50 81 ms, p95 aur maximum 87 ms the. Worker startup 900 ms delay karke cancel tap se UI confirmation tak 59 ms aur repeat par 48 ms lage. VM budget rejection ke baad next run pass hua. SQL-only save 903 B aur campaign export 4,196 B tha. Dono 5 MB budget mein hain. 100 retries ke baad heap +1,103,600 B raha. Edited runs mein DOM count bhi badha. Retained objects ka cause aur long session mein plateau abhi establish nahi hua.

## VPS aur bandwidth

Profile ke dauraan local Caddy process par lagbhag har 0.5 s mein ps se 64 samples liye. RSS start 11,408 KiB, sampled peak 25,680 KiB (25.08 MiB), end 18,832 KiB tha. CPU peak sample 1.1% aur process CPU time 0.33 se 0.41 s hua. Pehle candidate par 68 samples mein peak 44,384 KiB (43.34 MiB) aur CPU 1.3% tha. Ye poore local process ka RSS hai. Linux host, existing services, simultaneous visitors, swap, TLS renewal aur public traffic ka load measure nahi hua.

Owner ke 600 GB decimal allowance mein 20% reserve ke baad 480 GB bachte hain. Sirf response body count karein toh ek allowance period mein lagbhag 1,669,454 cold TR-01 opens **ya** 633,926 cold TR-02 opens with query **ya** 602,340 complete Brotli file sets aate hain. Ye teen independent estimates hain. Protocol, bots, other sites, billing window aur inbound/outbound accounting ki wajah se actual values badlengi. 1 Gbps port se concurrent users fix nahi hote.

## Launch se pehle

1. Physical midrange Android par low aur Map se cold launch, 30 FPS goal, 50 ms se bade tasks aur touch responsiveness repeat karein. Startup trace mein JS aur scene creation ka time alag dekhein. Agar pauses repeat hon toh expensive initialization ko frames mein divide karke phir measure karein.
2. Longer edited/unedited SQL runs mein heap snapshots aur retained node paths compare karein. Real tab background, restore aur memory pressure test karein.
3. Explicit approval milne ke baad hi VPS preflight karein. Existing service ka CPU, RSS, free RAM, swap, disk, logs aur actual traffic baseline record karein. Shared service reuse karein. Target host par build ya simulation process chalane ki zaroorat nahi hai.
