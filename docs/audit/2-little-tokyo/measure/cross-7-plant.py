"""Plants the faults of cross-7-tests.json in scratch copies. Never run it on the repository itself.
  git archive a23e3a4 | tar -x -C X/A ; the same into X/B and X/D ; link node_modules into each
  python3 cross-7-plant.py X ; then npm test in A and B (both stay green), and a hosted build of D for the two browser checks."""
import os, re, sys
X = sys.argv[1]
def edit(p, pairs):
    s = open(p).read()
    for a, b in pairs:
        assert a in s, (p, a); s = s.replace(a, b, 1)
    os.path.exists(p) and os.unlink(p); open(p, 'w').write(s)
# A: no crowd, no chase camera, no HUD, no walking
edit(X + '/A/src/main.js', [("  if (crowd) crowd.update(", "  if (false) crowd.update("),
  ("targetVehicle.camera ? targetVehicle.camera(chase, dt) : chase.update(targetVehicle, dt);", "0;"),
  ("  hud.update(currentVehicle, traffic, mission, net, heli);", ""), ("    onFoot.update(hands.busy", "    if (false) onFoot.update(hands.busy")])
# B: nine saves are written under a wrong name
for d, _, fs in os.walk(X + '/B/src'):
    for f in fs:
        p = d + '/' + f; s = t = open(p).read()
        for k in ['hb.arsenal', 'hb.jobs', 'hb.tune_stage', 'hb.look', 'hb.has_nos', 'hb.best', 'halstead_safehouses', 'halstead_reputation', 'hb.clock']:
            t = re.sub(r"(setItem\(\s*['\"])" + re.escape(k) + r"(['\"])", r"\1lost." + k + r"\2", t)
        if t != s: os.unlink(p); open(p, 'w').write(t)
# D: every frame stops at once
edit(X + '/D/src/main.js', [("function frameBody() {", "function frameBody() { return;")])
