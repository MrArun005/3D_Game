import { mulberry32 } from '../core/rng.js';
import { Customers } from './customers.js';
import { TILL, CLERK, CASES, HW, HD, furniture, REG, BAG, TOP_Y, bagX, toWorld, toLocal } from '../world/stores.js';

/**
 * Robbing a store (2026-12-22). Walk in, put a gun on the clerk: hands up,
 * then the till goes into a bag for as long as you keep the gun on them. Look
 * away too long and they hit the alarm. The bag lands on the counter; take it
 * and get out. The money is only yours once the police have lost you.
 *
 *   calm -> handsup -> bagging -> ready -> done
 *             \___ gun off them 2.5 s ___/  -> alarm
 *
 * Clerks differ. A meek one does as told. A sly one presses the button under
 * the counter while they bag, unless you stand close enough to see their hands.
 * A brave one goes for a gun the moment yours is off them: put it back on them
 * while they draw and they give up; after that it is a gunfight.
 *
 * Holdup is the rules alone (tested in node). Robbery puts them in the world.
 */
export const HANDS_S = 1.1, BAG_S = 9, NERVE_S = 2.5, GRAB_S = 7, SMASH_S = 1.0, REOPEN_S = 300, ALARM_AFTER = 5;
/** How far from the till F still opens it: the whole length of the counter, from either side. A brave clerk lets hands into it for GRAB_DARE_S. */
export const TILL_R = 2.4, GRAB_DARE_S = 3;
export const WATCH_R = 3.2, DARE_S = 0.9, DRAW_S = 0.95, SHOT_S = 1.05;
/** Under the first: meek. Under the second: sly. The rest: brave. */
export const TEMPERS = { market: [0.55, 0.85], liquor: [0.35, 0.65], jewel: [0.35, 0.8] };
const TAKE = { market: [420, 940], liquor: [650, 1400], jewel: [900, 1800] };

const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const TRIPS = 5;
/**
 * Emptying a till, `u` 0..1: the drawer opens, five handfuls go across to the
 * bag, the drawer is pushed shut, the zip is run. Pure. `hand` 0 = in the
 * drawer, 1 = over the bag; `notes` = something in it; `fill` = share bagged.
 */
export function tillWork(u) {
  const w = { drawer: 1, hand: 0, dip: 0, notes: false, fill: 0, zip: 0, zipping: false };
  if (u < 0.09) { w.drawer = ease((u - 0.03) / 0.06); return w; }
  if (u < 0.77) {
    const k = ((u - 0.09) / 0.68) * TRIPS, n = Math.min(TRIPS - 1, Math.floor(k)), f = k - n;
    w.hand = f < 0.24 ? 0 : f < 0.52 ? ease((f - 0.24) / 0.28) : f < 0.68 ? 1 : 1 - ease((f - 0.68) / 0.32);
    w.dip = f < 0.24 ? Math.sin((f / 0.24) * Math.PI) : f > 0.52 && f < 0.68 ? Math.sin(((f - 0.52) / 0.16) * Math.PI) : 0;
    w.notes = f > 0.12 && f < 0.6; w.fill = (n + (f >= 0.6 ? 1 : 0)) / TRIPS;
    return w;
  }
  w.fill = 1;
  if (u < 0.83) { w.drawer = 1 - ease((u - 0.78) / 0.05); return w; }
  w.drawer = 0; w.zipping = true; w.hand = ease((u - 0.83) / 0.04); w.zip = ease((u - 0.87) / 0.1);
  return w;
}
/** The sound this moment makes, given the moment before it; null for none. */
export function tillCue(a, b) {
  if (!a) return null;
  if (a.drawer <= 0.05 && b.drawer > 0.05 && !b.fill) return 'open';
  if (!a.notes && b.notes) return 'notes';
  if (b.fill > a.fill) return 'drop';
  if (a.drawer > 0.05 && b.drawer <= 0.05 && b.fill === 1) return 'shut';
  return a.zip < 0.02 && b.zip >= 0.02 ? 'zip' : null;
}
/** Where the two hands are for it, in the store's frame. `side` -1: behind the counter, +1: in front of it. */
export function handsAt(w, side) {
  const d = [REG.x + side * (0.12 + 0.2 * w.drawer), TOP_Y + 0.13 - 0.06 * w.dip, REG.z];
  const b = w.zipping ? [bagX(side), TOP_Y + 0.23, BAG.z - BAG.half + 0.04 + (2 * BAG.half - 0.08) * w.zip] : [bagX(side), TOP_Y + 0.25 - 0.08 * w.dip, BAG.z + 0.04];
  const k = w.hand, cash = d.map((v, i) => v + (b[i] - v) * k); cash[1] += 0.12 * Math.sin(k * Math.PI);
  return { cash, hold: [bagX(side) + side * 0.03, TOP_Y + (w.zipping ? 0.2 : 0.16), BAG.z - BAG.half + (w.zipping ? 0.0 : 0.03)] };
}

export class Holdup {
  constructor(kind, seed = 1) {
    this.kind = kind; this.rand = mulberry32(seed * 7919 + 3);
    this.restock();
  }
  restock() {
    const [a, b] = TAKE[this.kind];
    this.till = Math.round((a + this.rand() * (b - a)) / 10) * 10;
    this.cases = this.kind === 'jewel' ? CASES.map(() => Math.round((450 + this.rand() * 700) / 10) * 10) : [];
    const [meek, sly] = TEMPERS[this.kind], r = this.rand(); this.temper = r < meek ? 'meek' : r < sly ? 'sly' : 'brave'; this.dare = 0;
    this.state = 'calm'; this.t = 0; this.bag = 0; this.nerve = 0; this.alarm = false; this.alarmIn = Infinity; this.dead = false; this.since = 0; this.grab = null;
  }
  get touched() { return this.state !== 'calm' || this.alarm || this.dead; }

  /** What F would do here: 'bag', 'till', a case's index, or null. `lx, lz` in the store's frame. */
  reach(lx, lz) {
    const near = (o, r) => Math.hypot(o.x - lx, o.z - lz) < r;
    if (near(TILL, TILL_R)) { if (this.state === 'ready' && this.bag > 0) return 'bag'; if (this.till > 0 && (this.state === 'calm' || this.state === 'fled')) return 'till'; }
    let best = null, bd = 1.55;
    CASES.forEach((c, i) => { if (!(this.cases[i] > 0)) return; const d = Math.hypot(Math.max(0, Math.abs(c.x - lx) - 0.9), c.z - lz); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  /** F pressed. Returns money in hand at once, or 0 (a grab that takes time has started). */
  use(lx, lz) {
    const what = this.reach(lx, lz);
    if (what === null || this.grab) return 0;
    if (what === 'bag') { const n = this.bag; this.bag = 0; this.state = 'done'; this.alarmIn = Math.min(this.alarmIn, ALARM_AFTER); return n; }
    this.grab = { what, t: 0, full: this.till, need: what === 'till' ? GRAB_S : SMASH_S, side: lx < TILL.x ? -1 : 1 };
    if (!this.dead) { this.#raise(); if (this.state === 'calm') this.state = 'fled'; }       // hands in the till, glass breaking: they saw that
    return 0;
  }
  /** Walk off half way: you keep the handfuls already in the bag. */
  stop() {
    const g = this.grab; this.grab = null;
    if (g?.what !== 'till') return 0;
    const n = Math.min(this.till, Math.round(g.full * tillWork(g.t / g.need).fill)); this.till -= n; return n;
  }
  #raise() { this.alarmIn = Math.min(this.alarmIn, 0.8); }

  /** The clerk is down: nobody bags it for you now. */
  kill() { this.dead = true; if (this.state !== 'done') { this.till += this.bag; this.bag = 0; this.state = 'fled'; } this.#raise(); }

  /** `threat`: a gun is on the clerk. `inside`: you are in the store. Returns events: { say, cash, alarm }. */
  tick(dt, { threat = false, inside = true, lx = 0, lz = 0 } = {}) {
    const out = {};
    if (this.touched) this.since += dt;
    // a brave clerk needs one moment without a gun in their face: yours lowered, or your hands in their till
    const chance = this.temper === 'brave' && !this.dead && inside && !threat && (['handsup', 'bagging', 'ready'].includes(this.state) || (this.state === 'fled' && this.grab?.what === 'till'));
    this.dare = chance ? this.dare + dt : 0;
    if (this.dare > (this.grab ? GRAB_DARE_S : DARE_S)) { const n = this.stop(); if (n) out.cash = n; this.state = 'armed'; this.t = 0; this.dare = 0; this.shots = 0; this.#raise(); out.say = 'draws'; }
    if (this.state === 'armed') {
      this.t += dt;
      if (!inside) { this.state = 'fled'; this.till += this.bag; this.bag = 0; }
      else if (this.t < DRAW_S) { if (threat) { this.state = 'handsup'; this.t = 0; this.nerve = 0; this.temper = 'meek'; this.till += this.bag; this.bag = 0; out.say = 'drops'; } }
      else if (this.t > DRAW_S + this.shots * SHOT_S) { this.shots++; out.shot = true; }
      if (!this.alarm && this.alarmIn < Infinity && (this.alarmIn -= dt) <= 0) { this.alarm = true; out.alarm = true; }
      return out;
    }
    if (this.state === 'calm' && threat) { this.state = 'handsup'; this.t = 0; this.nerve = 0; out.say = 'hands'; }
    else if (this.state === 'handsup' || this.state === 'bagging') {
      this.nerve = threat ? 0 : this.nerve + dt;
      if (this.nerve > NERVE_S || !inside) { this.state = 'fled'; this.till += this.bag; this.bag = 0; this.#raise(); out.say = 'nerve'; }
      else if (threat) {
        this.t += dt;
        if (this.state === 'handsup' && this.t > HANDS_S) { this.state = 'bagging'; this.t = 0; this.full = this.till; out.say = 'bagging'; }
        else if (this.state === 'bagging') {
          const n = Math.min(this.till, Math.max(0, Math.round(this.full * tillWork(this.t / BAG_S).fill) - this.bag));     // each handful counts as it drops
          this.bag += n; this.till -= n;
          if (this.temper === 'sly' && !this.alarm && this.t > BAG_S * 0.35 && Math.hypot(CLERK.x - lx, CLERK.z - lz) > WATCH_R) { this.alarmIn = 0; this.temper = 'meek'; out.say = 'button'; }
          if (this.t >= BAG_S) { this.state = 'ready'; this.alarmIn = 12; out.say = 'ready'; }
        }
      }
    }
    if (this.grab) {
      if (this.reach(lx, lz) !== this.grab.what && !(this.grab.what === 'till' && Math.hypot(TILL.x - lx, TILL.z - lz) < TILL_R)) { const n = this.stop(); if (n) out.cash = n; }
      else if ((this.grab.t += dt) >= this.grab.need) {
        const w = this.grab.what;
        if (w === 'till') { out.cash = this.till; this.till = 0; } else { out.cash = this.cases[w]; this.cases[w] = 0; out.smashed = w; }
        this.grab = null;
      }
    }
    if (!this.alarm && this.alarmIn < Infinity && (this.alarmIn -= dt) <= 0) { this.alarm = true; out.alarm = true; }
    if (this.touched && !inside && this.since > REOPEN_S) this.restock();
    return out;
  }
}

/** Is `yaw` (a look) on the point, from (x, z), within the cone and the range? */
export function gunOn(x, z, yaw, tx, tz, range = 10, cone = 0.24) {
  const d = Math.hypot(tx - x, tz - z);
  if (d > range) return false;
  const a = Math.atan2(-(tz - z), tx - x) - yaw;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < Math.max(cone, Math.atan2(0.45, d));
}

const SHUT = { drawer: 0, notes: false, fill: 1, zip: 1 };
const SAY = {
  hands: "CLERK: DON'T SHOOT! PLEASE!", bagging: 'KEEP THE GUN ON THEM', ready: 'CLERK: TAKE IT AND GO!', nerve: 'THE CLERK HIT THE ALARM',
  button: 'THE CLERK PRESSED THE BUTTON · STAND CLOSER NEXT TIME', draws: 'THE CLERK HAS A GUN!', drops: 'CLERK: OKAY! OKAY! I DROPPED IT!',
};

/** How many customers a shop has at most, by kind. */
export const CROWD = { market: 6, liquor: 5, jewel: 4 };

export class Robbery {
  /** io: { flash, cash(amount, why), alarm(x, z), sound(name), shatter(x, y, z), wanted() } */
  constructor(stores, io) {
    this.stores = stores; this.io = io; this.loot = 0; this.store = null; this.cast = null; this.people = [];
    stores.list.forEach((s, i) => { s.hold = new Holdup(s.kind, s.block + i); });
  }

  /** The crowd's bodies are in: `make(role, seed)` hands out a StoreBody (world/storePeople.js). */
  /** `room(n)`: how many customers may have a body; the fleet is shared (main.js). */
  useBodies(make, free, room = () => 2) { this.make = make; this.free = free; this.room = room; }

  /** F on foot. True when it did something here (so it does not also look for a car). */
  use(x, z) {
    const s = this.stores.at(x, z);
    if (!s) return false;
    const [lx, lz] = toLocal(s, x, z), what = s.hold.reach(lx, lz);
    if (what === null) return false;
    const n = s.hold.use(lx, lz), at = typeof what === 'number' ? CASES[what] : TILL;
    const [tx, tz] = toWorld(s, at.x, at.z);
    if (what === 'till' && s.hold.grab) { const g = s.hold.grab; this.io.stand?.(...toWorld(s, TILL.x + g.side * 0.86, TILL.z), s.yaw(g.side > 0 ? Math.PI : 0), g.need, this.#view(s, g.side)); }
    else this.io.reach?.(Math.atan2(-(tz - z), tx - x), s.hold.grab ? s.hold.grab.need : 0.8);
    if (n) this.#pocket(n);
    return true;
  }
  /** Stock a store again for a job (storyMissions.js); not while you are in the middle of it. */
  restock(block) { const s = this.stores.list.find((q) => q.block === block); if (s && s.hold.touched && !(this.inside && this.store === s)) s.hold.restock(); }
  #pocket(n) { this.loot += n; this.io.take?.(this.store?.block, n); this.io.sound('cash'); this.io.flash(`+$${n.toLocaleString('en-US')} IN THE BAG`); }

  /** The lens for it: over the counter from the clerk's end, on the till, the bag and your face. */
  #view(s, side) {
    const at = ([x, y, z]) => { const [wx, wz] = toWorld(s, x, z); return [wx, s.y + y, wz]; };
    return { from: at([TILL.x - side * 1.3, 1.95, TILL.z + 1.25]), at: at([TILL.x + side * 0.3, 1.16, TILL.z - 0.02]) };
  }

  /** You moved off: the grab ends with what is already in the bag. */
  cancel() { const n = this.store?.hold.stop(); if (n) this.#pocket(n); }

  /** Busted or dead: the bag stays with them. */
  lose() { if (this.loot) this.io.flash(`THE TAKE IS GONE · $${this.loot.toLocaleString('en-US')}`); this.loot = 0; }

  /** Rounds find the people in here too (main.js pullTrigger). */
  targets(out) { for (const p of this.people) if (!p.down && !(p.c?.gone > 0)) out.push({ x: p.x, z: p.z, y: p.y + 1.15, r: 0.36, kind: 'clerk', ref: p }, { x: p.x, z: p.z, y: p.y + 1.6, r: 0.14, kind: 'clerk', head: true, ref: p }); }
  hit(p) { if (p.down) return; p.down = true; if (p.c) p.c.down = true; if (p.role === 'clerk') this.store.hold.kill(); else this.store.hold.alarmIn = Math.min(this.store.hold.alarmIn, 0.8); }

  /** A fist (game/fists.js): three and they are on the floor; before that the shop is in uproar. True when they went down. */
  struck(p, power = 1) {
    if (p.down) return false; const h = this.store.hold; p.body?.motion?.play?.('stagger', { fade: 0.05, rate: 1.4 });
    if ((p.bruise = (p.bruise ?? 0) + power) >= 3) { this.hit(p); return true; }
    if (h.state === 'calm') h.state = 'fled'; h.alarmIn = Math.min(h.alarmIn, 6); return false;
  }

  prompt() {
    const s = this.store, h = s?.hold;
    if (!s || !this.inside) return this.loot ? (this.io.wanted() > 0 ? `TAKE $${this.loot.toLocaleString('en-US')} · LOSE THE POLICE` : `TAKE $${this.loot.toLocaleString('en-US')} · GET CLEAR OF THE STORE`) : null;
    if (h.grab) return `${h.grab.what === 'till' ? 'EMPTYING THE TILL' : 'SMASH AND GRAB'} ${Math.round((h.grab.t / h.grab.need) * 100)}%`;
    const what = h.reach(this.lx, this.lz);
    if (what === 'bag') return `F · TAKE THE BAG · $${h.bag.toLocaleString('en-US')}`;
    if (typeof what === 'number') return 'F · SMASH THE CASE';
    if (what === 'till') return h.dead || h.state === 'fled' ? 'F · EMPTY THE TILL' : `F · OPEN THE TILL · ${this.#orAim()}`;
    if (h.state === 'handsup') return 'HANDS UP · KEEP THE GUN ON THEM';
    if (h.state === 'armed') return h.t < DRAW_S ? 'AIM AT THEM · NOW' : 'THE CLERK IS SHOOTING · TAKE COVER';
    if (h.state === 'bagging' && Math.hypot(CLERK.x - this.lx, CLERK.z - this.lz) > WATCH_R) return `WATCH THEIR HANDS · GET CLOSER · $${h.bag.toLocaleString('en-US')}`;
    if (h.state === 'bagging') return `KEEP THE GUN ON THEM · $${h.bag.toLocaleString('en-US')}`;
    if (h.state === 'ready') return 'THE BAG IS ON THE COUNTER';
    if (h.state === 'calm') return `${s.name} · GO TO THE COUNTER · ${this.#orAim()}`;
    if (this.loot) return h.alarm ? 'ALARM · GET OUT' : 'GET OUT';
    return null;
  }

  #orAim() { return this.armed ? 'OR AIM AT THE CLERK' : 'OR 1 · PISTOL, AND AIM AT THE CLERK'; }

  /** `me`: { x, z, yaw, onFoot, armed, aiming, fired }. */
  update(dt, me) {
    this.armed = !!me.armed;
    const near = this.stores.nearest(me.x, me.z), s = near && near.d < 45 ? near.store : null;
    if (s !== this.store) this.#people(s);
    if (s && !this.people.length && this.make) this.#people(s);
    if (this.loot && !this.io.wanted() && (!near || near.d > 22)) { const n = this.loot; this.loot = 0; this.io.cash(n, 'STICK-UP'); this.io.sound('cash'); this.io.flash(`CLEAN GETAWAY · +$${n.toLocaleString('en-US')}`); }
    for (const q of this.stores.list) if (q !== s && q.hold.touched) this.#events(q, q.hold.tick(dt, { inside: false }));
    this.inside = false;
    if (!s) return;
    const [lx, lz] = toLocal(s, me.x, me.z), h = s.hold;
    this.lx = lx; this.lz = lz; this.inside = me.onFoot && this.stores.at(me.x, me.z) === s;
    const clerk = this.people.find((p) => p.role === 'clerk') ?? { ...CLERK, x: toWorld(s, CLERK.x, CLERK.z)[0], z: toWorld(s, CLERK.x, CLERK.z)[1] };
    const threat = this.inside && me.armed && !h.dead && (me.aiming || me.fired) && (gunOn(me.x, me.z, me.yaw, clerk.x, clerk.z) || me.fired);
    const e = h.tick(dt, { threat, inside: this.inside, lx, lz });
    this.#events(s, e);
    if (e.say === 'draws') this.io.letGo?.();             // whatever your hands were doing, they are not now
    if (e.shot) { this.io.shot?.(clerk.x, s.y + 1.42, clerk.z); clerk.body?.kick?.(); }
    /* Whoever is at the till: the hands, the drawer, the notes and the bag all
       read the same moment of the same work. */
    const yours = h.grab?.what === 'till', u = yours ? h.grab.t / h.grab.need : h.state === 'bagging' ? h.t / BAG_S : null;
    s.work = null;
    if (u !== null) {
      const w = tillWork(u), side = yours ? h.grab.side : -1, at = handsAt(w, side), cue = tillCue(s.was, w);
      s.was = w; if (cue) this.io.sound('till', cue);
      s.bagX = bagX(side); s.bag.visible = true; this.stores.pose(s, w, side, at.cash);
      const out = (p) => { const [x, z] = toWorld(s, p[0], p[2]); return [x, s.y + p[1], z]; };
      s.work = { cash: out(at.cash), hold: out(at.hold), right: side < 0 };
      if (yours) this.io.work?.(s.work);
    } else {
      s.was = null; s.bag.visible = h.bag > 0;
      if (h.bag > 0) { s.bagX += (bagX(1) + 0.06 - s.bagX) * Math.min(1, dt * 4); this.stores.pose(s, SHUT, 1); } else this.stores.pose(s, null, 0);   // pushed across to you
    }
    this.#shop(dt, s, me);
    for (const p of this.people) this.#act(dt, p, s, me);
  }

  #events(s, e) {
    if (e.say) this.io.flash(SAY[e.say]);
    if (e.smashed !== undefined) { const c = CASES[e.smashed], [x, z] = toWorld(s, c.x, c.z); this.io.shatter(x, s.y + 0.9, z); this.io.sound('alarm'); }
    if (e.cash) this.#pocket(e.cash);
    if (e.alarm) { this.io.alarm(s.x, s.z); this.io.flash('SILENT ALARM · POLICE ON THE WAY'); }
  }

  #people(s) {
    for (const p of this.people) this.free?.(p.body);
    this.people = []; this.store = s; this.shop = null;
    if (!s || !this.make) { this.room?.(0); return; }
    const put = (role, at, seed) => {
      const body = this.make(role, seed, s.kind); if (!body) return;
      const [x, z] = toWorld(s, at.x, at.z);
      this.people.push({ role, body, x, z, y: s.y, yaw: s.yaw(at.yaw), home: s.yaw(at.yaw), down: role === 'clerk' && s.hold.dead });
    };
    put('clerk', CLERK, s.block);
    this.shop = new Customers(s.kind, s.block + Math.floor(this.day = (this.day ?? 0) + 1), this.room?.(CROWD[s.kind]) ?? 2);
    for (const c of this.shop.list) { put('shopper', c, c.seed); const p = this.people.at(-1); if (p?.role === 'shopper' && !p.c) { p.c = c; c.body = p; } }
    this.shop.list = this.shop.list.filter((c) => c.body);          // nobody without a body holds a place in the queue
  }

  /** Where the customers want to be, and at what speed they really go. */
  #shop(dt, s, me) {
    if (!this.shop) return; const h = s.hold, on = this.inside && me.armed && me.aiming;
    const scared = h.touched || (this.inside && me.fired), n = this.shop.list.filter((c) => !c.down && !(c.gone > 0)).length; if (scared && !this.shook && this.inside) this.io.fright?.(n, s.x, s.z); this.shook = scared;
    this.shop.update(dt, { x: this.lx, z: this.lz, inside: this.inside, scared, on: (c) => on && gunOn(me.x, me.z, me.yaw, ...toWorld(s, c.x, c.z)) });
    for (const p of this.people) if (p.c) { [p.x, p.z] = toWorld(s, p.c.x, p.c.z); p.yaw = s.yaw(p.c.yaw); }
  }

  #act(dt, p, s, me) {
    const h = s.hold;
    let pose = 'idle';
    if (p.down) pose = 'fall';
    else if (p.role === 'clerk') {
      if (h.dead) { if (!h.touched) p.down = false; pose = 'idle'; }
      else if (h.state === 'armed') pose = 'gun';
      else if (h.state === 'handsup' || h.state === 'ready') pose = 'up';
      else if (h.state === 'bagging') pose = 'bag';
      else if (h.state === 'fled' || h.state === 'done') pose = 'cower';
      /* You came round to their side: they step back from the drawer. */
      const back = h.grab?.what === 'till' && h.grab.side < 0 ? 1 : 0, k = Math.min(1, dt * 5), [hx, hz] = toWorld(s, CLERK.x, CLERK.z - 1.3 * back);
      p.x += (hx - p.x) * k; p.z += (hz - p.z) * k;
      if (pose !== 'idle' || this.inside) p.yaw = pose === 'bag' ? p.home : Math.atan2(-(me.z - p.z), me.x - p.x);
    } else if (p.c) {
      if (p.c.gone > 0) { p.body.away(); return; }
      const c = p.c, hand = c.pose === 'pick' ? c.pick : null, f = hand && toWorld(s, hand[0], hand[2]);
      const near = hand && toWorld(s, c.x + (hand[0] - c.x) * 0.55, c.z + (hand[2] - c.z) * 0.55);
      c.v = p.body.act(dt, p, c.pose, f ? f[0] : me.x, f ? f[1] : me.z, hand ? { cash: [f[0], s.y + hand[1], f[1]], hold: [near[0], s.y + 1.02, near[1]], stoop: 0.15 } : null, c.want);
      return;
    }
    const [tx, tz] = toWorld(s, TILL.x, TILL.z);
    p.body.act(dt, p, pose, pose === 'bag' ? tx : me.x, pose === 'bag' ? tz : me.z, p.role === 'clerk' && h.state === 'bagging' ? s.work : null);
  }
}
/** Where a player starting the stick-up mode stands: outside the door, looking in. */
export function doorstep(s) { const [x, z] = toWorld(s, 0, HD + 3.2); return { x, z, yaw: s.yaw(Math.PI / 2) }; }

/* ------------------------------------------------------------------ police and the door */
const within = (lx, lz) => Math.abs(lx) < HW - 0.15 && Math.abs(lz) < HD - 0.05;
/**
 * Where an officer walks when a store's wall is between him and you, in the
 * store's frame; null when nothing is in the way. `holds`: he stays outside and
 * covers the door. Round the corner, to the door, through it.
 */
export function doorStep(ox, oz, px, pz, holds = false, side = 1) {
  const oin = within(ox, oz), pin = within(px, pz);
  if (oin === pin) return null;
  if (oin) return Math.abs(ox) < 0.75 && oz > HD - 1.9 ? [0, HD + 1.7] : [0, HD - 1.4];
  const s = ox < 0 ? -1 : 1;
  if (oz < HD + 0.7 && Math.abs(ox) > 0.75) return Math.abs(ox) < HW + 1 ? [s * (HW + 1.6), oz] : [s * (HW + 1.6), HD + 1.7];
  if (oz < HD - 0.05) return [s * (HW + 1.6), oz];                    // straight behind the building
  if (holds) return [side * 2.3, HD + 2.1];
  return Math.abs(ox) < 0.7 ? [0, HD - 1.7] : [0, HD + 1.6];
}
/** A body in the store, kept out of its furniture and its walls. */
export function indoorsAt(kind, lx, lz, r = 0.34) {
  for (const f of furniture(kind)) {
    const dx = lx - f.x, dz = lz - f.z, ex = f.hw + r - Math.abs(dx), ez = f.hd + r - Math.abs(dz);
    if (ex > 0 && ez > 0) { if (ex < ez) lx += dx < 0 ? -ex : ex; else lz += dz < 0 ? -ez : ez; }
  }
  const x = Math.max(-HW + 0.5, Math.min(HW - 0.5, lx));
  return [x, Math.max(-HD + 0.5, Math.abs(x) < 0.9 ? lz : Math.min(HD - 0.5, lz))];
}
/** What traffic.js asks of the stores: a way to you, and a floor to stand on. */
export class StoreEntry {
  constructor(stores, flash) { this.stores = stores; this.flash = flash; this.told = -Infinity; }
  /** `n`: which of the officers on foot this is. The first two come in. */
  step(ox, oz, px, pz, n) {
    const yours = this.stores.at(px, pz), s = yours ?? this.stores.at(ox, oz);
    if (!s) return null;
    const p = doorStep(...toLocal(s, ox, oz), ...toLocal(s, px, pz), n > 1, n % 2 ? 1 : -1);
    if (!p) return null;
    const [x, z] = toWorld(s, ...p);
    if (n < 2 && yours && Math.hypot(x - ox, z - oz) < 3 && performance.now() - this.told > 30000) { this.told = performance.now(); this.flash('POLICE ARE COMING IN'); }
    return { x, z, speed: 3.4 };
  }
  /** You are in a shop: is he in it too? null when you are not in one. */
  with(px, pz, ox, oz) { const s = this.stores.at(px, pz); return s ? this.stores.at(ox, oz) === s : null; }
  /** His spot after the step: { x, z, y }, or null outside. */
  floor(x, z) {
    const s = this.stores.at(x, z);
    if (!s) return null;
    const [wx, wz] = toWorld(s, ...indoorsAt(s.kind, ...toLocal(s, x, z)));
    return { x: wx, z: wz, y: s.y };
  }
}
