# Ticket Rush · Shared contracts

I1 connects the deterministic engine to the bilingual workbench. The static fixture adapter remains available to tests. Only the lead changes this document, the package and lock, tool configuration, shared core, entry and shared tests. See [game rules](GAME_DESIGN.md) and the TR-01 section of the master brief.

## Setup and repeatable checks

Tested locally with Node 22.15.0 and npm 10.9.2. Use a compatible Node version from package.json. In the root of each checkout check the branch and revision before work. Dependencies are local to each checkout. Run the install once on a fresh tree.

~~~sh
git worktree list
git branch --show-current
git rev-parse HEAD
git status --short --branch
npm ci --ignore-scripts --no-fund --no-audit --engine-strict
npm run check
~~~

The existing sibling checkouts preserve E1 and U1 at their reviewed commits. Run the integrated game from main using `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`. Keep node_modules separate for each checkout. Never switch another writer’s branch or copy private inputs into sibling trees. Record a role checkpoint before editing. Only the lead edits docs/HANDOFF.md and docs/TASK_BOARD.md. The table records the original ownership boundaries.

| Checkout and role | Owned paths | Required worker exports and checks |
|---|---|---|
| stack-city · main · Lead | Shared files and integration | npm run check, npm run test:shared |
| stack-city-engine · sc/engine · Codex E1 | src/engine/, tests/engine/, docs/ENGINE_PROGRESS.md | Named runScenario in src/engine/index.ts satisfying RunScenario. Run npm run test:engine then npm run check. |
| stack-city-ui · sc/ui · Claude Code U1 | src/ui/, src/world/, content/ui/, tests/ui/, docs/UI_PROGRESS.md | Named Workbench in src/ui/index.tsx accepting WorkbenchProps and returning React JSX. Run npm run test:ui then npm run check. |

Tests use tests/**/*.test.ts or .test.tsx. Vitest defaults to Node. DOM tests use the jsdom directive in tests/shared/mount.test.tsx. The mount test exercises the real entry beyond tick 2. tests/shared/gameplay.test.tsx drives Workbench with the engine and covers all seven scenarios, locale changes, replay, stale routing and pausing.

- npm run check runs lint, format:check, strict typecheck, all tests and the Vite build. npm run test:shared runs only shared tests. npm run build writes ignored dist from src/index.html.
- Biome treats lint warnings as failures. npm run format writes configured inputs. Workers must scope formatting to their own existing paths, for example `npm run format -- src/engine tests/engine` or `npm run format -- src/ui tests/ui`. Never bulk-format another role's files.
- src/main.tsx mounts Campaign. The TR-01 adapter in src/campaign/ticket.tsx injects runScenario from src/engine/index.ts into Workbench. The engine and playable UI have no fixture dependency. The UI reads frames and trace events from the injected adapter. Fixture preview tests explicitly pass a sample catalog alongside mockRun to retain sparse playback without probing the simulator at startup.
- src/core/tr01/assessment.ts exposes gradeFrame, Checks and Verdict. The UI and scene use the same checks as evaluate in src/engine/evaluate.ts. The engine evaluator also requires a complete engine run. Header metrics, playback and comparisons do not alter the simulation.

## Exact shared exports

Use relative imports. Both worker entries use ../core/tr01/contract. Only tests may consume fixtures. E1 implementation must remain independent. From tests/engine or tests/ui use ../../src/core/tr01/contract or ../../src/core/tr01/fixtures. No default exports or path aliases.

| Module | Runtime names | Type names |
|---|---|---|
| src/core/tr01/contract.ts | RULES, costOf, specSchema, commandSchema, traceSchema, frameSchema, runSchema | Upgrade, RunSpec, ControlCommand, TraceEvent, Frame, RunResult, RunScenario, WorkbenchProps |
| src/core/tr01/assessment.ts | gradeFrame | Checks, Verdict |
| src/core/tr01/fixtures.ts | fixtures, fixtureSchema, mockRun | Fixture |
| src/core/tr01/messages.ts | previewMessages | — |
| src/platform/locale.ts | locales, isLocale | Locale, Localized<T> |
| src/platform/three.ts | supports3D, load3D | — |
| src/platform/save.ts | preferencesSchema, parseSave, makeSave, createSaveStore | Preferences, Save, Parsed, SaveStore |

Schemas are strict Zod objects or unions. Use safeParse for external drafts and show localized validation issues. Use parse at a trusted boundary that must reject malformed data. Inputs and outputs are plain serializable values. Treat fixture exports and specs as read-only. Never mutate a caller's design.

~~~ts
import type { RunScenario } from '../core/tr01/contract'
import { fixtures, mockRun } from '../core/tr01/fixtures'

const adapter: RunScenario = mockRun
const warm = fixtures.find(f => f.id === 'warm')
if (!warm) throw new Error('Missing warm fixture')
const preview = adapter(warm.run.spec)
const finalFrame = preview.frames.at(-1)
~~~

### Localization and rendering

- Validate unknown input with isLocale. The IDs are `en` and `hi-Latn` (Roman Hinglish). Localized<T> requires matching catalog shapes. Fixture tests use `previewMessages[locale].notice(fixtures.length)` for a count-aware notice. Other keys match fixture.unavailable and the four design errors below.
- Workbench starts in English and exposes a language switch in the briefing and toolbar. Its catalog lives under content/ui. Reformat the same observations on language changes. Preserve command history, draft, pin, cursor and budget. Keep identifiers, commands and metrics stable. Preferences are saved, as described below.
- V1 replaces loadThree with two functions in src/platform/three.ts. supports3D() probes WebGL2. load3D(load) runs a dynamic import only where that probe passes and otherwise resolves to null. The city and campaign report both use this gate. They share the lazy stadium geometry and Three.js. The report renders a still view on state changes, with a CSS fallback. The SVG district remains as the Map view and takes over when WebGL2 is missing, the download fails or the context is lost.
- mountCity(canvas, events) in src/world/city3d/city.ts returns anchor, update, resize, setQuality, camera and dispose. It receives recorded frames and trace events and never calls the engine. layout, flow, rig and quality are renderer-free and tested in tests/world. Every request cube, lit seat, scoreboard number and warning is read from the shown tick. Trains, autos, boats and water are scenery, and the Display menu says so.
- mountStand(canvas) in src/world/city3d/stand.ts returns resize, show, spots and dispose. show takes a StandModel built from query rows or one recorded booking step and never grades anything. src/world/Stand.tsx hosts it and places page labels at spots. More than twelve seats, missing WebGL2, a failed download or a lost context leave the same labels in a flat grid. supports3D remembers a yes, because each probe opens a context.

### Campaign registration

Keep TR-01 v1 stable. Reuse an existing adapter for a data-only exercise with reviewed fixtures, positive and negative tests and both languages. New inputs outside v1 require a versioned schema. A new mechanic adds a trusted adapter with validation, observations, replay, evaluator, accessible workbench and migrations. Keep persistence and skill IDs independent of the scene. Use the bounded Vite globs in src/campaign/ticket.tsx and lazy workbench imports. Do not evaluate scripts embedded in content.

See [the authoring guide](AUTHORING.md) for tested content and mechanic paths. Mission hashes are #TR-01, #TR-02, #TR-03 and #Report. Missing optional missions have a recoverable route. The registry validates manifest fields, skill IDs, unit support, versions and prerequisite graphs before exposing modules.

### Saved progress

Workbench takes an optional store besides WorkbenchProps. src/main.tsx passes campaignStore(catalog), wrapping createSaveStore(). Without a store the game runs from memory, as the fixture tests do.

- The envelope is format stack-city-save, version 1, savedAt, preferences and packs. Each pack validates its own record. Unknown packs are kept as they are. The TR-01 record is recordSchema in src/ui/progress.ts. It holds designs, cursor, pin, evidence, notes and saved moments. Runs are never stored. They are recomputed from designs, so a record with other rules is refused.
- localStorage key stack-city/save holds the game. /previous keeps the copy replaced by an import or a reset. /damaged keeps a file that could not be read. A file from a newer version is never overwritten.
- This departs from the IndexedDB plan in [architecture](ARCHITECTURE.md). The record is a few kilobytes and must be written synchronously when the page closes. Reconsider when a pack needs more than about 1 MB. Two open tabs share one save and the last writer wins.
- Saving happens on pause, finish, edit and page close, never on each tick. Notebook evidence needs an engine observation at the shown tick. Reading, hints and fixtures earn none.

### TR-01 input and control semantics

RunScenario is synchronous (spec: RunSpec) => RunResult for this small bounded exercise. WorkbenchProps contains runScenario. The adapter accepts a validated design, returns a complete observation for playback and does not schedule wall time. A future asynchronous transport must preserve these semantics. No worker thread protocol is required.

- RunSpec carries version 1, missionId TR-01, nonnegative integer seed, mix normal or changed, upgrades array, routes with event and live destinations, and boolean preview. Every fixture uses seed 1. No random service order. Cost equals costOf(upgrades) in credits. RULES holds constants, timings, prices, mix counts, capacities and Asha's ID.
- Gateway → API is fixed. Route each class to database or cache. The cache must be present exactly when connected. Each of api, cache and database may be purchased once for 2, 3 and 5 credits respectively, total ≤5. API capacity changes from 12 to 24 only. Database capacity changes from 6 to 12. All live checks require database except in an explicit unsafe preview. Preview never earns credit.
- Reject before changing state. Custom design messages include design.duplicate, design.overBudget, design.cacheConnection and design.liveRequiresDatabase. Missing routes, extra fields, wrong types and unknown destinations produce schema issues with paths. No arbitrary graph edges exist in v1.
- ControlCommand is discriminated by type. configure carries spec, pin carries requestId (1–1200), speed carries value (0.5, 1, 2), seek carries tick (0–100). run, pause, step, reset, undo, redo and branch have no extra fields. The UI owns the cursor, speed, edit history and pin. The engine returns the same logical frames regardless of display speed. Commands are playback inputs, never a second simulation API.
- Configure after pausing. Store the baseline independently. Run obtains a result for the selected design and advances the cursor. Pause freezes it. Step advances one available frame. Seek 0 means initial empty state. Seeking only inspects. Branch explicitly before editing history. An edit starts a new run at zero and clears redo. Reset returns to zero with the current design. Undo and redo restore validated edits. Pin changes inspection only. Never interpolate missing fixture ticks or silently change the workload.

### Output and evidence

RunResult contains source, spec, frames and trace. The real adapter must validate input, answer valid designs independently of the fixture list, return source engine and pass runSchema. It must reject invalid specs without returning a partial success. A repeated spec must reproduce all ordered events and frames. Replay can seek a recorded frame directly.

- Frames are end-of-tick snapshots in ascending order. All counters except pending are cumulative counts or constant configuration cost. Per-tick work is the difference between successive cumulative totals. Do not describe a gap between samples as one tick. admitted has gateway, api, cache and database counts, with DB admissions counted at enqueue. cacheHits includes unsafe hits. databaseWork counts DB completions. arrivals equals correct + incorrect + pending. incorrect equals freshnessViolations. firstInvalidId is null until the first stale live completion.
- Engine output contains ticks 1–100. Each tick lasts 100 simulated ms. Admit 12 in fixed order, serve eligible warm hits, enqueue remaining work FIFO, consume DB capacity then snapshot. No drain after 100. Requests are numbered 12 × (tick − 1) + ordinal from 1. The first 9 normal or 3 changed ordinals are event reads. The rest are live. Asha is ID 12. Use request IDs rather than rendered particles to count work.
- Each TraceEvent includes increasing positive seq, tick, requestId, kind (event or live), type, node and optional causeSeq pointing to an earlier hop of the same request. Record admit at gateway and api, enqueue at database when applicable, then complete at cache or database if served. Link each hop after the first. Stable sequence resolves ties. At most 4,800 events. A pending request has no completion. Do not emit an event after completion for that ID.
- A complete event includes waitTicks equal to finish tick minus arrival tick. Freshness is fresh at DB, reused for cached event reads and stale for cached live checks. Same-tick wait is zero. For an all-cache preview identify request 10 on normal or 4 on changed as the first invalid request. A normal unsafe preview ends with 900 correct and 300 incorrect. Zero pending alone cannot win.
- UI presents observations. E1 must test FIFO, routing and conservation at each tick, complete traces including admission and causal links, waits, first divergence, unique completions, invalid previews, overspend and deterministic replay. Shared schema checks are guardrails and do not establish correct simulation behavior. A valid graded repair requires 1,200 correct, zero incorrect and pending, no staleness, spend ≤5 and preview false. Efficiency requires a passing cost ≤3. Fixture expected is test metadata only.

## Static fixture catalog

Each Fixture contains fixtureVersion 1, id, commands, expected and run. commands is an example playback sequence including configuration and pinning. The static mock returns a fresh copy of the matching source fixture result. Upgrade order is immaterial. Unsupported valid requests, other seeds and previews throw RangeError with fixture.unavailable. Show unavailable in the selected language. Invalid designs fail specSchema first. No fallback to a different case. The mock supplies ticks 1, 2 and 100 and only Asha's trace. Restrict scrubbing and inspection to real samples. The full engine must supply every tick and every request. Compare selected observations by tick and request, not the sample's local sequence numbers.

| ID | Mix | Upgrades | Correct | Pending | Hits | Cost | Expected |
|---|---|---|---:|---:|---:|---:|---|
| baseline | normal | none | 600 | 600 | 0 | 0 | retry |
| api | normal | api | 600 | 600 | 0 | 2 | retry |
| warm | normal | cache | 1200 | 0 | 900 | 3 | efficient |
| database | normal | database | 1200 | 0 | 0 | 5 | pass |
| api-warm | normal | api, cache | 1200 | 0 | 900 | 5 | pass |
| changed-warm | changed | cache | 900 | 300 | 300 | 3 | retry |
| changed-database | changed | database | 1200 | 0 | 0 | 5 | pass |

## Dependency and privacy notes

Pinned npm versions and integrity hashes are in package-lock.json. Direct packages are MIT except TypeScript (Apache-2.0) and Biome (MIT or Apache-2.0). Compatibility references include [Vite](https://vite.dev/guide/), [Vitest](https://vitest.dev/guide/), [React TypeScript](https://react.dev/learn/typescript), [TypeScript strict](https://www.typescriptlang.org/tsconfig/strict.html), [Zod](https://zod.dev/), [Biome](https://biomejs.dev/reference/configuration/) and [Three.js WebGL](https://threejs.org/docs/pages/WebGL.html). Keep the lockfile lead-owned. jsdom supports local DOM checks. See the [I1 handoff](HANDOFF.md) for browser checks and limitations.

Vite uses src as its root, disables publicDir, restricts development file access and writes dist outside src. Use only public application inputs. No books, extracts, secrets, private notes, credentials, builds or local dependency trees belong in Git or in worker materials. The shared boundary smoke test uses synthetic paths. R1 release checks are in the [test report](TEST_REPORT.md) and [runbook](DEPLOY_VPS.md). Live deployment requires separate owner approval.

## C1 · Campaign records

The v1 envelope remains readable without preferences.resume. Edits set that optional mission ID. An explicit hash takes precedence. Imports preview the timestamp and pack IDs and require confirmation. The 500,000-character limit applies to the whole save. Known records are validated and migrated before replacement. A damaged record blocks automatic disk writes, while the current session can continue in memory. Exports include drafts, saved solutions and notes. Treat the file as personal data. Two tabs still share one localStorage key.

### TR-02

- `submit(sql, sets, signal)` opens one dedicated worker and one private MessageChannel per attempt. A schema-validated request supplies a bounded list of fixtures. Each fixture gets a new in-memory database. Only the worker imports the pinned @sqlite.org/sqlite-wasm 3.55.0-build1 runtime (Apache-2.0 package, see its LICENSE.md). No OPFS database, network query service, progress API, extensions or learner-defined functions are used.
- [The authorizer](https://sqlite.org/c3ref/set_authorizer.html) permits SELECT, reads of tickets and notifications and a small function list. Query-only, defensive settings, untrusted schema, zero attachments and NO_VTAB are applied before preparing learner text. [Pointer-based prepare](https://sqlite.org/c3ref/prepare.html) advances by the SQLite parser tail, including comments and multibyte input. Reject multiple executable statements, bind parameters, EXPLAIN and any non-readonly or non-result statement.
- SQL input ≤8 KiB UTF-8, 16 columns, depth 20, 256 rows and 64 KiB output per dataset. SQLite heap ceiling 32 MiB. The [progress handler](https://sqlite.org/c3ref/progress_handler.html) checks every 100 VM operations with a 100,000-operation budget per fixture. The parent enforces 12 seconds for initialization and 2 seconds for the entire query batch after readiness. Abort, timeout and completion terminate the worker. The SQLite allocation ceiling excludes JS and WASM runtime overhead. Workers share the app origin. This boundary depends on the reviewed binding and trusted local code.
- Compare ordered integer/text pairs and exact headers across four datasets, including empty output. The separate challenge starts blank and adds a fifth dataset. No match by SQL text. A worked answer after an attempt counts as guided. A saved query, run metadata, note and pinned ticket travel in the SQL record. The report recomputes results. Client-side fixtures and progress are inspectable.

### TR-03

Two reads precede ordered claims. The simulation serializes local commit events and models response loss, pending retries, restart and key reuse. A durable claim stores the seat, confirmation effect and scoped result together. The key is customer, operation and request key. Seat is compared separately. No payments, messages, network calls or external transactions occur.

The verifier checks snapshots for one persistent matching effect, positive delivery, loser denial, replay identity and an unchanged second seat. Five schedules start fresh. The separate challenge combines reversed order, overlap, reply loss, restart and a changed payload. The record stores rules, schedule, cursor, tried policies, passing repairs, pin and notes. Traces are recomputed.

### Debrief

A module provides evidence per skill. The strongest demonstrated level wins across packs. Local review dates are separate and never reduce mastery. The three cause answers and successful rechecks of the queue, SQL and booking repairs light the stadium. Progress is a personal record, with no server attestation.
