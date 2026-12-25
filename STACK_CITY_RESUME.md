# Stack City · Parallel work and switching agents

## Pick a role from the task and working tree

| Folder on a fresh start | Branch | Role | Only live checkpoint this role updates |
|---|---|---|---|
| stack-city | Initial integration branch, normally main | Lead | docs/HANDOFF.md |
| stack-city-engine | sc/engine | Engine | docs/ENGINE_PROGRESS.md |
| stack-city-ui | sc/ui | UI | docs/UI_PROGRESS.md |

The role belongs to the assignment and branch, not the AI vendor. A different agent can take over after the previous writer stops. The lead owns docs/TASK_BOARD.md, contracts, dependencies, configuration, entry points and integration. Workers may read these files and change only the paths in their assignment. See START-HERE.md. The worker progress files arrive in the lead tree after merging. Never assume a live shared memory.

## Resume procedure

1. Respect the owner's current scope. Inspect the working directory, Git root, branch, latest revision, worktree list, status including untracked files and relevant staged and unstaged changes. Before Git is initialized, inspect actual files directly. If in the wrong checkout, switch the session to the correct folder rather than changing that folder's branch. Do not overwrite another session.
2. Read the assigned checkpoint, task board, master brief, owner's current prompt and relevant contract. Read the full brief on first use or after changes. If a worker note is missing, create only that worker's file after verifying the assignment. Preserve evidence already present. A generic resume prompt cannot authorize a new scope.
3. Confirm no old writer or interrupted operation is still changing files. Reuse working changes. Inspect incomplete edits. Never reset, clean, stash, discard, merge or commit automatically during recovery. Never blindly repeat an external action. If interrupted during a merge, inspect unresolved state and report the smallest safe recovery path before continuing.
4. Treat the current files and reproducible checks as evidence. Find the smallest safe test for the current acceptance criterion. If the prior agent finished the work but missed the note, verify and advance. If a test fails, capture the failure and repair the specific problem inside the assigned scope. Preserve user edits. Do not rerun completed research without evidence of a change.
5. Write the next step before each small task and before long checks. Refresh after meaningful edits, test results and PDF batches. Keep the last known good result until superseded. Interrupted actions remain unverified. Save work on disk. Don't wait for a quota warning. Before stopping, record remaining issues and the first safe action to resume.
6. One writer per checkout. If the shared contract needs changing, document the request in the worker checkpoint and continue independent work. The lead coordinates changes before either side relies on them. No joint editing of package files or lockfiles. No PDF ingestion in worker branches.
7. Stop at your assigned boundary. Do not push, publish, upload, deploy, access a real VPS or commit outside explicitly authorized steps. Local-only checkpoints do not synchronize to another computer or cloud session. Never put PDFs, excerpts, raw private file paths or credentials in tracked notes.

### Use this checkpoint format

- Role, branch, assignment, UTC time and last agent
- Scope, allowed paths and stop condition
- Base revision or pre-Git state, prior edits to preserve
- Last verified result with evidence
- Current task, pass criterion, changed and untracked files
- Last operation, outstanding process or incomplete edit
- Actual commands run, pass/fail, tests not run
- Decisions, scope constraints and blockers
- Private research batch ID and next unread item if relevant
- Next safe action and specific verification step

### Example of a quota interruption

The engine worker stops after writing queue code. Open the other agent in stack-city-engine, after stopping the prior writer. Inspect the pending files and run the documented engine test. The first workload should leave 600 queued with no change, zero with the warm cache and 300 with that cache on the changed workload. Check all seven rows before marking E1 complete. This example does not describe existing work.
