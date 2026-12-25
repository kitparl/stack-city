# TR-01 · Engine progress

Engine · sc/engine · E1 only · 2026-12-25 UTC · Codex

- Authorized by the owner for Step 3, Window A. Only src/engine/, tests/engine/ and this file. Stop after checks and a reviewed local commit. Integration belongs to the lead.
- Base 8a4fd96687ad5996adb9fb9c14e75e40d5c7015d. Verified root, branch, HEAD, git worktree list, git status -uall, both diffs and local dependencies. No prior edits, checkpoint, operation in progress or evidence of a competing writer. Rechecked clean after interruption during reading.
- Read the role instructions, master brief, architecture, task board, API contract and shared code. V1 returns the complete run synchronously. The UI owns playback state. Keep grading separate because RunResult has no grade field. No shared edits needed.

## Checkpoints

- 14:58:16 UTC · Only this note is new. No tests yet. Next implement the fixed-tick model and runScenario. Verify strict types and match all seven sample rows including Asha.

- 14:58:36 UTC · Added src/engine/index.ts and simulation.ts, formatted with npm run format -- src/engine. Stable admissions, cache, FIFO, evidence and snapshots implemented. Next run npm run typecheck and add fixture and outcome checks.

- 14:58:42 UTC · npm run typecheck passed for the adapter. Next add a separate evaluator for engine results and compare full runs against the seven versioned fixtures via npm run test:engine.

- 14:59:02 UTC · Added src/engine/evaluate.ts and tests/engine/scenarios.test.ts. Tests cover seven outcomes, previews, interruptions and invalid input. Scoped format complete. Next run npm run test:engine and npm run typecheck.

- 14:59:10 UTC · npm run test:engine passed 12 tests and npm run typecheck passed. All seven fixture frames at ticks 1, 2 and 100, Asha and outcomes match. Next verify every tick and request against independent counts and FIFO ranks, including preview routes and first divergence.

- 14:59:33 UTC · Added and formatted tests/engine/trace.test.ts. Checks derive completion ticks from DB rank and capacity, validate every link and cover both mixes with both unsafe routes. Next run the engine suite and strict types.

- 14:59:41 UTC · npm run test:engine passed 24 tests and npm run typecheck passed. npm run lint failed on one useImportType warning in trace.test.ts. Fix the import, separate rank calculation from insertion for readability and rerun.

- 14:59:53 UTC · Updated trace test. npm run lint and npm run test:engine passed (24 tests). Next compare paused, stepped and resumed ticks with uninterrupted runs at all three display speeds, then check repeatability and isolation.

- 15:00:09 UTC · Added and formatted tests/engine/replay.test.ts. Virtual pulses pace the internal iterator. Next run npm run test:engine and npm run check including all shared tests, lint, formatting, types and build.

- 15:00:19 UTC · npm run test:engine passed 29 tests. npm run check passed lint and formatting then stopped at TS2339 on the speed command inside the playback helper. Capture its narrowed numeric value before the closure and rerun both checks.

- 15:00:19 UTC · Replay test now captures command.value after discrimination. Next repeat npm run test:engine and npm run check.

- 15:01:10 UTC · Engine suite passed 29/29. Full check passed lint, format and typecheck, all-suite Vitest in progress. Next review the exact source, tests, checkpoint and Git scope before staging.

- 15:01:33 UTC · npm run check passed with all 40 tests in 7 files (29 engine, 11 shared) and Vite production build. Reviewed the three engine modules and three tests. Only these and this checkpoint are untracked, index empty. Next stage these seven paths explicitly, check the staged diff and commit locally.

## Verified at tick 100

| Design | Correct | Pending | Hits | Credits | Outcome |
|---|---:|---:|---:|---:|---|
| Baseline | 600 | 600 | 0 | 0 | retry |
| API | 600 | 600 | 0 | 2 | retry |
| Warm | 1200 | 0 | 900 | 3 | efficient |
| Database | 1200 | 0 | 0 | 5 | pass |
| API and warm | 1200 | 0 | 900 | 5 | pass |
| Changed warm | 900 | 300 | 300 | 3 | retry |
| Changed database | 1200 | 0 | 0 | 5 | pass |

- Normal and changed all-cache previews first fail at IDs 10 and 4, with 300 and 900 stale responses respectively. Neither earns credit. Changed warm first queues 3 at tick 1.
- The fixed workload preserves the seed without randomization. Pausing between ticks, single-step and resuming at virtual 0.5×, 1× and 2× match the complete run. The public adapter is synchronous. The separate evaluate function grades validated results without extending RunResult.
- No shared blocker or outstanding test process. Browser controls and binding the real adapter remain for U1 and I1. The production build still uses the shared preview. No UI integration or browser tests in E1.

- 15:04:27 UTC · E1 implementation and verification complete. git diff --cached --check passed and staged review found only the seven assigned files. Commit this checkpoint with the code locally on sc/engine. Verify with git log -1 --stat and git status --short --branch, then stop. The lead can review this commit for I1 once both workers finish.
