# Stack City · Task ownership

Only the lead edits this table. Worker progress arrives at integration. It is not synchronized live.

**Owner scope · Phases 5, 6 and 7, 26 December 2026.** Built and verified locally on main, uncommitted. No deployment or VPS access.

| Assignment | Owner | Depends on | Actual status | Exit check |
|---|---|---|---|---|
| P0 · Research | Lead | Owner start | Rechecked, all private chapters still unverified | Coverage report, documents and three mission designs |
| S0 · Shared baseline | Lead | P0 | Verified at 8a4fd96 | Contract, fixtures, tools and isolated branches |
| E1 · Queue simulation | Engine | S0 | [Complete](ENGINE_PROGRESS.md) at 557032c | Seven queue cases, invalid routing and deterministic replay |
| U1 · Controls | UI | S0 | [Complete](UI_PROGRESS.md) at 6d596cd | Keyboard-operable flow against shared fixtures, both languages |
| I1 · Integration | Lead | E1 + U1 | Verified locally on main | Controls drive real engine and tests pass |
| V1 · Stadium | Lead · Claude Code | I1 | Verified and committed on main at 9ef7225 | 3D and accessible views share one engine |
| C1 · Campaign and extension proof | Codex lead | V1 and owner scope | Verified and committed on main at 8a5f9f6 | Four SQL datasets plus transfer, five schedules plus transfer, debrief and two extension paths |
| Q1 · UX review and fixes | Lead · Claude Code | C1 and owner scope | Committed at 37ca958. See the [review](UX_REVIEW.md) | All missions replayed, fixes regression tested, learner assumptions listed |
| R1 · Release preparation | Lead | C1 and owner scope | Local release 24cd170653d756cd verified | Measured build, exclusion tests, local rollback and runbook only |
| P5–7 · City, modes and further subjects | Lead · Claude Code | R1 and owner scope | Verified locally on main, uncommitted | 48 levels, three modes, every worked solution replayed in tests and in a browser |

## Phases 5–7 verification

- Run `npm run check`, then open [the city map](http://127.0.0.1:5173/#Map). Results are in the [test report](TEST_REPORT.md).
- Open: learner sessions, physical phones, a screen reader, and an expert read of the lesson texts.

## R1 verification

- Run `npm run check`. See the [test report](TEST_REPORT.md), [performance measurements](PERFORMANCE.md) and [deployment guide](DEPLOYMENT.md). The release archive flow was replaced by the server-side `scripts/deploy.sh`.
- Public hosting remains unverified. Test on physical hardware and review the open performance items before considering rollout. No authorization to deploy.

## Q1 verification

- Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` and open [TR-02](http://127.0.0.1:5173/#TR-02). Run the first query, and A01 and B13 turn coral with ×. In [TR-03](http://127.0.0.1:5173/#TR-03), step to 4 and both confirmations hang over B12.
- 229 tests, lint, format, types and build pass. Browser results and open items are in the [review](UX_REVIEW.md).
- Open before release · learner sessions, physical phones and a screen reader.

## C1 verification

- Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`. Use the mission picker or open [TR-02](http://127.0.0.1:5173/#TR-02), [TR-03](http://127.0.0.1:5173/#TR-03) or the [debrief](http://127.0.0.1:5173/#Report). Recheck three saved repairs and their causes to light the stadium.
- `npm run check` passed 217 tests in 24 files, lint, formatting, types and production build. The browser walkthrough, test-only extension evidence, externally created commits and remaining device checks are in the [handoff](HANDOFF.md). See [authoring](AUTHORING.md) for the two pack paths.
- Phase 4 remains unstarted. No push or deployment by this lead.

## V1 verification

- Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` on main. Trace Asha's request, run the test to see the line grow, tap the cache plot twice, then run again to open Gate 4. Display explains what each shape means.
- 162 tests, lint, format, types and build pass. The 3D and map views read the same engine frames. Browser, layout, accessibility and performance results are in the [handoff](HANDOFF.md).
- Open before release · a physical phone, a low-end laptop, a screen reader and a learner session.

## Historical Step 4 · I1 verification

- E1 fast-forwarded first. U1 merged into main at d756b85. The [entry and contract](API_CONTRACT.md) now use the real simulator. The production module list excludes the fixture adapter.
- Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` on main and visit [Stack City](http://127.0.0.1:5173/). Start with Asha's trace, then run the baseline, install the event cache, rerun and switch to the surge.
- `npm run check` passed lint, formatting, strict types, all 112 tests and the production build. Engine and gameplay checks cover all seven rows. Pending at tick 100 is 600 for baseline, 0 for warm cache and 300 for warm cache under the surge. The upgraded database clears both mixes.
- See the [lead checkpoint](HANDOFF.md) for keyboard, language, touch, replay and responsive checks. Sessions are in memory. The SVG district and inline phone tabs remain in use. V1 needs a separate assignment.

## Historical Step 2 · Shared foundation update

- [Contract v1](API_CONTRACT.md) covers the typed boundary, seven deterministic samples, English and Roman Hinglish, optional Three.js loader and future module paths. The preview shows static samples only.
- Clean npm ci with lifecycle scripts disabled, npm run check and npm run test:shared passed on main. Lint, formatting, strict typecheck, 11 tests in 4 files and Vite build passed. Loopback HTML and transformed entry returned HTTP 200. WebGL2 success used a mocked probe and real Three.js constructors. Browser rendering and worker implementations remain untested.
- Starting point was 4f840dc for all checkouts. After the reviewed local commit verify all three HEADs with git worktree list --porcelain and check each status. Preserve the lead's private library outside Git. Stop after verification.
- Pre-stage review passed for 22 explicit project files, 151 locked dependencies, unchanged private inputs and both generated output files. See [handoff](HANDOFF.md) for the final checks and remaining limits.

## Historical Phase 0 recheck · Evidence and open decisions

| Area | Current evidence | Outstanding check |
|---|---|---|
| [Library and sources](RESEARCH.md) | 4 families, 38 PDF paths, 37 distinct files, 35 provisional title groups. All path and digest pairs unchanged. 85 candidate links agree across two automated checks. | Offline Q1 first, then remaining Q, S and B checks. Four heading-only files and two provisional OCR cases need visual checks. No lesson cites a private chapter. |
| [Ticket Rush](GAME_DESIGN.md) | Nine skills, prerequisite probes, bilingual feedback, measurable repairs and changed scenarios. | Test with learners, including a keyboard-only path. The five booking schedules remain paper cases. |
| [Architecture](ARCHITECTURE.md) | Sync S0 contract preserved. Plan covers 3D and list views, versioned modules, local SQL, saves and all owner-supplied VPS properties. | Verify browser binding, asset sizes, devices and static release recovery in their assigned phases. No host checks. |
| [Roadmap](ROADMAP.md) | Existing main, sc/engine and sc/ui checkouts began this review clean at 4f840dc. Codex engine and Claude Code UI scopes are documented. | No workers started. Future database, ML systems, RAG, agentic AI and engineering packs need separate authorization. |

**Phase 0 handoff.** See the [lead checkpoint](HANDOFF.md) for the source audit and prior verification. The Step 2 update carries the reviewed public documents to both workers. Private materials stay in the lead checkout.

## Historical Step 2 · Lead baseline · 25 December 2026

- Owner authorized S0 only. The [contract](API_CONTRACT.md) defines both worker entry points, commands, seven versioned TR-01 cases, fixture-only mock and file ownership.
- npm ci with lifecycle scripts disabled passed from the local cache. npm run check passed strict typing, seven tests across three files and the Vite production build. npm run test:shared also passed. Tests cover all seven expected rows, input rejection, freshness, trace samples, DOM startup and Vite file access. No engine, full interface or browser gameplay test yet.
- Before staging, the index was empty, all 38 PDFs matched the local inventory, all private files were ignored and the 26 reviewed paths contained no private data detected by the audit. No private inputs in the two generated output files.
- Checkout check for completion and resume · git worktree list --porcelain must show main, sc/engine in the engine sibling and sc/ui in the UI sibling. All start at the same baseline HEAD. The local Git listing records absolute locations and IDs. Confirm clean status in each. Never recreate an existing tree.
- E1 and U1 remain unstarted and require the owner's Step 3 instruction. No worker may change shared files. I1, remote Git operations and deployment are outside Step 2.

## Historical Phase 0 review · 25 December 2026

- [Research](RESEARCH.md) records 38 PDF paths, 37 unique documents and 35 tentative title groups. All private chapters await offline semantic review. Start with the Q1 candidate queue. Preserve the local audit outside version control.
- [Game design](GAME_DESIGN.md) defines the three missions and transfer conditions. Seven queue calculations and eight SQLite result comparisons checked. The five race schedules remain design cases.
- [Architecture](ARCHITECTURE.md) sets browser and VPS budgets. Browser performance, SQL binding protections, learner outcomes and real hosting remain untested.
- [Roadmap](ROADMAP.md) specifies the future Codex engine and Claude Code UI assignments. No workers active. Only Step 1 was authorized.
- Next possible assignment is S0 after separate owner authorization. Recheck the [lead handoff](HANDOFF.md), unborn main, missing upstream, empty index, local privacy rules and actual work before changing anything. Do not fetch, initialize Git again or infer authorization to commit.
