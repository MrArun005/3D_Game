/**
 * How many pixels a phone draws (2026-12-22).
 *
 * renderer.js renderScale() keeps the long edge at 3,840 px in every browser,
 * which is what Arun wants on a computer. On a phone that was 6.8 MP on a panel
 * of 3.0 MP: more than half of the work was thrown away before it was seen. A
 * handheld with the mobile preset asks here instead: it starts at the first rung
 * it has the panel for and walks down only while frames are really late.
 *
 * A rung down that does not make the frames shorter was not the pixels' fault
 * (a 30 fps cap in low power mode, a slow processor): it goes back up and stays.
 * Never up otherwise, because each step rebuilds the render targets. The rung is
 * remembered for three days, so a slow phone does not stutter through this at
 * every start, and one bad evening is not for ever. Pure but for the storage.
 */
import { saves } from '../core/saves.js';
export const RUNGS = [1.3e6, 0.95e6, 0.66e6];      // pixels (1.8 MP came first until an iPhone 15 grew hot and lost its graphics device, 2026-12-24); the last is the mobile preset's own budget
export const LATE_MS = 20, WINDOW = 90, SETTLE = 60;      // a median over this is late; frames per window; frames ignored after a change
const KEY = 'hb.px', KEEP = 3 * 864e5;

/** Pixel ratio for `budget` pixels on a w x h window whose panel has `dpr` pixels per css pixel. Never past the panel. */
export const phoneScale = (w, h, dpr, budget) => Math.min(dpr || 1, Math.sqrt(budget / Math.max(1, w * h)));

const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

export class PixelLadder {
  constructor(store = saves, now = Date.now()) {
    this.store = store; this.at = 0; this.done = false;
    try { const s = JSON.parse(store.getItem(KEY)); if (RUNGS[s?.at] && now - s.t < KEEP) this.at = s.at; } catch { /* none yet, or private mode */ }
    this.reset();
  }
  get budget() { return RUNGS[this.at]; }
  /** Frames from before a pause, a resize or a step say nothing about the next ones. */
  reset() { this.ms = []; this.skip = SETTLE; this.late = 0; }
  #keep(at, now) { try { this.store.setItem(KEY, JSON.stringify({ at, t: now })); } catch { /* private mode */ } }
  #go(at, now) { this.at = at; this.braced = false; this.reset(); this.#keep(at, now); return true; }
  /**
   * A phone that runs out of memory closes the page without a word and opens it
   * again. So a start is written down as one rung lower, and put right once the
   * game has run for half a minute or is left in the ordinary way. If neither
   * happens the page was taken away, and the next start is lighter by itself.
   */
  brace(now = Date.now()) { this.braced = this.at < RUNGS.length - 1; if (this.braced) this.#keep(this.at + 1, now); }
  survived(now = Date.now()) { if (this.braced) { this.braced = false; this.#keep(this.at, now); } }
  /** The graphics device was taken away: the lowest rung from now on. False when it was there already or nothing can be kept: then a new start would end the same. */
  lighten(now = Date.now()) {
    const last = RUNGS.length - 1; if (this.at === last || (this.store.state ?? 'ok') !== 'ok') return false;
    this.#go(last, now); return new PixelLadder(this.store, now).at === last;
  }
  /** One frame took `ms`. True when the budget changed: resize now. */
  frame(ms, now = Date.now()) {
    if (this.done || !(ms > 0) || ms > 250) return false;    // a chunk of city, a menu: not the pixels
    if (this.skip > 0) { this.skip--; return false; }
    if (this.ms.push(ms) < WINDOW) return false;
    const m = median(this.ms), was = this.before; this.ms = [];
    if (was) {
      this.before = 0;
      if (m > was * 0.93) { this.done = true; return this.#go(this.at - 1, now); }
    }
    this.late = m > LATE_MS ? this.late + 1 : 0;             // two windows in a row
    if (this.late < 2) return false;
    if (this.at === RUNGS.length - 1) { this.done = true; return false; }
    this.before = m;
    return this.#go(this.at + 1, now);
  }
}
