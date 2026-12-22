"""The game rig: 22 body joints (Mixamo names, identity rest rotations), one curl
joint per hand, and 12 derived helper bones that keep joints from collapsing.

`palette()` here and `writePalette()` in src/world/humanSkeleton.js are the same
arithmetic; test/humans.test.js holds the shipped data to the contract."""
import numpy as np

J = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
     'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
     'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
     'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
     'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
     'LeftFingers', 'RightFingers']
PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20, 9, 13]
HELP = ['LeftForeArmTwist', 'RightForeArmTwist', 'LeftArmRoll', 'RightArmRoll', 'LeftShoulderHalf', 'RightShoulderHalf',
        'LeftElbowHalf', 'RightElbowHalf', 'LeftHipHalf', 'RightHipHalf', 'LeftKneeHalf', 'RightKneeHalf']
BONES = J + HELP
B = {n: i for i, n in enumerate(BONES)}
NB = len(BONES)
# Mixamo-ish split of MakeHuman's 163 bones
MAP = {'root': 'Hips', 'spine05': 'Hips', 'spine04': 'Spine', 'spine03': 'Spine1', 'spine02': 'Spine1', 'spine01': 'Spine2',
       'neck01': 'Neck', 'neck02': 'Neck', 'neck03': 'Neck'}
SIDED = {'pelvis': 'Hips', 'breast': 'Spine2', 'clavicle': '%Shoulder', 'shoulder01': '%Shoulder', 'upperarm01': '%ArmRoll',
         'upperarm02': '%Arm', 'lowerarm01': '%ForeArm', 'lowerarm02': '%ForeArmTwist', 'wrist': '%Hand',
         'upperleg01': '%UpLeg', 'upperleg02': '%UpLeg', 'lowerleg01': '%Leg', 'lowerleg02': '%Leg', 'foot': '%Foot'}


def bone_of(name):
    if name in MAP:
        return MAP[name]
    if name[-2:] in ('.L', '.R'):
        s, b = ('Left' if name[-1] == 'L' else 'Right'), name[:-2]
        if b in SIDED:
            return SIDED[b].replace('%', s)
        if b.startswith('toe'):
            return s + 'ToeBase'
        if b.startswith('metacarpal') or b.startswith('finger1'):
            return s + 'Hand'
        if b.startswith('finger'):
            return s + 'Fingers'
    return 'Head'


def norm(a):
    return a / np.linalg.norm(a)


def frame(d, h):
    """Right-handed frame from a bone direction and a hinge axis."""
    d = norm(d); h = norm(h - d * h.dot(d))
    return np.stack([d, h, np.cross(d, h)], 1)


def q_of(R):
    w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2
    if w > 1e-3:
        return np.array([(R[2, 1] - R[1, 2]) / (4 * w), (R[0, 2] - R[2, 0]) / (4 * w), (R[1, 0] - R[0, 1]) / (4 * w), w])
    x = np.sqrt(max(0, 1 + R[0, 0] - R[1, 1] - R[2, 2])) / 2
    y = np.copysign(np.sqrt(max(0, 1 - R[0, 0] + R[1, 1] - R[2, 2])) / 2, R[0, 1] + R[1, 0])
    z = np.copysign(np.sqrt(max(0, 1 - R[0, 0] - R[1, 1] + R[2, 2])) / 2, R[0, 2] + R[2, 0])
    return np.array([x, y, z, w])


def m_of(q):
    x, y, z, w = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def half(q):
    q = q if q[3] >= 0 else -q
    return norm(q + np.array([0, 0, 0, 1]))


def twist_z(q):
    q = q if q[3] >= 0 else -q
    t = np.array([0, 0, q[2], q[3]])
    n = np.linalg.norm(t)
    return t / n if n > 1e-6 else np.array([0, 0, 0, 1.])


def conj(q):
    return q * np.array([-1, -1, -1, 1])


def mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])


def palette(q, offs, hips=None):
    """q: 24 local quaternions; offs: 24 rest offsets. -> 36 3x4 matrices, rest pose -> posed."""
    W = [None] * NB; P = [None] * NB; rest = np.zeros((NB, 3))
    for i, p in enumerate(PARENT):
        R = m_of(q[i])
        if p < 0:
            W[i], P[i], rest[i] = R, (offs[0] if hips is None else hips), offs[0]
        else:
            W[i], P[i], rest[i] = W[p] @ R, P[p] + W[p] @ offs[i], rest[p] + offs[i]
    for s, side in enumerate(('Left', 'Right')):
        g = lambda n: B[side + n]

        def put(name, parent, joint, rot):
            k = g(name); W[k] = W[parent] @ m_of(rot); P[k] = P[joint]; rest[k] = rest[joint]
        sh, a, f, h, u, l = g('Shoulder'), g('Arm'), g('ForeArm'), g('Hand'), g('UpLeg'), g('Leg')
        put('ForeArmTwist', f, f, half(twist_z(q[h])))
        roll = mul(q[a], conj(half(twist_z(q[a]))))          # the arm with half its twist taken back out
        put('ArmRoll', sh, a, roll)
        put('ShoulderHalf', sh, a, half(roll))
        put('ElbowHalf', a, f, half(q[f]))
        put('HipHalf', B['Hips'], u, half(q[u]))
        put('KneeHalf', u, l, half(q[l]))
    M = np.zeros((NB, 3, 4))
    for i in range(NB):
        M[i, :, :3] = W[i]; M[i, :, 3] = P[i] - W[i] @ rest[i]
    return M


def split_half(w):
    """Route the parent/child blend at big joints through the half-angle helper."""
    w = w.copy()
    pairs = []
    for s in ('Left', 'Right'):
        pairs += [([B['Spine2'], B[s + 'Shoulder']], [B[s + 'ArmRoll'], B[s + 'Arm']], B[s + 'ShoulderHalf']),
                  ([B[s + 'ArmRoll'], B[s + 'Arm']], [B[s + 'ForeArm'], B[s + 'ForeArmTwist']], B[s + 'ElbowHalf']),
                  ([B['Hips'], B['Spine']], [B[s + 'UpLeg']], B[s + 'HipHalf']),
                  ([B[s + 'UpLeg']], [B[s + 'Leg']], B[s + 'KneeHalf'])]
    for par, ch, h in pairs:
        p, c = w[:, par].sum(1), w[:, ch].sum(1)
        on = (p > 1e-4) & (c > 1e-4)
        t = np.where(on, c / np.maximum(p + c, 1e-9), 0)
        s = p + c
        np_, nc = s * np.maximum(0, 1 - 2 * t), s * np.maximum(0, 2 * t - 1)
        for cols, old, new in ((par, p, np_), (ch, c, nc)):
            k = np.where(on, new / np.maximum(old, 1e-9), 1)
            w[:, cols] *= k[:, None]
        w[:, h] += np.where(on, s - np_ - nc, 0)
    return w


def top4(w):
    i = np.argsort(-w, 1)[:, :4]
    x = np.take_along_axis(w, i, 1)
    x[x < .01] = 0
    return i, x / x.sum(1, keepdims=True)
