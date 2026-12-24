# Check of review/batch-1 (the parts together), by session 14

**UNFINISHED: no PASS and no FAIL.** Stopped on 24 December at about 15:00 IST, at the owner's wish for fewer sessions. **Nothing found so far fails.** Three things are open, below.

New = 570c9d9, old = a23e3a4. Both built as the public edition, whole bay. All figures: software renderer, counted, 1440x860. In these runs draws were counted and then mostly dropped, so no picture was looked at. No figure here is a frame rate.

## Before and after

| | Old | New |
|---|---|---|
| Walk 1 km away from the car | the ground's block missing in 3,260 of about 5,130 steps (WebGPU High: 695) | **never missing** |
| Shift+T with two stars | the race started | **refused, and says why** |
| 15 s after the finish | race still "finished" | **race over, free again** |
| Page memory, one 13.4 km drive, WebGL Balanced | 570 -> 1,593 MB | **572 -> 727 MB** |
| The same, WebGPU High | 652 -> 3,303 MB | **653 -> 843 MB** |
| Shader programs after that drive, WebGL | 4,601 | **726** |
| Textures after that drive, Balanced WebGL / High WebGPU | 586 / 783 MiB | 586 / 783 MiB |
| Download until 20 s after the start, Balanced | 48.8 to 49.0 MB | 48.8 MB |
| Time to playable on this machine, 6 starts each, Balanced WebGL | 18 to 28 s | 18 to 28 s |
| On the lift bridge, Balanced WebGL | 439 draws, 0.84 M triangles | 454 draws, 0.86 M |
| On the lift bridge, High WebGPU | 1,029 draws, 1.81 M | 1,086 draws, 1.92 M |

The seconds say only that the two builds start alike here; they are not a player's.

## Is a preset over budget now that was not before? No, at the places counted
Eleven places by day and six by night, every preset, both backends. Budget: 1,400 draws, 4.0 M triangles. The highest single reading:

| Preset | WebGL draws | WebGL triangles | WebGPU draws | WebGPU triangles |
|---|---|---|---|---|
| Mobile | 583 -> 577 | 2.51 -> 2.49 M | 892 -> 892 | 2.96 -> 2.96 M |
| Low | 517 -> 477 | 1.98 -> 1.93 M | 758 -> 691 | 2.49 -> 2.29 M |
| Balanced | 574 -> 583 | 3.06 -> 2.90 M | 771 -> 810 | 3.02 -> 3.02 M |
| Medium | 645 -> 648 | 2.95 -> 3.12 M | 1,142 -> 1,139 | 3.93 -> 3.92 M |
| High | 1,043 -> 992 | **4.11 -> 4.09 M** | **1,810 -> 1,689** | **5.86 -> 5.77 M** |
| Ultra | 944 -> 935 | **4.23 -> 4.22 M** | **1,811 -> 1,794** | **5.84 -> 5.85 M** |

- Bold is over budget, in both builds, and at one of the 17 places only: the Old Quarter by day. High on WebGPU was also over at the end of the drive by keys, near Regent Street: 4.15 M old, 4.29 M new.
- **Already over before, and unchanged:** the download (budget 25 MB); textures with picture buffers (budget 512 MB; Ultra 1.5 GB) on Balanced, Medium, High and Ultra. In this count, Balanced's highest is 528 -> 532 MiB on WebGL.
- The middle change over the 17 places is between -0.5% and +3.5% on every preset. Single places on some presets rose by 27 to 50% in triangles, all well under budget: the raceway, the lift bridge, North Bay. The same places did not rise on every preset; the cause was not looked for.

## Played on the new build

| Step | WebGL Balanced | WebGPU High |
|---|---|---|
| Start, drive 880 m by the keys, walk 1 km | done | done |
| Take another car (it stays the same car, in its place) | done | done |
| Lift bridge there and back, never under the deck | done | done |
| Race refused while wanted; police lost; whole race of 3 laps; $2,000 paid once | done | done |
| Film mode, in the car and on foot | done | done |
| Save and reload: car, cars owned, cash, story, best lap, hour, weapons | done, in the run after the long drive | done, also after a race |
| Long drive | 4 laps, 53.6 km | 2 laps, 26.8 km |

No page error and no missing file in any run that this machine did not cut short.

## Open
1. **Page memory still creeps up.** WebGL Balanced after laps 1 to 4: 727, 773, 813, 863 MB. WebGPU High after laps 1 and 2: 843, 961 MB. That is 0.2 to 0.3 MB a block; `docs/review/09-leak.md` found 0.03 on Low, with people, bicycles and railway off. It is far smaller than the old leak, and textures and programs stay level. Whether it comes from the game or from my own counting is **not known**. The next step is `LEAK=1`, below.
2. **Nothing was seen.** The pass with the pictures really drawn was stopped during the walk on WebGL (no error up to there) and never begun on WebGPU. So WebGPU's own checks at the moment of drawing are not covered for the sum of the parts.
3. **Not checked at all:** a real graphics card, Safari, a phone, sound, frame rate.

## Runs that were cut short
This machine has 16 GB. Two or three browsers together used it up, and the kernel's log shows it killed browsers during the failed runs, the old build's included. Those runs are in `raw/batch-1/cut-short/` and prove nothing against either build; steps they had finished before are used above. One further run there, `new-gpu-long.log`, is void: my script did not step the game (repaired since). The runs to trust are in `raw/batch-1/runs/`, two early trials in `raw/batch-1/trials/`.

## To take it up again
One at a time, from `scripts/`, with both commits built with `VITE_HOSTED=1`:
- `LEAK=1 LAPS=2 node batch-play.mjs play <new dist> leak.json webgl balanced long` writes which code holds the last lap's memory.
- `DRAW=1 SHOTS=<folder> node batch-play.mjs play <new dist> drawn.json webgpu balanced drive,walk,car,bridge,race,film,save`, and the same with `webgl`.
