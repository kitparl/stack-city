# TR-01 · Shared contract v1

This baseline exposes a static fixture adapter and a minimal mount. The next two assignments share one commit. Only the lead changes this document, the package and lock, tool configuration, shared core, entry and shared tests. See [game rules](GAME_DESIGN.md) and the TR-01 section of the master brief.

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

The two sibling checkouts already exist. Before Step 3, confirm main, sc/engine and sc/ui share the tested baseline. Start only the role the owner assigns. Do not initialize Git, switch another writer's branch, install extra packages, copy the private library or share node_modules across trees. Record a checkpoint before editing. Neither worker changes docs/HANDOFF.md or docs/TASK_BOARD.md.

| Checkout and role | Owned paths | Required worker exports and checks |
|---|---|---|
| stack-city · main · Lead | Shared files and integration | npm run check, npm run test:shared |
| stack-city-engine · sc/engine · Codex E1 | src/engine/, tests/engine/, docs/ENGINE_PROGRESS.md | Named runScenario in src/engine/index.ts satisfying RunScenario. Run npm run test:engine then npm run check. |
| stack-city-ui · sc/ui · Claude Code U1 | src/ui/, src/world/, content/ui/, tests/ui/, docs/UI_PROGRESS.md | Named Workbench in src/ui/index.tsx accepting WorkbenchProps and returning React JSX. Run npm run test:ui then npm run check. |

The worker directories and notes are deliberately absent until their owners create them. Worker test commands target their future suites and will report no tests on S0. Use tests/**/*.test.ts or .test.tsx. Vitest defaults to Node. UI DOM tests start with the jsdom environment directive shown in tests/shared/mount.test.tsx. Keyboard and locale tests belong in U1. Run npm run dev for the loopback development server, using the URL Vite prints. No server needs to stay running.

- npm run check runs lint, format:check, strict typecheck, all tests and the Vite build. npm run test:shared runs only shared tests. npm run build writes ignored dist from src/index.html.
- Biome treats lint warnings as failures. npm run format writes configured inputs. Workers must scope formatting to their own existing paths, for example `npm run format -- src/engine tests/engine` or `npm run format -- src/ui tests/ui`. Never bulk-format another role's files.
- src/main.tsx is lead-owned. It discovers exactly ./ui/index.tsx at build time. In S0 it mounts a fixture-only notice. In U1 the named Workbench receives mockRun through its runScenario prop. U1 must display a persistent simulated-fixture label in both languages. Only I1 injects the real runScenario after local review and removes the mock from the playable route.
- The engine must work without React or fixture imports. E1 tests can import the fixtures as oracles. UI code must not import src/engine. If a shared change is necessary, record the smallest request in the worker note. Continue independent work and coordinate a reviewed baseline update with the lead.

## Exact shared exports

Use relative imports. Both worker entries use ../core/tr01/contract. Only U1 and tests may consume fixtures. E1 implementation must remain independent. From tests/engine or tests/ui use ../../src/core/tr01/contract or ../../src/core/tr01/fixtures. No default exports or path aliases.

| Module | Runtime names | Type names |
|---|---|---|
| src/core/tr01/contract.ts | RULES, costOf, specSchema, commandSchema, traceSchema, frameSchema, runSchema | Upgrade, RunSpec, ControlCommand, TraceEvent, Frame, RunResult, RunScenario, WorkbenchProps |
| src/core/tr01/fixtures.ts | fixtures, fixtureSchema, mockRun | Fixture |
| src/core/tr01/messages.ts | previewMessages | — |
| src/platform/locale.ts | locales, isLocale | Locale, Localized<T> |
| src/platform/three.ts | loadThree | — |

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

- Validate unknown input with isLocale. The IDs are `en` and `hi-Latn` (Roman Hinglish). Localized<T> requires matching catalog shapes. Use `previewMessages[locale].notice(fixtures.length)` for a count-aware notice. Other keys match fixture.unavailable and the four design errors below.
- The mount shows both languages until U1 supplies Workbench. U1 owns its own labels under content/ui and the future switch. Reformat the same observations on language changes. Preserve command history, draft, pin, cursor and budget. Keep identifiers, commands and metrics stable. No preference storage yet.
- A future view can await loadThree() on demand. It resolves to null if WebGL2 is unavailable or to Scene, OrthographicCamera and WebGLRenderer constructors. Retain HTML controls and allow retry on a rejected import, renderer failure or context loss. The caller owns renderer disposal and scene cleanup. S0 never requests Three.js from the entry. No 3D work is required for U1.

### Future module extension

Keep TR-01 v1 stable. Reuse an existing adapter for a data-only exercise with reviewed fixtures, positive and negative tests and both languages. New inputs outside v1 require a versioned schema. A new mechanic adds a trusted adapter with validation, observations, replay, evaluator, accessible workbench and migrations. Keep persistence and skill IDs independent of the scene. Introduce bounded build-time discovery and lazy imports when a second module is needed. Do not evaluate scripts embedded in content.

See [architecture](ARCHITECTURE.md) for the content-only and Page hunt extension checks. The current entry discovers only the U1 export. There is no general pack loader or save format yet.

### Input and control semantics

RunScenario is synchronous (spec: RunSpec) => RunResult for this small bounded exercise. WorkbenchProps contains runScenario. The adapter accepts a validated design, returns a complete observation for playback and does not schedule wall time. A future asynchronous transport must preserve these semantics. No worker thread protocol or save format is required in S0.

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

Pinned npm versions and integrity hashes are in package-lock.json. Direct packages are MIT except TypeScript (Apache-2.0) and Biome (MIT or Apache-2.0). Compatibility references include [Vite](https://vite.dev/guide/), [Vitest](https://vitest.dev/guide/), [React TypeScript](https://react.dev/learn/typescript), [TypeScript strict](https://www.typescriptlang.org/tsconfig/strict.html), [Zod](https://zod.dev/), [Biome](https://biomejs.dev/reference/configuration/) and [Three.js WebGL](https://threejs.org/docs/pages/WebGL.html). Keep the lockfile lead-owned. jsdom supports local DOM checks. Real browser acceptance remains a later task.

Vite uses src as its root, disables publicDir, restricts development file access and writes dist outside src. Use only public application inputs. No books, extracts, secrets, private notes, credentials, builds or local dependency trees belong in Git or in worker materials. The shared boundary smoke test uses synthetic paths. Deployment and a full release audit remain outside this assignment.
