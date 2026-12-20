# Placement decisions, not a universal best tile

The current adventure already uses authored rules-11 gardens: lookout range versus sunbed damage, water restrictions and twin entrances. This pass does not replace those routes or retune enemy HP.

## Implemented
- Selected lanterns show the proportion of each ground lane and direct flying lane inside their current range.
- Dragging or swapping compares before/after values for both lanterns, recomputing terrain and adjacency in a separate state copy.
- A partial intersection counts only its real length, not an entire path segment. Separate entrances keep separate denominators.
- The readout explicitly describes geometry, not expected damage or a recommended universally-best placement. It does not account for enemy speed, armor, targeting competition, ramp, splash or extra special-skill reach. Non-specialist lanterns identify their reduced air damage.
- Queries leave the save, random seed, replay and event list unchanged. Existing challenge versions and authored maps are preserved.

## Still necessary
1. Human observation: can a new player infer why a longer-range lookout and a shorter-range sunbed demand different placements? No automated measurement establishes fun.
2. Extend authored early campaign encounters only with a new rule version: emphasize a shared-lane choice, then a flying line that makes perimeter coverage insufficient. Keep old daily/weekly seeds immutable.
3. Verify an actual iPhone's audio, interruptions, rotation, long sessions and touch drag/swap. Browser touch viewports are not physical-device evidence.
4. Follow sustained low-end performance and late-wave readability before adding more simultaneous special effects.

No production deployment, analytics, external contact, or publisher submission is part of this candidate.
