"""Quaternions, the reference skeleton, BVH reading and the CMU -> 22-joint retarget.

Conventions (shared with the body models): metres, Y up, facing +X, left side at
-Z, T-pose rest with palms down, and every rest local rotation is identity.
Quaternions are [x, y, z, w] arrays with any leading shape.
"""
import json
import numpy as np

JOINTS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
          'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
          'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
          'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
          'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase']
PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
J = {n: i for i, n in enumerate(JOINTS)}

# The game's twelve bodies (public/models/humans/skeleton.json) averaged at a 0.97 m hip:
# their proportions differ from this by a centimetre or so, which is what makes rotations
# solved here land the feet of all of them. Joint offsets from the parent, metres.
OFFSET = np.array([
    [0, 0.97, 0], [-0.0045, 0.0317, 0], [-0.0023, 0.1284, 0],
    [-0.0056, 0.1106, 0], [0.0293, 0.266, 0], [0.0365, 0.1016, 0],
    [0.0463, 0.1901, -0.0239], [-0.0051, -0.0232, -0.1602], [0, 0, -0.2535], [0, 0, -0.2486],
    [0.0463, 0.1901, 0.0239], [-0.0051, -0.0232, 0.1602], [0, 0, 0.2535], [0, 0, 0.2486],
    [0.0101, -0.0304, -0.1071], [0, -0.4129, 0], [0, -0.4435, 0], [0.1403, -0.0451, 0],
    [0.0101, -0.0304, 0.1071], [0, -0.4129, 0], [0, -0.4435, 0], [0.1403, -0.0451, 0]], float)
HIP = OFFSET[0, 1]
ANKLE = float(HIP + sum(OFFSET[J[n], 1] for n in ('LeftUpLeg', 'LeftLeg', 'LeftFoot')))   # rest ankle height over the sole
HEEL = np.array([-0.05, -ANKLE, 0.0])   # sole under the heel, from the ankle
BALL = np.array([OFFSET[J['LeftToeBase'], 0], -ANKLE, 0.0])    # sole under the ball (below the toe joint)

CMU_UNIT = 2.54 / 0.45 / 100     # ASF length unit (0.45 scaled inches) in metres


def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by,
                     aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw,
                     aw * bw - ax * bx - ay * by - az * bz], -1)


def qinv(a): return a * np.array([-1., -1., -1., 1.])


def qnorm(a): return a / np.linalg.norm(a, axis=-1, keepdims=True)


def qrot(q, v):
    u = q[..., :3]; w = q[..., 3:]
    v = np.broadcast_to(v, np.broadcast_shapes(u.shape, np.shape(v)))
    t = 2 * np.cross(u, v)
    return v + w * t + np.cross(u, t)


def qaxis(axis, ang):
    ang = np.asarray(ang, float)[..., None] / 2
    a = np.broadcast_to(np.asarray(axis, float), ang.shape[:-1] + (3,))
    return np.concatenate([a * np.sin(ang), np.cos(ang)], -1)


def qbetween(a, b):
    """The smallest rotation taking direction a to direction b."""
    a = a / np.linalg.norm(a, axis=-1, keepdims=True); b = b / np.linalg.norm(b, axis=-1, keepdims=True)
    a, b = np.broadcast_arrays(a, b)
    return qnorm(np.concatenate([np.cross(a, b), 1 + np.sum(a * b, -1, keepdims=True) + 1e-12], -1))


def qslerp(a, b, t):
    t = np.asarray(t, float)[..., None]
    d = np.sum(a * b, -1, keepdims=True)
    b = np.where(d < 0, -b, b); d = np.clip(np.abs(d), 0, 1)
    th = np.arccos(d); s = np.sin(th)
    small = s < 1e-5
    s = np.where(small, 1, s)
    wa = np.where(small, 1 - t, np.sin((1 - t) * th) / s)
    wb = np.where(small, t, np.sin(t * th) / s)
    return qnorm(a * wa + b * wb)


def qlog(q):
    """Rotation vector (axis * angle)."""
    q = np.where(q[..., 3:] < 0, -q, q)
    n = np.linalg.norm(q[..., :3], axis=-1, keepdims=True)
    ang = 2 * np.arctan2(n, q[..., 3:])
    return q[..., :3] * np.where(n < 1e-9, 2.0, ang / np.maximum(n, 1e-9))


def qexp(v):
    a = np.linalg.norm(v, axis=-1, keepdims=True)
    k = np.where(a < 1e-9, 0.5, np.sin(a / 2) / np.maximum(a, 1e-9))
    return qnorm(np.concatenate([v * k, np.cos(a / 2)], -1))


def qyaw(q):
    """Heading of a global rotation: where its +X axis points, about +Y."""
    f = qrot(q, np.array([1., 0, 0]))
    return np.arctan2(-f[..., 2], f[..., 0])


def continuous(q):
    """Flip signs so neighbouring frames (axis 0) are on the same hemisphere."""
    q = q.copy()
    for i in range(1, len(q)):
        s = np.sum(q[i] * q[i - 1], -1, keepdims=True) < 0
        q[i] = np.where(s, -q[i], q[i])
    return q


def fk(hips, rot, offset=OFFSET):
    """World positions and rotations. hips [F,3] metres, rot [F,22,4] local."""
    F = len(rot)
    P = np.zeros((F, 22, 3)); R = np.zeros((F, 22, 4))
    P[:, 0] = hips; R[:, 0] = rot[:, 0]
    for j in range(1, 22):
        p = PARENT[j]
        R[:, j] = qmul(R[:, p], rot[:, j])
        P[:, j] = P[:, p] + qrot(R[:, p], offset[j])
    return P, R


def to_local(R):
    L = R.copy()
    for j in range(1, 22):
        L[:, j] = qmul(qinv(R[:, PARENT[j]]), R[:, j])
    return qnorm(L)


# ------------------------------------------------------------------- BVH

def read_bvh(path):
    names, parents, offsets, chans = [], [], [], []
    stack = []; end = False
    with open(path) as f:
        for line in f:
            t = line.split()
            if not t: continue
            if t[0] in ('ROOT', 'JOINT'):
                names.append(t[1]); parents.append(stack[-1] if stack else -1)
                offsets.append([0, 0, 0]); chans.append([])
                cur = len(names) - 1
            elif t[0] == 'End': end = True
            elif t[0] == '{': stack.append(-2 if end else cur)
            elif t[0] == '}':
                stack.pop(); end = False
            elif t[0] == 'OFFSET':
                if not end: offsets[stack[-1]] = [float(v) for v in t[1:4]]
            elif t[0] == 'CHANNELS': chans[stack[-1]] = t[2:]
            elif t[0] == 'Frames:': n = int(t[1])
            elif t[0] == 'Frame': dt = float(t[2]); break
        data = np.array(f.read().split(), dtype=float).reshape(n, -1)
    AX = {'X': [1., 0, 0], 'Y': [0, 1., 0], 'Z': [0, 0, 1.]}
    G = np.zeros((n, len(names), 4)); P = np.zeros((n, len(names), 3))
    c = 0
    for j, ch in enumerate(chans):
        q = np.tile([0., 0, 0, 1], (n, 1)); pos = np.tile(np.array(offsets[j], float), (n, 1))
        for name in ch:
            v = data[:, c]; c += 1
            if name.endswith('position'): pos[:, 'XYZ'.index(name[0])] = v
            else: q = qmul(q, qaxis(AX[name[0]], np.radians(v)))
        p = parents[j]
        if p < 0: G[:, j] = q; P[:, j] = pos
        else:
            G[:, j] = qmul(G[:, p], q); P[:, j] = P[:, p] + qrot(G[:, p], pos)
    return dict(names=names, parents=parents, offsets=np.array(offsets, float), G=G, P=P, fps=round(1 / dt))


# ours <- theirs. CMU's spine has the same number of links as ours.
SOURCE = dict(Hips='Hips', Spine='LowerBack', Spine1='Spine', Spine2='Spine1', Neck='Neck1', Head='Head',
              LeftShoulder='LeftShoulder', LeftArm='LeftArm', LeftForeArm='LeftForeArm', LeftHand='LeftHand',
              RightShoulder='RightShoulder', RightArm='RightArm', RightForeArm='RightForeArm', RightHand='RightHand',
              LeftUpLeg='LeftUpLeg', LeftLeg='LeftLeg', LeftFoot='LeftFoot', LeftToeBase='LeftToeBase',
              RightUpLeg='RightUpLeg', RightLeg='RightLeg', RightFoot='RightFoot', RightToeBase='RightToeBase')
# bones whose direction must match exactly: joint -> the source child that ends it
AIM = dict(LeftArm='LeftForeArm', LeftForeArm='LeftHand', RightArm='RightForeArm', RightForeArm='RightHand',
           LeftUpLeg='LeftLeg', LeftLeg='LeftFoot', RightUpLeg='RightLeg', RightLeg='RightFoot')
TURN = qaxis([0., 1, 0], np.array(np.pi / 2))    # CMU faces +Z, left at +X; ours faces +X, left at -Z


def retarget(path):
    """One BVH file onto the reference skeleton: global rotations, hip path in metres, at 120 fps.

    Frame 0 of every file is the converter's T-pose. It fixes the twist of each
    bone; for arm and leg bones the direction comes from the bone itself, so an
    8 degree droop in that T-pose cannot leak into every frame.
    """
    b = read_bvh(path); idx = {n: i for i, n in enumerate(b['names'])}
    G, P = b['G'], b['P']; F = len(G) - 1
    R = np.zeros((F, 22, 4))
    tl = qinv(TURN)
    for name, src in SOURCE.items():
        s = idx[src]; g0 = G[0, s]
        fix = qinv(g0)
        if name in AIM:
            d0 = qrot(g0, b['offsets'][idx[AIM[name]]])
            rest = OFFSET[J[AIM[name] if AIM[name] in J else name]]
            fix = qmul(fix, qbetween(qrot(tl, rest), d0))
        # Rg = TURN * S(t) * fix * TURN^-1
        R[:, J[name]] = qmul(qmul(TURN, qmul(G[1:, s], fix)), tl)
    leg = np.mean([np.linalg.norm(b['offsets'][idx[k]]) for k in ('LeftLeg', 'RightLeg')]) + \
        np.mean([np.linalg.norm(b['offsets'][idx[k]]) for k in ('LeftFoot', 'RightFoot')])
    scale = (-OFFSET[J['LeftLeg'], 1] - OFFSET[J['LeftFoot'], 1]) / leg
    # follow the middle of the two hip joints: that is what the legs hang from
    mid = (P[1:, idx['LeftUpLeg']] + P[1:, idx['RightUpLeg']]) / 2
    ours = (OFFSET[J['LeftUpLeg']] + OFFSET[J['RightUpLeg']]) / 2
    hips = qrot(TURN, mid) * scale - qrot(R[:, 0], ours)
    # a few takes have a captured frame of nothing at the start
    return dict(R=qnorm(R), hips=hips, fps=b['fps'], metres=leg * CMU_UNIT, scale=scale / CMU_UNIT)


def slice_take(t, a, b):
    return dict(t, R=t['R'][a:b], hips=t['hips'][a:b])
