import { into, out } from '../world/railPlan.js';
import { hold } from '../world/railPlaces.js';

/**
 * The police and the railway (2026-12-22). Pure: no three, no DOM.
 *
 * RailEntry is what traffic.js asks of a platform, as StoreEntry is what it
 * asks of a store: a way to you, and a floor to stand on. The elevated
 * platform lies over the street, so x and z do not say which of the two an
 * officer is on: `c.deck` (the platform's name, or null) does.
 *
 * RideTrail is what a ride does to a chase. Doors closing on you with an
 * officer looking means they know which train it is: the stars stay for
 * KNOWN_S, or all the way at three stars and more. Boarding unseen is as good
 * as a corner turned. Either way nobody can shoot or arrest you while it rolls.
 */
export const COME_UP = 3;                    // how many come up; the rest hold the way down
export const KNOWN_S = 20, SEEN_WITHIN = 2.5;
const WAYS = {
  el: { foot: [78.45, -7.1], up: [[64.35, -7.1], [64.35, -3]], wait: (i) => [80.6 + (i % 2) * 1.6, -8.6 + i * 1.5] },
  sands: { foot: [18.1, 3], up: [[12.4, 3.25], [1.6, 3.25]], wait: (i) => [21 + (i % 2) * 1.6, -2 + i * 2.2] },
};
const RUN = 3.6, there = (a, b, r) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;

export class RailEntry {
  constructor(rail, flash = () => {}) { this.rail = rail; this.flash = flash; this.told = -Infinity; this.time = 0; }
  /** The platform you are on, or whose open doors you are behind: 'el', 'sands' or null. */
  get yours() {
    const r = this.rail; if (r.at === 'el' || r.at === 'sands') return r.at;
    return r.at === 'car' && r.ride.now.at >= 0 ? (r.places.el.edges.some((e) => e.sv === r.ride.id && e.stop === r.ride.now.at) ? 'el' : r.places.sands.edges.some((e) => e.sv === r.ride.id && e.stop === r.ride.now.at) ? 'sands' : null) : null;
  }
  /** `n`: which of the officers on foot this is; `c`: him. */
  step(ox, oz, px, pz, n, c) {
    const k = this.yours, deck = c.deck ?? null; if (!k && !deck) return null;
    const pl = this.rail.places[deck ?? k], W = WAYS[deck ?? k], at = into(pl.frame, ox, oz), go = ([u, v], speed = RUN) => { const [x, z] = out(pl.frame, u, v); return { x, z, speed }; };
    if (deck && deck !== k) {                                               // you are gone: back down
      const way = [...W.up].reverse().concat([W.foot]); c.down_ ??= Math.max(0, way.findIndex((q) => there(at, q, 3)));
      while (c.down_ < way.length - 1 && there(at, way[c.down_], 0.4)) c.down_++;
      if (c.down_ === way.length - 1 && there(at, W.foot, 0.4)) { c.deck = null; c.down_ = undefined; return null; }
      return go(way[c.down_]);
    }
    c.down_ = undefined;
    if (!deck) {
      if (n >= COME_UP) return go(W.wait(n - COME_UP));
      if (!there(at, W.foot, 0.6)) {                                         // round the flight, not through it
        if (k === 'el' && at[0] < 77 && at[1] < -5.4) return go(at[1] < -7.1 ? [79.4, -9.4] : [79.4, -4.6]);
        if (k === 'sands' && at[0] < 18) return go([19.6, at[1]]);
        return go(W.foot);
      }
      c.deck = k; c.leg = 0;
      if (this.time - this.told > 25) { this.told = this.time; this.flash(k === 'el' ? 'POLICE ARE COMING UP THE STAIRS' : 'POLICE ARE COMING IN'); }
    }
    while (c.leg < W.up.length && there(at, W.up[c.leg], 0.4)) c.leg++;
    if (c.leg < W.up.length) return go(W.up[c.leg]);
    const [u, v] = into(pl.frame, px, pz), d = Math.hypot(u - at[0], v - at[1]);
    return d > 5 ? go([u, v]) : null;                                        // up here there is little to hide behind: he closes in, then policeAi has him
  }
  /** His spot after the step, on whatever platform he is on; null: the street. */
  floor(x, z, c) {
    if (!c?.deck) return null; const pl = this.rail.places[c.deck], [u, v] = hold(pl, ...into(pl.frame, x, z)), [wx, wz] = out(pl.frame, u, v);
    return { x: wx, z: wz, y: pl.floor(u, v) };
  }
  /** You are on a platform: only officers on it can arrest you. */
  get apart() { return this.yours !== null || this.rail.at === 'car'; }
  /** True with him and you on one platform: nothing of the street stands between. */
  together(c) { return !!c?.deck && c.deck === this.yours; }
  /** The platform's own floor, between somebody under it and somebody on it. */
  blocks(ox, oy, oz, px, py, pz) { return this.rail.at === 'el' && py > 5 ? oy < 5 && Math.hypot(px - ox, pz - oz) < 26 : false; }
}

/** The stores and the railway as one: whoever has an answer first; `rail` may be null. */
export class Entries {
  constructor(stores, rail) { this.stores = stores; this.rail = rail; }
  step(...a) { return this.rail?.step(...a) ?? this.stores?.step(...a) ?? null; }
  floor(x, z, c) { return this.rail?.floor(x, z, c) ?? this.stores?.floor(x, z) ?? null; }
  shop(...a) { return this.stores?.with(...a) ?? null; }
  get apart() { return !!this.rail?.apart; }
  together(c) { return !!this.rail?.together(c); }
  blocks(...a) { return !!this.rail?.blocks(...a); }
}

export class RideTrail {
  constructor() { this.t = 0; this.known = false; this.was = false; }
  /** @returns 'seen' or 'clear' as the train leaves with a wanted player in it. */
  update(dt, { rolling, wanted, cold }) {
    let say = null;
    if (rolling && !this.was) { this.t = 0; this.known = wanted > 0 && cold < SEEN_WITHIN; if (wanted > 0) say = this.known ? 'seen' : 'clear'; }
    this.was = rolling; this.t += dt; if (!rolling || wanted <= 0) this.known = false;
    this.hold = this.known && (wanted >= 3 || this.t < KNOWN_S); return say;
  }
}
