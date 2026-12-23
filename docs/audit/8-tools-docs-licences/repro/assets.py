"""python3 docs/audit/8-tools-docs-licences/repro/assets.py [dist] : writes assets.csv.
Every binary or data file of the pinned commit that no reader was given falls in exactly one family, or this fails.
With a built Pages edition as `dist`, "in public build" is looked up there, file by file."""
import subprocess, re, csv, sys, os
SHA = 'a23e3a499d14946fe640531d6e19a2651a273ee8'
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sliced = {l for f in os.listdir('docs/audit/slices') for l in open('docs/audit/slices/' + f).read().split('\n') if l}
files = {}
for l in subprocess.check_output(['git', 'ls-tree', '-r', '-l', '-z', SHA]).decode().split('\0'):
    if l:
        m, p = l.split('\t')
        if p not in sliced: files[p] = int(m.split()[3])
own = 'this repository'
F = [  # family, pattern, source, licence as the files say, evidence
 ('AI concept pictures', r'assets/art/', 'image generator by Google', 'none recorded', 'C2PA record in all 11: "Created by Google Generative AI"'),
 ('Game models exported for other uses', r'assets/models/', own + ': tools/export-game-models.mjs', 'the project licence', 'generator record glTF-Transform; script present'),
 ('Pictures of our own assets', r'assets/renders/', own + ': renders of the kit and avatars', 'the project licence; avatar pictures show unlicensed models', 'file names; not each opened'),
 ('Avatar source models', r'assets/source/avatar/', 'Ready Player Me exports', 'NONE ("no licence grant")', 'assets/source/avatar/vendor/NOTICE.md:11'),
 ('Generated character sources (8)', r'assets/source/characters/(civ_|officer)', own + ': tools/characters.mjs and tools/blender/build.py', 'the project licence', 'npm run genchar rewrites all of them'),
 ('Hero character source', r'assets/source/characters/hero/', 'tools/blender/improvise_hero.py: navy_jacket.glb + civilian_man.glb', 'CC-BY-4.0 part + CC0 part; not recorded', 'improvise_hero.py:26 and :33; which parts ended up in this file was not traced'),
 ('Facades made in Blender (source)', r'assets/source/facade/(bay_modern|ground_lobby)/', own + ': tools/blender/build_sexy_facades.py', 'the project licence', 'glTF record says Blender 5.2.40'),
 ('Street kit sources', r'assets/source/(props|facade)/', own + ': tools/genkit.mjs', 'the project licence', 'npm run genkit writes them'),
 ('Kenney kits (source): blocky characters', r'assets/source/vendor/kenney/blocky-characters/', 'kenney.nl', 'CC0', 'License.txt in the folder; no ledger row'),
 ('Kenney kits (source): roads', r'assets/source/vendor/kenney/kenney_city-kit-roads/', 'kenney.nl', 'CC0', 'License.txt in the folder; no ledger row'),
 ('Kenney kits (source): cars, commercial, industrial, suburban, train', r'assets/source/vendor/kenney/', 'kenney.nl', 'CC0', 'License.txt in each folder'),
 ('Quaternius cars (source)', r'assets/source/vendor/quaternius/', 'quaternius.com', 'CC0', 'License.txt in the folder'),
 ('Pictures and videos of the game', r'docs/(media|shots|shots-2026-09-23|kesar-pass)', own + ': game captures, map drawings, one QR code', 'the project licence; old ones may show removed cars', '131 stills in docs and docs/media looked at as small pictures; docs/shots by name; 4 videos have no sound track'),
 ('Package lock file', r'package-lock\.json$', 'npm', 'data', 'generated'),
 ('City plan, second copy', r'halstead-bay\.district\.json$', own, 'the project licence', 'same bytes as the one in public/; nothing reads it'),
 ('City plan', r'public/halstead-bay\.district\.json$', own, 'the project licence', 'CLAUDE.md: hand-planned; THIRD_PARTY.md has no row'),
 ('Basis Universal decoder', r'public/basis/', 'Binomial, copied from three', 'Apache-2.0', 'node_modules/three/examples/jsm/libs/basis/README.md:45; no licence text ships beside it'),
 ('Loading pictures', r'public/boot/', 'splash.jpg from assets/art/splash_screen.jpg (AI); splash-phone.jpg not traced', 'none recorded', 'same size as the source and mean difference 5 of 255'),
 ('Barlow Condensed font', r'public/fonts/', 'The Barlow Project Authors', 'OFL 1.1', 'public/fonts/OFL.txt; no ledger row'),
 ('App icons', r'public/icons/', 'assets/art/app_icon.jpg (AI), says CLAUDE.md', 'none recorded', 'CLAUDE.md, note "Installable"; not compared'),
 ('Avatar wardrobe models', r'public/models/avatar/', 'made by tools/avatar from the Ready Player Me exports', 'NONE', 'THIRD_PARTY.md:19'),
 ('Buildings with a script', r'public/models/buildings/(tokyo_neon|riviera_corner|boutique|cafe_arcade|belle_epoque)', own + ': tools/blender*', 'the project licence', 'scripts present; not run here'),
 ('Buildings without script or source', r'public/models/buildings/', 'UNKNOWN: Blender 5.2.40, no author', 'none recorded', 'no generator found by name in tools or assets/source'),
 ('Cowboy and navy jacket', r'public/models/characters/(cowboy|navy_jacket)\.glb', 'restore50, Sketchfab', 'CC-BY-4.0 (credit needed); ledger wrongly says CC0', 'asset.extras inside each file'),
 ('Quaternius people', r'public/models/characters/', 'quaternius.com; street/ are lighter copies', 'CC0', 'LICENSE-Quaternius.txt names the six; that street/ comes from them is by name'),
 ('Facades made in Blender', r'public/models/facade/(bay_modern|ground_lobby)', own + ': tools/blender/build_sexy_facades.py', 'the project licence', 'script present; not run here'),
 ('Street kit facades', r'public/models/facade/', own + ': genkit + ingest', 'the project licence', 'sources in assets/source/facade'),
 ('Garage display cars', r'public/models/garage/', own + ': tools/showroom-cars.mjs', 'the project licence', 'script rebuilds them'),
 ('People: motion clips', r'public/models/humans/motion\.', 'CMU Graphics Lab Motion Capture Database', 'free use with acknowledgment, as LICENSE-motion.txt reports it', 'LICENSE-motion.txt:20: page itself not opened'),
 ('People: bodies, clothes, atlases', r'public/models/humans/', 'MakeHuman and its community packages', 'CC0; AGPL headers in the clothes package left as a question', 'LICENSE.txt:12-17'),
 ('Asset manifest', r'public/models/manifest\.json$', own + ': tools/ingest.mjs', 'the project licence', 'generated'),
 ('Metro train', r'public/models/metro/', 'Desant_Art, Sketchfab', 'CC-BY-4.0 (credit needed); ledger says unrecorded', 'asset.extras inside the file; live on Vercel and Workers'),
 ('Promenade props without script or source', r'public/models/props/(cafe_terrace_set|double_lantern_lamp|moored_motor_yacht|stone_balustrade_section)\.', 'UNKNOWN: Blender 5.2.40, no author', 'none recorded', 'no generator found by name in tools or assets/source'),
 ('Promenade props and old tree with a script', r'public/models/props/(planter_trough|square_cafe|tree_broadleaf)', own + ': tools/blender', 'the project licence', 'build_riviera_props.py and build_10_masterpiece_trees.py:661'),
 ('Street kit props', r'public/models/props/', own + ': genkit + ingest', 'the project licence', 'sources in assets/source/props (shrub_blockout has none left)'),
 ('Forest leaf pictures', r'public/models/vegetation/forest/.*png$', 'ez-tree', 'MIT', 'EZ-TREE-LICENSE.txt and NOTICE.md there; no ledger row'),
 ('Forest tree models', r'public/models/vegetation/forest/', own + ': tools/bake-forest.mjs', 'the project licence', 'script gives the same files again'),
 ('Older tree models', r'public/models/vegetation/', own + ': tools/blender/build_10_masterpiece_trees.py', 'the project licence', 'script present; not run here'),
 ('Kenney kits: cars, commercial, industrial, suburban, train', r'public/models/vendor/kenney/', 'kenney.nl', 'CC0', 'LICENSE.txt in each folder'),
 ('Quaternius cars', r'public/models/vendor/quaternius/', 'quaternius.com', 'CC0', 'LICENSE.txt in the folder'),
 ('Link preview card', r'public/share/', 'not recorded', 'none recorded', 'added in 967387f with the README pictures; no origin record in the file'),
 ('Mountain terrain', r'public/terrain/', 'Mapzen Terrain Tiles and their public sources', 'attribution asked for', 'public/terrain/NOTICE.md:4; no ledger row; no credit in the game'),
 ('Skin and cloth pictures of the ?person figure', r'public/textures/human/', 'xAI Grok Imagine', 'none recorded', 'C2PA record in all 6: Grok Imagine, trainedAlgorithmicMedia'),
 ('Ultra textures', r'public/textures/ultra/', own + ': tools/ultra-textures.py', 'the project licence', 'script present; packing needs toktx'),
 ('Library textures, KTX2', r'public/textures/ktx2/', own + ': tools/ktx2-textures.mjs from the PNGs', 'the project licence', 'same names as the PNGs'),
 ('Library textures, PNG', r'public/textures/', own + ': tools/materials.mjs, asphalt-textures.py, city-textures.py', 'the project licence', 'scripts present; 33 materials'),
]
dist = sys.argv[1] if len(sys.argv) > 1 else None
got = {f[0]: [] for f in F}
for p in files:
    for f in F:
        if re.match(f[1], p): got[f[0]].append(p); break
    else: sys.exit('no family: ' + p)
with open(here + '/assets.csv', 'w', newline='') as o:
    w = csv.writer(o, lineterminator='\n'); w.writerow(['family', 'path pattern', 'files', 'bytes', 'source', 'licence', 'in the public build', 'evidence'])
    for f in F:
        L = got[f[0]]
        if not L: sys.exit('empty family: ' + f[0])
        n = sum(p.startswith('public/') and (not dist or os.path.exists(os.path.join(dist, p[7:]))) for p in L)
        w.writerow([f[0], f[1], len(L), sum(files[p] for p in L), f[2], f[3], 'yes' if n == len(L) else 'no' if n == 0 else f'partly ({n} of {len(L)})', f[4]])
print(len(files), 'files,', sum(files.values()), 'bytes,', len(F), 'families')
