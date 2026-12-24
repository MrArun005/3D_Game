# Repeat the runs of slice 5
From the repository root, after `npm ci`. They read the game's code and change nothing. Each takes a minute or less.

| Script | Shows | Finding |
|---|---|---|
| `traffic-jam.mjs PLACE CARS [cure]` | cars standing over 45 s, minute by minute, for 15 minutes. PLACE: spawn, pave, west, regent, north. `cure` tries a 30 s respawn | 5-01 |
| `traffic-rules.mjs`, `traffic-knots.mjs` | where each jam begins, who holds whom, and the trial repairs one by one; figures in `traffic-runs.json` | 5-01, [JAMS.md](../JAMS.md) |
| `traffic-manners.mjs`, `traffic-watch.mjs` | second trial: cars that take turns, and what is counted (contacts, near passes, jams, crossings, chase, wreck ...); figures in `traffic-watch-runs.json` | 5-01, [JAMS.md](../JAMS.md) |
| `traffic-paths.mjs`, `traffic-deadends.mjs` | paths that bend back; what stands in the roads traffic keeps off | 5-01 |
| `traffic-topview.mjs`, `traffic-topview-draw.mjs` | one junction from above, today and trial | 5-01 |
| `marker-or-route.mjs` | what is still shown when a G job takes the story's marker: marker, text, route | 5-09, 5-31 |
| `audio-mixes.mjs` | peaks of 97 sounds and mixes, rendered offline; needs PLAYWRIGHT | cross-11.json (11-11) |
| `respawn-in-view.mjs PLACE CARS blind\|seen\|cone [turn]` | how often the 30 s respawn would take a car in view, and whether it still clears the jam when it may not | 5-P01, ORDER.md |
| `race-standings.mjs` | place and prize at five steady speeds | 5-02 |
| `race-state-and-guns.mjs` | the race state ten minutes later; body shots to down an officer | 5-03, 5-10 |
| `till-marker-places.mjs` | the empty till of THE CREW I; a job hiding a story's marker; safehouses and steps outside the city; where a street drop lands | 5-04, 5-09, 5-17, 5-19, 5-31 |
| `story-order.mjs` | every job played in the order offered, and what it pays; reload, arrest, replay; a checkpoint run after a fare | 5-05, 5-06, 5-13, 5-15, 5-16 |
| `dents.mjs` | dents by road height, on a stand-in box | 5-18 |
| `cross4-crowd.mjs`, `cross4-shot.mjs`, `cross4-feet.mjs` | the cross-check of slice 4: crossings, shaking, carjacks; one gunshot at 24 places; foot slide and turning. The first two build the whole city: a few minutes | 4-01 to 4-09, 4-11 |
| `police.mjs wanted` or `cost` | arrest and escape times; time per update | report only |

`hook.mjs` is their shared start. The rest of the findings come from reading; each names its lines.
