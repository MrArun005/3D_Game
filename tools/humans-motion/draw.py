"""Capsule-man filmstrips, for looking at clips without a browser. Left limbs blue, right limbs red."""
import subprocess
import numpy as np
from PIL import Image, ImageDraw
from rig import J, PARENT, qrot, fk

BONES = [('Hips', 'Spine', .115, 'b'), ('Spine', 'Spine1', .12, 'b'), ('Spine1', 'Spine2', .125, 'b'), ('Spine2', 'Neck', .115, 'b'),
         ('Neck', 'Head', .05, 'h'),
         ('LeftArm', 'LeftForeArm', .045, 'L'), ('LeftForeArm', 'LeftHand', .036, 'L'),
         ('RightArm', 'RightForeArm', .045, 'R'), ('RightForeArm', 'RightHand', .036, 'R'),
         ('LeftUpLeg', 'LeftLeg', .072, 'L'), ('LeftLeg', 'LeftFoot', .048, 'L'),
         ('RightUpLeg', 'RightLeg', .072, 'R'), ('RightLeg', 'RightFoot', .048, 'R'),
         ('LeftFoot', 'LeftToeBase', .035, 'L'), ('RightFoot', 'RightToeBase', .035, 'R'),
         ('Spine2', 'LeftArm', .06, 'b'), ('Spine2', 'RightArm', .06, 'b'), ('Hips', 'LeftUpLeg', .09, 'b'), ('Hips', 'RightUpLeg', .09, 'b')]
TIPS = [('Head', (0.0, 0.1, 0), .095, 'h'), ('Head', (0.11, 0.06, 0), .02, 'h'),
        ('LeftHand', (0, 0, -.1), .035, 'L'), ('RightHand', (0, 0, .1), .035, 'R'),
        ('LeftToeBase', (.07, 0, 0), .025, 'L'), ('RightToeBase', (.07, 0, 0), .025, 'R')]
COL = {'b': (150, 150, 155), 'h': (215, 170, 130), 'L': (70, 120, 220), 'R': (215, 80, 70)}


def cam(view):
    if view == 'side': return np.array([[1., 0, 0], [0, 1, 0], [0, 0, 1]])      # looking from +Z: the right side is near
    if view == 'front': return np.array([[0, 0, -1.], [0, 1, 0], [1, 0, 0]])
    a = np.radians(35); c, s = np.cos(a), np.sin(a)                            # three-quarter, from the front right
    e = np.radians(12); ce, se = np.cos(e), np.sin(e)
    V = np.array([[s, 0, -c], [0, 1, 0], [c, 0, s]])
    return np.array([[1, 0, 0], [0, ce, -se], [0, se, ce]]) @ V


def man(d, P, R, view, ox, oy, k):
    """Draw one posed figure; P [22,3], R [22,4]; (ox, oy) is the pixel of the world origin."""
    M = cam(view); caps = []
    def add(a, b, r, c):
        a = M @ a; b = M @ b; caps.append(((a[2] + b[2]) / 2, a, b, r, c))
    for a, b, r, c in BONES: add(P[J[a]], P[J[b]], r, c)
    for a, tip, r, c in TIPS: add(P[J[a]] if a != 'Head' else P[J[a]] + qrot(R[J[a]], np.array([0., .06, 0])), P[J[a]] + qrot(R[J[a]], np.array(tip, float)), r, c)
    lo, hi = min(c[0] for c in caps), max(c[0] for c in caps)
    for z, a, b, r, c in sorted(caps, key=lambda c: c[0]):
        s = .6 + .4 * (z - lo) / (hi - lo + 1e-6); col = tuple(int(v * s) for v in COL[c]); dark = tuple(int(v * .55) for v in col)
        A = (ox + a[0] * k, oy - a[1] * k); B = (ox + b[0] * k, oy - b[1] * k)
        for rr, cc in ((r * k + 1.2, dark), (r * k, col)):
            for p in (A, B): d.ellipse([p[0] - rr, p[1] - rr, p[0] + rr, p[1] + rr], fill=cc)
            dx, dy = B[0] - A[0], B[1] - A[1]; L = (dx * dx + dy * dy) ** .5
            if L > .5:
                nx, ny = -dy / L * rr, dx / L * rr
                d.polygon([(A[0] + nx, A[1] + ny), (B[0] + nx, B[1] + ny), (B[0] - nx, B[1] - ny), (A[0] - nx, A[1] - ny)], fill=cc)


def strip(path, hips, rot, times, views=('side', 'front', 'three'), k=105, w=130, label='', spread=False):
    """One row per view, one column per frame. With `spread` the figure keeps its travel."""
    P, R = fk(hips, rot); h = int(k * 2.05)
    im = Image.new('RGB', (w * len(times), h * len(views) + 16), (238, 238, 234)); d = ImageDraw.Draw(im)
    d.text((4, 2), label, fill=(0, 0, 0))
    for v, view in enumerate(views):
        gy = 16 + h * v + int(k * 1.9)
        d.line([(0, gy), (im.width, gy)], fill=(120, 120, 110))
        for i, f in enumerate(times):
            f = int(f) % len(P); off = np.array([0. if spread else P[f, 0, 0], 0, 0. if spread else P[f, 0, 2]])
            man(d, P[f] - off, R[f], view, w * i + w // 2, gy, k)
            if v == 0: d.text((w * i + 4, 16), str(f), fill=(90, 90, 90))
    im.save(path)


def movie(path, frames_of, n, fps=30, size=(720, 400)):
    """frames_of(i, draw) paints frame i; encoded through ffmpeg."""
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % size, '-r', str(fps), '-i', '-',
                          '-pix_fmt', 'yuv420p', '-crf', '23', '-threads', '1', path], stdin=subprocess.PIPE)
    for i in range(n):
        im = Image.new('RGB', size, (238, 238, 234)); frames_of(i, ImageDraw.Draw(im)); p.stdin.write(im.tobytes())
    p.stdin.close(); p.wait()
