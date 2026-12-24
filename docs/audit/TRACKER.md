# Engineering tracker (the only one)

Kept by the lead session on `audit/base`. Sessions report; only the lead edits this file. Owner's decisions of 24 December 2026 are below and override older text.

## Rules
- Nothing is merged to `main`, published or deployed without the owner's explicit yes. No release exceptions.
- Work happens on `review/<task>` branches cut from `review/batch-1`; the lead integrates them there, one at a time, after an independent check.
- **Uploading a branch:** it must contain the guard commit (`tools/preview-guard.mjs`) and its newest commit message must contain `[skip ci]`. Check afterwards that Cloudflare says "skipped". Previews only behind a login.
- Every task: a test that fails before and passes after, evidence before and after, an independent check by another session. Acceptance criteria are never weakened. Numbers carry their label; an estimate is never called measured.
- Accepted on the edition players get: built with `VITE_HOSTED=1`, which always loads the whole bay (`main.js:186`). A local build starts with the compact city, so a result from there is a second case, not the proof.
- One owner per file at a time (column Files). `main.js` changes stay small and local.

## Owner's decisions
Licence files stay as they are until ownership, contributor agreements and third-party duties are verified. Hosting stays for now; audit it first. Assets with unclear licences leave distributable builds, their history stays, replacements follow. Crossings come back with the traffic and pedestrian work. Haze: compare all on real devices, the owner chooses. Budgets stay until real devices justify a change. First batch 1 to 10 approved for review branches; 11 needs its own yes. Little Tokyo is the reference district; no new world until it meets the standard.

**24 December, second set, in the owner's words where quoted.**
- Uploads of `review/01-release`, `review/07-car-height`, `review/00-counters`, `audit/9-runtime` (and its remaining measurements) and `audit/11-benchmarks-and-techniques`: allowed. "These approvals are for branch uploads only. No merge into main or public deployment."
- Harbour: "Defer until Little Tokyo meets the agreed quality standard. Existing broken harbour functionality may be repaired, but no expansion."
- Roads: "realistic, district-specific road design". Old Quarter narrow, on foot, dense; Little Tokyo dense streets, alleys, crossings, believable pavements; commercial wider where justified, with parking and planting; industrial wide for heavy vehicles. "Do not redesign every road simultaneously. Validate traffic, navigation, collisions and mission compatibility."
- Police: START refuses a race while the player is actively wanted, says why, and works again once the police are lost (T13).
- Skyline: more landmarks stay off. The Little Tokyo entrance gate repair is approved for the next batch.
- "Independently verify all 23 proposed tasks. Numerical targets must be accompanied by visual and gameplay acceptance criteria." Counts mean nothing if people behave unnaturally or blocks repeat.
- Report verified results and remaining blockers before asking for the next approval.

## Audit: open until every line is done
| | Requirement | Who | State |
|---|---|---|---|
| A1 | All session reports recovered on GitHub | all | **done** 24 December: all 14 (9 at 9d9ce2f, 11 at e0e0e47) |
| A2 | Slices 9 and 10 finished | 9, 10 | 10 **done**. 9 uploaded with 15 findings; still owes Ultra on WebGPU, four pictures and the long drive, allowed by the owner, under way |
| A3 | Phone texture memory | 9 with 14 | **done**: 239 to 254 MB on an emulated iPhone 15. Slice 9's 483 to 490 MB was a desktop page with `?quality=mobile`; the game halves its painted pictures only when it sees touch (`main.js:380`). WebGPU and a real phone: not counted |
| A4 | Every finding in `DEBT.md` | lead | **done** for all 14 slices (314 findings, duplicates marked); the last measurements of slice 9 may add some |
| A5 | `inventory.mjs --strict` passes | 8, lead | **done**: 734 read whole, 1 third-party file identical to its package, 1,848 assets, none left |
| A6 | Every P0 checked by a second session | lead | **done**: every P0 and every P1 in `DEBT.md` names its second opinion |
| A7 | Second check of the findings of 9 and 10 | 4 (for 10), 11 (for 9) | **done** (3382e05, 1915d6b) |
| A8 | Hosting audit: purpose, configuration, duplication | 8 | **done**: `audit/8-tools-docs-licences`, `HOSTING.md` (701748c). Not seen: the three dashboards (plans, visitors, Cloudflare's build command) |
| A9 | Audit pinned to the reviewed commit | lead | open |

## Wave 1 (before the rest of the batch)
| Task | Batch item | Branch | Files | Who | Checked by | State |
|---|---|---|---|---|---|---|
| T0 no public previews | 1 | `review/batch-1` | `tools/preview-guard.mjs`, `vite.config.js`, `vercel.json` | lead | 7 | done, check open |
| T1 release waits for the owner; CI runs the built game | 1, 2 | `review/01-release` | `.github/`, `tools/smoke*`, tests | 7 | 8 | **In `review/batch-1`** (ec20e47). Session 8: pass at 2343028 after seven rounds (b415ede). Rests on the owner's settings (DASHBOARDS.md); never run on GitHub itself; no release until the eight missing gates exist. Addition d602a91 (a changed check is named; read by the main session, session 7's own tests) in as 09ec1e9: 1,272 pass, 0 skipped. The eight gates are planned on paper only: `7-tests/EIGHT-GATES.md` on audit/7-tests df8a7d8. Every branch that adds tests now edits tools/test-count.json |
| T2 memory leak | 9 | `review/09-leak` at fff1668 | `core/drawRecords.js` (new), `districtWorld.js`, `glare.js`, `forest.js`, one word in `main.js` | 3 | 1 | **in `review/batch-1` (5fdf56e)**: passed session 1's check with named limits (`check-09-leak.md`), 1,179 of 1,179 tests after merging. Whole bay with people, bicycles, traffic and railway on, counted, software renderer, Low: WebGL page memory 631 to 682 MB over 216 blocks and level; WebGPU 612 to 639 over 180, buffers still +1.5% a lap. Costs about 0.3 ms a frame on WebGL while blocks go. Owed, with T8: the rule at `forgetDraws`, and a test of three's private parts it relies on. Not run on a real GPU, a phone or above Low |
| T3 true counters | priority | `review/00-counters` | `ui/stats.js`, `photo.js`, `commands.js`, two places in `main.js` | 13 | 14 | **In `review/batch-1`** (b0072b8). Session 14: pass at 391c436 (643542e): draws and triangles equal, memory within 0.02%, both backends. No real chip, no Safari |
| T4 benchmark suite for the M2 and iPhone 15 | priority | `audit/13-hardware-suite` at 211094c | its own folder | 13 | 11 | Session 14: pass at 211094c (0bcc44b). With the owner to run |
| T12 haze: all options on real devices | owner's decision | `audit/12-fog` at 9c3e207, then the suite | prototypes only | 12, 13 | lead | ready for the owner at 211094c (`start.command haze`); not run on a real Mac or iPhone |

## Wave 2 (each starts when what it needs is in `review/batch-1`)
Started 24 December, 03:40 IST: T6, T7, T8, T9. T6 goes before T5, because T5 waits for T1 and T6 does not touch its files.
| Task | Batch item | Files | Who | Needs |
|---|---|---|---|---|
| T5 returning players get the whole new game | 3 | `assetCache.js`, `sw.js`, `district.js`, `catalogue.js` | 3, checked by 1 | T1, in: started on `review/03-returning-players` |
| T6 start without storage; versioned saves | 4 | `core/saves.js` and every place that writes storage. State: `review/04-saves` c525cb0. **Session 7's check: fail** (one failed read during play and the next autosave writes an almost empty save over the good one; also a second tab opened by mistake). Back with session 1 after its check of T8 | 1 | Session 7, second round at 27c6bd8 (84314ed): all six points repaired, one new one fails: small things done in a second tab are written over without a word. Session 1 repaired it (4b9b86a, then 870b6bc). **In `review/batch-1`** (dbc2dd7). Session 7: pass (793f032). On the merged build the lead ran all eleven browser scenarios (WebGL, Low, software renderer): all pass; 1,304 of 1,304 tests. Not tried: WebGPU, Safari, Firefox, a phone |
| T7 a race that ends and can be won | 5 | `raceCircuit.js`, `main.js`. State: **in `review/batch-1` (204c806)**, 1,189 of 1,189 tests after merging. Failed session 7's first check (a race started on foot was always called off), passed the second at e65a08d. Named limits: a missed gate holds your place; START gets a wanted player away from the police (owner's choice). Follow-up checked and in as well (71c506f; 1,191 of 1,191): 240 s without a gate, a word on the railway, a missed gate announced, which can be wrong after a long way backwards or over the infield (text only). Nobody has driven it by hand | 5 | |
| T8 streaming round the player | 6 | `game/player.js` (new), position lines in `main.js`, `weather.js`, `drawRecords.js`. State: made on `review/06-streaming` (761cf0a), with session 1 for the check; also closes what T2 owed | 3 | **In `review/batch-1`** (570c9d9). Session 1: pass at 3ea4371 (454e7a9). Open and small: a film goes on after a death |
| T9 car body on its wheels | 7 | `main.js` car pose, `vehicle/carPose.js`. State: made (e335249, `review/07-car-height`), waits for the owner's yes in session 6 to upload, then session 3 checks | 6 | **In `review/batch-1`** (b71f005). Session 4: pass (e179e2b). Not part of it, still open: 6-29, 6-22, 6-25. |
| T10 lift bridge in the public game | 8 | `landmarks.js`, `main.js:1835` region. State: made on `review/08-lift-bridge` (ca3b9d1), cut from T8, with session 6 for the check. The bridge only; its span stays down, as the game means it (`liftBridge.js`); an opening span would be a separate task | 3 | **In `review/batch-1`** (570c9d9). Session 6: pass at deceb24 (5499c84). Open: thin walls and ramming (6-32), nothing solid beside the race track (6-04) |
| T11 quarantine unclear assets | 10 | `public/models`, manifest, ledger, build (plan: `QUARANTINE.md`, 701748c; its group C waits for the owner's word on who made 21 models) | 8 | T5 |
| T13 START refuses while wanted | owner's decision | race start lines, `main.js`. State: **in `review/batch-1`** (1315d36). Session 7: pass with named limits, the wording follow-up included (42c2c1c). Left: up to 5 s wanted without a star after a broken-off arrest; no real pad or phone | 5 | T7 |
| T14 | A model the code asks for exists in no commit (landmarks.js:128) | — | — | — | — | **In `review/batch-1`** (e031fe4), from 4f22b03, read and tested by the lead. The public edition never asked for it; the lot stays open ground, as the city plan has it |

## Next, not started
Proposed batch 2, not approved: startup waste, double textures and texture memory, planned as S0 to S8 in `audit/14-download`, `PLAN.md` (4093b79; needs T1, T2, T3, T5, T8). Five compressed textures are worse than their PNGs and must be encoded again before the PNGs go. Also garbage from `nearbyBuildings` (9-06) and shader permutations, not planned yet; and two 512x256 canvases uploaded every frame on WebGPU (reported by session 13, source not confirmed; compare 2-10). "Small textures first" needs its own yes: some seconds of softness. Item 11 of the batch waits for its own approval.

Visual plan: 23 tasks V01 to V23 with acceptance criteria, `PLAN.md` on `audit/10-visual-evidence`, asked for by the owner on 24 December. The owner's order: vehicle consistency, city density, road proportions, pedestrian activity, harbour construction, character consistency, visual effects; the plan comes before further game changes, and software-rendered films prove nothing about speed. Not started, not approved. The owner decided on harbour and roads (above); plan at 869d0aa, final text for this round after all 24 were checked (d09b7b8 on `audit/4-people`; 25 tasks, each with numbers, a visual and a gameplay criterion), session 4 checks all of them. Road trial moved from the Old Quarter (ordinary streets already 14.0 m) to Little Tokyo (23.5 m on average). Missing: a written pass mark for Little Tokyo; session 2 drafted `STANDARD.md` (audit/2-little-tokyo, a74ee84; streets in `WIDTHS.md`: one trial street at 12 m without kerb parking, houses stay, all other widths unchanged): twelve lines, none fully met today; waits for the owner. The gate document of the same commit replaces the one at 6a2b60d. V14 is T10.

Little Tokyo gate (V24, approved by the owner for the next batch): `GATE.md` on `audit/2-little-tokyo` (6a2b60d). A rebuild: the old one was made for a 27 m street that is now 18 m wide, so its posts stand in the walls. Needs T10 first and a draw and triangle count at the viaduct. The owner chooses the form and the lettering.
 Proposal of session 5 (JAMS.md, 1cfd3b9) checked by session 4 (c3109f0): the three causes are right, not yet a pass. Missing: dead ends (426), cars driving through each other when one goes first and at junctions, overlap measured by rectangles (1.80% in the whole bay). Back with session 5.
Today's figures for traffic, police and missions (V00): `V00-BEFORE.md` on `audit/4-people` (0442500). In 94 of 120 runs half or more of the cars stand still after 30 minutes; at the start, with 26 cars, all 26 in all five seeds. So 5-01 (traffic jams) comes before roads, crossings and crowds; the figures are taken again on the commit V10 starts from. Counted in node, no mission played by hand.

Shaders on WebGL (owner's priority "unnecessary shader permutations"): `core/cityInstances.js` is switched on for WebGPU only (`main.js:1805`); on for WebGL too it cuts new programs over 156 blocks from 2,307 to 247 (`PROGRAMS.md`, session 11). Not in the approved batch: needs the owner's yes. Checks for night, rain, presets and phones under way in a scratch copy. **Checked (d8278b5, SHADERS-PROPOSAL.md):** 513 blocks 3,578 to 335 programs, same picture, 1,200 of 1,200, software renderer only. Waits for the owner.

Skyline landmarks that are off in public (3-P14, `SKYLINE.md` on `audit/3-world`): held back, because the owner does not want the world expanded before Little Tokyo meets the standard. Seven could be switched on as they are, six need repair, three Kenney models and the statues stay out.

## Release gates without a check yet (proposed tasks, not approved)
Until each exists, every release is blocked: no exceptions. Order and sizes are session 7's estimate. Phones and human play need a person's entry, no job.
| Gate | Needs | Size | After |
|---|---|---|---|
| Critical defects | P0 to P2 labels, a check for open P0, a person's entry | S | |
| Licences | a ledger row for every built file, checked against `dist` | M | T11 |
| Saves | versioned save; saves of past releases loaded and compared | M | T6 |
| Memory | twenty laps, counters level off, run at night | M | T2 |
| Browsers | the owner's list; the play check in Firefox and WebKit; a person on real Safari | M | |
| Pictures | frozen clock, approved references, comparison | L | |
| Performance | ten scenes counted in CI, frame times from real devices | L | T3, T4 |
| Missions | each job played by script in the built game | XL | |

## Owner's message, 24 December about 14:50 IST: a story to play, and at most three sessions
- **At most two, three at the outside, sessions or agents in total, this one counted.** Closed: 1, 2, 4, 6 to 14. Session 5 has been told to push and stop. Session 3 finishes returning players. With no second session free, checks that need another reader say so instead of being called passed.
- **Story opening**: `review/15-story-opening` (452d293, on top of `review/batch-1`). Mika gives the first job in person, with a reason, and waits at its end. 1,305 of 1,305 tests; opening, beach and next ring seen in a browser (software renderer). Not read by a second session, not driven by hand from end to end. **Not in `review/batch-1`; waits for the owner.** Evidence: `docs/review/15-story-opening.md` there.
- Memory after a drive (session 14, `audit/14-download` e984f14, unfinished): still rises 40 to 50 MB (WebGL) or about 118 MB (WebGPU) for each 13.4 km, cause unknown. Open.
- Asked for: something like "Bike Rush". The game has bicycles and no motorbike. Not started; waits for the owner's choice.
- Session 5 closed; open now: the lead and session 3. Traffic jams, second trial, **unfinished, not a pass** (`audit/5-city-and-story` f9d7522, `JAMS.md`; session's own numbers, not checked by another): 94 of 96 runs without a lasting jam, 2 with one still growing (lift bridge, west), 1 of 2,988 people crossing driven through, about 1.0 to 1.1 ms a step against 0.45. Do not build before the two jams and the cost are solved, and the owner's yes.

## Owner's order, 24 December about 16:10 IST: tonight, until 22:00 IST
Story, Miami-style seafront with its people and clothes, great cars, bus, bicycle, rush games, a smaller map; then a link to play. These replace "no features yet" for the named items only, on a review branch only.
- One session works: the lead. Every other session is closed, so nothing below had a second reader.
- **`review/16-story-night`** (31cd401, on top of 15): motorbikes and Bike Rush; compact map by default; seafront hotels, beach clothes, neon that lights the walls after dark; bus ride; five cars redrawn; fifteen models parked at the kerb, the three beside you in full; jobs HIGH SEASON and HAND LUGGAGE; the game takes the keyboard when it sits in another page; Bike Rush in the Esc menu. 1,325 of 1,325 tests, one Bike Rush lap and one bus ride by script in the built game (software renderer).
- Found and repaired there: a street was laid whole by the map square of its middle, so with the small ring (Low, phones) 3,852 m of the city's 35,076 m of road was missing under the player, 436 m with the big ring (counted from the plan, not on a device). **The full map (`?fullmap`) still has it.** `main` has it too.
- Not measured by anybody: a real graphics card, a phone, a gamepad, Safari, Firefox. No figure for speed exists.
- Private review page (owner only) carries this branch. Live game untouched.
