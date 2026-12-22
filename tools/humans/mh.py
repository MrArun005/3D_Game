"""MakeHuman data reader: base mesh, morph targets, .mhclo fitting, skin weights.

Only DATA files are read here (CC0 1.0, see THIRD_PARTY.md); none of MakeHuman's
AGPL program code is used or imported. The target-mixing rule (product of the
macro factors) and the .mhclo format (three base vertices, three weights, one
scaled offset) are re-implemented from the file formats.
"""
import glob
import json
import os

import numpy as np


class Base:
    def __init__(self, mh_repo, mh_data):
        self.data = os.path.join(mh_repo, 'makehuman/data')   # base mesh, targets, rig (git, CC0 headers)
        self.assets = os.path.join(mh_data, 'usr/share/makehuman/data')   # clothes, hair, skins
        v, vt, faces, fuv, grp, g = [], [], [], [], [], ''
        for line in open(os.path.join(self.data, '3dobjs/base.obj')):
            s = line.split()
            if not s:
                continue
            if s[0] == 'v':
                v.append([float(x) for x in s[1:4]])
            elif s[0] == 'vt':
                vt.append([float(s[1]), float(s[2])])
            elif s[0] == 'g':
                g = s[1]
            elif s[0] == 'f' and g == 'body':
                p = [x.split('/') for x in s[1:]]
                if len(p) == 3:
                    p.append(p[0])
                faces.append([int(x[0]) - 1 for x in p])
                fuv.append([int(x[1]) - 1 for x in p])
        self.v = np.array(v)
        self.vt = np.array(vt)
        self.faces = np.array(faces)
        self.fuv = np.array(fuv)
        rig = json.load(open(os.path.join(self.data, 'rigs/default.mhskel')))
        self.bones, self.joints = rig['bones'], rig['joints']
        w = json.load(open(os.path.join(self.data, 'rigs/default_weights.mhw')))['weights']
        self.bone_names = list(self.bones)
        self.w = np.zeros((len(self.v), len(self.bone_names)))
        for b, pairs in w.items():
            if b in self.bones and pairs:
                a = np.array(pairs)
                self.w[a[:, 0].astype(int), self.bone_names.index(b)] = a[:, 1]
        s = self.w.sum(1, keepdims=True)
        self.w = np.divide(self.w, s, out=np.zeros_like(self.w), where=s > 0)
        self._t = {}

    # ---- morph targets
    def target(self, name):
        if name not in self._t:
            path = os.path.join(self.data, 'targets', name + '.target')
            if not os.path.exists(path):
                self._t[name] = None
            else:
                a = np.array([[float(x) for x in l.split()] for l in open(path) if l.strip() and l[0] != '#'])
                self._t[name] = (a[:, 0].astype(int), a[:, 1:4]) if len(a) else None
        return self._t[name]

    def morph(self, p):
        """p: gender 0 F..1 M, age 0.5 young..1 old, muscle, weight, height, prop, race{}, cup, firm, extra{}"""
        v = self.v.copy()

        def add(name, k):
            t = self.target(name)
            if t is not None and abs(k) > 1e-4:
                v[t[0]] += t[1] * k
        tri = lambda x, lo, mid, hi: {lo: max(0, 1 - 2 * x), mid: 1 - abs(2 * x - 1), hi: max(0, 2 * x - 1)}
        G = {'male': p['gender'], 'female': 1 - p['gender']}
        old = max(0, (p['age'] - .5) * 2)
        A = {'young': 1 - old, 'old': old}
        M = tri(p.get('muscle', .5), 'minmuscle', 'averagemuscle', 'maxmuscle')
        W = tri(p.get('weight', .5), 'minweight', 'averageweight', 'maxweight')
        H = tri(p.get('height', .5), 'minheight', '', 'maxheight')
        P = tri(p.get('prop', .7), 'uncommonproportions', '', 'idealproportions')
        C = tri(p.get('cup', .5), 'mincup', 'averagecup', 'maxcup')
        F = tri(p.get('firm', .5), 'minfirmness', 'averagefirmness', 'maxfirmness')
        for g, kg in G.items():
            for a, ka in A.items():
                k0 = kg * ka
                if k0 <= 0:
                    continue
                for r, kr in p['race'].items():
                    add(f'macrodetails/{r}-{g}-{a}', k0 * kr)
                for m, km in M.items():
                    for w, kw in W.items():
                        k = k0 * km * kw
                        if k <= 0:
                            continue
                        add(f'macrodetails/universal-{g}-{a}-{m}-{w}', k)
                        for h, kh in H.items():
                            if h:
                                add(f'macrodetails/height/{g}-{a}-{m}-{w}-{h}', k * kh)
                        for h, kh in P.items():
                            if h:
                                add(f'macrodetails/proportions/{g}-{a}-{m}-{w}-{h}', k * kh)
                        if g == 'female':
                            for c, kc in C.items():
                                for f, kf in F.items():
                                    add(f'breast/female-{a}-{m}-{w}-{c}-{f}', k * kc * kf)
        for name, k in p.get('extra', {}).items():
            # 'nose/nose-width1:decr:incr': +k, -k; 'l+r' mirrored names use '#'
            for side in (('l', 'r') if '#' in name else ('',)):
                n = name.replace('#', side)
                if ':' in n:
                    b, lo, hi = n.split(':')
                    add(f'{b}-{hi if k > 0 else lo}', abs(k))
                else:
                    if self.target(n) is None:
                        raise KeyError(n)
                    add(n, k)
        return v

    def joint(self, v, name):
        return v[self.joints[name]].mean(0)

    def head(self, v, bone):
        return self.joint(v, self.bones[bone]['head'])

    def tail(self, v, bone):
        return self.joint(v, self.bones[bone]['tail'])

    # ---- clothes, hair, eyes (.mhclo + compiled .npz mesh)
    def clo(self, kind, name, file=None):
        d = os.path.join(self.assets, kind, name)
        f = file or name
        z = np.load(os.path.join(d, f + '.npz'), allow_pickle=True)
        idx, wt, off, scale, dele, mode = [], [], [], {}, [], ''
        for line in open(os.path.join(d, f + '.mhclo')):
            s = line.split()
            if not s or s[0][0] == '#':
                continue
            if s[0] in ('x_scale', 'y_scale', 'z_scale'):
                scale['xyz'.index(s[0][0])] = (int(s[1]), int(s[2]), float(s[3]))
            elif s[0] == 'verts':
                mode = 'v'
            elif s[0] == 'delete_verts':
                mode = 'd'
            elif not (s[0][0].isdigit() or s[0][0] == '-'):
                if mode == 'd':
                    mode = ''
            elif mode == 'v':
                if len(s) == 1:
                    idx.append([int(s[0])] * 3); wt.append([1, 0, 0]); off.append([0, 0, 0])
                else:
                    idx.append([int(x) for x in s[:3]]); wt.append([float(x) for x in s[3:6]]); off.append([float(x) for x in s[6:9]])
            elif mode == 'd':
                k = 0
                while k < len(s):
                    if k + 2 < len(s) and s[k + 1] == '-':
                        dele += range(int(s[k]), int(s[k + 2]) + 1); k += 3
                    else:
                        dele.append(int(s[k])); k += 1
        n = len(z['coord'])
        assert len(idx) == n, (name, len(idx), n)
        png = sorted(glob.glob(os.path.join(d, '*.png')))
        return dict(name=name, idx=np.array(idx), wt=np.array(wt), off=np.array(off), scale=scale, dele=np.array(dele, int),
                    faces=z['fvert'].astype(int), fuv=z['fuvs'].astype(int), vt=z['texco'].astype(float), png=png, group=z['group'])

    def fit(self, v, c):
        s = np.ones(3)
        for ax, (a, b, den) in c['scale'].items():
            s[ax] = abs(v[a][ax] - v[b][ax]) / den
        return (v[c['idx']] * c['wt'][..., None]).sum(1) + c['off'] * s

    def fit_weights(self, c):
        w = (self.w[c['idx']] * np.clip(c['wt'], 0, None)[..., None]).sum(1)
        s = w.sum(1, keepdims=True)
        return np.divide(w, s, out=np.zeros_like(w), where=s > 0)
