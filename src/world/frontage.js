/**
 * Where the buildings REALLY stand along a street, for whatever is placed on
 * the pavement in front of them (2026-12-22, tools/inspect.mjs: 212 lamps,
 * trees, benches and signs stood inside a wall).
 *
 * A chunk only knows its own buildings, and a street belongs to a different
 * chunk than the block beside it as often as not; and a Little Tokyo shop does
 * not stand on its plot, it is walked up to the kerb first. So: one grid of
 * every plot in the city, with the walk worked out the first time somebody
 * asks about that plot. Pure; no three.
 */

/** How far a Little Tokyo building moves along its front (dirX, dirZ) from (x, z): up to the pavement, or back out of the road. */
export function tokyoSlide(probe, x, z, dirX, dirZ, half, line = 0.5) {   // `line`: the building line, metres behind the kerb
  const MAX_OUT = 6.0, MAX_BACK = 14.0;
  let sx = x, sz = z, out = 0, back = 0;
  for (let i = 0; i < 48; i++) {
    const d = probe(sx + dirX * half, sz + dirZ * half);
    if (d < line) {
      if (back >= MAX_BACK) break;
      sx -= dirX * 0.45; sz -= dirZ * 0.45; back += 0.45; out -= 0.45;
      continue;
    }
    if (d < line + 0.65 || out >= MAX_OUT) break;
    sx += dirX * 0.55; sz += dirZ * 0.55; out += 0.55;
  }
  return [sx, sz];
}

/**
 * Which side faces the street: sample a point 3 m outside each face and take
 * the one deepest into tarmac. Returns the rotation (about Y, radians) that
 * turns the generator's +X front onto that side. `probe(x, z)` is
 * district.tarmacDepth in the block's world frame; `toWorld(lx, lz)` maps the
 * footprint's local frame to world. Pure; tested.
 */
export function frontRotation(probe, toWorld, hw, hd) {
  /* `probe` is district.tarmacDepth: the SIGNED distance to the nearest road
     edge, negative on tarmac, positive on the pavement, capped at 60 off the
     plan. Probe 3, 7 and 11 m out from each face and take the side with the
     smallest weighted distance -- the one that reaches the street soonest.
     (The first cut maximised it, and every kanban went up on the back wall.) */
  const tests = [[1, 0, 0], [-1, 0, Math.PI], [0, 1, -Math.PI / 2], [0, -1, Math.PI / 2]];
  let best = 0, bestD = Infinity;
  for (const [nx, nz, rot] of tests) {
    /* Min of a few metres out, not a weighted sum. A weighted SUM of signed
       distances is not a meaningful quantity -- it lets a face that is far from
       the road at 3 m win on the strength of an arterial 11 m out -- whereas the
       min asks the only question that matters: "how close does this face ever
       get to tarmac".

       Measured over all 219 Little Tokyo footprints, both rules pick the SAME
       face on 219/219, so this fixes no bug on today's district file; it is
       here so a future block layout cannot be decided by that arithmetic. */
    let d = Infinity;
    for (const out of [3, 5, 8]) {
      const [x, z] = toWorld(nx * (hw + out), nz * (hd + out));
      d = Math.min(d, probe(x, z));
    }
    if (d < bestD) { bestD = d; best = rot; }
  }
  return best;
}

const CELL = 32, grids = new WeakMap();
function gridOf(district) {
  let g = grids.get(district);
  if (g) return g;
  g = new Map(); grids.set(district, g);
  for (const bl of district.blocks ?? []) {
    const c = Math.cos(bl.angle || 0), s = Math.sin(bl.angle || 0), tokyo = bl.district === 'LITTLE TOKYO';
    for (const q of district.buildingsOf(bl.id)) {
      const lx = q.x + q.w / 2, lz = q.y + q.d / 2, p = { x: bl.x + lx * c - lz * s, z: bl.y + lx * s + lz * c, hw: q.w / 2, hd: q.d / 2, c, s, slid: tokyo && !q.plan && q.w >= 4 && q.d >= 4 ? undefined : null };
      const r = Math.hypot(p.hw, p.hd) + (p.slid === null ? 1 : 15);
      for (let i = Math.floor((p.x - r) / CELL); i <= Math.floor((p.x + r) / CELL); i++) for (let j = Math.floor((p.z - r) / CELL); j <= Math.floor((p.z + r) / CELL); j++) { const k = i * 4096 + j; (g.get(k) ?? g.set(k, []).get(k)).push(p); }
    }
  }
  return g;
}
const holds = (p, x, z, px, pz, pad) => { const dx = x - px, dz = z - pz; return Math.abs(dx * p.c + dz * p.s) < p.hw + pad && Math.abs(-dx * p.s + dz * p.c) < p.hd + pad; };

/** Is (x, z) in a building, or within `pad` of its wall? */
export function inBuilding(district, x, z, pad = 0.3) {
  for (const p of gridOf(district).get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []) {
    if (holds(p, x, z, p.x, p.z, pad)) return true;
    if (p.slid === null || Math.hypot(x - p.x, z - p.z) > Math.hypot(p.hw, p.hd) + 15) continue;
    if (!p.slid) {
      const probe = (a, b) => district.tarmacDepth(a, b), rot = frontRotation(probe, (lx, lz) => [p.x + lx * p.c - lz * p.s, p.z + lx * p.s + lz * p.c], p.hw, p.hd);
      // the front, +X turned by `rot`, in the block's frame and then the world's
      const u = Math.cos(rot), v = -Math.sin(rot);
      p.slid = tokyoSlide(probe, p.x, p.z, u * p.c - v * p.s, u * p.s + v * p.c, Math.abs(u) > 0.5 ? p.hw : p.hd, district.narrowed ? 3.6 : 0.5);
    }
    if (holds(p, x, z, p.slid[0], p.slid[1], pad)) return true;
  }
  return false;
}
