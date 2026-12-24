import test from 'node:test';
import assert from 'node:assert/strict';
import { Improv, QUIPS, RECALL, HURT } from '../src/game/improv.js';
import { campaign, CAST, MAX_LINE, CREW_LINES } from '../src/game/campaign.js';
import { firstTrain } from '../src/game/firstTrain.js';
import { STORY_MISSIONS } from '../src/game/storyMissions.js';
import { readFileSync } from 'node:fs';
import { HEAD, MEET, LOOKS, addMeetings, giverOf, standAt } from '../src/game/storyCast.js';
import { Dialogue } from '../src/game/dialogue.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const def = { call: [['mika', 'a'], ['strake', 'b']], steps: [{ say: [['pip', 'c']] }] };
const calm = { damage: 0, speed: 15, onFoot: false, bike: false, wanted: 0, health: 1, hits: 0, rain: 0, street: 'Little Tokyo', dist: 500 };
const run = (q, w, secs, busy = false) => { const out = []; for (let t = 0; t < secs; t += 0.1) { const l = q.update(0.1, w, def, busy); if (l) out.push(l); } return out; };
const made = () => { const q = new Improv(() => 0.3, store()); q.start(); run(q, calm, 12); return q; };

test('every line has a voice, fits two subtitle lines when filled in, and is plain ASCII', () => {
  const lines = [...Object.values(QUIPS), ...RECALL.map((r) => r[2]), HURT].flatMap((o) => Object.entries(o)).flatMap(([who, l]) => { assert.ok(CAST[who]); return l; });
  assert.ok(lines.length > 110, `${lines.length}`); assert.equal(new Set(lines).size, lines.length, 'nobody repeats somebody else');
  for (const l of lines) { const f = l.replaceAll('{km}', '188 km/h').replaceAll('{street}', 'the Old Quarter').replaceAll('{n}', '12'); assert.ok(f.length <= MAX_LINE, `${f.length}: ${f}`); assert.match(f, /^[ -~]+$/); assert.doesNotMatch(f, /[{}]/); }
});
test('they remark on what you did, whoever is on the job, once, and never the colonel', () => {
  const q = made(), got = run(q, { ...calm, damage: 0.2 }, 5);
  assert.equal(got.length, 1); assert.ok(['mika', 'pip'].includes(got[0][0])); assert.ok(QUIPS.crash[got[0][0]].some((l) => l.replace('{n}', '1') === got[0][1]));
  for (const [k, w] of Object.entries({ star: { wanted: 2 }, hit: { hits: 1 }, fast: { speed: 50 }, bike: { bike: true, speed: 5 }, walk: { onFoot: true, speed: 3 }, rain: { rain: 1 }, shot: { health: 0.7 }, idle: { speed: 0 }, away: { dist: 800 } }))
    assert.equal(run(made(), { ...calm, ...w }, k === 'idle' ? 30 : 16).length, 1, k);
  assert.equal(run(made(), calm, 200).length, 0, 'nothing happened, nothing is said');
});
test('the plot is never talked over, and a late remark is not made', () => {
  const q = made(); assert.equal(run(q, { ...calm, damage: 0.2 }, 20, true).length, 0); assert.equal(run(q, { ...calm, damage: 0.2 }, 20).length, 0);
});
test('the next call opens with the last job, once, and after a reload too', () => {
  const s = store(), q = new Improv(() => 0, s); q.start(); run(q, calm, 10); for (let i = 1; i < 7; i++) run(q, { ...calm, damage: i / 10 }, 3); q.finish('camp_1');
  const r = new Improv(() => 0, s), l = r.recall('oda'); assert.equal(l[0], 'oda'); assert.match(l[1], /^6 times/); assert.equal(r.recall('oda'), null); assert.equal(new Improv(() => 0, s).recall('oda'), null);
});
test('a remark goes in front of the small talk, and a scene can be skipped without losing the drive', () => {
  const t = new Dialogue(); t.say([['mika', 'one'], ['mika', 'two']], { tag: 'call', first: 0 }); t.say([['pip', 'later']], { tag: 'drive', first: 5 }); t.update(0.1);
  assert.equal(t.line.text, 'one'); t.skip('call', 'step'); assert.equal(t.line, null); assert.equal(t.matters, false); t.aside(['pip', 'ow']); t.update(0.1); assert.equal(t.line.text, 'ow'); assert.equal(t.queue[0].text, 'later');
});
test('who you are sent to is there: every meeting names a real step and somebody with a face', () => {
  const rail = { stairs: { x: 0, z: 0 }, beach: { x: 1, z: 1 } }, all = addMeetings([firstTrain(rail), ...STORY_MISSIONS, ...campaign({ rail })]);
  for (const [id, m] of Object.entries(MEET)) { const d = all.find((q) => q.id === id); assert.ok(d, id); assert.equal(d.steps.filter((s) => s.meet).length, Object.keys(m).length, id); for (const w of Object.values(m)) assert.ok(LOOKS[w]?.like && CAST[w]); }
  for (const d of campaign()) assert.ok(giverOf(d), `${d.id} has nobody by its ring`);
  for (const id of Object.keys(CREW_LINES)) assert.equal(giverOf(all.find((d) => d.id === id)), 'mika', id);
});
test('they wait on the pavement, not on the road and not in a wall', () => {
  const d = { tarmacDepth: (x) => x - 4, inWater: () => false }, s = standAt(0, 0, d, (x, z) => z > -1);
  assert.ok(s.x >= 4.7 && s.x < 9 && s.z <= -1); assert.equal(standAt(0, 0, { tarmacDepth: () => -5 }, () => false), null);
});
test('the lens looks at their face, not their knee', () => {
  const sk = JSON.parse(readFileSync(new URL('../public/models/humans/skeleton.json', import.meta.url), 'utf8')); assert.equal(sk.joints[HEAD], 'Head');
  for (const l of Object.values(LOOKS)) assert.ok(sk.people.some((p) => p.name === l.like), l.like);
});
