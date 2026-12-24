/**
 * How many pixels a computer draws (2026-12-23; Arun: "its even slow now").
 *
 * Every preset drew 3,840 px on the long edge, on every screen, and nothing ever
 * lowered it: 8.3 MP is 40.6 ms a frame on an M2 Air where 0.78 MP is 16.6. Now a
 * window starts at what its panel can show (3,840 px at most; an integrated GPU
 * starts at 2.6 MP) and walks down while frames are really late. ULTRA 4K does
 * not come here: that one is 3,840 because you asked for it.
 *
 * A step that does not make frames shorter was not the pixels' fault: back up,
 * and stay. Never up otherwise, for each step rebuilds the render targets. The
 * rung is remembered for three days. The phone has its own (phone/pixels.js).
 */
import { saves } from './saves.js';
export const RUNGS = [8.3e6, 4.6e6, 2.6e6, 1.5e6, 0.95e6];
export const LATE_MS = 20;
const LITE_START = 2, FRAMES = 90, MOST = 3000, FEWEST = 12, SETTLE = 1500, KEEP = 3 * 864e5;

/** Pixel ratio for `budget` pixels on a w x h window whose panel has `dpr` pixels per css pixel: never past the panel, nor 3,840 px. */
export const screenScale = (w, h, dpr, budget) => Math.min(dpr || 1, 3840 / Math.max(1, w, h), Math.sqrt(budget / Math.max(1, w * h)));

/* The mean without the slowest tenth. Not the median: the display hands frames out in
   16.7 ms steps, so 40 ms and 28 ms can both have a median of 33. */
const pace = (a) => { const s = a.slice().sort((x, y) => x - y), n = Math.max(1, Math.floor(s.length * 0.9)); let t = 0; for (let i = 0; i < n; i++) t += s[i]; return t / n; };

export class ScreenPixels {
  constructor({ lite = false, key = 'auto', store = saves, now = Date.now() } = {}) {
    this.key = `hb.px.${key}`; this.store = store; this.at = lite ? LITE_START : 0; this.done = false; this.before = 0;
    try { const s = JSON.parse(store.getItem(this.key)); if (RUNGS[s?.at] && now - s.t < KEEP) this.at = s.at; } catch { /* none yet, or private mode */ }
    this.reset();
  }
  scale(w, h, dpr = globalThis.devicePixelRatio) {
    const k = screenScale(w, h, dpr, RUNGS[this.at]);
    this.shown = k * k * w * h;                       // what really gets drawn: a small panel is under the first rungs already
    return k;
  }
  /** Frames from before a pause, a resize or a step say nothing about the next ones. */
  reset() { this.ms = []; this.sum = 0; this.wait = SETTLE; }
  #go(at, now) { this.at = at; this.reset(); try { this.store.setItem(this.key, JSON.stringify({ at, t: now })); } catch { /* private mode */ } return true; }
  /** One frame took `ms`. True when the budget changed: resize now. */
  frame(ms, now = Date.now()) {
    if (this.done || !(ms > 0) || ms > 1000) return false;     // over a second: a menu, a tab in the background
    if (this.wait > 0) { this.wait -= ms; return false; }
    this.ms.push(ms); this.sum += ms;
    if (this.ms.length < FRAMES && (this.sum < MOST || this.ms.length < FEWEST)) return false;
    const m = pace(this.ms), was = this.before;
    this.ms = []; this.sum = this.before = 0;
    if (was && m > was * 0.95) { this.done = true; return this.#go(this.from, now); }
    if (m <= LATE_MS) return false;
    let next = this.at + 1;
    while (next < RUNGS.length - 1 && RUNGS[next] > (this.shown ?? Infinity) * 0.8) next++;      // a rung the panel never reached changes nothing
    if (next >= RUNGS.length || RUNGS[next] > (this.shown ?? Infinity) * 0.95) { this.done = true; return false; }
    this.before = m; this.from = this.at;
    return this.#go(next, now);
  }
}
