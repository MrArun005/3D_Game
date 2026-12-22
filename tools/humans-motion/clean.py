"""Foot contacts, foot locking, leg IK, loop closing and root extraction. All at the capture rate (120 fps)."""
import numpy as np
from rig import (J, OFFSET, HIP, ANKLE, HEEL, BALL, qmul, qinv, qnorm, qrot, qaxis, qbetween, qslerp, qlog, qexp, qyaw, continuous, fk, to_local)

FPS = 120
UP = np.array([0., 1, 0])
THIGH, SHIN = -OFFSET[J['LeftLeg'], 1], -OFFSET[J['LeftFoot'], 1]
SIDES = ('Left', 'Right')


# ------------------------------------------------------------- smoothing

def gauss(x, sigma, periodic=False):
    if sigma <= 0: return x.copy()
    r = int(np.ceil(sigma * 3)); k = np.exp(-.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    p = np.pad(x, [(r, r)] + [(0, 0)] * (x.ndim - 1), mode='wrap' if periodic else 'edge')
    return np.stack([np.convolve(c, k, 'valid') for c in p.reshape(len(p), -1).T], 1).reshape(x.shape)


def gauss_q(q, sigma, periodic=False):
    q = continuous(q)
    if periodic and sigma > 0:                 # the last frame may sit on the other hemisphere from the first
        n = len(q); return qnorm(gauss(continuous(np.concatenate([q, q, q])), sigma)[n:2 * n])
    return qnorm(gauss(q, sigma, False))


def smooth01(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def runs(mask):
    d = np.diff(np.concatenate([[0], mask.astype(int), [0]]))
    return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))


# ------------------------------------------------------------------ mirror

def mirror(R, hips):
    """Swap left and right (reflect in the XY plane)."""
    M = np.array([-1., -1, 1, 1])
    out = R * M
    perm = list(range(22))
    for n in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'):
        a, b = J['Left' + n], J['Right' + n]; perm[a], perm[b] = b, a
    return out[:, perm], hips * np.array([1., 1, -1])


def turn(R, hips, yaw):
    """Rotate a whole take about the world's vertical; yaw is a number or one per frame."""
    q = qaxis(UP, np.asarray(yaw, float))
    q = np.broadcast_to(q, (len(R), 4))
    return qmul(q[:, None], R), qrot(q, hips)


# ---------------------------------------------------------------- the ground

def sole(P, R, s):
    f = J[s + 'Foot']
    return P[:, f] + qrot(R[:, f], HEEL), P[:, f] + qrot(R[:, f], BALL)


def speed(p): return np.linalg.norm(np.gradient(p, 1 / FPS, axis=0), axis=-1)


def mend_ankles(R):
    """Some runs have the foot flip over at full plantar flexion (a marker singularity). Bridge those frames."""
    L = to_local(R); n = 0
    for s in SIDES:
        f = J[s + 'Foot']; a = np.degrees(np.linalg.norm(qlog(L[:, f]), axis=1)); bad = a > 58
        bad = np.convolve(bad, np.ones(9), 'same') > 0
        for i, e in runs(bad):
            if i == 0 or e == len(R) or e - i > 48: continue
            t = smooth01(np.arange(1, e - i + 1) / (e - i + 1)); n += e - i
            L[i:e, f] = qslerp(np.tile(L[i - 1, f], (e - i, 1)), np.tile(L[e, f], (e - i, 1)), t)
            toe = qmul(qinv(R[i:e, f]), R[i:e, f + 1]); R[i:e, f] = qmul(R[i:e, f - 1], L[i:e, f]); R[i:e, f + 1] = qmul(R[i:e, f], toe)
    return R, n


def level_feet(R, hips, stairs=False):
    """Calibrate the take: an ankle zero that lays the planted sole flat, and the floor at height 0.

    The converter's T-pose guesses the ankle; a standing foot measures it.
    """
    P, _ = fk(hips, to_local(R)); R = R.copy()
    zero, planted = {}, {}
    for s in SIDES:
        f = J[s + 'Foot']
        still = speed(P[:, f]); up = qrot(qinv(R[:, f]), UP)
        upright = P[:, 0, 1] - P[:, f, 1] > .35              # the pelvis is over the foot: not lying down
        flat = up[:, 1] > np.cos(np.radians(32))
        ok = np.where(upright & flat)[0]
        if len(ok) < 12: zero[s] = UP; planted[s] = ok; continue
        # low as well as still: a foot at the top of a slow swing is still for a moment too
        low = P[ok, f, 1] - np.percentile(P[ok, f, 1], 5)
        score = np.minimum(still[ok], 2) + 12 * np.maximum(low - .02, 0) * (0 if stairs else 1)
        idx = ok[np.argsort(score)[:max(12, int(len(ok) * .15))]]; planted[s] = idx
        u = np.median(up[idx], 0); u /= np.linalg.norm(u); zero[s] = u
        R[:, f] = qmul(R[:, f], qbetween(UP, u)); R[:, J[s + 'ToeBase']] = qmul(R[:, J[s + 'ToeBase']], qbetween(UP, u))
    under = {s: np.minimum(*(p[:, 1] for p in sole(P, R, s))) for s in SIDES}
    floor = min((np.median(under[s][planted[s]]) for s in SIDES if len(planted[s])), default=np.percentile(np.minimum(*under.values()), 20))
    if stairs: floor = np.percentile(np.minimum(*under.values()), 5)
    return R, hips - np.array([0, floor, 0]), {s: float(np.degrees(np.arccos(np.clip(zero[s][1], -1, 1)))) for s in SIDES}


def contacts(P, R, s, v_thr, h_thr=None, periodic=False, floor=None):
    h, b = sole(P, R, s)
    if h_thr is None: h_thr = .03 if v_thr < .9 else .045
    v = np.minimum(speed(h), speed(b)); low = np.minimum(h[:, 1], b[:, 1])
    # each foot's own floor: marker placement leaves the two feet a centimetre or three apart
    low = low - (np.clip(np.percentile(low, 8), -.06, .06) if floor is None else floor)
    m = (gauss(v, 2) < v_thr) & (low < h_thr)
    if periodic: m = np.concatenate([m, m, m])
    for a, e in runs(~m):
        if e - a < 6 and a > 0 and e < len(m): m[a:e] = True
    for a, e in runs(m):
        if e - a < 7: m[a:e] = False
    return m[len(P):2 * len(P)] if periodic else m


# ------------------------------------------------------------------- the legs

def frame_quat(x, y):
    """Rotation whose local +X and +Y point along x (made square to y) and y."""
    y = y / np.linalg.norm(y, axis=-1, keepdims=True); x = x - y * np.sum(x * y, -1, keepdims=True)
    x = x / np.linalg.norm(x, axis=-1, keepdims=True); q = qbetween(np.array([0., 1, 0]), y)
    x0 = qrot(q, np.array([1., 0, 0])); s = np.sum(np.cross(x0, x) * y, -1); c = np.sum(x0 * x, -1)
    return qnorm(qmul(qaxis(y, np.arctan2(s, c)), q))


def pose_leg(R, s, hip, target, knee, a=THIGH, b=SHIN):
    """Thigh and shin so the ankle lands on target, the knee a pure hinge that bends forwards.

    The knee keeps to the plane it was captured in, but a nearly straight leg has no
    plane to speak of (and some takes bend it a little the wrong way), so there the
    front of the captured thigh decides.
    """
    t, k = J[s + 'UpLeg'], J[s + 'Leg']
    d = target - hip; L = np.linalg.norm(d, axis=-1, keepdims=True); u = d / np.maximum(L, 1e-6)
    L = np.clip(L, abs(a - b) + 1e-3, (a + b) * .99995)
    sq = lambda v: v - u * np.sum(v * u, -1, keepdims=True)
    front = sq(qrot(R[:, t], np.array([1., 0, 0]))); front /= np.maximum(np.linalg.norm(front, axis=-1, keepdims=True), 1e-6)
    n = sq(knee - hip); along = np.sum(n * front, -1, keepdims=True)
    n = n + front * np.maximum(0, .07 - along); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    x = (a * a - b * b + L * L) / (2 * L); kn = hip + u * x + n * np.sqrt(np.maximum(a * a - x * x, 0))
    R[:, t] = frame_quat(n, hip - kn); R[:, k] = frame_quat(n, kn - (hip + u * L))
    return R


def tidy_joints(R, hips):
    """What a skinned body needs that a stick figure does not: hinge knees, a bend shared along the spine, sane wrists."""
    P, _ = fk(hips, to_local(R))
    # a slumped back bends at every link, not all at the first
    full = np.degrees(np.linalg.norm(qlog(qmul(qinv(R[:, 0]), R[:, J['Spine']])), axis=1)); w = smooth01((full - 20) / 20)
    for n, k in (('Spine', 1 / 3), ('Spine1', 2 / 3)):
        R[:, J[n]] = qslerp(R[:, J[n]], qslerp(R[:, 0], R[:, J['Spine2']], np.full(len(R), k)), w)
    v = qlog(qmul(qinv(R[:, J['Spine2']]), R[:, J['Neck']])); a = np.degrees(np.linalg.norm(v, axis=1, keepdims=True))
    R[:, J['Neck']] = qmul(R[:, J['Spine2']], qexp(v * np.where(a > 35, (35 + 20 * np.tanh((a - 35) / 20)) / np.maximum(a, 1), 1)))
    for s in SIDES:
        h, f = J[s + 'Hand'], J[s + 'ForeArm']
        v = qlog(qmul(qinv(R[:, f]), R[:, h])); a = np.degrees(np.linalg.norm(v, axis=1, keepdims=True))
        R[:, h] = qmul(R[:, f], qexp(v * np.where(a > 45, (45 + 30 * np.tanh((a - 45) / 30)) / np.maximum(a, 1), 1)))
        foot = R[:, J[s + 'Foot']].copy()
        R = pose_leg(R, s, P[:, J[s + 'UpLeg']], P[:, J[s + 'Foot']], P[:, J[s + 'Leg']]); R[:, J[s + 'Foot']] = foot
    return R


def lock_feet(R, hips, v_thr=.45, h_thr=None, vel=(0, 0, 0), periodic=False, stairs=False, tall=0., reach=.9985, ramp=9):
    """Pin planted feet. `vel`: how fast the world the clip is played in moves past it (locomotion in
    place: a planted foot must travel at exactly -speed). Returns new R, hips and the contact masks.
    """
    n = len(R); t = np.arange(n) / FPS; vel = np.asarray(vel, float)
    if periodic:                              # three copies, keep the middle
        T = n / FPS; H = np.concatenate([hips + vel * (t[:, None] + i * T) for i in range(3)]); Q = np.concatenate([R] * 3)
    else: H = hips + vel * t[:, None]; Q = R.copy()
    N = len(Q); P, _ = fk(H, to_local(Q))
    if not stairs:                            # the floor as THIS cut has it: a centimetre too high here is a bent knee all the way through
        low = {s: np.minimum(*(p[:, 1] for p in sole(P, Q, s))) for s in SIDES}; on = {s: contacts(P, Q, s, v_thr, h_thr) for s in SIDES}
        at = [np.median(low[s][on[s]]) for s in SIDES if on[s].any()]
        if at: H = H - np.mean(at) * UP; P[:, :, 1] -= np.mean(at)
    P0 = P.copy(); marks = {}; goal = {}; air = {}
    hipj = {s: OFFSET[J[s + 'UpLeg']] for s in SIDES}
    if tall:
        # Marker sets put the knee centre too far forward on some actors, who then stand with 25 degrees
        # of knee bend. Raise the pelvis until the straighter standing leg is as straight as a person's.
        full = (THIGH + SHIN) * .9968; room = []
        for s in SIDES:
            d = P[:, J[s + 'Foot']] - P[:, J[s + 'UpLeg']]; flat2 = d[:, 0] ** 2 + d[:, 2] ** 2; ok = on[s] & (flat2 < .15 ** 2)
            room += list((d[:, 1] + np.sqrt(np.maximum(full ** 2 - flat2, 0)))[ok])
        if room: H = H + np.clip(np.percentile(room, 8), 0, tall) * UP
    for s in SIDES:
        f, toe = J[s + 'Foot'], J[s + 'ToeBase']; heel, ball = sole(P, Q, s)
        floor = None
        if stairs:                            # each tread is its own floor: the height where the foot rests
            low = np.minimum(heel[:, 1], ball[:, 1]); still = gauss(np.minimum(speed(heel), speed(ball)), 2) < v_thr
            floor = np.zeros(N)
            for a, e in runs(still): floor[a:e] = np.median(low[a:e])
        m = contacts(P, Q, s, v_thr, h_thr, floor=floor); marks[s] = m
        dq = np.tile([0., 0, 0, 1], (N, 1)); dp = np.zeros((N, 3)); dt = dq.copy()
        yaw = np.unwrap(np.arctan2(-(ball - heel)[:, 2], (ball - heel)[:, 0]))
        toeL = qmul(qinv(Q[:, f]), Q[:, toe])
        rr = runs(m)
        for a, e in rr:
            y = np.median(yaw[a:e]); q0 = qaxis(UP, np.array(y)); d = (ball - heel)[a:e]
            p = np.arctan2(d[:, 1], d @ qrot(q0, np.array([1., 0, 0])))      # past vertical at a sprinter's toe-off is still toe-down
            p = np.sign(p) * np.maximum(np.abs(p) - .05, 0)          # within 3 degrees of flat is flat
            down = p <= 0
            span = qrot(q0, BALL - HEEL)
            # where the ball rests, seen from whichever end of the foot is down
            at = np.where(down[:, None], ball[a:e], heel[a:e] + span)
            w = np.exp(-speed(at) * 6) if e - a > 3 else np.ones(e - a)
            B = np.sum(at * w[:, None], 0) / w.sum()
            B[1] = np.median(floor[a:e]) if stairs else 0.
            # The trailing leg at full stretch: a person's heel comes up further, the pelvis does not sink.
            hp = H[a:e] + qrot(Q[a:e, 0], hipj[s]); late = (np.arange(e - a) > (e - a) * .45) & (e - a < 1.5 * FPS);      # a step, not standing
            extra = np.zeros(e - a)
            for deg in range(0, 26):
                tryp = p - np.radians(deg); ank = B - qrot(qmul(q0[None], qaxis([0., 0, 1], tryp)), BALL)
                far = np.linalg.norm(ank - hp, axis=1) > (THIGH + SHIN) * .996
                extra = np.where(late & down & far, np.radians(deg + 1), extra)
            if extra.any():
                top = np.max([np.pad(extra, (4, 4), mode='edge')[i:i + e - a] for i in range(9)], 0)
                p = p - gauss(top, 4) * late * smooth01((np.arange(e - a) - (e - a) * .45) / 10)
                down = p <= 0
            foot = qmul(q0[None], qaxis([0., 0, 1], p))
            pin = np.where(down[:, None], B, B - span)
            ank = pin - qrot(foot, np.where(down[:, None], BALL, HEEL))
            dq[a:e] = qmul(foot, qinv(Q[a:e, f])); dp[a:e] = ank - P[a:e, f]
            toes = qmul(qinv(foot), np.broadcast_to(q0, foot.shape))
            toes = np.where(down[:, None], toes, [0., 0, 0, 1])      # toes lie flat while the heel lifts
            dt[a:e] = qmul(toes, qinv(toeL[a:e]))
        # between contacts, ease from the last correction to the next
        for i in range(len(rr) + 1):
            a = rr[i - 1][1] if i else 0; e = rr[i][0] if i < len(rr) else N
            if e <= a: continue
            if not rr: break
            # Let go of the ground within a tenth of a second or so: held longer, the correction
            # drags at a leg that is already at full stretch and the knee snaps.
            t0 = np.arange(1, e - a + 1); rel = min(16, (e - a + 1) / 2); inner = 0 < i < len(rr)
            w0, w1 = 1 - smooth01(t0 / rel), 1 - smooth01((e - a + 1 - t0) / rel)
            l0, l1 = a - 1, min(e, N - 1)
            if not inner:                     # before the first or after the last: let go gradually
                k = l1 if i == 0 else l0; d = np.abs(np.arange(a, e) - k); w = 1 - smooth01(d / (ramp * 4))
                dp[a:e] = dp[k] * w[:, None]
                for D in (dq, dt): D[a:e] = qexp(qlog(D[k]) * w[:, None])
            else:
                dp[a:e] = dp[l0] * w0[:, None] + dp[l1] * w1[:, None]
                for D in (dq, dt): D[a:e] = qexp(qlog(D[l0]) * w0[:, None] + qlog(D[l1]) * w1[:, None])
        Rf = qnorm(qmul(dq, Q[:, f])); A = P[:, f] + dp
        newtoe = qnorm(qmul(dt, toeL))
        # keep the swinging sole and toe tip out of the floor
        base = 0. if not stairs else -9.
        tip = A + qrot(Rf, np.array([.13, -.06, 0])) + qrot(qmul(Rf, newtoe), np.array([.07, -.012, 0]))
        pts = np.min([(A + qrot(Rf, HEEL))[:, 1], (A + qrot(Rf, BALL))[:, 1], tip[:, 1]], 0)
        lift = np.where(m, 0, np.maximum(base + .008 - pts, 0)); lift = np.maximum(gauss(lift, 3), 0) * ~m
        A[:, 1] += lift
        air[s] = np.ones(N)                   # 1 in the swing, 0 while planted, eased between
        for a, e in rr:
            air[s][a:e] = 0
        air[s] = np.maximum(gauss(air[s], 5) * 2 - 1, 0)
        goal[s] = (A, Rf, newtoe)
    if tall:                                  # flattening the feet moved the ankles: take up what is left
        room = []; free = (THIGH + SHIN) * .9975
        for s in SIDES:
            d = goal[s][0] - H - qrot(Q[:, 0], hipj[s]); flat2 = d[:, 0] ** 2 + d[:, 2] ** 2; ok = marks[s] & (flat2 < .15 ** 2)
            room += list((d[:, 1] + np.sqrt(np.maximum(free ** 2 - flat2, 0)))[ok])
        if room: H = H + np.clip(np.percentile(room, 8), 0, tall / 2) * UP
    # lower the pelvis where a leg cannot reach its foot
    drop = np.zeros(N); full = (THIGH + SHIN) * reach
    for s in SIDES:
        hp = H + qrot(Q[:, 0], hipj[s]); d = goal[s][0] - hp; flat2 = d[:, 0] ** 2 + d[:, 2] ** 2
        need = -d[:, 1] - np.sqrt(np.maximum(full ** 2 - flat2, .01))
        drop = np.maximum(drop, np.where(marks[s], need, 0))
    drop = np.minimum(drop, .12)
    k = 5; mx = np.max([np.roll(drop, i) for i in range(-k, k + 1)], 0) if periodic else np.max([np.pad(drop, (k, k), mode='edge')[i:i + N] for i in range(2 * k + 1)], 0)
    drop = gauss(mx, k * .6)
    H2 = H - drop[:, None] * UP
    for s in SIDES:
        A, Rf, newtoe = goal[s]; hp = H2 + qrot(Q[:, 0], hipj[s])
        # a swinging leg never locks out: ease into the last three per cent of its length
        d = A - hp; D = np.linalg.norm(d, axis=1) / (THIGH + SHIN); soft = np.where(D > .97, .97 + .026 * (1 - np.exp(-(D - .97) / .026)), D)
        A = hp + d * (1 + (soft / np.maximum(D, 1e-6) - 1) * air[s])[:, None]
        Q = pose_leg(Q, s, hp, A, P0[:, J[s + 'Leg']] - drop[:, None] * UP)
        Q[:, J[s + 'Foot']] = Rf; Q[:, J[s + 'ToeBase']] = qnorm(qmul(Rf, newtoe))
    if periodic:
        sl = slice(n, 2 * n); return Q[sl], H2[sl] - vel * (t[:, None] + n / FPS), {s: marks[s][sl] for s in SIDES}
    return Q, H2 - vel * t[:, None], marks


def feature(P, R):
    """Pose descriptor for matching: joint positions from the hips, in the hips' heading."""
    q = qaxis(UP, -qyaw(R[:, 0]))
    d = qrot(q[:, None], P - P[:, :1]); d[:, 0, 1] = P[:, 0, 1]
    return d


# ------------------------------------------------------------- arms and joints

def clear_arms(R, hips, margin=0.0):
    """Swing upper arms out where a hand or forearm sinks into the hips or belly.

    Bodies vary; this only guarantees the reference adult. Returns the largest correction in degrees.
    """
    P, _ = fk(hips, to_local(R)); worst = 0
    for s, side in (('Left', -1), ('Right', 1)):
        a = J[s + 'Arm']; need = np.zeros(len(R))
        for name, r in (('Hand', .055), ('ForeArm', .05)):
            p = P[:, J[s + name]]
            if name == 'Hand': p = p + qrot(R[:, J[s + 'Hand']], np.array([0, 0, side * .06]))
            for base, rx, rz in (('Hips', .125, .175), ('Spine1', .12, .15)):
                b = J[base]; l = qrot(qinv(R[:, b]), p - P[:, b])
                k = np.sqrt((l[:, 0] / (rx + r)) ** 2 + (l[:, 2] / (rz + r)) ** 2)
                near = smooth01(1.6 - np.abs(l[:, 1]) / .13)
                # only push hands that hang beside the body: folded arms and hands on hips are meant to touch
                beside = smooth01((l[:, 2] * side - .06) / .05)
                arm = np.maximum(np.linalg.norm(p - P[:, a], axis=1), .2)
                need = np.maximum(need, np.clip((1 - k) * (rz + r) + margin, 0, .12) * near * beside / arm)
        need = gauss(need, 6)
        worst = max(worst, float(np.degrees(need.max())))
        fwd = qrot(R[:, J['Spine2']], np.array([1., 0, 0]))
        q = np.concatenate([fwd * (np.sin(need / 2) * -side)[:, None], np.cos(need / 2)[:, None]], 1)
        for n in ('Arm', 'ForeArm', 'Hand'): R[:, J[s + n]] = qnorm(qmul(q, R[:, J[s + n]]))
    return R, worst


def off_floor(R, hips):
    """Falls and get-ups: lift the body where a hand, elbow, knee or toe would sink into the ground."""
    P, _ = fk(hips, to_local(R)); need = np.zeros(len(R))
    tips = [(P[:, J[s + 'Hand']] + qrot(R[:, J[s + 'Hand']], np.array([0, 0, k * .08])), .02) for s, k in (('Left', -1), ('Right', 1))]
    for p, r in tips + [(P[:, J[n]], r) for n, r in (('Hips', .09), ('Head', .07), ('Spine2', .1), *[(s + p, r) for s in SIDES for p, r in
                        (('Hand', .025), ('ForeArm', .035), ('Leg', .05), ('Foot', .04), ('ToeBase', .02))])]:
        need = np.maximum(need, r - p[:, 1])
    k = 8; need = np.max([np.pad(need, (k, k), mode='edge')[i:i + len(need)] for i in range(2 * k + 1)], 0)
    return R, hips + np.minimum(gauss(need, 6), .14)[:, None] * UP


def head_level(R, want=None):
    """Subtract a take's constant head tilt (each actor's marker set has its own) from neck and head."""
    f = qrot(R[:, J['Head']], np.array([1., 0, 0])); pitch = np.degrees(np.arcsin(np.clip(f[:, 1], -1, 1)))
    if want is None: return R, float(np.median(pitch))
    d = np.radians(want - np.median(pitch))
    side = qrot(R[:, J['Head']], np.array([0., 0, 1]))
    def rot(a): return np.concatenate([side * np.sin(a / 2), np.full((len(R), 1), np.cos(a / 2))], 1)
    R = R.copy(); R[:, J['Neck']] = qmul(rot(d * .5), R[:, J['Neck']]); R[:, J['Head']] = qmul(rot(d), R[:, J['Head']])
    return R, float(np.median(pitch))
