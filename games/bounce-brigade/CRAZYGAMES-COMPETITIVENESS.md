# Bounce Brigade: CrazyGames competitiveness, December 20

## Decision

The game has a defensible **active bank-shot + evolving elemental-volley** hook.
It is not yet possible to say that many CrazyGames users would keep playing it:
there are no actual platform conversion, retention, playtime, or cover experiments.
The appropriate next milestone is a controlled Basic Launch, not a claim of a hit.
The first pass below removes a measurable portal-readability weakness without
making the game automatically easier or changing existing saves.

Reviewed public baseline: `f9862cb6495b3d9d1a22a1c3b45cb7bb948515c4`.
No platform submission, ads, tracking, leaderboard, or external account operation
is included in this change.

## What competition teaches, and what it does not prove

- [Brick Bounce Idle](https://www.crazygames.com/game/brick-bounce-idle) sells a
  legible incremental loop: autonomous brick destruction, upgrades, skins, and
  achievements. Bounce Brigade should not compete by merely adding more numbers.
  The player's aiming decision must be visibly responsible for a satisfying hit.
- [Idle Breakout](https://www.crazygames.com/game/idle-breakout) gives a familiar
  brick-breaking verb a persistent upgrade loop. Bounce Brigade's distinctive
  promise is controlled ricochets plus complementary elemental choices, rather
  than idle progress alone. These are comparisons of published mechanics, not
  evidence of their revenue or a playtest of their full games.
- The [official Basic Launch guide](https://docs.crazygames.com/resources/basic-launch-metrics/)
  evaluates average playtime, day-one return, gameplay conversion, and cover CTR.
  Its example successful metrics are guidance, not acceptance guarantees. It
  recommends quick entry and a clear goal; platform data is the actual test.
- [Gameplay requirements](https://docs.crazygames.com/requirements/gameplay/)
  explicitly include small landscape iframes and DPR 1. Large desktop screenshots
  alone were therefore an insufficient quality gate.

## Findings and next iterations

| Area | Evidence / gap | Action and validation |
| --- | --- | --- |
| Portal battlefield | At 1216×684 the board was 361×479; at 907×510 it was 241×320, despite unused side space. The opening has 143 entities. | **Implemented:** landscape HUD to side panels; arena is 494×656 and 363×482 respectively. Target dimensions grow with the board, no camera/physics crop. |
| First-click promise | Title described one-tap entry but not why this brick game differs. | **Implemented:** concise, honest wall-bank and elemental-volley hook. No extra dialog or click. |
| Immediate goal | Status was a transient stage banner followed by “Volley report” and ball-color legend. It did not state remaining goals or incoming rows. | **Implemented:** live remaining enemy count, pending row/boss information, and completion direction. No hidden enemies are claimed already defeated. |
| Aim learning | The player could aim at a tiny target without understanding its name, durability, or shield. | **Implemented:** existing exact first-contact prediction supplies target name, HP, and shield. Wall contact is labelled a wall bank, never predicted total volley damage. Existing one-/three-bounce limits remain. |
| Board language | Many small one-hit bricks still look similar, even when their role differs. | Next: evaluate larger silhouettes and telegraph patterns at DPR 1, particularly shield/bomb/slow families, rather than new visual noise. |
| First minute | Fresh entry is one click; local test page-to-play took roughly half a second, but that is not a real-network load metric. The opening can still be an intimidating full wall. | Next: blind human sessions: can a player explain aiming, the floor loss condition, and one meaningful choice without help? Measure actual time-to-first-hit and first upgrade; do not infer success from bots. |
| Pace / waiting | More balls can mean watching a long volley. Existing speed control helps but can be missed. | Next: measure first and mid-run volley durations at normal speed and whether speed-up is discovered; retain strategic input and deterministic timing. |
| Boss / retry | Existing fuse alternatives add agency, but a boss can still be the first real wall. | Next: observe first-boss attempts, purchase comprehension, and immediate replay. Do not blanket-nerf a boss using automated clear rates alone. |
| Build identity | Elemental combinations exist, but a newcomer may not see a reason to prefer one build over another. | Next: test whether one fire/ice/split choice visibly changes the following volley; present trade-offs, not mandatory “best” picks. |
| Return reason | Saved journeys, missions, daily and weekly modes already exist. Their presence is not proof of day-one return. | Next: learn whether players remember an unfinished tactical objective. Do not add login pressure or more currencies without evidence. |
| Audio and impact | Bounded impact particles and sound exist; earlier visual polish is not the same as authored commercial art. | Next: compare normal/reduced motion and audible/muted clarity; actual music/sound evaluation requires a separate listening pass. |
| Content variety | A long numbered journey can repeat the same spatial problem. | Next: sample five-minute and later sessions for new tactical decisions, not just higher HP and more balls. |
| Cover / preview | No controlled CTR or truthful platform preview was tested here. | Next: original cover variants centered on a strong ricochet and elemental volley; short footage from real gameplay. Avoid promising 3D or modes not present. |
| Distribution compliance | Hosted Game Box navigation and shared Google ad configuration belong to the website, not a Basic Launch submission. | Integration must produce a separate compliant ad-free build with no cross-promotion/custom fullscreen; review all external requests and SDK events before submitting. |
| Device proof | Automated Chromium/WebKit and sandbox iframes, not a physical iPhone or low-end device. | Gate real device touch, interruptions, sound resume, save recovery, and long-run performance separately. |

## Measured first-pass outcomes

Paired DPR-1 before/after browser probes use the real menu/link/button entry.
Sizes: 1216×684, 907×510, 821×462, 800×450, 1920×1080, 390×844, 320×568,
in Chromium and WebKit. Portals gained 32–51% board height; fullscreen retained
its existing width cap. Portrait boards retained exact dimensions. Side controls
do not overlap collision targets and remain inside the viewport. Two additional
real sandbox iframe runs exercised start, pause, and resume.

The probes compare initial engine state, fire via pointer release, reload the
actual persisted run, and check no page errors or horizontal overflow. The
existing quality suite compares 250-frame gameplay state to baseline and tests
bank hints, reward previews, bosses, results, and touch. The engine and save
modules are unchanged; daily/weekly seeds and rewards are not retuned.

These tests prove operation and geometry, not human enjoyment, popularity,
platform KPIs, revenue, or commercial PC art quality. Iteration should continue
against observed drop-off points after a real controlled launch.

## Repeatable commands

```
npm test
node tests/i18n-keys.js
# Use an existing Playwright install; browser tests are optional local gates.
node tests/crazygames-entry.browser.cjs
node tests/quality-audit.browser.cjs
```

`PLAYWRIGHT_PATH` can point at the installed `playwright-core` module.
`CG_EVIDENCE` and `AUDIT_EVIDENCE` select output folders outside source.
`QUALITY_BASE` can select another available comparison commit explicitly.

## Follow-up: playable main-opening prototype

Player feedback: the game is functional but the current opening is not very fun.
The dense B1 wall makes it easy to launch repeatedly without understanding why a
particular angle worked. Fresh journeys now use deterministic `O1`–`O4` course
keys; the old B1–B4, I/A/T, daily and weekly runs keep exact existing layouts.

- **Board 1:** 17 enemies plus one extra-ball orb, rather than 143 tightly
  packed entities. Larger surfaces define three clusters. A straight shot at
  aim index 90 hits a central bomb, clears four, and adds a sixth ball. A bank
  at index 60 clears eight without the orb; index 62 can clear the board without
  the orb. There is a credible direct option, not one compulsory angle.
- **Boards 2–4:** shield gate and flank clusters, then linked bombs with one
  reinforcing row, then two reinforcing rows. Two-segment aim previews make only
  the first ricochet approachable here; the true Guide upgrade still extends it.
  Board 5 hands off normal legacy rules and carries actual balls/health/picks.
- Bomb diamonds and the plus-marked orb are new-course affordances using canvas
  paths and a local palette, not new rules or oversized hitboxes.

Eight scripted novice seeds per route through real carry saw median volleys by
stage 1–5 shift from **7, 6.5, 12.5, 16.5, 11.5** to **2.5, 2.5, 4.5, 4.5, 9.5**.
Eight scripted casual seeds shifted from **6, 5, 8, 12.5, 9** to **2, 1.5, 3, 4.5, 7**.
The stage-one decision is earlier; progression still gets tougher after the intro.
This is not a human session or proof that people will replay. A blind new-player
trial should check whether players identify a flank, pick a build deliberately,
and want another run without prompting. Mid-run waiting and the first boss are
still meaningful topics, not declared fixed by this experiment.

Separate replay defect (not part of the opening diff): parking Adventure blocks
Daily and Weekly behind a single checkpoint. Switching between parked calendar
runs can settle the predecessor as quit. A future independent calendar-checkpoint
lane is more important than adding more calendar UI, and should keep old dates,
rules, reward validation, replays, and main saves intact.
