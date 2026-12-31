# 야시장 한 바퀴 / Night Stall Tour

Run a night-market stall. The owner or hired helpers must walk over, cook and carry each order to its guest; you decide where to help and what to spend on.

## A night
- The owner stays put until you tap the floor, a post or a guest. Tap a guest and the owner fetches that order himself (cooks it if needed, a fifth more in tips). Tap a stall or the counter to help that side. Tap Stay here to stop; completed orders never resume a patrol. Tap gulls and dropped coins.
- Every upgrade, tonight's helpers and a new stall are tiles under the scene. Nothing stops the shift. Hold a tile to keep buying, or press the one button that spends on what the stall needs most.
- On a tour that button also hires a third helper for the slow side while guests pile up or walk away (never in the daily night). Somebody who only presses it reaches night 19-22 on a first tour; without the third helper it was night 9-11.
- That one button leaves 32 coins for tomorrow's helper wages (between nights and in the last 20 seconds of a night), and the result card says so when it holds money back. An owner nobody has moved stays put until directed.
- Arrange opens a live in-scene layout editor. Pick active or stored equipment, then a bright numbered slot. Empty/occupied footprints are validated and business continues; storage remains a between-night action to protect in-flight orders.
- Three stars close a night early if you like. Last night's helpers come back by themselves (a switch in the pause menu).
- Keys: Q most urgent guest, 1 2 3 where to help, B upgrade all, Space faster, P pause.
- 48 nights in six markets, then endless. Missing a target puts out one of three lanterns; moon shards buy permanent boosts for the next tour. Prices come first in the list because they carry a tour furthest: six levels of one boost alone reach about night 42 with prices, 28 with pockets, 26 with guests and 23 with the shelf, against 20 with none (three seeds). "Tonight only" is one shared night a day.

## Code
- `src/engine.js` rules at a fixed step, no drawing. `src/stage.js` the scene, who walks where and what can be tapped (people and dishes follow the rules a moment later, so nobody pops in; `tests/walk.test.js`). `src/desk.js` the tiles, HUD and closing card. `src/ui.js` flow, saves, input. `src/render.js` also draws the older walking modes that old saves may hold.
- `node tools/build.js` writes `index.html` and `../hub/night-status.js`; `--crazygames` writes the CrazyGames build.
- `npm test` rules and quick pacing checks; `npm run test:pacing` (about 100 s) plays three whole first tours with the real rules, with and without permanent boosts (CI runs it as its own job); `node tests/hands.browser.cjs` real taps on five screen sizes. The older `*-ui.cjs` files describe the previous screens and are kept for reference only: no npm script runs them.
- `src/render.js` draws the older walking stall (quality 1 and 2). New tours are quality 3 and use `src/stage.js`, but a tour saved by an older version still resumes on the older drawing, so that path stays.
- Saves: `nst.director.save` (and `.bak`, `.broken`); older `nst.save` data is read, never overwritten.
