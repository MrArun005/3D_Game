# Audit 10: visual evidence

Taken on 2026-12-23 and 24 (IST) from the public build of a23e3a4.

## What there is
- `index.html`: 72 stills and 25 films with captions, marks and findings. Open it from disk.
- Stills are 1920x1080. Films play at 30 frames a second at normal speed, every frame drawn.
- `shots.json` holds places, hours and cameras; `remake.mjs` makes them again; `compare.mjs` compares two sets. They are the "before" pictures for repairs.
- 23 findings, 7 proposals. `PLAN.md`: 24 tasks with numbers, visual and play criteria. `GALLERY.md`: all pictures, readable on GitHub.
- `measure-bonnet.mjs`, `measure-crossing.mjs`, `measure-city.mjs`: the starting numbers, counted.

## How it was made
The three model folders the Pages workflow removes were removed too. Headless Chromium, software renderer, WebGL, balanced preset. The game clock moves 1/30 s a frame, however long a frame takes to draw. **Nothing here says anything about speed.**

Draws and triangles are counted on the graphics API, not taken from the game: its own figure counts streets twice on WebGL (13-06). All 72 stills are under 4.0 million triangles and 1,400 draws; the highest triangle count is wall-ashmoor.jpg, 3.55 million (counted, balanced, WebGL).

## Most important
1. The public site has no landmarks: `src/main.js:1835` turns them off, the lift bridge with them (10-01, the same as 3-01).
2. The harbour is written but never built: nothing calls `src/world/port.js` (10-02).
3. The city outside the centre is empty and its roads are far too wide (10-03, 10-04).
4. The busiest crossing has almost nobody on it (10-05).
5. A car you take turns into a different one in front of you (10-19).
6. Crash damage tears the bonnet into loose triangles (10-20).

## Against the directive
- Good: Tokyo signs and shopfronts, shop interiors, the platform, walking and running, getting in and out of cars, fighting, the pass road.
- Partial: night, sunset, faces (hair), driving, bicycle, swimming.
- Weak: crash damage, smoke and flashes, drivers, crowds, outer districts, sea, clouds.
- Missing: harbour, lift bridge.

## Where the notes mislead
- CLAUDE.md describes the container port and the lift bridge as built. On the public site neither appears.
- CLAUDE.md describes scramble crossings with stripes; none is painted at the crossing photographed.
- CLAUDE.md says the car you take is the car that stood there. Colour, plate and place are; wheels, face and height are not.

## Withdrawn
- 10-07 (no rain on the public site): it is off on the owner's instruction, so no fault.
- 10-14 (views over the triangle ceiling): it rested on the game's own figure, which counts twice. Counted properly, none is over.

## Do the pictures repeat?
Six stills were made again in a fresh browser and compared with `compare.mjs` (share of the picture that changed, software renderer): beach 0.1%, street by day 0.3%, Regent wall 0.5%, shop 2.0%, street at night 6.9%, row of people 8.4%. Compare walls and streets by number, people and neon by eye. Films were not compared.

## Not done
- Every planned shot was made.
- WebGPU was not tried, and no player's hardware was used.
- Sound is not recorded.
- `docs/audit/check.mjs` needs a file list this slice does not have; the same rules on fields and line numbers were checked by a small script instead.
