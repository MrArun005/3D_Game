# Screenshots of main, 2026-12-22

Game at `fdc74a3`, built and drawn at **3840x2160 on the High preset** with `node tools/shots.mjs` (software GL,
WebGL backend): full shadows, bloom, anti-aliasing, crowd and traffic of the preset, no resolution governor.
Nothing in `src/` was changed. JPEG quality 90. The HUD is in 01, 05 and 09 only.

**Ambient occlusion** (`?ao`) does run, and is on in the pictures marked so. It is off in the others because it draws
dark boxes there (finding 19).

**Frame rate is not measurable here** (no GPU). The WebGPU backend was not tested.
No picture below logged a console error.

| Picture | AO | Draws | Triangles |
| --- | --- | --- | --- |
| 01-spawn-day | off | 969 | 4.08M |
| 02-tokyo-night | off | 958 | 4.14M |
| 03-regent-street | off | 998 | 3.87M |
| 04-garage | on | 926 | 4.31M |
| 05-store-counter | on | 986 | 4.55M |
| 06-elevated-platform | on | 965 | 5.14M |
| 07-beach-sands | on | 521 | 2.62M |
| 08-on-foot-crowd | off | 852 | 4.20M |
| 09-police-behind | off | 873 | 4.22M |
| 10-cockpit | off | 1056 | 4.37M |
| 11-beach-north (extra: outside the compact map's walls) | on | 641 | 3.70M |

The budgets (1400 draws, 4.0M triangles) hold for draws. Triangles go over in most city pictures on High; the platform is
the worst. On Medium only the platform was over (4.29M). `CLAUDE.md` gives 3.16M for it; camera, train and people differ,
so that is a reason to recount, not proof of a regression.

## For a decision first: every preset draws 3840 pixels wide

`src/core/renderer.js:72` (`renderScale`) returns `3840 / longest side` in a browser and never uses the preset's pixel budget.
`autoResolution` (line 185), the governor, is not called from anywhere in `src/`. So Low and Medium draw as many pixels
as High: 8.3 million in a 16:9 window. `CLAUDE.md` measured 40.6 ms a frame at that size against 16.6 ms at 0.78 million, and its rule is
60 fps. This is read in the code, and the canvas was 3840x2160 in every shot. It may be on purpose; if not, it is
probably the biggest cost in the game on Arun's laptop.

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
13. **Cockpit: the Camaro's dials have no needles, the mirrors show nothing, the dash is nearly black and
    the wheel and dials have visible corners** (10).
    Where: `src/vehicle/cabin.js:226-231` makes needles for the cabins built in code; the Camaro shows its own interior.
14. **The exhaust is one white glowing puff on the right**, though the car has two pipes (01, 03). Cause:
    `src/main.js:3371-3380` (one side only) and `src/world/puffs.js` (additive, so smoke can only brighten).
15. **The place name on the north beach is HALSTEAD RACEWAY** (11). Where: `src/world/district.js:644`. Minor: you
    cannot walk there in the compact map.
16. **The sky has a fine dot grid**, clearest at dusk (07, 11). Measured: it repeats every 11 or so pixels at 3840 wide.
    It is not the film grain, whose noise does not repeat. Suspect: the browser's own dither in the canvas gradient of
    `src/world/textures.js:221-223`, enlarged by the dome.
17. **The police radio calls the blue Camaro "a black vehicle"** (seen in another take of 09). Where: `paintName`, `src/main.js:610`; suspect:
    it reads a material that is not the paint of a downloaded body.
18. **Soft white balls of light float in front of signs and shop fronts at night** (02). Where: `src/world/glare.js:77-80`, one glow
    in the middle of every sign as well as every lamp.
19. **With ambient occlusion on, smoke and light beams get dark boxes round them** (seen in 01, 03 and 09 before AO was
   turned off there; only with `?ao`, which is off by default). Suspect: transparent quads write into the normal picture that AO reads. `src/core/additive.js:10-28` has
   a guard for point sprites only, and `src/core/spriteCloud.js` now draws the smoke as quads.

Checked and not a bug: from the chase camera the Camaro seems to have no rear tyres (01, 03). A side view showed all
four wheels on the road; the bumper hides them from that height.

## What looks good

The platform and train (06), the garage (04), the people in the city (08), Regent Street's fronts (03) and the shop (05).

## Taking them again

    npm run build
    QUALITY=high SCALE=3 AO=1 node tools/shots.mjs     # these pictures; PNGs go to the folder it prints
    node tools/shots.mjs garage                        # one, Medium, 1280x720

About 2.5 minutes a shot on High. Two runs at once fill 15 GB of memory; three lose the graphics device.
The police and crowd shots depend on who turns up, so they differ from run to run.
