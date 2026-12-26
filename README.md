# Stack City

System design ka browser game. 13 districts, 48 levels, English aur Hinglish. Har level mein teen kaam hain: banao, todo, samjhao.

Game, 3D rendering, SQL aur booking simulation browser mein chalte hain. Progress isi browser ke localStorage mein rehti hai. Notebook se JSON export kar sakte hain. File mein SQL aur personal notes bhi hain, isliye ise private rakhein.

## Local start

Project root mein [.nvmrc](.nvmrc) wala Node 24 use karein (`nvm use`). Node 22.12+ bhi chalta hai, Node 25 `engines` mein allowed nahi hai. Pehli baar dependencies install karein.

```sh
npm ci --ignore-scripts --no-fund --no-audit --engine-strict
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Game [city map](http://127.0.0.1:5173/#Map) par khulta hai. [Gate 4](http://127.0.0.1:5173/#TR-01), [Missing confirmations](http://127.0.0.1:5173/#TR-02), [Last seat](http://127.0.0.1:5173/#TR-03) aur [debrief](http://127.0.0.1:5173/#Report) mission picker se bhi khulte hain. WebGL na ho toh map aur flat controls available hain.

## Kaise khelein

Pehli baar site kholne par **How to play** guide khud khulta hai. Baad mein top bar ke **How to play** button se kabhi bhi kholein. Upar English ya Hinglish select karein. Language badalne par current step aur SQL draft rehte hain. Keyboard se Tab aur Shift+Tab se move karein, Enter se select karein aur Escape se placement band karein.

City map par koi bhi district kholein, kuch locked nahi hai. **Continue** agla level kholta hai. Har level 3 stars deta hai aur stars se district ki lights jalti hain. Map ke neeche **Daily incident**, **Sandbox** aur **Interview studio** hain.

Shuru Ticket Rush ke teen missions se karein.

1. TR-01 mein line ko step ya play karein. Cache lagakar Run test karein aur mix badal kar phir dekhein. Database capacity badhane se pehle budget check karein. Timeline se pehla jam dobara dekhein.
2. TR-02 mein tickets aur notifications ka schema kholein. Confirmed tickets ki ID aur seat nikaalein jinki sent notification nahi hai. Ctrl+Enter ya Run query se check karein. Seat select karke result samjhein, phir naya challenge karein.
3. TR-03 mein dono writes step karein. Atomic claim aur retries ka result save karne ka tareeka select karein. Paanch situations aur alag challenge run karein. Report mein teen sawaalon ke baad combined test chalayein.
4. Progress har badlav ke baad isi browser mein khud save hoti hai. Top bar ka **Saved on this device** badge yahi dikhata hai, click karne par save file download ka option milta hai. Notebook se JSON export karein. Import se pehle preview dekhein. Ek waqt par ek tab mein edit karein. Storage warning par progress export karke doosre tab aur disk copy ko check karein.

## Deploy

Server par repo `/opt/projects/stack-city` mein clone hota hai. Wahin `/opt/projects/stack-city/scripts/deploy.sh` chalayein. Ye `main` pull karke build karta hai aur `dist/` swap karta hai. Caddy usi folder ko serve karta hai. `--rollback` pichla build wapas lagata hai. Pehli baar ka setup [deployment guide](docs/DEPLOYMENT.md) mein hai.

Push se pehle locally `npm run check` chalayein.

- [Test report](docs/TEST_REPORT.md) aur [performance report](docs/PERFORMANCE.md)
- [Assets aur licenses](docs/ASSET_LICENSES.md)
- [Content aur adapter guide](docs/AUTHORING.md)
