# Stack City · Ticket Rush

**Build it. Break it. Explain it.** Single-player browser campaign for someone learning to diagnose a system. The opening question is personal. Asha tapped Find seats at Gate 4. Where did her request wait, and what would make the next one faster without giving the wrong answer?

This is a design specification. [Research](RESEARCH.md) explains evidence and limits. [Architecture](ARCHITECTURE.md) defines the proposed implementation. Only playable incidents appear on the eventual map. The [current fixture adapter](API_CONTRACT.md) supplies seven static cases, ticks 1, 2 and 100, and only Asha's trace. Label previews in both languages. Disable inspection of missing observations and never award mastery from a fixture preview.

## Experience and navigation

| Moment | What the player sees and does | State on exit |
|---|---|---|
| First visit | Floodlit stadium, English or Roman Hinglish, skip motion, start locally. No sign-in. | Preferences saved. Start TR-01 directly. |
| City and briefing | Resume last draft or select an available gate. See one person, goal, workload, budget and pass checks. Predict, skip prediction or try a worked example. | Prediction saved separately. A prerequisite detour keeps a return bookmark. |
| Operations | Trace request, choose a node, compare incoming and served, connect a tool and Run test. | Initial run stays pinned. Valid edits create a new attempt from the scenario start. |
| Focus | Open full query, dependency list, seat ledger or timeline. Inspect a concrete event and its predecessor. | Escape returns selection and focus. Invalid edits keep the draft and explain recovery. |
| Results | Compare same workload, pin first difference, name the cause and predict an outcome. Retry or transfer. | Record evidence, costs and guidance. A scenario change carries a visible label. |
| Notebook and settings | Replay weakest skill, open a term, read checked references, save a comparison, export or import progress. Change motion, language, detail or audio. | Return to same draft, step, view and selection. Warn before reset. |

**First minute.** Begin at blue hour after rain. Asha's gate flashes once. Follow her packet past twin API towers to the amber database. The optional camera move stops at the queue. The first focused control is Trace request, available immediately. Target a useful action within 30 seconds and a first repair in 3–7 minutes excluding reading. The player may skip the example and try any valid solution.

**Interaction states.** Loading shows progress, cancel and retry. Ready supports predict, trace and edit. Select a tool to see cost and legal targets. Select source → destination → confirm, or cancel without spending. A missing live edge, incompatible port, loop, duplicate purchase or overspend marks the offending control, explains why and blocks launch. Unsafe freshness routing has a separate labeled preview. Running supports pause, single step from pause, 0.5×, 1× and 2×. Pause before editing. Seeking inspects history. Branch explicitly to alter it. Configuration changes rerun from tick zero. Timeline reordering forks at the earlier affected operation. Undo and redo last until a new branch. Reset attempt preserves the pinned baseline and notebook. Background tabs pause. On error restore the draft, offer restart and never mark an interrupted result as a pass.

### Art and accessible controls

Use the reference's high three-quarter angle and coastal light. Create original low-poly geometry. A curved pedestrian concourse leads from a teal gate to two narrow service towers. A tiled cache sits on a side spur. A copper database drum faces a plaza where the waiting line can grow. Wet streets, palms, rickshaws and a commuter train stay dim and decorative. No painted screenshot or invented metric becomes a control. Show real technical names beside each shape. Draw paths from the run, label any sampling ratio, always include Asha. Broken edges have gaps and a text reason. An expanding striped queue shows its count. Successful repairs open a gate, then restore pass displays, then light the stadium. Failed retries never erase earned changes.

- Ink #0B1426, panels #14233B, text #F3F7FB, mint #56F0BE with dark labels, amber #FFB449 and coral #FF736E with symbols and words. Verify actual contrast. System sans and monospace for figures and code. Optional quiet placement, warning and success effects with visual equivalents, independent effects and music toggles, no autoplay.
- Desktop 1440 × 900 or 1366 × 768 gives play roughly two thirds of the space. Top strip holds mission, credits, language and pause. Right inspector shows at most four primary numbers, expandable evidence below. Bottom tray has unlocked tools, Run test and comparison scrubber. Editor can occupy half the screen. Pan, bounded zoom, step rotation, focus and reset view are optional.
- At 390 × 844 use tap-select then tap-place, pinned Run, a collapsible sheet with button alternative, list view and full-screen editor retaining drafts under the software keyboard. Preserve selection after rotation. No hover-only state.
- Every graded action has a semantic HTML counterpart. Tab to regions, arrow through items, Enter to inspect or confirm, Escape to cancel, named buttons for move up/down and connect. Keep visible focus and return it after sheets. Use 44 px targets where practical, text timeline and table with labeled columns. Announce pause, validation, completion and failure without streaming ticks. At 200% zoom reflow. On WebGL loss or reduced detail use the same selectable list and live state. Skip motion leaves event order intact.

### What changes on the field

The camera has three stops. **Overview** orients the player at the stadium. **Follow** keeps the selected request or seat in view until the next event. **Inspect** holds still while the learner compares evidence. Clicking a landmark, choosing a list row or following a trace selects the same entity. Camera reset keeps the pin, edit and logical time. Hide occluding roofs on focus. In reduced motion, jump directly to the selected state. Pause decorative motion while studying the trace.

| Incident | 3D action and consequence | Same decision in the list view | Persistent reward |
|---|---|---|---|
| Gate 4 | Select the repeated-read lane, preview a translucent cache, confirm the connection. Replay to see which packets bypass the drum. | Select Event reads → Cache → Confirm. Compare DB in, served, pending and stale. Open cost in the top strip. | Open the repaired gate |
| Missing passes | Select a lit seat for its ticket and ordered notification history. A repeated row adds a count to that seat. | Focus a result row to open its history. A missing row appears in the diff even when no seat was selected. | Restore the pass displays |
| Last seat | Split B12 into two sight lines from the fans. The ledger records each effect even if the owner plaque changes. | Step the two ordered lanes and inspect the owner, append count, stored result and reply separately. | Light the stadium after the combined transfer |

Show a precise queue count even when the plaza fills. Proposed low-detail scale is one group marker for 12 waiting requests, plus a labeled remainder. At 600 waiting show 50 groups, at 3 show the remainder only. Asha's separate locator overlays her group and adds no work. Comparisons synchronize at one tick with a shared camera, a baseline outline and a numeric difference. On small screens toggle attempts without moving the cursor. All cosmetic rewards persist independently of scenario resets.

### Entry skills and optional practice

Start each incident with a short diagnostic on throwaway data. An independent correct answer skips that lesson. A miss offers a worked step and an unprompted second case. Keep the original draft, prediction and return location. These are suggested learning dependencies, with no requirement to clear an unrelated track.

| Skill | Useful prerequisite | Ready when the player can… |
|---|---|---|
| Q1 | Count per interval, FIFO | Deduce that 5 arrivals and 3 completions leave 2 from an empty queue. |
| Q2 | Q1 and a distinction between shared information and live state | Reuse a stadium address and check current inventory at the source. |
| Q3 | Q1 and Q2, units and populations | Balance 10 arrivals against 7 correct, 1 stale and 2 waiting. Explain whose latency is missing. |
| S1 | Read a row and primary key | Project two columns, filter status and order unsorted IDs on a practice table. |
| S2 | S1, one-to-many relationships | Reject a history with both failure and success from a no-success result. |
| S3 | S1, NULL and outer joins | Distinguish an absent child from a present child with an unknown result, then apply S2. |
| B1 | Event order, reads vs writes | Identify two legal observations of a free resource before either write. |
| B2 | B1, intent vs delivery | Tell a second customer from a repeated delivery after a missing reply. |
| B3 | B2, scope and payload | Detect a changed target with the same caller and key. Explain why rejecting every claim also fails. |

## TR-01 · The line outside Gate 4

**Skills Q1–Q3.** Predict the constrained node, protect freshness and meet a deadline for 5 credits. In this teaching model a request checks information. It cannot sell a ticket.

Start empty. 100 ticks × 100 simulated ms. Each tick admits 12 through Gateway and API, both sized at 12 initially. Proposed extra API raises only API capacity to 24 for 2 credits. In each tick assign ordinals 1–12, globally numbered 12 × (tick − 1) + ordinal. Asha is request 12, the last live check in tick 1. Normal order is nine repeated event reads then three fresh checks. A prewarmed event cache costs 3, hits all eligible reads immediately and sends all other work to the database. The database upgrade costs 5 and doubles FIFO service from 6 to 12 per tick. Buy each at most once. Extra API plus cache is legal.

Admit → resolve cache → enqueue remaining requests → take oldest DB work → record snapshot. No drops, expiry, retries, drain or hidden capacity after tick 100. Record admissions, hits, DB work, queue, cost, correctness and wait by ID. At every snapshot cumulative arrivals equal correct plus incorrect plus pending. Each finishes once. Wait ticks are finish tick minus arrival tick. Same-tick wait is zero. If reporting simulated response duration, count from tick start to completion at tick end, (wait + 1) × 100 ms even for a hit. Use nearest-rank p95 at ceil(0.95 × N) over sorted correct completions. Show N, incorrect and unfinished separately. If N is zero show unavailable.

| Design | Correct | Pending | Hits | Credits | Verdict |
|---|---:|---:|---:|---:|---|
| Baseline | 600 | 600 | 0 | 0 | Retry |
| Add API | 600 | 600 | 0 | 2 | Retry |
| Warm event cache | 1200 | 0 | 900 | 3 | Efficient pass |
| Upgrade DB | 1200 | 0 | 0 | 5 | Pass |
| API and warm cache | 1200 | 0 | 900 | 5 | Pass, API redundant |
| Changed mix, warm cache | 900 | 300 | 300 | 3 | Retry |
| Changed mix, upgrade DB | 1200 | 0 | 0 | 5 | Pass |

Pass only for 1,200 correct, zero pending, zero stale live checks and spend ≤5. Efficiency requires a pass at ≤3. Example negative preview routes everything to a stale cache. First violation is request 10 on normal mix, 4 on changed mix. Normal totals are 900 correct, 300 incorrect and zero queued. A live DB path is mandatory for graded runs. Never promote a preview.

**Transfer.** Ask for a forecast before switching to three repeated and nine live reads. At tick 1 the warm route sends nine to DB and six finish. The queue grows by three per tick. Show 30/s diverted, 90/s at DB and 60/s served. Rebuild for the same 5-credit cap. If the learner chose the DB upgrade first, keep that valid repair. Ask what would happen on a cheaper cache-only replay. Never force a purchase sequence.

**Where the answer changes.** The two v1 mixes provide the initial sandbox switch. A later ungraded slider needs a new scenario version. With 12 requests per tick and 6 DB slots, exactly 6 safe hits per tick keep pace. With 5 hits, 1 per tick waits and 100 remain by tick 100. A cold cache could miss even when reads are eligible. Distinguish eligible reads from actual hits. The boundary example assumes constant arrivals, capacity and hits throughout. It cannot predict burst traffic.

**Hints in order.** Find the growing queue. Compare input and service. Route one event lookup as an example and let the player complete the path. Compare cost with the DB-only repair even after success.

## TR-02 · The missing confirmations

**Skills S1–S3.** A separate snapshot after booking. Find confirmed tickets with no recorded successful notification. A sent status here indicates a recorded send, with no proof of human receipt. Illuminate only seats in the returned rows. A duplicate appears twice in the table with one highlighted seat and a count.

Beginner detour uses a different table of platform notices. Select its identifier, filter active rows, order an unsorted pair, inspect a missing related row, compare NULL with a known value and test an existence condition. Return to the original draft. Experienced learners can test out. Show schema, example rows and status definitions. Support undo, reset, run and result diff. Preserve native SQLite messages and add localized guidance with position where available. Show a worked answer only after an attempt.

**Schema and evaluation.** SQLite in memory. tickets has integer primary key id and required text seat and status. notifications has integer primary key id, nullable integer ticket_id and nullable text result. Nullability is a deliberate transfer test. Accept one read-only query with columns id then seat and ascending integer IDs, exactly one row per target. Compare typed ordered results including header, duplicates, NULLs and empty cases across all fixtures using the same submitted text. Compare observations, never require a particular spelling. Public client-side tests discourage memorization and cannot ensure exam security.

| Dataset | Tickets in input order, id / seat / status | Notifications in ID order, ticket / result | Expected ordered pairs |
|---|---|---|---|
| Base | 101 A01 C, 102 A02 X, 103 B12 C, 104 B13 C, 105 C01 P, 106 C02 C | 101 sent, 103 failed, 104 failed, 104 sent, 103 failed | (103, B12), (106, C02) |
| A | 211 D01 C, 204 D02 C, 207 D03 X, 201 D04 P | 211 sent, 211 sent, 204 NULL, 207 failed | (204, D02) |
| B | 313 E01 C, 311 E02 C, 312 E03 C, 310 E04 P | 312 failed, 312 sent, 313 failed, 313 failed, NULL sent | (311, E02), (313, E01) |
| C | 410 F01 C, 411 F02 X, 412 F03 P | 410 sent, 411 failed | Empty, headers retained |

C = confirmed, X = cancelled, P = pending. Notification IDs restart at 1 in each fixture. A–C are proposed unseen cases. SQL grades compare observed order. An engine might coincidentally emit sorted rows without ORDER BY. Teach explicit ordering and test varied plans or reversed unordered scans where supported.

**Reasoning.** First ask which tickets qualify. Next expand 104 and find the later send. Finally expand 106 and compare a missing child with a failed child. A correlated NOT EXISTS for a sent row is one solution. A LEFT JOIN matching only sent rows followed by a NULL right primary key is equivalent. A failure-only join duplicates 103, wrongly keeps 104 and loses 106. In B a NULL ticket reference makes a naive NOT IN unsafe. Report first missing, extra, repeated or misplaced tuple, with a link to the evidence. A timeout offers a clean retry with the draft intact. No query leaves the browser.

## TR-03 · The last seat

**Skills B1–B3.** Reset the story to a separate race for free B12. Asha with A1 and Kabir with K1 read free before either writes. Show two lanes, durable seat state, append-only confirmations and reply status. In the flawed check-then-write run pause before effect two. On continuation overwrite the owner while keeping both effects visible. Have the learner point to the first invalid append.

Use move buttons to reorder allowed reads, attempts and retries while respecting each caller's dependencies. Compare check-then-write with atomic claim-if-free, and no record with volatile or durable replay storage. Keys are scoped by customer, operation and request key. Payload includes seat. No expiry within the exercise. A durable operation serializes same-key arrivals, compares payload, returns a stored matching result before checking availability, or rejects a mismatch. For a new key, conditionally claim a free seat and atomically append the confirmation and persist its identity and result. A loser cannot overwrite the winner. Observation events can record rejected calls without mutating the business ledger. A simulated restart drops volatile memory only.

| Schedule | Deciding evidence | Required outcome |
|---|---|---|
| 1 · Both read, A1 claims then K1 | First successful conditional write | Asha alone has B12. K1 fails and history has one effect. |
| 2 · Reverse the attempts after both reads | K1 commits first | Kabir alone wins. Never score by name. |
| 3 · Commit, lose reply, restart, retry | Stored result lookup before free test | Same winner and confirmation ID returned. No new effect. Volatile storage cannot guarantee this. |
| 4 · Reuse winner key for C03 | Payload comparison before any write | Reject, preserve B12, keep C03 free and history identical. Only this test introduces C03. |
| 5 · Same-key retry in flight | Pending or serialized behind first commit | Resolve both consistently, eventually deliver one confirmation identity and exactly one effect. |

Grade all schedules from fresh state. Require one successful effect, its matching owner, delivery progress and consistent replay. Reject silence, reject-all, a second append even with the same ID, or a conflict changing state. Hints reveal the history, then the deciding write, then the lost response boundary. Transfer by reversing which winner loses the response and combining an in-flight retry with restart after commit. A restart before commit would require a separate recovery scenario. Only one local transaction is modeled. Payments, email and external services would need additional reconciliation.

**Two independent controls.** Have the player change only one rule between attempts. A durable result per key cannot arbitrate between A1 and K1 if both use stale read decisions. With atomic claims alone the retry may get “already taken” after a successful but unacknowledged commit. A volatile record can survive a second call yet vanish on restart. For the durable design, place one unique winning claim per event and seat, and one result per customer, operation and key. Seat belongs to the compared payload. Register identical pending calls behind the first, then deliver its result to each. A denial is a reply, never a confirmation. Use an ordered effect log independent of the owner's current value.

## Walkthrough and assessment

Choose Hinglish and trace request 12. At the end of tick 1 six wait, including Asha. She finishes on tick 2, even though the queue later reaches 600. Add API and pin the unchanged wait. Undo, connect only repeated reads to the cache and compare the first divergence at tick 1. Asha finishes within that tick. Spend 3 and clear the queue. Predict the changed mix, watch the first three wait, replace the cache with the DB upgrade and finish for 5. Gate 4 opens.

Follow a missing pass into Records. Run a failure-only join, select 104's successful send and find 106 with no history. Switch languages while editing. Express the absence of a successful send and pass fresh datasets. Pass displays illuminate. At B12, let both read then expose the second confirmation. Atomic claim repairs the race. Lose the reply and restart to expose the missing replay record. Add durable intent handling and reverse the order. Pin the recovered confirmation. The combined report reruns the changed mix, altered ticket histories and reversed retry race. It asks which repair protected throughput, which condition isolated missing sends and which guarantees protected correctness. Light the stadium and offer just the weakest skill again.

For each skill record unseen → introduced → guided → independent → transfer, plus a separate review-due flag. A solution reveal remains guided until a fresh unprompted success. A correct run clears its task. For demonstrated understanding require a valid cause, an evidence pin and a tested consequence on a changed fixture. Example Q1 pins the rising database queue, predicts unchanged work after adding API and checks the replay. For S2 pin the later send and predict exclusion. For B2 pin the persisted result and predict the same ID. Free writing is personal reflection. Never lower mastery for a wrong first guess, delay or missed review. Offer optional local reminders after 1, 3, 7 and 14 days, adjustable to timezone and performance. Unlimited retries, no forced clocks, scarcity or streak loss.

### Bilingual feedback specification

| Skill | English | Roman Hinglish |
|---|---|---|
| Q1 | Six wait after the first tick. The extra API cannot finish database work. | Pehle tick ke baad 6 requests wait kar rahi hain. Extra API database ka kaam nahi kar sakti. |
| Q2 | Reuse event details. Check seat availability live. | Event ki details dobara use kar sakte ho. Seat abhi khaali hai ya nahi, live check karo. |
| Q3 | The latency sample leaves out 600 waiting requests. | Latency ke sample mein abhi wait kar rahi 600 requests shaamil nahi hain. |
| S1 | Filter confirmed tickets and put the smallest ID first. | Sirf confirmed tickets rakho aur sabse chhoti ID pehle dikhao. |
| S2 | A later send succeeded for 104. | Ticket 104 ka message baad mein send ho gaya tha. |
| S3 | Keep 106 even though it has no matching message. | 106 ka koi message record nahi hai, phir bhi use result mein rakho. |
| B1 | Both saw a free seat. Only one claim can win. | Dono ko seat khaali dikhi. Claim sirf ek ka hona chahiye. |
| B2 | The reply was lost. Return the original confirmation. | Reply nahi mila tha. Retry par pehla confirmation hi lautao. |
| B3 | The same key now asks for another seat. Leave both seats unchanged. | Wahi key ab doosri seat ke liye aayi hai. Dono seats ka record jaisa hai waisa hi rakho. |

All surfaces use reviewed locale keys with typed placeholders and plural forms. Preserve identifiers, input, SQL literals, units and raw engine messages. Switching language preserves camera, selection, draft, time, hints and result. Glossary links show definition, unit, last example, significance and a common misreading such as ignoring unfinished requests in p95.

| Screen or action | English | Roman Hinglish |
|---|---|---|
| Preview banner | Simulated sample. Only three ticks are available. | Ye simulation ka sample hai. Sirf teen ticks dekh sakte ho. |
| Accessible pin label | Follow request {id} | Request {id} ka raasta dekho |
| Prediction | If live checks triple, will the queue grow? | Live checks teen guna ho jaayen toh kya queue badhegi? |
| SQL error beside the raw diagnostic | Check the column name on line {line}. Your draft is safe. | Line {line} par column ka naam check karo. Tumhari query abhi bhi editor mein hai. |
| Glossary | A retry repeats an earlier request. It can arrive after the first one succeeded. | Retry mein pehli request dobara bhejte hain. Ho sakta hai pehli baar hi kaam ho gaya ho. |
| Save failure | Progress is in this tab only. Export before closing. | Progress abhi sirf is tab mein hai. Band karne se pehle export kar lo. |

Ask a bilingual reviewer to follow each instruction without consulting the other language and check that both lead to the same action. Explain familiar technical terms like queue and retry on first use. Preserve status literals such as `sent`. When a line number is unavailable use a different message. Test both singular and plural announcements. Mark the current language for assistive technology and listen to actual mixed-language output before deciding pronunciation support is adequate.

## What is built

The game opens on a night map of the city. Each district teaches one subject and its windows light up as stars are earned. Nothing is locked. A level gives three stars: build it, keep it working after something changes, explain why it worked. A level solved with the revealed answer counts as guided.

| District | Subject | Levels |
|---|---|---|
| Ticket Rush | Queue, SQL and booking missions | TR-01 to TR-03 |
| Object Yard | Low-level design | LLD-01 to LLD-04 |
| Pathfinder Streets | Data structures and algorithms | DSA-01 to DSA-04 |
| Query Library | SQL, on real SQLite | SQL-01, SQL-03, SQL-04 |
| The Vaults | Database internals | DB-01 to DB-03 |
| Load Bridge | High-level design | HLD-02 to HLD-04 |
| Document Depot | MongoDB | MDB-01 to MDB-04 |
| Echo Harbour | Distributed systems | DST-02 to DST-04 |
| Event Station | Kafka | KAF-01 to KAF-04 |
| Blueprint Hill | Architecture | ARC-01 to ARC-04 |
| Signal Works | Networks, operations, operating systems | NET-01, OPS-01, OS-01 |
| Model Quarter | Machine learning, retrieval, agents | ML-01, ML-02, RAG-01, RAG-02, AGT-01, AGT-02 |
| Festival Finals | Several subjects at once | FIN-01 to FIN-04 |

The missing numbers HLD-01, SQL-02 and DST-01 are the three Ticket Rush missions. They teach the same thing first.

Three modes sit beside the city and give no stars. The daily incident is a small puzzle made from the date, the same for everyone, with the last seven days open. The sandbox is a ticket site with nothing to pass. The interview studio checks the learner's numbers and leaves free text to self-review.

Solved levels come back after 1, 3, 7 and 14 days as optional reviews.

## Curriculum map beyond the campaign

This was the plan. The table above is what exists.


Track IDs remain independent of scenery. Each arrow leads to a new short incident with a changed input. No unrelated track blocks another. Campaign, limited mix sandbox and notebook come first. Later optional daily seeds remain replayable. Interview studio asks for requirements, an estimate, design, fault and self-reviewed trade-off separately from executable checks.

| Track and mechanic | Four lessons | Unseen mastery check |
|---|---|---|
| LLD · typed ports and behavioral tests | Pricing Strategy → Observer notices → refund State → simpler refactor | Change a rule, preserve unrelated tests and identify coupling. No executable learner code. |
| HLD · route and provision | Gate 4 → health-aware balancing → cold cache and coalescing → burst limits | Shift demand, meet freshness, availability and budget together. |
| Architecture · dependency map | Untangle module → isolate outage → compare modular monolith and services → migrate | Inject a notification failure and preserve accepted work. Defend cost. |
| DSA · transit steps | FIFO and stack → hash collisions → BFS vs weighted routes → heap Dijkstra | Change weights, state nonnegative prerequisite and compare operations independent of device speed. |
| SQL · row inspector | Filters, NULL and sort → missing confirmations → revenue grouping → window ranking | Change multiplicities and ties, verify exact rows. |
| MongoDB · labeled document model | Embed vs reference → growing array → filter and project → pipeline order | Change access pattern, verify output and explain modeled update cost. |
| Distributed systems and infrastructure · fault timeline | Last seat → replica lag → retry storm → saturation diagnosis | Preserve the named invariant, show recovery and describe remaining unavailability. |
| Kafka · partition tracks | Choose keys → hot partition → rebalance lag → replay fulfillment | Fix partition count and assignments, change commit timing, measure ordered reads and business effects separately. |

Later combinations include Festival flash sale (capacity, claim, SQL and fulfillment), Late train (weighted routing over stale data), Refund weekend (state, accounting and redelivery) and Expansion week (dependencies, migration and operating budget). Each must identify the first broken invariant and accept alternative correct repairs.

### Future play, with synthetic examples only

These were the proposals behind the Vaults, Signal Works and Model Quarter. The facts behind them and limits of the sources are in [Research](RESEARCH.md).

| Subject and preparation | Player decision | Success and changed case |
|---|---|---|
| Database internals and operations · S1, B1, page vs row | Choose scan or index for a filter, inspect page reads, then restore a backup to a selected log position. | Match the exact rows first. Vary selectivity and cache state. On recovery preserve the last good update and exclude the bad one. |
| ML systems · fractions, confusion matrix, validation split | Separate training and validation by time, adjust a classifier threshold, compare offline and served feature values, then decide whether to roll back. | Reject leakage. Distinguish changes in features from quality measured on labels. Reconsider the threshold when missed positives become more costly. |
| RAG · sets, ranks and evidence | Split a synthetic stadium policy into passages. Choose a ranked context, then assemble an answer from claim cards with citations. | Measure retrieval and claim support separately. Remove a necessary passage and require an explicit gap instead of an unsupported answer. |
| Agentic AI and coordination · B2, B3, typed inputs | Inspect a tool result, recover from timeout and request approval before a simulated refund. Compare single-worker and coordinated plans. | Require valid arguments, completion within budget and zero unapproved or duplicate effects. Repeat after denial or a delayed reply. |
| Networks and reliability · Q1, Q3, sequence numbers | Follow a segment, inject loss and examine the sender window and acknowledgements alongside the API queue. | Identify where the wait arose. Re-run with a slow DB and no loss to expose a false diagnosis. |
