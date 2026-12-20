# Bounce Brigade: play-loop follow-through

## Reason for this pass

The owner's assessment is that the current game is not especially fun. A larger
board and decorative polish do not answer that criticism. O1–O4 already contain
real direct-versus-bank choices, but a single decision can lead to several seconds
of passive waiting. The old UI advances one physics step per rendered frame, so
the same volley takes different time on 30, 60 and 120 Hz devices. Its automatic
catch-up starts only after 420 rendered frames. Tapping the board while watching
also silently changes a persistent global speed preference.

## Implemented here: decision cadence, not a new reward system

- Advance the exact existing engine steps from a bounded wall-clock accumulator
  at 60 steps/second. The 1×/2×/4× setting now describes the actual base rate.
- After 1.2 seconds, a 0.75-second gap without a hit can shorten the quiet part
  of a flight. A flight over 4.5 seconds catches up further. No collision, damage,
  orb, floor-slot score, random draw, or engine input is omitted.
- An explicit **Fast-forward / 다음 조준으로** control is available after the first
  0.4 seconds. It advances this volley at 12×; it does not recall/remove balls,
  lose remaining damage, or save a global speed change. A board tap or Space
  while the game surface owns focus offers the same action. It resets next shot.
- Reuse the hint's existing slot during flight, not a button over the targets or
  an extra footer row. Keep the existing hint and geometry when aiming returns.
- Pausing never catches up elapsed hidden time on resume. Releasing the shortcut
  does not become the next shot. Native focused controls retain Enter/Space.

The game engine, save module, old keys, O1–O4 layouts, score rules, replay protocol,
upgrade economy and date challenge rules are byte-identical to the parent. This
pass is isolated from the separately authorized public release until its own
exact review and post-review tests pass.

## Evidence and its limits

`tests/volley-tempo.browser.cjs` enters through the actual Play and pointer/touch
controls. Controlled 30/60/120 Hz schedules compare engine steps over equal time,
pause/resume, per-shot shortcut, end state, save reload and mobile bounds in
Chromium/WebKit. Separate real-RAF mobile runs compare the exact parent HTML,
automatic cadence and explicit shortcut, without injecting a simulation clock.
An independent author check must rerun these on the exact reviewed version.

The existing partial-frame parity check was changed to completed-volley parity:
rendered frame counts are intentionally no longer a game clock. It still compares
the full final state against the prior real UI, rather than merely a score.

These are scripted interactions, not a human enjoyment study, measured retention,
physical-iPhone proof, low-end performance proof, or evidence of CrazyGames demand.
Visual particle fades remain frame-based; the present change stabilizes simulation
cadence, not every animation. Automatic pacing and the shortcut need human feel
feedback, including reduced-motion and audio comfort.

## Ordered remaining work (not claimed implemented)

1. **Safe replay access:** separate Adventure, Daily and Weekly checkpoints before
   advertising more calendar play. Preserve old dates, exact old runs and backup
   semantics; do not silently settle a parked run as quit. Freeze stale tabs
   rather than overwriting a newer checkpoint.
2. **A complete encounter arc:** design an authored sparse stage-5-to-first-boss
   ladder instead of reverting immediately to dense walls. Preserve old route
   keys. Each new encounter needs at least two readable, genuinely different
   useful shots, then a boss that tests those skills, not simply more HP.
3. **Build identity:** make two or three upgrade paths visibly alter shot choices
   through paired encounters (for example splitting into a flank versus piercing
   a shield). Compare real engine consequences; do not attach invented damage
   forecasts or add compulsory chores, login streaks, or grind as 'retention'.
4. **One-more-run reason:** a short, complete run with a clear end and a different
   build/route to try next. Judge it against the main opening before adding
   another mode or more menus. Show the player's actual decisive moment and an
   actionable next attempt, not a generic 'so close' when it is untrue.
5. **Authored presentation and device polish:** consistent target materials,
   distinct contact sounds and contained chain reactions, readable consequences,
   low-end busy-board profiling, actual iPhone interruption/audio/touch testing.
   More particles do not substitute for clarity or depth.
6. **Human gate:** let new players choose shots without a narrated explanation.
   Observe the first minute and ask whether they voluntarily start another run
   and can explain a different plan. Compare alternatives blind. If that does
   not happen, revisit the loop rather than polishing this one indefinitely.

No popularity, revenue, commercial-PC quality or retention metric is inferred
from the automated before/after test. The next release decision should state
exactly what is validated and which of these checks are still open.
