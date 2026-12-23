# Third-party content in Halstead Bay

Everything shipped must be free (CLAUDE.md). This is the ledger: every vendor
set under `public/`, its licence, and whether it may ship. Per-set details live
in the `LICENSE*` / `NOTICE.md` file beside each set; this file only has to be
right about the column "Ship?".

| Set | Path | Licence | Ship? |
| --- | --- | --- | --- |
| Kenney Car Kit 3.1 | `public/models/vendor/kenney/cars/` | CC0 1.0 (`LICENSE.txt`) | yes |
| Kenney City Kit Commercial 2.1 | `public/models/vendor/kenney/commercial/` | CC0 1.0 | yes |
| Kenney City Kit Suburban 2.0 | `public/models/vendor/kenney/suburban/` | CC0 1.0 | yes |
| Kenney City Kit Industrial | `public/models/vendor/kenney/industrial/` | CC0 1.0 | yes |
| Kenney Train Kit | `public/models/vendor/kenney/train/` | CC0 1.0 | yes |
| Quaternius Realistic Car Pack | `public/models/vendor/quaternius/cars/` | CC0 1.0 (`LICENSE.txt`) | yes |
| Quaternius Animated Men + Women | `public/models/characters/` | CC0 1.0 (`LICENSE-Quaternius.txt`) | yes |
| People (12 bodies, clothes, hair, atlas) | `public/models/humans/` | built from MakeHuman data, CC0 1.0. The 2016 package the clothes and hair came from has older AGPLv3 text headers; `LICENSE.txt` there says why CC0 applies and what was not checked | yes |
| Poly Haven `hidden_alley` set (27 models) | `public/models/vendor/polyhaven/` | CC0 1.0 (`NOTICE.md`); the GLBs are gitignored and nothing loads them yet | yes (unused) |
| Avatar wardrobe GLBs (male/female) | `public/models/avatar/` | derived from unlicensed Ready Player Me exports (`assets/source/avatar/vendor/NOTICE.md`: "Do not ship") | **no** -- dev fixtures; a licensed base mesh must replace them |
| three.js example characters (Soldier, Michelle, Xbot, RobotExpressive) | `public/models/lib/` | Mixamo-derived, bundled with three.js for its examples (`README.md` there); not loaded by `src/` | **no** -- download your own from mixamo.com before shipping |
| Metro train `train_ride.glb` | `public/models/metro/` | **licence unrecorded** | **do not ship** until recorded |
| CMU Graphics Lab Motion Capture Database, BVH conversion by B. Hahne (cgspeed) | `public/models/humans/motion.bin`, `motion.json` | free for research and commercial use, no restrictions (`LICENSE-motion.txt`); retargeted by `tools/humans-motion/` | yes, as part of the game; do not sell the motion data by itself |
| Authored kit (91 assets, 32 materials, textures) | `public/models/props`, `facade`, `public/textures/` | authored in-repo (`assets/source/`, `tools/`) | yes |

Code ported (not vendored): **ocean-drive** by StarKnightt,
https://github.com/StarKnightt/ocean-drive -- MIT, "Copyright (c) 2026
Prasenjit (StarKnightt)". Its ocean shading (`src/world/ocean.js`,
`src/world/surf.js`: lifted-reflection Fresnel, depth colour ramp, Beckmann
glitter with glints, lit foam, swash timing) was rebuilt as TSL in
`src/world/water.js`. Ship? yes; its MIT text is in `docs/licenses/ocean-drive-LICENSE.txt`.

Libraries: `three` (MIT), `trystero` (MIT); build tooling `vite`,
`@gltf-transform/*`, `meshoptimizer` (MIT) is not shipped.

## Removed

The eight Sketchfab car bodies (Corvettes, Camaros, a Monza, an F40, a 992 GT3 R),
their garage copies and three shop models left the repository on 2026-12-23: most were
non-commercial or had no licence written down, and all carried real makers' names. They
are still in the git history before that date. Everything drivable now is drawn in this
repository's own code, or CC0.

## Deploy

GitHub Pages (`.github/workflows/pages.yml`) deletes `avatar`, `lib` and `metro`
before it builds, and builds with `VITE_HOSTED=1`.
Every loader that reads them is guarded: `?me=8/9` keep the box
figure, `world/metro.js` has carriages of its own. Those three folders are for running the
game on your own machine and may not be passed on.
