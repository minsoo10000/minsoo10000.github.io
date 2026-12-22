# Meadow tactical route

New journeys use versioned B1-B10 keys. Previously saved I/T/A keys, daily/free/weekly runs, and stage 11 onward retain their recorded mechanics.

- The first board retains the friendly varied opening. Stages 2-9 repeat bomb, shield, and slow-brick vocabulary across the upper rows without drawing extra randomness or adding targets. Fixed durability is redistributed into shields rather than multiplying enemy health.
- The first boss has three 2x2, white-outlined fuse targets. Each can be destroyed once for 8% of boss maximum HP. Left/right wings reward bank shots; the lower fuse offers a direct option. Normal hits can always damage the boss. Existing boss treasure, carryover, rewards, and shop remain unchanged.
- A compact localized hint explains the currently relevant mechanic. Existing touch aiming and keyboard controls remain; holding pause does not rapidly toggle it.

Gates: npm test includes the tactical mechanics test and existing legacy golden replays.. The follow-up supports standard-mapped gamepads: D-pad/stick for aim, A release to fire or choose, B/Start for pause and resume. A neutral sample is required after connection and screen changes. Losing the active controller pauses the board (including a volley in flight); disconnecting an idle controller does not interrupt keyboard or pointer play. Optional tests/standardpad.browser.cjs simulates the browser Gamepad API through the actual screen entry at 390/1280 px in Chromium and WebKit. Physical controllers have not been tested.
