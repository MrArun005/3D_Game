#!/usr/bin/env python3
"""Motion capture -> public/models/humans/motion.{json,bin}.

  python3 tools/humans-motion/build.py [--cache DIR] [--only name,name] [--strips DIR] [--lock]

Needs numpy (and Pillow for --strips). Takes and frame ranges are in clips.json; every
downloaded file is checked against sources.json (sha256). --lock rewrites that file.
See README.md beside this for the method.
"""
import argparse, hashlib, json, os, sys, urllib.request
import numpy as np
import rig
from rig import *
from clean import *

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE))
COMMIT = '09a07f54f3bbb58797325f009282d0b2048a2871'
BASE = f'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/{COMMIT}/data'

# These subjects were captured at 60 Hz although the files say 120: at 120 they walk at 2.4 m/s
# with a 0.57 s stride and sit down in half a second.
HALF_RATE = {'93', '141', '143'}


def fetch(take, cache, sums, lock):
    path = os.path.join(cache, take + '.bvh')
    if not os.path.exists(path):
        os.makedirs(cache, exist_ok=True)
        subject = int(take.split('_')[0])
        with urllib.request.urlopen(f'{BASE}/{subject:03d}/{take}.bvh') as r: data = r.read()
        with open(path, 'wb') as f: f.write(data)
    h = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    if lock: sums[take] = h
    elif sums.get(take) != h: sys.exit(f'{take}.bvh: checksum {h} is not the one in sources.json')
    return path


def load(c, a):
    t = retarget(fetch(c['take'], a.cache, a.sums, a.lock))
    R, hips = t['R'], t['hips']
    if c['take'].split('_')[0] in HALF_RATE:
        k = np.arange(2 * len(R) - 1) / 2; q = np.minimum(k.astype(int), len(R) - 2); f = k - q
        R = qslerp(R[q], R[q + 1], f[:, None] * np.ones(22)); hips = hips[q] * (1 - f)[:, None] + hips[q + 1] * f[:, None]
    lo, hi = (int(v * 4) for v in c.get('range', [0, len(R) / 4])); hi = min(hi, len(R))
    if c.get('mirror'): R, hips = mirror(R, hips)
    R, mended = mend_ankles(R)
    # calibrate feet and floor on the whole usable take, not only on the cut
    use = np.linalg.norm(np.gradient(hips, axis=0), axis=1) < .15
    use &= np.abs(hips[:, 1] - np.median(hips[:, 1])) < 1.6
    first = int(np.argmax(use)); R, hips = R[first:], hips[first:]; lo = max(0, lo - first); hi = min(hi - first, len(R))
    R, hips, zero = level_feet(R, hips, c.get('stairs', False))
    if 'floor' in c: hips = hips - np.array([0, c['floor'], 0])
    head = None
    if 'head' in c: R, head = head_level(R, c['head'])
    R = tidy_joints(R, hips)
    # trust the capture but not its single-frame noise
    R = gauss_q(R, c.get('smooth', 1.5)); hips = gauss(hips, c.get('smooth', 1.5))
    if 'lean' in c:                          # a constant trunk tilt some takes carry; + leans back
        q = qaxis([0., 0, 1], np.radians(np.array(c['lean'])))
        hd = qaxis(UP, qyaw(R[:, 0])); q = qmul(hd, qmul(q[None], qinv(hd)))
        for n, k in (('Spine', .5), ('Spine1', 1), ('Spine2', 1), ('Neck', 1), ('Head', .3), *[(s + p, 1) for s in SIDES for p in ('Shoulder', 'Arm', 'ForeArm', 'Hand')]):
            R[:, J[n]] = qmul(qexp(qlog(q) * k), R[:, J[n]])
    return R, hips, lo, hi, dict(zero=zero, head=head, mended=mended, metres=t['metres'])


def strikes(P, dirv, s, minT):
    """Foot strikes the way gait labs do it (Zeni 2008): the foot furthest ahead of the pelvis along the travel."""
    d = gauss((P[:, J[s + 'Foot']] - P[:, 0]) @ dirv, 4)
    c = [i for i in range(6, len(d) - 6) if d[i] == d[max(0, i - minT // 2):i + minT // 2 + 1].max()]
    return c, d


def gait(c, a):
    """The best single stride (two steps) of a take, as a loop with constant speed removed."""
    R0, h0, lo, hi, info = load(c, a); P, _ = fk(h0, to_local(R0))
    minT = int(FPS * c.get('minStride', .5)); maxT = int(FPS * c.get('maxStride', 1.7))
    best = None; F = feature(P, R0)
    half = c.get('half', False)               # fast runs cross the capture volume in one step: use that step and its mirror image
    if half:
        minT //= 2; maxT //= 2
        Rm, hm = mirror(R0, h0); Pm, _ = fk(hm, to_local(Rm)); Fm = feature(Pm, Rm)
    else: Fm = F
    vel = np.gradient(gauss(h0, 30), 1 / FPS, axis=0)
    weight = np.ones(22); weight[[J['LeftHand'], J['RightHand']]] = .5
    yaw0 = gauss(np.unwrap(qyaw(R0[:, 0]))[:, None], 20)[:, 0]
    ahead = np.radians({'travel': 0, 'back': 180, 'left': 90, 'right': -90}[c.get('face', 'travel')])
    for i in range(lo, hi - minT):
        # candidates: left strikes only
        v = vel[i] * [1, 0, 1]; sp = np.linalg.norm(v)
        if sp < .15: continue
        off = yaw0[i] - np.arctan2(-v[2], v[0]) + ahead
        if np.cos(off) < .75: continue        # the take also walks the other way
        r = 12 if half else minT // 2
        w = slice(max(0, i - r), i + r + 1)
        d = (P[w, J['LeftFoot']] - P[w, 0]) @ (v / sp)
        if np.argmax(d) != i - w.start or i < 6: continue
        for T in range(minT, min(maxT, hi - 1 - i)):
            j = i + T
            e = np.sqrt((np.sum((F[i] - Fm[j]) ** 2, -1) * weight).mean())
            if e > c.get('close', .1): continue
            ev = np.sqrt(np.sum(((F[i + 1] - F[i - 1]) - (Fm[j + 1] - Fm[j - 1])) ** 2, -1).mean()) * FPS / 2
            dv = np.linalg.norm(vel[i] - vel[j]); u = vel[j] * [1, 0, 1]
            bend = np.arccos(np.clip(u @ v / sp / max(np.linalg.norm(u), 1e-3), -1, 1))
            cost = e + .03 * ev + .05 * dv + .15 * bend
            if best is not None and cost >= best[0]: continue
            if not half:                      # a limp is a fault here, unless the style asks for one
                rf = np.argmax((P[i:j, J['RightFoot']] - P[i:j, 0]) @ (v / sp)) / T
                cost += .4 * max(0, abs(rf - .5) - .02)
            if best is None or cost < best[0]: best = (cost, i, T, e, bend)
    if best is None: sys.exit(c['name'] + ': no closed stride found')
    cost, i, T, e, bend = best
    R, h = R0[i:i + T + 1].copy(), h0[i:i + T + 1].copy()
    trav = h[-1] - h[0]
    face = c.get('face', 'travel')            # which way +X points: along the travel, or along the pelvis
    heading = np.arctan2(-trav[2], trav[0]) + np.radians({'travel': 0, 'back': 180, 'left': -90, 'right': 90}[face])
    R, h = turn(R, h, -heading); h -= [h[0, 0], 0, h[0, 2]]
    if half:
        x = np.linspace(0, 1, T + 1)
        Ra, ha = mirror(R, h)
        err = qlog(qmul(Ra[0], qinv(R[-1]))); R = qnorm(qmul(qexp(err[None] * x[:, None, None]), R))
        h = h + np.outer(x, [0, ha[0, 1] - h[-1, 1], 0]); step = h[-1] - h[0]
        h[:, 2] -= x * step[2] + h[:, 2].mean() - step[2] / 2
        Ra, ha = mirror(R, h); h = h + np.outer(x, [0, 0, ha[0, 2] - h[-1, 2]]); Ra, ha = mirror(R, h)
        R = np.concatenate([R[:-1], Ra]); h = np.concatenate([h[:-1], ha + [step[0], 0, 0]]); T *= 2
    # close the loop: spread the leftover over the whole stride
    x = np.linspace(0, 1, T + 1)
    err = qlog(qmul(R[0], qinv(R[-1]))); R = qnorm(qmul(qexp(err[None] * (x - .5)[:, None, None]), R))
    D = h[-1] - h[0]; D[1] = 0 if not c.get('stairs') else D[1]
    lat = 2 if face in ('travel', 'back') else 0
    D[lat] = 0                                # no sideways creep
    h = h - (h[-1] - h[0] - D) * x[:, None]
    # resample: left strike at 0, right strike at exactly half way, a whole number of 30 fps frames
    dirv = D / np.linalg.norm(D)
    R, h = R[:-1], h[:-1]; tile = np.concatenate([h + D * k for k in range(3)]); P, _ = fk(tile, to_local(np.concatenate([R] * 3)))
    rr = P[:, J['RightFoot']] @ dirv - P[:, 0] @ dirv; r = (np.argmax(rr[T:2 * T])) / T
    r = r if .3 < r < .7 else .5
    n = int(round(T / FPS * 30)) * 4; p = np.arange(n) / n
    u = (p + (r - .5) * np.sin(np.pi * p) ** 2) * T
    k = np.floor(u).astype(int); f = u - k
    Rt = np.concatenate([R, R[:1]]); ht = np.concatenate([h, h[:1] + D])
    R = qslerp(Rt[k], Rt[k + 1], f[:, None] * np.ones(22)); h = ht[k] * (1 - f)[:, None] + ht[k + 1] * f[:, None]
    # game speed is constant, so the body may surge about it but a planted foot may not
    v = D / (n / FPS); h = h - v * (np.arange(n) / FPS)[:, None]
    h[:, 0] -= h[:, 0].mean(); h[:, 2] -= h[:, 2].mean()
    R = gauss_q(R, 1.5, True); h = gauss(h, 1.5, True)
    R, clip = clear_arms(R, h)
    R, h, m = lock_feet(R, h, tall=c.get('tall', 0), reach=c.get('reach', .9985), v_thr=c.get('plant', .45), h_thr=c.get('plant_height'), vel=v, periodic=True, stairs=c.get('stairs', False))
    out = dict(loop=True, speed=float(np.linalg.norm(v[[0, 2]])), dir=float(np.degrees(np.arctan2(-v[2], v[0]))), stride=float(np.linalg.norm(D[[0, 2]])))
    if c.get('stairs'):                       # height 0 is the tread under the left foot at its strike
        P, G = fk(h, to_local(R)); k = np.argmax(m['Left']); a0, b0 = sole(P, G, 'Left')
        h[:, 1] -= np.minimum(a0, b0)[k, 1] + v[1] * k / FPS
        out['rise'] = float(v[1])
    info.update(cut=[i / FPS, (i + T) / FPS], close=e, bend=np.degrees(bend), arms=clip, half=r)
    return R, h, m, out, info


def hold(c, a):
    """A standing or sitting loop: the best pair of matching moments in the range, cross-faded."""
    R0, h0, lo, hi, info = load(c, a); B = int(c.get('blend', .6) * FPS); P, _ = fk(h0, to_local(R0)); F = feature(P, R0)
    Lmin, Lmax = (int(v * FPS) for v in c['length'])
    G = F.copy(); G += (P[:, :1] - P[lo, :1]) * [1, 0, 1]
    stir = np.sqrt(np.sum(np.gradient(F, axis=0) ** 2, -1).mean(1)) * FPS      # m/s: `calm` avoids cutting in mid-gesture
    best = None
    for i in range(max(lo, B), hi - Lmin, 6):
        for L in range(Lmin, min(Lmax, hi - 1 - i), 6):
            s = [-B, -B // 2, 0]
            e = max(np.sqrt(np.sum((G[i + k] - G[i + L + k]) ** 2, -1).mean()) for k in s)
            cost = e - .004 * L / FPS + c.get('calm', 0) * stir[i]
            if best is None or cost < best[0]: best = (cost, i, L, e)
    if best is None: sys.exit(c['name'] + ': range too short')
    _, i, L, e = best
    R, h = R0[i:i + L].copy(), h0[i:i + L].copy()
    w = smooth01((np.arange(B) + .5) / B)
    R[-B:] = qslerp(R[-B:], R0[i - B:i], w[:, None] * np.ones(22)); h[-B:] = h[-B:] * (1 - w)[:, None] + h0[i - B:i] * w[:, None]
    yaw = heading_of(R) + np.radians(c.get('yaw', 0)); R, h = turn(R, h, -yaw)
    n = int(round(L / 4)) * 4
    k = np.linspace(0, L, n, endpoint=False); q = np.floor(k).astype(int); f = k - q
    Rt, ht = np.concatenate([R, R[:1]]), np.concatenate([h, h[:1]])
    R = qslerp(Rt[q], Rt[q + 1], f[:, None] * np.ones(22)); h = ht[q] * (1 - f)[:, None] + ht[q + 1] * f[:, None]
    R = gauss_q(R, 2, True); h = gauss(h, 2, True)
    R, clip = clear_arms(R, h)
    P, _ = fk(h, to_local(R)); feet = (P[:, J['LeftFoot']] + P[:, J['RightFoot']]) / 2
    if c.get('feet', True):
        h = h - feet.mean(0) * [1, 0, 1]
        R, h, m = lock_feet(R, h, tall=c.get('tall', 0), reach=c.get('reach', .9985), v_thr=c.get('plant', .2), periodic=True)
    else: h = h - h.mean(0) * [1, 0, 1]; m = {s: np.zeros(n, bool) for s in SIDES}
    info.update(cut=[i / FPS, (i + L) / FPS], close=e, arms=clip)
    return R, h, m, dict(loop=True, speed=0.), info


def heading_of(R):
    y = qyaw(R[:, 0]); return np.arctan2(np.sin(y).mean(), np.cos(y).mean())


def once(c, a):
    """A one-shot. With `root`, the body's path and turn are lifted out of the hips into their own track."""
    R0, h0, lo, hi, info = load(c, a); n = ((hi - lo) // 4) * 4 + 1; n = min(n, len(R0) - lo)
    n = (n - 1) // 4 * 4 + 1
    R, h = R0[lo:lo + n].copy(), h0[lo:lo + n].copy()
    ref = c.get('align', 'start')
    if ref == 'start': y = heading_of(R[:8])
    elif ref == 'end': y = heading_of(R[-8:])
    elif ref == 'travel': d = h[-1] - h[0]; y = np.arctan2(-d[2], d[0])
    R, h = turn(R, h, -(y + np.radians(c.get('yaw', 0)))); h = h - h[0] * [1, 0, 1]
    if 'speedup' in c:
        T = int((n - 1) / c['speedup'] // 4 * 4) + 1; k = np.linspace(0, n - 1, T); q = np.minimum(np.floor(k).astype(int), n - 2); f = k - q
        R = qslerp(R[q], R[q + 1], f[:, None] * np.ones(22)); h = h[q] * (1 - f)[:, None] + h[q + 1] * f[:, None]; n = T
    R, clip = clear_arms(R, h) if c.get('arms', True) else (R, 0)
    if c.get('feet', True): R, h, m = lock_feet(R, h, tall=c.get('tall', 0), reach=c.get('reach', .9985), v_thr=c.get('plant', .45), h_thr=c.get('plant_height'), stairs=c.get('stairs', False))
    else: R, h = off_floor(R, h); m = {s: np.zeros(n, bool) for s in SIDES}
    out = dict(loop=False, speed=0.)
    if c.get('root'):
        sig = c.get('rootSmooth', .18) * FPS
        rx = gauss(h[:, [0, 2]], sig); w = smooth01(np.arange(n) / (2 * sig))[:, None]
        rx = rx - rx[0] * (1 - w)             # start at the origin
        ry = gauss(np.unwrap(qyaw(R[:, 0]))[:, None], sig)[:, 0] if c.get('turns') else np.zeros(n)
        ry = ry - ry[0] * (1 - w[:, 0])
        h = h - np.stack([rx[:, 0], np.zeros(n), rx[:, 1]], 1)
        R, h = turn(R, h, -ry)
        if c.get('turns'): out['turn'] = float(np.degrees(ry[-1]))
        out['root'] = np.stack([rx[:, 0], rx[:, 1], ry], 1)
        end = np.linalg.norm(rx[-1] - rx[-13]) / (12 / FPS); beg = np.linalg.norm(rx[12] - rx[0]) / (12 / FPS)
        out['speeds'] = [round(float(beg), 3), round(float(end), 3)]
    info.update(cut=[lo / FPS, (lo + n - 1) / FPS], close=0, arms=clip)
    return R, h, m, out, info


def clean_quats(rot):
    return continuous(np.where(rot[:1, :, 3:] < 0, -1, 1) * qnorm(rot))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(REPO, 'node_modules/.cache/cmu-mocap'))
    ap.add_argument('--out', default=os.path.join(REPO, 'public/models/humans'))
    ap.add_argument('--only'); ap.add_argument('--strips'); ap.add_argument('--lock', action='store_true')
    a = ap.parse_args()
    conf = json.load(open(os.path.join(HERE, 'clips.json'))); spath = os.path.join(HERE, 'sources.json')
    a.sums = json.load(open(spath))['sha256'] if os.path.exists(spath) else {}
    made = []; only = a.only.split(',') if a.only else None
    for c in conf:
        if only and c['name'] not in only: continue
        R, h, m, out, info = dict(gait=gait, loop=hold, once=once)[c['kind']](c, a)
        rot = clean_quats(to_local(R)[::4]); hips = h[::4] / HIP
        out.update(name=c['name'], kind=c['kind'], group=c['group'], take=c['take'] + ('m' if c.get('mirror') else ''), about=c['about'], rot=rot, hips=hips,
                   contact=np.stack([m[s][::4] for s in SIDES], 1), cut=[round(float(v), 3) for v in info['cut']])
        for k in ('for', 'seat'):
            if k in c: out[k] = c[k]
        if 'root' in out: out['root'] = out['root'][::4]
        if c.get('stand'): stand_on(out, next(m for m in made if m['name'] == c['stand']))
        made.append(out)
        print(f"{c['name']:16s} {c['take']:7s} {info['cut'][0]:6.2f}-{info['cut'][1]:6.2f}s {len(rot):4d}f v={out['speed']:.2f} close={info['close'] * 100:.1f}cm bend={info.get('bend', 0):.0f} arms={info['arms']:.0f}deg half={info.get('half', .5):.2f} ankle0={info['zero']['Left']:.0f}/{info['zero']['Right']:.0f} head={info['head']} mended={info['mended']} plant={m['Left'].mean():.2f}/{m['Right'].mean():.2f}", flush=True)
    link(made)
    if a.strips: strips(made, a.strips)
    if a.lock:
        used = {c['take'] for c in conf}
        json.dump(dict(origin='CMU Graphics Lab Motion Capture Database, BVH conversion by B. Hahne (cgspeed.com)', mirror=BASE, commit=COMMIT,
                       sha256={k: a.sums[k] for k in sorted(a.sums) if k in used}), open(spath, 'w'), indent=1)
    if not only: write(made, a.out)


def stand_on(c, idle):
    """Keep the gesture above the waist and stand it on another clip's legs (a take with one bad leg marker)."""
    n, N = len(c['rot']), len(idle['rot']); x = np.arange(n) * (N / n if c['loop'] else min(1, N / n)); k = x.astype(int); f = x - k; k2 = (k + 1) % N
    legs = qslerp(idle['rot'][k], idle['rot'][k2], f[:, None] * np.ones(22)); ih = idle['hips']; hp = ih[k] * (1 - f)[:, None] + ih[k2] * f[:, None]
    spine = qmul(c['rot'][:, 0], c['rot'][:, 1])
    c['rot'][:, 0] = legs[:, 0]; c['rot'][:, 14:] = legs[:, 14:]; c['hips'] = hp; c['contact'] = idle['contact'][k]
    c['rot'][:, 1] = qmul(qinv(c['rot'][:, 0]), spine); c['rot'] = clean_quats(c['rot'])


def link(made):
    """Where a start hands over to its gait, and where in a gait a stop may begin: the closest-pose phase."""
    by = {c['name']: c for c in made}
    def feat(c):
        R = c['rot']; P, G = fk(c['hips'] * HIP, R); return feature(P, G)
    for c in made:
        g = by.get(c.get('for'))
        if g is None: continue
        A, Bf = feat(c), feat(g); N = len(Bf)
        def match(i):
            d = np.sqrt(np.sum((Bf - A[i]) ** 2, -1).mean(1)); return round(float(np.argmin(d)) / N, 4), round(float(d.min()), 4)
        if c['group'] == 'start': c['exit'] = dict(clip=c['for'], phase=match(-1)[0], error=match(-1)[1])
        if c['group'] == 'stop': c['enter'] = dict(clip=c['for'], phase=match(0)[0], error=match(0)[1])


def write(made, out):
    """Everything as int16. Quaternions x 32767; hips x 8192 (of rest hip height); root x 4096 (metres, metres, radians)."""
    os.makedirs(out, exist_ok=True); blob = []; at = 0; index = []
    def put(arr, scale):
        nonlocal at
        q = np.round(arr * scale); assert np.abs(q).max() <= 32767
        blob.append(q.astype('<i2').tobytes()); o = at; at += q.size; return o
    for c in made:
        n = len(c['rot'])
        e = dict(name=c['name'], group=c['group'], loop=c['loop'], frames=n, fps=30, seconds=round((n if c['loop'] else n - 1) / 30, 4), speed=round(c['speed'], 4))
        for k in ('dir', 'stride', 'rise', 'turn'):
            if k in c: e[k] = round(c[k], 4)
        for k in ('speeds', 'exit', 'enter', 'seat'):
            if k in c: e[k] = c[k]
        e['hips'] = put(c['hips'], 8192); e['rot'] = put(c['rot'], 32767)
        if 'root' in c: e['root'] = put(c['root'], 4096)
        # planted feet as frame intervals, [start, end) for left and right
        e['plant'] = [[list(map(int, r)) for r in runs(c['contact'][:, i])] for i in (0, 1)]
        e['take'] = c['take']; e['cut'] = c['cut']; e['about'] = c['about']; index.append(e)
    data = b''.join(blob); open(os.path.join(out, 'motion.bin'), 'wb').write(data)
    doc = dict(version=1, joints=JOINTS, parents=PARENT, offsets=[[round(float(v), 4) for v in o] for o in rig.OFFSET], hipHeight=HIP, legs=[THIGH, SHIN, ANKLE], units=dict(rot=32767, hips=8192, root=4096),
               source='CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), see THIRD_PARTY.md', clips=index)
    with open(os.path.join(out, 'motion.json'), 'w') as f:
        head = json.dumps(dict(doc, clips=0)); f.write(head.replace('"clips": 0', '"clips": [\n' + ',\n'.join(json.dumps(e) for e in index) + '\n]') + '\n')
    print(f'{len(made)} clips, {sum(len(c["rot"]) for c in made) / 30:.1f} s, {len(data) / 1e6:.2f} MB')


def strips(made, folder):
    import draw
    os.makedirs(folder, exist_ok=True)
    for c in made:
        n = len(c['rot']); t = np.linspace(0, n, 12, endpoint=False) if c['loop'] else np.linspace(0, n - 1, 12)
        h = c['hips'] * HIP; r = c['rot'].copy()
        if 'root' in c: r, h = apply_root(r, h, c['root'])
        draw.strip(os.path.join(folder, c['name'] + '.png'), h, r, t, k=95, w=118, label=f"{c['name']}  {c['take']}  {n / 30:.2f}s  {c['speed']:.2f} m/s")


def apply_root(rot, hips, root):
    q = qaxis(UP, root[:, 2]); r = rot.copy(); r[:, 0] = qmul(q, r[:, 0])
    return r, qrot(q, hips) + np.stack([root[:, 0], np.zeros(len(root)), root[:, 1]], 1)


if __name__ == '__main__': main()
