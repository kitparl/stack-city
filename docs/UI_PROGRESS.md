# Stack City · UI checkpoint (U1)

- Role / branch: UI worker · sc/ui
- Assignment: Execute U1 only (owner instruction, 2026-12-25). Stop after U1.
- Writable: src/ui/, src/world/, content/ui/, tests/ui/, docs/UI_PROGRESS.md
- Base revision: 8a4fd96687ad5996adb9fb9c14e75e40d5c7015d. Tree was clean at start, no prior UI work.
- Baseline check before editing: `npm run check` passed (11 tests, build).
- Limits: no engine, shared contract, dependency, config, entry or lead-doc changes. No merge, push or deploy.

## Design decisions

- Approved inputs: owner brief, GAME_DESIGN, API_CONTRACT. No separate design spec file, because docs/superpowers is outside the writable paths.
- Blue-hour elevated SVG district in src/world behind a renderer-neutral scene model, so Phase 2 can swap in Three.js. No 3D work in U1.
- Pure session reducer mirrors ControlCommand. UI injects nothing into results, only reads frames and trace.
- Fonts are system stacks (DIN family for display), no downloaded fonts.

## Log

- 15:11 UTC · Logic written test first (session, observations, scene model), then bilingual copy, components and district. Browser review in headless Chrome found and fixed: focus loss after self-removing buttons, verdict card covering the queue, mobile clipping, a minifier-only offscreen overlay, weak control borders and several state bugs, each logic fix with a failing test first.

## Result: U1 complete, preview on fixtures only

- Entry: `Workbench` in src/ui/index.tsx. Copy in content/ui/messages.ts (en, hi-Latn). District in src/world. Tests in tests/ui.
- Built: briefing, component selection (district and list), inspector, request trace, build and remove with confirm and cancel, undo and redo, traffic mix, play, pause, step, replay, reset, speed, four live figures, before and after, hints, prediction and forecast, verdict, language switch, reduced motion, phone layout.
- Honest preview: banner comes from the adapter reporting source "fixture". Only recorded ticks are seekable, the 3 to 99 gap is drawn, unsupported designs show "no sample", verdicts say no credit is recorded. UI imports neither fixtures nor engine.

## Verified

- `npm run check`: lint, format, strict typecheck, 73 tests (62 UI, 11 shared) and Vite build passed. Output about 366 kB JS (114 kB gzip), 15 kB CSS (4 kB gzip).
- Headless Chrome on this Mac: 1440x900, 1366x768, 1024x768, 390x844 emulated, 683x384 as a stand-in for 200% zoom. No horizontal overflow, and no console errors other than a missing /favicon.ico (entry HTML is lead-owned).
- Real key events: briefing focus loop, trace, step, placement confirm and Escape, run, tab arrows. OS reduced motion: result shown at once, zero running animations. Text contrast 5.6:1 or better on the pairs checked.
- Production build served on loopback for the overlay check. Servers were stopped.

## Not verified and known gaps

- No screen reader pass, no Firefox or WebKit, no physical phone, no learner or Hinglish reviewer.
- No real engine yet. 100-tick behaviour is covered only by a test double in tests/ui/workbench.test.tsx.
- Placement is confirmed in its panel. Tapping the highlighted spot in the district inspects and does not place.
- Phone panels are inline tabs, not the draggable sheet in GAME_DESIGN.
- Outside U1: saves, notebook, glossary, sound, prerequisite probes, skill states, evidence pinning, camera controls, 3D.

## For the lead at I1

- Swap mockRun for runScenario in src/main.tsx. Banner and sample tags then disappear, the timeline becomes a slider and ticks play at 100 ms.
- On mount the workbench calls the adapter for up to 10 affordable designs to list samples. With the engine that is 10 extra runs. Remove sampleDesigns if that matters.
- The verdict is computed in src/ui/observe.ts (gradeFrame). Move it if a shared evaluator is added.
- Phase 2: render src/world/scene-model.ts SceneModel with Three.js via loadThree() and keep CityScene as the fallback.
- No shared contract or dependency change requested.

## Next safe action

Stop. U1 is done. Next step is I1 by the lead, after E1.
