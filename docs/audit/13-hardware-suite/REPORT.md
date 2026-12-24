# 13: a benchmark for real machines

The project has never had a measured number from a real graphics chip. This branch holds the tool that gets one: a page
with one button, which the owner opens on the MacBook Air M2 and the iPhone 15. **No such number exists yet**: this container has
no graphics chip, and every run made here is marked "software renderer" by the page itself and refused by the compare script.

- How to use it, in plain steps: `HOW-TO.md`: one line to paste in Terminal. It needs no git, no account and no public address.
- The game is untouched: `tools/build.mjs` builds the public edition and checks file by file that it is the game of a23e3a4 (`tools/same-game.mjs`); only the guard against public previews in `vite.config.js` may differ.

## How it works
The page loads the built game in a frame of its own address and drives it through what the game already puts on `window`
(`?debug`, `photo`, `__warp`, `__time`, `__rain`, `stats`). `suite/probe.js` hangs on to the game's last call of a frame,
`grade.render(renderer, now)`, so each frame time is start to start on the same clock the game's own F9 uses. Chip time is asked for in a
short window of its own afterwards, so that asking does not disturb the frame times.

| Part | What it does |
|---|---|
| Scenes | `tokyo-day`, `tokyo-sunset`, `tokyo-night`, `tokyo-rain`, `crossing-crowd`, `interior-shop`: names, hours and places of audit/9-runtime. Also `heaviest-view` (found by counting: 3.17 M triangles) and `drive-chunks` (a rail along the game's own cinema route, 119 km/h, slower round corners) |
| Quick | about 4 minutes: 8 scenes, 6 s each (the drive 12 s), twice, second time backwards |
| Full | about 30: 8 scenes x 20 s from three fresh starts, one pass as a player has it (the game may shrink the picture), four drawn sizes, ten minutes of the same minute |
| One hour | the same minute 60 times |
| A/B | any two sets of address flags on 4 scenes, in the order A, B, B, A |
| Haze options | only in the test build of `start.command haze` (audit 12's prototype on the game of a23e3a4, in its own folder): every line of its `options.json`, or a short list of 5, in 7 scenes, two of them far views (`harbour`, `mountain`) |
| Per scene | average, 1% low, p95, p99, worst, frames over 16.7 and 33.4 ms, missed refreshes, script time, chip time, queue time, long tasks, draws, triangles, textures, memory, every frame time |
| Per run | load time and bytes, backend, chip, browser, refresh rate before and after, pixel ratio, drawn size, clock steps, charger, build |
| Warm-up | thrown away: until the streets are built and two half seconds agree within 10%, 12 s at most; a scene that never settled is marked |
| Heat | last pass against first, minute by minute in the soak, and a fixed sum that shows whether the processor itself slowed down |
| Low Power Mode | not told by any browser; a screen at 30 refreshes a second gives it away, and the page asks to switch it off |
| A crash | each scene is stored as it ends. After a crash or reload the page goes on by itself; a scene that kills it twice is skipped and named |
| Result | a readable page; copy, save, send; and saved on the Mac by itself |
| `tools/compare.mjs` | exit 0 fine, 1 slower than the noise allows (or a scene that no longer runs), 2 not comparable (other machine, browser, backend, size, preset, or software) |

**The haze run.** Each option is a fresh start: all of them forwards, then backwards, and "as it is today" again at both ends, in the
middle and after every seventh. An option is held against a straight line between the starts of today's setting before and after it, so
slow warming is not blamed on an option; how far today's setting strayed from its own line widens the margin. Chip time adds the compute passes of the same
frame (the light volume works there) and shows them apart. The game is asked which option is on (`__airNow`, and the material fog
node for `haze` and the in-material kind): if it is not the one asked for, or the picture has another size, preset or backend, that
start gets no numbers, the reason is printed, and the run goes on.

Two choices a reader should know. The picture is **held at the size the game starts with**, or a slower build would hide behind fewer
pixels; Full has one pass with the ladder free. And for `crossing-crowd` the page puts the game's own pedestrians
on fixed spots before the lens: left alone, 80 people over 150 m left the crossing nearly empty.

## What was run here, and what it proves
All in this container, on software rendering. It proves that the page runs and collects, nothing about speed.
Test windows of 1 to 3 seconds unless noted, 320 x 180 window, preset Low.

| Run | Outcome |
|---|---|
| Chromium, WebGL: Quick with 2 scenes | complete, report, saved by the server |
| Chromium, WebGL: page killed in scene 2 (`chrome://crash`) | went on at scene 2, finished 3 of 3, the crash is in the report |
| Chromium, WebGPU (headless has no screen for it, so the test hands the game an ordinary texture): 3 scenes; one with a reload in the middle | complete; chip time by timestamps and queue time collected |
| Chromium, WebGL: A/B, one A and one B | complete, differences listed |
| Chromium, WebGPU: Full, shortened (2 scenes, 2 drawn sizes, 2 minutes of heat) | 10 of 10 steps from four fresh starts. It showed that the heat verdict judged two noisy minutes; it now needs five |
| Chromium, WebGPU: Quick at its real length, all 8 scenes twice | 16 of 16, no trouble, 6.7 minutes. No scene settled within 12 s at 1 picture a second, and the report marks all 16 as unsettled, as it should |
| WebKit 26.6 for Linux, WebGL (this build has no WebGPU): 2 scenes | complete; no long tasks, no heap, no battery, as the page says |
| WebKit as iPhone 15 | page, upright warning, turning and window size checked; not a whole run |
| Haze run, Chromium, WebGPU: today, light volume and an option that does not exist, 2 scenes | ran to the end. The false option was refused both times. The light volume's compute passes are in the chip time (403 of 1,067 ms in the harbour, software renderer). One good start was refused too, because the page waited in seconds for something that comes with the 8th picture; it now counts pictures and tries a refused start once more |
| Haze run, Chromium, WebGL: today, `?haze`, height fog in the materials, 2 scenes | 14 of 14, each option confirmed on by the game |
| Haze run again after that repair, WebGPU: today, light volume, recommended mix, harbour | 7 of 7, nothing refused; the light volume's two visits agree within 5% |
| The suite with its own counts, two scenes, Medium, on the game of the audit and on review/00-counters (7c30579), WebGPU; WebGL on the first | complete, no errors. In the heaviest view both games give the same: 805 draws, 3,147,242 triangles, 615 MB of textures, 14 MB for smooth edges |
| `start.command haze` in a clean copy without git (Linux) | installs, builds, serves; the page offers 5 options (about 20 minutes) and all 14 (about 57) |
| `tools/suite.test.mjs` | 19 of 19: arithmetic, order and warming in the haze run, refusals, compute time, the patch, same game, counting, plan, rail, flags, compare and its exit codes, the server's folder guard |

`pictures/scenes.jpg`: six of the scenes as the probe frames them (software renderer, Low).

## What Safari does not give
Long tasks, script memory and battery. A clock in whole milliseconds, by what is known of it: the page measures the step and says so.
Chip time only if its WebGPU offers timestamps, which the report states; if not, "queue" (hand-over until done) is an upper limit, and with WebGL not even that.
Temperature: no browser. What memory the graphics chip really holds: no browser; the figures are three.js's own sums.

## The things that matter most
1. **Run it.** Mac Chrome, Mac Safari, iPhone, Quick each: about a quarter of an hour. Then Full once on the Mac.
2. **Do not use docs/FPS-MATRIX.md.** Its flags draw 3,840 pixels across whatever the screen, and `res=0.5` changes nothing (13-01, ran).
3. **On WebGL the game counts its city twice** (13-06): F3 says 4.28 M triangles where 3.17 M are drawn. Counted once, none of 208 views at Medium is over the 4.0 M budget. **Correction:** this report first said one corner was over (13-03, withdrawn); the suite had the same fault, now fixed. Frame times never depended on it.
4. **Texture memory is far above what F3 shows:** 558 MB by three.js's sum where the overlay's guess gives 112 MB (13-04). A suspect if the iPhone closes the page.
5. **Keep the first results as the baseline** (13-P06), so that later work is judged against numbers.

## How much memory the picture itself takes (13-07)
Asked for by buffers as large as the picture, WebGPU, in MB of 1,048,576 bytes. "Copies" are the 4-sample ones that no figure of the game showed before `review/00-counters`.

| Preset | 0.23 million pixels (640x360) | 2.6 million (2160x1200) | 4K (Medium: 3840x2133, others 3840x2160) |
|---|---|---|---|
| Low | 3, no copies (counted) | 30 (estimate) | 95 (estimate) |
| Mobile, Balanced | 4 (estimate) | 40 (estimate) | **127, no copies** (counted) |
| Medium | 17, of which 13 copies (counted) | **188, of which 148** (counted) | **594, of which 469** (counted) |
| High | 27, of which 13 (counted) | 306, of which 148 (estimate) | **981, of which 475** (counted) |
| Ultra | always draws 4K | always draws 4K | copies 475 (counted), the rest as High (estimate) |

- WebGL asks for more: copies 18, 198, 625 (Medium) and 633 MB (High and Ultra, 4K), all counted.
- ULTRA at 4K asks for about 2.2 GB in all: 1,669 MB of textures, picture targets included, and 475 MB of copies (WebGPU, counted).
- A phone on Mobile at 1.8 million pixels: about 27 MB (estimate), so this is a matter for big screens, not for the iPhone.
- **Not knowable from a page:** what a tile-based chip (Apple's) really keeps. It may hold the samples in tile memory and never write them out. Also not in it: the canvas's own pictures, which the browser makes.
- Smaller buffers of the bloom chain and shadow maps are not in this table; they are in the texture figure.
- **Correction:** I had written of three smoothed colour copies. It is two colour copies and the depth.

## Where the notes are wrong
`docs/BUDGETS.md`, column "Current" (13-05); `docs/FPS-MATRIX.md` (13-01); triangle and draw figures counted on WebGL with the game's own sum are probably too high (13-06).

## What could not be checked, and why
- Any real speed, heat, Low Power Mode, the look on a phone: no graphics chip, no device.
- A whole run in real Safari or on an iPhone, and Safari's WebGPU: only WebKit for Linux was available.
- `start.command` on a Mac: its syntax was checked, it was not double-clicked. The certificate warning on iOS is described from knowledge, not seen.
- The minutes given are the sum of the windows plus an allowance for loading; the first run will tell.
- Traffic is not the same from visit to visit: it has a fixed seed, but its course depends on the pace of the frames (13-P02). The report shows how far apart two visits lay.
- While blocks load, the game draws the shadow map between frames too; no counter of draws or triangles shows that work (audit 14).
- Results of older versions of the suite: README.md says which columns are wrong. Their times are good.
- `docs/audit/check.mjs` needs a file slice; this task has none, so there is no files.csv. findings.json was checked for the same rules separately.
