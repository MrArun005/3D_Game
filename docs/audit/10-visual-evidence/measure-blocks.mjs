/* What the game really puts on the blocks that have no building in the plan file, and where the big wall
   boards and the ground-floor pieces stand. Whole bay, public edition (no landmarks), counted in node.
   Run in a checkout with node_modules (about a minute): node docs/audit/10-visual-evidence/measure-blocks.mjs */
const { bootWorld } = await import('../../../tools/inspect-world.mjs');
const w = await bootWorld({ full: true, landmarks: false }), D = w.district;
const rel = (b, x, z) => { const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - (b.z ?? b.y); return [dx * c + dz * s, -dx * s + dz * c]; };
const on = (b, x, z, p = 0) => { const [u, v] = rel(b, x, z); return Math.abs(u) < b.w / 2 + p && Math.abs(v) < b.h / 2 + p; };
const solids = [...new Set([...w.solids, ...(w.world.extraSolids ?? [])])], props = w.props.map((p) => ({ name: p.name, x: p.m.elements[12], z: p.m.elements[14], y: p.m.elements[13] }));
const trees = w.trees.map((t) => ({ x: t.m.elements[12], z: t.m.elements[14] })), stores = (w.stores?.list ?? []).map((s) => ({ x: s.x, z: s.z, name: s.def?.name ?? s.name ?? s.id }));
const cell = (list) => { const m = new Map(); for (const o of list) { const k = `${Math.floor(o.x / 32)},${Math.floor(o.z / 32)}`; (m.get(k) ?? m.set(k, []).get(k)).push(o); } return m; };
const things = [...solids.filter((s) => Number.isFinite(s.x)), ...props, ...trees, ...w.parked], grid = cell(things);
const extra = (w.world.extraSolids ?? []).filter((s) => Number.isFinite(s.x));        // what garage, base, shops and railway add outside the plan
const byDist = {}, rows = [];
for (const b of D.blocks) {
  if ((D.buildingsByBlock.get(b.id) ?? []).length || b.type === 'park') continue;
  const bz = b.z ?? b.y, big = solids.filter((s) => on(b, s.x, s.z) && (s.hw ?? 0) * (s.hd ?? 0) * 4 >= 30), shop = stores.filter((s) => on(b, s.x, s.z, 4)), use = [];
  let n = 0, hit = 0; const c = Math.cos(b.angle), s = Math.sin(b.angle);
  for (let u = -b.w / 2 + 2; u < b.w / 2; u += 4) for (let v = -b.h / 2 + 2; v < b.h / 2; v += 4) {
    const x = b.x + u * c - v * s, z = bz + u * s + v * c, i = Math.floor(x / 32), j = Math.floor(z / 32); n++; let ok = false;
    for (let p = -1; p <= 1 && !ok; p++) for (let q = -1; q <= 1 && !ok; q++) for (const o of grid.get(`${i + p},${j + q}`) ?? []) if (Math.hypot(o.x - x, o.z - z) < 8 + Math.min(o.hw ?? 0, o.hd ?? 0)) { ok = true; break; }
    if (ok) hit++;
  }
  const put = extra.filter((o) => on(b, o.x, o.z)).length;
  if (shop.length) use.push('shop'); if (big.length) use.push(`${big.length} large solids`); if (put) use.push(`${put} solids of the garage, base, shops or railway`);
  rows.push({ id: b.id, d: b.district, type: b.type, x: Math.round(b.x), z: Math.round(bz), share: hit / n, use });
  const q = byDist[b.district] ??= { plan: 0, used: 0, open: 0, bare: 0 }; q.plan++; use.length ? q.used++ : q.open++; if (hit / n < 0.75) q.bare++;
}
console.log(`no building in the plan, not a park: ${rows.length}; of these in use (shop, garage, base, railway or a solid of 30 m2 or more): ${rows.filter((r) => r.use.length).length}; open: ${rows.filter((r) => !r.use.length).length}`);
for (const [k, q] of Object.entries(byDist)) console.log(`  ${k}: ${q.plan} in the plan, ${q.used} in use, ${q.open} open; ${q.bare} below the 75% rule`);
const sh = rows.map((r) => r.share).sort((a, b) => a - b); console.log(`share of the block within 8 m of anything: middle value ${sh[sh.length >> 1].toFixed(2)}, lowest ${sh[0].toFixed(2)}; at 0.75 or more: ${sh.filter((v) => v >= 0.75).length}`);
for (const r of rows.filter((q) => q.d === 'LITTLE TOKYO')) console.log('  ', JSON.stringify(r));
const near = (x, z) => D.districtAt(x, z)?.name ?? D.districtAt(x, z) ?? 'elsewhere', count = (test) => { const o = {}; for (const p of props) if (test(p.name)) { const k = near(p.x, p.z); o[k] = (o[k] ?? 0) + 1; } return o; };
const boards = count((n) => n === 'props/billboard_wall'); console.log('large wall boards', Object.values(boards).reduce((a, b) => a + b, 0), JSON.stringify(boards));
const B = props.filter((p) => p.name === 'props/billboard_wall'), gB = cell(B); let close = 0; for (const p of B) { const i = Math.floor(p.x / 32), j = Math.floor(p.z / 32); let c = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const o of gB.get(`${i + a},${j + b}`) ?? []) if (o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 60) c++; if (c) close++; } console.log('boards with another within 60 m:', close);
const ground = cell(props.filter((p) => /^facade\/ground_/.test(p.name)));
for (const name of ['VELLERY ROW', 'ASHMOOR']) {          // street fronts: a building side whose middle is within 14 m of tarmac; houses drawn in one piece have doors of their own, which this does not see
  let L = 0, bare = 0, houses = 0, none = 0;
  for (const b of D.blocks) if (b.district === name) for (const f of D.buildingsByBlock.get(b.id) ?? []) {
    const a = b.angle, c = Math.cos(a), s = Math.sin(a), X = (u, v) => [b.x + u * c - v * s, (b.z ?? b.y) + u * s + v * c], x0 = f.x, y0 = f.y, x1 = f.x + f.w, y1 = f.y + f.d; let front = 0, dressed = 0;
    for (const [p, q, nx, ny] of [[[x0, y0], [x1, y0], 0, -1], [[x0, y1], [x1, y1], 0, 1], [[x0, y0], [x0, y1], -1, 0], [[x1, y0], [x1, y1], 1, 0]]) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), m = X((p[0] + q[0]) / 2 + nx * 1, (p[1] + q[1]) / 2 + ny * 1); if (D.tarmacDepth(...m) > 14) continue;
      for (let u = 0.5; u < len; u++) { const [x, z] = X(p[0] + (q[0] - p[0]) * u / len, p[1] + (q[1] - p[1]) * u / len); front++; const i = Math.floor(x / 32), j = Math.floor(z / 32); let ok = false; for (let k = -1; k <= 1 && !ok; k++) for (let l = -1; l <= 1 && !ok; l++) for (const o of ground.get(`${i + k},${j + l}`) ?? []) if (Math.hypot(o.x - x, o.z - z) < 2.6) { ok = true; break; } if (ok) dressed++; }
    }
    if (front) { houses++; L += front; bare += front - dressed; if (!dressed) none++; }
  }
  console.log(`${name}: ${houses} buildings on a street, ${L} m of front, ${(100 * bare / L).toFixed(0)}% without a ground-floor piece of the kit, ${none} buildings with none at all`);
}
process.exit(0);
