# Screenshots of main, 2026-12-22

Game at `fdc74a3`, built and drawn at 1280x720 with `node tools/shots.mjs` (software GL, WebGL backend,
Medium, `?res=1`). Nothing in `src/` was changed. JPEG quality 85.

**Frame rate is not measurable here** (no GPU). The WebGPU backend was not tested.
No shot logged a console error.

| Picture | Draws | Triangles |
| --- | --- | --- |
| 01-spawn-day | 686 | 3.45M |
| 02-tokyo-night (photo preset, so no HUD) | 693 | 3.48M |
| 03-regent-street | 794 | 3.39M |
| 04-garage | 734 | 3.62M |
| 05-store-counter | 797 | 4.00M |
| 06-elevated-platform | 759 | 4.29M |
| 07-beach-sands | 505 | 2.52M |
| 08-on-foot-crowd | 554 | 2.97M |
| 09-police-behind | 723 | 3.52M |
| 10-cockpit | 756 | 3.68M |
| 11-beach-north (extra: outside the compact map's walls) | 526 | 3.07M |

The platform is over the 4.0M triangle budget and the store is at it. `CLAUDE.md` gives 3.16M for the platform;
the camera, the train and the people differ, so this is a reason to recount, not proof of a regression.

## What looks wrong, worst first

"Cause" was read in the code and fits the picture. "Suspect" is a guess. No fix was tried.

1. **Police cars have two light bars, one floating above the roof** (09). Cause: `src/game/traffic.js:258-273`
   adds a white board and two lenses at the old modelled car's roof height, but the body drawn is the vendor police car,
   which is lower and has a bar of its own.
2. **A cruiser driver's head and shoulders stick out through the glass** (09). Suspect: `src/world/vendorCars.js:687-690`
   keeps the old car's `occupant` for a body of another shape; it is added at `src/game/traffic.js:385`.
3. **A flat red or blue disc with a hard edge under each cruiser, in daylight too** (09). Cause:
   `src/game/traffic.js:278` is a plain 20-sided circle in one colour, with no fade to the rim and no day/night factor.
4. **White poles with a red band hang in the sky** (08). Cause: roof masts and beacons of the far city,
   `src/world/districtWorld.js:562-572`. `#cullFar` (line 605) hides the far building when the near one is built,
   but never its mast.
5. **Shop windows are coloured noise** in Little Tokyo (01, 02, 10). Cause: `src/world/tokyo.js:1363-1364` feeds the
   interpolated seed `vari` into `sin(...) * 43758`, so tiny differences between pixels give different goods. Rounding
   the seed first should cure it. How strong it is on a real GPU needs a look there; Regent Street (03) looks clean.
6. **Palms on the north beach are bundles of logs, all leaning one way** (11). Cause: `src/world/props.js:255-260`; the
   tilt is applied after the turn, so every frond tips the same way. The palms by the terminus (07) are fine.
7. **People on the beach are the old figures in one-colour overalls** (07, 11), next to the new people in the city (08).
   Cause: `src/world/beach.js:3` and the `FigureFleet` it builds near line 625.
8. **Sand is smeared into long streaks** (07, 11). Suspect: `src/world/beach.js:161-166` swaps two corners of a triangle
   to face it up, but writes the UVs in the unswapped order.
9. **Counter panels stick out past the end of the counter** and leave a gap at the other end (05). Cause:
   `src/world/stores.js:199`: panels start at z -1.5 and are 0.62 wide, the counter begins at -1.6.
10. **The platform clock covers the exit sign** (06). Cause: `src/world/railStations.js:54`: clock at u 55, sign at
    u 58, nearly the same height and line.
11. **The Tokyo road is almost black at night**, with no neon reflected in it (02). Suspect: the wet look at
    `src/main.js:3610-3632` has little to mirror without `?ssr`. Compare on a GPU before changing it.
12. **Clouds are soft blobs** with no cloud shape (07, 08, 11). Where: `src/world/textures.js:248-262`.
13. **Cockpit: the Camaro's dials have no needles, the mirrors show nothing and the dash is nearly black** (10).
    Where: `src/vehicle/cabin.js:226-231` makes needles for the cabins built in code; the Camaro shows its own interior.
14. **The exhaust is one white glowing puff on the right**, though the car has two pipes (01, 03). Cause:
    `src/main.js:3371-3380` (one side only) and `src/world/puffs.js` (additive, so smoke can only brighten).
15. **The place name on the north beach is HALSTEAD RACEWAY** (11). Where: `src/world/district.js:644`. Minor: you
    cannot walk there in the compact map.

Checked and not a bug: from the chase camera the Camaro seems to have no rear tyres (01, 03). A side view showed all
four wheels on the road; the bumper hides them from that height.

## What looks good

The platform and train (06), the garage (04), the people in the city (08), Regent Street's fronts (03) and the shop (05).

## Taking them again

    npm run build
    node tools/shots.mjs             # all; PNGs go to the folder it prints
    node tools/shots.mjs garage      # one

About 2 minutes a shot. The police shot depends on where units spawn, so its picture differs from run to run.
