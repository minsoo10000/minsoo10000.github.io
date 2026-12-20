# Lantern Garden: CrazyGames competitiveness review, December 20

Baseline: published site commit f9862cb6495b3d9d1a22a1c3b45cb7bb948515c4. This is a conversion-oriented first iteration, not a claim of commercial readiness.

## Position and evidence

The winding-path, ground/air targeting, terrain tradeoffs, carried party, direct summon placement and safe drag/swap are a useful original foundation. A cozy route-planning merge defense is a clearer pitch than a generic random defense. The cold title previously repeated “One tap and you’re in” twice rather than explaining the actual game.

Official competitor descriptions (not a claim that we played their full games):
- Merge Wizards TD clearly promises school combinations, room bosses, talents and relics: https://www.crazygames.com/game/merge-wizards-td
- Tower Swap describes the coverage sacrificed by merging and the limited swaps before an attack: https://www.crazygames.com/game/tower-swap
- Current platform guide uses average play time, Day 1 retention, conversion and CTR: https://docs.crazygames.com/resources/basic-launch-metrics/

## First slice completed

- State the real random-summon / route-placement hook on the title; show an achievable first goal instead of duplicating generic copy.
- Give the existing summon, twin, merge, first-wave lesson an explicit 1–4 progress label without blocking actions or granting rewards.
- Keep tutorial targets fixed while highlighting them. The old infinite scale pulse caused a normal browser locator to wait more than 30 seconds for a stable target; the new luminance/glow cue permits the same ordinary clicks. This is an automated actionability observation, not a human abandonment rate.
- Preserve all engine, deterministic daily/weekly, saved-run and placement/swap behavior.

## Remaining competitive risks / next iterations

1. The opening three authored gardens establish terrain choice, but later encounters need a visible new tactical question rather than only higher numbers. Prototype separately with explicit new rules and old-save compatibility; do not silently rebalance existing daily codes.
2. Defeat needs a short, actionable decision review: what enemy leaked, coverage versus merge tradeoff, one retry experiment. Existing leak hints are a start, not a complete strategic debrief.
3. The daily/weekly modes already exist but their value is largely hidden until a first clear. A future truthful preview should show the real fresh layout/rule and personal objective, without streak pressure or invented activity.
4. Procedural artwork is legible but unit silhouettes, hit reactions and hand-authored environmental storytelling remain below a strong premium indie reference. More decorative CSS alone will not close that gap.
5. No human click-through, D1 return or real distribution playtime is available. No popularity threshold can be inferred from seeded bots, browser tests, vote counts of rivals, or our first-minute action scripts. Use platform Basic Launch data to prioritize a later slice.
6. Cover art must show actual route defense/merging, remain readable at small sizes, and not imply modes or visual assets the game lacks. No cover has been submitted or external artwork copied.

## Reproduce

`npm test` keeps the whole deterministic unit/replay/balance corpus. `npm run test:opening` exercises normal unforced clicks from title through two summons, merge, wave start and actual quit/reopen in Chromium and WebKit at a 1216×684 iframe and 390×844 / 320×568 mobile contexts. It asserts no horizontal overflow and preserves the actual saved party/rules. It does not fake retention or human speed. Existing `npm run test:audit`, input, drag/swap, and offline suites remain applicable.

No SDK network calls, analytics, ads, leaderboard submissions, external assets, or new persistence keys are introduced. Physical iPhone hardware and actual CrazyGames distribution remain unverified.


## Second slice: returning without losing a run

Previous code stored Adventure, Daily and Weekly in the same active-run key. In a 390px browser fixture with only the mode unlock seeded, Start Adventure → Summon → Pause/Title → reload → tap Weekly replaced the one-lantern Adventure with an empty weekly board. Three bounded active slots now keep distinct in-progress runs. The original format is migrated based on its actual persisted run type, only after byte-exact readback; cross-date or cross-week loads default to resuming the original run with its actual period, map and modifier. Starting the new date or week is a separate, explicitly confirmed action; both the active slot and legacy bytes are checked again before accepting it. A conflicting save is not guessed or deleted. New challenge preview text shows the actual map, modifier and next goal or saved wave on the existing two modes. No rule, reward, scoring, replay format or RNG changes.

Run `npm run test:slots` for separate saves, three real mode switches/reloads, a weekly finish while keeping the two unrelated modes byte-exact, restoring a legacy single-slot backup, and crossing a daily/weekly rollover (view, cancel, resume, record against the original date, reject a concurrent update, explicit fresh start). Whole-Game Box backup must include the three `:run:adventure`, `:run:daily`, `:run:weekly` keys in addition to both legacy keys; the in-game Lantern Game Backup already recognizes all of them.
