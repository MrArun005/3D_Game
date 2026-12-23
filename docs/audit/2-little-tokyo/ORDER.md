# The order of the work: Little Tokyo and Regent Street

Covers the thirteen proposals of `proposals.json` (every P1 finding of this slice and some P2), at a23e3a4. `S M L` is effort.
Nothing goes live without the owner's yes. No game code has been changed by this audit.

**Shared with other slices. Build once.** The chunk builder, its worker and what a chunk frees belong to slice 3 (3-P02, 3-P03, 3-P13);
the glow-sprite part of 2-P11 is 3-P13. Pictures and counts in CI belong to slice 7 (7-04, 7-05): 2-P12 supplies the cameras for them.

## What must come before what
- **2-P01 (tests) first.** They fail today for the misplaced signs, posts and machines, so they prove the fixes. Known failures are listed until fixed.
- **2-P12 (cameras) before anything that changes the look.** Otherwise there is no "before" picture.
- **2-P08 (one writer) before 2-P06 (materials).** Otherwise each material change is made four times.
- **2-P05 (cheaper version) before 2-P03, 2-P04, 2-P06 and 2-P07.** All four add triangles or work; this is what pays.
- **2-P08 and 2-P05 one after the other**, because both touch every generator. The writer first: the cheap version is then written once.
- **3-P02 before 2-P05.** It changes what a chunk builds.
- **2-P06 before 2-P07**, so that wear is drawn to suit the new walls.

## The steps
"New" means the test is written with the change. Scripts are in `measure/`.

| Step | Do | Effort | Needs | Touches | Proof |
|---|---|---|---|---|---|
| **1. See it** | 2-P01 tests on the built city | S | | new `test/tokyoPlaced.test.js` | Fails at a23e3a4 on names, posts and doors |
| | 2-P12 six fixed cameras | S | | `photo.js`, one tool | Two runs give the same six pictures |
| **2. Put it right** | 2-P02 signs, posts, doors | S | 2-P01 | `billboards.js`, `places.js`, `tokyo.js` | `roofs.mjs`, `overlaps.mjs`, `doors.mjs`: 0 left; `pictures.mjs` |
| | 2-P13 paint the crossings | S | 2-P01, with the traffic and pedestrian work | `districtWorld.js`, `markings.test.js` | `crossings.mjs`: every approach; a picture from above |
| | 2-P09 screens drawn in the shader | S | | `billboards.js` | New: `update` paints no canvas; a trace at the beach |
| | 2-P11 load only what is placed | S | 3-P13 for the glow part | `districtWorld.js`, `kitBuildings.js`, `main.js`, `showroom.js`, `tokyoSigns.js`, `shopRooms.js` | Network list of a boot: no unused model |
| | 2-P10 Regent Street in English | M | 2-P12 | `regent.js`, `shopRooms.js`, `districtWorld.js` | New: a name on every shopfront; a picture |
| **3. Make room** | 2-P08 one geometry writer | L | | new module; `tokyo.js`, `tokyoTypes.js`, `regent.js`, `artKit.js` | New: same geometry by hash for 200 seeds |
| | 2-P05 a cheaper version per building | L | 2-P08, 3-P02 | the same, and `districtWorld.js` | `census.mjs`: worst ring 500,000 or less (761,942 today, counted) |
| **4. The look** | 2-P03 more kinds of front | M | 2-P01, 2-P05 | `tokyoTypes.js` | `census.mjs`: 10% equal neighbours or fewer (36% today, counted) |
| | 2-P06 real wall materials | L | 2-P05, 2-P08, 2-P12 | `tokyo.js`, `public/textures` | Day and wet night pictures; frame time on the owner's computer |
| | 2-P07 wear and small scenes | M | 2-P06 | `tokyo.js`, `tokyoLane.js`, `shopRooms.js`, `dressing.js` | `overlaps.mjs`; three close pictures |
| **5. Go in** | 2-P04 eight rooms | L | 2-P05 | `stores.js`, `storeDressing.js`, `districtWorld.js`, `main.js` | `tools/robot.mjs` in and out of each; 6 draws or fewer a room |

## What can go side by side
- **Step 1:** both.
- **Step 2, three lanes:** 2-P02 then 2-P09 (both change `billboards.js`); 2-P11; 2-P10. 2-P13 waits for the traffic work. 2-P11 and 2-P10 both touch `shopRooms.js` and
  `districtWorld.js`: merge 2-P11 first.
- **Step 3:** one lane. While 2-P08 runs, nobody else changes a building generator.
- **Step 4:** 2-P03 beside 2-P06; 2-P07 after them.
- **Step 5** beside step 4, in its own files, once 2-P05 is in.
- `districtWorld.js` is also slice 3's main file. Agree on one queue for it.

## What only a real graphics card can decide
- Whether 2-P06 fits the frame on Balanced; until then it stays behind High.
- How much 2-P05 and 2-P09 give back. Triangles and uploads can be counted here, milliseconds cannot.

## What only the owner can decide
Decided already (reported by the lead session, TRACKER.md): the crossings come back with the traffic and pedestrian work.

1. **Machiya and car parks.** They were left out on purpose after the owner's remark of 2026-09-24 about old buildings. Bring back, or delete
   the code? 2-P03 goes ahead without them; mansion and department store were always meant to stay.
2. **The old switches** `?oldtokyo` and `?notokyo`: may they go? 2-P08 is smaller if so.
3. **Which eight rooms** open first, and whether something can be bought or robbed in them.
4. **Download for materials:** 5 to 10 MB more (estimate), and which presets get it.
5. **How it looks.** Every step with a picture as its proof waits for that yes.
