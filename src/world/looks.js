import { mulberry32 } from '../core/rng.js';

/**
 * Who somebody is, in a dozen words (docs/LOOKS.md). Plain data, no three.js.
 *
 *   { body: 'emma',                 one of BODIES: face, height and sex; `ages` says what it can pass for
 *     age: 30, build: 0,            years; -1 slim .. 1 heavy
 *     skin: '#d9a27c',              leave out for the body's own
 *     hair: ['bob', '#1a1311'],     HAIRS and a colour; thin 0..1 for hair that is going; stubble 0..1
 *     top: ['jacket', '#d2601a'],   TOPS (humanLook.js) and a colour
 *     bottom: ['plain', '#23262c'], BOTTOMS and a colour
 *     shoes: ['boots', '#1a1715'],  SHOES and a colour
 *     shirt: '#e8e4da',             what shows inside a jacket or a suit
 *     trim: '#8a3410',              the second colour: ribs, stripes, tie, hat, bag, apron
 *     long: true, trousers: true,   sleeves and legs on a body that ships with bare ones
 *     hat: 'fieldCap', gear: 'hood' HEADWEAR and gear of humanParts.js; one of each
 *     face: [0, 0, 0, 0],           jaw, nose, chin, cheeks, -1..1
 *     size: 1 }                     .94 .. 1.06
 *
 * `wear(look)` is that in the fleet's own words: `fleet.dress(id, variant, seed, wear(look))`.
 * People of the story are in CAST: `officer.dressAs('mika')`, or game/castPeople.js.
 */
export const BODIES = {
  marcus: { sex: 'm', ages: [24, 48] }, raj: { sex: 'm', ages: [22, 50] }, andre: { sex: 'm', ages: [20, 45] }, walter: { sex: 'm', ages: [55, 80] }, kenji: { sex: 'm', ages: [24, 55] }, omar: { sex: 'm', ages: [25, 50] },
  leo: { sex: 'm', ages: [17, 35] }, emma: { sex: 'f', ages: [18, 42] }, amara: { sex: 'f', ages: [18, 40] }, yuki: { sex: 'f', ages: [18, 40] }, priya: { sex: 'f', ages: [22, 48] }, ruth: { sex: 'f', ages: [52, 82] },
};
export const HAIRS = ['none', 'painted', 'crew', 'short', 'parted', 'slick', 'spiky', 'afro', 'ponytail', 'bob', 'bob2', 'long', 'bun'];
/** What each body came with. */
const OWN = { marcus: 'short', raj: 'slick', andre: 'painted', walter: 'slick', kenji: 'spiky', omar: 'short', leo: 'parted', emma: 'ponytail', amara: 'afro', yuki: 'bob', priya: 'long', ruth: 'bob2' };
/** Three heads have no scalp at the back (their hair hid it), so only hair that covers it fits. */
const COVERS = ['bob', 'bob2', 'long', 'bun'];
export const fits = (body, hair) => !['yuki', 'priya', 'ruth'].includes(body) || COVERS.includes(hair);
/** Three came in clothes with their own openings (an open jacket, a suit, dungarees): a garment drawn across those is cut up by them, so it stays plain. */
const ONLY = { walter: ['plain', 'suit', 'check', 'combat'], kenji: ['plain', 'suit', 'check'], omar: ['plain', 'stripes'] };
export const suits = (body, top) => !ONLY[body] || ONLY[body].includes(top);

export const CAST = {
  mika: { body: 'emma', age: 30, build: -0.1, skin: '#d8a680', hair: ['bob', '#17110f'], top: ['jacket', '#c94f0e'], trim: '#7d3410', shirt: '#24262b', bottom: ['plain', '#23272f'], shoes: ['boots', '#1b1816'], long: true, face: [-0.5, -0.4, -0.2, 0.5] },
  teddy: { body: 'marcus', age: 52, build: 0.75, skin: '#d99a7c', hair: ['slick', '#8d6c40'], thin: 0.48, stubble: 0.15, top: ['suit', '#1d3260'], trim: '#8c2f2a', shirt: '#e6e4de', bottom: ['tailored', '#1d3260'], shoes: ['leather', '#4a2c1a'], face: [0.7, 0.5, -0.4, 0.7] },
  oda: { body: 'ruth', age: 71, build: 0.25, skin: '#cf9d78', hair: ['bun', '#a3a09b'], top: ['plain', '#5b6d86'], trim: '#e9e4d8', bottom: ['plain', '#33383f'], shoes: ['leather', '#1f1c1a'], gear: 'apron', face: [0.2, -0.6, -0.3, 0.4], size: 0.96 },
  pip: { body: 'leo', age: 19, build: -0.6, skin: '#dba383', hair: ['spiky', '#3b2415'], top: ['hoodie', '#2f6a38'], trim: '#e6e2d6', shirt: '#dcd8cc', bottom: ['cargo', '#4a4a44'], shoes: ['trainers', '#d9d6cf'], gear: 'hood', face: [-0.6, 0.2, -0.3, -0.5], size: 0.97 },
  vale: { body: 'emma', age: 41, build: 0.2, skin: '#a87350', hair: ['bun', '#2b1c14'], top: ['combat', '#77754f'], trim: '#6a5a3a', shirt: '#4b4632', bottom: ['camo', '#77754f'], shoes: ['boots', '#6b5236'], long: true, hat: 'fieldCap', face: [0.5, 0.1, 0.2, 0.3], size: 1.02 },
  strake: { body: 'marcus', age: 56, build: 0.15, skin: '#c98d6d', hair: ['crew', '#8d8f92'], top: ['dress', '#26332a'], trim: '#b98f3a', shirt: '#cfc9b2', bottom: ['stripe', '#202b24'], shoes: ['boots', '#121110'], face: [0.9, 0.3, 0.7, -0.4], size: 1.03 },
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** A look in the words of HumanFleet.dress. Keys a look does not name are left out, so they stay the body's own. */
export function wear(look) {
  const L = typeof look === 'string' ? CAST[look] : look, o = {};
  if (!L) throw new Error(`no such look: ${look}`);
  const pair = (k, kind, colour) => { if (!L[k]) return; const [a, b] = Array.isArray(L[k]) ? L[k] : [undefined, L[k]]; if (a) o[kind] = a; if (b) o[colour] = b; };
  pair('hair', 'hairStyle', 'hair'); pair('top', 'topKind', 'top'); pair('bottom', 'bottomKind', 'bottom'); pair('shoes', 'shoeKind', 'shoe');
  if (L.shirt) o.accent = L.shirt;
  for (const k of ['skin', 'trim', 'hat', 'gear', 'build', 'thin', 'stubble', 'face', 'size', 'long', 'trousers', 'bareArms']) if (L[k] !== undefined) o[k] = L[k];
  if (L.age !== undefined) o.wrinkles = clamp((L.age - 34) / 36, 0, 1);
  o.fixed = true;                                              // nothing left to chance: no bag, hat or shade out of the seed
  return o;
}

/* ------------------------------------------------------------------ the crowd */
const M = { ink: '#23262c', navy: '#26344f', denim: '#3f5f86', wash: '#7d97b3', stone: '#b9ae99', olive: '#5a6045', brown: '#5f4a38', cream: '#e6e0d2', white: '#e9e8e4', grey: '#8d9196', rust: '#a9502f', wine: '#6f2a38', teal: '#2f6f73', mustard: '#c8973a', sky: '#8fb0cc', rose: '#c98a8c', forest: '#33513f', plum: '#574063', red: '#b03a30', coral: '#d9745a', black: '#17181b' };
const TOPS_ = [M.ink, M.navy, M.cream, M.white, M.grey, M.rust, M.wine, M.teal, M.mustard, M.sky, M.rose, M.forest, M.plum, M.red, M.coral, M.olive, M.stone, M.black], LEGS = [M.ink, M.navy, M.denim, M.denim, M.wash, M.stone, M.olive, M.brown, M.grey, M.black];
const HAIR_YOUNG = ['#17110f', '#17110f', '#2a1c14', '#3b271a', '#5a3b22', '#7a5431', '#a57c46', '#c8a467', '#7d3b20', '#6a2f3a'], HAIR_DARK = ['#0f0c0b', '#17120f', '#241812'], HAIR_OLD = ['#b9b6b0', '#8f8a84', '#d6d3cc', '#6b6560'];
/** Shades each body can have without its face falling apart: multiples of its own skin. */
const TOPS_OF = {
  marcus: ['plain', 'plain', 'shirt', 'check', 'suit'], raj: ['plain', 'plain', 'suit', 'cardigan'], andre: ['plain', 'print', 'print', 'stripes', 'hoodie', 'jacket', 'raglan', 'check'], walter: ['plain'], kenji: ['plain'], omar: ['plain', 'stripes'],
  leo: ['plain', 'stripes', 'print', 'hoodie', 'jacket', 'raglan', 'cardigan', 'check'], emma: ['plain', 'print', 'stripes', 'jacket', 'hoodie', 'cardigan', 'raglan'], amara: ['plain', 'print', 'jacket', 'hoodie', 'stripes'], yuki: ['plain', 'print', 'stripes', 'cardigan', 'hoodie', 'jacket'], priya: ['plain', 'plain', 'cardigan', 'suit'], ruth: ['plain', 'cardigan', 'cardigan', 'stripes'],
};
const LONG = new Set(['jacket', 'hoodie', 'cardigan', 'suit', 'raglan', 'check']);
const SHORT_SLEEVED = new Set(['andre', 'emma', 'amara', 'yuki', 'omar']);
/** Bare legs below the garment: shorts and a skirt. */
const BARE_LEGS = new Set(['yuki']);

/** Somebody at the seaside: the face, hair and height of the seed, holiday shirts, shorts, bright colours, a hat or shades. */
const SEA = { ground: ['#f7f2e6', '#1f8f9a', '#e8637a', '#f4a63a', '#2b4a80', '#f7c6cf', '#8fd6c8', '#f3e08a', '#1f2a36'], bloom: ['#ff6f86', '#ffd45a', '#ffffff', '#ff9a4d', '#58d0c4', '#f7b3d2'], shorts: ['#f3ead6', '#e9d3a7', '#1f8f9a', '#ef7a6a', '#2c3f63', '#f6c945', '#ffffff', '#86c9e6', '#f2a7bd'] };
export function beachLook(name, seed) {
  const c = crowdLook(name, seed), r = mulberry32((seed * 5381 + name.length * 77) | 0), pick = (l) => l[Math.floor(r() * l.length)], o = { ...c, fixed: true }, man = BODIES[name]?.sex === 'm', plain = ONLY[name];
  const top = plain ? 'plain' : r() < (man ? 0.62 : 0.4) ? 'aloha' : r() < 0.5 ? 'plain' : 'stripes'; o.topKind = top; o.top = pick(SEA.ground); do o.trim = pick(SEA.bloom); while (o.trim === o.top); o.accent = '#f7f2e6';
  o.bottomKind = 'shorts'; o.bottom = pick(SEA.shorts); if (o.bottom === o.top) o.bottom = SEA.shorts[0]; o.long = false; o.bareArms = !SHORT_SLEEVED.has(name) && name !== 'kenji'; o.trousers = false; o.tights = false;
  o.shoeKind = 'trainers'; o.shoe = pick(['#f4efe4', '#f4efe4', '#e7b089', '#2f8f98', '#ef7a6a']); delete o.gear; delete o.hat; const h = r(); if (r() < 0.08 && !man) o.gear = 'shoulderBag';
  if (o.hairStyle === 'afro' ? h < 0.4 : h < 0.32) o.hat = 'shades'; else if (o.hairStyle !== 'afro' && h < 0.55) { o.hat = 'sunHat'; o.trim = '#e6cf9b'; if (top !== 'plain' && o.top === '#f3e08a') o.top = '#1f8f9a'; } else if (o.hairStyle !== 'afro' && h < 0.65) o.hat = 'baseballCap';
  o.shade = Math.min(1.02, (c.shade ?? 1) * 0.96); return o;
}

/** Somebody at work: a face, hair and height out of the seed, and only the clothes `over` names. */
export function uniform(name, seed, over = {}) {
  const c = crowdLook(name, seed), o = { fixed: true };
  for (const k of ['hairStyle', 'hair', 'thin', 'stubble', 'face', 'size', 'shade', 'wrinkles']) if (c[k] !== undefined) o[k] = c[k];
  o.build = Math.min(0.5, Math.max(-0.4, c.build ?? 0));
  return { ...o, ...over };
}

/** Somebody in the street, out of a seed: the same seed is the same person. Seed 0 is the body as it came. */
export function crowdLook(name, seed) {
  const b = BODIES[name];
  if (!seed || !b) return { hairStyle: OWN[name] ?? 'short' };
  const r = mulberry32((seed * 7919 + name.length * 131 + name.charCodeAt(1) * 977) | 0), pick = (l) => l[Math.floor(r() * l.length)], chance = (p) => r() < p, spread = () => r() + r() - 1;
  const man = b.sex === 'm', old = name === 'walter' || name === 'ruth', age = b.ages[0] + r() * (b.ages[1] - b.ages[0]), dark = ['raj', 'andre', 'omar', 'amara', 'priya'].includes(name), asian = name === 'kenji' || name === 'yuki';
  const o = { wrinkles: clamp((age - 34) / 36, 0, 1), build: clamp(spread() * 0.8 + (age - 30) * 0.008, -0.8, 1.1), size: 0.95 + r() * 0.1, face: [spread(), spread(), spread(), spread()] };
  // hair: their own, or any other that suits
  const styles = (man ? (dark ? ['short', 'slick', 'crew', 'crew', name === 'raj' ? 'afro' : 'crew', 'none'] : ['short', 'parted', 'slick', 'spiky', 'crew', 'short']) : name === 'amara' ? ['afro', 'bun', 'ponytail', 'crew', 'long'] : ['ponytail', 'bob', 'bob2', 'long', 'long', 'bun']).filter((h) => fits(name, h));
  o.hairStyle = chance(0.35) ? OWN[name] : old && man ? pick(['slick', 'crew', 'none', 'short']) : pick(styles);
  o.hair = old || age > 46 && chance(0.6) ? pick(HAIR_OLD) : dark || asian ? pick(HAIR_DARK) : pick(HAIR_YOUNG);
  if (man && age > 34 && !['crew', 'none', 'painted'].includes(o.hairStyle)) o.thin = Math.max(0, r() * 1.3 - 0.75) * Math.min(1, (age - 30) / 25);
  if (man) o.stubble = chance(0.45) ? 0.25 + r() * 0.75 : 0;
  // clothes
  o.topKind = pick(TOPS_OF[name]);
  if (o.topKind !== 'plain' || chance(0.6)) o.top = pick(TOPS_);
  if (o.topKind === 'suit') { o.top = pick([M.ink, M.navy, M.grey, '#3b3f47', '#4a3f37']); o.bottom = o.top; o.bottomKind = 'tailored'; o.accent = pick([M.white, M.sky, M.cream]); }
  else if (name !== 'kenji' && chance(0.7)) o.bottom = pick(LEGS);
  else if (name === 'kenji') { const c = pick(['#2b2e35', '#3d4654', '#5a5148', '#1f2b3f', '#6a6d72', '#3f3a35']); o.top = c; o.bottom = chance(0.7) ? c : pick(LEGS); }
  o.trim = pick(TOPS_); if (o.trim === o.top) o.trim = M.cream;
  if (o.topKind !== 'plain' && o.topKind !== 'suit') o.accent = pick([M.white, M.cream, M.ink, M.grey, M.sky]);
  if (SHORT_SLEEVED.has(name) && name !== 'omar') o.long = LONG.has(o.topKind) || chance(name === 'amara' ? 0.7 : 0.3);
  if (BARE_LEGS.has(name)) o.trousers = chance(0.6);
  if (name === 'priya') o.tights = chance(0.35);
  if (man && o.topKind !== 'suit' && name !== 'omar' && name !== 'kenji' && chance(0.15)) o.bottomKind = 'cargo';
  o.shoeKind = pick(o.topKind === 'suit' || name === 'kenji' ? ['leather'] : ['trainers', 'trainers', 'leather', 'boots']);
  o.shoe = o.shoeKind === 'trainers' ? pick(['#dcd9d2', '#dcd9d2', '#2a2d33', '#8a8f94', '#a63c33', '#2f5a86']) : pick(['#1b1816', '#3a261a', '#5d3d26', '#1b1816']);
  // things
  const formal = o.topKind === 'suit' || name === 'kenji', x = r(), y = r();
  if (o.topKind === 'hoodie') o.gear = 'hood'; else if (x < (formal ? 0.05 : 0.14)) o.gear = 'backpack'; else if (x < (man ? 0.24 : 0.42)) o.gear = 'shoulderBag';
  if (y < 0.13) o.hat = 'glasses'; else if (y < 0.2) o.hat = 'shades'; else if (!formal && y < 0.29) o.hat = 'baseballCap'; else if (!formal && y < 0.34) o.hat = 'beanie'; else if (!man && y < 0.38) o.hat = 'sunHat';
  if (o.hairStyle === 'afro' && ['baseballCap', 'beanie', 'sunHat'].includes(o.hat)) delete o.hat;
  o.shade = 0.88 + r() * 0.24;
  return o;
}
