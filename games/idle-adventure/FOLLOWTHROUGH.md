# Campfire: decisions and conservative bag handling

This pass improves real decisions already present in the deployed game. It is not a new campaign or evidence of player retention.

## Implemented
- An active-companion growth board shows the exact next five-level milestone, cumulative cost, current wallet shortfall and actual HP/attack changes. The player may explicitly buy that milestone for one companion. Stale target/cost commands are refused; the save-compatible level limit cannot be exceeded by this action.
- Manual equipment selection shows actual wearer stat changes, including attack interval and effect-related stats. The bag explains that weapons optimize active-party power, while armor/charm auto-fit uses a role score; neither claims a guaranteed win.
- When full, a useful incoming drop may replace strictly dominated same-slot bag gear. Charms must have the same effect. Only rare-or-lower spares already obsolete for every owned companion, including resting heroes, may be salvaged. Epic+ pieces and existing useful alternatives are never automatically displaced. The old spare's exact salvage value is paid; the incoming item occupies its slot without equipping. All other full-bag/auto-plain behavior remains. This does NOT guarantee retaining every new drop; no-safe-slot sales are explicit and latest live receipts are visible in the bag.
- Map offers an explicit regroup after 30 seconds of the current farming fight. It forfeits the current fight with no extra reward, goes to the previous floor and disables auto-advance. No battle is automatically timed out; long-fight legitimate wins remain possible.

## Preserved
Combat math, seeded battle events, character data, rarity chances, synthesis rules, item stats, return/reset formula and save schema are unchanged. New gain handling changes only full-bag inventory retention and which existing salvage value is paid; it does not create loot or reroll.
The synthesis screen already provides target + two same-role/same-star memory materials, detailed inherited skill choices and a one-star increase. Existing best-weapon transfer and return previews were not duplicated.

## Remaining, not claimed complete
- More authored mid/endgame enemies and distinct late build arcs require another content pass and human playtest; this board is not a replacement for that content.
- No save data was reset or legacy starlight erased to force a weaker first return. Existing first-return/growth tests remain the guard, not a proof of subjective pacing.
- Safe bag handling does not reserve unlimited inventory or overwrite epic+ collections. The player still needs to manage the bag; rare+ incoming sales without a safe slot are reported.
- Live loot receipts are session UI only, not a persistent item-history ledger.
- Actual iPhone audio/one-hand feel, low-end thermal behavior and 15–20 minute physical-device tests are unverified. Browser fixtures are not real player retention evidence.
