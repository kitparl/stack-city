# Stack City
## Build it. Break it. Explain it.

**Project folder** · `stack-city`  
**Pehla campaign** · Ticket Rush  
**Aaj ka goal** · Research complete karna aur pehle playable mission ka plan verify karna. Pehle din VPS par kuch install karne ki zaroorat nahi hai.

## Step 0 · Local setup

1. ZIP ko ek nayi location mein extract karo. Jis folder mein ye START-HERE.md file hai, wahi project root hai. Purani ZIPs dobara extract mat karo. Agar pehle se code ya progress hai, uske upar overwrite mat karo. Neeche existing project wala prompt use karo.
2. VS Code mein **File → Open Folder** se local `stack-city` kholo. Agar neeche SSH connection dikh raha hai aur aap apne laptop par kaam karna chahte ho, toh nayi local window kholo.
3. Apne computer par chaar PDF folders ki copies `stack-city/private-books/` ke andar rakho. Agar folder pehle se nahi hai toh bana lo. Original files apni jagah rakho. Alternate option mein private folders repo ke bahar hi rakho aur Step 1 mein authorized local folder ka path batao. Books kabhi bhi public folder ya Git mein mat daalna.
4. VS Code mein **Terminal → New Terminal** kholo. Neeche wale commands ek-ek karke run karo. Ye sirf versions check karte hain.

~~~sh
git --version
codex --version
claude --version
~~~

Agar koi command nahi milti, [Git](https://git-scm.com/downloads), [Codex CLI](https://developers.openai.com/codex/cli/) ya [Claude Code](https://code.claude.com/docs/en/quickstart) ka official setup dekho. Agar aap editor integration use kar rahe ho, toh CLI optional hai. Ek agent se bhi start kar sakte ho. Git Step 2 ke liye chahiye. Terminal mein `codex` ya `claude` chalao aur agar sign-in maange toh sign in karo. Neeche English prompts agent ki chat mein paste karna, normal shell mein nahi.

**Agar already project hai** · Nayi ZIP alag jagah kholo. Existing repo mein koi instructions, Git data, code ya progress replace mat karna. Existing project wale agent ko nayi kit ka local path aur ye prompt do.

> Compare the new Stack City starter folder I specified with this existing project. Preserve the existing code, Git history, active scope, work in progress and progress notes. Integrate only compatible startup guidance, role ownership and private-file exclusions. Merge instructions carefully, never replace existing files wholesale. Report conflicts and detected phase. Do not start the game, reinitialize Git, create commits, upload anything or deploy.

## Step 1 · Abhi sirf ek agent kholo

Pehle Codex ya Claude Code mein se kisi ek ko lead banao. Ye prompt paste karo.

> Read START-HERE.md, STACK_CITY_RESUME.md and STACK_CITY_BUILD_PROMPT.md. Execute Step 1 only as lead. Begin with a checkpoint in docs/HANDOFF.md. Inspect this project and the authorized local private-books folder. Follow Phase 0 in the master brief. Keep the PDFs and extracted content private. Use local offline inspection for private documents. Do not send their text or images to a remote model or service. If necessary, limit private processing to local metadata and structure, mark unverified chapters and use official public references for concept validation. Verify the expected folders and report actual coverage separately from unread material. Write the required research, design, architecture and roadmap documents. Record the next task, gaps and verification results in the lead checkpoint and task board. Give me a short Hinglish summary. Stop after Phase 0. No application code, Git commits, worktree creation or deployment.

**Kaise pata chalega ki Step 1 complete hai?** Agent ko accessible books ki count, missing ya unread chapters, public sources, first three missions ke learning goals aur limitations batani chahiye. `docs/` mein RESEARCH.md, GAME_DESIGN.md, ARCHITECTURE.md, ROADMAP.md aur updated HANDOFF.md dekho. Agar 0 PDF mili hain, path verify karo. Sirf file milne ka matlab chapter review hona nahi hai. Agar koi private chapter offline verify nahi ho paaya, agent ko usse pending mark karna chahiye.

## Step 2 · Shared foundation, sirf lead

Jab research aur plan aapko satisfactory lage aur aap local development shuru karna chaho, tab wahi lead session use karo. Neeche ka prompt local project code, ek reviewed local Git commit aur do extra working folders create karne ki permission deta hai. Internet par repo publish nahi hota.

> Execute Step 2 only. Check that Phase 0 has been delivered, with source gaps explicit. Prepare the smallest shared foundation for TR-01. For an empty project, initialize a local Git repo on main only if this directory is not already inside another repo. For an existing repo, preserve its setup. Avoid changing global settings. Create a typed simulation/UI contract and versioned fixtures for all seven TR-01 cases, including trace events, control commands, costs, freshness and metrics. Document exact exports, module paths, test commands, setup for separate worktrees and a static mock in docs/API_CONTRACT.md. Set up the minimal toolchain, lockfile, shared validation and a smoke test. Reserve src/engine and tests/engine for the engine worker, src/ui, src/world, content/ui and tests/ui for the interface worker. Keep shared fixtures, contracts, dependencies, configuration and application entry point under lead ownership. Do not implement the actual engine or full UI yet.
>
> Check the starter's private-file exclusions before staging. Inspect existing staged files and tracked PDFs, never remove or hide user work, and stop if safe isolation is uncertain. Stage only reviewed project paths. Never use blanket staging. Exclude books, extracted text, private research, secrets, build output and unrelated changes. Run the baseline checks, record actual results in docs/HANDOFF.md and docs/TASK_BOARD.md and make a local baseline commit when safe. Do not push or deploy. From that tested commit create two sibling Git worktrees using the commands below if absent. Reuse existing matching worktrees safely. Do not overwrite folders or recreate existing branches. Verify both paths, current branches and baseline IDs. Report the absolute paths and stop.

Agent ke liye fresh repo commands. Agar agent ne ye kaam kar liya hai toh repeat mat karo.

~~~sh
git worktree add -b sc/engine ../stack-city-engine HEAD
git worktree add -b sc/ui ../stack-city-ui HEAD
git worktree list
~~~

**Check** · Ab main folder ke paas do alag working folders dikhne chahiye. Har folder mein project files ka apna checkout hai. Ignored private books aur uncommitted files automatically copy nahi hoti. Agar Git identity missing ho toh apna preferred name aur commit email locally configure karo. Agent ko fake identity use karne mat do.

## Step 3 · Dono agents ab saath chal sakte hain

VS Code mein do alag windows kholo. Pehli mein `stack-city-engine`, doosri mein `stack-city-ui`. Har window ke terminal mein `git branch --show-current` se role verify karo. Lead ko abhi pause rakho. Dono workers ko alag prompts do. Har prompt apne branch par ek local commit ki permission deta hai.

### Window A · Codex · sc/engine

> Execute only E1 in the sc/engine worktree. Read the role rules in STACK_CITY_RESUME.md, docs/API_CONTRACT.md and the TR-01 section of the master brief. Verify this branch and write your first checkpoint before editing. Implement and test the deterministic queue simulation, routing, costs, trace, changed workload, conservation and replay behind the shared contract. Write only src/engine/, tests/engine/ and docs/ENGINE_PROGRESS.md. Use the baseline dependency setup without changing shared files. Verify all seven fixture cases and invalid routing. Record exact results, known gaps and next action. Commit only reviewed in-scope files locally when your checks pass. Do not merge, push, deploy or edit the lead checkpoint. Stop after E1.

### Window B · Claude Code · sc/ui

> Execute only U1 in the sc/ui worktree. Read the role rules in STACK_CITY_RESUME.md, docs/API_CONTRACT.md and the master brief. Verify this branch and write your first checkpoint before editing. Implement the accessible TR-01 controls, node inspection, forecast, replay timeline, before/after comparison, mobile layout and English/Hinglish switch against the shared mock and fixtures. Label preview data as simulated fixtures until integration. Write only src/ui/, src/world/, content/ui/, tests/ui/ and docs/UI_PROGRESS.md. Follow the documented exports. Test keyboard play and locale switching without changing shared files. Record exact results, known gaps and next action. Commit only reviewed in-scope files locally when your checks pass. Do not merge, push, deploy or edit the lead checkpoint. Stop after U1.

**Agar koi blocked hai** · Worker apni progress file mein exact blocker likhe. Shared contract ya dependency changes lead coordinate kare. Main branch par change hua toh workers ko automatically nahi milega. Lead se reviewed update dono branches mein integrate karvao. Dono workers ko ek hi file modify karne ke liye mat bolo.

## Step 4 · Merge aur test

Jab dono workers complete ho jaayen, unko stop karke original `stack-city` folder mein lead agent kholo. Neeche ka prompt clean, reviewed local merges ke liye hai.

> Execute I1 only. Inspect the actual worker branches, commits, worktree status and both progress reports. Verify that both workers stopped, all required changes are committed and the integration branch is clean. Stop and report if unexpected edits, uncommitted worker changes or unresolved conflicts exist. Review scope and tests. Merge the reviewed sc/engine and sc/ui branches locally one at a time into the original integration branch. Do not delete worktrees or branches. Connect the real engine to the UI, remove mock behavior from the playable route and run all relevant unit, integration, build and browser checks. Verify 600 pending at baseline, zero with the normal warm cache and 300 with the changed mix and warm cache. Check both languages. Update docs/HANDOFF.md and docs/TASK_BOARD.md. Commit reviewed integration changes locally only after passing checks. Give me the tested local launch command, URL if running, actual results and remaining work. Stop before Phase 2. No push or VPS deployment.

**Pehla result** · Controls se real simulator chalna chahiye. Agar abhi sirf fixture values display ho rahi hain toh integration complete nahi hai. Detailed 3D stadium Phase 2 mein aayega.

## Step 5 · Agla milestone

Pehla playable flow verify hone ke baad lead ko ye do.

> Continue through Phase 2 only. Use the verified real engine and the supplied stadium art direction. Keep the keyboard-accessible view, English and Hinglish, mobile layout, current replay and local saves intact. Verify gameplay through both the 3D and fallback interfaces. Update the lead checkpoint and stop with a local preview. No deployment.

Phase 3 mein SQL aur last-seat missions, Phase 4 mein packaging aur VPS runbook aayenge. Agli parallel assignment ke liye lead nayi branches latest tested integration commit se banaye. Purani branches ko bina verify kiye reuse mat karo.

## Quota khatam ho gayi? Ye prompt use karo

Pehle dekh lo ki purana agent aur uska writing process stop ho gaya hai. Phir **usi task ke folder mein** doosra agent kholo. Agar Codex engine folder mein ruk gaya tha, Claude Code ko bhi engine folder mein kholo. Existing UI session apne alag folder mein reh sakta hai.

> Resume only the current Stack City assignment in this worktree. Read STACK_CITY_RESUME.md and the checkpoint for this branch. Inspect actual files, staged, unstaged and untracked work, and the smallest relevant test. Preserve partial edits. Continue from the first unfinished verified step within the original scope. Refresh the role checkpoint after each change. Do not restart finished phases or deploy.

Live chats ek doosre ko transfer nahi hoti. Kaam files, test results aur Git history se resume hota hai. Naya agent agar doosre computer ya cloud workspace mein hai, toh local changes pehle safely transfer karne honge. Automatic failover is kit ka hissa nahi hai.

## Help

- CLI commands ko terminal mein chalao. Prompts ko agent ke chat box mein paste karo.
- Agar abhi sirf ek agent available hai, woh pehle E1 aur phir U1 alag worktrees mein sequentially kar sakta hai.
- Agar koi target path ya branch already exist karta hai, `git worktree list` check karo. Folder delete ya Git reset mat karo.
- [Git worktrees](https://git-scm.com/docs/git-worktree) · [Codex worktrees](https://developers.openai.com/codex/app/worktrees/) · [Claude Code workflows](https://code.claude.com/docs/en/common-workflows)
