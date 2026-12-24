# The benchmark suite

How to use it: [HOW-TO.md](HOW-TO.md). What it is and what was found with it: [REPORT.md](REPORT.md).

It measures the game that is built from the folder it lies in. To measure another version, copy this folder
(`docs/audit/13-hardware-suite`) into a checkout of that version and start it there. The result says when the game is not
the one of the audit (a23e3a4). Never compare a result of an old suite with one of a new suite in the columns below.

## Take the trust back from the phone
On the iPhone you told Safari once to visit your Mac's address although nobody vouches for it. That is no installed profile
and holds for that one certificate only. Its key exists only in the memory of the black window: when you close the window
it is gone, and nobody can use that certificate again. It also ends by itself after three days. So: **close the black window
and you are done.**

To tidy the phone as well: Settings, Apps, Safari (older iOS: Settings, Safari), Advanced, Website Data, and delete the entry
with your Mac's address. That removes what the page stored. Apple does not describe how to make an iPhone forget the
confirmation itself, and some people report that clearing data does not do it; with the key gone it is of no use to anyone.

Versions up to a843548 left the key in the Mac's temporary folder. If you ever started one, close its window and run this
once in Terminal: `rm -rf "${TMPDIR:-/tmp/}"nightfall-bench-*`

## Which columns of older results were wrong
**Every time is right in every version** (frame, script, graphics chip, queue): none depends on a counter.

Up to and including **c2bc409**, on the game of the audit (a23e3a4). The example is the heaviest view, Medium, 640x360,
software renderer, counted at the calls to the graphics interface.

| Column | c2bc409 | True | Why |
|---|---|---|---|
| Draw calls, WebGPU | 735 | 818 | each city block was added once; its shadow passes and the mipmap passes were missing |
| Triangles, WebGPU | 2.77 M | 3.33 M | the same |
| Draw calls and triangles, WebGL | right | 622, 3.08 M | (e958a07 and before: the city counted twice, 885 and 4.20 M) |
| Textures, WebGPU / WebGL | 570 / 592 MB | 615 / 637 MB | compressed files counted as one byte, late files as one pixel. The latter depends on the order of arrival, so two runs of one game could differ |
| (missing) Smooth edges, WebGPU / WebGL | not shown | 14 / 18 MB, at 4K 491 / 655 MB | copies of the picture with several samples a pixel; now `pictureMB` |
| `threeTotalMB` (in the file only) | too low by the two lines above | now `askedMB` | |
| `worstBuildMs` (in the file only) | always 0 | now the longest time one frame spent on building streets | the game never handed the figure over. Read as "no hitch from building" it was wrong |

**db6d13d** had two faults left, both on WebGL only and in the texture figure only: on ULTRA it left out about 530 MB,
and on Balanced it could read 13 to 18 MB too high, probably files counted before they were uploaded. Its other columns are right.

On a game with the mended counters (review/00-counters) c2bc409 had draws and triangles right, and textures right from
aeb8be9 on (on ULTRA from the commit after 7c30579); the last three lines were wrong there too.

Now the suite counts for itself (`suite/count.js`), in the same way for every version of the game. Held against the
graphics calls on both games: draws equal; triangles equal on WebGL and 0.1% low on WebGPU, where the check also counts
lines; memory within 0.1%. `compare.mjs` leaves draws and triangles out when two results were counted differently.
MB here are millions of bytes; the game's own F3 panel counts in 1,048,576, so it reads 5% lower for the same memory.

## The haze comparison
Its judgement, what each option costs, uses times only: not affected. The column "Draw calls" in its tables was too low
on WebGPU, by the same missing passes for every option, and the line on texture memory was too low as above.
