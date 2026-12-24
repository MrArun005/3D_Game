import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Saves, saves, KEYS, SAVE_KEY, PREV_KEY, BAD_KEY, KEPT_KEY, WAIT_KEY, GONE_MS, VERSION } from '../src/core/saves.js';
import { saveNotice, NOTICES, MARK, NO_ROOM } from '../src/ui/saveNotice.js';
import { Settings } from '../src/game/settings.js';
import { Coach } from '../src/game/coach.js';
import { Improv } from '../src/game/improv.js';
import { Garage } from '../src/game/garage.js';
import { Jobs } from '../src/game/jobs.js';
import { Mission } from '../src/game/mission.js';
import { Weapon } from '../src/game/weapon.js';
import { ScreenPixels } from '../src/core/screenPixels.js';
import { resolveQuality } from '../src/core/quality.js';
import { resolveQualityMode } from '../src/core/gpu.js';
import { createBuzz } from '../src/phone/buzz.js';
import { PixelLadder } from '../src/phone/pixels.js';
import { readStyle } from '../src/game/streetStyle.js';
import { takenOver } from '../src/game/takenOver.js';

const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/save-a23e3a4.json', import.meta.url), 'utf8')).keys;
const disk = (m = {}, room = Infinity) => ({ m, room, writes: 0, get length() { return Object.keys(m).length; }, key: (i) => Object.keys(m)[i] ?? null, getItem: (k) => m[k] ?? null, removeItem: (k) => { delete m[k]; },
  setItem(k, v) { if (Object.entries({ ...m, [k]: v }).reduce((n, [a, b]) => n + a.length + b.length, 0) > this.room) throw new Error('QuotaExceededError'); this.writes++; m[k] = String(v); } });
const tab = (d, o = {}) => new Saves({ storage: () => d, log: () => {}, locks: null, ...o });
const doc = (d) => JSON.parse(d.m[SAVE_KEY]);
const blocked = () => { throw new Error('SecurityError'); };
/** The page's own storage is `get()` while `fn` runs. */
const during = (get, fn) => { const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get }); saves.startOver(); try { return fn(); } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; } };
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []));
const SRC = new URL('../src', import.meta.url).pathname, bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');

test('nothing in the game asks the browser for storage but saves.js, and every key it uses is known', () => {
  const seen = new Set();
  for (const f of files(SRC)) {
    const s = bare(fs.readFileSync(f, 'utf8'));
    if (!f.endsWith('core/saves.js')) assert.doesNotMatch(s.replace(/\(localStorage: \w+\)/g, ''), /\b(local|session)Storage\b/, f);
    for (const [, k] of s.matchAll(/['"`]((?:hb\.|halstead_)[\w.]+)/g)) if (!/\.save|\.$/.test(k)) seen.add(k);
  }
  assert.ok(seen.size > 20); for (const k of seen) assert.ok(k in KEYS, `${k} has no line in KEYS`);
});

const garage = () => { const j = new Jobs({ addListener() {} }, {}, { setJob() {}, flash() {} }, { graph: { nodes: [] } }); return { j, g: new Garage(j, {}, null, null, { flash() {} }) }; };
test('storage that throws: every reader starts with its defaults, and the session remembers', () => {
  during(blocked, () => {
    assert.equal(new Settings().sens, 1); new Coach(); new Improv(); assert.ok(new ScreenPixels().budget !== null); new PixelLadder(); assert.equal(createBuzz({}).on, true); assert.equal(readStyle().body, 0);
    assert.equal(resolveQuality({ search: '' }).name, 'high'); assert.equal(resolveQualityMode({ isIntegrated: true }, '').isLite, true); assert.equal(new Mission({ add() {} }, null).best, null);
    const { j, g } = garage(); assert.equal(j.cash, 0); assert.equal(g.fitted, 'riva-6'); g.addCash(9000); assert.equal(g.installNos(), true); assert.equal(g.tuneEngine(), true);
    assert.equal(saves.keeps, false); assert.equal(saves.state, 'blocked'); assert.equal(garage().j.cash, 2000, 'for as long as the page is open'); assert.equal(garage().g.hasNos, true);
  });
  assert.equal(tab(null).getItem('hb.cash'), null, 'no storage object at all');
});

test('a save made at a23e3a4 is read once, says the same, and its keys stay as a backup', () => {
  const d = disk({ ...OLD, 'hb.lite': '1' }), s = tab(d);
  for (const [k, v] of Object.entries(OLD)) { const now = s.getItem(k); if (/^[[{]/.test(v)) assert.deepEqual(JSON.parse(now), JSON.parse(v), k); else assert.equal(now, v, k); }
  assert.equal(doc(d).v, VERSION); s.setItem('hb.cash', '5');
  for (const [k, v] of Object.entries(OLD)) assert.equal(d.m[k], v, `${k} is untouched`);
  d.m['hb.cash'] = '777'; assert.equal(tab(d).getItem('hb.cash'), '5', 'never asked again');
});
test('and the game holds the same cash, cars and weapons', () => {
  const d = disk({ ...OLD }); during(() => d, () => {
    const { j, g } = garage(), was = JSON.parse(fs.readFileSync(new URL('./fixtures/save-a23e3a4.json', import.meta.url), 'utf8')).holds;
    assert.deepEqual({ cash: j.cash, owned: [...g.owned].sort(), fitted: g.fitted, stage: g.stage, nos: g.hasNos }, { cash: was.cash, owned: was.owned, fitted: was.fitted, stage: was.stage, nos: was.nos });
    const w = new Weapon({ add() {} }); assert.equal(w.restore(JSON.parse(saves.getItem('hb.arsenal'))), true); assert.equal(w.kind, was.gun); assert.equal(w.ammo, was.rounds); assert.equal(w.mags.smg, 30);
    assert.deepEqual(JSON.parse(saves.getItem('hb.story')), ['first_train', 'crew_1', 'crew_2']);
  });
});

const JUNK = { 'hb.cash': 'garbage', 'hb.jobs': '-3', 'hb.grant_50k': '{}', 'hb.body': '<b>', 'hb.garage': '{not json', 'hb.look': '3', 'hb.tune_stage': '99', 'hb.has_nos': 'maybe', 'hb.story': '["crew_1"', 'hb.first': '[]', 'hb.memo': '7',
  'hb.arsenal': 'null', halstead_reputation: 'NaN', halstead_safehouses: '{}', 'hb.best': 'Infinity', 'hb.clock': 'noon', 'hb.muted': 'yes', 'hb.settings': '[1]', 'hb.coach': '""', 'hb.street.v1': 'x', 'hb.quality': '', 'hb.px.auto': '1' };
test('each damaged value alone: that one is its default, nothing else is lost', () => {
  for (const [k, junk] of Object.entries(JUNK)) {
    const rest = Object.fromEntries(Object.entries(OLD).filter(([o]) => o !== k)), a = tab(disk({ ...OLD, [k]: junk }));
    assert.equal(a.getItem(k), null, k); assert.deepEqual(a.lost, [k]); for (const o in rest) assert.notEqual(a.getItem(o), null, `${o} with ${k} damaged`);
    const good = disk({ ...OLD }); tab(good).getItem('hb.cash'); const inside = doc(good); inside.data[k] = { no: 'good' };                  // the same inside the document
    if (KEYS[k].clean({ no: 'good' }) === undefined) { const text = JSON.stringify(inside), b = tab(disk({ ...good.m, [SAVE_KEY]: text })); assert.equal(b.getItem(k), null, k); assert.equal(b.storage().m[BAD_KEY], text); for (const o in rest) assert.notEqual(b.getItem(o), null, o); }
  }
});
test('damage inside a value: the good part stays', () => {
  const s = tab(disk({ 'hb.garage': '["riva-6",7,null,"bracken"]', 'hb.arsenal': JSON.stringify({ kind: 'bazooka', ammo: 'x', mags: { pistol: 9, smg: 'x', sniper: 4 }, reserve: 3, armour: 7, grenades: 2 }) }));
  assert.deepEqual(JSON.parse(s.getItem('hb.garage')), ['riva-6', 'bracken']);
  const a = JSON.parse(s.getItem('hb.arsenal')); assert.deepEqual(a, { kind: 'bazooka', mags: { pistol: 9, sniper: 4 }, grenades: 2 });
  const w = new Weapon({ add() {} }), reserve = w.reserve.pistol; w.restore(a); assert.equal(w.kind, 'pistol'); assert.equal(w.mags.sniper, 4, 'a gun we do not know does not cost you the others'); assert.equal(w.reserve.pistol, reserve);
});
test('a value the game gets wrong does not replace a good one', () => { const d = disk({ 'hb.cash': '50' }), s = tab(d); s.setItem('hb.cash', 'NaN'); s.setItem('hb.nobody', '1'); assert.equal(s.getItem('hb.cash'), '50'); assert.equal(doc(d).data['hb.cash'], 50); });

test('a document that cannot be read: the copy from the last session is back, the damaged one is kept', () => {
  const d = disk({ 'hb.cash': '10' }); tab(d).setItem('hb.cash', '20'); tab(d).setItem('hb.cash', '30');
  assert.equal(JSON.parse(d.m[PREV_KEY]).data['hb.cash'], 20);
  for (const junk of ['{"v":1,"data":{"hb.ca', '5', 'null', '{"v":"1","data":{}}', '{"v":1}']) {
    const m = { ...d.m, [SAVE_KEY]: junk }, s = tab(disk(m)); assert.equal(s.getItem('hb.cash'), '20', junk); assert.equal(s.restored, true); assert.equal(m[BAD_KEY], junk); assert.equal(s.state, 'ok');
  }
  const m = { 'hb.cash': '10', [SAVE_KEY]: 'x' }; assert.equal(tab(disk(m)).getItem('hb.cash'), '10', 'no copy either: the old keys');
});

test('two tabs: the later one has the save, the earlier one stops and says so', () => {
  const d = disk({ 'hb.cash': '100' }), a = tab(d, { id: 'a' }), said = []; a.watch((s) => said.push(s)); a.setItem('hb.cash', '150');
  const b = tab(d, { id: 'b' }); assert.equal(b.getItem('hb.cash'), '150'); b.setItem('hb.garage', '["bracken"]');
  a.setItem('hb.cash', '9'); assert.equal(a.state, 'elsewhere'); assert.equal(a.keeps, false); assert.deepEqual(said, ['ok', 'elsewhere']); assert.equal(a.getItem('hb.cash'), '9', 'its own game goes on');
  assert.deepEqual(doc(d).data, { 'hb.cash': 150, 'hb.garage': ['bracken'] }); b.setItem('hb.cash', '160'); assert.equal(doc(d).data['hb.cash'], 160); assert.equal(b.state, 'ok');
  const c = tab(d, { id: 'c' }); assert.equal(c.getItem('hb.cash'), '160'); b.heard(SAVE_KEY); assert.equal(b.state, 'elsewhere', 'told by the event, before it writes');
});
test('two tabs at the same moment: exactly one of them keeps the save', () => {
  const d = disk(), a = tab(d, { id: 'a' }), b = tab(d, { id: 'b' }); a.getItem('hb.cash'); const first = d.m[SAVE_KEY]; delete d.m[SAVE_KEY]; b.getItem('hb.cash');       // both saw nothing: the same claim
  assert.equal(JSON.parse(first).claim, doc(d).claim); a.heard(SAVE_KEY); b.heard(SAVE_KEY); assert.deepEqual([a.state, b.state], ['elsewhere', 'ok']);
  d.m[SAVE_KEY] = first; b.heard(SAVE_KEY); assert.equal(b.state, 'ok'); assert.equal(doc(d).by, 'b', 'a late write of the other is put right');
});

test('a save from a newer version is played from and left alone', () => {
  const raw = JSON.stringify({ v: VERSION + 1, claim: 3, by: 'x', data: { 'hb.cash': 4321, 'hb.garage': { a: 1 } }, extra: [1] }), d = disk({ [SAVE_KEY]: raw, 'hb.cash': '5' }), s = tab(d);
  assert.equal(s.getItem('hb.cash'), '4321'); assert.equal(s.getItem('hb.garage'), null); assert.equal(s.state, 'newer'); s.setItem('hb.cash', '1'); s.removeItem('hb.cash'); s.heard(SAVE_KEY);
  assert.deepEqual(d.m, { [SAVE_KEY]: raw, 'hb.cash': '5' }); assert.equal(d.writes, 0);
  const now = disk(), old = tab(now); old.setItem('hb.cash', '1'); now.m[SAVE_KEY] = raw; old.setItem('hb.cash', '2'); assert.equal(old.state, 'newer', 'also when it arrives while you play'); assert.equal(now.m[SAVE_KEY], raw);
});
test('an older version is brought up one step at a time and kept; a step that fails changes nothing', () => {
  const d = disk({ 'hb.cash': '7' }); tab(d).getItem('hb.cash'); const raw = d.m[SAVE_KEY], up = { 1: (o) => { o.data['hb.cash'] *= 10; return o; }, 2: (o) => { o.data['hb.cash'] += 1; return o; } };
  const s = tab(d, { version: 3, upgrades: up }); assert.equal(s.getItem('hb.cash'), '71'); assert.equal(doc(d).v, 3); assert.equal(d.m['hb.save.v1'], raw);
  const m = { [SAVE_KEY]: raw }, t = tab(disk(m), { version: 3, upgrades: { 1: up[1] } }); assert.equal(t.getItem('hb.cash'), '7'); assert.equal(t.state, 'newer'); assert.deepEqual(m, { [SAVE_KEY]: raw });
});

test('no room left: it plays on, says so, and saves again as soon as there is room', () => {
  const d = disk({ ...OLD }, 10), s = tab(d); assert.equal(s.getItem('hb.cash'), OLD['hb.cash']); assert.equal(s.state, 'full'); s.setItem('hb.cash', '8'); assert.equal(s.getItem('hb.cash'), '8'); assert.equal(d.m[SAVE_KEY], undefined);
  d.room = Infinity; s.setItem('hb.cash', '8'); assert.equal(s.state, 'ok'); assert.equal(doc(d).data['hb.cash'], 8); const n = d.writes; s.setItem('hb.cash', '8'); assert.equal(d.writes, n, 'the same again is not written');
});
test('cleared while playing: what was cleared stays gone', () => { const d = disk({ 'hb.cash': '100', 'hb.garage': '["bracken"]' }), s = tab(d); s.getItem('hb.cash'); for (const k in d.m) delete d.m[k]; s.setItem('hb.jobs', '1'); assert.deepEqual(doc(d).data, { 'hb.jobs': 1 }); });


/* ---- after the check of T6 (docs/audit/7-tests/check-04-saves): each of these fails on c525cb0 ---- */
const RICH = { 'hb.cash': '1000', 'hb.garage': '["riva-6","kestrel-r"]', 'hb.story': '["first_train","crew_1"]' }, kept = (d) => JSON.parse(d.m[KEPT_KEY] ?? '[]').map((e) => JSON.parse(e.raw).data), fail = () => { throw new Error('InvalidStateError'); };
/** Storage whose reads or writes can go wrong: `d.get` / `d.set` stand in while they are there. */
const shaky = (m) => { const d = disk(m), get = d.getItem, set = d.setItem; d.getItem = (k) => (d.get ?? get)(k); d.setItem = function (k, v) { return (this.set ?? set).call(this, k, v); }; return d; };
test('a read that fails while you play costs nothing: not then, not at the next start, not in the copy', () => {
  for (const [name, get, set] of [['throws', fail], ['gives null', () => null], ['both throw', fail, fail]]) {
    const d = shaky({ ...RICH }), s = tab(d); s.setItem('hb.cash', '6000'); const before = d.m[SAVE_KEY]; Object.assign(d, { get, set });
    s.setItem('hb.cash', '6100'); assert.equal(s.state, 'blocked', name); assert.equal(d.m[SAVE_KEY], before, `${name}: nothing is written over a save nobody can see`); assert.equal(s.getItem('hb.cash'), '6100');
    delete d.get; delete d.set; s.setItem('hb.clock', '14'); assert.equal(s.state, 'ok'); assert.equal(doc(d).data['hb.cash'], 6100); assert.equal(doc(d).data['hb.story'].length, 2); assert.equal(d.m[WAIT_KEY], undefined);
    for (let i = 0; i < 2; i++) assert.equal(tab(d).getItem('hb.cash'), '6100'); assert.equal(JSON.parse(d.m[PREV_KEY]).data['hb.story'].length, 2);
  }
  const d = shaky({ ...RICH }), s = tab(d); s.setItem('hb.cash', '6000'); d.get = fail; s.setItem('hb.cash', '6100'); delete d.get;      // closed before it could be read again
  assert.equal(tab(d).getItem('hb.cash'), '6100'); assert.equal(d.m[WAIT_KEY], undefined);
});
test('a save that cannot be read at the start is never written over, also not when it can be read later', () => {
  for (const m of [{ ...RICH }, (() => { const d = disk({ ...RICH }); tab(d).getItem('hb.cash'); return d.m; })()]) {
    const d = shaky(m), was = JSON.stringify(d.m); d.get = fail; const s = tab(d); assert.equal(s.getItem('hb.cash'), null); assert.equal(s.state, 'blocked'); s.setItem('hb.cash', '5'); delete d.get; s.setItem('hb.cash', '6'); s.leave();
    assert.equal(s.state, 'unread'); assert.equal(JSON.stringify(d.m), was); assert.equal(tab(d).getItem('hb.cash'), '1000');
  }
  const d = shaky({}); d.get = fail; const s = tab(d); s.setItem('hb.cash', '5'); delete d.get; s.setItem('hb.cash', '6'); assert.equal(s.state, 'ok', 'there was nothing: then it is saved'); assert.equal(doc(d).data['hb.cash'], 6);
});
test('whatever goes wrong, in any order: the most anybody ever had can be found again', () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let run = 0; run < 400; run++) {
    const d = shaky({ ...RICH }); let t = 0, n = 0, tabs = [tab(d, { id: 'a', now: () => t })], most = 2; tabs[0].getItem('hb.cash');
    for (let i = 0; i < 40; i++) {
      t += 1000; delete d.get; delete d.set; const s = tabs[rnd(tabs.length)], what = rnd(9); if (what === 0) d.get = fail; if (what === 1) d.get = () => null; if (what === 2) d.set = fail; if (what === 3) { d.get = d.set = fail; }
      if (what === 4 && tabs.length < 3) { const b = tab(d, { id: 'bcdefghijklmnopqrstuvwxyz'[rnd(25)] + run + i, now: () => t }); b.getItem('hb.cash'); tabs.push(b); }
      if (what === 5) { s.leave(); if (tabs.length > 1) tabs = tabs.filter((x) => x !== s); }
      const list = JSON.parse(s.getItem('hb.story') ?? '[]'); if (s.keeps && what > 5) { list.push('job' + n++); s.setItem('hb.story', JSON.stringify(list)); if (s.keeps) most = Math.max(most, list.length); } else s.setItem('hb.clock', String(i % 24));
      for (const x of tabs) if (!d.get && !d.set) x.heard(SAVE_KEY);
      const all = [SAVE_KEY, PREV_KEY, WAIT_KEY].filter((k) => d.m[k]).map((k) => JSON.parse(d.m[k]).data).concat(kept(d)); assert.ok(Math.max(...all.map((x) => x['hb.story']?.length ?? 0)) >= most, `run ${run}, step ${i}, ${what}`);
    }
  }
});
test('no room to put the other document aside: then nothing is written over it', () => {
  const d = disk({ ...RICH }), a = tab(d, { id: 'a' }); a.setItem('hb.cash', '6000'); const b = tab(d, { id: 'b' }); b.setItem('hb.cash', '7000'); a.setItem('hb.cash', '6500'); d.room = JSON.stringify(d.m).length; const was = d.m[SAVE_KEY];
  assert.equal(a.takeHere(), false); assert.equal(d.m[SAVE_KEY], was); assert.equal(a.state, 'elsewhere');
});

/** Web Locks as a page sees them: `drop(id)` is a tab that is gone, crashed or closed. */
const lockRoom = () => { const held = new Map(), queue = new Map(), give = (n) => { const next = queue.get(n)?.shift(); if (next) { held.set(n, true); const p = next(); if (!p) { held.delete(n); give(n); } } }; return { of: () => ({ request(n, fn) { (queue.get(n) ?? queue.set(n, []).get(n)).push(fn); if (!held.has(n)) give(n); return new Promise(() => {}); } }), drop: (id) => { const n = `${SAVE_KEY}.${id}`; held.delete(n); give(n); } }; };
test('a second tab opened by mistake and closed: the first takes the save back by itself, with what it earned meanwhile', () => {
  for (const how of ['leaves', 'crashes, with locks', 'crashes, without']) {
    let t = 0; const d = disk({ ...RICH }), room = lockRoom(), o = (id) => ({ id, now: () => t, locks: how === 'crashes, with locks' ? room.of() : null }), a = tab(d, o('a')); a.setItem('hb.cash', '1500'); const b = tab(d, o('b')); b.setItem('hb.clock', '9'); b.setItem('hb.coach', '{"map":1}');
    a.setItem('hb.cash', '6500'); assert.equal(a.state, 'elsewhere', how); assert.equal(doc(d).data['hb.cash'], 1500, 'while the other is there it has the save');
    if (how === 'leaves') { b.leave(); a.heard(SAVE_KEY); } else if (how === 'crashes, with locks') room.drop('b'); else { t = GONE_MS - 1; a.setItem('hb.clock', '10'); assert.equal(a.state, 'elsewhere', 'not yet'); t = GONE_MS + 1; a.setItem('hb.clock', '11'); }
    assert.equal(a.state, 'ok', how); assert.equal(doc(d).data['hb.cash'], 6500, how); assert.equal(tab(d, o('c')).getItem('hb.cash'), '6500');
  }
});
test('the other tab was really played: nobody decides for the player, and neither game is lost', () => {
  const make = () => { const d = disk({ ...RICH }), a = tab(d, { id: 'a', locks: null }); a.setItem('hb.cash', '1500'); const b = tab(d, { id: 'b', locks: null }); b.setItem('hb.cash', '9000'); a.setItem('hb.cash', '6500'); b.leave(); a.heard(SAVE_KEY); a.setItem('hb.clock', '3'); assert.equal(a.state, 'elsewhere'); assert.match(a.sides().here, /^\$6,500 · 2 CARS · 2 STORY JOBS$/); assert.match(a.sides().there, /^\$9,000/); return { d, a, b }; };
  let { d, a, b } = make(); assert.equal(a.takeHere(), true); assert.equal(doc(d).data['hb.cash'], 6500); assert.deepEqual(kept(d).map((k) => k['hb.cash']), [9000]); b.heard(SAVE_KEY); assert.equal(b.state, 'elsewhere');
  ({ d, a } = make()); a.dropHere(); a.setItem('hb.cash', '1'); assert.equal(doc(d).data['hb.cash'], 9000); assert.deepEqual(kept(d).map((k) => k['hb.cash']), [6500]);
});

test('the same game put aside a moment later takes no second place', () => {
  let t = 1000; const now = () => ++t, d = disk({ ...RICH }), a = tab(d, { id: 'a', locks: null, now }); a.setItem('hb.cash', '1500'); const b = tab(d, { id: 'b', locks: null, now }); b.setItem('hb.cash', '9000'); a.setItem('hb.cash', '6500');
  assert.equal(a.state, 'elsewhere'); a.dropHere(); assert.deepEqual(kept(d).map((k) => k['hb.cash']), [6500]);
});

test('what a later release added is carried along: a key, and a field beside the data', () => {
  const later = { boats: ['tug'], n: 3 }, d = disk({ [SAVE_KEY]: JSON.stringify({ v: VERSION, claim: 3, by: 'x', cloud: 'yes', data: { 'hb.cash': 5, 'hb.boats': later } }) });
  for (let i = 0; i < 3; i++) { const s = tab(d); s.setItem('hb.cash', String(10 + i)); s.leave(); assert.deepEqual(doc(d).data['hb.boats'], later); assert.equal(doc(d).cloud, 'yes'); } assert.deepEqual(JSON.parse(d.m[PREV_KEY]).data['hb.boats'], later);
});

test('an older release was played since: it is said, and either game can be had', () => {
  const make = () => { const d = disk({ ...RICH }); let s = tab(d); s.setItem('hb.cash', '6000'); assert.equal(s.older, null); s = tab(d); assert.equal(s.older, null, 'untouched old keys say nothing'); d.m['hb.cash'] = '1700'; d.m['hb.story'] = '["first_train","crew_1","crew_2"]'; d.m['hb.clock'] = '3'; return d; };
  let d = make(), s = tab(d); assert.equal(s.getItem('hb.cash'), '6000'); assert.match(s.sides().there, /^\$1,700 · 2 CARS · 3 STORY/); s = tab(d); s.getItem('hb.cash'); assert.ok(s.older, 'asked again until it is answered');
  assert.equal(s.chooseOlder(false), true); assert.equal(doc(d).data['hb.cash'], 6000); assert.equal(kept(d)[0]['hb.cash'], 1700); s = tab(d); s.getItem('hb.cash'); assert.equal(s.older, null, 'and not again'); d.m['hb.cash'] = '1800'; s = tab(d); s.getItem('hb.cash'); assert.ok(s.older, 'unless it was played again');
  d = make(); s = tab(d); s.getItem('hb.cash'); assert.equal(s.chooseOlder(true), true); s.setItem('hb.cash', '1'); s.leave(); assert.equal(doc(d).data['hb.cash'], 1700, 'the page that is leaving does not write its own game over it'); assert.equal(doc(d).data['hb.story'].length, 3); assert.equal(kept(d)[0]['hb.cash'], 6000); s = tab(d); assert.equal(s.getItem('hb.cash'), '1700'); assert.equal(s.older, null);
  d = disk({ ...RICH }); tab(d).getItem('hb.cash'); d.m['hb.clock'] = '4'; s = tab(d); s.getItem('hb.cash'); assert.equal(s.older, null, 'only looked at: nothing to ask');
});

test('one wrong value in the save: the copy has it, or else the default', () => {
  const d = disk({ ...RICH }); tab(d).setItem('hb.cash', '2000'); tab(d).getItem('hb.cash'); const x = doc(d); x.data['hb.cash'] = 'x'; x.data['hb.jobs'] = 'y'; d.m[SAVE_KEY] = JSON.stringify(x); const s = tab(d);
  assert.equal(s.getItem('hb.cash'), '2000'); assert.equal(s.getItem('hb.jobs'), null); assert.deepEqual(s.lost, ['hb.cash', 'hb.jobs']); assert.equal(JSON.parse(d.m[BAD_KEY]).data['hb.cash'], 'x'); assert.equal(doc(d).data['hb.cash'], 2000);
});

const screen = () => { const at = { box: null }, make = (tag) => ({ tag, style: {}, kids: [], setAttribute() {}, append(...k) { this.kids.push(...k); }, addEventListener(e, f) { this.on = () => f({ stopPropagation() {} }); }, remove() { if (at.box === this) at.box = null; } }); at.page = { createElement: make, querySelector: () => null, body: { append: (b) => { at.box = b; } } }; at.words = () => at.box?.kids.map((k) => k.textContent) ?? []; at.press = (re) => at.box.kids.find((k) => k.on && re.test(k.textContent)).on(); return at; };
test('the line on the screen says whose progress stays, folds into a mark, and is there for as long as it is true', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const d = disk({ ...RICH }), at = screen(), a = tab(d, { id: 'a', locks: null }); saveNotice(a, at.page); assert.equal(at.box, null); const b = tab(d, { id: 'b', locks: null }); b.setItem('hb.cash', '1200'); a.setItem('hb.cash', '7000');
  let [text, drop, keep] = at.words(); assert.equal(text, NOTICES.elsewhere.text); assert.match(drop, /OTHER TAB'S PROGRESS: \$1,200/); assert.match(keep, /THIS TAB'S PROGRESS: \$7,000/); a.setItem('hb.cash', '7500'); t.mock.timers.tick(5000); assert.match(at.words()[2], /\$7,500/);
  at.press(/^OK$/); assert.equal(at.box.kids[0].textContent, MARK); at.press(new RegExp(MARK)); assert.equal(at.words()[0], NOTICES.elsewhere.text); at.press(/THIS TAB'S/); assert.equal(at.box, null); assert.equal(doc(d).data['hb.cash'], 7500);
  const full = disk({ ...RICH }), f = screen(), s = tab(full); saveNotice(s, f.page); full.room = 5; s.setItem('hb.cash', '1'); t.mock.timers.tick(120000); assert.equal(f.words()[0], NOTICES.full.text, 'two minutes later, still full'); full.room = Infinity; s.setItem('hb.cash', '2'); assert.equal(f.box, null);
  const no = screen(); saveNotice(new Saves({ storage: blocked, log: () => {} }), no.page); assert.equal(no.words()[0], NOTICES.blocked.text); t.mock.timers.tick(1000); t.mock.timers.tick(15000); assert.equal(no.words()[0], MARK, 'blocked: small after a while, never gone');
});
test('the choice between two releases stays until it is made', () => {
  const d = disk({ ...RICH }); tab(d).setItem('hb.cash', '6000'); d.m['hb.cash'] = '1700'; const at = screen(); let loads = 0; saveNotice(tab(d), at.page, () => loads++); assert.equal(at.words()[0], NOTICES.older.text); assert.equal(at.words().length, 3, 'no OK'); at.press(/OLDER VERSION'S: \$1,700/); assert.equal(loads, 1); assert.equal(doc(d).data['hb.cash'], 1700);
});

/* ---- after the second check: each of these fails on 27c6bd8 ---- */
const GUNS = '{"kind":"pistol","ammo":12,"mags":{"pistol":12,"rifle":0},"reserve":{"pistol":60},"grenades":0,"armour":0}', RIFLE = '{"kind":"rifle","ammo":30,"mags":{"pistol":12,"rifle":30},"reserve":{"pistol":60},"grenades":4,"armour":1}';
/** a and b open the same game; both do something; b is closed and a hears of it. */
const pair = (inB, inA = {}, more = {}) => {
  const d = disk({ ...RICH, 'hb.arsenal': GUNS, 'hb.settings': '{"sens":1,"invert":false}', ...more }), a = tab(d, { id: 'a' }), told = []; a.getItem('hb.cash'); a.takes((k) => told.push(...k)); const b = tab(d, { id: 'b' }); b.getItem('hb.cash');
  a.heard(SAVE_KEY); for (const [k, v] of Object.entries(inB)) b.setItem(k, v); for (const [k, v] of Object.entries(inA)) a.setItem(k, v); b.leave(); a.heard(SAVE_KEY); return { d, a, b, told };
};
test('small things done in a second tab: the first takes them over, tells its game, and the other game is put aside', () => {
  for (const [k, v] of Object.entries({ 'hb.arsenal': RIFLE, 'hb.settings': '{"sens":2,"invert":true}', 'hb.street.v1': '{"body":3}', 'hb.look': '{"file":"riva-6","paint":255}', 'hb.quality': 'low', 'hb.difficulty': 'hard', 'hb.first': '{"step":"till"}', 'hb.muted': '1' })) {
    const { d, a, told } = pair({ [k]: v }, { 'hb.cash': '6500', 'hb.clock': '3' }); assert.equal(a.state, 'ok', k); assert.equal(doc(d).data['hb.cash'], 6500, k); assert.equal(a.getItem(k), v, k); assert.deepEqual(told, [k]); assert.equal(KEYS[k].text(kept(d)[0][k]), v, `${k} aside`);
    a.setItem('hb.clock', '4'); assert.equal(tab(d).getItem(k), v, `${k} at the next start`);
  }
  const { d } = pair({ 'hb.clock': '9' }, { 'hb.cash': '6500' }); assert.equal(d.m[KEPT_KEY], undefined, 'only the clock: nothing to keep');
});
test('the pause menu writes all its choices at once: each tab keeps the one it changed', () => {
  const { a, told } = pair({ 'hb.settings': '{"sens":1,"invert":true}' }, { 'hb.settings': '{"sens":2,"invert":false}' }); assert.equal(a.state, 'ok'); assert.deepEqual(JSON.parse(a.getItem('hb.settings')), { sens: 2, invert: true }); assert.deepEqual(told, ['hb.settings']);
});
test('both changed the same thing, or the other one changed money, cars or story: the player is asked, and sees what is new', () => {
  let { d, a } = pair({ 'hb.arsenal': RIFLE }, { 'hb.arsenal': GUNS.replace('12', '3') }); assert.equal(a.state, 'elsewhere'); const { here, there } = a.sides(); assert.match(here, /NEW: WEAPONS$/); assert.equal(there, here);
  assert.equal(a.takeHere(), true); assert.equal(JSON.parse(a.getItem('hb.arsenal')).ammo, 3); assert.equal(kept(d)[0]['hb.arsenal'].kind, 'rifle');
  ({ d, a } = pair({ 'hb.arsenal': RIFLE }, { 'hb.arsenal': GUNS.replace('12', '3') })); assert.equal(a.dropHere(), true); assert.equal(doc(d).data['hb.arsenal'].kind, 'rifle'); assert.equal(kept(d)[0]['hb.arsenal'].ammo, 3);
  for (const x of [{ 'hb.cash': '1001' }, { 'hb.body': 'bracken' }, { 'hb.story': '[]' }]) assert.equal(pair(x).a.state, 'elsewhere', JSON.stringify(x));
  ({ a } = pair({ 'hb.body': 'bracken' }, { 'hb.clock': '1' })); assert.match(a.sides().there, /NEW: CAR$/); assert.match(a.sides().here, /NOTHING NEW$/);
  ({ a } = pair({ 'hb.coach': '{"used":{"run":1}}', 'hb.px.low': '{"t":2}' }, { 'hb.coach': '{"used":{"run":2}}', 'hb.px.low': '{"t":3}' })); assert.equal(a.state, 'ok', 'what the game writes by itself is no reason to ask');
});
test('small games put aside never push out one with money in it', () => {
  const d = disk({ ...RICH }); let a = tab(d, { id: 'a0' }); a.getItem('hb.cash'); const b = tab(d, { id: 'b' }); b.setItem('hb.cash', '9000'); a.setItem('hb.cash', '7000'); a.takeHere();
  for (let i = 0; i < 9; i++) { const c = tab(d, { id: 'c' + i }); c.setItem('hb.settings', `{"sens":${1 + i / 10}}`); c.leave(); a.heard(SAVE_KEY); } assert.equal(a.state, 'ok'); assert.ok(kept(d).some((x) => x['hb.cash'] === 9000)); assert.ok(kept(d).length <= 8);
});
test('what was taken over reaches the game that is running, so its next autosave does not undo it', () => {
  const d = disk({ ...RICH, 'hb.arsenal': GUNS }); during(() => d, () => {
    const weapon = new Weapon({ add() {} }), settings = new Settings(), coach = new Coach(), improv = new Improv(), did = []; weapon.restore(JSON.parse(saves.getItem('hb.arsenal')));
    const g = { settings, settled: () => did.push('settled'), coach, story: { improv, place: {} }, garage: { redress: () => did.push('redress') }, arsenal: (x) => weapon.restore(x), mute: (on) => did.push(['mute', on]), buzz: { on: true }, quality: (q) => did.push(q) }; saves.takes((k) => takenOver(k, g));
    const b = tab(d, { id: 'zz' }), was = { 'hb.arsenal': RIFLE, 'hb.settings': '{"sens":2,"invert":true}', 'hb.muted': '1', 'hb.buzz': '0', 'hb.coach': '{"used":{"run":3},"seen":{}}', 'hb.memo': '{"id":"crew_1"}', 'hb.first': '{"step":"till"}', 'hb.look': '{"file":"riva-6","paint":255}', 'hb.quality': 'low' };
    for (const [k, v] of Object.entries(was)) b.setItem(k, v); b.leave(); saves.setItem('hb.clock', '5'); assert.equal(saves.state, 'ok');
    assert.equal(weapon.kind, 'rifle'); assert.equal(weapon.mags.rifle, 30); assert.equal(settings.invert, true); assert.equal(settings.sens, 2); settings.set('volume', 0.5); assert.equal(doc(d).data['hb.settings'].invert, true);
    assert.equal(coach.used.run, 3); assert.equal(improv.memo.id, 'crew_1'); assert.equal(g.story.place.step, 'till'); assert.equal(g.buzz.on, false); assert.deepEqual(did.map(String).sort(), ['low', 'mute,true', 'redress', 'settled']);
    saves.takes(null);
  });
});
test('what the running game has not written yet counts as well', () => {
  const d = disk({ ...RICH, 'hb.arsenal': GUNS }), a = tab(d, { id: 'a' }); a.getItem('hb.cash'); let mine = GUNS; const told = []; a.takes((k) => told.push(...k), () => a.setItem('hb.arsenal', mine));
  let b = tab(d, { id: 'b' }); b.setItem('hb.arsenal', RIFLE); a.setItem('hb.clock', '1'); mine = GUNS.replace('12', '3'); b.leave(); a.heard(SAVE_KEY);
  assert.equal(a.state, 'elsewhere', 'both fired: asked'); assert.deepEqual(told, []); assert.equal(JSON.parse(a.getItem('hb.arsenal')).ammo, 3); mine = GUNS.replace('12', '2'); assert.equal(a.dropHere(), true); assert.equal(kept(d).at(-1)['hb.arsenal'].ammo, 2);
});
test('no room for both games: every button says so and nothing is thrown away; the pointer is free while there is something to choose', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const room = (d) => { d.room = Object.entries(d.m).reduce((n, [k, v]) => n + k.length + v.length, 0) + 60; };
  let d = disk({ ...RICH }), at = screen(), loads = 0, mouse = []; const a = tab(d, { id: 'a' }); saveNotice(a, at.page, () => loads++, (on) => mouse.push(on)); const b = tab(d, { id: 'b' }); b.setItem('hb.cash', '8000'); a.setItem('hb.cash', '9000'); assert.deepEqual(mouse, [true]); room(d);
  for (const which of [/OTHER TAB'S/, /THIS TAB'S/]) { const was = JSON.stringify(d.m); at.press(which); assert.equal(at.words()[0], NO_ROOM); assert.equal(loads, 0); assert.equal(JSON.stringify(d.m), was); assert.equal(a.state, 'elsewhere'); at.press(/^OK$/); at.press(new RegExp(MARK)); assert.equal(at.words()[0], NOTICES.elsewhere.text); }
  assert.deepEqual(mouse, [true, false, true, false, true]); d.room = Infinity; at.press(/THIS TAB'S/); assert.equal(a.state, 'ok'); assert.equal(at.box, null); assert.equal(mouse.at(-1), false);
  d = disk({ ...RICH }); let s = tab(d); s.setItem('hb.cash', '6000'); d.m['hb.cash'] = '5700'; s = tab(d, { id: 'n' }); at = screen(); saveNotice(s, at.page, () => loads++); room(d);
  for (const which of [/^THIS ONE/, /OLDER VERSION'S/]) { at.press(which); assert.equal(at.words()[0], NO_ROOM); assert.ok(s.older); assert.equal(doc(d).data['hb.cash'], 6000); } assert.equal(loads, 0);
});
