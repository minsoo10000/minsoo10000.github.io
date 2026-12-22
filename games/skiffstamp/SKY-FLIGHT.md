# Moonlight Airmail 1.0: the brisk flight

- `sky-engine.js` holds the rules (no screen), `sky-app.js` the screens, `sky-art.js` the drawing, `sky-sound.js` the sounds. `flight-engine.js` stays only to read older records.
- One button: tap, click or Space takes whatever is on the plane. Tapping early costs nothing. Something to catch comes about every 1.6 seconds, at the same time on the clock however fast the plane is.
- Stops on the way (400 m, 880 m, ...) deliver mail and offer one of three gifts for this flight, at most once every eight seconds. A first visit gives a stamp.
- The plane tires with time, so a strong plane gets much further in the same half to one minute. Upgrades have no ceiling (price x1.24 a level).
- Save key is still `skiffstamp-flight-v1`, record version 4. Versions 1 to 3 are read with coins, levels, planes and best kept; a flight left in the air is landed and paid once.
- Tests: `npm test`; browser: `node tests/sky.browser.cjs <base url>`; CrazyGames page: `node tools/build.js --crazygames`.
