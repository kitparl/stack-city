# Adding a Stack City subject

Use a reviewed local pack. The browser never imports a path from a save, query or manifest. Only trusted first-party source enters the Vite module graph. Run `npm run check` from the project root before accepting a pack. The registry tests exercise discovery through the real catalog. Vite bundling alone does not execute those checks.

## A new city level

This is the usual way. No new React code is needed.

1. Add the level to a file in [src/modules/lab/levels/](../src/modules/lab/levels/), using `level({ ... })` from [model.ts](../src/modules/lab/model.ts). Give it a story, a goal, a twist, controls, hints, one question and a lesson, all in `en` and `hi-Latn` through `w(en, hi)`.
2. Write `run(settings, twist)`. It returns the frames to draw and the checks to grade. Keep it pure: no clock, no random numbers, no network. Point a failed check at the frame that shows the problem with `at`. Boards come from [boards.ts](../src/modules/lab/boards.ts).
3. Set `solution` to one working setup for the job and one for the twist. The first setup should fail the twist, otherwise the twist teaches nothing. Set `replaces: true` when the twist asks something new and the first goal no longer applies.
4. Add its title and skill to [catalog.ts](../src/modules/lab/catalog.ts) and its ID to a district in [worlds.ts](../src/campaign/worlds.ts). A new subject prefix needs a file of that name, or an entry in [load.ts](../src/modules/lab/load.ts).
5. Run `npm test -- tests/lab`. It replays every solution, checks both languages, tries odd settings and checks that a level starts unsolved. Then play it once at phone width.

`Report` and `Map` are reserved IDs.

## New data for an existing subject

1. Copy [the tested JSON example](../tests/campaign/fixtures/extra.json) to `src/campaign/packs/<unique-id>.json` in an authoring checkout. The folder can be created when needed. Leave the example under tests in this release.
2. Set a stable mission ID, subject, engine, version, unit, bilingual unit label, title and at least one skill with a bilingual title. Use `en` and `hi-Latn`. Use the same skill ID only for the same learning objective. `requires` lists prerequisite mission IDs for recommended ordering. Learners can enter any mission directly. Keep the graph acyclic. `Report` and `Map` are reserved.
3. For engine `sqlite` version 1, use unit `rows`. Supply 1–6 cases and one transfer. A ticket is [positive integer ID, seat, status]. A notification is [ticket ID or null, result or null]. IDs for notifications are generated in array order. Use unique ticket IDs, 1–64 tickets and at most 128 notifications per case. See [validators and answer rule](../src/modules/sql/data.ts). The existing editor, safety limits and absence-of-success rule apply.
4. Add fixture expectations and at least one plausible failure. Run `npm test -- tests/campaign`. The example uses real SQLite and expects 42/E3, then 7/X7. No production TypeScript changes are needed.

## New mechanics

1. Start with [Page Hunt](../tests/campaign/fixtures/pages.ts) and its [list workbench](../tests/campaign/fixtures/List.tsx). A production implementation adds `src/modules/<subject>/plugin.ts` with a default export satisfying [Adapter](../src/campaign/registry.ts). Supply the pack JSON separately. A module with many missions can export its packs from `src/modules/<subject>/catalog.ts` instead. The catalog discovers exactly those three file patterns at build time. Keep initial metadata small and import the workbench with React.lazy.
2. Validate the content version and command bounds. Specify a deterministic domain model, evidence and a keyboard route. Keep any asynchronous execution behind a cancelable adapter. Grade domain observations before producing a skill level. Supply the actual measured value and localized unit. The shared ranking uses levels only.
3. Implement `parse` to validate and migrate a copy of each record. Reject unknown versions of installed records. Implement `evidence` for per-skill results and `recheck` for replay. Return null for missing or failed evidence. The standard panel receives locale, saved record and update. It may also use `onward`, a button to the next mission for after a pass, and `still`, the reduced motion choice. [Shared parts](../src/campaign/parts.tsx) supply the steps, hints and choices. Use that update for this module's data only. The three Ticket Rush questions and stadium remain specific to Ticket Rush.
4. Test both languages, failure and success, loading on demand, storage, file round trip, missing pack, deep link and restoration. [The running shell test](../tests/campaign/extension.test.tsx) installs Page Hunt through the registry, finds key 73 via P0 → P2, fails P0 → P1 at the same two page reads, migrates a v0 command and reinstalls after removal. Uninstall the manifest and adapter together and update any prerequisite references. Unknown saved records survive unchanged.

[Registry tests](../tests/campaign/registry.test.ts) also register a synthetic threshold check and a bounded approval-and-reservation check alongside page reads. They exercise different units, invalid inputs, false positives and mismatched approval payloads. These are contract probes only. All examples stay under tests, with no model downloads, external tools, accounts or live writes.
