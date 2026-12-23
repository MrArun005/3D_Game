# Audit 9: the running game

Code: `main` at a23e3a4, public build. This machine has no GPU, so **no frame rate here says anything about a player's**.
Counts of draws, triangles and bytes do carry over. The work was cut short on request: see "Not measured".

## Baseline

Ten scenes a preset. Range over the scenes, and the peak while driving. Limits: 1,400 draws, 4.0M triangles, 512 MB of textures.

| Preset | Backend | Draws | Peak driving | Triangles (M) | Textures (MB) |
| --- | --- | --- | --- | --- | --- |
| mobile, asked for on a desktop | WebGL | 371-485 | 496 / 1.82M | 1.60-2.12 | 400-490 |
| mobile, asked for on a desktop | WebGPU | 543-642 | 707 / 2.28M | 1.77-2.33 | 366-483 |
| low | WebGL | 361-474 | 485 / 1.83M | 1.61-2.14 | 395-488 |
| low | WebGPU | 531-630 | 701 / 2.30M | 1.77-2.34 | 364-481 |
| balanced | WebGL | 494-571 | 594 / 2.61M | 2.11-2.96 | 430-**533** |
| balanced | WebGPU | 643-720 | 821 / 3.44M | 2.42-3.16 | 375-511 |
| medium | WebGL | 498-570 | 604 / 2.74M | 2.14-3.00 | **594-635** |
| medium | WebGPU | 646-726 | 828 / 3.46M | 2.43-3.20 | **587-652** |
| high | WebGL | 632-764 | 766 / 3.36M | 2.64-3.49 | **614-647** |
| high | WebGPU | 962-1,333 | 1,326 / **4.25M** | 2.91-**4.57** | **672-726** |
| ultra | WebGL | 631-768 | 741 / 3.11M | 2.65-3.48 | **1,654-1,677** |
| ultra | WebGPU, one scene | 974 | not run | 3.38 | **2,164** |

Before you can play (WebGL, high): **49.36 MB in 273 requests**; the budget is 25 MB. No missing file, no page error.
WebGL draws are fewer because one multi-draw call holds many parts.

## What a phone really holds

An earlier version of this report let 483-490 MB pass for a phone. **That was wrong.** It is a computer asked for the mobile
preset. The game halves its painted pictures only when it sees a touch screen (`main.js:380`). One counter over all cases,
WebGL, counted, MB of 1,000,000 bytes:

| Case | At the start | After six places | Painted pictures | Render targets |
| --- | --- | --- | --- | --- |
| Desktop page, 640x360 (mine) | 405 | 489 | 264 | 37 |
| Desktop page, 1280x720 | 431 | 504 | 264 | 52 |
| The same page told it is a phone (session 14's way; they had 219) | 213 | 235 | 71 | 52 |
| **iPhone 15 emulated, nothing asked for** | **239** | **254** | 73 | 71 |

**Use 239 to 254 MB for an iPhone 15.** Its window was 734x343 at 3x, drawn at 1962x917. This is an emulated phone in
Chromium, not Safari on a real one, and WebGPU was not counted. The heap rose from 515 to 824 MB over the same six places.

## The five that matter most

1. **Memory grows as the city streams** (9-01, P0). WebGPU heap 503 to 1,385 MB in 15 moves, after garbage collection.
2. **High on WebGPU breaks the triangle limit** (9-03), and high is the automatic choice for a discrete GPU.
3. **Texture memory is over the limit from medium up** (9-04).
4. **The first download is twice the budget** (9-05).
5. **On WebGL, shaders pile up without end** (9-02): 260 to 1,692 programs in the same 15 moves.

Inside the limits: draws at every preset, triangles everywhere except high on WebGPU, and all of mobile and low.

## Where the processor time goes

Driving on balanced, WebGPU: 77% of the main thread is three.js submitting the picture. All game code together is about
6 of 26.5 ms on this slow machine. 11 of 1,200 frames took over 50 ms (worst 70, median 24). On WebGL the worst was 588 ms.
The game makes 104 MB of garbage per second of play; one function, `nearbyBuildings`, is a third of it (9-06).

## What it looks like

Six pictures on high, WebGL. Scores out of 10, where 10 is the directive's best benchmark game. They are one reader's opinion.

| | Score | Why |
| --- | --- | --- |
| Lighting | 4 | Sunset is good. Day is flat and blue. Night signs glow, but the road is an even grey. |
| Materials | 3 | Walls, signs and tarmac look like clean plastic. Little dirt or wear, little depth in the walls. |
| Characters | 3 | Clothes and build read well in the shop. Faces are plain, and people stand stiffly. |
| Density | 4 | Many signs and a full shop. The wide streets are nearly empty of cars. |
| Motion | not scored | Stills cannot show it. |

What looks cheap: a blank pink sign in the main Tokyo view (9-11), rain like snow (9-12), flat coloured boards for walls,
a crowd that stands in a row along the shopfronts, a very empty crossing.

## Where the notes are wrong

- `docs/BUDGETS.md`, "Current": every figure except lights and frame time, which were not checked, is far too low.
- `CLAUDE.md`: the index bundle is 2,034 kB, not 572.
- The game's F3 figures: programs always 0, texture memory a guess, triangles counted twice on WebGL (9-08).

## Review of `fix/find-the-features`

Good to merge after one small fix (9-14). See `REVIEW-find-the-features.md`.

## Not measured

- A real phone, or the phone on WebGPU.
- Frame rate, GPU time and 1% lows on any real machine; phones; browsers other than Chromium; sound.
- The 60-minute drive. The WebGPU run was stopped at 2.6 simulated minutes, an older WebGL one at 9. So the leak is
  measured by jumping between places, not over an hour, and nobody has seen the tab run out of memory.
- The proposed fix for the leak: not tried.
- Bytes before play on WebGPU and on the other presets. A fully drawn WebGPU boot (`tools/webgpu-check.mjs`): not run.
  With draws dropped, the WebGPU runs gave no validation error.
- Pictures of the river, Kingsway, Regent Street and the drive; any picture on WebGPU; a road after minutes of rain.
