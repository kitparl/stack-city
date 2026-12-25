# Stack City · Technical architecture

Phase 0 proposal · 25 December 2026 · No dependencies installed or pinned. Design for one local learner and a static release. [Mission rules](GAME_DESIGN.md) are authoritative within the owner brief. [Research](RESEARCH.md) lists the technical references and open validation work.

## Runtime and ownership

The browser owns play, simulation, grading and local progress. A developer machine owns content checks, licensed assets, tests and release builds. Only the lead's offline authoring environment can inspect private material. A generic CI job, if introduced, receives reviewed public inputs only. The India VPS serves a versioned static site over HTTPS. Gameplay must continue with no network after all assets for that activity load.

Proposed fresh stack is strict TypeScript, React, Vite, native HTML and CSS, a small reducer-based store, schema validation, dedicated workers, IndexedDB, Vitest and Playwright. Prefer npm with one lockfile because this checkout has no package convention. Review licenses, versions, Node compatibility and actual browser support before pinning. Direct Three.js arrives with Phase 2, SQLite WASM with Phase 3. Keep a renderer-free path from the first mission. No paid APIs or infrastructure dependencies.

| Boundary and likely paths | Writes or owns | Must never decide |
|---|---|---|
| Shell, src/app | Navigation, lifecycle, settings, resume and notebook | Domain behavior or one switch per subject |
| Core, src/core | Validated catalogs, ID references, shared commands, outcomes, replay and skill aggregation | Draw calls, translated text or district-based mastery |
| Platform, src/platform | Worker lifecycle, keyboard action mapping, local storage, localization, asset resolution | Correct solutions |
| Content, content per pack | Story, evidence IDs, objectives, scenarios, hints, budgets and both locales | Executable callbacks, remote scripts or untrusted paths |
| Engine, initially src/engine | Authoritative state, validation, domain events, observations and snapshots | React state, wall clock, renderer, network or vocabulary |
| Workbench, src/ui and src/world | Drafts, focus, scene, lists, inspector and camera | Authoritative counters or grades |
| Assessment, trusted evaluator per mechanic | Invariants, alternate fixtures, evidence references and skill outcomes | Timing a learner, scoring cosmetics or counting clicks |
| Later mechanics, src/modules per ID | First-party adapter, workbench, migration, tests and optional worker | Core persistence format or global routes |

Shared typed contracts, fixtures, schema, configuration, dependencies and entry point belong to the lead. Reserve the first worker paths exactly as in [Roadmap](ROADMAP.md). Isolate the initial queue engine behind the same adapter a later module will implement. No directory creation is needed in Phase 0.

### Proposed message flow

1. Shell resolves a mission manifest, checks locale and prerequisites, loads the selected adapter and creates an attempt. IDs are stable strings. Validate every data boundary, including replies and restored state.
2. UI presents a tentative change with budget preview. The engine validates port types, edges, bounds, cycles, cost and supported operations. Reject without partial mutation. Only the explicit unsafe preview can produce a stale route. Mark it ineligible.
3. Send schema version, attempt ID, run generation, command sequence, request ID, kind and bounded JSON payload. Distinguish design edits and start, pause, step, speed, seek, cancel and reset from domain commands. Advance only on accepted logical actions. Batch observations and events, acknowledge last accepted sequence, apply backpressure and reject unknown or out-of-order responses. Ignore old generations after reset.
4. The workbench reads observations, never counts glyphs. The evaluator consumes final observations, complete relevant events and rubric. Emit pass, retry or needs-review with named checks, boolean results, evidence sequence numbers, message keys, typed values and skill evidence levels. Shell aggregates skills only after a valid final response. Errors and cancellations preserve drafts.
5. Persist accepted batches and milestones. Start a new generation after a worker loss, replay from the last valid snapshot and compare with recorded state. Offer a clean rerun if recovery fails.

### Determinism and replay

Initialize with scenario and seed. Validate, advance, observe, serialize and restore by version. Snapshots are JSON-compatible and finite. A trace entry has sequence number, logical time, entity ID, kind, optional earlier cause sequence and typed payload. Tie-break same-time commands by stable order. Never couple logical progress to animation, translated text or device time.

- **TR-01** uses the fixed 100-tick FIFO in the design. Maintain arrivals, per-node admissions, hits, DB service, queued IDs, wait ticks, correct and incorrect completions, stale IDs and credits. Check conservation at each tick and unique completion per request. Preserve the pinned trace even when drawing aggregates. Compare actual node work and cost separately. Buying API changes cost and capacity without changing the queue.
- **TR-02** treats each execution as a logical action. Save the submitted statement locally, fixture and SQLite versions, bounded typed columns and rows, error codes and first differing row. Recreate an empty in-memory database for each fixture. Never compare SQL spelling.
- **TR-03** orders lane events explicitly. Simulated durable state includes seats, scoped keys, payload, result IDs and effect history. Volatile reads, pending replies and per-process maps are separate. Commit seat, confirmation and replay result in one modeled transition. A story restart clears volatile state. A real browser worker crash instead recovers the attempt. Keep these operations distinct.

Store mission, scenario, content, rules, evaluator and engine versions, seed, ordered commands, branch parent and seek position. For TR-01 start with checkpoints every ten ticks plus final, at most eleven including initial. Reconstruct intermediate traces on demand. Keep assessment evidence intact. Avoid per-frame history. Pause when hidden, provide 0.5×, 1×, 2×, step and rewind, and compare identical logical steps at each speed. Same-scenario comparison locks seed and versions, identifies first divergence and explains differences in cost and outcome. Label workload changes explicitly. Disable direct comparison of incompatible rules.

## SQL execution decision

Use the SQLite library inside a replaceable dedicated worker with a narrow message format shared by trusted app components. Use a private MessagePort and validate request IDs and fixture IDs. Do not depend on the deprecated Worker1 or Promiser API. A worker improves responsiveness and shares origin capabilities. It does not isolate storage by itself. Keep progress access entirely outside the SQL adapter, expose no network, filesystem, extension or JS bridge to SQL, and audit the actual binding. Require a separate restricted origin or a constrained builder if the trusted boundary cannot be maintained.

1. Load pinned, same-site, reviewed WASM lazily. Initialize fixtures through trusted statements, then enable defensive settings, disable trusted schema and extensions, lock down functions and tables, disable attachment and keep temporary state in memory. Allow only the required read operations on tickets and notifications and approved deterministic functions. Deny by default, including DDL, writes, connection changes, PRAGMAs, schema inspection and virtual tables.
2. Reject malformed input, embedded NULs and excessive UTF-8 length. Prepare with an engine authorizer active. Check readonly and a permitted result-producing statement. Walk the actual parser tail to ensure exactly one executable statement, permitting trailing whitespace and comments. Reject extra statements and parse errors before execution. A readonly flag alone can admit ATTACH. Never rely on regex or a disabled button.
3. Initial test ceilings per fixture are 8 KiB input, 16 columns, 256 rows, 64 KiB output, expression depth 20, 100,000 VM instructions via progress callback, 32 MiB SQLite heap where supported and a 2 s external execution timeout after initialization. Bound the WASM memory separately. These are proposed limits. Measure startup, legitimate queries and cancellation on slower devices before finalizing.
4. Stop on a limit, report a localized reason, discard partial grades and terminate the worker from the parent on timeout. Recreate with a new generation and restore the draft. Keep SQL, notes and raw errors out of network requests, analytics and remote logs. Validate prohibited inputs, cancellation and a subsequent successful query. If the binding lacks required controls, change it or limit play to a constrained builder and label real free-text SQL incomplete.

## Platform that can accept new subjects

Track, skill, campaign, mission, scenario, attempt and optional district have separate IDs. Campaigns order mission references. Tracks and skills relate many-to-many. A mission has one engine and can contribute to several skills. Districts only select art. An engine can render through an editor, list, table, timeline or notebook without a city.

| Contract | Required data and guarantees |
|---|---|
| Mission manifest | Schema, ID and content version, tracks, skills, prerequisite skills, localized title and objective, engine and version, workbench, assessment, base and transfer scenarios, hints, references, time estimate and optional theme |
| Engine and worker | Typed commands and observations, deterministic seed, serializable payloads, explicit restore migration and actionable validation message IDs. No callbacks across workers. |
| Unit and locale | Register unit ID, localized name, formatting and precision. Support an unfamiliar unit via its manifest label. Typed placeholders, plurals, native error plus explanation, glossary and accessibility strings in en and Roman Hinglish. Fail missing translations at build time. |
| Pack validation | Reject duplicate IDs, dangling refs, cycles, impossible prerequisites, invalid units and numbers, negative budgets, unsupported engines or versions, executable data, unsafe paths, missing tests or missing keyboard alternative. Validate before lazy discovery is published. |

**Content-only path.** Add a manifest, fixtures, scenarios, references, tests and two catalogs using existing engine, workbench and evaluator. Demonstrate a second SQL exercise with different tickets and the existing absence rule, without TypeScript edits. **New mechanic path.** Add a trusted first-party module with adapter, workbench, contract tests and migrations. Use a bounded Vite glob over reviewed folders at build time, lightweight metadata and lazy imports. Never load remote plugins or evaluate user content. Keep test packs out of production.

Prove both paths by scoped diff and tests. The ninth test-only subject, Page hunt, introduces pageReads, three pages and a list. Page P0 routes keys below 50 to P1 and the rest to P2. Target 73 belongs on P2. Issue a typed lookup, compare P0→P2 success with P0→P1 failure and count two reads either way. Verify registration, loading on demand, both locales, saved result, export/import, removal, explanatory deep link and restoration after reinstall. Shell, routing, save store, grade aggregation and language switching remain unchanged. Supply a tested pack template in the future authoring guide.

## State, reliability and privacy

- IndexedDB save envelope includes format, local profile ID, preferences, mastered skills and evidence, content versions, current mission, drafts, seed, command history, assessments, hints, bookmarks, review schedule and optional notes. Keep camera and focus separate from domain state. Persist before navigation and after accepted changes. Surface quota failures, retain the memory draft, offer export and retry.
- Aim below 5 MB for normal progress. Store retained replays separately. Start with a 20 MB replay budget, warn before eviction and protect pinned attempts. Rehydrate the current branch after refresh. Clearing site data may erase progress. There is no automatic cross-device sync.
- Validate size, nesting, schema, type and version before a JSON import preview. Back up current state, migrate a copy, retain unknown pack records, merge by stable attempt ID when safe and require confirmation for replacement or reset. Transactionally switch only after validation. A bad migration leaves the old save readable. Keep historical results labeled if old rules cannot replay. A text edit alone preserves replay compatibility.
- No accounts, personal identifiers required, telemetry, trackers, ads, third-party fonts, remote AI, real consoles, broker or database ports. Render personal input as text. Future sync requires separate authorization and review of identity, conflict resolution, retention, backups and abuse. Local grades are unsuitable for trusted rankings.

## VPS and release design

| Owner-supplied property | Planning implication |
|---|---|
| India data center, KVM Linux VPS, distribution and version unconfirmed | Verify OS and shared workloads only during authorized deployment work. |
| 2 vCPU, 4 GB RAM | Static delivery only. Build elsewhere. Measure incremental CPU, resident memory and swap against existing services. |
| 80 GB SSD NVMe | Check actual free space, log rotation, staged archive, current and previous releases plus old hashed assets before switching. |
| 600 GB bandwidth, billing period and counting rules unconfirmed | Track actual bytes for cold, warm and optional pack loads. |
| 1 Gbps advertised port, 1 dedicated IPv4 | No reliable concurrency estimate follows from these values. |
| Full root access, free SSL option | Prefer an unprivileged site-specific deploy user. Confirm domain, issuance, termination and renewal independently. |

With decimal units, reserving 20% leaves 480,000 MB per allowance period. At 5 MB per hypothetical cold load this gives 96,000 transfers, or 32,000 at 15 MB. These examples exclude overhead, bots, other sites, reloads and optional packs. They are neither forecasts nor player counts. No on-host builds, rendering, per-player processes, PDF processing, language model, ML training, Kubernetes, Redis, Kafka or database installation.

**Performance gates.** Target ≤5 MB compressed to first playable TR-01 including scene, scripts and fonts. Delay SQLite and unrelated packs. Recover from asset errors with retry and a list view. Target 60 FPS laptop and 30 FPS midrange phone in low detail, roughly 16.7 and 33.3 ms per frame. Profile frame distributions, stalls, repeated main-thread tasks over 50 ms, worker transfer and retry memory. Instance geometry, share materials, bake shading, limit lights, cap pixel ratio, pool packets and drop distant detail first. Document build ID, browser, hardware, network and measured cold and warm bytes. None measured yet.

### Release sequence for Phase 4 planning only

1. Build offline from reviewed inputs. Generate a checksum manifest for a strict allowlist of entry HTML, public catalog, hashed JS, CSS, worker and WASM files and reviewed fonts, media and translations. Resolve real paths, reject symlinks and unexpected files. Scan bundles and archives for private path markers, PDF signatures, source maps, dotfiles, secrets, notes, SQL drafts and backups. Test rejection with synthetic canaries. Git ignore rules alone provide no release guarantee.
2. Test root and /stack-city/ deployments locally. Configure the asset base, worker paths and deep-link fallback for navigation only. Return true 404 for missing assets. Serve application/wasm, compress supported responses, revalidate HTML and catalog, cache hashed assets immutably. Use a tested restrictive CSP allowing only required site scripts, workers and assets, disallow embedding and object content, avoid unrestricted evaluation and test WASM-specific needs. Avoid mandatory cross-origin isolation unless proven necessary.
3. Future runbook must parameterize host, base, site directory, release ID, deploy user, SSH port and existing proxy. Inspect virtual hosts, listeners, TLS, firewall, load and disk before changes. Reuse the existing proxy or test one lightweight Caddy configuration in isolation. No directory listing or repository web root. No privileged or host operation is authorized here.
4. Stage a versioned directory, verify checksums and smoke-test entry, deep link, asset MIME, worker, both locales, local save and restoration. Switch atomically, retain old hashed assets for open tabs, keep the last good release and roll back the pointer on failure. Saves remain separate. Check logs, certificate renewal, CPU, RAM, disk and transfer. Rehearse locally before any live authorization. Rebuild and retest migrations for each pack update.
