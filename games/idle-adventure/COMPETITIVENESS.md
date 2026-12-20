# Campfire Company: CrazyGames competitiveness, 2026-12-20

## Scope and honest conclusion
Baseline is public site f9862cb. This is an incremental release candidate, not a claim of commercial success. The party-builder premise can differentiate from a generic idle counter, but the old first screen mainly said that friends adventure automatically. We do not have real CrazyGames impressions, conversion, average playtime or D1 data. Automated play is not evidence that people will stay.

## Reference axes
- Official Basic Launch guide: https://docs.crazygames.com/resources/basic-launch-metrics/ . Check conversion, average active playtime, D1 return, and CTR together. For new Basic Launches the guide has included CTR since 23 November 2026. Its example success values are not guaranteed admission thresholds.
- Babel Tower: https://www.crazygames.com/game/babel-tower . This is a comparator for visible action / resource / upgrade / reset causality, not the same combat genre. Its official page clearly explains production actions, automation, upgrades and reset benefit.
- Idle Breakout: https://www.crazygames.com/game/idle-breakout . Comparator for immediate visual cause/effect and clarity, not art style or asset reuse.

## Findings and first candidate
1. **First minute / conversion — fixed:** old next-goal label duplicated the cheapest upgrade, while the game's real collectible-party payoff was hidden in panels. The persistent directive now names the actual next stage-unlocked companion and class. It opens the existing route map, without inventing quests or rewards.
2. **Player agency — fixed:** a currently owned reserve with an empty party seat takes priority, then a strictly better gear candidate. One button opens the relevant party or bag panel, never automatically changes formation/equipment or spends currency. The existing explicit gear-fit confirmation still applies.
3. **Hook — improved:** title now states that friends fight while the player builds the company, fits gear and meets new companions. The wording matches gameplay, not an invented real-time tactical promise.
4. **Embed layout — fixed:** a real baseline at 1216 x 684 clipped the dock about 2 px. The first attempt added helpful content but clipped more, so a second compact desktop spacing pass was necessary. Final Chromium/WebKit checks at 1216 x 684, 390 x 844 and 320 x 568 keep the dock inside and do not add horizontal scrolling.
5. **Economy / progression — preserved:** no changes to engine.js, saves, gear odds, stages, synthesis, manual regroup, reset multipliers, short damage numbers or daily rules. A UI helper is read-only against the authoritative save.

## Remaining weaknesses and next sensible rounds
- Original character art has a coherent cozy silhouette, but lacks commercial-grade authored identity and environmental/story payoffs. Improve one signature scene/cover promise rather than adding more generic glow.
- Early decisions are still mostly upgrades. A future design round should test how soon genuine class/formation tradeoffs become understandable, rather than add click busywork or inflate rewards.
- Return-loop strength is unproven. Existing offline recap, recruit milestones, daily mode and reset are useful foundations; show real future objectives without streak penalties, fake urgency or punitive absence.
- Old 2-10 prolonged fights need real cohort pacing and build-route evidence. Manual regroup remains available; do not replace slow valid wins with a timer defeat.
- International hook and short natural English deserve player comprehension testing, not only key parity.
- Thumbnail and trailer must show an actual party, enemy response and growth moment. CTR cannot be inferred from our screenshots. Artwork experiments belong after platform permission/launch, not an ad integration here.
- Basic Launch export still needs the integration team's current static/iframe/offline and policy validation. This branch does not add ads, analytics, external links, SDK calls or submission.
- Long-session simulation and clean-save browser tests detect bugs, not fun or actual retention. No physical phone, real gamepad, low-end hardware, live audience or CrazyGames dashboard measurements were performed.

## Evidence
- Real clean Chromium elapsed 60-second run, 1216 x 684 and 390 x 844: first start ready approximately 0.34–0.40 s on this machine (local routed assets, not public-network load). At 60 s, naturally reached best stage 3 / current 4, 73 gold and first archer recruit modal. No state acceleration for this run; no player input after Start. This demonstrates the recruit payoff exists, not that a human chooses to continue.
- Before/after 12 rendered cases, two engines and three viewports: next objective is an actionable semantic button rather than plain text; future recruit / reserve seat / gear / daily / late roster cases use actual data.
- Unit helper tests assert no save/equipment mutation and both languages.
- Full game test suite and native runtime browser suite are run on the frozen candidate; exact results are provided with the commit. Review must use the exact version and author reruns follow a PASS.
## Continued-play iteration: Campfire Drill
After the healer joins at 1-7, the welcome card, Party and Camp offer a repeatable practice fight. Gear and levels are normalized, opponents and starting seed are identical, and no practice reward or result persists. The Guard + Healer formation uses Dawn and exposes the real shield reaction; the alternate replaces Dawn with Pine and adds the real Fighter timing reaction. Players can stop, pause just the practice fight, or replay either lineup without touching the regular party or waiting for an event. The underlying expedition retains its normal advancement and saves, including queued new companions.

Fixed seed results in test fixtures: both formations survive and clear; Guard + Healer takes 16.5 s and shields once, while the Pine formation takes 17.0 s, shields once, and accelerates one Fighter attack. This is not a claim that tempo always wins or a recommendation for the player’s real roster. Rendering highlights the true Guard shield and uses a gold ring plus a live textual callout for the tempo event; reduced motion retains the text. Browser fixtures compare exact saved JSON against identically stepped live controls during practice, after leaving, and after a cold reload. Timing is a manually stepped simulation in a real browser, not CrazyGames player behavior or production load performance.