# People

Builds `public/models/humans/` from MakeHuman's CC0 data. None of this runs in
the game; the results are committed.

## Sources (not in git; nothing here is MakeHuman code)

    git clone --depth 1 https://github.com/makehumancommunity/makehuman  SRC/mh
    curl -O http://archive.ubuntu.com/ubuntu/pool/universe/m/makehuman/makehuman-data_1.1.1-1_all.deb
    # sha256 881a79c3a6640e2ecc579093f6895d161fd902856504b123ef750e843f4304a7
    dpkg-deb -x makehuman-data_1.1.1-1_all.deb SRC/deb

The first has the base mesh, morph targets and rig; the second the clothes,
hair, skins, brows, lashes and eyes. Licences: `public/models/humans/LICENSE.txt`.

## Build

    pip install numpy scipy pillow mathutils
    python build.py --mh SRC/mh --mhdata SRC/deb --out WORK     # ~4 min; --no-ao for ~1
    node pack.mjs WORK                                          # LODs, humans.glb, skeleton.json
    ./textures.sh WORK                                          # KTX2; needs toktx 4.3
    node preview.mjs 'face-|people|pose|bust|lods|crowd'        # contact sheets

- `people.py`: who they are (morphs, clothes, hair, palettes). Start here.
- `rig.py`: 22 joints + 2 finger joints + 12 helper bones. Same arithmetic as
  `src/world/humanSkeleton.js`; change both or neither.
- `build.py`: morph, dress, bake AO, paint the atlas, undo the sculpt pose into
  the T-pose. `LOGOS` patches out the source's own logos and a shoe brand;
  `shoes05` is not used because it looks like a real brand.
- `pack.mjs`: first `close` fills pinholes in the skin and `tuck` moves skin (and trousers under a jacket)
  beneath the garment over it. Check with `preview.mjs OUT shoulders-`. Then, past the near LOD it deletes triangles no light reaches.
  Without that, linings and skin cut through the cloth as soon as it is coarse.
- `demo-clips.mjs`: hand-made poses for the sheets and tests, not game motion.
