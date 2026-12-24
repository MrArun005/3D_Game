/**
 * The few choices the pause menu keeps (ui/menu.js), remembered in this browser.
 * Every way of looking round -- mouse, thumb, right stick, photo mode -- goes
 * through turn(), so one setting means the same thing everywhere.
 */
import { saves } from '../core/saves.js';
const KEY = 'hb.settings';
export const LIMITS = { sens: [0.2, 3, 0.1], volume: [0, 1, 0.05] };   // min, max, one press of - or +
export const DEFAULTS = { invert: false, sens: 1, volume: 1, story: true, follow: false, first: false };    // follow: the camera comes round behind you by itself (off: 2026-12-23); story: the next one is marked in the street (game/nextStory.js)

const clamp = (name, v) => {
  const [lo, hi, step] = LIMITS[name], n = typeof v === 'number' && Number.isFinite(v) ? v : DEFAULTS[name];
  return Math.round(Math.max(lo, Math.min(hi, n)) / step) * step;
};
export function tidy(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  return { invert: o.invert === true, sens: +clamp('sens', o.sens).toFixed(2), volume: +clamp('volume', o.volume).toFixed(2), story: o.story !== false, follow: o.follow === true, first: o.first === true };
}

export class Settings {
  constructor(store = saves) {
    this.store = store;
    let raw = null;
    try { raw = JSON.parse(store.getItem(KEY) || 'null'); } catch { /* private mode, or not ours */ }
    Object.assign(this, tidy(raw));
  }
  set(name, value) {
    Object.assign(this, tidy({ invert: this.invert, sens: this.sens, volume: this.volume, story: this.story, follow: this.follow, first: this.first, [name]: value }));
    try { this.store.setItem(KEY, JSON.stringify({ invert: this.invert, sens: this.sens, volume: this.volume, story: this.story, follow: this.follow, first: this.first })); } catch { /* it still holds for this session */ }
    return this[name];
  }
  /** A look movement as the player wants it: [dx, dy], dy positive = look down. */
  turn(dx, dy) { return [dx * this.sens, dy * this.sens * (this.invert ? -1 : 1)]; }
}
