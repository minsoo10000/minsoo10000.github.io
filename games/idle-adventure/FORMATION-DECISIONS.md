# Real-company formation decisions

The next-stage planning panel compares the current front line with up to four other front heroes from the existing active party. It never ranks them or automatically chooses. It exposes only battle result, elapsed combat time, and aggregate remaining team HP; no future drops, critical-hit sequence, RNG state, or other hidden information. It does not add stats or rewards.

The exact engine is used on a deep copy. All options share one dedicated non-live rehearsal seed and time/calendar context, simulating at most 600 ticks (60 combat seconds). An unfinished fight stays `ongoing`, never falsely becomes defeat. The text explicitly labels a fixed-seed sample and disclaims guaranteed future victory. Real gameplay keeps moving independently; applying a plan after roster, resolved combat stat, attempt, target, weekly rule or season changes requires a fresh comparison. The rehearsal never applies a formation in the daily challenge. The same normal party-reorder/refresh path applies changes deliberately and checks storage ownership.

The permanent multiplier is explicitly labeled apart from stage and companion levels. Existing engine, loot, save schema and storage keys are unchanged. The plan preview itself is transient, closes with the party menu, and grants nothing.

Logic: 24 exact-clone comparisons across stages2/3/7/10/17/18; four stages show different time/HP/outcomes from front order, not flat strength inflation. Chromium/WebKit 320/390/1216, Korean/English: twelve real UI comparison/application/stale-plan cases. Save-v1 fixtures remain covered by full npm. Actual human preference, low-end long-session frame time and physical iPhone audio are unverified.

Still needed: authored stage-specific enemy/party counters, controlled human observation of whether the extra comparison is useful rather than a chore, and fuller equipment-versus-return decisions. Do not present this as all balance completed or audience retention evidence.
