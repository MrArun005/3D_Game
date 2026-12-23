# Audit 10: visual evidence

Stopped early at the owner's wish. This is what was finished, on 2026-12-23.

## What there is
- `index.html`: 64 stills and 13 films with captions, marks and findings. Open it from disk.
- 59 stills are final, 1920x1080. Five (base-hangar, metro-hall, el-platform, train-inside, sands-station) are 640x360 drafts.
- **All films are drafts**: 480x270, one frame in ten drawn. They prove that an action happens, not that it is smooth. No final film exists.
- `shots.json` holds places, times and cameras; `remake.mjs` remakes them; `compare.mjs` compares two sets.
- 17 findings, 6 proposals.

## How it was made
The public build of a23e3a4, with the three model folders the Pages workflow removes also removed. Headless Chromium, software renderer, WebGL, balanced preset, a clock moved by hand. Nothing here says anything about speed. Triangles and draws are counted by the game.

## Five most important things
1. The public site has no landmarks: `src/main.js:1835` turns them off, the signature lift bridge with them (10-01).
2. The harbour is written but never built: nothing calls `src/world/port.js` (10-02).
3. The city outside the centre is empty and its roads are far too wide (10-03, 10-04).
4. The busiest crossing has almost nobody on it (10-05).
5. Rain cannot be met on the public site, and looks wrong when forced (10-07, 10-08).

## Against the directive
- Good: Tokyo signs and shopfronts, shop interiors, stations and train, faces apart from hair, the player's car as a shape, the pass road.
- Partial: night, sunset, people in motion, close-up walls.
- Weak: rain, crowds, outer districts, sea, clouds.
- Missing: harbour, lift bridge.

## Where the notes mislead
- CLAUDE.md describes the container port and the lift bridge as built. On the public site neither appears.
- CLAUDE.md describes scramble crossings with stripes; none is painted at the crossing photographed.

## Not done, and why (stopped early)
- Never made or not usable: crowd-walk, police-close, carjack, drive-day, drive-night-rain, corner-side, damage, base-gate, base-yard, bicycle-ramp, rain, traffic, sea, street-act, driver-rage, talk-mika, wall-oldquarter-close, wall-ashmoor-close, wall-vellery-close, liftbridge-deck. For police-close, carjack, driver-rage, street-act, bicycle-ramp and talk-mika the set-up missed the action; the shot list was corrected afterwards but not rerun successfully.
- Damage on a car, a carjack, driving and a police officer close up are therefore not shown.
- Old Quarter, Vellery Row and Ashmoor were not seen close up, so nothing is claimed about their walls.
- The `shooting` draft shows aiming and bullet marks on a wall, no officers: no shoot-out was recorded.
- WebGPU was not tried. Repeatability was not tested: `compare.mjs` has not been run on two sets.
- Foot sliding cannot be judged from the drafts.
- `docs/audit/check.mjs` needs a file list this slice does not have; the same rules on fields and line numbers were checked by a small script instead.
