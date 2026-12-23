import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, WALL_ART, ATLAS_W, ATLAS_H, ROOM_SIGN, roomSeed, roomOf, roomAt, unitsIn, wallUV } from '../src/world/shopRooms.js';
import { buildTokyoBuilding, TOKYO_KIT, SURF, paneSize, paneCode } from '../src/world/tokyo.js';

const { Quads, picture, stampPanes, display, glass, at, faces } = TOKYO_KIT;

test('wall pictures lie inside the atlas and no two share a pixel', () => {
  const R = Object.entries(WALL_ART);
  assert.ok(R.length >= 15);
  for (const [n, [x, y, w, h]] of R) assert.ok(x >= 0 && y >= 0 && x + w <= ATLAS_W && y + h <= ATLAS_H, n);
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i][1], b = R[j][1];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `${R[i][0]} over ${R[j][0]}`);
  }
  for (const n of Object.keys(WALL_ART)) { const [u0, v0, u1, v1] = wallUV(n); assert.ok(u0 < u1 && v0 < v1 && u0 >= 0 && v1 <= 1, n); }
});

test('a seed names a room, a wide front holds several different ones, and every room has its fascia', () => {
  for (const r of ROOMS) for (let v = 0; v < 8; v++) assert.equal(roomOf(roomSeed(r, v)), r);
  for (const r of ROOMS) assert.ok(Number.isInteger(ROOM_SIGN[r]), r);
  assert.equal(unitsIn(4), 1); assert.equal(unitsIn(10.4), 2);
  assert.notEqual(roomAt(0.1, 16, 0.1), roomAt(0.1, 16, 0.5));
  for (const r of [0, 0.37, 0.999]) for (const f of [0, 0.5, 1]) assert.ok(ROOMS.includes(roomAt(r, 13, f)));
});

test('every pane carries its size in metres on all its corners, turned or merged; nothing else is touched', () => {
  const [w, h] = paneSize(paneCode(4.35, 2.9)); assert.ok(Math.abs(w - 4.35) < 0.03 && Math.abs(h - 2.9) < 0.03);
  const g = stampPanes(at(display(6.2, 2.4, 0xffffff, null, 1, 0.3), 3, 1, 2, 1.1)), L = g.attributes.flick.array;
  for (const v of L) { const s = paneSize(v); assert.ok(Math.abs(s[0] - 6.2) < 0.06 && Math.abs(s[1] - 2.4) < 0.06, String(s)); }
  const Q = new Quads(), f = faces(3, 5)[0];
  picture(Q, f, 'doorWood', 0, 0, 1, 2, 0.02);
  const p = Q.build(); stampPanes(p);
  assert.equal(p.index.count / 3, 2, 'a painted door is two triangles');
  assert.ok(p.attributes.flick.array.every((v) => v === 0));
  for (const v of p.attributes.normal.array.slice(0, 3)) assert.ok(v === 0 || v === 1);
  assert.ok(glass(1, 1, 0, null, 1, 0.5));
});

test('real buildings: every pane is stamped, the street has every kind of shop, doors and shutters are pictures', () => {
  const seen = new Set(); let pics = 0, bare = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const g = buildTokyoBuilding(seed, 5, 6, 22).geo, S = g.attributes.surf.array, L = g.attributes.flick.array;
    for (let i = 0; i < S.length; i++) {
      const k = Math.floor(S[i]);
      if (k === SURF.PICTURE) pics++;
      if ((k === SURF.DISPLAY || k === SURF.GLASS) && !(L[i] < 0)) bare++;
      if (k === SURF.DISPLAY) seen.add(roomOf((S[i] - k - 0.05) / 0.8));
    }
  }
  assert.equal(bare, 0, 'panes without a size');
  assert.equal(seen.size, ROOMS.length, [...seen].join());
  assert.ok(pics / 4 > 120, `${pics / 4} pictures`);
});

test('a side on a street is never a bare wall: shops on a long one, back doors on a short one, cheap, hidden sides alone', async () => {
  const { dressBare, stripBlind } = await import('../src/world/tokyoLane.js');
  const { buildTokyoLot } = await import('../src/world/tokyoTypes.js');
  let dressed = 0, blind = 0;
  for (let s = 1; s <= 60; s++) {
    const hw = s % 2 ? 9 : 5, hd = 6, b = buildTokyoLot(s * 97, hw, hd, 28, { block: 'tower' });
    stripBlind(b, hw, hd, ['-x', '-z']);
    const before = b.tris, boards = b.boards.length, done = dressBare(b, hw, hd, ['-x', '-z'], s);
    assert.ok(done.every((q) => q === '+z')); assert.ok(b.tris - before <= 40, `${b.tris - before} triangles`);
    if (!done.length) { assert.equal(b.boards.length, boards); continue; }
    dressed++; assert.ok(b.tris > before);
    const S = b.geo.attributes.surf.array, L = b.geo.attributes.flick.array; if (S.some((v) => Math.floor(v) === SURF.BLIND)) blind++;
    for (let i = 0; i < S.length; i++) if (Math.floor(S[i]) === SURF.DISPLAY) assert.ok(L[i] < 0);
    assert.deepEqual(dressBare(b, hw, hd, ['-x', '-z'], s), [], 'once is enough');
  }
  assert.ok(dressed > 5 && blind > 5, `${dressed} dressed, ${blind} with drawn windows`);
});
