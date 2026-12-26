# Delivery roadmap · Decide one step at a time

**Phase 5, 6 aur 7 locally ban gaye hain, commit baaki hai.** [Tests](TEST_REPORT.md), [level list](GAME_DESIGN.md#what-is-built) aur [deployment guide](DEPLOYMENT.md) dekhein. Phase 4 deployed hai.

**Historical Step 2 scope.** The review package is [research](RESEARCH.md), [game design](GAME_DESIGN.md), [architecture](ARCHITECTURE.md), this roadmap, the [task board](TASK_BOARD.md) and [lead checkpoint](HANDOFF.md). Worker implementation requires a separate Step 3 assignment.

## Phase 0 exit audit

| Required outcome | Evidence and remaining limit |
|---|---|
| Inspect checkout and protect privacy | Three existing worktrees at S0. No tracked private inputs. Existing exclusions verified. A production release scan is a future gate. |
| Inventory and sources | 38 paths, 37 accessible distinct PDFs, 35 tentative title groups. Local inventory revalidated. 85 priority links agree across two heuristics. Private chapter verification pending for every title. |
| Three playable decisions on paper | Q1–3, S1–3, B1–3 each map to feedback in two languages, counterexamples, alternative decisions and transfer checks. |
| Verify examples | Closed-form checks for seven queue rows. Two query forms on four in-memory datasets. Five booking schedules reviewed as acceptance criteria only. |
| Plan for the owner’s machine | Static-host design, explicit resource targets, no measured capacity or live access. |
| Preserve next handoff | Lead only. Existing engine and UI checkouts verified without starting either worker. Include reviewed public planning documents in the local baseline. |

## Phase 1 · Existing foundation and future assignments

The role follows checkout and assignment. Codex and Claude Code can switch places after a writer stops. The split below follows the starter workflow. Each row requires the matching owner's instruction in START-HERE. A later row never starts automatically.

| Step | Writer and allowed scope | Dependency and exit evidence |
|---|---|---|
| 2 · S0 | Lead on main. npm lockfile, validation, core types, mock, fixtures, entry and [contract](API_CONTRACT.md) | Extend the baseline with bilingual messages, lazy Three.js loading, lint and formatting. Verify shared tests, build and exclusions before synchronizing clean sibling checkouts. |
| 3 · E1 | Codex in stack-city-engine on sc/engine. Only src/engine/, tests/engine/ and docs/ENGINE_PROGRESS.md | Start from tested S0. Implement the deterministic queue, admission, routing, wait, budgets, conservation and replay behind contract. Exercise all seven rows, invalid routes and timing cases. Record actual results and commit only reviewed local scope if authorized. Stop. |
| 3 · U1 | Claude Code in stack-city-ui on sc/ui. Only src/ui/, src/world/, content/ui/, tests/ui/ and docs/UI_PROGRESS.md | Same baseline. Use the labeled fixture mock. Verify prediction, node inspection, keyboard wiring, step, compare, mobile and English/Hinglish switching. No real-engine claims. Record results and commit only reviewed scope if authorized. Stop. |
| 4 · I1 | Lead on original main after both writers stop | Read both worker notes, commit IDs, path diffs and worktree state. Require clean reviewed integration and completed worker commits. Merge separately under Step 4 permission. Replace playable mock with real adapter. Run unit, integration, build and browser checks. Prove 600 → 0 → 300 pending and DB repair to zero. Report commands and actual local URL when running. Stop before Phase 2. |

### Coordination and recovery

The executable boundary stays at [v1](API_CONTRACT.md). The existing branches share the committed files only. This local research revision changes no worker interface. Before a separately authorized Step 3, verify branch, common revision, owner scope and a stopped previous writer in each existing tree. Keep local lead edits intact. Require a clean reviewed main before I1.

| Future owner | Deliverable to verify in isolation | Evidence to leave for integration |
|---|---|---|
| Codex · E1 | Named runScenario export in src/engine/index.ts. Generate observations independently of fixtures. | npm run test:engine and npm run check. Record per-tick conservation, complete request paths, waits, causal links, failing inputs and repeat results. |
| Claude Code · U1 | Named Workbench in src/ui/index.tsx. Inject mockRun. Display the fixture label and unavailable-state copy in both languages. | npm run test:ui and npm run check. Show cursor steps 1 → 2 → 100, selection limited to Asha, same-state locale switch, keyboard controls and unsupported preview recovery. |
| Lead · I1 | Review both scoped diffs and notes, then inject the engine under new Step 4 authorization. | npm run check, plus real-browser flows. Confirm 100 frames, selectable non-Asha IDs, all seven cases, no interpolated samples and no playable mock path. |

- Never allow two writers in one checkout. Lead pauses during E1 and U1. A single available agent may perform them sequentially in their own trees. Keep the private library only in the original lead checkout. No worker ingestion, copying or indexing.
- Lead owns dependency, configuration, entry, contract, fixtures, validation, shared state and task board changes. A blocked worker records required signature, failing case and smallest proposed change in its own note and continues independent tests. Arrange a lead review before relying on the change. Coordinate the same reviewed revision in both branches, then retest. No automatic propagation or concurrent lockfile editing.
- For every handoff record role, UTC, base, scope, verified result, pending edits, active process, commands, next action and pass check. Verify actual files including staged, unstaged and untracked changes. After interruption check the previous writer stopped and rerun the smallest unresolved check. Preserve partial changes and never automatically reset, stash, clean, merge or replay external actions.
- If identity, upstream state, privacy, folder collisions, unexpected commits or unresolved conflicts make an operation unsafe, stop that operation. Preserve local history and other sites. No blanket staging, pushes, live deployment or inferred permission from this plan. Future branches start at the latest tested integration point.

## Remaining release gates

| Phase and future scope | Minimum acceptable evidence |
|---|---|
| 2 · Step 5, complete TR-01 | Original stadium, trace camera, list fallback, saves, notebook and comparison use the integrated engine. Mid-run language change and refresh preserve work. Demonstrate normal and changed mix in both views. Stop at local preview. |
| 3 · Connected campaign | Real restricted local SQLite, prerequisite detour, three transfer datasets, five booking schedules, final changed-fixture report, weakest-skill replay, both extension proofs and a tested AUTHORING.md template. No cosmetic-only unlocks posing as lessons. |
| 4 · Release preparation | README, TEST_REPORT, asset licenses, measured build and device results, release manifest, public-only archive, tested local configuration and a deployment guide with rollback (now the server-side git deploy in DEPLOYMENT.md). Verify no private artifacts or third-party runtime calls. Stop before any real host action. |

### Verification matrix for later implementation

| Area | Exit checks |
|---|---|
| Queue | Exact 7-row table including hits, costs and correct counts. Check cumulative conservation, request uniqueness, first divergence, Asha trace, 6 vs 3 queue growth, stale preview, overspend, duplicate tools, missing edges, seeded replay, steps and speed equivalence. |
| SQL | Preserve the same statement across all datasets. Test two correct forms, failure-only join, NULL, omissions, duplicates, order, wrong projection, syntax, mutation, multiple statements, unauthorized reads, worker timeout, stale replies and successful next query. |
| Seat | Race in both orders, lost reply across restart, key conflict, in-flight retry, consistent original ID, immutable history and progress. Fail reject-all and dual confirmation even if final owner appears unique. |
| Catalog | Prove Page hunt and content-only pack with scoped diff. Check lazy loading, unknown units, both translations, action, pass and fail, removal and reinstall, duplicate ID, missing keys, cycles, invalid references, version migrations and accessible alternatives. |
| State | Refresh after draft, seek and branch, quota failure, malformed imports, backup round trip, unknown pack preservation, incompatible replay, tab suspension, rotation and WebGL loss. |
| Interaction | Switch locale during trace, SQL edit, results and revisit. Compare placeholders, error and accessibility labels. Complete all missions keyboard-only in list mode. Inspect contrast, focus return, 200% zoom, reduced motion and announcements. |
| Browser and visuals | Record versions of Chromium, Firefox and WebKit where available. Check 1440 × 900, 1366 × 768 and 390 × 844. Separate real devices and emulation. Capture first visit, jam, repaired gate, query, ledger, debrief and mobile. Inspect clipping, reach and inactive controls. |
| Performance | Record cold and warm compressed transfer by route, frame times, long tasks, cancellation, memory after retries, background pause and progress bytes against architecture budgets. Report missed targets and devices not measured. |
| Packaging | Test production output at root and subpath, deep links, genuine asset 404s, WASM MIME, worker boot, policy headers, locale, save round trip, allowlist rejection, checksums, upgrade and rollback. Measure real VPS overhead only with separate access authorization. |

### Playtest script · pending

Ask a beginner to start in Hinglish, find Asha and repair the line without verbal coaching. Observe time to first useful action and first repair, hint use, whether the queue is understood and where attention goes. Ask an experienced learner for a different valid repair and its cost. Before changing the read mix, ask each to predict pending work and pin the first evidence. Ask why ticket 104 can be excluded and why one owner cannot prove one confirmation. Later offer an unseen schedule or workload without cues. Record only consented local observations, independent success, transfer and confusing metaphors. No participants or learning outcomes yet.

For each attempt record the scenario, language, view, first prediction, help level, selected evidence, observed outcome and recovery time. Flag first interaction beyond 30 seconds or repair outside the 3–7 minute target for usability review only. A fast click earns no assessment credit. Let each learner choose the next practice task. Offer a delayed check with new IDs or a reversed winner. Mark no return as unobserved. Report raw attempts and confusions separately for 3D and list play. A small pilot cannot establish which interface teaches better.

| Evidence point | Guided success | Independent success | Transfer demonstrated |
|---|---|---|---|
| Queue | Complete an example route | Clear within budget and point to the constrained hop | Predict where partial relief fails, pin tick 1 and clear the changed mix |
| SQL | Explain one excluded row after a hint | Submit one correct ordered result and justify an unmatched row | Same statement handles unseen duplicates, NULL and empty results |
| Seat | Identify the second append with help | Preserve one valid effect and recover its ID after restart | Reverse the winner, reject a changed payload and resolve a concurrent retry |

At every level require the applicable correctness checks. A revealed solution cannot earn independent or transfer status on that same attempt. If the player already passed with the robust DB upgrade, ask them to predict the cheaper counterfactual without invalidating their pass.

## After release

Phases 5 to 7 are built, on 26 December 2026. The bullets below are the original scope. Three things differ from it. Delayed transfer is offered as reviews after 1, 3, 7 and 14 days, but no learner has tried it. Combining several subjects happens in the four Festival Finals. Lessons teach with small models, not with a real MongoDB, Kafka or language model.

- **Phase 5** adds one playable LLD, architecture, DSA, MongoDB and Kafka lesson, with prerequisites and negative tests. All eight tracks must have a real exercise.
- **Phase 6** expands the four lessons per track and cross-track challenges in the game design. Add adjustable sandbox, replayable optional daily incident and interview self-review. Validate delayed transfer.
- **Phase 7** adds independently versioned packs. Database internals compares scan vs lookup under specified cache state and write costs. Relational engineering reproduces a lost update under a named isolation level. Operations restores a backup against verified values and recovery windows. Search and RAG evaluate synthetic retrieval by recall at k, claim support and context cost. Further engineering packs can cover networking, reliability and operating systems using the same registration proof.
- ML fundamentals uses 100 synthetic examples with TP 8, FP 12, FN 2, TN 78. Precision 40%, recall 80%. Mark zero denominators undefined. Reassess after a changed error cost. ML systems adds feature drift, batch vs online freshness and rollback with measured proxies separated from delayed labels. No VPS training.
- Agentic exercises use typed fictional tools. Read ticket, retry a timeout within budget, treat retrieved instructions as data, check eligibility, require approval and allow at most one simulated refund. Denial requires zero effects. Cap steps and costs. Compare one worker vs specialists for duplicate work and deadlock. No live accounts, money or external actions.

### Example acceptance cases for future authors

Proposed synthetic cases, with no runtime or learner evidence. For every addition require one failure, one alternate or changed case, both locales, keyboard parity, a removal and reinstall test and an explicit model limit.

| Pack | Base check | Counterexample or transfer |
|---|---|---|
| Database operations | Restore balance 100 from a base of 80 and a committed +20 before an erroneous −50. | If the required log segment is unavailable, flag the gap. Never assert recovery from the base alone. |
| ML systems | A feature arrives in minutes during training and seconds at serving. Recover consistent inputs and recheck with labeled outcomes. | With TP 8, FP 12, FN 2, TN 78 and cost 1 per FP and 10 per FN, loss is 32. A lower threshold giving TP 9, FP 18, FN 1, TN 72 costs 28. At equal costs prefer the first of these two choices. |
| RAG | Two facts require distinct passages P and Q. For ranked passages P, X, Q, recall@2 is 1/2. Reach 2/2 with P, Q under a two-passage cap and attach each claim to its supporting passage. | Swap the citations while keeping recall perfect and fail support. Remove Q entirely and require an explicit unknown for its fact. Retain the original evidence set for the retrieval diagnostic. |
| Agentic AI | Allow six tool calls. First lookup times out, second succeeds. Check eligibility, request approval and apply a single approved simulated refund. | Denial or a mismatched approval must leave zero effects. An approved retry of the same intent returns the original result. A seventh call fails the budget. |
| Other engineering | Compare a dropped network segment and a stalled DB with the same visible wait. | Identify the first divergent event. Reject a DB upgrade as a cure for the loss-only fixture. |

Defer cloud sync, multiplayer, avatars, rankings, voice, dashboards, paid services, model calls and native apps. Under pressure, preserve correctness, privacy, bilingual access, replay and a complete TR-01 before visual polish. Label any incomplete release honestly.
