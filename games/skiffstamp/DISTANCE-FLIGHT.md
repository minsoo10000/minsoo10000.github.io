# Moonlight distance flight

The default entry is now an autonomous airplane distance game, not direct boat steering. Historical mailboat v1–3 voyages and Daily stay in the secondary archive with their physics and saves unchanged.

## Core loop
- Pull the aircraft handle back and release to launch; downwards pull increases launch angle. The cradle shows live band tension, preview dots, charge and angle. Arrow keys and four tap controls adjust aim; Enter or the launch button launches, with neutral aim as the default. Drag cancellation must never start or save a flight. No midair steering, aiming or sending turns is required.
- Warm-air columns lift the plane; seeded crosswind positions and tailwinds vary its route. The first centered column teaches thermal lift naturally. Later columns alternate across the sky.
- After landing, earnings pay for four real upgrades: launcher adds starting altitude and speed, wings lower physical sink rate, thermal autopilot changes the crosswind lane toward upcoming thermal cores. Better sensors see farther and turn more efficiently. Thermal riding separately widens the effective core and converts more lift; flight results show captures, time in lift, and gross lift contribution. These are simulated behavior changes, not display multipliers.
- A normal next flight varies the seed. **Compare on the same winds** repeats the seed with current upgrades for a fair before/after trial. Each launch is a distinct attempt with a unique settlement sequence.
- First-flight bonus is 30 coins, once. Seed42 baseline takes16.6s, travels618m and earns89 coins; first upgrades cost40/60/50. With only autopilot1, the same winds produce716m and two thermal catches instead of one. Across30 introductory seeds, first flights stay10–22s; first upgrades individually improve actual distance on20 sampled seeds.
- Aircraft can be selected after landing: paper plane, glider, pioneer biplane, propeller racer, unarmed jet and stratosphere plane. Distance milestones and purchased unlocks gate actual flight profiles and visual silhouettes. Level4 combined build is about2km, maximum12 about6km in the seed42 fixture. Distance-dependent sinking and a180s safety bound prevent runaway endless flight. No streaks, ads, offline earnings or paid upgrades are added.

## Data, navigation and updates
- New records use only `skiffstamp-flight-v1`, included in the existing Game Box backup allowlist. Distance is labelled separately from historical chart points. No unpublished direct-boat files ship. The existing descendant manipulation policy is preserved, including the new flight canvas, so repeated taps are not zoom gestures while deliberate pinch remains available.
- A checkpoint is saved periodically and on pause, visibility loss, pagehide and leaving. Resume preserves exact simulated state/thermal history. Result settlement is once per attempt; rerender, reload and repeated steps cannot duplicate earnings or the starter bonus.
- Purchases require enough stored coins and no flight in progress; deductions and upgrade levels commit atomically. Compare-before-write blocks stale tabs. Malformed/unknown saves remain raw and untouched; unavailable storage disables upgrades and shows an explicit warning.
- Game Box parent worker.57→.58 and Skiff worker.9→.10 cache all three flight files. Tests wait for activated workers and cached assets before going offline. Old live clients are not force-reloaded.
- New-mode-only layout overrides the old550px minimum on short landscape screens. Pause, flight, result and upgrade actions are exercised at320×568,390×844,844×390,768×1024,1280×720 in Chromium and WebKit. Reduced motion disables decorative clouds/wake animation; core distance and altitude still communicate the simulation.

## Checks and limits
`npm test` keeps all19 historical engine tests and adds8 airplane simulation, upgrade, reward and checkpoint cases. Additive browser scripts cover real Game Box entry and all viewports, two full native no-input flights around an actual purchase, and old/new scoped-worker offline continuity. Existing route/followthrough/resilience tests remain, with one historical canvas selector narrowed because the airplane has a second canvas. Existing Game Box continuity and backup browser fixtures cover the new release/key.

Physical iPhone hardware, audio, device heat and human enjoyment/retention remain unverified. This is a new gameplay loop, not a claim of commercial PC-game quality or proven retention.

The cradle preview shows only the next 1.2 seconds, sampled from the same deterministic game step as launch. Rendering is capped at about 30 preview updates per second; control and band motion remain immediate. New launches opt into the short release arc; historical saved runs without the flag continue their previous trajectory.

The held pull vector saturates at 100% for both visible tension and release power. A height-only browser viewport change does not discard an active gesture; cancellation, window deactivation or viewport-width rotation discard it without a launch. A highlighted gold column marks the actual autopilot target; the status distinguishes looking, moving toward the target and riding lift.

## Thumb drag follow-up
- Only the outlined launch area (including every SVG descendant) owns native touch gestures. The whole area can start the pull; the visible aircraft has a large grab ring. Surrounding instructions, controls, hangar and result retain normal browser pan/pinch behavior. No document-wide scroll lock, viewport zoom restriction or touch-event debounce is added.
- The aircraft now follows finger displacement, capped within the available launch area; release alone launches. True cancellation preserves the previous aim and does not save an attempt. A duplicate background aircraft is hidden before launch so there is one unambiguous thing to grab.
- `flight-touch.browser.mjs` tests native Chromium/CDP touch movement, lack of scroll while pulling even with deliberately scrollable page content, ordinary outside pan and pinch, finger-following, cap, release, cancellation and 320/390/844 layouts. WebKit covers mouse input and CSS ownership, not physical iPhone touch. Parent/child caches advance .58→.59 and .10→.11; active clients are not force-reloaded.
