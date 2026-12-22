# People's motion

`build.py` turns motion capture into `public/models/humans/motion.{json,bin}`,
which `src/game/humanMotion.js` plays. `test/humanMotion.test.js` measures it.

    python3 tools/humans-motion/build.py --cache /tmp/cmu          # ~10 s once downloaded
    python3 tools/humans-motion/build.py --cache /tmp/cmu --only walk --strips /tmp/strips
    MOTION_REPORT=1 node --test test/humanMotion.test.js           # prints the numbers

- `clips.json`: which take, which frames (30 fps), and per-clip settings.
- `sources.json`: sha256 of every download; `--lock` rewrites it after adding a take.
- `rig.py`: the 22 joints, the reference body, BVH reading, retarget.
- `clean.py`: ankle and floor calibration, contacts, foot lock, hinge knees, arm clearance.
- `draw.py`: capsule filmstrips.

Method, in order: retarget (limb bones by direction, the rest from the T-pose);
level the feet; pick the best-closing stride and warp it so the left foot
strikes at phase 0 and the right at exactly 0.5; remove forward travel; pin each
planted foot and solve the leg; raise the pelvis where an actor's markers read
as bent knees (`tall`); quantise.

Joint rotations are relative to a T-pose whose local rotations are all identity
(+X forward, Y up, left at -Z). `hips` is in rest hip heights. In the JSON,
`rot`, `hips` and `root` are offsets into motion.bin counted in int16s.

The reference body in `rig.py` is the average of the game's bodies. If their leg
proportions change much, update it and rebuild, or their feet will slide.
