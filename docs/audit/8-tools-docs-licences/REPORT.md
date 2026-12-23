# Tools, documents and licences

Audited: `main` at a23e3a4. I am not a lawyer: this says what the files say.
With it: `findings.json`, `proposals.json`, `files.csv`, `assets.csv` (1,848 files in 46 families, none left over), `downloads.csv`, `LICENCE-OPTIONS.md`, and `repro/`.

## How this part works

- **Making assets.** `genkit` writes the street kit from code into `assets/source`, `ingest` packs that into `public/models` and `manifest.json`. `materials.mjs` and three Python scripts draw textures; `ktx2-textures` and `ultra-ktx2` pack them. People come from MakeHuman and CMU motion data (`tools/humans*`), garage cars from `showroom-cars`, and some buildings and trees from Blender.
- **The build** depends on three tools only: `bake-city`, `offline-list` and Vite's own config. Everything else is run by hand and its output is committed.
- **Checking.** `npm test` (1,173 pass), and by hand: `inspect`, `robot`, `sense/*`, `sim/*`, `smoke-boot`, `webgpu-check`.
- **Publishing.** Every push to `main` builds GitHub Pages. Vercel and Cloudflare Workers also serve the game.

## The five things that matter most

1. **A model marked "do not ship" is public** on Vercel and Workers: `train_ride.glb` (8-01). The file itself says CC-BY-4.0 by Desant_Art; the ledger says the licence is unrecorded.
2. **Two more CC-BY characters are published on all three sites as Quaternius CC0**: `cowboy.glb` and `navy_jacket.glb`, both by restore50, with no credit (8-02).
3. **The public repository hands out avatar files with no licence** (42 MB: 8-03). The sites do not.
4. **The first load is 50 MB against a budget of 25**, and 8 MB of it is textures fetched twice (8-07, 8-08). `BUDGETS.md` says about 7.
5. **`npm run ingest`, the documented way to add an asset, removes 42 models from the game** and still writes the manifest (8-09).

## Licences by family

"Public" is the GitHub Pages build; the other two sites add the train.

| Family | Public | Source and licence, as the files say | In the ledger |
|---|---|---|---|
| Kenney cars, commercial, industrial, suburban, train | yes | CC0, licence files present | yes |
| Kenney blocky characters, roads (`assets/`) | no | CC0, licence files present | no |
| Quaternius cars, six `civilian_*` characters | yes | CC0, licence files present | yes |
| `cowboy`, `navy_jacket` | yes | CC-BY-4.0, restore50, Sketchfab (inside the file) | wrong: CC0 |
| `metro/train_ride` | no; yes on two sites | CC-BY-4.0, Desant_Art, Sketchfab (inside the file) | wrong: unrecorded |
| Avatars and their two sources | repository only | no licence (their own NOTICE) | yes, "no" |
| People (`models/humans`) | yes | MakeHuman CC0; clothes headers say AGPL, question left open | yes |
| Motion clips | yes | CMU, free use with acknowledgment; page not opened | yes |
| Street kit: props, facades | yes | made in this repository | yes, counts old |
| 25 buildings, 10 trees, 6 props | yes | Blender; 21 have no script or source here | no |
| Garage cars | yes | made from this repository's code | no |
| Forest leaf pictures | yes | ez-tree, MIT, notice present | no |
| Library and Ultra textures | yes | drawn by scripts here | yes / no |
| `textures/human` (6) | yes | AI-made: xAI Grok Imagine (record inside) | no |
| Loading picture, icons, share card | yes | splash from an AI-made Google picture; icons cut from another, per CLAUDE.md; share card unknown | no |
| `assets/art` (11) | no | "Created by Google Generative AI" (record inside) | no |
| Terrain | yes | Mapzen and its sources; attribution asked for | no |
| Barlow font, Strada, Basis decoder | yes | OFL, MIT; no licence text beside the Basis decoder | no |

**What nobody can account for from the repository:** who made 21 models (17 buildings, four props; 8-13), and which terms cover the AI pictures (8-05).

**The project's own licence** is unsettled (8-22): MIT in two places, UNLICENSED in a third, and a second person wrote 438 of 831 commits with no terms written down. The audit lead's note has the origin of LICENSE wrong: it came in b330d09 under the owner's git name, not from a Claude session in 784561a. The choices are in `LICENCE-OPTIONS.md`.

**History:** 257 deleted binary paths are still there, including the removed Sketchfab cars and shop models (8-20).

## Download, measured

For session 14. Bytes are **counted**, on the Pages build with an empty cache in a **software renderer** on WebGL. MB on the wire when the loading card goes; every folder is in `downloads.csv`.

| | Requests | MB |
|---|---|---|
| Computer, default | 289 | 50.1 |
| Phone size with touch | 251 | 41.8 |
| Ultra (a minimum: the card had not gone when I stopped it) | 244 | 185.6 |

- Computer by type (people's atlases count as KTX2): KTX2 13.4, models 12.6, baked city 11.3, pictures 10.0, JavaScript 1.2, the rest 1.5.
- By folder: city 11.3, KTX2 9.8, PNG 8.0, people 5.7, Kenney 4.8, trees 4.1, buildings 1.6, terrain 1.4, code 1.2.
- `textures/*.png` is 31 requests on a computer and 1 on a phone: that is 8-08. The lead's log quotes 23 files and 6.2 MB from a code comment; the count is 30 files with a twin, 8.03 MB.
- The build on disk is 249 MB, 151 of it Ultra. SAVE OFFLINE is 74.8 MB.
- Booting took minutes here, so on a fast machine some of the 50 MB may arrive after the card. Standing at the spawn still needs all of it.
- No frame rates were taken.

## Tools

| State | Which |
|---|---|
| Run and pass | build, `bake-*`, `genkit`, `genchar`, `showroom-cars`, `optimise-glb`, `avatar/scan`, `car-table`, `inspect`, `robot`, `sim/*`, `sense/*` |
| Fail | `ingest` (8-09), `ingest:check` (8-12), `gentex` (8-11), `avatar/build` (8-15) |
| Run but mislead | `inspect` always exits 0 (8-30); `inspect_riviera_frontage` prints fixed PASS lines (8-31); `genkit` undoes two Blender facades (8-17) |
| One computer only | seven Blender scripts (8-14); `record-tour` (Mac) |
| Dead | hero scripts, `check_signal`, `check_gantry*`, prototypes |

**Can the assets be rebuilt?** The coded kit, crowd sheet, forest and garage: yes. The older texture library: not safely. 21 models: no.

## Documents

- **Trust:** README, the REF- pages, SENSES, LOOKS, `tools/humans*/README`.
- **Partly wrong:** CLAUDE.md (8-26), BUDGETS (8-25), PIPELINE, ROADMAP, engineering, STORY (8-27), both briefs (8-28), PEOPLE and VISION (8-24), THIRD_PARTY (8-01, 8-02, 8-06).
- **History, and overlapping:** two reviews, the buildings plan, the felt-GTA plan, the play-test list, the 2026-09-11 brief, TASKS (8-29).

## Against the directive

| Line | State |
|---|---|
| Original or appropriately licensed assets | Not met: 8-01, 8-02, 8-03 |
| Asset licences verified (release gate) | Not met: no complete ledger, no credits (8-04, 8-06) |
| Initial download within 25 MB | Not met: 50 |
| Ultra download and duplicated textures | Ultra adds at least 136 MB with no size on the button (8-23); 30 maps held twice (8-08) |
| No budget raises | None found; but the check that should enforce them fails (8-12) |

## Where the directive or the notes are wrong

- The directive speaks of static faces. Mouths move when somebody near you talks; expressions and fingers are missing.
- CLAUDE.md says "`main` deploys itself" as if there were one site. There are three.
- CLAUDE.md says KTX2 is not made, 536 tests, and that `inspect` crashes on `SHOPPERS`. All three are out of date.
- THIRD_PARTY.md says everything from Sketchfab was removed. Three files remain.

## Secrets

A pattern search of the tree found no keys, tokens or passwords, and no `.env` or key files in the tree or among names in the history. The contents of old commits were not searched. Seven Blender scripts show a private folder path (8-14).

## What could not be checked

- **Licence pages:** the Sketchfab, CMU and MakeHuman pages were not opened. The records inside the files are the only evidence.
- **KTX2 packing and Blender scripts:** `toktx` and Blender are not on this machine.
- **What triggers the Vercel and Workers sites:** not visible from the repository.
- **WebGPU:** all loads were measured on WebGL.
- **Whether the five changed garage cars look different** (8-18): pictures not compared.
- **Reading:** 26 files were skimmed, most of them Blender and measuring scripts and the two prototypes. The minified decoder was not read.
