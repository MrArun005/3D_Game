# Plan for batch 2: startup waste, duplicate loading, texture memory

On paper only; no game code exists for it. The owner's terms (24 December 2026, by way of the lead): today's budgets stay until real devices justify a change; the 19 MB of unnecessary startup downloads, the duplicate loading and the excess texture memory go, **without lower visual quality**.
Figures are counted or measured with a software renderer unless marked *estimate*. No frame rate is claimed anywhere.

## What "the picture is unchanged" means here
1. **Geometry:** the same arrays, byte for byte.
2. **Textures:** `scripts/twins.mjs` compares every texel with the picture it replaces. Pass: at least 40 dB, and for normals 95% of texels within 3 degrees. These limits are my proposal, for the checker to accept.
3. **The game:** the same nine spots (spawn, Regent Street, the eight places of session 9) at a held clock and seed, day and night, before and after, drawn in full by the software renderer. Today against today is taken first, to know the noise; after must not differ by more. Someone who did not write the change looks at the pairs.
4. A task that fails any of these is not merged by loosening the limit.

## A warning about the obvious fix
Sharing KTX2 on computers (14-P02, 3-P08) saves 9.8 MB, but **some KTX2 files are worse than the PNGs that computers see today**. Measured, `raw/twins.json`:

| Set | Colour | Normals, 95% within | |
|---|---|---|---|
| bark | 45 dB | **16 degrees** (27 dB) | encode again |
| brick_red | **35 dB** | **8 degrees** | encode again |
| asphalt | **38 dB** | **5 degrees** | encode again: it is the road |
| grass (colour only is used) | **39.7 dB** | not loaded | encode again |
| kerb_stone | 40 dB | **3.5 degrees** | encode again |
| pavement, galvanised, precast, painted metal, bare timber, plaster | 41 to 46 dB | 0.7 to 2.7 degrees | good enough as they are |

So the files are made better first (S2), and only then shared (S3). My prototype skipped this; the two pictures in `shots/` looked alike to me, but they show one spot.

## The tasks, in order

| | Task | Files | Needs | Saves | Size |
|---|---|---|---|---|---|
| S0 | **The measure.** Turn `boot.mjs`, `analyse.mjs` and session 9's counters into one check: bytes by kind, files fetched twice, textures held, for Balanced, High and a phone *with touch*. Take the "before" pictures | `tools/` (new file), a test | T1, T3 | nothing; it proves the rest | M |
| S1 | **Regent Street is built, not fetched.** No `CityPack` at boot; the chunk builder uses its generator, which already is the fallback, in the existing geometry worker | `src/main.js:283-287`, `src/world/cityPack.js`, `src/world/districtWorld.js:684,2228`, `src/world/geometryWorker.js`, `tools/bake-city.mjs`, `pages.yml` | T2, T8 (same files) | 9.0 MB of the download, 11.3 of storage, every preset | M |
| S2 | **Better KTX2 for five sets**: brick_red, asphalt, grass, bark, kerb_stone. Colour as UASTC, normals at a higher quality setting | `tools/ktx2-textures.mjs`, `public/textures/ktx2/` (about 9 files) | S0 | costs about 1 MB (*estimate*) | S |
| S3 | **One copy of each surface on computers.** Share the KTX2 loader on every device; the army base uses `loadTexture` too. One texture object for a set where the repeat is the same | `src/main.js:413`, `src/core/pbrTexture.js`, `src/world/militaryBase.js:614` | S2, T5 | 6.7 MB at the spawn on Balanced, 8.0 on High, 9.8 after driving; 27 MB of texture memory | S |
| S4 | **One colour map for the far buildings**, loaded once and handed to all | `src/world/kitBuildings.js:38-160` | S0 | up to 39 requests, 0.4 MB | S |
| S5 | **Which painted sheets are ever seen?** Count, for each of the 91 (134 on High), whether anything on screen wears it at the nine spots. Report only | none | S0 | decides S6 | S |
| S6 | **Paint a sheet when something first wears it**, not at boot; free it with its last chunk. Same painter, same pixels | `src/world/facades.js` and the painters S5 names | S5, T2 | unknown until S5; no loss by construction | M |
| S7 | **Compress the big sheets at build time**: the five of 2048 wide and tall (124 MB) first. UASTC, checked by the 40 dB rule; a sheet with small letters that fails stays as it is | `shopRooms.js`, `tokyoSigns.js`, `streetArt.js`, probably `railLook.js` (S5 confirms), a new tool, `public/textures/` | S6 | about 93 MB of 124 (*estimate*). Costs download, about 15 MB at UASTC (*estimate*) | L |
| S8 | **Ultra keeps one copy** of a set for the kit, the walls and the road | `src/world/ultraTextures.js:88` | S3 | 221 MB on Ultra | S |

**Order of merging:** S0, S1, S2, S3, S4, S5, then S6 and S8, then S7. S1 and S2 can be written side by side. T5 (one cache) must be in first: without it returning players keep the old files and never see any of this.

**After S1 to S4:** 38.0 MB becomes about 23 on Balanced, 39.4 about 23 on High, 31.2 about 22 on a phone (*estimates* from the counts; 1 MB for S2 included). That is under the 25 MB budget as it stands.
**Texture memory:** 490 MB becomes 463 after S3 (measured in the prototype). High needs S6 and S7 to come from 706 to under 512; whether they are enough is not known before S5.

## What each task must show
- **S1:** a test builds all 24 cells both ways and compares every array, lamp and box; no request under `city/`; the longest time on the main thread no worse than today. The generator took 317 ms for all, 95 ms for the worst cell, in node; a phone may need four times that (*estimate*), hence the worker. If the worker cannot be made to work, S1 stops and the lead decides.
- **S2:** `twins.mjs` passes for the sets that computers will share. Test: the limit is checked for those files.
- **S3:** no PNG is asked for when a KTX2 twin exists, on Balanced, High and a phone; the road, a brick wall and a tree trunk compared close up, wet and dry. Failing KTX2 support still falls back to the PNG: tested.
- **S4:** two requests at most; far buildings identical in the pictures.
- **S6:** at each of the nine spots every sheet in use is there before its chunk is shown; no new hitch while driving (session 9's frame script, before and after); memory returns to within 5% after leaving a place and coming back.
- **S7:** each sheet passes the limit; signs and shop fronts compared by a second person at reading distance.
- **S8:** Ultra's textures counted before and after; pictures of the ten sets.

## Traps, from what was tried
- S7 trades memory for download. It fits only because S1 to S4 come first, and only if the sheets are fetched when a district needs them. On the 25 MB as it stands all five at the start do not fit.
- A texture that is replaced while drawn needs `dispose()`, then the new data, and on WebGPU a new recording of every chunk bundle that wears it, clones included (`raw/swap-test.json`; the clones were added by session 1). Never tried in the whole game on WebGPU. S3 and S6 should fill a texture before anything wears it and avoid this.
- `loadTexture` gives back an empty texture until the file is in. S3 must not let a road be seen before that; today's PNG has the same gap.

## Left out on purpose
- **Small textures first, sharp ones later** (14-P03): the shorter wait is real (10 s on simulated 4G), but for some seconds surfaces are softer. That is lower quality for a moment, so it needs its own yes.
- **People and mountains after the first frame** (14-P04), district packs, quality packs, a second host: later, with real devices measured.
- **New budgets:** withdrawn. The table in REPORT.md stays as background.
