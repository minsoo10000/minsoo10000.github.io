# Shared continuity pass

The launcher has navigation history, not a trusted game engine. It now says
“Recently opened” and “Open game”. It only inspects a game's registered keys
when its URL is same-origin. Parsed object presence is labeled local data,
never a promise of a valid/resumable checkpoint. Missing, unreadable/blocked,
and external-site states are separate. No keys are removed or rewritten.

The controlled service worker changing makes a nonmodal notice appear. First
installation stays silent. Reopening is an explicit action on Game Box; no
in-progress game is forcibly reloaded, no storage is cleared, and offline old
child workers are allowed to remain coherent until their next online visit.

Language/filter controls are at least 44px. Language switching preserves
keyboard focus; a visible-on-focus skip link reaches the game list. This is
not a claim that every game's board or gamepad UI has complete accessibility.

Verified browser tests cover Chromium and WebKit at a phone viewport. They
are not physical iPhone, GPU, thermal or low-memory endurance evidence.
Human first-minute comprehension, voluntary retry, audio hardware quality,
and actual portal cover/video click-through still require external evidence.
No player contacts, analytics, SDK publishing or CrazyGames submissions were
performed by this build.

### Dice backup parser synchronization

The Box imports Dice Dungeon saves through its native pure engine, save and checkpoint contract, not a hand-written approximation. The generated `hub/dice-backup-native.js` records the exact source commit and source hashes. It is lazily loaded on Dice imports and cached for offline use; a missing parser rejects the restore before writes. The actual Dice UI uses the same checkpoint contract.

When Dice changes these three source files, regenerate the bundle from the corresponding reviewed Dice commit and run the parity check and Box backup tests before publishing:

```sh
node games/tools/build-dice-backup.js /path/to/dice-dungeon <commit>
node games/tools/build-dice-backup.js /path/to/dice-dungeon <commit> --check
node games/tools/stamp-sw.js
cd games/hub && npm test
```

No user saves are used to generate this file. Native migration and checkpoint eligibility do not certify arbitrary data's entire future gameplay. Unsupported format/version/slot identity is rejected, rather than guessing or repairing a checkpoint.

Lantern Garden is in the same repository; its existing pure engine and save modules are loaded only for its checkpoint imports and pre-cached by the Box worker. The Box uses its native backup and resume validation directly rather than replicating its map, dates, or entity rules.
