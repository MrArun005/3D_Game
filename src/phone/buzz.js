/**
 * Vibration, where the browser has it (Android; Safari on an iPhone has none,
 * and there this does nothing). One switch in the pause menu, kept in hb.buzz.
 */
import { saves } from '../core/saves.js';
const KEY = 'hb.buzz';
export const PULSE = { tick: 8, bump: 22, crash: 60, hurt: [30, 40, 30] };

export function createBuzz(nav = globalThis.navigator, store = saves) {
  let on = true, quiet = 0;
  try { on = store.getItem(KEY) !== '0'; } catch { /* private mode */ }
  const has = typeof nav?.vibrate === 'function';
  return {
    has,
    get on() { return on; },
    set on(v) { on = !!v; try { store.setItem(KEY, on ? '1' : '0'); } catch { /* this session only */ } if (!on && has) nav.vibrate(0); },
    /** A stronger one is not cut short by the tick of a button. */
    play(kind, now = performance.now()) {
      if (!has || !on || (kind === 'tick' && now < quiet)) return false;
      const p = PULSE[kind];
      if (kind !== 'tick') quiet = now + 140;
      return nav.vibrate(p);
    },
    /** A knock of `v` m/s. */
    impact(v, now) { return v > 9 ? this.play('crash', now) : v > 2.5 ? this.play('bump', now) : false; },
  };
}
