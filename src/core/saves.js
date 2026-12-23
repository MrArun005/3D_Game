/**
 * The save (audit 1-P02): everything the game remembers, in ONE document under
 * `hb.save`, with a version. Nothing else in src/ may touch localStorage.
 *
 * It answers like localStorage (getItem / setItem / removeItem, the same key
 * names, the same strings) and it never throws: with storage blocked or full it
 * remembers for as long as the page is open, and `state` says so.
 *
 *   ok         what you do is kept
 *   blocked    the browser has no storage for us
 *   full       the last write was refused; every later one tries again
 *   elsewhere  a tab opened later has the save; this one no longer writes
 *   newer      the save is from a later version of the game: read, never written
 *
 * - Before 2026-12-24 every value had a key of its own (`hb.cash`, ...). They are
 *   read once, when there is no document yet, and stay where they are as a backup.
 * - A damaged value is left out, so its reader takes its default; the others stay.
 * - `hb.save.prev` is the document as this session found it. A document that
 *   cannot be read goes to `hb.save.bad`, and `prev` takes its place.
 * - Two tabs: each takes a `claim` one higher than the last. The highest owns the
 *   save, and every write looks first.
 *
 * A NEW KEY needs a line in KEYS (test/saves.test.js reads the source for it). A
 * new SHAPE of an old one: VERSION + 1 and a function in UPGRADES.
 */
export const SAVE_KEY = 'hb.save', PREV_KEY = 'hb.save.prev', BAD_KEY = 'hb.save.bad', VERSION = 1;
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
  'hb.best': number(0), 'hb.best.range': number(0), 'hb.best.holdout': number(0), 'hb.track_best_lap': number(0),
  'hb.clock': number(), 'hb.muted': word(/^[01]$/), 'hb.settings': record(), 'hb.coach': record(), 'hb.buzz': word(/^[01]$/), 'hb.street.v1': record(),
  'hb.quality': NAME, 'hb.difficulty': NAME, 'hb.handling': NAME, 'hb.map': NAME,
  'hb.px': pixels, ...Object.fromEntries(['auto', 'low', 'balanced', 'medium', 'high', 'ultra', 'mobile'].map((k) => ['hb.px.' + k, pixels])),
};
const has = Object.prototype.hasOwnProperty;
const valueOf = (key, string) => { try { return KEYS[key].clean(KEYS[key].read(string)); } catch { return undefined; } };

export class Saves {
  #data = null; #store = null; #raw = null; #claim = 0; #hears = new Set();

  /** `storage`: a function that hands out the browser's storage. It is asked every time, and may throw. */
  constructor({ storage = () => globalThis.localStorage, version = VERSION, upgrades = UPGRADES, id = Math.random().toString(36).slice(2, 10), log = (...a) => console.warn('save:', ...a) } = {}) {
    Object.assign(this, { storage, version, upgrades, id, log, state: 'ok', restored: false, lost: [] });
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

  /** Another tab wrote (main.js hangs this on the window's 'storage' event): is the save still ours? */
  heard(key) { if (this.#data && (key === SAVE_KEY || key === null) && this.#ours()) { const raw = this.#get(SAVE_KEY); if (raw !== null && raw !== this.#raw) this.#write(); } }

  #to(state) { if (state === this.state) return; this.state = state; if (state !== 'ok') this.log(state); for (const fn of this.#hears) fn(state); }
  #storage() { try { return this.storage() ?? null; } catch { return null; } }
  #get(key) { try { return this.#storage()?.getItem(key) ?? null; } catch { return null; } }
  #put(key, string) { try { const s = this.#storage(); if (!s) return false; s.setItem(key, string); return true; } catch { return false; } }

  /** Open it at the first question, and again if the player has since cleared this site's data (what was kept is meant to be gone). */
  #ready() {
    if (this.#data) {
      const s = this.#storage();
      if (this.state === 'elsewhere' || this.state === 'newer' || (s === this.#store && !(this.#raw !== null && this.#get(SAVE_KEY) === null))) return;
    }
    this.#open();
  }

  /** -> { doc } | { later: true } | null when it is no document of ours */
  #parse(raw) {
    let doc; try { doc = JSON.parse(raw); } catch { return null; }
    if (!isObject(doc) || !Number.isInteger(doc.v) || doc.v < 1) return null;
    if (doc.v > this.version) return { doc, later: true };
    return isObject(doc.data) ? { doc } : null;
  }

  #open() {
    this.#store = this.#storage(); this.#raw = null; this.#claim = 1; this.#data = {}; this.restored = false; this.lost = [];
    const raw = this.#get(SAVE_KEY); let found = raw === null ? null : this.#parse(raw), from = raw;
    if (raw !== null && !found) {
      this.log('the save cannot be read; kept as', BAD_KEY); this.#put(BAD_KEY, raw);
      from = this.#get(PREV_KEY); found = from === null ? null : this.#parse(from); this.restored = true;
    }
    if (found && !found.later && found.doc.v < this.version) found = this.#upgrade(found.doc, from);
    if (found) {
      const data = isObject(found.doc.data) ? found.doc.data : {};
      for (const key of Object.keys(KEYS)) if (has.call(data, key)) this.#take(key, KEYS[key].clean(data[key]));
      if (found.later) { this.#raw = raw; return this.#to('newer'); }
      if (Number.isSafeInteger(found.doc.claim)) this.#claim = found.doc.claim + 1;
      if (this.lost.length) this.#put(BAD_KEY, from);
    } else for (const key of Object.keys(KEYS)) { const old = this.#get(key); if (old !== null) this.#take(key, valueOf(key, old)); }      // once: from the next line on there is a document
    if (this.lost.length) this.log('damaged and left out:', this.lost.join(', '));
    this.#raw = raw; this.#save();
    if (found && !this.restored && !this.lost.length) this.#put(PREV_KEY, from);
  }
  #take(key, value) { if (value === undefined) this.lost.push(key); else this.#data[key] = value; }

  #upgrade(doc, raw) {
    const was = doc.v;
    try { let d = structuredClone(doc); while (d.v < this.version) { const v = d.v; d = this.upgrades[v](d); d.v = v + 1; } if (!isObject(d.data)) throw new Error('no data'); this.#put(`${SAVE_KEY}.v${was}`, raw); return { doc: d }; }
    catch (e) { this.log(`version ${was} could not be brought up to ${this.version}: ${e.message}`); return { doc, later: true }; }      // not ours to overwrite then
  }

  /** Has nobody with a better claim written since? Says so if somebody has. */
  #ours() {
    if (this.state === 'elsewhere' || this.state === 'newer') return false;
    const raw = this.#get(SAVE_KEY); if (raw === null || raw === this.#raw) return true;
    const found = this.#parse(raw); if (!found) return true;
    if (found.later) { this.#to('newer'); return false; }
    const { claim, by } = found.doc;
    if (by !== this.id && (claim > this.#claim || (claim === this.#claim && by > this.id))) { this.#to('elsewhere'); return false; }
    return true;
  }
  #write() { if (this.#ours()) this.#save(); }
  #save() {
    const raw = JSON.stringify({ v: this.version, claim: this.#claim, by: this.id, data: this.#data });
    if (this.#put(SAVE_KEY, raw)) { this.#raw = raw; return this.#to('ok'); }
    this.#to(this.#readable() ? 'full' : 'blocked');
  }
  #readable() { try { const s = this.#storage(); if (!s) return false; s.getItem(SAVE_KEY); return true; } catch { return false; } }
}

export const saves = new Saves();
