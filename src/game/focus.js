/**
 * Focus (2026-12-12): the driver's special ability.
 *
 * GTA V gives its driver a slow-motion bar; this is that, tied to the street
 * skill loop (game/skill.js) so the two feed each other:
 *   - the bar FILLS from near misses and drifts (the points skill.js already
 *     scores) and, slowly, from simply driving fast;
 *   - Y (D-pad down) toggles it: the WORLD runs at 0.4x while your hands stay
 *     real-time, so a gap in traffic that was a gamble becomes a line;
 *   - it DRAINS in real seconds and switches itself off when empty.
 * Tricks pulled while it is on still pay cash, but do not refill the bar --
 * or one long drift would hold the world in slow motion for good.
 * On foot it is bullet time: hits on officers and range targets fill it
 * (main.js FOCUS_HIT), you slow with the world, your aim does not.
 *
 * Pure: no DOM, no three. main.js multiplies the frame's dt by `update()`'s
 * return value and reads `state` for the HUD and the grade. Everything here
 * runs on REAL time, so slow motion cannot stretch its own drain (the same
 * rule as main.js's hit-stop). Tested in test/focus.test.js.
 */

export const FOCUS = {
  scale: 0.4,          // world speed at full focus
  drain: 1 / 6,        // bar per real second while on: a full bar is 6 s
  minStart: 0.2,       // below this the bar cannot be switched on (no half-second flickers)
  ease: 7,             // 1/s: in and out over ~0.3 s -- a cut to 0.4x reads as a stutter
  perPoint: 1 / 2500,  // skill points -> bar: a near miss (120-300 pts) is 5-12%
  speedKmh: 110,       // above this, driving alone trickles the bar up
  speedRate: 0.012,    // bar per second at speed: a full bar from cruising takes ~80 s
  start: 0.5,          // a new session can try it once before earning it
};

export function createFocus(cfg = FOCUS) {
  const s = {
    meter: Math.max(0, Math.min(1, cfg.start)),   // 0..1
    on: false,
    k: 0,              // 0..1 eased strength: what the grade and the HUD glow follow
  };

  const add = (v) => { if (v > 0 && Number.isFinite(v)) s.meter = Math.min(1, s.meter + v); };

  /** Skill points earned (a near miss, a finished drift). Ignored while on. */
  function charge(pts) { if (!s.on) add(pts * cfg.perPoint); }

  /** Driving fast earns a little on its own. `dt` is the game's (scaled) dt. */
  function cruise(kmh, dt) { if (!s.on && kmh >= cfg.speedKmh) add(cfg.speedRate * dt); }

  /** @returns {'on'|'off'|'empty'} what the press did */
  function toggle() {
    if (s.on) { s.on = false; return 'off'; }
    if (s.meter < cfg.minStart) return 'empty';
    s.on = true;
    return 'on';
  }

  function stop() { s.on = false; }

  /**
   * @param {number}  realDt   unscaled seconds since the last frame
   * @param {boolean} allowed  false = not driving the car (on foot, menu, multiplayer): it switches off
   * @returns {number} the factor for this frame's dt, cfg.scale..1
   */
  function update(realDt, allowed = true) {
    const dt = realDt > 0 && Number.isFinite(realDt) ? realDt : 0;
    if (!allowed) s.on = false;
    if (s.on) {
      s.meter = Math.max(0, s.meter - cfg.drain * dt);
      if (s.meter <= 0) s.on = false;
    }
    const target = s.on ? 1 : 0;
    s.k += (target - s.k) * Math.min(1, dt * cfg.ease);
    if (Math.abs(target - s.k) < 0.002) s.k = target;   // land exactly: k === 0 is "no cost at all" for every consumer
    return 1 - (1 - cfg.scale) * s.k;
  }

  return { charge, cruise, toggle, stop, update, state: s };
}
