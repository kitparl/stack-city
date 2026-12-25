# Stack City · Task ownership

Only the lead edits this table. Worker progress arrives at integration. It is not synchronized live.

| Assignment | Owner | Depends on | Actual status | Exit check |
|---|---|---|---|---|
| P0 · Research | Lead | Owner start | Delivered with private chapter gaps | Coverage report, documents and first mission evidence |
| S0 · Shared baseline | Lead | P0 | Baseline verified, see checkout check below | Contract, fixtures, tools and isolated branches |
| E1 · Queue simulation | Engine | S0 | Unstarted | Seven queue cases, invalid routing and deterministic replay |
| U1 · Controls | UI | S0 | Unstarted | Keyboard-operable flow against shared fixtures, both languages |
| I1 · Integration | Lead | E1 + U1 | Unstarted | Controls drive real engine and tests pass |
| V1 · Stadium | Lead assigns | I1 | Unstarted | 3D and accessible views share one engine |
| C1 · Campaign and extension proof | Lead assigns | V1 and owner scope | Unstarted | Four SQL datasets, five schedules, debrief and two extension paths |
| R1 · Release preparation | Lead | C1 and owner scope | Unstarted | Measured build, exclusion tests, local rollback and runbook only |

## Step 2 · Lead baseline · 25 December 2026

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
