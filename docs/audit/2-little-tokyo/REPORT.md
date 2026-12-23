# Audit 2: Little Tokyo, its shops, signs, dressing, Regent Street and the buildings

Code audited: `main` at a23e3a4. All 36 files were read whole (12,667 lines). Nothing outside `docs/audit/` was changed.
Every number is `counted` by building the real city in node, unless it says otherwise. No GPU here, so no frame rates.

## How this part works

- `tokyoPlan.js` cuts each block into plots and lanes. `districtWorld.js` walks the plots of a 256 m chunk and calls
  `tokyoTypes.js` (street buildings), `tokyoLane.js` (lane houses and lane clutter) or `regent.js` (Regent Street).
- Every generator writes quads with position, normal, UV, colour, glow and a surface number. A chunk's buildings are merged
  into one mesh with one material (`tokyoFacadeMaterial` in `tokyo.js`). Shop interiors are painted rooms ray-cast behind the glass.
- Signs are one instanced mesh per chunk from one painted atlas (`tokyoSigns.js`).
- `dressing.js` places the authored props. `stores.js`, `showroom.js` and `tokyoRail.js` are the places you can walk into.
- Depends on it: collision, police line of sight, crowd, traffic, robbery, the story targets, the maps and the night lights.

## What stands there (compact city, measured)

| | count | mean triangles | note |
|---|---|---|---|
| Lane house | 419 | 237 | the cheapest and the most common |
| Sign-covered street building | 215 | 338 | one template; 97 with the same screen at the same height |
| Pencil | 98 | 692 | |
| Walk-up | 83 | 1,690 | the only type with balconies in number; one is 82 m tall |
| Office tower | 2 | 1,926 | |
| Named corners | 5 | 456 to 6,209 | QFRONT, screens, sign stack, ad drum, drum |
| Mansion, department store, car park, machiya | 0 | | finished code, never built (2-02) |

- No pedestrian crossing is painted, not even at the scramble: 0 of 203 approaches (2-31, found in the second round).
- 36% of street-facing buildings stand beside one of the same type (140 of 393).
- Triangles: Tokyo 460,002, Regent 577,456. Heaviest chunk 112,073. Heaviest 3 x 3 ring 761,942, or 19% of the 4.0M ceiling,
  before cars, people, trees, props and shadow passes. Buildings add one merged mesh a chunk and boards one more; draws were not counted.

## Directive section 5, "Environmental design", bullet by bullet

1. **Detailed building entrances and storefronts: partial.** Storefronts exist: eight painted rooms behind glass, awnings, shutters,
   curtains, menus, vending machines. Missing: doors are flat pictures, and on 39 of 83 walk-ups a vending machine stands across
   the door (2-07). Regent Street has no shop names (2-12).
2. **Believable architectural variation: partial.** Lane houses, five named corners and four ordinary types are built,
   but three types make nearly every street front. Missing: 2-02 and 2-03.
3. **Rooftops, balconies and accessible interiors: partial.** Roofs carry tanks, huts, billboards; walk-ups have balconies with
   laundry and air-conditioning. Accessible: five stores (three layouts), the garage, the railway stations. Missing: all 822
   generated buildings are closed (2-01), and roofs cannot be reached from inside one.
4. **Surface wear, dirt, cracks and decals: partial.** Rain streaks and a splash band exist in the wall material.
   Cracks, leaks, rust and stickers are absent (2-09).
5. **Street furniture and environmental clutter: exists.** Counted in Little Tokyo: 227 street lamps and 144 double lanterns,
   201 signals, 188 A-frame signs, 161 benches, 99 manholes, 217 drain grates, plus lane bins, crates, plants, poles, wires and
   about 450 bicycles (the bicycle count is from CLAUDE.md). Weak point: lane pieces are plain boxes (2-28).
6. **Distinct neighbourhood identities: exists, with gaps.** Little Tokyo, Regent Street and the Old Quarter each have their own
   generators, road paint and signs. Gap: Regent's shop rooms are Japanese (2-12).
7. **Environmental storytelling: absent as a system.** Random signs of use only, no arranged scenes (2-28).
8. **Consistent physical scale and material quality: partial.** Storeys, doors and lanes are in real metres. Errors: rooftop signs
   wider than the roofs (2-04), an 82 m walk-up (2-17), a building 1.3 m outside its plot (2-14). Materials: 2-08.
9. **Natural vegetation and terrain transitions: partial.** Park blocks have real trees; lane plants are green boxes and the district
   is flat. Block edges are kerbs only.

**Reference scenes** (day, sunset, night, rain, interiors, crowded streets): partial. `game/photo.js` has a fixed `little-tokyo` camera at
22:00 and others elsewhere; there is no fixed day, sunset, rain, interior or crowd scene for this district.

The section's rendering bullets belong to other slices. From this one: walls have derived normals but are not full PBR sets (2-08);
glass, screens and night glow are done in the material; boards and windows fade their own patterns against shimmer.

## Sound, partial, broken, dead

- **Sound:** plan and lanes, lane houses, art buildings, shop rooms, sign atlas, stores, railway, riverside, boulevard, umbrellas.
  Geometry of Tokyo, Regent, art, lane, wire and board meshes is released with its chunk. Faces in the same plane are rare (2-18).
- **Partial:** the building picker, Regent Street, dressing, showroom, the facade material.
- **Broken:** `billboards.js` (2-04, 2-32) and `places.js` (2-05, 2-06).
- **Dead in the default game:** `tokyoTowers.js` (its eight models are downloaded and never placed, 2-13) and four building types.

## The five things that matter most

1. **You cannot go in.** 822 buildings, none enterable; doors are pictures (2-01).
2. **Streets repeat.** Three types and one screen template make the fronts; four finished types never appear (2-02, 2-03).
3. **Big, visible misplacements.** Rooftop names hang in the air, ten place signs stand in the road, vending machines block doors
   (2-04, 2-05, 2-06, 2-07). All are small fixes.
4. **Materials are flat.** One small wall texture, constant roughness, no metal, no cracks (2-08, 2-09).
5. **No cheaper version of a building.** Any added detail is paid for in the whole ring; build that first (2-11).

## Where the directive or the notes are wrong

- CLAUDE.md says 848 plots; 822 buildings are built. `tokyoTypes.js` and `regent.js` carry old counts (2-30).
- CLAUDE.md says a 0.25 mansion stays among the mid-rises "(skyline)". Under the later street plan none is built.
- CLAUDE.md speaks of authored towers here; no authored tower stands in the district.
- The machiya and car park were taken out on purpose after the owner's remark about old buildings. Bringing them back needs the
  owner's word, not only a fix.
- Hard rule 3 (authored models within 30 m) is not kept in the lanes, which are boxes from code.

## What could not be checked

- **Frame rate, GPU time and WebGPU colours:** no GPU in this container.
- **The running game:** on Medium it did not boot in 15 minutes here. On Low it booted (9 chunks), but no picture came out before it was
  stopped. So people, traffic, props, weather, bloom, wet roads and store interiors were not seen.
- **What was seen instead:** the real building meshes, sign boards, place signs and rooftop names, drawn alone in a software renderer
  (`pictures/`). Its light is not the game's: judge shapes and places from it, not colour. It confirmed 2-04, 2-05, 2-06, 2-07, 2-12,
  2-14 and 2-17, and corrected one claim: no rooftop name is buried in a wall. The black sky is the test page's, not the game's.
- **Draw calls:** not counted. The figures in CLAUDE.md for this area were not repeated.
- **Glow sprites (2-22) and missing Japanese fonts (2-26)** are suspicions; each says so.
- **Measured by session 8, not here:** the repaint of the screens (0.05 ms, software renderer) and the size of the unused kits (4.8 MB).

## Checks run

Repeat them with the scripts in `measure/` (each says how in its first line). What to do about it: `proposals.json`, 13 entries.
Session 8 checked the P1 findings: all hold; 2-02 and 2-10 were corrected (2-10 is now P2) and 2-32 added. See `answer-8.json`.

144 existing tests of this slice (all pass), a census of the compact and the full map, an overlap scan of up to 12 buildings a type,
door against vending machine for all 83 walk-ups, posts against roads, lamp glows against lamps, and mesh against box angle for the kit.
