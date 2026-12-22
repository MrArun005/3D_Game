"""Author the ULTRA texture sets (2048 / 4096), loaded by the `ultra` preset only.

Same surfaces as tools/asphalt-textures.py, tools/city-textures.py and
tools/materials.mjs -- same courses, joints, boards and slabs in the same
places -- but every fine layer is generated AT the fine scale: aggregate, pores,
sand in the joints, chisel marks, weave, spangle, scratches. Nothing here reads
a 512 map for its picture; the 512 set is read only for its MEANS (albedo in
linear light, AO, roughness, metalness), which the new set is scaled to, so
exposure and look do not move when a player switches preset.

Everything is worked out in METRES and heights in MILLIMETRES, so a normal is a
real slope. All noise is made in the frequency domain or on wrapped grids: it
tiles by construction.

  python3 tools/ultra-textures.py OUT [name ...]      PNGs into OUT (never into public/)
  node tools/ultra-ktx2.mjs OUT                       KTX2 into public/textures/ultra/

SETS below is the size table; src/world/ultraTextures.js carries the same one
for the game, and test/ultra.test.js reads the shipped files against it.
"""
import sys, os, zlib
import numpy as np
from PIL import Image, ImageDraw

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'textures')
F = np.float32

# name: (metres a tile covers where the player gets closest, albedo, normal, orm)
SETS = {
    'asphalt':          (4.6, 4096, 4096, 2048),
    'pavement_slab':    (2.4, 4096, 4096, 2048),
    'brick_red':        (2.0, 4096, 4096, 2048),
    'concrete_precast': (2.4, 4096, 4096, 2048),
    'plaster_worn':     (2.0, 4096, 4096, 2048),
    'car_paint':        (1.0, 1024, 4096, 2048),
    'stone_dressed':    (0.667, 2048, 2048, 1024),
    'concrete_cast':    (1.2, 2048, 2048, 1024),
    'kerb_stone':       (2.4, 2048, 2048, 1024),
    'metal_painted':    (1.0, 2048, 2048, 1024),
    'metal_galv':       (1.0, 2048, 2048, 1024),
    'metal_rust':       (1.0, 2048, 2048, 1024),
    'timber_bare':      (1.0, 2048, 2048, 1024),
    'timber_painted':   (1.0, 2048, 2048, 1024),
    'brick_painted':    (1.0, 2048, 2048, 1024),
    'fabric_awning':    (1.0, 2048, 2048, 1024),
    'plastic_signage':  (1.0, 2048, 2048, 1024),
    'tyre_rubber':      (0.4, 2048, 2048, 1024),
    'bark':             (1.0, 2048, 2048, 1024),
    'grass':            (1.0, 2048, 2048, 1024),
}

clip = np.clip
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
def hash2(a, b): t = np.sin(a * 12.9898 + b * 78.233) * 43758.5453; return (t - np.floor(t)).astype(F)   # the 512 generators' per-brick tone


class Tile:
    """One square of a surface: T metres, N texels."""
    def __init__(s, name, T, N):
        s.T, s.N, s.base = T, N, zlib.crc32(name.encode())
        c = ((np.arange(N) + 0.5) / N * T).astype(F)
        s.x, s.y = np.broadcast_to(c[None, :], (N, N)), np.broadcast_to(c[:, None], (N, N))   # y runs DOWN a wall

    def rng(s, k): return np.random.default_rng([s.base, k])

    def noise(s, k, lo, hi, beta=1.0, ax=1.0, ay=1.0):
        """Tiling noise, mean 0, sd 1, wavelengths lo..hi metres. ax 7: seven times longer along x."""
        n = s.N
        f = np.fft.rfft2(s.rng(k).standard_normal((n, n), dtype=F))
        kx = (np.fft.rfftfreq(n, 1 / n) / s.T * ax).astype(F)[None, :]
        ky = (np.fft.fftfreq(n, 1 / n) / s.T * ay).astype(F)[:, None]
        r = np.sqrt(kx * kx + ky * ky); r[0, 0] = 1e-6
        f *= r ** -beta * smooth(0.6 / hi, 1.0 / hi, r) * (1 - smooth(1.0 / lo, 1.5 / lo, r))
        f[0, 0] = 0
        o = np.fft.irfft2(f, (n, n)).astype(F)
        return o / o.std()

    def blur(s, a, sigma):
        """Wrapped gaussian, sigma in metres."""
        n = s.N
        kx, ky = np.fft.rfftfreq(n, 1 / n)[None, :] / s.T, np.fft.fftfreq(n, 1 / n)[:, None] / s.T
        return np.fft.irfft2(np.fft.rfft2(a.astype(F)) * np.exp(-2 * (np.pi * sigma) ** 2 * (kx * kx + ky * ky)).astype(F), (n, n)).astype(F)

    def cells(s, k, size, sy=1.0, ragged=0.0):
        """Wrapped Worley: (distance to the edge between cells, distance to the seed, id 0..1), distances in cells."""
        m, my = max(2, round(s.T / size)), max(2, round(s.T / size / sy))
        g = s.rng(k); px, py, ident = (g.random((my, m), dtype=F) for _ in range(3))
        gx, gy = s.x * (m / s.T), s.y * (my / s.T)
        if ragged: gx, gy = gx + ragged * s.noise(k + 900, size / 9, size / 2, 0.8), gy + ragged * s.noise(k + 950, size / 9, size / 2, 0.8)      # nothing in stone is a circle
        ix, iy = np.floor(gx).astype(np.int32), np.floor(gy).astype(np.int32)
        d1 = np.full((s.N, s.N), 9, F); d2 = d1.copy(); who = np.zeros((s.N, s.N), F)
        for oy in (-1, 0, 1):
            for ox in (-1, 0, 1):
                cx, cy = ix + ox, iy + oy
                a, b = cy % my, cx % m
                d = np.hypot(cx + 0.1 + 0.8 * px[a, b] - gx, cy + 0.1 + 0.8 * py[a, b] - gy)
                near = d < d1
                d2 = np.where(near, d1, np.minimum(d2, d)); who = np.where(near, ident[a, b], who); d1 = np.where(near, d, d1)
        return d2 - d1, d1, who

    def wrap(s, a): return (a + s.T / 2) % s.T - s.T / 2

    def grid(s, w, h, slip=0.0):
        """Courses: distance to the nearest joint in metres, row, column."""
        row = np.floor(s.y / h); off = (row % 2) * w * slip
        col = np.floor((s.x + off) / w)
        ey, ex = s.y - row * h, s.x + off - col * w
        cols = round(s.T / w)
        return np.minimum(np.minimum(ey, h - ey), np.minimum(ex, w - ex)), row, col % cols if slip == 0 else col

    def lines(s, k, count, length, wander, width, pull=None):
        """Random walks drawn wrapped and anti-aliased: cracks, scratches, splits. 0..1."""
        n, g = s.N, s.rng(k); im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); px = n / s.T
        step = max(3.0, 0.004 * px)
        for _ in range(count):
            p = g.random(2) * n; a = g.random() * 6.283 if pull is None else pull + (g.random() - 0.5) * 0.15
            L = length * (0.4 + g.random()) * px; w = max(1, round(width * px * (0.5 + g.random()))); path = [p]
            shade = int(120 + 135 * g.random())
            for _ in range(int(L / step)):
                a += (g.random() - 0.5) * wander
                if pull is not None: a += (pull - a) * 0.2
                p = p + step * np.array([np.cos(a), np.sin(a)]); path.append(p)
            for ox in (-n, 0, n):
                for oy in (-n, 0, n):
                    q = [(float(u[0] + ox), float(u[1] + oy)) for u in path]
                    if max(u[0] for u in q) < -9 or min(u[0] for u in q) > n + 9 or max(u[1] for u in q) < -9 or min(u[1] for u in q) > n + 9: continue
                    d.line(q, fill=shade, width=w, joint='curve')
        return clip(s.blur(np.asarray(im, F) / 255, 0.7 / px), 0, 1)

    def runs(s, k, y0, count, length, width):
        """Rain runoff below a joint: ragged vertical streaks fading downward."""
        g = s.rng(k); m = np.zeros((s.N, s.N), F); ragged = s.noise(k + 500, 0.004, 0.2, 0.8, ax=0.08)
        below = (s.y - y0) % s.T
        for _ in range(count):
            w, L, cx = width * (0.5 + g.random()), length * (0.4 + g.random()), g.random() * s.T
            m = np.maximum(m, clip(1 - below / L, 0, 1) ** 1.5 * clip(1 - np.abs(s.wrap(s.x - cx)) / w, 0, 1) ** 0.8)
        return clip(m * (0.75 + 0.35 * ragged), 0, 1)


grey = lambda v, r=1.0, g=1.0, b=1.0: np.dstack([v * r, v * g, v * b])


# ------------------------------------------------------------------ the surfaces
# each returns albedo (linear), height (mm), roughness, and optionally metalness

def asphalt(t):
    """Stone mastic: 8-12 mm crushed stone packed in dark binder, sand between.
    4.6 m a tile (assets.js repeats the ultra road 4x, not 2x: twice the texels
    a metre). So NO patch bigger than half a metre may stand out here -- the big
    variation is roadWear()'s, in world space."""
    e, d, i = t.cells(1, 0.011); e2, d2, i2 = t.cells(2, 0.0055)
    warp = t.noise(3, 0.004, 0.02)
    stone = smooth(0.05, 0.30, e + 0.05 * warp) * (i > 0.30)               # a third of the cells stay binder
    small = smooth(0.08, 0.35, e2) * (i2 > 0.45) * (1 - stone)
    grit, film = t.noise(4, 0.0025, 0.009, 0.4), t.noise(5, 0.05, 0.5, 1.0)
    worn = clip(0.55 + 0.22 * film, 0, 1)                                 # traffic polishes the binder off the stones
    pale = (i > 0.965)
    v = 0.050 + 0.006 * grit + 0.004 * film
    v = v + stone * worn * (0.030 + 0.060 * (i - 0.3)) + small * (0.018 + 0.03 * i2) + pale * stone * 0.10
    pit = clip(-t.noise(6, 0.006, 0.04, 0.8) - 1.9, 0, 1)                  # lost stones
    v = v * (1 - 0.55 * pit)
    warm = (hash2(np.floor(i * 997), 3.0) - 0.5) * stone
    alb = np.dstack([v * (1 + 0.10 * warm), v * 0.985, v * (0.95 - 0.10 * warm)])
    h = 0.9 * stone * (0.75 + 0.5 * i) + 0.35 * small + 0.10 * grit - 1.2 * pit + 0.10 * warp * stone
    return alb, h, 0.90 - 0.10 * stone * worn + 0.02 * grit


def pavement_slab(t):
    """4 x 4 pressed concrete slabs, 600 mm: fine exposed aggregate, 8 mm sanded joints, rounded arrises."""
    e, row, col = t.grid(0.6, 0.6)
    rag = t.noise(1, 0.004, 0.06, 0.9)
    e = e + 0.0009 * rag
    face, arris = smooth(0.0028, 0.0055, e), smooth(0.003, 0.013, e)
    tone = hash2(row, col)
    chip = np.zeros_like(e); g = t.rng(2)
    for _ in range(9):
        cx, cy, r = g.integers(0, 4) * 0.6, g.integers(0, 4) * 0.6, 0.02 + 0.028 * g.random()
        chip = np.maximum(chip, clip(1.25 - np.hypot(t.wrap(t.x - cx), t.wrap(t.y - cy)) / r + 0.18 * rag, 0, 1))
    chip = smooth(0.15, 0.4, chip)
    ce, _, ci = t.cells(3, 0.0045); agg = smooth(0.06, 0.30, ce)              # 4 mm aggregate, pressed flush
    show = clip(0.42 + 0.20 * t.noise(4, 0.03, 0.5), 0, 1)
    sand, mott, stain = t.noise(5, 0.0013, 0.004, 0.2), t.noise(6, 0.01, 0.12), t.noise(7, 0.3, 1.2)
    _, pd, pi = t.cells(8, 0.012, 1, 0.05); pore = (pd < (0.05 + 0.16 * pi ** 3) * (1 + 0.5 * t.noise(9, 0.05, 0.3)) * (pi > 0.4)) * 1.0
    pore = clip(t.blur(pore, 0.0006), 0, 1)
    hair = t.lines(10, 5, 0.35, 0.5, 0.0009)
    gum = np.zeros_like(e)
    for _ in range(10): gum = np.maximum(gum, smooth(1.0, 0.8, np.hypot(t.wrap(t.x - g.random() * 2.4), t.wrap(t.y - g.random() * 2.4)) / (0.007 + 0.007 * g.random()) + 0.10 * rag))
    v = 0.235 + 0.060 * (tone - 0.5) + 0.010 * mott + 0.005 * sand + agg * show * 0.13 * (ci - 0.5)
    v = v * (1 - 0.055 * stain) * (1 - 0.36 * pore) * (1 - 0.45 * hair * face) * (1 - 0.22 * gum) * (1 - 0.12 * (1 - smooth(0.0, 0.05, e)))
    broken = 0.19 + 0.03 * sand + 0.10 * agg * (ci - 0.4)
    v = mix(v, broken, chip * 0.8)
    dirt = 0.085 + 0.018 * t.noise(11, 0.0015, 0.006, 0.3)
    v = mix(dirt, v, face)
    c = agg * show * (hash2(np.floor(ci * 991), 7.0) - 0.5) * face
    alb = np.dstack([v * (1 + 0.10 * c), v * 0.995, v * (0.972 - 0.10 * c)])
    h = 3.2 * arris + 0.16 * agg * (0.4 + show) + 0.07 * sand + 0.22 * mott - 0.9 * pore - 2.6 * chip - 0.7 * hair * face + 0.35 * gum - 1.6 * (1 - face)
    return alb, h, 0.93 - 0.05 * agg * show + 0.05 * (1 - face) - 0.18 * gum + 0.01 * stain


def _bricks(t, w, bh, slip, joint=0.005):
    e, row, col = t.grid(w, bh, slip)
    rag = t.noise(90, 0.003, 0.05, 0.9)
    e = e + 0.0011 * rag
    return smooth(joint * 0.75, joint * 1.35, e), smooth(joint * 0.8, joint * 2.4, e), e, row, col


def brick_red(t):
    """Running bond, 27 courses in 2 m as the 512 set has them. Sand-faced stock brick: creases, pits, kiln marks, raked mortar."""
    face, arris, e, row, col = _bricks(t, 0.25, 2.0 / 27, 0.5)
    tone, tone2 = hash2(row, col), hash2(row + 41.0, col)
    sand, grit = t.noise(1, 0.0012, 0.0035, 0.2), t.noise(2, 0.003, 0.02, 0.7)
    crease = clip(np.abs(t.noise(3, 0.006, 0.09, 1.0, ax=2.6)) * -1 + 0.13, 0, 1) * 7     # folds in the clay, along the brick
    _, pd, pi = t.cells(4, 0.011, 1, 0.07); pit = clip(t.blur((pd < 0.26 * pi ** 4 * (0.5 + tone2)) * 1.0, 0.0006) * 1.3, 0, 1)
    kiln = clip(t.noise(5, 0.05, 0.3) * 0.5 + (tone2 - 0.72) * 2.2, 0, 1)                 # a few overburnt headers
    v = 0.26 + 0.070 * (tone - 0.5) + 0.014 * grit + 0.010 * sand
    v = v * (1 - 0.20 * crease * face) * (1 - 0.50 * pit) * (1 - 0.24 * kiln)
    hue = (tone2 - 0.5) * 0.16 + 0.03 * t.noise(6, 0.02, 0.2)
    b = np.dstack([v, v * (0.46 + 0.10 * hue), v * (0.37 - 0.05 * hue)])
    lime = clip(t.noise(7, 0.02, 0.5) - 1.0, 0, 1) * 0.20 * clip(0.8 + 0.4 * grit, 0, 1)    # efflorescence
    b = mix(b, np.array([0.40, 0.37, 0.34], F), lime[..., None])
    mg = 0.25 + 0.030 * t.noise(8, 0.0012, 0.005, 0.2) + 0.02 * grit
    m = grey(mg, 1.0, 0.97, 0.94)
    alb = mix(m, b, face[..., None]) * (1 - 0.055 * t.noise(9, 0.25, 1.0))[..., None]
    h = 5.0 * arris * (0.85 + 0.2 * tone) + face * (0.06 * sand + 0.35 * grit - 0.55 * crease - 1.0 * pit) + (1 - face) * 0.16 * t.noise(8, 0.0012, 0.005, 0.2)
    return alb, h, 0.90 - 0.09 * face + 0.02 * grit - 0.08 * kiln * face


def brick_painted(t):
    """Masonry paint over brick, 13 courses a metre: thick film softening the joints, brush marks, hairline crazing, flakes at the arrises."""
    face, arris, e, row, col = _bricks(t, 0.25, 1.0 / 13, 0.5, 0.0045)
    brush = t.noise(1, 0.0014, 0.012, 0.5, ax=7)
    film, grit = t.noise(2, 0.004, 0.05), t.noise(3, 0.0012, 0.004, 0.2)
    flake = smooth(2.5, 2.65, t.noise(4, 0.006, 0.12, 0.9) + 0.6 * (1 - arris))
    craze = (1 - smooth(0.0, 0.05, t.cells(5, 0.022)[0])) * smooth(0.6, 1.2, t.noise(6, 0.08, 0.5))
    v = 0.31 + 0.007 * film + 0.004 * brush - 0.03 * (1 - face)
    v = v * (1 - 0.16 * craze) * (1 - 0.05 * t.noise(7, 0.25, 0.9))
    under = np.dstack([0.19 + 0.03 * grit, 0.10 + 0.016 * grit, 0.08 + 0.012 * grit])
    alb = mix(grey(v, 1.02, 0.99, 0.94), under, flake[..., None] * 0.9)
    return alb, 3.6 * arris + 0.09 * brush + 0.20 * film * face + 0.04 * grit - 0.45 * flake - 0.18 * craze, 0.70 + 0.20 * flake + 0.03 * craze + 0.012 * film


def concrete_precast(t):
    """1.2 m panels: fair-faced concrete with blowholes, laitance clouds, form ties, 16 mm joints and what the rain left under them."""
    e, row, col = t.grid(1.2, 1.2)
    e = e + 0.0006 * t.noise(1, 0.004, 0.04)
    face, arris = smooth(0.006, 0.010, e), smooth(0.007, 0.022, e)
    ties = np.zeros_like(e)
    for py in range(2):
        for px in range(2):
            for oy in (0.3, 0.72):
                for ox in (0.3, 0.72):
                    ties = np.maximum(ties, smooth(1.0, 0.86, np.hypot(t.wrap(t.x - (px + ox) * 1.2), t.wrap(t.y - (py + oy) * 1.2)) / 0.016))
    cloud, fine, sand = t.noise(2, 0.05, 0.8), t.noise(3, 0.005, 0.05), t.noise(4, 0.0012, 0.004, 0.2)
    hole = np.zeros_like(e)
    for k, s in ((5, 0.030), (6, 0.012)):
        _, d, i = t.cells(k, s, 1, 0.035); hole = np.maximum(hole, smooth(1.0, 0.7, d / (0.03 + 0.20 * i ** 4)) * (i > 0.35))
    ce, _, ci = t.cells(7, 0.006); agg = smooth(0.05, 0.3, ce) * clip(0.18 + 0.16 * t.noise(8, 0.1, 0.8), 0, 1)     # aggregate ghosting through
    run = np.maximum(t.runs(9, 0.0, 9, 0.50, 0.035), t.runs(10, 1.2, 9, 0.50, 0.035))
    hair = t.lines(11, 4, 0.5, 0.35, 0.0008)
    v = 0.262 + 0.016 * cloud + 0.007 * fine + 0.004 * sand + 0.10 * agg * (ci - 0.5) + 0.010 * (hash2(row, col) - 0.5)
    v = v * (1 - 0.34 * run) * (1 - 0.30 * hole) * (1 - 0.30 * ties) * (1 - 0.35 * hair)
    v = mix(0.12 + 0.01 * sand, v, face)
    rust = clip(ties * 0.5 + 0.35 * ties * t.noise(12, 0.004, 0.02), 0, 1)[..., None]
    alb = grey(v, 1.0, 0.995, 0.975) + rust * np.array([0.05, 0.018, 0.004], F)
    h = 4.5 * arris + 0.10 * cloud + 0.10 * fine + 0.05 * sand + 0.05 * agg - 1.5 * hole - 2.4 * ties - 0.5 * hair
    return alb, h, 0.82 + 0.05 * run + 0.03 * fine * 0.4 + 0.08 * (1 - face) - 0.03 * agg


def concrete_cast(t):
    """In-situ concrete off thirteen sawn shutter boards: the wood's own grain printed in it, fins at the seams, honeycomb where it did not compact."""
    bh = t.T / 13; row = np.floor(t.y / bh); ey = t.y - row * bh
    seam = np.minimum(ey, bh - ey) + 0.0003 * t.noise(1, 0.004, 0.03)
    tone = hash2(row, 3.1 + 0 * row)
    g = t.noise(2, 0.0012, 0.02, 0.6, ax=14)                                   # grain along the board
    ring = np.sin(6.283 * (ey / 0.011 + 1.1 * t.noise(3, 0.04, 0.4, 1, ax=5) + tone * 9)) * 0.5
    cloud, sand = t.noise(4, 0.06, 0.6), t.noise(5, 0.0012, 0.004, 0.2)
    honey = smooth(1.35, 2.0, t.noise(6, 0.02, 0.3))
    _, d, i = t.cells(7, 0.008, 1, 0.06); pit = smooth(1.0, 0.7, d / (0.05 + 0.32 * i * i + 0.2 * honey)) * np.maximum(honey, (i > 0.86) * 0.9)
    fin = 1 - smooth(0.0004, 0.0022, seam)
    v = 0.250 + 0.055 * (tone - 0.5) + 0.014 * cloud + 0.007 * g + 0.006 * ring + 0.004 * sand
    v = v * (1 - 0.30 * pit) * (1 - 0.22 * fin) * (1 - 0.10 * clip(t.noise(8, 0.1, 0.6), 0, 2))
    return grey(v, 1.0, 1.0, 0.992), 0.9 * (tone - 0.5) + 0.10 * g + 0.12 * ring + 0.05 * sand + 0.9 * fin - 1.3 * pit, 0.82 + 0.06 * honey + 0.012 * g + 0.012 * cloud


def plaster_worn(t):
    """Sand-and-cement render: float swirls, grains dragged into tails, map crazing, two trowelled repairs, one small spall."""
    sand, grain, swirl = t.noise(1, 0.0012, 0.004, 0.15), t.noise(2, 0.004, 0.02, 0.5), t.noise(3, 0.12, 0.9)
    arc = np.sin(6.283 * (np.hypot(t.wrap(t.x - 0.4), t.wrap(t.y - 0.9)) / 0.013 + 1.6 * t.noise(4, 0.05, 0.4))) * smooth(-0.2, 1.0, t.noise(5, 0.1, 0.4))    # the float's arcs
    ce, _, _ = t.cells(6, 0.10); ce = ce + 0.05 * t.noise(7, 0.004, 0.05)
    craze = (1 - smooth(0.0, 0.022, np.abs(ce))) * smooth(0.5, 1.1, t.noise(8, 0.15, 0.8))
    crack = np.maximum(craze * 0.7, t.lines(9, 6, 0.55, 0.55, 0.0011))
    patch = np.zeros_like(sand); rag = 0.004 * t.noise(10, 0.01, 0.15)
    for cx, cy, w, h in ((0.55, 1.35, 0.42, 0.28), (1.50, 0.62, 0.30, 0.36)):
        patch = np.maximum(patch, smooth(0.004, -0.004, np.maximum(np.abs(t.wrap(t.x - cx)) - w / 2, np.abs(t.wrap(t.y - cy)) - h / 2) + rag))
    r = np.hypot(t.wrap(t.x - 1.36), t.wrap(t.y - 1.62)) / 0.085 + 0.24 * t.noise(11, 0.01, 0.12)
    spall = smooth(1.0, 0.93, r); lip = smooth(1.25, 1.0, r) * (1 - spall)
    grime = t.noise(12, 0.3, 1.0)
    v = 0.33 + 0.012 * swirl + 0.006 * grain + 0.009 * sand + 0.005 * arc
    v = v * (1 - 0.05 * grime) * (1 - 0.45 * crack) + patch * (0.030 - 0.008 * grain)
    v = mix(v, 0.21 + 0.035 * grain + 0.02 * sand, spall)
    warm = spall[..., None] * np.array([0.045, 0.004, -0.012], F)
    alb = grey(v, 1.0, 0.985, 0.945) + warm
    hh = 0.13 * sand * (1 - 0.5 * patch) + 0.22 * grain + 0.10 * arc + 0.5 * patch - 0.9 * crack - spall * (4.0 - 0.6 * grain) + 0.6 * lip
    return alb, hh, 0.93 - 0.06 * patch + 0.012 * grime + 0.015 * sand


def stone_dressed(t):
    """Ashlar, five courses: boasted faces (chisel furrows at a slant per block), margins, tight lime joints, fossil pits."""
    N, T = t.N, t.T; w, bh = T / 2, T / 5                                    # two blocks a course keeps the half bond closed over the tile
    e, row, col = t.grid(w, bh, 0.5); col = col % 2
    e = e + 0.0005 * t.noise(1, 0.002, 0.03)
    face, arris, margin = smooth(0.0022, 0.0036, e), smooth(0.0024, 0.0075, e), smooth(0.012, 0.016, e)
    tone, lean = hash2(row, col + 5.0), (hash2(row + 9.0, col) - 0.5) * 0.5
    fur = np.sin(6.283 * ((t.y + lean * (t.x % T)) / 0.0085 + 0.45 * t.noise(2, 0.02, 0.15) + tone * 5)) * margin
    grain, sand = t.noise(3, 0.002, 0.02, 0.5), t.noise(4, 0.0008, 0.0025, 0.15)
    _, d, i = t.cells(5, 0.010, 1, 0.07); pit = smooth(1.0, 0.6, d / (0.01 + 0.30 * i ** 9))
    v = 0.200 * (0.90 + 0.22 * tone) + 0.007 * grain + 0.004 * sand + 0.007 * fur
    v = v * (1 - 0.5 * pit) * (1 - 0.045 * t.noise(6, 0.1, 0.6)); v = mix(0.135 + 0.008 * sand, v, face)
    c = (tone - 0.5) * 0.05
    return grey(v) * np.dstack([1 + c, 0.985 + 0 * c, 0.945 - c]), 2.0 * arris + face * (0.20 * fur + 0.10 * grain + 0.025 * sand - 0.9 * pit), 0.83 + 0.08 * (1 - face) + 0.015 * grain


def kerb_stone(t):
    """Granite: interlocked feldspar, quartz and mica, flame-textured."""
    e, d, i = t.cells(1, 0.0075); e2, d2, i2 = t.cells(2, 0.0045)
    mica = (i2 > 0.92) * smooth(0.03, 0.2, e2); felds = (i > 0.55) * smooth(0.02, 0.2, e)
    sand, cloud = t.noise(3, 0.0025, 0.008, 0.3), t.noise(4, 0.15, 1.0)
    v = 0.295 + 0.05 * (i - 0.5) + 0.035 * felds + 0.008 * sand + 0.010 * cloud
    v = v * (1 - 0.42 * mica)
    c = felds * (i - 0.75) * 0.3
    return np.dstack([v * (1 + c), v, v * (0.957 - c)]), 0.28 * smooth(0.0, 0.3, e) * (0.4 + i) + 0.10 * sand + 0.25 * t.noise(5, 0.01, 0.08) - 0.12 * mica, 0.74 - 0.06 * felds + 0.03 * mica + 0.01 * cloud


def metal_painted(t):
    """One rolled sheet: orange peel, chalking, stone chips down to primer, scratches along the arrises, rust weeping from four fixings."""
    e = np.minimum(np.minimum(t.x, t.T - t.x), np.minimum(t.y, t.T - t.y))
    rib = smooth(0.0, 0.018, e)
    peel, roll, chalk = t.noise(1, 0.003, 0.012, 0.3), t.noise(2, 0.02, 0.5, ax=5), t.noise(3, 0.05, 0.6)
    fine = t.noise(4, 0.001, 0.004, 0.2); rag = t.noise(5, 0.003, 0.05)
    head = np.zeros_like(e); rust = head.copy(); slot = head.copy()
    for fy in (0.12, 0.88):
        for fx in (0.12, 0.88):
            dx, dy = t.wrap(t.x - fx), t.wrap(t.y - fy); r = np.hypot(dx, dy)
            head = np.maximum(head, smooth(0.0085, 0.0068, r)); slot = np.maximum(slot, smooth(0.0013, 0.0007, np.abs(dx + 0.4 * dy)) * (r < 0.006))
            halo = clip(1.15 - r / 0.034 + 0.30 * rag, 0, 1)
            tail = clip(1 - np.abs(dx) / 0.012 + 0.22 * rag, 0, 1) * clip(1 - dy / 0.17, 0, 1) * (dy > 0)
            rust = np.maximum(rust, np.maximum(halo, 0.75 * tail))
    _, d, i = t.cells(6, 0.045); r = d / (0.004 + 0.13 * i ** 24) + 0.22 * rag
    chip, prim = smooth(1.0, 0.85, r), smooth(1.35, 1.2, r)
    near = 1 - smooth(0.0, 0.07, e)
    scr = clip(t.lines(7, 26, 0.12, 0.06, 0.0005, 0.03) + t.lines(8, 26, 0.12, 0.06, 0.0005, 1.55), 0, 1) * (0.25 + 0.75 * near) + 0.5 * t.lines(9, 8, 0.10, 0.25, 0.0005)
    scr = clip(scr, 0, 1)
    v = 0.263 + 0.004 * roll + 0.007 * chalk + 0.002 * peel + 0.002 * fine
    alb = grey(v * (1 - 0.22 * (1 - rib)), 0.97, 0.99, 1.0)
    alb = mix(alb, np.array([0.19, 0.15, 0.13], F), (prim * 0.8)[..., None])
    rr = np.dstack([0.19 + 0.05 * rag * 0.5 + 0.01 * fine, 0.082 + 0.016 * rag + 0.005 * fine, 0.034 + 0.004 * rag])
    k = clip(rust * (0.9 + 0.25 * rag), 0, 1); k = np.maximum(k, chip * 0.8)
    alb = mix(alb, rr, k[..., None]); alb = mix(alb, np.array([0.42, 0.43, 0.45], F), (scr * 0.75)[..., None])
    h = 2.0 * rib + 0.020 * peel + 0.02 * roll + 1.0 * head - 0.8 * slot - 0.10 * prim - 0.15 * chip + 0.12 * k * (1 + 0.6 * fine) - 0.05 * scr
    return alb, h, 0.41 + 0.45 * k + 0.02 * chalk + 0.008 * peel - 0.14 * scr, clip(0.13 + 0.7 * scr - 0.12 * k, 0, 1)


def metal_galv(t):
    """Hot-dip zinc: spangle crystals 25-110 mm with dendrite feathering, each lit its own way, drips, white-rust bloom."""
    e, d, i = t.cells(1, 0.052); a = i * 6.283
    u, v = t.x * np.cos(a) + t.y * np.sin(a), t.y * np.cos(a) - t.x * np.sin(a)
    feather = np.sin(6.283 * (u / 0.0042 + np.abs(np.sin(v * 210)) * 0.55)) * np.exp(-d * 1.1)
    fine, cloud = t.noise(2, 0.001, 0.006, 0.4), t.noise(3, 0.06, 0.6)
    seam = 1 - smooth(0.0, 0.035, e)
    bloom = smooth(1.2, 2.3, t.noise(4, 0.008, 0.25)) * 0.6
    g = 0.50 + 0.075 * (i - 0.5) + 0.014 * feather + 0.006 * fine + 0.010 * cloud - 0.025 * seam
    g = mix(g, 0.62, bloom * 0.4)
    scr = t.lines(5, 14, 0.12, 0.05, 0.0005)
    h = 0.030 * feather + 0.10 * (i - 0.5) * smooth(0, 0.12, e) + 0.010 * fine + 0.03 * cloud + 0.05 * bloom * (1 + fine) - 0.03 * scr
    return grey(g, 1.0, 1.0, 1.03), h, 0.42 + 0.09 * (i - 0.5) + 0.02 * feather + 0.25 * bloom + 0.02 * cloud - 0.06 * scr, 1.0 - 0.0 * g


def metal_rust(t):
    """Plate steel going over: tight mill scale, rust islands with a scabbed edge, pitting inside them."""
    f = t.noise(1, 0.006, 0.25) + 0.5 * t.noise(2, 0.15, 0.7)
    r = smooth(0.95, 1.35, f); lip = r * (1 - smooth(1.35, 1.75, f))
    fine, scale, sand = t.noise(3, 0.001, 0.005, 0.3), t.noise(4, 0.004, 0.06), t.noise(5, 0.001, 0.003, 0.1)
    pit = smooth(1.0, 0.6, t.cells(6, 0.006)[1] / 0.32) * r
    st = 0.086 + 0.003 * scale + 0.002 * fine
    ru = 0.115 + 0.018 * scale + 0.012 * sand
    alb = mix(grey(st, 1.0, 0.985, 1.05), np.dstack([ru, ru * 0.44, ru * 0.21]), (r * (1 - 0.35 * pit))[..., None])
    scr = t.lines(7, 18, 0.14, 0.08, 0.0005) * (1 - r)
    alb = alb + (scr * 0.05)[..., None]
    return alb, 0.35 * lip + r * (0.10 * sand + 0.14 * scale - 0.30 * pit) + 0.015 * scale - 0.02 * scr, 0.46 + 0.42 * r + 0.012 * scale - 0.05 * scr, 1.0 - 0.18 * r


def _wood(t, k, w, boards_seed):
    """Sawn boards standing up: growth rings cut lengthwise, fibres, knots that push the grain aside."""
    col = np.floor(t.x / w); ex = t.x - col * w; tone = hash2(col, 27.3 + 0 * col)
    gap = np.minimum(ex, w - ex) + 0.0002 * t.noise(k, 0.003, 0.05)
    bend = np.zeros_like(ex); knot = bend.copy(); g = t.rng(boards_seed)
    for _ in range(6):
        cx, cy, r = (g.integers(0, round(t.T / w)) + 0.3 + 0.4 * g.random()) * w, g.random() * t.T, 0.007 + 0.006 * g.random()
        dx, dy = t.wrap(t.x - cx), t.wrap(t.y - cy); q = np.hypot(dx * 1.25, dy * 0.8) / r
        same = np.floor((cx) / w) == col
        bend += same * np.sign(dx) * np.exp(-(np.abs(dx) / (2.2 * r))) * np.exp(-(dy / (3.6 * r)) ** 2) * 2.2; knot = np.maximum(knot, same * smooth(1.05, 0.85, q))
    phase = ex / 0.0075 - bend + 0.8 * t.noise(k + 1, 0.05, 0.8, 1, ay=9) + tone * 7
    s = phase - np.floor(phase); ring = np.where(s < 0.78, s / 0.78, (1 - s) / 0.22).astype(F) ** 1.6          # slow spring growth, sudden dark line
    fibre = t.noise(k + 2, 0.0011, 0.006, 0.3, ay=30)
    return gap, tone, ring, fibre, knot, col


def timber_bare(t):
    gap, tone, ring, fibre, knot, col = _wood(t, 1, t.T / 7, 71)
    groove = 1 - smooth(0.0012, 0.0024, gap)
    split = t.lines(8, 16, 0.30, 0.10, 0.0009, 1.571)
    saw = np.sin(6.283 * (t.y / 0.0042 + 0.35 * t.noise(9, 0.03, 0.3))) * smooth(-0.2, 1.2, t.noise(10, 0.1, 0.5))   # the blade's marks across the board
    silver = clip(0.55 + 0.12 * t.noise(11, 0.05, 0.7, ay=2), 0, 1)
    v = (0.135 + 0.035 * (tone - 0.5)) * (1 - 0.34 * ring) + 0.009 * fibre + 0.002 * saw
    v = v * (1 - 0.55 * knot) * (1 - 0.6 * split)
    alb = mix(grey(v, 1.12, 0.86, 0.62), grey(v, 1.06, 1.0, 0.92), silver[..., None])
    alb = alb * (1 - 0.80 * groove)[..., None]
    h = -3.0 * groove + 0.24 * ring + 0.10 * fibre + 0.05 * saw - 0.9 * split + 0.25 * knot
    return alb, h, 0.91 + 0.012 * fibre + 0.02 * silver - 0.12 * knot


def timber_painted(t):
    gap, tone, ring, fibre, knot, col = _wood(t, 1, t.T / 6, 72)
    groove = 1 - smooth(0.0014, 0.0030, gap)
    brush = t.noise(8, 0.0012, 0.01, 0.4, ay=16)
    flake = smooth(2.5, 2.65, t.noise(9, 0.004, 0.10, 0.9, ay=2.5) + 0.35 * groove + 0.3 * (knot > 0.5))
    craze = t.lines(10, 34, 0.09, 0.10, 0.0006, 1.571)
    v = 0.248 + 0.004 * brush + 0.004 * t.noise(11, 0.05, 0.5) - 0.006 * ring
    wood = 0.115 * (1 - 0.35 * ring) + 0.008 * fibre
    alb = mix(grey(v, 1.01, 1.0, 0.95), grey(wood, 1.1, 0.88, 0.66), flake[..., None])
    alb = alb * (1 - 0.35 * craze)[..., None] * (1 - 0.55 * groove)[..., None]
    return alb, -2.4 * groove + 0.055 * brush + 0.10 * ring - 0.20 * flake + flake * 0.08 * fibre - 0.25 * craze, 0.585 + 0.28 * flake + 0.012 * brush + 0.1 * groove


def fabric_awning(t):
    """Acrylic canvas, sixteen bands a metre: a plain weave of 256 threads, slubs, a stitched seam, sun-fade."""
    n = 256; u, v = t.x * n / t.T, t.y * n / t.T
    over = (np.floor(u) + np.floor(v)) % 2
    cu, cv = np.abs(np.sin(np.pi * u)), np.abs(np.sin(np.pi * v))
    warp, weft = cu * (0.35 + 0.65 * cv * over), cv * (0.35 + 0.65 * cu * (1 - over))
    weave = np.maximum(warp, weft)
    slub = t.noise(1, 0.004, 0.02, 0.2, ax=20) + t.noise(2, 0.004, 0.02, 0.2, ay=20)
    band = np.floor(t.x * 16) % 2
    v0 = np.where(band == 0, 1.0, 0.62) * (0.145 + 0.0022 * slub) * (0.66 + 0.44 * weave) * (1 - 0.045 * t.noise(3, 0.15, 0.9))
    seam = smooth(0.006, 0.0045, np.abs(t.wrap(t.x - 0.5))); st = (np.sin(t.y * 6.283 / 0.0078125 / 1.0) > -0.2) * smooth(0.0011, 0.0006, np.abs(np.abs(t.wrap(t.x - 0.5)) - 0.0035))
    v0 = v0 * (1 - 0.12 * seam) + 0.05 * st
    return grey(v0.astype(F), 1.06, 0.97, 0.92), 0.55 * weave + 0.05 * slub + 0.6 * seam + 0.35 * st + 0.9 * t.noise(4, 0.08, 0.5), 0.95 - 0.02 * weave


def plastic_signage(t):
    """The 512 poster at print resolution: the same blocks in the same places (same seed), ink dots, vinyl edges, scuffs."""
    N, k = t.N, t.N / 512
    g = np.random.default_rng(71); im = Image.new('RGB', (N, N)); d = ImageDraw.Draw(im)
    f = [(158, 36, 31), (224, 184, 46), (26, 61, 117), (219, 214, 199), (15, 15, 18)]
    box = lambda x0, y0, x1, y1, c: d.rectangle([round(x0 * k), round(y0 * k), round(x1 * k) - 1, round(y1 * k) - 1], fill=f[c])
    band0, band1 = int(512 * 0.34), int(512 * 0.56)
    box(0, 0, 512, 512, 0); box(0, band0, 512, band1, 3); box(int(512 * .08), int(512 * .60), int(512 * .52), int(512 * .74), 2); box(int(512 * .44), int(512 * .10), int(512 * .92), int(512 * .26), 1)
    for (y0, h0, x0, x1, n) in [(band0 + 14, 26, 24, 488, 7), (band0 + 62, 12, 24, int(512 * 0.7), 9)]:
        e = np.sort(g.choice(np.arange(x0, x1), size=n * 2, replace=False))
        for i in range(0, len(e) - 1, 2): box(e[i], y0, e[i + 1], y0 + h0, 4)
    base = np.asarray(im, F) / 255
    base = t.blur(base[..., 0], 0.0003)[..., None] * np.array([1, 0, 0], F) + t.blur(base[..., 1], 0.0003)[..., None] * np.array([0, 1, 0], F) + t.blur(base[..., 2], 0.0003)[..., None] * np.array([0, 0, 1], F)
    m = 250; dot = np.dstack([np.sin(6.283 * m * (t.x * np.cos(a) + t.y * np.sin(a))) * np.sin(6.283 * m * (t.y * np.cos(a) - t.x * np.sin(a))) for a in (np.arctan2(3, 4), np.arctan2(4, 3), 0.0)])
    ink = base * (1 - base) * 4
    base = base * (1 + 0.07 * dot * ink)                                       # the screen shows in the mid tones, never in white
    fade, scuff = t.noise(1, 0.2, 0.9), t.lines(2, 40, 0.10, 0.12, 0.0005)
    base = base * (1 + 0.03 * fade)[..., None]; base = mix(base, np.array([.55, .52, .5], F), (0.35 * scuff)[..., None])
    seam = np.zeros((N, N), F)
    for x in (int(512 * .33), int(512 * .67)): seam = np.maximum(seam, smooth(0.0016, 0.0008, np.abs(t.x - x / 512)))
    base = base * (1 + 0.08 * seam)[..., None]
    r = np.hypot(t.wrap(t.x - 0.93), t.wrap(t.y - 0.06)) / 0.055 + 0.18 * t.noise(3, 0.004, 0.06)
    tear, curl = smooth(1.0, 0.95, r), smooth(1.12, 1.0, r) * smooth(0.94, 1.0, r)
    board = 0.28 + 0.03 * t.noise(4, 0.0012, 0.02, 0.5, ax=10)
    base = mix(base, grey(board, 1.05, 0.98, 0.9), tear[..., None]); base = mix(base, np.array([.72, .70, .66], F), (0.7 * curl)[..., None])
    grime = clip((t.y - 0.72) / 0.28, 0, 1) * clip(0.5 + 0.2 * t.noise(5, 0.01, 0.3, ax=0.3), 0, 1) * smooth(1.0, 0.985, t.y)
    base = base * (1 - 0.40 * grime)[..., None]
    return base, 0.10 * t.noise(6, 0.15, 0.6) - 0.6 * tear + 0.5 * curl + 0.12 * seam - 0.02 * scuff, 0.41 + 0.24 * grime + 0.3 * tear + 0.12 * scuff


def car_paint(t):
    """Clear coat: orange peel 3-10 mm, metal flake under it, wash swirls, a few chips' worth of dust. Slopes stay tiny: it is a mirror."""
    peel, fine = t.noise(1, 0.003, 0.010, 0.2), t.noise(2, 0.0009, 0.0018, 0.0)
    _, d, i = t.cells(3, 0.0016)
    swirl = t.lines(4, 260, 0.05, 0.03, 0.0003)
    v = 0.104 + 0.006 * (i - 0.5) + 0.001 * fine
    return grey(v, 0.95, 1.0, 1.12), 0.0045 * peel + 0.0002 * fine - 0.00025 * swirl, 0.143 + 0.018 * (i - 0.5) + 0.002 * peel + 0.030 * swirl


def tyre_rubber(t):
    """Seven tread ribs over the tile as before, with sipes, wear bars, moulding grain and dust in the grooves."""
    p = t.y / t.T * 7 + np.sin(t.x / t.T * 6.28318) * 0.3; s = p - np.floor(p)
    e = (0.24 - np.abs(s - 0.5)) * t.T / 7                                     # metres into the rib, negative in the groove
    rib = smooth(-0.0008, 0.0014, e)
    # Cuts run straight across: the sidewall stretches this map some thirty times, and a slanted cut broke into steps there.
    q = t.x / t.T * 24 + np.floor(p) * 3 / 7; sipe = (1 - smooth(0.02, 0.05, np.abs(q - np.floor(q) - 0.5))) * rib
    grain, fine = t.noise(1, 0.0008, 0.004, 0.3), t.noise(2, 0.0005, 0.0012, 0.0)
    dust = clip(0.4 + 0.3 * t.noise(3, 0.02, 0.2), 0, 1) * (1 - rib)
    v = 0.0165 + 0.0009 * grain + 0.0004 * fine + 0.008 * dust - 0.004 * sipe
    return grey(v, 1.0, 0.985, 0.98 + 0.05 * rib), 3.2 * rib - 1.6 * sipe + 0.05 * grain + 0.02 * fine, 0.93 - 0.02 * rib + 0.02 * dust


def bark(t):
    """Plates between deep vertical fissures, plates split again, lichen, fibres in the cracks."""
    wx = 0.35 * t.noise(1, 0.03, 0.4)
    s = Tile('bark-warp', t.T, t.N); s.x = (t.x + 0.03 * wx) % t.T
    e, _, i = s.cells(2, 0.055, 3.6); e2, _, i2 = s.cells(3, 0.020, 2.2)
    rag, fine, fibre = t.noise(4, 0.003, 0.04), t.noise(5, 0.001, 0.005, 0.3), t.noise(6, 0.0012, 0.01, 0.4, ay=9)
    fis, sub = 1 - smooth(0.02, 0.26, e + 0.04 * rag), 1 - smooth(0.0, 0.12, e2 + 0.03 * rag)
    top = 1 - fis
    v = 0.108 * (0.85 + 0.35 * i) + 0.010 * rag + 0.005 * fine + 0.006 * fibre
    v = v * (1 - 0.62 * fis) * (1 - 0.32 * sub * top)
    lichen = smooth(1.5, 2.1, t.noise(7, 0.004, 0.09)) * top * 0.45
    alb = mix(grey(v, 1.12, 0.96, 0.78), np.array([0.17, 0.18, 0.13], F), lichen[..., None])
    return alb, 6.5 * smooth(0, 1, top) - 1.2 * sub * top + 0.45 * rag + 0.14 * fine + 0.25 * fibre, 0.93 + 0.01 * rag


def grass(t):
    """Seen from above: 16,000 blades drawn one over another, dark thatch between, clover and dry stalks."""
    N = t.N; g = t.rng(1); im = Image.new('RGB', (N, N), (74, 98, 50)); hi = Image.new('L', (N, N), 40); d, dh = ImageDraw.Draw(im), ImageDraw.Draw(hi)
    n = 16000
    for j in range(n):
        x, y = g.random(2) * N; a = g.random() * 6.283; L = (0.018 + 0.030 * g.random()) * N; w = (0.0007 + 0.0008 * g.random()) * N
        k = 0.66 + 0.34 * j / n; dry = g.random() < 0.05; q = 0.88 + 0.24 * g.random()
        c = (200, 184, 122) if dry else (112 + int(26 * g.random()), 152, 78); c = tuple(int(min(255, v * k * q)) for v in c)
        dx, dy = np.cos(a), np.sin(a); mx, my = x + dx * L * .55, y + dy * L * .55; bx, by = mx + (dx * .8 - dy * .5) * L * .45, my + (dy * .8 + dx * .5) * L * .45
        poly = [(x - dy * w, y + dx * w), (mx - dy * w * .8, my + dx * w * .8), (bx, by), (mx + dy * w * .8, my - dx * w * .8), (x + dy * w, y - dx * w)]
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if -L < x + ox < N + L and -L < y + oy < N + L:
                    p = [(u + ox, v + oy) for u, v in poly]; d.polygon(p, fill=c); d.line([p[0], p[1], p[2]], fill=tuple(int(v * .72) for v in c)); dh.polygon(p, fill=int(60 + 190 * j / n))
    a = (np.asarray(im, F) / 255) ** 2.2
    a = np.dstack([t.blur(a[..., q], 0.00035) for q in range(3)]) * (1 + 0.06 * t.noise(2, 0.15, 0.7))[..., None]
    return a, 6.0 * t.blur(np.asarray(hi, F) / 255, 0.0006), 0.88 + 0.02 * t.noise(3, 0.01, 0.1)


# ------------------------------------------------------------------ writing
SRGB = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055)
LIN = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
def half(a):
    n = a.shape[0] // 2; return a.reshape(n, 2, n, 2, *a.shape[2:]).mean((1, 3))
def down(a, n):
    while a.shape[0] > n: a = half(a)
    return a
def ref(name, slot): return np.asarray(Image.open(f'{SRC}/{name}_{slot}.png').convert('RGB'), F) / 255


# how far a surface's real relief is taken as slope: chosen so the ULTRA set, seen at 512, bumps like the 512 set did
RELIEF = dict(car_paint=1.0, plastic_signage=0.25, metal_painted=1.6, brick_red=1.0, metal_galv=1.2, metal_rust=0.8, asphalt=0.9, bark=0.55, grass=0.35, tyre_rubber=0.5, fabric_awning=0.45, stone_dressed=1.8)


def build(name, out):
    T, na, nn, no = SETS[name]; N = max(na, nn); t = Tile(name, T, N)
    r = globals()[name](t); alb, h, rough = r[0].astype(F), r[1].astype(F), np.asarray(r[2], F); metal = np.asarray(r[3], F) if len(r) > 3 else None
    save = lambda a, slot: Image.fromarray((clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB').save(f'{out}/{name}_{slot}.png', compress_level=1)

    alb = down(alb, na); want = LIN(ref(name, 'albedo')).reshape(-1, 3).mean(0, dtype=np.float64)      # float32 sums 16 million texels 5% wrong
    for _ in range(6): alb = clip(alb, 0.002, 1) * (want / clip(alb, 0.002, 1).reshape(-1, 3).mean(0, dtype=np.float64)).astype(F)
    save(SRGB(alb), 'albedo')

    px = T * 1000 / N * 2; k = RELIEF.get(name, 0.6)                          # mm between the two samples of a central difference
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / px * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / px * k
    s = np.sqrt(dx * dx + dy * dy); lim = 1.6 / np.maximum(1.6, s); dx *= lim; dy *= lim     # nothing steeper than 58 degrees
    l = np.sqrt(dx * dx + dy * dy + 1); nrm = down(np.dstack([-dx / l, dy / l, 1 / l]), nn)
    save(nrm * 0.5 + 0.5, 'normal')

    o = ref(name, 'orm').reshape(-1, 3).mean(0, dtype=np.float64); hh = down(h, no); tt = Tile(name, T, no)
    cav = clip(tt.blur(hh, T / no * 4) - hh, 0, None); cav = cav / max(np.percentile(cav, 99.5), 1e-6)
    ao = 1 - clip(cav, 0, 1) * 0.6; short = 1 - ao.mean()
    ao = 1 - (1 - ao) * min(1.5, (1 - o[0]) / max(short, 1e-6)); ao = clip(ao + (o[0] - ao.mean()), 0, 1)
    ro = down(np.broadcast_to(rough, h.shape), no); ro = clip(ro + (o[1] - ro.mean()), 0.02, 1); ro = clip(ro + (o[1] - ro.mean()), 0.02, 1)
    me = np.full_like(ro, o[2]) if metal is None else down(metal, no); me = clip(me + (o[2] - me.mean()), 0, 1)
    save(np.dstack([ao, ro, me]), 'orm')
    sl = lambda n: np.sqrt((n[..., :2] ** 2).mean())
    print(f"{name:17s} {na}/{nn}/{no}  slope {sl(nrm):.3f}, at 512 {sl(down(nrm, 512)):.3f} (was {sl(ref(name, 'normal') * 2 - 1):.3f})  sd {alb.mean(2).std():.3f}, at 512 {down(alb, 512).mean(2).std():.3f} (was {LIN(ref(name, 'albedo')).mean(2).std():.3f})", flush=True)


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in sys.argv[2:] or SETS: build(n, out)
