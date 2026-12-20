# First-boss bank-shot arc (V1–V10)

This candidate extends the main new journey, not old saved routes or daily/weekly rules.

## Implemented
- V1–V4 retain the sparse opening layouts. Fresh journeys use separate V keys; old O1–O4, B1–B10, I/T and recorded challenge/share logs retain their prior engine states.
- V5–V9 are five sparse authored boards: front armor/extra ball versus open wall lanes to bombs, then side stars and a central slower golem. They use one wall and no surprise reinforcement wall. Fixed HP bands are stage-based, never secretly adjusted against the player's build.
- Clearing V4 always offers Split, Pierce or Power. The existing real ball mechanics are explained, not a cosmetic class: Split creates a second trajectory on collision; Pierce passes through bricks it breaks. One chosen ball is carried in the normal upgrade count/key. The fixed fork cannot spend a reroll on the same options.
- V10 begins with the actual boss on screen. Two gold bumper switches require a ball to have hit a side wall. They open triple damage **only against this boss for the rest of that volley**. Direct shots still hurt the boss normally. Switches are not loot, cannot be destroyed/farmed, and never descend onto the player. Bomb/area damage cannot activate them. Killing the boss removes them with its helpers.
- Gold outline/arrow, bilingual HUD instruction, activation feedback and non-HP aim label make the mechanic visible. Existing reduced-motion, pause, speed and native controls remain available.
- After V10, the actual relic reward and carried build continue at the normal T11 route. This is not a separate throwaway demo.
- Includes the previously reviewed volley-tempo improvement (wall-clock pacing and explicit fast-forward); no shared cache changes in this donor.

## Evidence and limits
- Thirty-five frozen complete legacy-state snapshots from the exact prior tempo engine are tested byte-for-byte via the standard SHA-256 library. This is compatibility checking, not a new security primitive.
- Fifty new board replay/restore cases, all ten non-overlapping/in-bounds layouts, real fourth-stage fork and all ball-type exact damage multipliers.
- Nine **scripted**, not human, full ten-stage runs clear in 14–36 shots. Better angle search/builds can clear later stages in one shot; this is not proof of balance or enjoyment. Straight shots can progress, bank shots can deliberately improve a boss volley. No assertion of retention/popularity.
- Chromium/WebKit 320/390/1216 actual pointer/play/resume/fork/boss and cross-origin sandbox entry/pause/shot tests. Physical iPhone/audio/controller/low-end long-run performance remain unverified.
- Still to review with real people: whether five mid-boards feel distinct, whether a new player reads the gold bank instruction, whether the first boss invites a retry without coaching, and the difficulty transition into legacy T11. Do not claim these observations happened.
- Other remaining work: per-mode checkpoint separation (currently a journey locks other modes), a longer authored midgame, first-boss→second-land content, meaningful replay branches, and actual publishing/SDK/creative review. No third-party testing invitation, telemetry, ad/SDK changes or external publication in this candidate.
