# Authored tactical adventure, rules 12

Implemented in this candidate, not a claim of human enjoyment:
- Three authored gardens at 1-4, 1-5 and 1-6: winding ground versus direct air; two air entrances versus shared ground confluence; water barriers and range-versus-splash placement.
- Fixed readable wave compositions, first moth groups at wave 3 or 4 instead of an arbitrary random composition. Ground crowds and air packs alternate; previews use the same plan as actual scheduling.
- Existing lookout/sunbed damage-versus-range tradeoffs and drag/swap footprint are reused rather than adding an unrelated currency.
- A full garden explicitly reports that its paid summon remains in the hand; no lantern is silently sold or destroyed.
- Fresh adventures use rules 12. A saved rules 1–11 adventure continues its own original rules. Daily/Weekly paths and share rules remain unchanged. Terrain and auto-placement caches are version-keyed.

Evidence:
- 66 full legacy combat states captured from exact previous engine 7f0ecb01 match after 3,600 steps with the same seeds/actions.
- New stage geometry, first-flight warning, real wave scheduling, serialization and deterministic repeat runs covered in authored-tactics.test.js.
- Same grade-2 Spark on 1-5 wave 3 at late ground bend versus central air coverage: 6 vs 12 kills, demonstrating an actual placement consequence, not a displayed recommendation.
- A simple no-carry 'drop' scripted player cleared 8 of 9 runs across the three maps (3 seeds each); this is a regression guard, not a player-difficulty study. Normal journeys can carry prior lanterns and upgrades.
- C/W KO/EN 320/390/1216 real menu/summon/call-wave/full-board retention flows, old geometry and save-mode/browser checks.

Not verified or completed:
- Physical iPhone speakers, one-handed feel, sustained thermal performance and human second-run choice require real-device/player observation.
- No new external analytics, game recruitment, CrazyGames upload, advertising or real user data.
- Later chapters beyond these three maps retain prior authored/procedural content. This pass does not claim every future map has unique level design.
- Existing merge/swap result previews and full-board-safe storage are retained; no blanket change to legacy balance.
