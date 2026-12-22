# Reference: Tokyo's streets in numbers (for Little Tokyo)

Arun, 2026-12-22: "read a real map from Tokyo streets, understand things, look
around with the satellite view from Google Maps, try replicating".

**How to read it.** Every real number carries a mark:

- **M** measured by us from OpenStreetMap, 2026-12-22 (© OpenStreetMap
  contributors, ODbL). Three patches: Shibuya (588 x 499 m, 549 buildings: the
  scramble, Center-gai, Bunkamura-dori and the lanes behind), Shimokitazawa
  (452 x 444 m, 765) and Yanaka (452 x 555 m, 1,369). Widths are from building
  face to building face, because the map has no kerbs.
- **S** from a published standard (list at the end).
- **E** our estimate. Not measured, not found in a source.

"p10 / median / p90": a tenth of them are smaller than the first number, a tenth
larger than the last. Game numbers are measured in node from the district file
and `world/tokyo*.js`; "before" is what `?oldtokyo` still shows.

**Not used.** No Google imagery, tiles, Street View or 3D data was opened, saved
or traced: its terms forbid it. No OSM geometry is in this repo: its licence is
share-alike. The street plan is our own (`world/tokyoPlan.js`, seeded).

## The five biggest differences

| # | Tokyo | Little Tokyo before | Now |
|---|---|---|---|
| 1 | Behind every street there are lanes 4-10 m wide | none; the blocks were hollow, paved yards | 53 lanes, 3.5 km |
| 2 | A side street is 8-10 m from wall to wall, a main one 23 m | 33 m, 26 of it asphalt | 26 m on 23 streets, 18 of it asphalt |
| 3 | A plot is about 10 m wide; the next house is 0.6 m away | 201 plots, up to 99 x 64 m | 848 plots, 5.6 to 10.6 m wide |
| 4 | Pavement 2 to 3.5 m or more, or none at all | 0.8 m everywhere | 3.4 m on the streets, none in the lanes |
| 5 | Poles, wires, signs and clutter belong to the back lanes | poles on the main streets, nothing behind | 4.3 poles and 25 things per 100 m of lane |

## Streets and lanes

| | Real | Before | Now |
|---|---|---|---|
| Main street, wall to wall | **M** Shibuya 15.2 / 22.6 / 34.4 m; Bunkamura-dori 21.7, Dogenzaka 25.1 | 27.2 / 32.8 / 43.6 m | outer streets as before; 26.0 / 26.2 / 26.4 m inside |
| Shopping street on foot | **M** Center-gai 10.5 m, Shimokitazawa First Street 8.7, Yanaka Ginza 6.5 | none | one, 7.4 m, in block 306 |
| Small street or lane | **M** Shibuya 4.7 / 8.0 m (p10, median), Spainzaka 6.1; Shimokitazawa 8.7; Yanaka 4.0 / 7.0 | none | through lanes 5.0-5.8 m, side lanes 4.2 m |
| Lane length per hectare | **M** Shibuya 175 m (small, residential and service streets) | 0 | 158 m |
| Traffic lane | **S** 2.75 to 3.5 m by class | 3.6 m and up | the same |
| Pavement | **S** 2 m at least, 3.5 m where many walk; + 1.5 m with trees | 0.4 / 0.8 m (p10, median) | 3.2 / 3.4 / 4.6 m |
| Smallest legal lane | **S** 4 m; a site on a narrower one gives up land to 2 m from its middle | - | 4.2 m |

Ours stay wider than Tokyo's on purpose: the car, the traffic and the police
need two lanes each way, and streets shared with another district kept 26 m so
the fronts of Regent Street did not move.

## Blocks, plots and heights

| | Real | Before | Now |
|---|---|---|---|
| Block | **M** Shibuya median 3,018 m2, short side 48 m; Shimokitazawa 2,696 m2; Yanaka 3,127 m2 | 9,184 m2 (112 x 82 m) | the same block cut in four by lanes: ~2,000 m2 each |
| Plot front | **M** Shibuya 4.4 / 10.0 / 28.7 m; Shimokitazawa 8.7; Yanaka 6.7 (medians) | 10.2 m short side, 18.4 long (medians) | street 6.3 / 10.6 / 15.8 m, lane 4.1 / 5.6 / 8.5 m |
| Plot depth | **M** Shibuya 12.3 m, Shimokitazawa 11.3, Yanaka 8.3 (medians) | see above | street 19.5 m, lane 14.6 m (medians) |
| Gap to the next house | **M** 0.3 / 0.6 / 1.5 m; **S** 0.5 m from the boundary (Civil Code 234) | metres of yard | 0.35-0.85 m |
| Ground built on | **M** Shibuya 0.45, Shimokitazawa 0.47, Yanaka 0.40, streets included | 0.45 of a built block | 0.74 of a built block, streets not included |
| Height by width of street | **M** under 6 m: 14.5 m; 6-10 m: 18.4; 10-16 m: 21.3; 16-26 m: 30.8 (median, 3.5 m a storey) | by block type, not by street | lane 6.8 / 10.2 / 16.1 m; street 12.6 / 26.1 / 34.8 m |

Our lane houses are lower than Shibuya's and nearer to Shimokitazawa's (8.3-9.6
m): it lets the sky into a 5 m lane. The street rows are deeper than the real
ones because the blocks are.

**Corners. S** Where two roads under 6 m meet at less than 120 degrees, Tokyo
cuts a triangle with a 2 m base off the building, free above 4.5 m. **Not done:**
our corner houses are still square.

## On the ground

| | Real | Before | Now |
|---|---|---|---|
| 止まれ and a stop line where a lane comes out | **M** 16 stop signs mapped in Shimokitazawa, 14 in Shibuya; letter size **E** 1.65 m | none | at every lane mouth except the shopping street |
| Walking edge of a lane | **E** a green strip 0.5-1 m wide behind a white line | none | green strip, white line, concrete gutter |
| Tactile paving | **S** yellow, 0.3 m blocks, about 0.6 m from the site boundary; **M** 68 points mapped in Shibuya | none | one yellow line, 2.9 m from the kerb on narrowed streets |
| White guard rails | **E** 0.8 m high, posts every 2 m | none | 0.82 m, 2 m posts, in runs of 6-12 m; solid |
| Zebra bars | **S** gaps 0.45-0.5 m, up to 0.9 m since July 2024 | not changed | not changed |
| Manholes, grates, patches | **E** one every 10-20 m | on the carriageway only | one every 11-20 m of lane |

## Overhead

| | Real | Before | Now |
|---|---|---|---|
| Wires over a road | **S** 5 m or more, 4.5 in exceptions, 2.5 over a pavement | 9.5 m poles on the main streets | 6.5-10.5 m, seven lines a span and up to four drops a pole |
| Poles | spacing and height not found in a source; **E** 25-30 m, 11 m | 20-25 m, main streets | 21-29 m, 11 m, lanes only |
| Transformers | **E** on every second pole | none | on about half, not in the side lanes |

The main streets of Shibuya have their wires underground, so ours lost theirs.

## Along 100 m of lane

No source counts these, and the map does not have them (6 vending machines in
all of Shimokitazawa). The real column would be a guess, so there is none.

| Per 100 m | Before | Now |
|---|---|---|
| Vending machines | 0 | 2.9 |
| Plants in pots | 0 | 7.7 |
| Beer crates | 0 | 4.5 |
| Lit signs on the ground | 0 | 3.3 |
| Bins | 0 | 3.1 |
| Condensers | 0 | 3.5 |
| Cones | 0 | 2.2 |

Bicycles are missing: another piece of work parks them. Every shop name is a
general word (ramen, bar, hotel) or made up; one real chain's name was in the
list of places and is gone.

## Pictures

`docs/shots/tokyo-real/`, the same nine camera spots, `-before` and `-after`
(Low, WebGL, drawn in software: no shadows, no people).

## Sources

- OpenStreetMap, © OpenStreetMap contributors, openstreetmap.org/copyright.
- Road Structure Order and Building Standards Act art. 42, Civil Code art. 234:
  laws.e-gov.go.jp; mlit.go.jp/road/sign/kouzourei/0.pdf.
- Tokyo Building Safety Ordinance art. 2 (corner cut): leaflets of the cities of
  Machida and Nakano; kensetsu.metro.tokyo.lg.jp/content/000029385.pdf.
- Wires: Road Act enforcement order; tepco.co.jp/pg/consignment/pole.
- Zebra crossings: Japanese Wikipedia, 横断歩道. Tactile paving: JIS T 9251 and
  the city of Osaka's guide.
- Blocked or missing on the day: Overpass, Geofabrik and several ministry PDFs.
  Not found: pole spacing, size of 止まれ, height of guard rails, width of a stop
  line. Those are the **E** rows.
