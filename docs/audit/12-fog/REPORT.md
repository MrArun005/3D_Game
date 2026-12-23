# 12 Fog, air and depth: a comparison

Code: a23e3a4. Nothing in the game has changed; the prototype is in `prototype/` and has to be built separately (`prototype/README.md`).
Every number says what it is. **This machine has no GPU: there is no measured frame time in here.** Pictures come from a software
renderer through WebGL; on WebGPU the options were only tried in a small test street. The owner decides.

## In short

1. **What is missing is distance, not mist.** Today the hills behind the city are darker and stronger in colour than the city in front.
   At sunset the end of the Little Tokyo street is a black hole.
2. **Recommended: height fog in the colour of the sky (option 2), with light cones under the lamps and shafts at a low sun (`?air=mix`).** It
   puts the range where it belongs, leaves the street and the neon alone, and is among the cheapest.
3. **The light volume (5) looks best at sunset and at night in the rain**, but as set here it takes 14 % of the neon's colour at night and 28 % in
   rain, and nobody knows its cost on the MacBook. Time it first.
4. **The half-size ray march (6d) is no cheap stand-in**: at 2.6 MP it does 8 times the lamp arithmetic of the light volume (counted).
5. **No fog here saves anything worth having** by letting far things go earlier, unless it rains hard.

## Why there is no fog

- 2026-08-31 to 09-13 the game had three's plain fog. On 13 September the owner had it taken out everywhere (d7837c3: "just remove the
  fog everywhere"). That commit already notes the price: the mountain ring stands at full strength with a hard edge.
- **One flat colour that did not match the sky.** It was written in linear numbers and taken for screen colours, so by day it showed as
  about #dbe6f0 behind a darker sky (corrected in 22c1c0c), at golden hour as mauve #b0a1a8.
- **Too much of it.** At golden hour mountains 3.4 km off had exactly the fog's colour: "flat pink paper wall" (cc45f17). Rain multiplied it by 1.9.
- **Neon washed out was mostly bloom, not fog.** 58c02ce showed it with `?nobloom` and halved the bloom. Fog got part of the blame.
- 2026-09-28 a finished haze came back behind `?haze` (1b1949f), off by default. It is **what we have** (`pictures/what-we-have.jpg`, next table).

## The options, by eye

Start with `pictures/before-after.jpg` (today beside the recommended mix) and `light-volume.jpg`. All twelve side by side, same camera: `pictures/noon.jpg`, `sunset.jpg`, `night.jpg`, `rain.jpg`, `harbour.jpg`, `mountain.jpg`.
In the night and rain sheets 6a and mix were drawn again later with stronger cones, so other people and cars stand there.

| Flag `?air=` | What it adds | What it breaks |
|---|---|---|
| `none` 0 | Clear and crisp | Far range as a cut-out; black hills at sunset |
| `fog` 1 | Distance, cheaply | Harbour: the snow range is all but gone. Mountain road: hills one flat blue. The old fault again |
| `?haze`, in the code today | By day **most of the missing distance at the harbour**: lower slopes as strongly veiled as with 2 or more. Starts at 260 m, off at night | Grey-white, not the sky's blue: pale mist on the lower slopes, dark ridge above; sunset hills stay black (12-02) |
| `height` 2 | Valley in haze, ridge and summits clear; horizon and hills meet | Harbour: tops of the brown hills keep their colour. In rain the night sky turns from blue to brown-violet: the amount wants turning down |
| `scatter` 3 | Bluer, more layers of depth | A violet cast on the hills in the morning; warm veil over the street at sunset (4 of 255) |
| `tables` 4 | Most natural fading | Hills **whiter than the sky behind them**: tables and painted sky do not agree |
| `tablesky` 4b | Best agreement of all: air and sky from one source | Clouds gone, horizon almost white, a large bright sun glow; a new look for the whole game |
| `froxel` 5 | Real light in the air: gold at sunset, glow round lamps and signs | Neon paler (see below); greyer sky; crawling possible in motion, not checked |
| `cones` 6a | A light cone under each lamp, more in rain | Goes through walls; nothing by day |
| `cards` 6b | Similar to height fog far off | Mountain road: an edge across the plain where a card cuts the ground |
| `shafts` 6c | Glow round a low sun behind houses | Nothing when the sun is out of the picture |
| `march` 6d | Nearly the look of 5 | As 5, and it is the only one with moving grain |
| `mix` 2+6a+6c | Distance, lamps, low sun | As 2 |

From the pictures (software renderer; `prototype/measure.py`): *change* is the mean difference to option 0 out of 255, *neon* the colour left in
the 2 % most coloured pixels.

| | noon | sunset | night | rain | harbour | mountain | neon night / rain |
|---|---|---|---|---|---|---|---|
| fog | 0.2 | 0.4 | 0.1 | 0.2 | 8.0 | 9.4 | 100 / 100 % |
| height | 0.3 | 1.7 | 0.4 | 2.2 | 5.7 | 8.2 | 100 / 99 % |
| scatter | 0.8 | 4.1 | 0.3 | 1.3 | 6.6 | 9.4 | 100 / 97 % |
| tables | 1.6 | 1.6 | 0.1 | 0.3 | 10.1 | 11.8 | 100 / 100 % |
| tablesky | 3.4 | 3.5 | 0.1 | 0.3 | 22.6 | 25.4 | 100 / 100 % |
| froxel | 0.9 | 7.8 | 4.2 | 9.0 | 6.6 | 13.4 | 86 / 72 % |
| march | 0.4 | 6.2 | 4.6 | 9.9 | 5.9 | 11.6 | 86 / 73 % |
| mix | 0.3 | 2.9 | 0.8 | 2.7 | 5.7 | 8.2 | 100 / 99 % |

**So in Little Tokyo itself the distance options do next to nothing**: a street is 500 m long. They are for the harbour, the hills and the
end of the avenue. Mood in the night street can only come from 5, 6a or 6d.

Shimmer: with the camera 10 cm further on, no option changed the picture more than option 0 does (noon and night). Standing still only the
march changes (0.33 of 255, its moving grain). A real drive was not filmed. Banding: none seen; the game's film grain comes after the air.

## What it costs (counted from the code and from the renderer's counters)

| | Passes more a frame | Texture reads a pixel | Fixed work a frame | Memory | Estimate M2 Air, 2.6 MP | Estimate iPhone 15, 1.8 MP |
|---|---|---|---|---|---|---|
| fog | 0 | 1 | none | 0 | 0.1 to 0.3 ms | 0.1 to 0.3 ms |
| height | 0 | 1 | none | 0 | 0.2 to 0.6 | 0.2 to 0.7 |
| ?haze | 0 | 0 (in every material) | none | 0 | 0.1 to 0.4 | 0.1 to 0.4 |
| scatter | 0 | 1 | none | 0 | 0.3 to 0.7 | 0.3 to 0.8 |
| tables, tablesky | 2 (2 more once) | 3 | 53,504 pixels, 2.0 M reads | 0.6 MB | 0.3 to 0.8 | 0.4 to 1 |
| froxel, WebGPU | 2 compute | 2 | 921,600 cells x 24 lamps, 0.9 M reads | 14.7 MB | 1.5 to 3 | 2.5 to 5 |
| froxel, WebGL | 2 | 3 | the same, about 30 M reads | 14.7 MB | 2 to 5 | 3 to 8 |
| cones | 0, 2 draws | 0 | 48 triangles a lamp, both sides (68 lamps at the night camera) | 0 | 0.1 to 0.4 | 0.1 to 0.4 |
| cards | 0, 3 draws | 0 | up to 3 layers over the whole picture | 0 | 0.3 to 1 | 0.3 to 1 |
| shafts | 1 (low sun only) | 1 + 24 on 1/16 of the pixels | none | 1.3 MB | 0.1 to 0.3 | 0.1 to 0.3 |
| march | 1 | 5 + 13 on 1/4 of the pixels | 72 lamp sums a pixel | 5.2 MB | 3 to 12 | 3 to 13 |
| mix | 1 | as 2 + shafts | as cones | 1.3 MB | 0.4 to 1.2 | 0.4 to 1.3 |

- The estimates: operations counted by hand, a quarter of the chips' published peak. They can be wrong by a factor of 2 to 3 and are **no measurement**.
  The cross-check by another audit session has 1 to 3 ms for the light volume and 0.2 to 1 ms for the mix: also estimates, the same within that error.
- "1 read" is the depth of the scene. The bloom's input goes through the same air, which adds the same again at the bloom's size (1/4 to
  1/16 of the pixels). Without that a sign behind haze would still glow at full strength.
- The game itself at that moment (counted, Medium): 589 to 626 draws and 15 passes in Little Tokyo, 333 at the harbour. No option comes near the 1,400.
- Shader variants: after the picture, one more output shader and one per pass. Inside the materials every material of the game is built
  again; the number does not double, but it cannot be switched while playing.

## Where in the frame

After the picture (used here) or inside each material (`&airstage=material`, options 1 to 3):
- After the picture: one place, can be switched live, no change to materials. But glass, glare sprites, rain and other see-through things
  leave no depth, so they get the air of whatever is behind them, and an antialiased edge gets the air of one side.
- In the material: glass, sprites and edges come out right and the depth is not read again. But the light fed to the bloom is not
  weakened, and hidden surfaces cost too. `?haze` works this way.
- Both were drawn with option 2 at the harbour and on the mountain road (WebGL): the same picture to the eye.
- Recommendation: after the picture on both; the material way only if the iPhone's timing asks for it.

## With the rest of the game

- **Holes in the street ahead** (finding 3-15 of slice 3, from 263 m on when driving fast): no fog here hides them. At that distance option 2 lets 95 % through,
  and `?haze` is only just beginning. Fix them where they arise.
- **Sky**: 2, 5, 6 read the uniforms the sky is painted with, so they match at every hour without a second table. Only 4b replaces the sky.
- **The sun** is held about 11 degrees up in the evening while its colour goes red (`src/game/daylight.js:62`). Tables need the height that belongs to
  the colour; the prototype keeps a small table for that (`air/env.js`).
- **Water** gets the air of its own surface; its reflections do not know the air. Not disturbing in the harbour picture.
- **Bloom**: comes after the air. No option made it spread; the 2026-09-13 values stay right.
- **Draw distance**: option 2 lets through 80 % at 1 km, 52 % at 3 km by day (calculated at street level). Nothing can go unseen before some 17 km, and
  the mountains are what it is for. In heavy rain at night 25 % is left at 1 km and 2 % at 2.9 km: there the far range could go. It
  could help the far city look right with less detail (its bare boxes soften), but that saves few draws: it is already one mesh a kind.
- **Both backends**: one source for all. On both, in the test street, the same option differed no more than the picture without air does (2.7 to
  2.9 of 255, software). three r185 cannot compare a shadow map in a compute shader; the light volume reads and compares by hand there. On
  WebGL the volume is drawn as strips and needs 30 times the reads.

## What I would do

0. **To try today, with nothing built:** add `?haze` to the game's address and look at the far hills by day. It already gives most of the distance at the
   harbour. What option 2 adds: the sky's colour, the ridges, sunset and night.
1. The owner's decision: compare all on real hardware, then choose. The prototype build now fits the measuring page of audit 13; how: `prototype/README.md`
   (12-P03). `?airbench` is the quick way without that page.
2. Option 2 with a setting, off until the owner says yes (12-P01); then cones and shafts (12-P02).
3. The light volume as a top setting for WebGPU, only if it stays below 2 ms, with less glow on the signs (12-P05).
4. The tables only together with a new sky that has clouds (12-P04). Not 1, 4, 6b or 6d; `?haze` as a trial, not for good.

Found along the way, nothing changed: a seam in the noon sky (12-03), a wrong camera in `?ssr` (12-05), contradicting notes (12-04).

## Not checked

Any frame time on a real GPU (`__airBench` was only run in software, to see that it works); the city on WebGPU; a moving drive; Safari; the phone. `npm test` was not run: no file of the game changed. The untouched
build started and passed `tools/smoke-boot.mjs` (WebGL, software). `docs/audit/check.mjs` expects a file list this study has not got;
the two JSON files and every place in them were checked by a script with the same rules.
