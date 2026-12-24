# 1-engine: how the game is held together

Code at a23e3a4 (what is live). All 54 files read whole. 23 findings: 1 P0, 9 P1, 13 P2; 13 proposals (1-22 and 1-23 were added after the T8 check).
Numbers here are `counted` unless they say otherwise; the headless runs used a `software renderer` and give no frame rates.
All 1,173 tests pass and the build succeeds. The built game was started three ways (normal, storage blocked, damaged saves) in headless Chromium with software drawing.

## How it works

`index.html` shows the loading card. `src/main.js` then builds everything in one long top-level script that waits for the
renderer, the car and the assets, and a second long callback (1710-2124) builds the city once the plan has loaded.
After that `frame()` calls `frameBody()` once per screen refresh. Every other part of the game depends on this slice.

- **Your car** steps at a fixed 1/120 s, 8 steps a frame at most, and is drawn between steps (`vehicle/interp.js`). Sound.
- **Everything else** (traffic, crowd, you on foot, helicopter, tank) steps by the frame's own time.
- **Slow motion, hit-stop and the wasted scene** scale that one `dt` in one place. Good.
- **Input** comes out of `input.read()` as one struct for keyboard, pad and thumb. Good, and the right place to record a replay.
- **Pictures**: WebGPU, or WebGL when there is none. WebGL has one shadow map near you; WebGPU has two or three cascades.
  A renderer that hangs for 15 s reloads once with `?webgl`.
- **Resolution** follows frame time in steps, desktop and phone each with their own copy.

## main.js, by line (4,310 lines, not 4,335)

| Lines | Job | Area in directive section 4 |
|---|---|---|
| 1-276 | imports, address flags, loading card | bootstrap |
| 277-423 | renderer, quality, scene, lights, sky, post stack | rendering |
| 428-600 | first materials, old grid, debug hooks, F9 benchmark | bootstrap, rendering |
| 601-640 | multiplayer room | gameplay events |
| 641-764 | damage, being hurt, road rage | gameplay events |
| 766-997 | races, respawn, death, arrest, shops | missions, gameplay events |
| 998-1352 | on foot, weapons, fists, firing | gameplay events |
| 1353-1429 | obstacles and walls for the solvers | physics |
| 1445-1707 | getting in and out, stealing cars (1445 `flightUpdate` has no caller) | gameplay events |
| 1710-2124 | the whole city, built in one callback | world streaming |
| 2126-2358 | car, traffic, camera, weather, clock, HUD, sound, radio, warp | all of them |
| 2364-2557 | chat commands, offline chip, quality line, start | input and UI |
| 2559-2693 | film and tour | bootstrap |
| 2695-3144 | actions, settings, look, touch, menu, listeners | input and UI |
| 3146-3241 | loop set-up, frame gate, error catch | scheduling |
| 3243-4275 | `frameBody`: one frame of everything | scheduling |
| 4276-4310 | first frame, window globals | bootstrap |

**Order of one frame:** benchmark and resolution; clamp and scale `dt`; input; garage and small effects; rail; the body you
control; fixed car steps; interpolation and car pose; police and traffic; missions and story; weapons; saves; crowd and
people; HUD extras; dome and camera; clock and light; shops; night values; weather; lamps; **city streaming; draw**; then
warm-up work, map route, HUD, sound, drowning, crash damage, death, FPS text. Crash damage and death come after the
picture, so they show one frame late.

**Shared mutable state:** 94 `let` lines at the top level. The ones many jobs write: `car`, `activeVehicle`, `health`,
`armour`, `dying`, `wastedAnim`, `held`, `aiming`, `ads`, `crouch`, `started`, `film`, `rail`, `world`, `districtRef`,
`worldTime`. Also 68 `window.*` names, many of them how the phone and HUD reach the game, and properties hung on the
`frame` function.

## Splitting it, in stages

Move code as it is; one stage per change; tests and a smoke boot after each. Stop at any stage and the game still works.

| Stage | Piece | Touches | Test that protects it |
|---|---|---|---|
| 1 | **Save store**: one guarded, versioned module (1-02, 1-05) | the 10 files that write, and those that read | new: old save in, same out; blocked storage boots |
| 2 | **Where the player is**: one answer per frame (1-03) | 3539-3565 and its users | new: walk 700 m, the city is there |
| 3 | **Clock and scheduler**: dt, scaling, fixed steps, game timers (1-13) | 3189-3330, the `setTimeout`s | `get_out_freeze`, `handling`; new: pause holds timers |
| 4 | **Firing** as a pure function (1-06, 1-20) | 1218-1352 | `controls`; new: who is hit, where the hole goes |
| 5 | **Crash, death, arrest** | 641-764, 881-997, 4170-4260 | `contact`; new: one contact, one charge (1-07) |
| 6 | **Vehicles in and out** | 1481-1707 | `streetCars`, `get_out_freeze` |
| 7 | **City loader** in named steps that report failure | 1710-2124 | the smoke boot |
| 8 | **Actions, commands, menu** | 2364-2557, 2695-3144 | `actions`, `controls`, `menu` |
| 9 | **frameBody as a list of systems**, same order | 3243-4275 | replay of a recorded drive |

Some tests read `main.js` as text. They will fail when lines move and must be pointed at the new file, not weakened.

## What is saved, and where

All in `localStorage`, no versions: story (`hb.story`, `hb.first`), money and jobs (`hb.cash`, `hb.jobs`), cars (`hb.garage`,
`hb.body`, `hb.look`, `hb.tune_stage`, `hb.has_nos`), weapons (`hb.arsenal`), records (`hb.best*`, `hb.track_best_lap`),
hour (`hb.clock`), settings and quality (`hb.settings`, `hb.muted`, `hb.quality`, `hb.map`, `hb.px*`, `hb.buzz`), small memory
(`hb.coach`, `hb.memo`), clothes, reputation and safehouses. Ammunition and hour are written every 5 s; the rest on change.
Damaged values do not stop the game (tried with 16 keys at once); they quietly fall back. Position and a running job are not saved.

## Listeners and graphics memory

71 listeners are added in this and the neighbouring folders and none is removed. Nearly all are on the page and live as long
as it does, so that is not a leak. The held gun is swapped without disposing it, but its geometry and material are shared, so that
is right too.

**City chunks leak (1-21, measured after the first hand-in).** Three places visited in turn on WebGL at Low, 72 chunks built, 9 loaded at any time.
The same place on the first and the third visit:

| | visit 1 | visit 3 | visit 3, test frees the render objects |
|---|---|---|---|
| shader programs | 411 | 1,127 | 303 |
| uniform buffers | 1,595 | 4,860 | 1,243 |
| page memory | 451 MB | 706 MB | 536 MB |
| geometries / textures | 367 / 248 | 405 / 248 | 410 / 250 |

Geometry and textures are let go properly. What stays is three's own state per mesh, held by the shared materials.

## Against the directive

| Asked for | State |
|---|---|
| Module boundaries (4) | missing in `main.js`; good in the small files round it |
| Deterministic replay (4) | missing (1-08) |
| Performance scenarios (4, 10) | partial: F9 exists but does not repeat (1-15) |
| Visual regression (4) | missing: nothing in the build compares pictures |
| Memory and subsystem profiling (4) | partial: F3 has timings, memory is guessed, the compile counter is broken (1-11) |
| Save management (4) | works, unversioned (1-05) |
| Full keyboard and pad play | good; pad aim help broken (1-06) |
| WebGL fallback (3) | works, with simpler shadows |
| Anti-aliasing over time, reflections, fog (5) | edge smoothing is SMAA only; reflections and haze exist behind address flags, off by default |

## The five that matter most

1. **1-01** Returning players keep the old city and models after every deploy. Proven. Small fix.
2. **1-03** On foot the city stays round your parked car. Proven. Small fix.
3. **1-02** With site storage blocked the game never starts. Proven. Small fix.
4. **1-21** Every chunk you leave keeps about 4.7 MB. Measured. Blocks the memory release gate.
5. **1-05** Saves have no version. Fix before any save format changes.

Then **1-04** `main.js`: stages 1 and 2 above fix 1-02, 1-03 and 1-05 on the way.

## Where the notes are wrong

- `public/sw.js` says a deploy "never leaves stale models behind". It does (1-01).
- CLAUDE.md calls `main.js` "wiring + frame loop". It holds firing, theft, death, arrest and shop rules too.
- CLAUDE.md says the time of day persists. Mostly not (1-12).
- Comments in `quality.js` describe levers that nothing calls (1-16).

## Not checked, and why

- **Frame rate and anything WebGPU**: this machine has no graphics card. WebGPU paths were read only.
- **Sound**: nobody listened. The hidden-tab finding (1-19) is a suspicion.
- **A lost graphics device** (1-09): forced on WebGL only; WebGPU was read.
- **The chunk leak on WebGPU** (1-21): the software adapter died before the first move. The code that holds on is shared by both, the numbers may differ.
- **A real pad, phone or Safari**, multiplayer with two people, and an hour-long session for memory.
- **1-06 and 1-07** were run in node by slice 3, not played.
