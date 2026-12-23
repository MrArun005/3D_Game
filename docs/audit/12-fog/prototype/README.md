# The fog prototype

Nothing here is in the game. `game.patch` adds the switch to `src/core/grade.js` and `src/main.js` of commit a23e3a4;
`air/` holds the options. A build is made in a separate folder:

    docs/audit/12-fog/prototype/setup.sh ~/fog-test
    cd ~/fog-test/game && npx vite preview --port 4174 --host

The local build is yours alone: do not put it on a public address.

## Flags

| Address | What you get |
|---|---|
| `?air=none` | 0 the game as it is |
| `?haze` | what the game already has (its own flag, without `air`; not part of `?airbench`, load the page twice) |
| `?air=fog` | 1 plain distance fog (the amounts the game had until 2026-09-13) |
| `?air=height` | 2 height fog, colour of the sky in that direction |
| `?air=scatter` | 3 analytic scattering |
| `?air=tables` | 4 scattering tables under the painted sky |
| `?air=tablesky` | 4b the same, with the tables' own sky by day |
| `?air=froxel` | 5 light volume (compute on WebGPU, drawn strips on WebGL; `&airraster` forces the strips) |
| `?air=cones`, `cards`, `shafts`, `march` | 6a to 6d, the stand-ins |
| `?air=mix` | 2 + 6a + 6c together |
| `&airstage=material` | `fog`, `height`, `scatter` inside every material instead of after the picture |

While running, in the console: `__air('height')` changes the option, `__airNow()` tells which one is on.
All amounts are in one place: `updateEnv()` in `air/env.js`.

## Timing on the MacBook Air and the iPhone

**The first choice is the page of audit 13** (branch `audit/13-hardware-suite`, its HOW-TO.md): real frames, fixed scenes, https for the phone.
`setup.sh` makes the build in the form it wants, and from a checkout of that branch it is served with
`node docs/audit/13-hardware-suite/tools/serve.mjs --phone --game ~/fog-test/dist`. "Compare two settings" then takes any two lines of
`options.json`, e.g. A `air=none`, B `air=mix` or `haze`. `options.json` lists them all for a run through every option (asked of audit 13).
Its chip time leaves out compute passes at the time of writing, so for `froxel` read the frame and queue times.

**The built-in one**, a still picture and every option in turn without a reload:

`http://<address>:4174/?airbench&nofirst&quality=balanced`, then press a key or tap so that the game starts, stand where
you like and leave it alone. After 600 frames the world stands still and every option is timed three times over, in turn (forwards, then
backwards, so that a machine getting warm hurts all alike). The result is a page of text to copy: median and 95 % of a
whole frame in ms, `over` = more than `none`. By hand: `__airBench({ names: ['none', 'height', 'mix'], frames: 60 })`.
- Do not add `nodrs` or `res`: they draw 3840 px wide, which is not what anybody plays. The result names the pixels it drew.
- `quality=mobile&px=1.8` on the iPhone (the size it starts at); it reaches the Mac at `http://<the Mac's IP address>:4174` in the same Wi-Fi (vite refuses the .local name). **WebGPU needs https or
  localhost**, so over plain http the phone runs WebGL2: say which `backend` the result names.
- The time is from submitting the frame until the GPU says it has finished (WebGPU) or one pixel has been read back (WebGL).
- Do it at noon and at 22 h (`&time=22`): shafts, cones and march do nothing for half of the day.
- With `&airstage=material` start twice, with and without; the materials cannot change while running.

## The pictures

`server.mjs` keeps one browser open on the built game, `shots.mjs` places the camera and draws every option:

    export PLAYWRIGHT=<path of playwright/index.mjs>
    G='http://localhost:4174/?debug&webgl&nodrs&res=1&quality=medium&nofirst&nowarm&airblind'
    node server.mjs "$G" 4300 &                 # Little Tokyo
    node server.mjs "$G&pass&fullmap" 4301 llvmpipe &      # harbour and mountain road
    node shots.mjs 4300 out noon,sunset,night,rain;  node shots.mjs 4301 out harbour,mountain

`&airblind` draws nothing until the city stands (without a GPU one picture takes 5 to 40 s). `lab.html` is a small street with
no city, quick to load, for trying both backends: `npx vite` in the game folder, `/lab.html?webgl&hour=22&air=froxel`.
