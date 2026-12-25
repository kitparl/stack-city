# Stack City · UX review

Review of the complete Ticket Rush campaign on 25 December 2026, starting from commit `8a5f9f6`. It covers TR-01, TR-02, TR-03 and the debrief in English and Roman Hinglish. The fixes described here are in the working tree and have not been deployed.

**Summary.** All three missions worked before this review, but only TR-01 felt like a game. TR-02 and TR-03 were dark forms with no city, no story and no clear next step, and three things on screen taught the wrong idea. Both missions now play on a 3D stand inside the same stadium. The misleading parts are corrected, and each mission leads to the next. No learner has tried any of this yet. Statements about fun, difficulty and understanding are therefore assumptions, listed [separately](#assumptions-that-need-real-learners).

## How it was checked

- Every mission was played to the end in a real browser, driven by scripts, on a 1440×900 desktop and an emulated 390×844 phone. This included wrong answers, failed queries, the challenges and the final stadium lighting. Both languages were covered, though not every state in both languages at both sizes.
- Screenshots of each state were inspected before and after the changes. They are not stored in the repository.
- Scripted browser checks measured overflow, overlapping labels, cut text, keyboard focus, accessibility rules, fallbacks and load time.
- The engine, booking model, SQL grading, datasets, record formats and dependencies were not changed. Saves from before the review still open.

## Evaluation

The ratings are one reviewer's judgement on a scale of 1 to 5. They are not measurements.

| Area | Before | Now | Why |
|---|---|---|---|
| Visual quality | 3 | 4 | TR-01 was strong, the rest flat. All three now share the stadium |
| 3D immersion | 2 | 4 | The city vanished after TR-01. Seats, fans and confirmations are now 3D objects |
| Gameplay enjoyment | 3 | 4 | The mistake is now visible on stage. Enjoyment itself is untested |
| Learning effectiveness | 3 | 4 | Each booking step and each wrong debrief answer now says why |
| Beginner friendliness | 2 | 4 | Added a story, three steps, plain names and gradual hints. SQL is still a jump |
| Difficulty progression | 3 | 3 | The path is clearer. The jump from tapping tools to writing SQL remains |
| Interaction responsiveness | 4 | 4 | Already quick. See the measurements below |
| Mobile usability | 2 | 4 | Stage, controls and explanation now sit together. The TR-03 page is long |
| English and Hinglish | 3 | 4 | Jargon and mixed spelling reduced. A native reader has not reviewed it |
| Accessibility | 4 | 4 | Rules passed before too. Lost keyboard focus is fixed. No screen reader was used |
| Visual consistency | 2 | 4 | Shared stage, steps, choices and result colours |
| Loading experience | 4 | 4 | A mission can be used before its 3D view arrives |
| Error recovery | 4 | 4 | Drafts survive errors. Messages now name the seat that is wrong |
| Replay experience | 3 | 4 | Any booking test can be watched. Challenges can be replayed |

## Verified findings

Each finding was seen in a running build or in the code. "Fixed" means the new behaviour was checked again in a browser.

### Misleading for a learner

| # | Finding | Status |
|---|---|---|
| 1 | TR-02 lit every returned seat in the success colour. The wrong answers A01 and B13 looked correct | Fixed. Right, wrong and missing seats differ in colour, symbol and spoken text |
| 2 | TR-03 titled every restart "volatile records lost", even when the result was saved durably and survived | Fixed. The text follows the recorded step, and a test checks it |
| 3 | A failed booking test listed goals such as "One matching effect" beside a ×, without saying they were not met | Fixed. It now says what is missing |
| 4 | The debrief showed "Unseen" in the same bold green as a passed skill, and its stadium glowed before it was earned | Fixed |
| 5 | A wrong debrief answer said only "Revisit the cause" | Fixed. Each choice explains itself |

### Confusing or broken

| # | Finding | Status |
|---|---|---|
| 6 | TR-02 and TR-03 had no 3D scene, although the design calls for one | Fixed |
| 7 | Passing TR-01 or its surge never led to TR-02 | Fixed. A passed challenge offers the next mission |
| 8 | A disabled "Independent challenge" button sat above the work and gave no reason | Fixed. It appears when it can be used, and step 3 names it before that |
| 9 | On phones, the TR-03 ledger was a full card away from the timeline, so a step's result was off screen | Fixed. Stage, explanation and controls are together |
| 10 | Only two of eleven booking events had an explanation. Steps not yet run were called "Inspect step" | Fixed. Every event has a sentence |
| 11 | Failed booking tests were text only | Fixed. Each one opens on the stage |
| 12 | Query feedback such as "Unexpected row · 1" named no ticket | Fixed. The message names it, and its history opens |
| 13 | TR-02 had one hint before the full answer. TR-03 had none | Fixed. Three hints each. Hints do not affect the score, but opening the TR-02 answer still does |
| 14 | Starting a challenge or using the last hint dropped keyboard focus to the page | Fixed |
| 15 | A large focus ring surrounded the title on every mission | Fixed |
| 16 | On phones, the TR-01 result banner lost its link to the results when that tab was already open | Fixed |
| 17 | TR-01 did not say how long a tick is, and "Not yet" gave no next action | Fixed |
| 18 | Hinglish mixed "fir" with "phir", and "Notes" with "Notebook" | Fixed |
| 19 | TR-02, TR-03 and the debrief had no reduced motion switch | Fixed |

While testing the new stage, repeated mission switches exhausted the browser's limit on 3D contexts. The stage and the debrief now release theirs. Twenty switches gave no warning.

### Found and left open

| # | Finding | Suggested next step |
|---|---|---|
| A | On phones, tracing in TR-01 shows the text and hides the city. A "See it in the city" button was added, but both are not visible together | Try a small city view pinned above the panel |
| B | The TR-03 phone page grew from about 2,270 to 3,070 px, because choices and explanations are now visible | Watch whether learners get lost before shortening it |
| C | The TR-02 editor has no syntax colours or column suggestions | Decide after watching beginners type |
| D | There is no sound | Needs an owner decision |
| E | Seats beyond twelve in one list appear as a flat grid | Only matters for larger future packs |

## Measurements

| Check | Result |
|---|---|
| Project check | Lint, format, types and build pass. 229 tests pass in 26 files, up from 217 |
| TR-02, TR-03 and debrief at five sizes from 320 to 1440 px, both languages | No overflow, cut text, overlapping labels or accessibility rule violations |
| TR-01 at six sizes, both languages | Same result |
| TR-01 interaction, save and recovery cases | All pass |
| Mission failures: no WebGL, lost graphics, blocked 3D, mission or SQLite download | Each one stays playable or offers a retry |
| WebKit 27.2 and Firefox 162 | TR-02 solved and TR-03 stepped, with 3D |
| First and second query on this laptop | About 0.2 to 0.3 s, then 0.1 s |
| Emulated phone, 9 Mbit/s and CPU slowed 4× | Usable in 1.0 to 1.4 s, 3D in 2.5 to 2.8 s, first query 0.9 s |
| New stage | About 5 kB of extra compressed code. It draws nothing while idle |

These figures come from one laptop. They do not show how a real phone behaves.

## Assumptions that need real learners

Nothing in this section has been verified.

| Assumption | How to test it | Reconsider the design if |
|---|---|---|
| The missions are enjoyable | Let people stop when they like, and note where | Most stop before the end of TR-02 |
| A beginner can start TR-01 without help | Time the first useful action | It takes more than a minute, or they ask what to do |
| Seeing B12 double-booked teaches why the race happens | Ask for an explanation in their own words after the stage is closed | They describe the animation but not the gap between looking and writing |
| The hints help without giving the answer away | Count hints, then watch the challenge | Learners who used hints cannot solve the challenge |
| The step from TR-01 to SQL is manageable | Include people who have never written SQL | They need the worked answer to continue |
| Hinglish sounds natural and technical words are clear | Ask native speakers to read each mission aloud | They rephrase or stumble over the same lines |
| The colours and symbols are understood | Ask what a coral seat with × means before running a query | They need the legend explained |
| Screen reader users can follow the stage and timeline | Test with VoiceOver and NVDA users | Step explanations are missed or repeated |
| It is comfortable on low-cost Android phones | Play all missions on two physical devices | Text entry, heat or battery use gets in the way |
| Skills last | Repeat one challenge after a week | They cannot explain their earlier repair |

A useful first round is five people: two new to programming, two who know some SQL, and one keyboard or screen reader user. Let at least two of them play in Hinglish. Observe without helping, and ask for the explanation before showing the debrief.
