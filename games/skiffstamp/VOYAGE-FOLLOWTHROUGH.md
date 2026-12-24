# Voyage follow-through

> History: this describes the retired boat edition (the voyage). Its rules file `engine.js` and its tests were removed on 2026-12-24; they stay in git history. The game today is the flight described in `SKY-FLIGHT.md`. Old boat records (`skiffstamp-local-*`) are left untouched in the browser and still go into Game Box backups.

This is a compatible gameplay/UI candidate, not a claim of human retention.

## Implemented
- Fixed initial seeded-boat snap: the visible boat begins at its actual start. The first launch no longer teleports it.
- Newly started voyages use revision 3. Their first eight charts match revision 2, then four lower-speed authored channel layouts vary start/dock separation, obstacle flank and direct-versus-postmark approach. Later maps do not merely speed the old mirrored tide. Eight-delivery milestone choices recur without forced rest or streak penalties.
- Revision 1 and 2 saved routes/daily charts keep their exact revision. Daily remains revision 2 with the existing daily2 scoreboard; no new daily scoring namespace or keys.
- Delivered points visibly separate base, clean and postmark bonuses. Miss feedback distinguishes reef/short/wide and reports measured remaining dock distance and bank contacts; it does not blame the tide speculatively.
- Pointer cancel and viewport/rotation changes discard unlaunched aim without shooting or losing hull. Reorientation resets keyboard aiming safely.

## Evidence
- Full 19-test engine suite, including the existing classic18 fixtures and new revision2 complete-flight18 fixtures.
- 128 late-chart seed/stage/time cases each find both a safe landing and an actual optional postmark landing without changing the inspected state; clean40/postmark60 and total ceiling are unchanged.
- Real Chromium/WebKit 14-flow browser suite: KO320/EN390/desktop start/no snap, cancel, rotate while pulling, untouched shots/hull, unchanged daily2, native late-harbor deliveries and cold resumes.
- Existing complete8 Daily/Voyage, past-date classic replay and storage/iframe/offline tests retained and adapted only for the explicit new voyage revision and v0.6 assets.

## Still to validate with people/devices
- Whether later channels feel meaningfully different, whether a postmark's risk is worth60 points to a person, and whether anyone voluntarily retries.
- Physical iPhone gestures/audio/thermal behavior, low-end sustained performance and real CrazyGames sessions are not proven by browser automation.
- Four later layouts vary navigation but are not an unlimited campaign. There is no fabricated player metric or claim of commercial PC-game quality.

Shared parent games/sw.js is intentionally unchanged; an eventual integrated release must bump its cache and verify parent+child old-to-new offline updates together. This candidate performs no deployment, analytics, account or external communication.
