# Senses: playing the game as numbers

For a developer (human or not) who cannot see the screen. `tools/sense/play.mjs`
runs a scene with the real game code under node and prints what a player would
feel and see.

    node tools/sense/play.mjs drive | drift | chase | walk | all  [--tell]
    node tools/sense/play.mjs --pose=x,y,z,aimx,aimy,aimz,fov     one picture from anywhere

A scene takes about ten seconds and is the same every time for a `--seed`.
All options are in the file's header.

## How to read a run

1. `--tell` first: what happened, in a paragraph.
2. The card: rows marked ` OUT `. Look at where the band comes from before believing it.
3. EVENTS for when and where, then the timeline round that second.
4. The VIEW at that second. Any other moment: `--look=12.5,30`.

## The timeline (one line per half second)

| Column | Unit | Reading |
| --- | --- | --- |
| `km/h` | km/h | speed over the ground |
| `acc g` | g | + speeding up, - braking. 0.6 is a hard launch, -1.1 full brakes |
| `lat g` | g | + to the left. 0.3 is a normal corner, 1.1 is the tyres' limit |
| `slip°` | degrees | between where the car points and where it goes, + = sliding to the right. Over 16 is a drift, over 100 a spin. Under 20 km/h it means nothing |
| `yaw°/s` | degrees/s | how fast it turns, + left |
| `keys` | W S A D _ | what is held; `_` is the handbrake (on foot, jump) |
| `kerb` | m | to the edge of the tarmac; negative is off the road |
| `wall`, `car` | m | from the bodywork to the nearest solid (30 m at most) and the nearest moving car (60 m) |
| `cam m`, `swing°` | m, degrees | camera to car; how far it is from straight behind |
| `view°/s` | degrees/s | how fast the picture turns. A jump here is a jolt on screen |
| `you%`, `hid%` | % | your share of the frame's width; how much of you a building covers |
| `stars`, `cop m`, `out` | | wanted level, nearest officer or police car, officers on foot |

## Events (`tools/sense/events.mjs`, limits in `LIMITS`)

launch, hard brake, corner, drift start / end, near miss, crash, airborne or jump,
stuck, wanted, arrested, lost police, lens in wall, wall cut open (the 0.5 m near
plane reaches through a wall), hidden, goes in / comes out, in the water.
Crash severity is metres per second INTO the thing: touch 1.2, bump 2.4 (damage
starts), hard 8 (the game's hit-stop), heavy 15.

## The card (`tools/sense/feel.mjs`)

Each band says where it comes from: `doc` is written down in this repo, `now` is
what the game measured on 2026-12-22 with some room, `judged` is an opinion.
OUT on a `now` row means "this changed", not "this is bad".

## The picture (`tools/sense/view.mjs`)

48 x 27 rays from the camera, two letters each so the shape is right. Denser
ink is nearer. It sees SOLIDS: a building is its collision box, a tree its
trunk, a lamp a 6 m post. Not there: tree crowns, signs, awnings, roofs, bridge
decks overhead, people, far skyline, weather.

Checked once against one real frame (2026-12-22; the spawn, noon, Low, WebGL,
no crowd; the real shares were read off the PNG by hand on the same grid):

| Share of the frame | Rays | Real picture |
| --- | --- | --- |
| sky | 2.5% | 1.1% |
| building | 36.7% | 39.3% |
| road | 48.8% | 51.2% |
| your car | 10.6% | 7.6% |

The car was one brick at first and came out at 13.9%; it was given a cabin
after that comparison, so its row is a fit, not a test. What the rays missed: the
green railway bridge across the top of the street, a tree in blossom, every sign.
`you%` is still the full 4.6 x 1.86 m box: 32% parked, where the picture shows 27%.

## What numbers can NOT tell you

- Whether it looks good: texture, colour, light, a face, a wrong shadow.
- Whether it is fun. A quiet stretch may be dull or may be a rest.
- Whether a sound fits. `audio-audit` finds clicks and levels, not taste.
- How a person plays. The driver here is a program that presses keys; its
  crashes are partly its own. Two seeds agreeing is evidence; one is not.
- Frame rate. Everything here runs at an even 60 frames a second.

Say "the numbers are inside their bands", never "it looks right".

## The other senses

| Tool | Tells you |
| --- | --- |
| `tools/robot.mjs` | where a player gets stuck, falls through or ends up in a wall, over the whole map |
| `tools/inspect.mjs` | every placement against the plan: things in roads, floating, overlapping |
| `tools/sim/handling.mjs` | the car alone: grip, brakes, slides |
| `tools/sim/police.mjs` | the police round a scripted player |
| `tools/audio-audit.mjs` | every sound's level, tail and clicks (needs Chromium) |
| `tools/sense/motion.mjs`, `body.mjs` | how bodies move (their own notes) |
| `npm run smoke` | whether the built game boots |
