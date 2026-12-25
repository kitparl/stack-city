# Ticket Rush · Research record

25 December 2026 · Lead · Phase 0. This is a design evidence record. The calculations and local SQL checks below validate examples. No player, browser build or hosting benchmark exists yet.

**Main finding.** Make the player defend the repair under a change. The cheap cache succeeds only for one mix. A failed notification can coexist with a successful one. One current owner can conceal two past confirmations. Each case gives the learner a specific counterexample to investigate.

## Local collection audit

The starting checkout contained instructions, two starter notes, one optional stadium reference PNG, four private book groups, Finder metadata and Git metadata. No project scripts, package manager selection, application, tests, design tokens, asset pipeline, existing contracts or lockfile. One unborn main worktree with an empty index. The supplied reference informed camera angle and emphasis only.

| Family | PDF paths | First occurrences in scan order | Outline | Contents signal without outline | Headings only |
|---|---:|---:|---:|---:|---:|
| Distributed systems and infrastructure | 10 | 10 | 8 | 1 | 1 |
| Software architecture | 10 | 10 | 8 | 1 | 1 |
| HLD | 8 | 7 | 7 | 0 | 0 |
| LLD | 10 | 10 | 7 | 1 | 2 |
| Total | 38 | 37 | 30 | 3 | 4 |

- Recursed through the project, including case variants and a PDF header check. No other book root, extra subject directory, external PDF or symlink found. One byte-identical cross-folder pair, grouped by local SHA-256. All 37 opened without encryption or a parse failure in the sampled checks. No guarantee of intact or complete editions.
- 14,435 PDF pages across distinct files. **35 provisional title families** from front matter matched against the brief. An apparent two-edition pair stays separate. Another pair has matching normalized text on 266 of 269 pages and different bytes. Keep both. No separate confirmation of System Design Interview Vol. 2 or Monolith to Microservices. Volume and edition claims require checking the actual title and rights pages. The candidate list cannot prove completeness.
- Offline pypdf checks used metadata, outlines, up to 24 initial pages and a midpoint. Native PDFKit surveyed page text locally. 35 files had substantial machine-readable samples. Two sparse LLD files received local Tesseract OCR on ten front pages each. OCR has no independent visual verification. Author signals or metadata on 36, copyright indicators on 29, edition terms on 19 with only 10 single candidates. PDF labels on 19 provide possible offsets. Printed pagination remains unverified. Ten files below 200 pages warrant a completeness check, including possible samples. Some short works may be complete.
- **Private chapters substantively verified — zero.** All chapters remain unread for citation purposes. Outlines, heading detection and OCR are structural discovery. The four heading-only items especially need a manual contents check. Offline matching yielded 449 candidate links to 428 distinct pages, with source, section when available, edition signals and page index. The matches can include indexes or unrelated mentions. None supports a lesson claim yet. No book text or images went to a model or remote service. Temporary page extracts and OCR renderings were discarded.
- The private ignored inventory, catalog, locator map and prioritized queue stay on the lead machine. First review Q1–Q3, then S1–S3 and B1–B3. A local reviewer checks definitions, surrounding pages, diagrams, printed page, edition, scope and conflicting examples before marking evidence reviewed. Keep only original explanations in the game. Rerun discovery on additions, reuse unchanged digests, preserve old reviews on rename, invalidate links affected by replacement or removal, retain distinct editions and publish coverage deltas separately. Never auto-update a lesson.

## Public evidence register

Checked 2026-12-25. Section labels identify what was used. Living documentation must be rechecked against pinned releases. Links are authoring references, never required network calls during play.

| ID | Source and section | Verified use and limit |
|---|---|---|
| L1 | [IES practice guide, 2007](https://ies.ed.gov/ncee/wwc/PracticeGuide/1), recommendations 1–5 and 7 | Space practice, alternate examples with attempts, combine verbal and visual evidence, retrieve and explain. The reminder intervals below are design choices. |
| L2 | [ISLS simulation meta-analysis](https://repository.isls.org/handle/1/6557), indexed abstract only | Support can differ by learning phase. Test optional guidance and fading locally. Full repository page was unavailable. |
| R1 | [Google SRE, four golden signals](https://sre.google/sre-book/monitoring-distributed-systems/) and [Queue Management](https://sre.google/sre-book/addressing-cascading-failures/) | Pair saturation with throughput, errors and latency. Waiting work accumulates under overload. Real services can shed load. This level holds all pending work. |
| R2 | [AWS, caching challenges](https://aws.amazon.com/builders-library/caching-challenges-and-strategies/), cold starts and TTL | Traffic distribution and freshness requirements influence usefulness. A permanently warm eligible path is an explicit idealization. |
| R3 | [SQLite SELECT](https://sqlite.org/lang_select.html), FROM, WHERE, result generation and ORDER BY | Outer joins preserve unmatched left rows with NULLs. Filter placement changes which rows survive. Specify the requested sort and projection. |
| R4 | [SQLite expressions](https://sqlite.org/lang_expr.html), IN, NOT IN, EXISTS and correlated subqueries | EXISTS tests whether any matching row exists. NULL in a list can make NOT IN unknown. Test this independently from missing rows. |
| R5 | [PostgreSQL 18, Read Committed](https://www.postgresql.org/docs/18/transaction-iso.html), concurrent updates | For a simple conditional update, a waiting updater can recheck its predicate against the committed row. This illustrates a single-seat guard. No general claim about all isolation levels or multi-row invariants. |
| R6 | [AWS, idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/), semantic equivalence and different intent | Associate caller and token with an atomic result, compare parameters on reuse. Identical confirmation ID and serialization policy are game requirements. |
| T1 | [SQLite untrusted SQL](https://sqlite.org/security.html), §1.1, [authorizer](https://sqlite.org/c3ref/set_authorizer.html), [prepare tail](https://sqlite.org/c3ref/prepare.html), [readonly caveat](https://sqlite.org/c3ref/stmt_readonly.html), [progress callback](https://sqlite.org/c3ref/progress_handler.html) | Layer limits, parser, authorization and interruption. Readonly alone can admit connection changes. C API documentation does not establish binding support. |
| T2 | [SQLite WASM Worker1 notice](https://www.sqlite.org/wasm/doc/tip/api-worker1.md), opening guidance | Worker1 and Promiser deprecated in the 2026-04-15 notice. Plan a narrow first-party message interface around the library in a worker. Original trunk overview unavailable. |
| T3 | [MDN Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API), [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API), [Vite glob imports](https://vite.dev/guide/features.html#glob-import), [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) | Off-main-thread work, structured local persistence, lazy modules and repeated geometry. Measure actual performance later. |
| T4 | [W3C WCAG 2.2 keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html), intent | Provide untimed keyboard equivalents to selection, wiring, stepping and grading. Test the entire path. |

## Curriculum evidence and counterexamples

These skill IDs connect public evidence to the playable tests in [Game design](GAME_DESIGN.md). One check per row, with additional controls and transfer cases there. Numbers, stories, budgets and schedules come from the owner brief or are labeled design choices.

| Skill and source | Objective and misconception | Action, visible result and pass | Transfer |
|---|---|---|---|
| Q1 · R1 | Diagnose saturation. Extra front-end capacity always helps. | Add API and pin the first DB queue increase. Identify 12 arriving vs 6 served, still 600 waiting. | Predict +3 per tick after partial diversion. |
| Q2 · R2 | Route by freshness. Any cache hit is good. | Route only repeated reads. Reject the first stale live response even if the queue is empty. | Swap the mix. Explain why 300 hits leave 300 pending and choose a viable repair. |
| Q3 · R1 | Interpret wait and conservation. Completed p95 describes everyone. | Compare Asha and the last arrival, report unfinished separately, balance all arrivals and meet the budget. | Contrast a cheap pass and a robust 5-credit pass. Explain the cold-cache limit. |
| S1 · R3 | Scope the rows. Every ticket needs a pass. | Filter confirmed, project id and seat in ascending ID order. Reject cancelled and pending rows. | Nonsequential inputs and empty output. |
| S2 · R3, R4 | Distinguish absent success from any failure. | Inspect 104's two events, remove 104 and return 103 once. | Repeated successes, repeated failures and a later send. |
| S3 · R3, R4 | Preserve unmatched rows and handle unknowns. | Retain 106 without messages, compare left join with correlated absence. | A NULL result and an unassigned sent record must not erase affected tickets. |
| B1 · R5 | Resolve competing claims. Seeing free reserves a seat. | Step two reads and an atomic claim. Only the successful claimant may append. | Reverse the order and verify the other winner. |
| B2 · R6 | Replay one intent. Atomicity alone recovers the answer. | Lose the reply, restart and retry. Return the stored ID with exactly one effect. | Retry while pending and serialize completion. |
| B3 · R5, R6 | Enforce payload identity and progress. A final owner field proves safety. | Reuse the key for C03, reject and preserve both seats and history. Reject zero confirmations too. | Reverse the winner and repeat conflict and restart checks. |

## Learning research and outstanding coverage

[VisuAlgo SSSP](https://visualgo.net/en/sssp) shows how graph assumptions affect algorithm choice. Reuse the idea of stepping, add a prediction and unseen map, then ask for the first wrong relaxation. A SQL practice editor gives quick syntax feedback, but a single example can accept a hardcoded answer. Keep the same query across datasets and explain the first differing row. The dual ledger uses the same pin-and-replay interaction to expose past effects. No third-party assets, exercises or layouts are required.

Give one optional modeled move on different data, then progressively reduce guidance. Compare a learner's unassisted prediction with trace evidence after a delay. Keep free text self-reviewed. Measure first-try, hint use, recurring wrong cause, recovery time and delayed transfer locally. No learner results yet. Follow the [playtest plan](ROADMAP.md).

| Later area | Independent check and outstanding gap |
|---|---|
| LLD, HLD, architecture | [Fowler on Refactoring](https://martinfowler.com/books/refactoring.html) distinguishes editions. [DDIA author overview](https://dataintensive.net/) motivates trade-offs. [Architecture authors](https://fundamentalsofsoftwarearchitecture.com/) provide bibliographic context. Verify behavior examples and local editions before reuse. |
| DSA and SQL | VisuAlgo gives a shortest-path comparison. Prove preconditions and operation counts before shipping. SQLite covers release semantics. Window and grouping lessons require separate checks. |
| MongoDB | [Manual, data modeling](https://www.mongodb.com/docs/manual/data-modeling/) supports workload-driven embedding and references. Pin a server version and verify any operator subset later. |
| Kafka | [Apache introduction, topics and partitions](https://kafka.apache.org/intro/) supports partition-local order. Check producer settings, routing, rebalances, commit policy and external effects against a named version later. |
| ML | [Google classification metrics](https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall) supports denominators and undefined cases. Drift and evaluation protocols need separate review. |
| Agentic workflows | No strong automated match on paired tool-use terms. Approval, timeout and cost rules remain synthetic requirements. No provider claim, integration or validated private coverage. |

## Phase 0 verification

For 100 identical ticks with h eligible hits and capacity c per tick, pending is 100 × max(0,12 − h − c). Correct completions are 100 × (h + min(c,12 − h)) for valid routes. Seven rows matched the brief by arithmetic. This says nothing about implementation, per-request traces or replay.

Local Python sqlite3 3.54.0 executed the brief's NOT EXISTS query and a LEFT JOIN restricted to sent in ON with a missing right ID in WHERE. Both produced the required headers and ordered tuples on all four [datasets](GAME_DESIGN.md). A deliberately wrong failure-only inner join returned 103 twice and 104 once, missing 106. The empty dataset alone could not expose that error. TR-03 schedules have design oracles only. Browser WASM, a second engine, live learners and hardware remain untested.
