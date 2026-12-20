# Lantern Garden audit follow-up

Scope: L01–L08 from the delivered independent checklist. Gameplay engine, save schema, wave seeds, economy, shared service worker and other games are unchanged.

| ID | Implemented | Evidence / limitation |
|---|---|---|
| L01 | Retreat result separates wave reached and waves defended; payout remains the prior reached-wave rule. English and Korean stop calling this "waves survived". | Browser assertions fail on waves 1, 9 and 10 with exact defended counts 0, 8 and 9; existing payout smoke assertion remains. |
| L02 | Title tag uses saved enemies/gold, between-stage continuation, new run or first visit exclusively. | Resume through title tested in both browsers. |
| L03 | Active foe description and armor are above optional controls; terrain study and field comparison recede during combat; detailed range study only during placement; keyboard help wraps. | Both browsers assert combat information visible and non-placement terrain hidden. |
| L04 | Wick, icy diamond, leaf and lens crown silhouettes; grade remains at base. Exact merge twins share a family/grade badge and geometric outline, rather than relying on glow. Recipe suggestions remain in the dedicated rail. | Controlled 12-lantern grayscale captures. Not a human recognition study. |
| L05 | Season benefit moves into the HUD resource rail, never a delayed toast over a path; hidden after first wave. | Screenshots and first-wave hidden assertion. |
| L06 | Completion shows actual bounded chain bag (not merely all current board pieces), carried gold/upgrades and separate next-stage lives. | Both-browser carry result and real chainCarry used without modifying it. |
| L07 | Save-and-home adjacent to resume; 44px whole toggle rows, label activation, bounded pause scroll and wrapped key help. | 390px, 720p, 1080p resume/home rectangles and 44px toggle assertions. |
| L08 | Deterministic stone corner wear, moss and cracks inside non-path tiles, clear centre anchors. Existing decorative motion/reduced-motion treatment retained; no parallax of interactive tiles or camera. | Before/after screenshots and motion/reduced-motion tests. No new GPU-heavy assets. |

Prior independently reviewed merge/start/tutorial and leak-description changes were transplanted from the prior candidate within this subtree only. Merge now returns to main action and focus, so the historical motion fixture only clicks Close when that panel actually remains open. No expectation of a hidden button remains.

Test notes:
- Full npm test passed; all replay/golden/challenge/save logic checks remain.
- UI smoke: 162/162 after updating only the corrected reached-wave copy expectation; upgrade rows now refresh immediately on successful click (no delayed level label).
- New audit browser: 6 Chromium/WebKit viewport cases (390x844, 1280x720, 1920x1080), wave-result boundary assertions, carry and combat/season/return geometry.
- Terrain browser: 6 Chromium/WebKit cases including actual drag, terrain tradeoff, old route and saved continuation.
- Motion browser: 12 normal/reduced cases, unchanged serialized state, anchored tiles and input geometry.
- Input stable browser: 4 keyboard/synthetic standard-pad cases. The original input fixture compared every clock-varying cooldown across keyboard transport; raw failure retained externally. Replacement permits at most .25s st.time elapsed, requires each cooldown delta to equal engine elapsed to 1e-9, and checks every other tower/hand field exactly.
- Art/body caches remain bounded; input/game logic were not touched.
- Real iPhone, physical controller, screen reader, subjective recognition/retention and worst-case late-game hardware performance not verified. These are explicitly not PC commercial-quality claims.
