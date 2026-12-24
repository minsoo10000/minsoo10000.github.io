# Ember Keeper: CrazyGames competitive pass, 20 December 2026

Base: `f9862cb6495b3d9d1a22a1c3b45cb7bb948515c4`. This is an audit and a local candidate, not a published update or proof of market demand.

## Assessment

The actionable differentiator is being the immobile campfire: auto-cast a build, read a charge/landing tell, interrupt with Burst, then carry the build through the route. This is immediately playable but not yet enough evidence to call the game a platform hit. A close competitor is [Runespire: Idle Tower Defense](https://www.crazygames.com/game/runespire-idle-tower-defense): its published design connects three-card choices and elemental combinations to permanent upgrades and more encounters. [Idle Zombie Wave](https://www.crazygames.com/game/idle-zombie-wave) demonstrates a roster/progression alternative, not a recommendation to copy its asset count. These competitor pages were inspected; their games were not manually played in this pass.

The [official Basic Launch guide](https://docs.crazygames.com/resources/basic-launch-metrics/) distinguishes average play time, next-day return, gameplay conversion, and cover click-through. Local automated checks establish none of those audience metrics. A 60-second browser play probe can check entry friction and decisions, not retention.

## Concrete gap and change

Before this pass the title showed locked flame chips, but not the next exact unlock requirement. Results showed an affordable camp name only on loss, with no target when short of coins. There was no prominent reminder that a purchased permanent upgrade belongs to a **new** journey, not the carried one.

The patch shows the next flame's actual boss/stage requirement, first-clear count and distinct starting ability; the cheapest non-capped permanent upgrade and exact gold deficit/price; and a direct camp action. The same goal on the result updates immediately after purchase. It never spends gold or starts/ends a journey automatically. The top-level pitch now names auto-casting plus timed Burst, rather than suggesting the only player action is watching. Camp/menu controls remain above the fold; the goal card follows the menu on small screens. Existing engine/rewards/save schema/daily rules are unchanged.

## Broader gaps remaining

- The third-party cover and screenshot promise have not been tested for actual CTR. A truthful original Burst-versus-boss image is a candidate, not a winning cover claim.
- A new player still needs real blind playtest feedback on interpreting the first warning and understanding Burst versus auto mode. Existing cue/UI fixtures are not a comprehension study.
- Build strategy has combinations and evolution, but their visibility and perceived differences across repeated runs need player observation. More items alone would not fix this.
- A loss should teach a specific next decision. Existing last-hit/Burst cues help; whether players actually learn and retry remains unmeasured.
- Long-term motivation now exposes existing five flame unlocks, permanent camp, mastery, evolving weapons, weekly rules, daily challenge and endless route. Content variety and D1 return still need real repeated sessions, not fabricated rewards or time pressure.
- Low-end physical phone thermals, actual iPhone audio/latency and dense long-run frame timing have not been measured. No benchmark score is claimed.
- Platform package/SDK lifecycle, loading, external navigation, save-in-iframe behavior and preview submission are integration responsibilities. No account/ads/tracking/submission changes were made here.

## Evidence and iteration

- Real-clock automated Chromium cold entry, 1216 x 684: both baseline and candidate reached three card choices, wave 3, level 4 in about 60 seconds. Random seeds differed, so kill totals are not an A/B outcome. No engine mutation or accelerated clock used in this minute probe.
- Progression browser matrix: Chromium/WebKit, EN/KO, 320 x 568, 390 x 844, 1216 x 684. Immediate Play is above fold, no horizontal overflow, direct camp purchase refreshes goals, reload preserves the exact saved string, result camp navigation works.
- Actual 1216 x 684 embedded iframe in both browsers: no Game Box exit link, progression/camp/play usable.
- First layout attempt moved Settings below fold at 320 x 667; existing PC audit caught it. Card order fixed; unchanged audit rerun passed all 32 title/leap/offer/result rows.
- Read-only helper tests cover costs, unlock boundaries, max camp, migrated saves and unchanged carried journey after purchase. Existing full game suite includes deterministic balance/replay/carry tests. Existing cold import/export tests passed 4 browser/language rows.
- Example screenshot: local `sol61-cg-ember-title-390.png` was visually checked. Physical iPhone/gamepad and actual audience analytics remain unverified.

Next iteration should be driven by blind-player first-session observation and, after owner-authorized submission, platform Basic Launch results. Do not present the current pass as proof that many people will play.

## Iteration 2: a genuinely different run to return to

The existing challenge already rotates actual combat rather than awarding login currency. On local dates Dec 20/21, fixed Thorn Traps face Bog Toad King’s leap circle, then Shadow Crow’s approaching projectile fan. On Dec 25 the featured start is Dawn Flame with Light Arrow rather than Thorn Traps. It is a five-wave challenge with no permanent camp bonuses, distinct from ongoing journey progression. The game now shows today’s actual boss, starter and timing tip plus tomorrow’s matchup and the current date’s personal best; it does not compare scores across different daily recipes. The Daily icon opens and focuses this preview rather than immediately switching modes.

**Save regression reproduced:** an exact R1 browser run saved a journey at tick 30, then clicking Daily replaced its persisted `F…` key with `D20261220` in Chromium and WebKit. R2 retains the single existing run slot. If occupied, the explicit button resumes that exact journey or dated challenge; finishing/ending it enables a new daily. It adds no save keys, schema, migration, engine rules, streak, score incentive, extra gold or shared-site changes. The existing destructive journey-abandon flow still asks twice.

`node tests/independent-slots-browser.cjs` uses controlled local dates and the built page to witness old overwrite, raw unchanged bytes on preview, exact key/tick resumed, older-day daily resume and actual iframe entry. Desktop/phone browser automation demonstrates available real variety and continuity, not whether users will return. Source/cover submission and audience metrics remain outside this pass.

## Iteration 3: a short playable alternative, not another help card

**Quick Defense** is a three-volley optional run from the title. It is immediately repeatable, with two authored routes instead of random impact timings. The single cooldown creates a real decision: absorb an early light hit or spend Burst, leaving it unavailable against two heavier overlapping rings. A dashed, off-fire decoy does not hit the flame. Countdown numbers, a target ring, heavier final-warning borders and short visual feedback make the outcomes readable without motion, sound or color alone. The alternate route changes the order/timing of the dilemmas. There are no scores beyond the immediate result, currencies, saves, replay codes, platform APIs or normal/daily rule changes.

- Deterministic route 1: hold for the pair and finish at 5/6 HP with five threats blocked and two double blocks. Spending the second-round Burst on the early single can finish at 2/6 HP with one double block, while premature spam or no input loses.
- Actual-clock Chromium run on a 390 px viewport: completed the intended timing route in about 18.5 seconds at 5/6 HP. This is automation that operates the real controls, not measured player enjoyment.
- Chromium/WebKit browser matrix, English/Korean, touch, keyboard and actual 1216 x 684 iframe; exact Journey save bytes unchanged before/after success, failure, retry, route switch, pause while hidden and close. The feature imports no assets and keeps the existing title Play button/options.

This adds a fast, learnable mastery loop, but it cannot establish that first-time viewers will understand the choice or return without blind-player sessions.
