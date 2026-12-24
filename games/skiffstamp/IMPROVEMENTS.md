# Skiffstamp: eight kinds of water

> History: this describes the retired boat edition (the voyage). Its rules file `engine.js` and its tests were removed on 2026-12-24; they stay in git history. The game today is the flight described in `SKY-FLIGHT.md`. Old boat records (`skiffstamp-local-*`) are left untouched in the browser and still go into Game Box backups.

This pass strengthens the original one-gesture voyage. It is not evidence of player retention or a commercial-quality claim.

## Implemented

- New voyages use route revision 2: an open inlet, rising tide, reed passage, moving dock, long crossing, island shoulder, counter-current and moon gate. Seeded geometry varies from the first harbor. Later eight-harbor circuits mirror the water vertically rather than increasing stats.
- Every authored harbor has a physically attainable direct delivery and a distinct optional postmark route in the tested seed grid. The new-route postmark bonus is 60, clean-center bonus 40. The combined maximum remains 100 bonus points, not inflated progression. Classic revision-1 charts retain their exact 40/60 rewards, physics and generation.
- New and classic daily scores are separated within the existing stats record. Old saved dates and versions remain playable; exact-chart replay preserves both.
- An eight-delivery voyage milestone offers Continue or a saved break. Failure offers a same-chart replay, not a forced new random chart. Restart has an explicit keep-default checkpoint confirmation.
- Faint failed-flight wakes and impact rings teach what happened. Tide arrows follow the actual screen direction when the playfield rotates on phones. Arrival messages no longer obscure the next harbor.
- Korean/English controls, coaching, score explanations, pause and replay text follow the existing Game Box language or browser language. No new tracking, network service, account or storage key is added.
- Save conflicts and unavailable storage are visibly reported in the footer. The final daily delivery clears its completed checkpoint immediately, avoiding an invalid stage-8 resume record during the result transition.

## Verification commands

`npm test` runs engine and classic-checkpoint regressions. Browser scripts need an installed `playwright-core` and matching Chromium/WebKit. Set `PLAYWRIGHT_ROOT` to its module directory if not resolvable locally.

- `node tests/route-browser.mjs`: both browsers, 320/390/1216 viewports, Korean/English, real pointer deliveries, pause/home/resume/restart, actual eight-harbor daily and voyage, old-date classic completion and exact replay. The test pauses while computing its acceptance aim, then uses the real controls; solver completion is not a human difficulty measure.
- `node tests/resilience-browser.mjs`: genuine cross-origin sandbox iframe, separate mode saves, stale-tab preservation with a visible warning, malformed stats preservation and public v0.4 -> v0.5 offline upgrade. `SKIFF_BASE_REPO` may point to a repository containing public baseline commit `35e0da35` when testing a literal-blob snapshot outside Git. Set `SKIFF_BASE_REF` only when using a byte-equivalent local baseline object.

The browser scripts write screenshots/results outside the site. No real player records are used.

## Integration

The child worker precaches `i18n.js`; the parent Game Box worker must also add `skiffstamp/i18n.js` to its new release cache. Existing four Skiffstamp save keys remain unchanged. Do not fast-forward the whole donor root over unrelated games: integrate only this subtree.

## Still needs observation

Actual iPhone Safari touch/audio, low-end sustained frame time, human first-five-minute understanding and voluntary replay. The eight families are an authored starting arc, not unlimited bespoke content. No CrazyGames submission, SDK/ads changes, remote telemetry, human-test invitations or publication are performed by this pass.
