import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Saves, saves, KEYS, SAVE_KEY, PREV_KEY, BAD_KEY, VERSION } from '../src/core/saves.js';
import { saveNotice, NOTICES } from '../src/ui/saveNotice.js';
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

const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/save-a23e3a4.json', import.meta.url), 'utf8')).keys;
const disk = (m = {}, room = Infinity) => ({ m, room, writes: 0, getItem: (k) => m[k] ?? null, removeItem: (k) => { delete m[k]; },
  setItem(k, v) { if (Object.entries({ ...m, [k]: v }).reduce((n, [a, b]) => n + a.length + b.length, 0) > this.room) throw new Error('QuotaExceededError'); this.writes++; m[k] = String(v); } });
const tab = (d, o = {}) => new Saves({ storage: () => d, log: () => {}, ...o });
const doc = (d) => JSON.parse(d.m[SAVE_KEY]);
const blocked = () => { throw new Error('SecurityError'); };
/** The page's own storage is `get()` while `fn` runs. */
const during = (get, fn) => { const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get }); try { return fn(); } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; } };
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

test('the line on the screen: there while it is true, with a way out', () => {
  const at = {}, make = (tag) => ({ tag, style: {}, kids: [], setAttribute() {}, append(...k) { this.kids.push(...k); }, addEventListener(e, f) { this.on = f; }, remove() { at.box = null; } });
  const page = { createElement: make, querySelector: () => null, body: { append: (b) => { at.box = b; } } };
  const d = disk(), a = tab(d, { id: 'a' }); saveNotice(a, page); assert.equal(at.box, undefined); tab(d, { id: 'b' }).getItem('hb.cash'); a.setItem('hb.cash', '1');
  assert.equal(at.box.kids[0].textContent, NOTICES.elsewhere.text); assert.equal(at.box.kids[1].textContent, 'PLAY HERE INSTEAD'); at.box.kids[2].on({ stopPropagation() {} }); assert.equal(at.box, null);
});
