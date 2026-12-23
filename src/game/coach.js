/**
 * The line of keys at the bottom of the screen (2026-12-22; Arun: "i cant do
 * anything but walking, i am not even running"). What F does right now, and
 * six things worth knowing until you have used each of them, four at a time:
 * run, the two views, the menu's things to try, the guns, the map, the phone. Pure: main.js says what is going on, hud.js draws it.
 * Keyboard only: a thumb has buttons with words on them.
 */
const KEY = 'hb.coach';
/** How often you do a thing before it is no longer mentioned, and how long it is mentioned to somebody who never does. */
export const ENOUGH = { ride: 4, run: 3, guns: 3, map: 2, phone: 2, view: 2, menu: 2 };
export const PATIENCE_S = 150, MOST = 4, RUN_S = 1.2;
const RIDES = new Set(['RIDE', 'GET OFF', 'GET IN', 'GET OUT', 'TAKE CAR', 'BREAK IN']);
const ACTIONS = { view: 'view', menu: 'menu', map: 'map', phone: 'phone', weapon0: 'guns', weapon1: 'guns' };

export class Coach {
  constructor(store = globalThis.localStorage) {
    this.store = store; this.used = {}; this.seen = {}; this.ran = this.walked = 0; this.verb = null; this.list = [];
    try { const o = JSON.parse(store.getItem(KEY) || 'null'); for (const k in ENOUGH) { this.used[k] = +o?.used?.[k] || 0; this.seen[k] = +o?.seen?.[k] || 0; } } catch { /* private mode: it teaches again */ }
  }
  #save() { try { this.store.setItem(KEY, JSON.stringify({ used: this.used, seen: this.seen })); } catch { /* private mode */ } }
  #did(k) { if ((this.used[k] ?? 0) < ENOUGH[k]) { this.used[k] = (this.used[k] ?? 0) + 1; this.#save(); } }
  wants(k) { return (this.used[k] ?? 0) < ENOUGH[k] && (this.seen[k] ?? 0) < PATIENCE_S; }
  /** Every key that does something passes here (main.js onInputAction). */
  action(a) { if (ACTIONS[a]) this.#did(ACTIONS[a]); else if (a === 'use' && RIDES.has(this.verb)) this.#did('ride'); }

  /**
   * `f`: { quiet (nothing at all), foot, verb (what F does, or null), speed,
   * moving (a walking key is down), run (Shift is down), armed, busy (police, sights, hands full) }.
   * Returns [[key, words], ...], the same array while nothing has changed.
   */
  update(dt, f) {
    this.verb = f.verb;
    const sprint = f.foot && f.run && f.speed > 4.5;
    if (sprint) { if (this.ran < RUN_S && this.ran + dt >= RUN_S) this.#did('run'); this.ran += dt; } else this.ran = 0;
    this.walked = f.foot && f.moving && !f.run ? this.walked + dt : 0;
    const out = [];
    const add = (id, key, words) => {
      if (out.length >= MOST || (id && !this.wants(id))) return;
      out.push([key, words]);
      if (id) { const was = this.seen[id] ?? 0; this.seen[id] = was + dt; if (Math.floor(was / 10) !== Math.floor(this.seen[id] / 10)) this.#save(); }
    };
    if (!f.quiet) {
      if (f.verb) add(RIDES.has(f.verb) ? 'ride' : null, 'F', f.verb);
      if (this.walked > 0.6) add('run', 'SHIFT', f.wet ? 'SWIM FASTER' : 'RUN');
      if (!f.busy) {
        add('view', 'V', 'FIRST / THIRD PERSON'); add('menu', 'ESC', 'THINGS TO TRY');
        if (f.foot && !f.wet) add('guns', ...(f.armed ? ['0', 'FISTS'] : ['1', 'PISTOL']));
        add('map', 'TAB', 'MAP'); add('phone', 'M', 'PHONE');
      }
    }
    const same = out.length === this.list.length && out.every((o, i) => o[0] === this.list[i][0] && o[1] === this.list[i][1]);
    return same ? this.list : (this.list = out);
  }
}

/** 'F · TAKE THE BAG · $1,200' -> 'TAKE THE BAG'; null when the line offers nothing to do. */
export function useVerb(line) {
  const m = /(?:^|\n|· |OR )F · ([^·\n]+)/.exec(line ?? '');
  if (!m) return null;
  const v = m[1].trim();
  return v.startsWith('BOARD FOR') ? 'BOARD' : v.startsWith('GET OFF') ? 'GET OFF' : v === 'STAIRS TO THE STREET' ? 'STAIRS' : v === 'OPEN THE TILL' ? 'OPEN TILL' : v.startsWith('START ') ? 'START' : v;
}
