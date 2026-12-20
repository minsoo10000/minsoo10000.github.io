# Bounce second chapter and same-board practice

Candidate built from the exact deployed six-game tree, isolated to this game's paths.

## Implemented
- Fresh journeys use versioned E1–E20 keys. E1–E10 retain V opening mechanics; E11–E19 alternate columns, light scattered wings and shielded/open-side layouts. Their intended relative strengths are grounded in actual engine outcomes, not a recommendation that one ball always wins.
- E20 has an alternating active switch: left on even volley, right on odd volley. Inactive switch is gray and marked with a dash. A side-bank opens triple boss damage only for that volley; direct attacks remain effective.
- Existing V/O/B/T recorded keys, boss rules, rewards and continuation remain immutable. Existing saves do not silently change to the new chapter. After E20, the normal T21+ route continues; this pass does not claim to have authored unlimited later content.
- Exact-board practice can start at the result, resume from the title and retry from its own result. The exact key preserves shop/ball/heart setup. Practice checkpoint and last/fewest-clear-shots/best-chain records live as additive fields in the same backup-covered game key, never in the normal journey slot.
- Practice is explicitly reward-free: no XP, candy, missions, codex, normal records or journey mutation. An active normal checkpoint remains resumable. At most 24 board record entries are kept. A different pending practice must be continued first.
- Actual first-boss weakness feedback remains visible during flight; E20 explains which side is active. Existing fast-forward, reduced motion, bounded effects and first poor-shot guidance are preserved.

## Validation scope
- 20 geometries, 100 complete replay/restore equalities, next-key transitions, old-key35 frozen full-state parity.
- Three scripted careful full20 routes and same-angle example branch comparisons; these are deterministic fixtures, not human engagement or difficulty ratings.
- Synthetic logical 20,000-ball stress (weighted actual balls bounded) is an engine cost probe, not a claim about phone battery, heat, sustained frames or worst-case real hardware.
- Real C/W touch/desktop flows cover practice resume/retry, actual board completion, no rewards and preservation of an active normal journey.
- Existing native keyboard/standard pad, quiet-flight timing and responsive/browser regressions are rerun.

## Still requires evidence or future content
- Physical iPhone Safari/home-screen audio, background transitions, long-session thermal performance, actual controller hardware.
- Human first-five-minute comprehension, whether people choose both builds, voluntary second play and day-one retention.
- New authored content beyond20 and distinct later bosses; boss20 deliberately extends the established side-bank language, not a wholly new mechanic.
- Standalone platform cover/video CTR, SDK/portal submission and external tester recruitment are not performed.
- Practice compares the exact board, not a fresh randomized whole expedition or a global leaderboard.

