# Nightfall Drive: the audit

Code: a23e3a4 (what is live). Written 24 December 2026, 00:30 IST, when the usage limit ended the work early. Nothing in the game was changed;
nothing here is approved. Numbers are labelled: **counted**, **software renderer**, **estimate**, **real GPU**. There is **no real-GPU number yet**.

| Where | What |
|---|---|
| `DEBT.md` | every finding, its severity, place and second opinion |
| `PROPOSALS.md` | every proposal in the nine points asked for |
| `VERIFICATION.md` | what was checked again, by whom, and what turned out wrong |
| `INVENTORY.csv` | every first-party file, its lines and its reader |
| branch `audit/<slice>` | each session's report and scripts |

## Still open when this was written
- Slice 9 stopped early: no 60-minute drive, one Ultra scene on WebGPU, 6 of 10 pictures; its 14 findings are not in `DEBT.md` yet. Slice 10 stopped early: 59 final stills, 13 recordings that are drafts only (480x270, one frame in ten), 20 planned shots missing; its 17 findings are not in `DEBT.md` yet. New among them: 169 of 506 blocks have no building, the harbour builder is never called, 48% of road length is 26 m wide or more. The leak 1-21 is confirmed; a picture after the repair, and any real device, are not.
- Finished commits of slices 1, 2, 4, 5, 7, 8, 11, 12, 13 and 14 were on their own machines only, because uploads were on hold. `DEBT.md` is built from what had been uploaded,
  plus the rulings in `merge.mjs`. Run `node docs/audit/merge.mjs` and `inventory.mjs --strict` after they are up.
- Nobody ran the game on a MacBook or an iPhone, listened to it, or played the story through by hand.

## 1. How it is built
`main.js` (4,310 lines) holds about seventeen jobs in one scope: start, rendering, streaming, input, combat, missions, saves and the frame loop (1-04). 94 shared variables.
Your car steps at a fixed 1/120 s, everything else by the frame's own time. The city comes from a baked plan in chunks round the *car* (1-03).
WebGPU first, WebGL when there is none. Sound conclusions: the fixed car step, one input struct, one place for slow motion, chunk pools and seeded builders are good and stay.
Split `main.js` in stages, moving code unchanged, the save store first; 13 tests that read its text must be rewritten before that (7-09).

## 2. File by file, and 3. what works
2,583 files: 708 read whole, 26 skimmed (session 8 reports 276 of its 277 since read, not uploaded in full), 1 third-party file not read, 1,848 assets listed. Every system was looked for in the running game or its tests; what does not do what it claims is in `DEBT.md`.

## 4. Performance baseline
| What | Figure | Label |
|---|---|---|
| First visit, live site | 38.0 MB Low to Medium, 39.4 High, 31.2 phone; budget 25 | counted, two sessions |
| Of that, waste | about 19 MB | counted |
| Loading card on simulated 4G | 29 to 30 s; prototype 19 to 20 s | drawing off, this machine |
| Texture memory, Balanced | 490 MB at the start, 533 after eight jumps; budget 512 | counted, two sessions |
| Texture memory, High / Ultra | 647 to 726 / 1,677 to 2,164 MB | counted, two sessions |
| Texture memory, phone | 239 MB at the start, 254 after six places | counted, WebGL, iPhone 15 emulated in Chromium |
| Page memory over 145 chunks | WebGL 457 to 1,039 MB, WebGPU 498 to 1,413 MB, no levelling off; with the repair tried, 558 MB | software renderer, two sessions |
| Triangles at (2359, 1295), Medium | 3.11 M; budget 4.0 M | counted on WebGL |
| Triangles, highest of ten scenes | Balanced 2.96 M WebGL, 3.16 M WebGPU; **High 3.49 M and 4.57 M (over)**; budget 4.0 M | counted by slice 9's own hook |
| Draws, the same | Balanced 571 and 720; High 764 and 1,333; budget 1,400 | the same |
| Garbage a frame on WebGPU | 561 KB Balanced, 1,092 High, from `nearbyBuildings` | software renderer |
| Frame rate, heat, battery, delay | **not measured** | needs the owner's devices |

**Triangle and draw counts from F3 or `photo.line()` on WebGL are too high**: city chunks are counted twice (`stats.js:245`). Use slice 9's figures, not F3's.
To measure: fn+F9 in the game, or branch `audit/13-hardware-suite`, `HOW-TO.md`, **Quick**. `docs/FPS-MATRIX.md` must not be used (13-01).

## 5. How it looks
The base is strong in the neon street by night. It falls short, in this order: people (one fall clip, no expressions, feet that slide, nobody crosses); buildings (one common template, 822 without an inside, flat walls);
light (no local or bounced light, two to six street lamps at night); the wet road mirrors the sky, not the street; edges (Balanced has no anti-aliasing); no air in the distance. Pictures: slices 10 and 12.

## 6. Against the five games
Subsystem by subsystem in `audit/11-benchmarks-and-techniques`, `COMPARISON.md`. In short:
- **Within reach in a browser:** temporal anti-aliasing, local light probes, scene reflections on wet roads, more lamps, distance haze, richer animation, streamed districts.
- **Costly but possible:** many enterable interiors, a population with homes and memory, branching missions.
- **Not reachable here:** their amount of recorded acting, voice and hand-made content, and ray-traced light. The honest goal is one small district done to a high standard, not an equal world.

## 7. Debt
271 findings, 12 of them second reports: 14 P0, 84 P1, 161 P2. 71 of the 84 P1 had a second reader. Second readers overturned or lowered several; `VERIFICATION.md` says which.
P0 groups: the game cannot start without site storage (1-02); one raceway race stops the story (5-03); files that must not be public (8-01, 8-02, 8-03); nine missing release gates (7-01 to 7-07, 7-12, 7-13).

## 8. Roadmap and 9. when each phase is done
| Phase | Work (proposals) | Needs | Done when |
|---|---|---|---|
| **A. Safe to release** | the first batch, below | the owner's answers | every line of the batch passes its own test; nothing goes live without the owner's click |
| **B. Trust the numbers** | real-GPU baseline, true counters, gates for speed, pictures, memory, saves (7-P02 to P06, 13-P01, 13-P06) | A; the owner's devices | a deliberately broken game fails each gate; M2 and iPhone 15 results are stored |
| **C. Everything works as offered** | traffic, walking, story saves, car faults, street objects (5-P01, 5-P03, 5-P04, 4-P01, 6-P01, 6-P04 to P07, 3-P02 to P04) | A | 15 minutes without a jam; every story step survives arrest and reload; nobody shakes, skates or walks through a wall |
| **D. Room to grow** | small first and sharp later, waste out, painted textures compressed, split of `main.js` (14-P02 to P08, 1-P04, 7-P08) | B; new budgets approved by the owner | 25 MB first visit; under 512 MB on Balanced after ten minutes |
| **E. One district, high standard** | temporal anti-aliasing, local light, wet-road reflections, lamps, haze; Little Tokyo walls, doors, signs, interiors; faces, falls, turning (3-P05 to P07, 11-P02 to P05, 12, 2-P02 to P07, 4-P03, P04, P07, P09) | B, D | 60 pictures a second on the M2 at the agreed preset, and people prefer it blind to today's pictures |
| **F. A living city** | crossings, citizens, emergency services, choices, voices, reward (4-P02, P05, P12, 5-P05 to P07, P11) | C | one citizen followed for a day; a job finished in two ways by two players |
| **G. The rest of the bay** | the standard of E, district by district | E | same tests per district |

Order that must hold: 1-P01 before any changed asset; 5-P01 before crossings; 3-P04 before 3-P02 before 3-P03; saves before story choices; 3-25 and temporal anti-aliasing before reflections.

## 10. The first batch, for approval
| | Fix | Proposal | Accepted when |
|---|---|---|---|
| 1 | Publishing waits for the owner, on every site; no public copies of branches | 7-P01, 8-P01 | a test push publishes nothing until approved |
| 2 | CI starts the built game and fails if it stands still or is blank | 7-P02 | a planted dead game is refused |
| 3 | Returning players get the new game, whole | 1-P01, 14-P08 | after a test deploy the first visit has no old file |
| 4 | The game starts without site storage; saves have a version | 1-P02 | starts with storage blocked; an old save loads |
| 5 | A race ends, frees the story, and can be won | 5-P02 | story starts 15 s after the flag; first place at 45 m/s |
| 6 | The city streams round you on foot | 1-P03 | walls stand round a walker 500 m from the car |
| 7 | The car body sits on its wheels | 6-P02 | right on pavement and under the expressway |
| 8 | The lift bridge in the public game | 3-P01 | present, with walls, in the hosted build |
| 9 | Memory stops growing with travel | 1-P12 | flat over 145 chunks on both backends, and no graphics error |
| 10 | Remove or credit the files without a clear licence | 8-P01 to P04 | the ledger matches every shipped file |
| 11 | Merge `fix/find-the-features` | | after 6, the owner's play test, and one repair: below 50 frames a second the backflip lesson fails after the first try (`tryIt.js`, slice 9) |

The directive lets nothing out while a mandatory check is missing, and nine are. So either items 1 and 2 and the other gates come first, or the owner gives a written exception for these repairs.

## What only the owner can decide
1. Preview builds off, or uploads allowed. 2. Licence: MIT or not, and what was agreed with Varun M (438 of 831 commits). 3. Keep the Vercel and Cloudflare sites? 4. Remove the unclear files?
5. Painted crossings back in Little Tokyo? 6. Haze: none, `?haze`, the new mix, or the light volume. 7. New download and memory budgets (14). 8. The exception above. 9. Yes to the first batch.
