# Bounce Brigade audit follow-through

The source changes are restricted to this game. Engine rules, RNG, input encoding,
legacy keys and challenges are unchanged. The generated index is rebuilt from src.

| Audit | Change | Verification |
|---|---|---|
| B01 | Height-led desktop board up to 660 CSS px wide, without changing logical geometry. | 1080p board >800 CSS px tall; real pointer angle and 250-frame state parity against the reviewed B1 baseline. |
| B02 | Boss HP and volley count/damage moved into a reserved DOM strip outside the playfield. Boss has an unbroken pale rim redrawn above effects. Stage announcements also use the strip. | 26-ball controlled boss screenshot; strip and canvas rectangles do not overlap. |
| B03 | In-flight checkpoint includes presentation-only starting score. Replay still settles the logged shot exactly once. Resume explains the settled score delta; checkpoint is then replaced with the settled run. | In-flight reload then settled reload: equal score, settlement explanation only on first restore. |
| B04 | After two scoreless volleys, show at most one educational bank route with a verified wall-then-enemy collision. Never auto-aim/fire. If no valid sampled route exists, do not invent one. Native/controller aim dismisses it immediately. | Controlled two-miss fixture, no hint after first shot, hint after second, hidden on ArrowLeft. |
| B05 | First physical ball has a gold rim and slightly larger silhouette. Last physical ball has a teal rim; following balls are smaller. Motion tails remain optional under reduced motion. | In-flight controlled 26-ball screenshot and reduced/full-motion parity cases. |
| B06 | Each choice gets the same own-drawn mini board and exact before/after balls, hit power, max hearts, plus special-effect wording. Preview applies the actual choice to a private engine clone, never the live run. Applies also to branch/relic choices. | Offer preview leaves the live state byte-identical; three different upgrades show their distinct actual deltas. |
| B07 | End-of-run clears praise, combat toast and hint; adds next-start stage and retained candy/shop-upgrade context adjacent to the retry action. | Controlled defeat with outstanding fuse toast: no old combat toast or hint; visible restart line. |
| B08 | Replaced six platform emoji menu marks with consistent original line SVGs, reduced mobile title gaps, removed auto margin between HUD and board. | Six SVG controls, mobile and PC screenshots, no horizontal overflow. |

## Test commands

- npm test
- node tests/quality-audit.browser.cjs
- node tests/tactical-meadow.browser.cjs
- node tests/standardpad.browser.cjs
- node tests/pc-fx.browser.cjs

Browser tests use the installed Playwright package through PLAYWRIGHT_PATH and
explicit isolated output folders AUDIT_EVIDENCE, TACTICAL_EVIDENCE and FX_EVIDENCE.
quality-audit runs the Game Box link to the game using intercepted exact local
HTML under the public URL in separate contexts; it does not modify production.
Controlled boss/reward/teaching fixtures are explicitly identified in the test.

The pc-fx assertion uses the actual PointerEvent coordinates, not the requested
mouse coordinate (WebKit rounds subpixels). The fixed aim sample stays away from
a bucket boundary; replay and 250-frame engine equality are still required.

No physical iPhone/controller, live CDN/offline service-worker update, audio
hardware, or prolonged worst-case human session was verified. These changes are
polished 2D readability and feedback, not a claim of full-price PC art parity.
