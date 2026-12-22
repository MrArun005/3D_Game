#!/bin/sh
# atlas PNGs (build.py) -> public/models/humans/*.ktx2. Needs toktx (KTX-Software 4.3).
# usage: tools/humans/textures.sh <work dir>
set -e
out="$(dirname "$0")/../../public/models/humans"
toktx --t2 --encode etc1s --clevel 3 --qlevel "${Q:-190}" --genmipmap --assign_oetf srgb --target_type RGB "$out/humans_color.ktx2" "$1/atlas_color.png"
toktx --t2 --encode uastc --uastc_quality 1 --uastc_rdo_l "${L:-3}" --uastc_rdo_d 8192 --zcmp 19 --genmipmap --assign_oetf linear --target_type RGB "$out/humans_data.ktx2" "$1/atlas_data.png"
ls -l "$out"
