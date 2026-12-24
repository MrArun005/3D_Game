/**
 * The save (audit 1-P02): everything the game remembers, in ONE document under
 * `hb.save`, with a version. Nothing else in src/ may touch localStorage.
 *
 * It answers like localStorage (getItem / setItem / removeItem, the same key
 * names, the same strings) and it never throws: with storage blocked or full it
 * remembers for as long as the page is open, and `state` says so.
 *
 *   ok         what you do is kept
 *   blocked    the browser does not let us read or write; every later write tries again
 *   full       the last write was refused; every later one tries again
 *   elsewhere  another tab has the save; this one does not write
 *   newer      the save is from a later version of the game: read, never written
 *   unread     there is a save, but it could not be read when the game started: never written
 *
 * WHAT MUST NOT BE LOST
 * - A read that fails is not an empty save. What is in memory stays, nothing is
 *   written over the save, and `hb.save.wait` holds what you do until it can be
 *   read again. Only when the browser lists no key of ours is it "cleared".
 * - A document that was not written by this page and says anything new, the clock apart, is put in
 *   `hb.save.kept` (the last five, and three with only small things) before anything is written over it. If that cannot be done, nothing is written.
 * - `hb.save.prev` is the document as this session found it. A damaged document goes
 *   to `hb.save.bad`; `prev` stands in for it, or for the one value in it that is wrong.
 * - A key this build does not know is carried along: a later release may know it.
 * - Before 2026-12-24 every value had a key of its own (`hb.cash`, ...). They are read
 *   once and stay. `old` in the document is their print; when it no longer fits,
 *   somebody played an older release since: `older` holds that game, and the player chooses.
 *
 * TWO TABS: each takes a `claim` one higher than the last. The highest owns the
 * save, and every write looks first. When that tab has gone (it says so on
 * leaving, or its Web Lock falls free, or without locks it is silent for GONE_MS)
 * the other compares three games: what both began with, its own, and the save (`#join`).
 * What only the other tab changed it takes over, and tells the running game (`takes`,
 * game/takenOver.js); then it has the save again. Money, cars, story and records never change
 * under your hands, and where both tabs changed the same thing nobody can know: the player is asked.
 * Whatever the other tab did is put aside in any case.
 *
 * A NEW KEY needs a line in KEYS (test/saves.test.js reads the source for it). A
 * new SHAPE of an old one: VERSION + 1 and a function in UPGRADES.
 */
export const SAVE_KEY = 'hb.save', PREV_KEY = 'hb.save.prev', BAD_KEY = 'hb.save.bad', KEPT_KEY = 'hb.save.kept', WAIT_KEY = 'hb.save.wait', VERSION = 1, GONE_MS = 180000;
/** v -> the function that makes a document of version v one of version v + 1. */
export const UPGRADES = {};

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const json = { read: (s) => JSON.parse(s), text: (v) => JSON.stringify(v) };
const number = (lo = -Infinity, hi = Infinity, whole = false) => ({
  read: (s) => (s.trim() ? Number(s) : undefined), text: String,
  clean: (v) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi && (!whole || Number.isInteger(v)) ? v : undefined),
});
const word = (test) => ({ read: (s) => s, text: String, clean: (v) => (typeof v === 'string' && test.test(v) ? v : undefined) });
/** A list of names: whatever is not one is left out, the rest stays. */
const names = { ...json, clean: (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length < 80) : undefined) };
/** An object: a field named here that fails its test is left out, the rest stays. */
const record = (fields = {}) => ({ ...json, clean: (v) => {
  if (!isObject(v)) return undefined;
  const out = { ...v };
  for (const [k, clean] of Object.entries(fields)) if (k in out) { const c = clean(out[k]); if (c === undefined) delete out[k]; else out[k] = c; }
  return out;
} });
const count = number(0).clean, text = (v) => (typeof v === 'string' ? v : undefined), flag = (v) => (typeof v === 'boolean' ? v : undefined);
const counts = (v) => (isObject(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => count(n) !== undefined)) : undefined);
const NAME = word(/^[\w.-]{1,60}$/), pixels = record({ at: count, t: count });

/** Every value there is, by the name it has always had. */
export const KEYS = {
  'hb.cash': number(), 'hb.jobs': number(0), 'hb.grant_50k': word(/^1$/),
  'hb.body': NAME, 'hb.garage': names, 'hb.look': record({ file: text, paint: number(0, 0xffffff, true).clean, plate: text }), 'hb.tune_stage': number(1, 3, true), 'hb.has_nos': word(/^(true|false)$/),
  'hb.story': names, 'hb.first': record({ step: text, off: flag }), 'hb.memo': record({ id: text }),
  'hb.arsenal': record({ kind: text, ammo: count, mags: counts, reserve: counts, grenades: count, armour: number(0, 1).clean }),
  halstead_reputation: number(), halstead_safehouses: names,
  'hb.best': number(0), 'hb.best.range': number(0), 'hb.best.holdout': number(0), 'hb.rush': number(0), 'hb.track_best_lap': number(0),
  'hb.clock': number(), 'hb.muted': word(/^[01]$/), 'hb.settings': record(), 'hb.coach': record(), 'hb.buzz': word(/^[01]$/), 'hb.street.v1': record(),
  'hb.quality': NAME, 'hb.difficulty': NAME, 'hb.handling': NAME, 'hb.map': NAME,
  'hb.px': pixels, ...Object.fromEntries(['auto', 'low', 'balanced', 'medium', 'high', 'ultra', 'mobile'].map((k) => ['hb.px.' + k, pixels])),
};
const has = Object.prototype.hasOwnProperty;
const valueOf = (key, string) => { try { return KEYS[key].clean(KEYS[key].read(string)); } catch { return undefined; } };

/** What it hurts to lose. Two saves that agree on these are the same game to a player. */
const WORTH = ['hb.cash', 'hb.jobs', 'hb.garage', 'hb.tune_stage', 'hb.has_nos', 'hb.story', 'halstead_reputation', 'halstead_safehouses', 'hb.best', 'hb.best.range', 'hb.best.holdout', 'hb.track_best_lap'];
const worth = (data) => JSON.stringify(WORTH.map((k) => (has.call(data, k) ? KEYS[k].clean(data[k]) ?? null : null)));
const poorer = (now, was) => WORTH.some((k) => has.call(was, k) && (!has.call(now, k) || (Array.isArray(was[k]) && !(now[k]?.length >= was[k].length))));
/** Never taken over in the middle of play: the player is asked. */
const ASK = new Set([...WORTH, 'hb.body']);
/** The game writes these by itself, or they hardly matter: this tab's stay when both changed them. */
const SMALL = new Set(['hb.clock', 'hb.coach', 'hb.memo', 'hb.grant_50k', ...Object.keys(KEYS).filter((k) => k.startsWith('hb.px'))]);
const alike = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const every = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])];
/** What is different in b, the clock apart. */
const news = (a, b) => every(a, b).filter((k) => k !== 'hb.clock' && !alike(a[k], b[k]));
const CALLED = { 'hb.arsenal': 'WEAPONS', 'hb.street.v1': 'CLOTHES', 'hb.look': 'CAR PAINT', 'hb.body': 'CAR', 'hb.garage': 'CAR', 'hb.first': 'FIRST JOB', 'hb.tune_stage': 'TUNING', 'hb.has_nos': 'TUNING', 'hb.jobs': 'JOBS', 'hb.story': 'STORY', halstead_reputation: 'REPUTATION', halstead_safehouses: 'SAFEHOUSES', 'hb.best': 'RECORDS', 'hb.best.range': 'RECORDS', 'hb.best.holdout': 'RECORDS', 'hb.track_best_lap': 'RECORDS' };
/** One game in a few words, to choose by. */
export const inWords = (data) => { const n = (k, one, many, none = 0) => { const c = data[k]?.length ?? none; return `${c} ${c === 1 ? one : many}`; }; return `$${Math.round(data['hb.cash'] ?? 0).toLocaleString('en-US')} · ${n('hb.garage', 'CAR', 'CARS', 1)} · ${n('hb.story', 'STORY JOB', 'STORY JOBS')}`; };

export class Saves {
  #data = null; #store = null; #extra = {}; #more = {}; #raw = null; #claim = 1; #old = ''; #blind = false; #left = false; #closed = false; #held = false; #wait = false; #gone = new Set(); #asked = new Set(); #hears = new Set(); #taker = null; #giver = null; #giving = false; #took = [];

  /** `storage`: a function that hands out the browser's storage. It is asked every time, and may throw. */
  constructor({ storage = () => globalThis.localStorage, version = VERSION, upgrades = UPGRADES, id = Math.random().toString(36).slice(2, 10), log = (...a) => console.warn('save:', ...a), now = Date.now, locks = globalThis.navigator?.locks } = {}) {
    Object.assign(this, { storage, version, upgrades, id, log, now, locks, state: 'ok', restored: false, lost: [], older: null });
  }

  /** What you do now will still be there next time. */
  get keeps() { this.#ready(); return this.state === 'ok'; }

  getItem(key) { this.#ready(); return has.call(this.#data, key) ? KEYS[key].text(this.#data[key]) : null; }

  setItem(key, string) {
    this.#ready();
    if (!has.call(KEYS, key)) { this.log(`${key} is not in KEYS and is not kept`); return; }
    const value = valueOf(key, String(string));
    if (value === undefined) { this.log(`${key} = ${string} is no value for it; the old one stays`); return; }
    if (this.state === 'ok' && has.call(this.#data, key) && KEYS[key].text(this.#data[key]) === KEYS[key].text(value)) return;
    this.#data[key] = value; this.#write();
  }

  removeItem(key) { this.#ready(); if (!has.call(this.#data, key)) return; delete this.#data[key]; this.#write(); }

  /** `fn(state)` now and whenever it changes. */
  watch(fn) { this.#ready(); this.#hears.add(fn); fn(this.state); return () => this.#hears.delete(fn); }

  /**
   * `fn(keys)` when values another tab changed have been taken over: whoever holds them reads them again (game/takenOver.js).
   * `first()` just before the games are compared: the running game hands in what it has not written yet, or that would be lost.
   */
  takes(fn, first = null) { this.#taker = fn; this.#giver = first; this.#tell(); }
  #give() { if (!this.#giver || this.#giving) return; this.#giving = true; try { this.#giver(); } catch (e) { this.log(e.message); } this.#giving = false; }
  #tell() { if (!this.#taker || !this.#took.length) return; const keys = this.#took; this.#took = []; try { this.#taker(keys); } catch (e) { this.log('taken over, but the game did not follow:', e.message); } }

  /** Another tab wrote (main.js hangs this on the window's 'storage' event): is the save still ours, or ours again? */
  heard(key) { if (this.#data && (key === SAVE_KEY || key === null) && this.#ours()) { const raw = this.#read(SAVE_KEY); if (raw && raw !== this.#raw) this.#save(); } }

  /** The page is going (main.js, 'pagehide', after the last write): another open tab may have the save. If it comes back, its next write says so. */
  leave() {
    if (!this.#data || this.#closed) return;
    if (this.state === 'ok') { if (this.#ours()) { this.#left = true; this.#save(); this.#left = false; } }
    else if (this.state === 'elsewhere') this.#keepMine();
  }
  /** What was done here since it lost the save goes aside. false: no room. */
  #keepMine() { const was = this.#began(); return !news(was, this.#data).length || this.#aside(this.#text(), 'a tab without the save was closed', !news(was, this.#data).some((k) => ASK.has(k))); }
  /** The game as this tab last had it in the save: what both tabs began with. */
  #began() { return this.#parse(this.#raw)?.doc.data ?? {}; }

  /** Both sides of a choice in words: this tab and the save, or this save and the older release's. */
  sides() {
    const mine = this.#data ?? {}, theirs = this.older?.data ?? this.#parse(this.#read(SAVE_KEY) ?? '')?.doc.data ?? {}, here = inWords(mine), there = inWords(theirs);
    if (this.older || here !== there) return { here, there };
    const was = this.#began(), say = (d) => { const list = [...new Set(news(was, d).filter((k) => !SMALL.has(k)).map((k) => CALLED[k] ?? 'SETTINGS'))]; return ' · ' + (list.length ? 'NEW: ' + list.join(', ') : 'NOTHING NEW'); };      // the same sums: then what makes the difference
    return { here: here + say(mine), there: there + say(theirs) };
  }

  /** This tab goes on with what it holds, and the other tab's save is put aside. */
  takeHere() {
    if (this.state !== 'elsewhere') return false;
    const raw = this.#read(SAVE_KEY), found = raw ? this.#parse(raw) : null;
    if (raw === undefined || found?.later) return false;
    return this.#retake(found);
  }
  /** This tab gives up what it did since, and the page loads again next. false: that could not be put aside, and nothing has changed. */
  dropHere() { if (this.state === 'elsewhere') { this.#give(); if (!this.#keepMine()) return false; } this.leave(); this.#closed = true; return true; }

  /** The answer to `older`. true: that game becomes the save, and the page has to load again. The one not chosen is put aside. */
  chooseOlder(use) {
    const o = this.older; if (!o || !this.#ours()) return false;
    if (!this.#aside(use ? this.#text() : JSON.stringify({ v: this.version, data: o.data }), use ? 'the older release was chosen' : 'played in an older release')) return false;
    if (use) this.#data = { ...this.#data, ...Object.fromEntries(WORTH.concat('hb.body', 'hb.look', 'hb.arsenal').map((k) => [k, undefined])), ...o.data };
    for (const k in this.#data) if (this.#data[k] === undefined) delete this.#data[k];
    this.#old = o.print; this.older = null; this.#save(); this.#closed = !!use;
    return this.state === 'ok';
  }

  #to(state) { if (state === this.state) return; this.state = state; if (state !== 'ok') this.log(state); for (const fn of this.#hears) fn(state); }
  #storage() { try { return this.storage() ?? null; } catch { return null; } }
  /** Every key there is, or null when this storage cannot say. */
  #listed() { try { const s = this.#storage(); return Number.isInteger(s?.length) && typeof s.key === 'function' ? Array.from({ length: s.length }, (_, i) => s.key(i)) : null; } catch { return null; } }
  /** A string, null when it is not there, undefined when nobody can tell: the read failed, or gives nothing for a key that is listed. */
  #read(key) {
    try { const s = this.#storage(); if (!s) return undefined; const v = s.getItem(key) ?? null; return v === null && this.#listed()?.includes(key) ? undefined : v; } catch { return undefined; }
  }
  #put(key, string) { try { const s = this.#storage(); if (!s) return false; s.setItem(key, string); return true; } catch { return false; } }
  #remove(key) { try { this.#storage()?.removeItem(key); } catch { /* stays */ } }

  /** Put a whole document where nothing writes over it. `small`: nothing in it that hurts, so it never pushes out one that does. false: it could not be done. */
  #aside(raw, why, small = false) {
    const had = this.#read(KEPT_KEY); if (had === undefined) return false;
    let list = []; try { list = JSON.parse(had ?? '[]'); } catch { /* unreadable */ } if (!Array.isArray(list)) list = [];
    const bare = (r) => String(r).replace(/"at":\d+,/, ''); if (list.some((e) => bare(e?.raw) === bare(raw))) return true;      // the same game a moment later is the same game
    list.push({ at: this.now(), why, ...(small && { small }), raw });
    const last = [...list.filter((e) => !e?.small).slice(-5), ...list.filter((e) => e?.small).slice(-3)];
    return this.#put(KEPT_KEY, JSON.stringify(list.filter((e) => last.includes(e))));
  }

  /** Open it at the first question. Afterwards what is in memory stays, unless the player has cleared this site's data: that is meant to be gone. */
  #ready() {
    const s = this.#storage();
    if (!this.#data || (s && this.#store !== undefined && s !== this.#store)) return this.startOver();      // another storage altogether, or the first: only tests do that. (undefined: it threw; what the game holds since then is not what was saved)
    if (this.#raw === null || this.state !== 'ok' || this.#read(SAVE_KEY) !== null) return;
    const keys = this.#listed(); if (!keys || keys.some((k) => k in KEYS || k.startsWith(SAVE_KEY))) return;
    Object.assign(this, { older: null, lost: [], restored: false }); this.#data = {}; this.#extra = {}; this.#more = {}; this.#raw = null; this.#claim = 1; this.#old = ''; this.#save();
  }

  /** As a page that has just been loaded (and for tests). */
  startOver() {
    Object.assign(this, { state: 'ok', restored: false, lost: [], older: null }); try { this.#store = this.storage() ?? null; } catch { this.#store = undefined; } this.#extra = {}; this.#more = {}; this.#raw = null; this.#claim = 1; this.#old = '';
    this.#blind = this.#left = this.#closed = this.#wait = false; this.#took = []; this.#open();
  }

  /** -> { doc } | { later: true } | null when it is no document of ours */
  #parse(raw) {
    let doc; try { doc = JSON.parse(raw); } catch { return null; }
    if (!isObject(doc) || !Number.isInteger(doc.v) || doc.v < 1) return null;
    if (doc.v > this.version) return { doc, later: true };
    return isObject(doc.data) ? { doc } : null;
  }

  #open() {
    this.#data = {};
    const raw = this.#read(SAVE_KEY), prev = this.#read(PREV_KEY), loose = Object.keys(KEYS).map((k) => [k, this.#read(k)]);
    if ([raw, prev, ...loose.map((e) => e[1])].includes(undefined)) { this.#blind = true; return this.#to('blocked'); }      // defaults for now; #write looks again
    const old = Object.fromEntries(loose.filter((e) => e[1] !== null)), print = this.#print(old);
    let found = raw === null ? null : this.#parse(raw), from = raw;
    if (!found && (raw !== null || prev !== null)) {
      if (raw !== null) { this.log('the save cannot be read; kept as', BAD_KEY); this.#put(BAD_KEY, raw); }
      from = prev; found = prev === null ? null : this.#parse(prev); this.restored = raw !== null || !!found;
    }
    const late = this.#read(WAIT_KEY), wait = this.#parse(late ?? '')?.doc;      // written while the save could not be read, by a page that closed before it could be again
    if (wait && found && !found.later) {
      this.#wait = true;      // gone with the next write
      if (wait.v === found.doc.v && wait.by === found.doc.by && wait.at >= (found.doc.at ?? 0)) found = { doc: wait };
      else if (worth(wait.data) !== worth(found.doc.data)) this.#wait = this.#aside(late, 'could not be put in the save');
    }
    if (found && !found.later && found.doc.v < this.version) found = this.#upgrade(found.doc, from);
    if (found) {
      const { v, claim, by, at, held, left, old: was, data: inside, ...more } = found.doc, data = isObject(inside) ? inside : {}, copy = this.#parse(prev ?? '')?.doc;
      for (const key of Object.keys(KEYS)) if (has.call(data, key)) this.#take(key, KEYS[key].clean(data[key]), copy?.v === this.version && has.call(copy.data, key) ? KEYS[key].clean(copy.data[key]) : undefined);
      if (found.later) { this.#raw = raw; return this.#to('newer'); }
      this.#extra = Object.fromEntries(Object.entries(data).filter(([k]) => !has.call(KEYS, k))); this.#more = more;
      if (Number.isSafeInteger(claim)) this.#claim = claim + 1;
      if (this.lost.length) this.#put(BAD_KEY, from);
      this.#old = typeof was === 'string' ? was : print;
      if (this.#old !== print) { const o = {}; for (const k in old) { const c = valueOf(k, old[k]); if (c !== undefined) o[k] = c; } if (worth(o) === worth(this.#data)) this.#old = print; else this.older = { data: o, print }; }
    } else { for (const key in old) this.#take(key, valueOf(key, old[key])); this.#old = print; }      // once: from the next line on there is a document
    if (this.lost.length) this.log('damaged:', this.lost.join(', '));
    this.#raw = raw; this.#hold(); this.#save();
    if (found && !this.restored && !this.lost.length) { const was = this.#parse(prev ?? '')?.doc.data; if (!was || !poorer(found.doc.data, was) || this.#aside(prev, 'fuller than the save after it')) this.#put(PREV_KEY, from); }
  }
  #take(key, value, copy) { if (value === undefined) { this.lost.push(key); value = copy; } if (value !== undefined) this.#data[key] = value; }
  /** The older release's keys in one short word. */
  #print(old) { let h = 5381; for (const c of JSON.stringify(WORTH.map((k) => old[k] ?? null))) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); }

  #upgrade(doc, raw) {
    const was = doc.v;
    try { let d = structuredClone(doc); while (d.v < this.version) { const v = d.v; d = this.upgrades[v](d); d.v = v + 1; } if (!isObject(d.data)) throw new Error('no data'); this.#put(`${SAVE_KEY}.v${was}`, raw); return { doc: d }; }
    catch (e) { this.log(`version ${was} could not be brought up to ${this.version}: ${e.message}`); return { doc, later: true }; }      // not ours to overwrite then
  }

  /** May this page write now? Has nobody with a better claim written since? Says so if somebody has, and keeps what it would write over. */
  #ours() {
    if (this.#closed || this.state === 'newer' || this.state === 'unread') return false;
    const raw = this.#read(SAVE_KEY);
    if (raw === undefined) {      // nobody can tell what is there: nothing is written over it
      if (!this.#blind && this.state !== 'elsewhere') this.#wait = this.#put(WAIT_KEY, this.#text()) || this.#wait;
      if (this.state !== 'elsewhere') this.#to('blocked'); return false;
    }
    if (this.#blind) {
      const keys = raw === null ? [PREV_KEY, ...Object.keys(KEYS)].map((k) => this.#read(k)) : [];
      if (keys.includes(undefined)) return false;
      if (raw !== null || keys.some((v) => v !== null)) { this.#to('unread'); return false; }
      this.#blind = false; this.#old = this.#print({}); this.#hold(); return true;
    }
    if (raw === null || raw === this.#raw) return this.state !== 'elsewhere' || this.#retake(null);
    const found = this.#parse(raw); if (!found) return this.#aside(raw, 'could not be read') || (this.#to('full'), false);
    if (found.later) { this.#to('newer'); return false; }
    const { claim, by, data } = found.doc;
    if (by === this.id && this.state !== 'elsewhere') { for (const k of Object.keys(KEYS)) if (has.call(data, k) && !has.call(this.#data, k)) this.#take(k, KEYS[k].clean(data[k])); return true; }      // an earlier write of our own is back
    if (this.state === 'elsewhere' || claim > this.#claim || (claim === this.#claim && by > this.id)) {
      if (this.#away(found.doc)) { this.#give(); const both = this.#join(data); if (!both.ask && this.#retake(found, both)) return true; }
      this.#to('elsewhere'); this.#listen(found.doc); return false;
    }
    const fresh = news(this.#began(), data);
    return !fresh.length || !news(this.#data, data).length || this.#aside(raw, 'written by another tab', !fresh.some((k) => ASK.has(k))) || (this.#to('full'), false);
  }
  #away(doc) { return doc.left === true || this.#gone.has(doc.by) || (!doc.held && this.now() - (doc.at ?? 0) > GONE_MS); }
  /** This tab's game with what only the other one changed. `ask`: that is not for us to settle. */
  #join(theirs) {
    const was = this.#began(), data = { ...this.#data }, extra = { ...this.#extra }, took = []; let ask = false;
    for (const k of news(was, theirs)) {
      if (!has.call(KEYS, k)) { extra[k] = theirs[k]; continue; }      // a later release's: ours only carries it
      const now = has.call(theirs, k) ? KEYS[k].clean(theirs[k]) : undefined;
      if (alike(now, data[k]) || (now === undefined && has.call(theirs, k))) continue;
      if (ASK.has(k)) { ask = true; continue; }
      if (alike(was[k], data[k])) { if (now === undefined) delete data[k]; else data[k] = now; took.push(k); continue; }
      if (SMALL.has(k)) continue;
      if (k !== 'hb.settings' || !isObject(now) || !isObject(data[k])) { ask = true; continue; }
      const w = was[k] ?? {}, one = { ...data[k] };      // the pause menu writes all of its choices at once: one by one
      for (const f of every(w, now)) if (!alike(w[f], now[f]) && !alike(one[f], now[f])) { if (alike(w[f], one[f])) one[f] = now[f]; else ask = true; }
      if (!alike(one, data[k])) { data[k] = one; took.push(k); }
    }
    return { ask, data, extra, took };
  }
  #retake(found, both = null) {
    const fresh = found ? news(this.#began(), found.doc.data) : [];
    if (fresh.length && news(this.#data, found.doc.data).length && !this.#aside(JSON.stringify(found.doc), 'another tab had it', !fresh.some((k) => ASK.has(k)))) return false;
    if (Number.isSafeInteger(found?.doc.claim)) this.#claim = Math.max(this.#claim, found.doc.claim) + 1;
    if (both) { this.#data = both.data; this.#extra = both.extra; this.#took.push(...both.took); }
    this.#save(); this.#tell(); return this.state === 'ok';
  }
  /** A lock this page holds until it is gone, however it goes. `held` in the document says that it can be waited for. */
  #hold() { try { this.locks?.request(`${SAVE_KEY}.${this.id}`, () => { this.#held = true; if (this.state === 'ok' && this.#ours()) this.#save(); return new Promise(() => {}); })?.catch(() => {}); } catch { /* no locks: GONE_MS */ } }
  #listen({ by, held }) {
    if (!held || this.#asked.has(by) || by === this.id) return; this.#asked.add(by);
    try { this.locks?.request(`${SAVE_KEY}.${by}`, () => { this.#gone.add(by); this.#ours(); })?.catch(() => {}); } catch { /* no locks */ }
  }

  #write() { if (!this.#giving && this.#ours()) this.#save(); }
  #text() { return JSON.stringify({ ...this.#more, v: this.version, claim: this.#claim, by: this.id, at: this.now(), ...(this.#held && { held: true }), ...(this.#left && { left: true }), old: this.#old, data: { ...this.#extra, ...this.#data } }); }
  #save() {
    const raw = this.#text();
    if (this.#put(SAVE_KEY, raw)) { this.#raw = raw; if (this.#wait) { this.#remove(WAIT_KEY); this.#wait = false; } return this.#to('ok'); }
    this.#to(this.#read(SAVE_KEY) === undefined ? 'blocked' : 'full');
  }
}

export const saves = new Saves();
