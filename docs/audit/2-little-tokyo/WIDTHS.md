# The trial street at 12 m: do the houses move, and where do cars park?

On paper only. The street runs from (2078, 1447) by (2075, 1555) to (2072, 1663), 216 m, 18 m wide today. No shop you can enter, story step or race start lies within 150 m (session 4).
I built three versions of the city in scratch copies, whole bay, in node (`measure/trial.mjs`, `trial-B.patch`, `trial-A.patch`). Everything marked "counted" comes from there.
Pictures: `pictures/widths/sheet-day.jpg` and `sheet-night.jpg`.

**In short.** Agreed: B for the trial, the houses stay. No cars parked at the kerb of this street. The pictures show A beside it, because only A makes the street feel narrow between its walls.

## What was counted
| | Today | B: road 12 m, houses stay | A: road 12 m, houses forward |
|---|---|---|---|
| Wall to wall, northern half | 26.6 m | 26.6 m | **20.4 m** |
| Pavement, east / west | 4.7 / 3.7 m | 7.8 / 6.8 m | 4.2 / 4.2 m |
| Houses changed, of 848 | | **0** | **76**, all in the blocks 303 and 304 (5 more houses in all) |
| Walls standing on a lane or the road | 0 | 0 | 0 |
| Walls along the southern half | none | none | none |

**The southern half has no houses in any version:** open block 309 on one side, a park on the other. No choice here closes it in. That is the job of whatever is built on 309.
Session 4 gives 27.5 m wall to wall; it takes the middle of both sides together, I take each side by itself.

## What the pictures show
Today, B and A from three places, at 15:30 and 22:00, 1920 x 1080 each (`<version>-<place>-<hour>.jpg`). Public edition, whole bay, software renderer: they show the look, not the speed. My own reading:
- **The biggest step from today to B is on foot:** things to walk among, trees, a real row of bicycles. From the car the change is smaller; the street is as open as before.
- **A looks most like Tokyo**, above all along the street: signs on both sides close in, and the bare flank walls that stick out today are hidden better.
- **12 m still looks like a wide road** in both, seen from its middle. The empty tarmac is less, not gone.
- **The stand-in is poor on purpose:** grey crates and stalls, no goods, no lamps at night. B depends on real things in front of the shops; with these pieces alone it would fail finding 2-28.
- **Seen on the way, to repair in B:** nearer the wall the pavement turns into another, darker paving. Trees need a higher crown: at one spot the branches hid the player completely (that picture was taken again 5 m further on).

The added trees and bicycles are in A and B, the crates, tables, parasols and stalls only in B: A has no room for them beside a free 2.7 m. Traffic and passers-by differ by chance.
To make them again: apply `measure/trial-B.patch` or `trial-A.patch`, then `trial-standin.patch`, in a scratch copy; build the public edition; run session 10's `remake.mjs` with `measure/trial-shots.json` (today: `trial-shots-today.json`) as its `shots.json`.

## The three ways
| | **A. Houses forward** | **B. Houses stay, the pavement is used** | **C. Mix** |
|---|---|---|---|
| **What you see** | A tight street, signs close overhead, less sky | A narrow road between broad, busy pavements. The sky stays as wide as today | B, and in front of some shops a light one-storey front: awning, stall, veranda, 2 m deep |
| **What you can do** | The same as today, closer together | Walk among goods, sit at a table, take a bicycle, knock things over | As B, and walk under the awnings |
| **Code** | `district.js`, `tokyoPlan.js` | `district.js`, `districtWorld.js` (no parking, things on the pavement), `tokyoLane.js` | As B, and `tokyo.js` |
| **Solids, doors, painted rooms** | All of the 76 houses, with their doors, rooms and signs, are laid out anew by the plan. Lane mouths get shorter | None move. New things need collision boxes and must stay off doors and lane mouths | Doors stay; new fronts must not cover them or the painted rooms |
| **Jobs and spawn points** | None on this street. Three crossroads can be drawn for a courier, fare or race job | The same | The same |
| **Risk** | Medium. Streets with a shop you rob (blocks 307, 311, 312) would be harder than this one | Low. The danger is that it looks like a broad pavement with things strewn on it (2-28) | Medium: a second building line to keep in order |
| **Draws** | 0 more expected: houses are joined into one mesh a block of the city (estimate) | At most 2 more, at most 30,000 triangles (my limit, not a count) | At most 2 more, at most 40,000 triangles (my limit) |
| **Can it be undone?** | Yes, by two lines, as long as nothing has been fitted by hand to the new fronts | Yes: one number, and a list of things | Yes, with more to take away |

**Why B first:** nothing moves that anything else depends on, and the road is judged by itself. **What speaks for A:** it is less trouble here than I had expected, and B cannot reach the 20 m wall to wall that
`STANDARD.md` had in mind. So both are in the pictures below. If Arun prefers A, it comes as its own step.

**How the pavement is used in B**, from the kerb to the wall:
1. **0 to 1.5 m:** kerb rails, bicycles, small trees, lamps.
2. **1.5 to 4.2 m:** free. People walk here (their line is 2.4 m from the kerb) and the yellow line for blind people runs here (2.9 m).
3. **4.2 m to the wall:** 3.6 m east, 2.6 m west. Goods in front of the shop they belong to, stools and tables at places that serve food, a menu board. Never in front of a door, never the same twice in a row.

## The bus and the parked cars
Traffic drives a quarter of the road's width from the middle; parked cars stand 1.2 m inside the kerb. A bus is 2.55 m wide, a saloon 1.76 m, a van 1.90 m. Wanted: 0.6 m between moving and parked. Worked out, not driven:

| Fix | Gap between a bus and a parked saloon | |
|---|---|---|
| 12 m, parking as it is | **36 cm overlap** | fails |
| 12.5 m | 23 cm overlap | fails |
| Parking on one side only | 36 cm overlap on that side | fails, unless the traffic lane shifts too |
| Cars tight against the kerb | 14 cm overlap | fails |
| A wider road, parking as it is | 0.6 m from about **16 m** on | no longer a narrow street |
| Bays cut 2.2 m into the pavement | 1.9 m to a saloon | works. Kerb, ground height, rails and yellow line must all learn the bay: size M |
| **No parking on this street** | nothing to hit | **works**, size S |

**I propose no parking on the trial street.** It fits the place: in central Tokyo cars stand in small pay car parks, not along the kerb. It takes away 8 parked cars (counted). A car park on open block 309, beside
this street, would bring them back and give that block a purpose. Until then you take a car from the traffic or the next street. If the street feels empty, two delivery bays cut into the pavement are the next step.

**Why 12 m, if nobody parks?** Two lanes would fit into 7. The rest lets a bus pass a stopped van and leaves room for a chase. If it still looks wide, the next street can be 10 m.

**For the later streets** the parking rule must be settled again each time: 12 m and parking at the kerb do not go together.

## One question for Arun
**May we try one street: 12 m of road, no parked cars at the kerb, the houses where they are, and the wider pavements used for goods, tables, trees and bicycles?**
All other streets keep their width, the edges, the viaduct street and the main street included. The two sheets show it beside today's street and beside the houses moved forward. You drive it, and then decide on the next street.
