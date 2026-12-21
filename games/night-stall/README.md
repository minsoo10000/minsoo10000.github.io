# Night Stall Tour / 야시장 한 바퀴

Private integrated prototype. Not published or registered in Game Box. Only this folder is changed. Open `index.html` directly in Chrome, Edge or Safari; no server, installation, network assets, analytics or account is needed. Use tap/click to walk, food-station/counter buttons, or WASD/arrows; P pauses. Mobile landscape offers more play space. Deliberate pinch zoom remains available.

## Included
- In-night upgrade choices walk to an explicit pad and purchase once after0.6s; changing destination cancels. One-click 120-second first night, food stock/tray, physical unlock pad, coins, upgrades, rumors, lantern lives, optional bosses and permanent progression.
- Six authored district layouts/rules across 48 nights, then endless rotation; dated daily challenge with isolated baseline, local result code, weekly endless variation.
- KO/EN, local-only save boundary and pending result, unknown-field preservation, stale-writer protection; `nst.save`, `nst.save.bak`, and a bounded `nst.save.broken` recovery record only. No other game's save is changed. Invalid primary saves are preserved; a valid backup loads in memory with saving blocked. Explicit Restore preserves original bytes before restoring. Unknown future versions never downgrade.
- Original vector market and synthesized music/effects, independent sound settings, reduced motion, explicit pause on background; no autoplay on return.
- Optional CrazyGames upload build and mock-only SDK tests. Advertising is disabled in BOTH builds; the explicit opt-in flag is never set. No live ads or portal submission was tested.

## Evidence and limits
61 unit checks passed during author pre-review validation; integrated native Chromium/WebKit chapter interactions, sale, pause/map, KO/EN and 12 screen sizes each plus daily: 26 passed. Mock SDK boot/Data/lifecycle/default-off: 4 passed. Final exact reviewer and author rerun determine acceptance, not this historical count.

Physical-action bots (walk to the same pads and wait0.6s, result-only instant shopping) across200seeds per policy gave first-tour medians13 cheap /14 ratio, ranges5–22 and6–22. These are deterministic bots, NOT human enjoyment/retention evidence. Earlier instant-midnight-upgrade and maxNight-clear estimates are invalid for player parity and superseded. Corrected repeated-tour sample uses shared UI settlement, persistent mastery and sequential next seeds:5seeds per policy, all actual night48 successes within6–9tours (cheapmedian8, ratiomedian8); larger sampling remains pending. Night48 now retries after a miss, and endless unlocks only after a successful48.

Cosmetic unlocks can be toggled in map/book and visibly change awnings, lanterns, owner hat, signs, helper outfits and gold stall surfaces without changing stats. Temple mist is deliberately decorative above the playfield, not fog-of-war. Physical iPhone/Safari audio, live portal ads, human fun and live platform metrics remain unverified. A shared-PC Chromium4xCPU60s night48/six-helper sample observed drawp95=2.2ms but RAFp95=33.4ms; the22ms whole-frame target was NOT demonstrated. Standalone final profiling is pending. Windows WebKit lacks AudioContext and is verified silent fallback only. Local browser checks cannot establish CrazyGames competitiveness.

## Development
Node24: `npm run build`, `npm test`, `npm run test:ui`, `node tests/m1-ui.cjs`, `node tests/integrated-ui.cjs`, `node tests/sdk-ui.cjs`, `npm run bot`. Browser tests expect Playwright Core via PLAYWRIGHT_ROOT or the documented local test environment. `npm run build:cg` creates ignored dist-cg output using the repository's existing shared builder. No promotional materials or public release are included.

Upgrade can add a second or later station for an already-open menu. Initial duplicate costs 120 coins for tteok and 90 for other menus, with 1.6× scaling and reachable-space limits. Tour records separately retain farthest night reached and highest endless night successfully passed; daily results do not affect those records.
