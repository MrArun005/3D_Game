"""Halstead Bay's people, step 1 of 2: bodies, clothes, weights, AO and the atlas.

  python build.py --mh <makehuman git checkout> --mhdata <unpacked makehuman-data .deb> --out <work dir>

Writes <out>/people.json + people.bin (full-resolution meshes, one entry per
person and part) and <out>/atlas_color.png + atlas_data.png. `pack.mjs` then
makes the LODs and the shipped GLB; `textures.sh` makes the KTX2 files. See README.md.

Order of work for one person:
  morph the base mesh -> relax the fingers -> fit clothes/hair/eyes ->
  derive the 22-joint skeleton -> INVERSE skinning into the T-pose.
The last step is the important one: MakeHuman sculpts people with the arms at
45 degrees. Rather than skinning them up into a T (which would bake shoulder
damage into the rest pose and add more when the arms come back down) every vertex
is placed where the game's own palette carries it exactly back to the sculpt.
"""
import argparse
import json
import math
import os

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from bpy import app as _bpy_app                      # noqa: F401  (loads mathutils)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import uniform_filter

import rig
from mh import Base
from people import PEOPLE

G = np.array([[0, 0, .1], [0, .1, 0], [-.1, 0, 0]])   # MakeHuman (dm, faces +Z) -> game (m, faces +X, left = -Z)
REG = dict(asis=0, top=1, bottom=2, hair=3, accent=4, shoe=5, eye=6, skin=7)
ATLAS, PAD = 4096, 6
Image.MAX_IMAGE_PIXELS = None


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rot(axis, a):
    x, y, z = rig.norm(axis); c, s = math.cos(a), math.sin(a)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def tri(faces):
    a = faces[:, [0, 1, 2]]; b = faces[:, [0, 2, 3]]
    t = np.stack([a, b], 1).reshape(-1, 3)
    return t


def normals(v, faces):
    t = tri(faces)
    n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    out = np.zeros_like(v)
    for k in range(3):
        np.add.at(out, t[:, k], n)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def components(faces, n):
    p = np.arange(n)

    def f(i):
        while p[i] != i:
            p[i] = p[p[i]]; i = p[i]
        return i
    for q in faces:
        a = f(q[0])
        for k in q[1:]:
            p[f(k)] = a
    return np.array([f(q[0]) for q in faces])


# ------------------------------------------------------------------ textures
class Tex:
    """Source images, loaded once, in linear-ish float only when needed."""
    cache = {}

    @classmethod
    def get(cls, path, mode='RGB'):
        k = (path, mode)
        if k not in cls.cache:
            im = Image.open(path)
            if mode == 'A':
                im = im.convert('RGBA').split()[3]
            else:
                im = im.convert(mode)
            cls.cache[k] = im
        return cls.cache[k]


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255


to_lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
to_srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 0) ** (1 / 2.4) - .055)


def raster(dst, tris_dst, tris_src, src):
    """Composite RGBA `src` onto RGB float `dst` through a list of triangle pairs (pixel coords)."""
    H, W = dst.shape[:2]; h, w = src.shape[:2]
    acc = np.zeros((H, W))
    for d, s in zip(tris_dst, tris_src):
        x0, y0 = np.floor(d.min(0)).astype(int); x1, y1 = np.ceil(d.max(0)).astype(int) + 1
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W), min(y1, H)
        if x1 <= x0 or y1 <= y0 or x1 - x0 > W // 3:
            continue
        den = (d[1, 1] - d[2, 1]) * (d[0, 0] - d[2, 0]) + (d[2, 0] - d[1, 0]) * (d[0, 1] - d[2, 1])
        if abs(den) < 1e-6:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        a = ((d[1, 1] - d[2, 1]) * (X - d[2, 0]) + (d[2, 0] - d[1, 0]) * (Y - d[2, 1])) / den
        b = ((d[2, 1] - d[0, 1]) * (X - d[2, 0]) + (d[0, 0] - d[2, 0]) * (Y - d[2, 1])) / den
        c = 1 - a - b
        m = (a >= -.02) & (b >= -.02) & (c >= -.02)
        u = np.clip((a * s[0, 0] + b * s[1, 0] + c * s[2, 0]).astype(int), 0, w - 1)
        v = np.clip((a * s[0, 1] + b * s[1, 1] + c * s[2, 1]).astype(int), 0, h - 1)
        al = src[v, u, 3] * m
        acc[y0:y1, x0:x1] = np.maximum(acc[y0:y1, x0:x1], al)
    return acc


class Atlas:
    """Rectangles of source texture -> rectangles of the 4096 atlas."""

    def __init__(self):
        self.tiles = {}

    def add(self, key, rect, size, scale, paint):
        """rect (u0,v0,u1,v1 in top-left image space) of a source `size` px wide; `paint(rect, w, h)` -> (rgb, data)."""
        if key in self.tiles:
            t = self.tiles[key]; r = t['rect']
            t['rect'] = (min(r[0], rect[0]), min(r[1], rect[1]), max(r[2], rect[2]), max(r[3], rect[3]))
        else:
            self.tiles[key] = dict(rect=rect, size=size, scale=scale, paint=paint)
        return key

    def pack(self):
        for k in np.arange(1.6, .3, -.02):
            boxes = []
            for key, t in self.tiles.items():
                r = t['rect']
                s = min(1, t['scale'] * (k if t['scale'] < 1 else 1))
                w = max(8, int(round((r[2] - r[0]) * t['size'] * s))); h = max(8, int(round((r[3] - r[1]) * t['size'] * s)))
                boxes.append((key, w + 2 * PAD, h + 2 * PAD))
            pos = self._fit(boxes)
            if pos:
                self.k = k
                break
        for key, w, h in boxes:
            self.tiles[key].update(x=pos[key][0] + PAD, y=pos[key][1] + PAD, w=w - 2 * PAD, h=h - 2 * PAD)

    def _fit(self, boxes):
        # skyline, bottom-left
        sky = [(0, 0, ATLAS)]; pos = {}
        for key, w, h in sorted(boxes, key=lambda b: (-b[2], -b[1], b[0])):
            best = None
            for i in range(len(sky)):
                x = sky[i][0]
                if x + w > ATLAS:
                    break
                y, j, left = 0, i, w
                while left > 0:
                    y = max(y, sky[j][1]); left -= sky[j][2]; j += 1
                if y + h <= ATLAS and (best is None or (y, x) < best[:2]):
                    best = (y, x)
            if best is None:
                return None
            y, x = best; pos[key] = (x, y); new = []
            for sx, sy, sw in sky:
                if sx + sw <= x or sx >= x + w:
                    new.append((sx, sy, sw)); continue
                if sx < x:
                    new.append((sx, sy, x - sx))
                if sx + sw > x + w:
                    new.append((x + w, sy, sx + sw - x - w))
            new.append((x, y + h, w)); new.sort()
            m = [new[0]]
            for s in new[1:]:
                if s[1] == m[-1][1]:
                    m[-1] = (m[-1][0], s[1], m[-1][2] + s[2])
                else:
                    m.append(s)
            sky = m
        return pos

    def uv(self, key, uv):
        """source uv (v up) -> atlas uv (v down, glTF)."""
        t = self.tiles[key]; r = t['rect']
        x = t['x'] + (uv[:, 0] - r[0]) / (r[2] - r[0]) * t['w']
        y = t['y'] + ((1 - uv[:, 1]) - r[1]) / (r[3] - r[1]) * t['h']
        return np.stack([x, y], 1) / ATLAS

    def draw(self):
        rgb = Image.new('RGB', (ATLAS, ATLAS), (128, 128, 128)); data = Image.new('RGB', (ATLAS // 2, ATLAS // 2), (128, 128, 255))
        for key, t in self.tiles.items():
            c, d = t['paint'](t['rect'], t['w'], t['h'])
            for im, q, s in ((rgb, c, 1), (data, d, 2)):
                w, h, x, y, p = t['w'] // s, t['h'] // s, t['x'] // s, t['y'] // s, PAD // s
                q = q.resize((w, h), Image.LANCZOS) if q.size != (w, h) else q
                e = Image.new('RGB', (w + 2 * p, h + 2 * p))
                e.paste(q.resize((w + 2 * p, h + 2 * p)), (0, 0))      # crude edge extend, then exact centre
                for bx, dst in (((0, 0, w, 1), (p, 0, w + p, p)), ((0, h - 1, w, h), (p, h + p, w + p, h + 2 * p)),
                                ((0, 0, 1, h), (0, p, p, h + p)), ((w - 1, 0, w, h), (w + p, p, w + 2 * p, h + p))):
                    e.paste(q.crop(bx).resize((dst[2] - dst[0], dst[3] - dst[1])), dst[:2])
                e.paste(q, (p, p)); im.paste(e, (x - p, y - p))
        return rgb, data


def crop(im, rect, w, h, res=Image.LANCZOS):
    W, H = im.size
    return im.resize((w, h), res, box=(max(0, rect[0] * W), max(0, rect[1] * H), min(W, rect[2] * W), min(H, rect[3] * H)))


def data_map(nrm, blue, w, h, strength=1.0):
    n = np.asarray(nrm, float) / 255 if nrm is not None else np.full((h, w, 3), .5)
    out = np.zeros((h, w, 3)); out[..., :2] = .5 + (n[..., :2] - .5) * strength; out[..., 2] = blue
    return Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8))


# logos printed on the source shirts and one shoe: (texture, rect in uv from top-left, offset to copy clean cloth from)
LOGOS = {
    'female_casualsuit01': [((.685, .125, .89, .335), (-.47, 0))], 'female_casualsuit02': [((.685, .125, .89, .335), (-.47, 0))],
    'female_sportsuit01': [((.685, .125, .89, .335), (-.47, 0))],
    'male_casualsuit04': [((.485, .10, .635, .24), (0, .13))], 'male_casualsuit02': [((.475, .09, .64, .25), (0, .14))],
    'male_casualsuit06': [((.19, .10, .31, .18), (0, .10)), ((.42, .09, .65, .22), (0, .14)), ((.72, .13, .80, .19), (0, .07))],
    'shoes06': [((.455, .79, .51, .84), (-.07, 0)), ((.45, .39, .56, .47), (0, -.07))],
}


def delogo(im, name):
    for (a, b, c, d), (dx, dy) in LOGOS.get(name, []):
        W, H = im.size
        box = [int(a * W), int(b * H), int(c * W), int(d * H)]
        src = im.crop((box[0] + int(dx * W), box[1] + int(dy * H), box[2] + int(dx * W), box[3] + int(dy * H)))
        m = Image.new('L', src.size, 0); g = max(4, src.size[0] // 14)
        ImageDraw.Draw(m).rounded_rectangle((g, g, src.size[0] - g, src.size[1] - g), g * 2, fill=255)
        im.paste(src, box[:2], m.filter(ImageFilter.GaussianBlur(g / 2)))
    return im


# ------------------------------------------------------------------ one person
def relax_fingers(base, v):
    """Curl each finger a little, phalanx by phalanx, with MakeHuman's own finger weights."""
    out = v.copy()
    for s in ('L', 'R'):
        h = lambda b: base.head(v, f'{b}.{s}')
        across = rig.norm(h('finger5-1') - h('finger2-1'))
        for f in range(1, 6):
            deg = {1: (10, 12, 12), 2: (10, 18, 10), 3: (14, 22, 12), 4: (17, 25, 13), 5: (19, 27, 14)}[f]
            pts = [h(f'finger{f}-{k}') for k in (1, 2, 3)]; d = rig.norm(pts[2] - pts[0])
            ax = across - d * across.dot(d) if f > 1 else np.cross(d, across)
            tip = np.array(base.tail(v, f'finger{f}-3.{s}'))
            # sign: the tip must move toward the palm (away from the back of the hand)
            palm = np.cross(across, h('finger3-1') - h('wrist')) * (1 if s == 'L' else -1)
            R0 = rot(ax, .3)
            if (R0 @ (tip - pts[0]) - (tip - pts[0])).dot(palm) < 0:
                ax = -ax
            R, P = np.eye(3), np.zeros(3)
            for k in range(3):
                R1 = R @ rot(ax, math.radians(deg[k])); P1 = R @ pts[k] + P - R1 @ pts[k]
                w = base.w[:, base.bone_names.index(f'finger{f}-{k + 1}.{s}')][:, None]
                out += w * ((v @ R1.T + P1) - v)
                R, P = R1, P1
    return out


def skeleton(base, v):
    """Joint positions in the sculpt, T-pose rest offsets, and the local rotations that carry T-pose to sculpt."""
    P = np.zeros((24, 3)); I = {n: i for i, n in enumerate(rig.J)}
    h = lambda b: G @ base.head(v, b)
    mix = lambda a, b, t: h(a) * (1 - t) + h(b) * t
    P[I['Hips']] = (h('upperleg01.L') + h('upperleg01.R')) / 2 + np.array([-.01, .03, 0])
    P[I['Spine']] = mix('spine05', 'spine04', .6); P[I['Spine1']] = mix('spine03', 'spine02', .4); P[I['Spine2']] = mix('spine02', 'spine01', .45)
    P[I['Neck']] = h('neck01'); P[I['Head']] = h('head')
    for S, s in (('Left', 'L'), ('Right', 'R')):
        for a, b in (('Shoulder', 'clavicle'), ('Arm', 'upperarm01'), ('ForeArm', 'lowerarm01'), ('Hand', 'wrist'), ('UpLeg', 'upperleg01'),
                     ('Leg', 'lowerleg01'), ('Foot', 'foot'), ('ToeBase', 'toe2-1')):
            P[I[S + a]] = h(f'{b}.{s}')
        P[I[S + 'Fingers']] = (h(f'finger2-1.{s}') + h(f'finger3-1.{s}') + h(f'finger4-1.{s}') + h(f'finger5-1.{s}')) / 4
    for a in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'):
        P[I[a], 2] = 0
    rest = np.zeros((24, 3)); W = [np.eye(3)] * 24           # W: T-pose -> sculpt world rotation per joint
    off = {i: P[i] - P[rig.PARENT[i]] for i in range(1, 24)}
    for S, z in (('Left', -1), ('Right', 1)):
        i = lambda n: I[S + n]
        up, lo = P[i('Leg')] - P[i('UpLeg')], P[i('Foot')] - P[i('Leg')]
        knee = np.array([0, 0, -1.])                              # flexing the knee takes the shin back: axis -Z
        W[i('UpLeg')] = rig.frame(up, knee) @ rig.frame(np.array([0, -1., 0]), knee).T
        W[i('Leg')] = rig.frame(lo, knee) @ rig.frame(np.array([0, -1., 0]), knee).T
        t = P[i('ToeBase')] - P[i('Foot')]; yaw = math.atan2(-t[2], t[0])
        W[i('Foot')] = W[i('ToeBase')] = rot(np.array([0, 1., 0]), yaw)
        off[i('Leg')] = np.array([0, -np.linalg.norm(up), 0]); off[i('Foot')] = np.array([0, -np.linalg.norm(lo), 0])
        off[i('ToeBase')] = np.array([math.hypot(t[0], t[2]), t[1], 0])
        a, f = P[i('ForeArm')] - P[i('Arm')], P[i('Hand')] - P[i('ForeArm')]
        d0, h0 = np.array([0, 0, float(z)]), np.array([0, float(z), 0])     # elbow flexion brings the forearm toward +X
        hinge = np.cross(a, f)
        W[i('Arm')] = rig.frame(a, hinge) @ rig.frame(d0, h0).T
        W[i('ForeArm')] = rig.frame(f, hinge) @ rig.frame(d0, h0).T
        s = 'L' if z < 0 else 'R'
        hd = h(f'finger3-1.{s}') - P[i('Hand')]; kn = h(f'finger5-1.{s}') - h(f'finger2-1.{s}')   # index -> little finger = -X in the T
        W[i('Hand')] = W[i('Fingers')] = rig.frame(hd, kn) @ rig.frame(d0, np.array([-1., 0, 0])).T
        off[i('ForeArm')] = d0 * np.linalg.norm(a); off[i('Hand')] = d0 * np.linalg.norm(f)
        off[i('Fingers')] = W[i('Hand')].T @ off[i('Fingers')]
        off[i('Shoulder')] = P[i('Shoulder')] - P[I['Spine2']]
    q = np.zeros((24, 4)); offs = np.zeros((24, 3)); offs[0] = P[0]
    for i in range(24):
        p = rig.PARENT[i]
        q[i] = rig.q_of(W[i] if p < 0 else W[p].T @ W[i])
        if p >= 0:
            offs[i] = off[i]
            rest[i] = rest[p] + off[i]
        else:
            rest[i] = P[0]
    deg = lambda a, b: math.degrees(math.acos(np.clip(rig.norm(a).dot(rig.norm(b)), -1, 1)))
    bend = deg(P[I['LeftForeArm']] - P[I['LeftArm']], P[I['LeftHand']] - P[I['LeftForeArm']])
    return offs, q, bend


def part_hair(base, v, q, P):
    """Fit the hair; `part` opens a fringe that hangs over an eye toward its own side."""
    if P.get('hair_scale'):
        o = base.head(v, 'head') + np.array([0, .8, .3]); q = o + (q - o) * P['hair_scale']
    if P.get('part'):
        eye = base.head(v, 'eye.L'); s, slide = P['part']                      # +1: it hangs on the person's left
        low = smoothstep(eye[1] + 1.0, eye[1] + .05, q[:, 1]); front = smoothstep(eye[2] - .9, eye[2] - .2, q[:, 2])
        x = q[:, 0] * s; k = low * front * smoothstep(-.75, -.1, x) * smoothstep(1.15, .5, x) * (.35 + .65 * smoothstep(eye[1] - 1.1, eye[1] - .4, q[:, 1]))
        q = q.copy(); q[:, 0] += s * slide * k; q[:, 2] -= .35 * slide * k      # round the side of the head
    return q


def bake_ao(bvh, pos, nrm, rays, reach=.45):
    ao = np.zeros(len(pos))
    for i, (p, n) in enumerate(zip(pos, nrm)):
        o = Vector(p + n * .004); hit = 0; tot = 0
        t = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0]); t /= np.linalg.norm(t); b = np.cross(n, t)
        for r in rays:
            d = t * r[0] + b * r[1] + n * r[2]
            sky = .55 + .45 * d[1]; tot += sky                    # light comes mostly from above
            h = bvh.ray_cast(o, Vector(d), reach)
            if h[0] is not None:
                hit += sky * (1 - .55 * h[3] / reach)
        ao[i] = 1 - hit / tot
    return ao


def build(base, P, atlas, rng):
    p = dict(gender=1 if P['sex'] == 'm' else 0, age=P['age'], muscle=P['muscle'], weight=P['weight'], race=P['race'],
             cup=P.get('cup', .5), firm=P.get('firm', .5), extra=dict(P['face']))
    a = p['race'].get('asian', 0), p['race'].get('african', 0)
    r = lambda k: float(rng.normal(0, k))
    for name, k in (('nose/nose-scale-horiz:decr:incr', .12), ('nose/nose-trans:down:up', .15), ('mouth/mouth-scale-horiz:decr:incr', .15),
                    ('mouth/mouth-trans:down:up', .15), ('chin/chin-height:decr:incr', .12), ('eyes/#-eye-trans:in:out', .12), ('forehead/forehead-scale-vert:decr:incr', .15),
                    ('chin/chin-width:decr:incr', .12)):
        p['extra'].setdefault(name, r(k))
    exp = max(p['race'], key=p['race'].get)
    p['extra'][f'expression/units/{exp}/mouth-corner-puller'] = P.get('smile', .12)     # a resting face, not a mannequin's
    lo, hi = 0., 1.                                        # find the height factor that gives this person's centimetres
    for _ in range(9):
        p['height'] = (lo + hi) / 2; v = base.morph(p); y = v[:13380, 1]
        if (y.max() - y.min()) * 10 < P['cm']:
            lo = p['height']
        else:
            hi = p['height']
    skin_v = relax_fingers(base, v)
    parts = []

    cloth = base.clo('clothes', P['cloth']); shoes = base.clo('clothes', P['shoes'])
    hair = base.clo('hair', P['hair']) if P['hair'] else None; eyes = base.clo('eyes', 'low-poly')
    gone = np.zeros(len(v), bool); gone[cloth['dele']] = True; gone[shoes['dele']] = True

    # --- body
    f, fuv = base.faces, base.fuv
    keep = ~gone[f].all(1)
    c = np.stack([base.vt[fuv][..., 0].mean(1), 1 - base.vt[fuv][..., 1].mean(1)], 1)
    keep &= ~((c[:, 0] > .75) & (c[:, 1] > .855)) & ~((c[:, 0] < .16) & (c[:, 1] > .355) & (c[:, 1] < .465))   # mouth cavity, eye sockets
    comp = components(f[keep], len(v)); ids, n = np.unique(comp, return_counts=True)        # stray patches left under a shirt
    keep[np.where(keep)[0][np.isin(comp, ids[n < 60])]] = False
    body_n = normals(skin_v, f)
    zone = np.where((c[:, 0] > .775) & (c[:, 1] > .36) & (c[:, 1] < .67), 0, np.where((c[:, 1] > .80) & (c[:, 0] > .355) & (c[:, 0] < .77), 2, np.where(c[:, 0] > .63, 1, 3)))
    sk = P['skin']; path = lambda n: os.path.join(base.assets, 'skins/textures', n + '.png')
    size = 2048

    def skin_img():
        a_ = to_lin(np.asarray(Tex.get(path(sk[0])).resize((size, size), Image.LANCZOS), np.float32) / 255)
        if sk[1]:
            b_ = to_lin(np.asarray(Tex.get(path(sk[1])).resize((size, size), Image.LANCZOS), np.float32) / 255)
            a_ = np.exp(np.log(np.maximum(a_, 1e-3)) * (1 - sk[2]) + np.log(np.maximum(b_, 1e-3)) * sk[2])
        return to_srgb(a_)
    holder = {}
    hair_v = part_hair(base, v, base.fit(v, hair), P) if hair else None

    def used(im, m):
        # only what the visible faces use: everything else becomes one flat skin tone (and nobody ships undressed)
        k = Image.new('L', (size, size), 0); d = ImageDraw.Draw(k)
        for u in fuv[m]:
            d.polygon([(base.vt[i][0] * size, (1 - base.vt[i][1]) * size) for i in u], fill=255)
        k = np.asarray(k.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(5)), float)[..., None] / 255
        return im * k + np.median(im[k[..., 0] > .9], 0) * (1 - k)

    def face_img():
        if 'face' in holder:
            return holder['face']
        im = skin_img()
        tris = tri(f); tuv = tri(fuv)
        ok = np.where(np.repeat(c[:, 0] > .77, 2) & np.repeat(keep, 2))[0]
        bvh = BVHTree.FromPolygons([Vector(x) for x in v], [tuple(int(k) for k in t) for t in tris[ok]])
        px = np.stack([base.vt[:, 0], 1 - base.vt[:, 1]], 1) * size

        def project(clo, img, colour, k):
            q = base.fit(v, clo); m = np.zeros((len(q), 2))
            for i, x in enumerate(q):
                loc, _, fi, _ = bvh.find_nearest(Vector(x)); t = tris[ok[fi]]; tu = tuv[ok[fi]]
                A = np.stack([v[t[0]] - v[t[2]], v[t[1]] - v[t[2]]], 1); b, *_ = np.linalg.lstsq(A, np.array(loc) - v[t[2]], rcond=None)
                m[i] = b[0] * px[tu[0]] + b[1] * px[tu[1]] + (1 - b.sum()) * px[tu[2]]
            t = tri(clo['faces']); s = np.asarray(img, float) / 255
            suv = np.stack([clo['vt'][:, 0] * s.shape[1], (1 - clo['vt'][:, 1]) * s.shape[0]], 1)[tri(clo['fuv'])]
            acc = raster(im, m[t], suv, s) * k
            acc = np.asarray(Image.fromarray((np.clip(acc, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)), float)[..., None] / 255
            return im * (1 - acc) + acc * colour
        bc = hexrgb(P.get('browcol', P['haircol'][0])) * .75
        b = base.clo('eyebrows', P['brow']); im = project(b, Tex.get(b['png'][0], 'RGBA'), bc, .85 * P['browk'])
        l = base.clo('eyelashes', 'eyelashes02'); im = project(l, Tex.get(l['png'][0], 'RGBA'), np.array([.09, .06, .05]), .8 if P['sex'] == 'f' else .45)
        if P.get('beard'):
            # stubble: a noisy darkening of the beard area, drawn in the face's own surface coordinates
            vv = v; lip = base.joint(v, 'jaw____tail') if 'jaw____tail' in base.joints else base.tail(v, 'jaw')
            nose = base.head(v, 'special01') if 'special01' in base.bones else lip
            hv = base.head(v, 'head'); ey = base.head(v, 'eye.L')
            top = lip[1] + (ey[1] - lip[1]) * .42
            y, z = vv[:, 1], vv[:, 2]
            k = smoothstep(top + .1, top - .18, y) * smoothstep(hv[2] - .1, hv[2] + .35, z) * smoothstep(lip[1] - .75, lip[1] - .3, y)
            side = np.abs(vv[:, 0]); burn = smoothstep(top + 1.1, top - .1, y) * smoothstep(.55, .75, side) * smoothstep(hv[2] - .1, hv[2] + .25, z)
            k = np.maximum(k, burn * .9)
            fld = np.zeros((size, size))
            W = Image.new('F', (size, size)); d = ImageDraw.Draw(W)
            for t, u in zip(tris[ok], tuv[ok]):
                d.polygon([tuple(px[j]) for j in u], fill=float(k[t].mean()))
            fld = np.asarray(Image.fromarray((np.asarray(W) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), float) / 255
            red = im[..., 0] - im[..., 1]; lips = smoothstep(.20, .30, red / np.maximum(im.max(-1), .05) - np.median((red / np.maximum(im.max(-1), .05))[fld > .3]))
            g = np.random.default_rng(5).normal(0, 1, (size, size)); g = np.asarray(Image.fromarray((np.clip(g * .25 + .5, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.9)), float) / 255
            g = np.clip((g - g.mean()) / g.std() * .13 + .62, 0, 1)
            m = (fld * (1 - lips) * P['beard'] * g)[..., None]
            im = im * (1 - m) + m * hexrgb(P['haircol'][0]) * .8
        if hair:
            # the scalp under the hair takes its colour, or every parting shows a bald head
            hb = BVHTree.FromPolygons([Vector(x) for x in hair_v], [tuple(int(k) for k in t) for t in tri(hair['faces'])])
            alpha = np.asarray(Tex.get([x for x in hair['png'] if 'diffuse' in x][0], 'A').resize((512, 512)), float) / 255; ht, hu = tri(hair['faces']), tri(hair['fuv'])

            def solid(h):
                if h[0] is None:
                    return False
                T = hair_v[ht[h[2]]]; b, *_ = np.linalg.lstsq(np.stack([T[0] - T[2], T[1] - T[2]], 1), np.array(h[0]) - T[2], rcond=None)
                u = b[0] * hair['vt'][hu[h[2], 0]] + b[1] * hair['vt'][hu[h[2], 1]] + (1 - b.sum()) * hair['vt'][hu[h[2], 2]]
                return alpha[int(np.clip((1 - u[1]) * 511, 0, 511)), int(np.clip(u[0] * 511, 0, 511))] > .6
            near = np.zeros(len(v)); hy = base.head(v, 'head'); eye = base.head(v, 'eye.L')
            for i in np.unique(f[keep & (c[:, 0] > .63)]):
                p = v[i]
                if p[1] < hy[1] or (abs(p[0]) > .72 and p[1] < eye[1] + .35):       # neck; ears
                    continue
                hit = [solid(hb.ray_cast(Vector(p - body_n[i] * .05), Vector(rig.norm(body_n[i] + o)), .7)) for o in ([0, 0, 0], [0, -.5, 0], [0, .5, 0], [0, 0, .5])]
                near[i] = float(all(hit))
            W = Image.new('L', (size, size)); d = ImageDraw.Draw(W); al = np.where(np.repeat(c[:, 0] > .63, 2))[0]
            for t, u in zip(tris[al], tuv[al]):
                d.polygon([tuple(px[j]) for j in u], fill=int(255 * near[t].min()))
            k = np.asarray(W.filter(ImageFilter.GaussianBlur(5)), float)[..., None] / 255 * .85
            im = im * (1 - k) + k * hexrgb(P['haircol'][0]) * .55
        holder['face'] = np.clip(im, 0, 1)
        return holder['face']

    def paint_skin(img):
        def go(rect, w, h):
            src = Image.fromarray((img() * 255 + .5).astype(np.uint8))
            col = crop(src, rect, w, h)
            g = np.asarray(crop(src.convert('L').filter(ImageFilter.GaussianBlur(1)), rect, w, h), float) / 255      # pores and creases, from the painted luminance
            g = g - np.asarray(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), float) / 255
            n = np.stack([.5 - np.gradient(g, axis=1) * 2.2, .5 + np.gradient(g, axis=0) * 2.2, np.ones_like(g)], -1)
            return col, data_map(n * 255, 1.0, w, h)
        return go
    limb = '|'.join(str(x) for x in sk)
    for z, key, sc, img in ((0, 'face:' + P['name'], 1, face_img), (1, 'scalp:' + P['name'], .24 if hair else .4, face_img), (2, 'hand:' + limb, .42, skin_img), (3, 'skin:' + P['name'], .3, skin_img)):
        m = keep & (zone == z)
        if not m.any():
            continue
        parts.append(dict(kind=['face', 'scalp', 'hand', 'skin'][z], pos=skin_v, nrm=body_n, faces=f[m], uv=base.vt, fuv=fuv[m], w=base.w, tile=key, region=np.full(m.sum(), REG['skin'])))
        q = base.vt[fuv[m]].reshape(-1, 2)
        atlas.add(key, (q[:, 0].min(), 1 - q[:, 1].max(), q[:, 0].max(), 1 - q[:, 1].min()), size, sc, paint_skin(lambda img=img, m=m: used(img(), m)))

    # --- clothes and shoes
    def wear(clo, kind, scale):
        q = base.fit(v, clo); w = base.fit_weights(clo); fc, fu = clo['faces'], clo['fuv']
        comp = components(fc, len(q)); cy = q[fc][..., 1].mean(1); reg = np.zeros(len(fc), int)
        if kind == 'shoe' and P['cloth'] not in ('female_elegantsuit01', 'female_casualsuit02'):
            sock = np.isin(np.arange(len(q)), fc[np.array([(comp == i).sum() for i in comp]) == 126])   # both socks are 126-quad tubes
            for sd in (-1, 1):
                m = sock & (q[:, 0] * sd > 0); y0, y1 = q[m, 1].min(), q[m, 1].max(); a = q[m].mean(0)
                t = smoothstep(y0 + .1, y0 + .7, q[m, 1])[:, None]
                q[m] = q[m] * (1 - t) + t * np.stack([a[0] + (q[m, 0] - a[0]) * .8, np.minimum(q[m, 1], y0 + .9), a[2] + (q[m, 2] - a[2]) * .8], 1)
        dif = [x for x in clo['png'] if 'diffuse' in x][0]
        lum = np.asarray(Tex.get(dif).resize((512, 512)).convert('L'), float)
        cu = np.stack([clo['vt'][fu][..., 0].mean(1), 1 - clo['vt'][fu][..., 1].mean(1)], 1)
        fl = lum[np.clip((cu[:, 1] * 511).astype(int), 0, 511), np.clip((cu[:, 0] * 511).astype(int), 0, 511)]
        if kind == 'shoe':
            reg[:] = REG['shoe']
        elif clo['name'] == 'male_casualsuit01':
            isl = components(fu, len(clo['vt']))
            for i in np.unique(isl):
                reg[isl == i] = REG['bottom'] if cy[isl == i].mean() < .6 else REG['top']
        elif clo['name'] == 'male_elegantsuit01':
            reg[:] = np.where(((cu[:, 0] > .325) & (cu[:, 0] < .39) & (cu[:, 1] < .46)) | ((cu[:, 0] > .345) & (cu[:, 0] < .49) & (cu[:, 1] < .10)) | ((cu[:, 0] > .355) & (cu[:, 0] < .42) & (cu[:, 1] < .185)) | ((cu[:, 0] > .89) & (cu[:, 1] > .39) & (cu[:, 1] < .46)), REG['asis'], REG['top'])
        else:
            for i in np.unique(comp):
                m = comp == i; my = cy[m].mean()
                k = REG['bottom'] if my < .9 else REG['top']
                if clo['name'] == 'male_worksuit01':
                    k = REG['top'] if fl[m].mean() > 200 else REG['bottom']
                if clo['name'] == 'male_casualsuit05' and m.sum() in (308,):
                    k = REG['accent']
                reg[m] = k

        def paint(rect, w_, h_):
            im = delogo(Tex.get(dif).copy(), clo['name'])
            px = np.asarray(crop(im, rect, w_, h_), float) / 255
            mask = Image.new('L', (w_, h_), 0); d = ImageDraw.Draw(mask)
            sx = w_ / (rect[2] - rect[0]); sy = h_ / (rect[3] - rect[1])
            for u, k in zip(fu, reg):
                d.polygon([((clo['vt'][i][0] - rect[0]) * sx, ((1 - clo['vt'][i][1]) - rect[1]) * sy) for i in u], fill=int(k) + 1, outline=int(k) + 1)
            mk = np.asarray(mask); lin = to_lin(px); out = px.copy()
            y = lin @ np.array([.25, .55, .20])
            tint = [REG['top'], REG['bottom'], REG['accent']] + ([REG['shoe']] if clo['name'] == 'shoes06' else [])
            for k in tint:
                on = mk == k + 1
                if not on.any():
                    continue
                g = y / np.median(y[on])
                if k == REG['top'] and clo['name'] in ('male_casualsuit03', 'female_elegantsuit01') or k == REG['accent']:
                    g = 1 + (g - 1) * .45                                           # the source stripes are near-black on red
                elif k == REG['bottom']:
                    g = 1 + (g - 1) * .7                                            # a tamer stone-wash
                out[on] = to_srgb(np.clip(g, .12, 1.95) * .5)[on][:, None]
            # the source's pale background bleeds into every seam: trust only pixels well inside an island, spread them outward
            core = np.asarray(mask.point(lambda q: 255 if q else 0).filter(ImageFilter.MinFilter(5)), float) / 255
            thin = (np.asarray(Image.fromarray((core * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))) == 0) & (mk > 0)
            core = np.maximum(core, thin)                                           # islands too thin to have an inside keep what they have
            num, den = out * core[..., None], core
            fill, have = np.zeros_like(out), np.zeros_like(core)
            for rad in (2, 5, 14):
                bl = lambda q: uniform_filter(q, 2 * rad + 1)
                d2 = bl(den); c2 = np.stack([bl(num[..., i]) for i in range(3)], -1) / np.maximum(d2, 1e-6)[..., None]
                new = (have == 0) & (d2 > 1e-3); fill[new] = c2[new]; have[new] = 1
            fill[have == 0] = np.median(out[mk > 0], 0)
            out = np.where(core[..., None] > .5, out, fill)
            im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8))
            nf = [x for x in clo['png'] if 'normal' in x]; af = [x for x in clo['png'] if '_ao' in x]
            W2, H2 = max(4, w_ // 2), max(4, h_ // 2)
            n = crop(Tex.get(nf[0]), rect, W2, H2) if nf else None
            ao = np.asarray(crop(Tex.get(af[0], 'L'), rect, W2, H2), float) / 255 if af else 1.0
            on = np.asarray(mask.point(lambda q: 255 if q else 0).filter(ImageFilter.MaxFilter(9)).resize((W2, H2)), float) / 255
            dm = np.asarray(data_map(n, ao, W2, H2), float) * on[..., None] + np.array([128, 128, 255]) * (1 - on[..., None])
            return im, Image.fromarray((dm + .5).astype(np.uint8))
        parts.append(dict(kind=kind, pos=q, nrm=normals(q, fc), faces=fc, uv=clo['vt'], fuv=fu, w=w, tile=clo['name'], region=reg))
        u = clo['vt'][fu].reshape(-1, 2)
        atlas.add(clo['name'], (u[:, 0].min(), 1 - u[:, 1].max(), u[:, 0].max(), 1 - u[:, 1].min()), 2048 if kind == 'cloth' else 1024, scale, paint)
    wear(cloth, 'cloth', .36); wear(shoes, 'shoe', .36)

    # --- hair: rides the head, long hair rests on the shoulders
    if hair:
        q = hair_v
        hw = np.zeros((len(q), len(base.bone_names))); hy, sy = base.head(v, 'head')[1], base.head(v, 'upperarm01.L')[1]
        t = .75 * smoothstep(hy - .1, sy - .4, q[:, 1]); hw[:, base.bone_names.index('head')] = 1 - t; hw[:, base.bone_names.index('spine02')] = t
        hn = normals(q, hair['faces']); ctr = base.head(v, 'head') + np.array([0, .9, .1]); dome = q - ctr; dome /= np.linalg.norm(dome, axis=1, keepdims=True)
        k = .85 if hair['name'] == 'afro01' else .3
        hn = rig_norm(hn * (1 - k) + dome * k)                                     # softer shading for loose cards

        def paint_hair(rect, w_, h_):
            im = Tex.get([x for x in hair['png'] if 'diffuse' in x][0], 'RGBA')
            c4 = np.asarray(crop(im, rect, w_, h_), float) / 255
            y = to_lin(c4[..., :3]) @ np.array([.3, .5, .2]); on = c4[..., 3] > .5
            md = np.median(y[on]); g = (y + md * .35) / (md * 1.35)                      # lift the blackest strands so a pale tint can show
            g = np.clip(1 + (g - 1) * (.7 if hair['name'] == 'afro01' else 1), .3, 1.9) * .5; g[~on] = g[~on] * 0 + .5
            g = np.where(on, g, np.asarray(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), float) / 255)
            col = Image.fromarray((np.repeat(to_srgb(g)[..., None], 3, -1) * 255 + .5).astype(np.uint8))
            W2, H2 = max(4, w_ // 2), max(4, h_ // 2)
            al = np.asarray(crop(im.split()[3], rect, W2, H2), float) / 255
            if hair['name'] == 'afro01':
                al = np.clip(al * 1.9, 0, 1)
            n = np.asarray(col.convert('L').resize((W2, H2), Image.LANCZOS), float) / 255                  # strands
            n = np.stack([.5 - np.gradient(n, axis=1) * 1.6, .5 + np.gradient(n, axis=0) * 1.6, n], -1)
            return col, data_map(np.clip(n, 0, 1) * 255, al, W2, H2)
        parts.append(dict(kind='hair', pos=q, nrm=hn, faces=hair['faces'], uv=hair['vt'], fuv=hair['fuv'], w=hw, tile=hair['name'], region=np.full(len(hair['faces']), REG['hair'])))
        u = hair['vt'][hair['fuv']].reshape(-1, 2)
        atlas.add(hair['name'], (u[:, 0].min(), 1 - u[:, 1].max(), u[:, 0].max(), 1 - u[:, 1].min()), 2048, .30, paint_hair)

    # --- eyes
    q = base.fit(v, eyes); ew = np.zeros((len(q), len(base.bone_names))); ew[:, base.bone_names.index('head')] = 1
    eu = 1 - 0 * eyes['vt']
    fe = eyes['faces']; cu = eyes['vt'][eyes['fuv']].mean(1)
    front = G @ np.array([0, 0, 1.])
    m = (normals(q, fe)[fe].mean(1)[:, 2] > -.35)
    tex = os.path.join(base.assets, 'eyes/materials', P['eyes'] + '_eye.png')

    def paint_eye(rect, w_, h_):
        im = np.asarray(crop(Tex.get(tex), rect, w_, h_), float) / 255
        g = im.mean(-1, keepdims=True); im = g + (im - g) * (.5 if P['eyes'] != 'brown' else .62)         # the source irises are neon
        im = im * (np.array([.90, .89, .88]) if P['eyes'] != 'brown' else np.array([.88, .90, .86]))
        return Image.fromarray((im * 255).astype(np.uint8)), data_map(None, 1.0, w_ // 2, h_ // 2)
    parts.append(dict(kind='eye', pos=q, nrm=normals(q, fe), faces=fe[m], uv=eyes['vt'], fuv=eyes['fuv'][m], w=ew, tile='eye_' + P['eyes'], region=np.full(m.sum(), REG['eye'])))
    u = eyes['vt'][eyes['fuv'][m]].reshape(-1, 2)
    atlas.add('eye_' + P['eyes'], (u[:, 0].min(), 1 - u[:, 1].max(), u[:, 0].max(), 1 - u[:, 1].min()), 1024, .22, paint_eye)

    # --- skeleton, weights, inverse skinning into the T-pose
    offs, q, bend = skeleton(base, v)
    M = rig.palette(q, offs)
    M4 = np.zeros((rig.NB, 4, 4)); M4[:, :3] = M; M4[:, 3, 3] = 1
    col = np.array([rig.B[rig.bone_of(b)] for b in base.bone_names])
    out = []
    for t in parts:
        w = np.zeros((len(t['pos']), rig.NB))
        for b in range(len(col)):
            w[:, col[b]] += t['w'][:, b]
        w[w.sum(1) < 1e-6, rig.B['Head']] = 1
        w /= w.sum(1, keepdims=True)
        i4, w4 = rig.top4(rig.split_half(w))
        A = (M4[i4] * w4[..., None, None]).sum(1)
        g = t['pos'] @ G.T; n = t['nrm'] @ (G * 10).T
        T = np.linalg.solve(A, np.concatenate([g, np.ones((len(g), 1))], 1)[..., None])[:, :3, 0]
        N = rig_norm(np.einsum('nji,nj->ni', A[:, :3, :3], n))
        out.append(dict(t, pos=T, nrm=N, sculpt=g, sculptN=n, i4=i4, w4=w4))
    sole = min(t['pos'][:, 1].min() for t in out if t['kind'] == 'shoe')
    at = np.array([offs[0, 0], sole, 0])                   # soles on y = 0, hips over the origin
    for t in out:
        t['pos'] -= at; t['sculpt'] -= at
    offs[0] -= at
    return out, offs, bend


def rig_norm(a):
    return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-12)


def main():
    ap = argparse.ArgumentParser()
    for k in ('mh', 'mhdata', 'out'):
        ap.add_argument('--' + k, required=True)
    ap.add_argument('--only'); ap.add_argument('--no-ao', action='store_true'); ap.add_argument('--no-tex', action='store_true')
    A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
    base = Base(A.mh, A.mhdata); atlas = Atlas(); made = []
    for i, P in enumerate(PEOPLE):
        if A.only and P['name'] not in A.only.split(','):
            continue
        made.append((P, *build(base, P, atlas, np.random.default_rng(100 + i))))
        print(P['name'], 'hip', made[-1][2][0].round(3), 'height', round(max(t['pos'][:, 1].max() for t in made[-1][1]), 3), 'elbow bend', round(made[-1][3], 1), flush=True)
    atlas.pack(); print('atlas scale', round(atlas.k, 2))
    rng = np.random.default_rng(3); n = 48
    u = (np.arange(n) + .5) / n; ph = np.arange(n) * 2.399963; rr = np.sqrt(u); rays = np.stack([rr * np.cos(ph), rr * np.sin(ph), np.sqrt(1 - u)], 1)
    blob = bytearray(); man = []

    def put(a, ty):
        a = np.ascontiguousarray(a, ty); o = len(blob); blob.extend(a.tobytes()); blob.extend(b'\0' * (-len(blob) % 4))
        return [o, int(a.size)]
    for P, parts, offs, _ in made:
        if not A.no_ao:
            V, F, o = [], [], 0
            for t in parts:
                if t['kind'] == 'eye':
                    continue
                V += [Vector(x) for x in t['sculpt']]; F += [tuple(int(k) + o for k in x) for x in tri(t['faces'])]; o += len(t['sculpt'])
            bvh = BVHTree.FromPolygons(V, F)
        ent = dict(name=P['name'], sex=P['sex'], offsets=np.round(offs, 5).tolist(), parts=[],
                   palette={k: P.get(k) for k in ('top', 'bottom', 'accent', 'hair', 'shoe')})
        ent['palette']['hair'] = P['haircol']
        ent['palette']['bottom'] = P['bottom'] or P['top']; ent['palette']['accent'] = P.get('accent') or ['#ffffff']
        for t in parts:
            key = np.stack([tri(t['faces']).ravel(), tri(t['fuv']).ravel(), np.repeat(t['region'], 6)], 1)
            uq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1, 3)
            inv = inv[(inv[:, 0] != inv[:, 1]) & (inv[:, 1] != inv[:, 2]) & (inv[:, 0] != inv[:, 2])]
            used, vi = np.unique(uq[:, 0], return_inverse=True)
            if A.no_ao or t['kind'] == 'eye':
                ao = np.full(len(used), .8 if t['kind'] == 'eye' else 1.0)
            else:
                ao = bake_ao(bvh, t['sculpt'][used], t['sculptN'][used], rays)
                if t['kind'] == 'hair':
                    ao = .45 + .55 * ao
            vi = vi.ravel(); v = uq[:, 0]
            ent['parts'].append(dict(kind=t['kind'], n=len(uq), pos=put(t['pos'][v], '<f4'), nrm=put(t['nrm'][v], '<f4'), uv=put(atlas.uv(t['tile'], t['uv'][uq[:, 1]]), '<f4'),
                                     joints=put(t['i4'][v], 'u1'), weights=put(t['w4'][v], '<f4'), region=put(uq[:, 2], 'u1'), ao=put(ao[vi], '<f4'), index=put(inv, '<u4')))
        man.append(ent); print('meshed', P['name'], sum(p['index'][1] // 3 for p in ent['parts']), flush=True)
    open(os.path.join(A.out, 'people.bin'), 'wb').write(bytes(blob))
    json.dump(dict(bones=rig.BONES, joints=rig.J, parents=rig.PARENT, regions=REG, people=man), open(os.path.join(A.out, 'people.json'), 'w'))
    if not A.no_tex:
        a, b = atlas.draw(); a.save(os.path.join(A.out, 'atlas_color.png')); b.save(os.path.join(A.out, 'atlas_data.png'))
        json.dump({k: [t['x'], t['y'], t['w'], t['h']] for k, t in atlas.tiles.items()}, open(os.path.join(A.out, 'atlas.json'), 'w'))


if __name__ == '__main__':
    main()
