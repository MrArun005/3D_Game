import { lineSeconds } from './dialogue.js';
import { mulberry32 } from '../core/rng.js';
import { TrafficDoor, seatOf } from '../vehicle/trafficDoor.js';
import { inWall } from './crowd.js';
import { CLIPS } from './fists.js';

/**
 * Bump into somebody and they do what people do (2026-12-22; Arun: "they should
 * come out and abuse me, open car door then get down, exactly like humans").
 *
 * A scene is a script (a generator) that a driver goes through: brake, sit there
 * for a second, open the door, swing the legs out, stand up, look at the damage,
 * come over, let you have it, and then calm down, ring the police, or swing.
 * Every wait and distance is measured against people, not invented; the sources
 * and which numbers are tuned for the game are in docs/PEOPLE.md.
 *
 * It owns no meshes but the door (vehicle/trafficDoor.js). The body is one of the
 * crowd's (`crowd.stepOut`), so a punch, a bullet, a bumper or a fright does to it
 * what it does to anyone. While `p.scene` is set crowd.js walks it where this
 * says: p.want (m/s), p.dir (travel against facing), p.yaw, p.posture, p.lift.
 *
 * Your fists (game/fists.js) come in at `strike(p, power)`, for anybody in the
 * crowd: whoever is not in a scene yet gets one of kind 'brawl', and by temper
 * they run, back off with their hands up, or square up and hit back.
 *
 * Nothing here runs, and nothing is drawn, until you hit something.
 */

/** What sort of person was at the wheel. `out`: do they get out at all (a hard hit makes anyone likelier to). */
export const TEMPERS = {
  timid: { out: 0, pace: 0, quick: 1, rounds: 0, react: 1.5 },
  shaken: { out: 1, pace: 1.0, quick: 0.8, rounds: 2, react: 1.7 },
  loud: { out: 0.85, pace: 1.5, quick: 1.15, rounds: 4, react: 1.25 },
  fighter: { out: 1, pace: 1.9, quick: 1.45, rounds: 2, react: 1.0 },
};
const LINES = {
  window: ['Watch it!', 'Oi! Learn to drive!', 'What is wrong with you?!', 'Hey! Eyes on the road!'],
  timid: ['Please, just go. Just go!', 'I do not want any trouble!', 'Doors locked. Doors locked.'],
  open: { shaken: ['Oh my God. Oh my God.', 'Ow... my neck.', 'You came out of nowhere!'], loud: ['Are you BLIND?!', 'What the hell, man?!', 'Did you even LOOK?!'], fighter: ['Right. Out of the car. NOW!', 'You have GOT to be kidding me!', 'You picked the wrong car, pal!'] },
  damage: ['Look at this! LOOK at it!', 'That is two months of my salary, right there!', 'I only washed it this morning!', 'Brand new, this was. Brand new!'],
  argue: ['Who gave you a licence, you muppet?!', 'You drive like a drunk goat!', 'Are you mad or what, yaar?!', 'It is called a BRAKE, you absolute donkey!', 'My grandmother drives better, and she is dead!', 'You are going to pay for every damn scratch!', 'What were you looking at, the bloody clouds?!', 'Say something, idiot! Say something!'],
  hurt: ['I could have been killed, you know that?', 'I have got kids at home...', 'My hands are shaking. Look at them.'],
  window2: ['Get out! Get OUT of there!', 'Open this window, you coward!', 'Do not you dare drive off!'],
  shove: ['Come on then! COME ON!', 'You want some?!', 'Say that to my face!'],
  phone: ['Police? Yes, somebody just drove into me.', 'I have your number plate, genius.', 'Hello, police? I want to report a lunatic.'],
  leave: ['Unbelievable. Un-be-LIEVABLE.', 'Ahh, forget it. Not worth it.', 'Get some glasses!', 'I hope your insurance eats you alive.'],
  gone: ['HEY! Come back here!', 'I got your plate! You hear me?!', 'Coward! COWARD!'],
  goneFoot: ['HEY! Come back here!', 'Yeah, you better run!', 'Coward! COWARD!'],
  phoneFoot: ['Police? Somebody just hit me. In the street!', 'Hello, police? I have been attacked.', 'Yes, still here. Come quickly.'],
  gun: ['Whoa, whoa! Easy! It is only a car!', 'Okay! Okay! Take it, take the car!', 'Do not shoot! Please!'],
  beaten: ['Okay... okay! Enough!', 'You are crazy! You are crazy!'],
  spent: ['Hah... hah... had enough?', 'You are... not worth... the breath.'],
  again: ['AGAIN?! Are you SERIOUS?!', 'Twice?! TWICE?!'],
  taken: ['Hey! That is my CAR!', 'Stop! THIEF!'],
  peace: ['Leave it, mate. It is only metal.', 'Hey, hey. Calm down, both of you.', 'Come on, walk away. Nobody is hurt.'],
  gunFoot: ['Whoa, whoa! Easy!', 'Okay! Okay! I am going!', 'Do not shoot! Please!'],
  mercy: ['Okay! Okay! I am going!', 'Stop! Please! I do not want to fight!', 'Hey, hey, easy! What did I do?!'],
  help: ['HELP! Somebody help!', 'You are crazy! Get away from me!', 'Police! POLICE!'],
  why: ['What the hell is WRONG with you?!', 'Did you just HIT me?!', 'Are you out of your MIND?!'],
  square: ['Oh, you want to go? Come on then!', 'Big mistake, pal. BIG mistake!', 'Right. That is IT!'],
  rally: ['Is that all you have got?!', 'I am not done with you!', 'Lucky punch!'],
  friend: ['Oi! Get OFF them!', 'Hey! That is my friend!', 'You want to try that with TWO of us?!'],
  taunt: ['Come here! COME HERE!', 'Where are you going?!', 'You hit like my nan!', 'Is that all? IS THAT ALL?!', 'I will knock you out!', 'Look at me when I am hitting you!', 'Chicken! You absolute CHICKEN!'],
  crowdFight: ['Fight! FIGHT!', 'Somebody is getting hit over there!', 'Oh, that is going to hurt.', 'Leave them alone, you animal!'],
  jostle: ['Watch where you are going!', 'Excuse YOU.', 'Hello?! I am walking here!', 'Sorry... wait, no. YOU say sorry.'],
  jostleHard: ['Oi! You want a problem?', 'Touch me again. Go on.'],
};
const SAYS = ['point_at_you', 'arms_wide', 'are_you_mad', 'shake_fist', 'wave_off'];
export const REACH = 1.15;                         // an arm and a bit: closer than this a punch lands, metres
export const FACE_R = 0.85;                        // how close somebody shouting comes: inside the 1.2 m people keep for friends

/** How somebody takes a punch: how many they can (`hp`; a hard one counts double), and how often the guard is there in time. */
export const TOUGH = {
  timid: { hp: 2, guard: 0 }, shaken: { hp: 3, guard: 0.05 }, loud: { hp: 4, guard: 0.2 }, fighter: { hp: 5, guard: 0.32 }, peace: { hp: 3, guard: 0 },
};
const BRAWLS = 4;                                  // this many fights of yours at once; more, and they simply go down
/** What a passer-by turns out to be when you hit them out of nowhere: four in five hit back (2026-12-23, Arun: "they dont fight"; it was under half), and nobody's grandparents do. Pure; tested. */
export function streetTemper(r, old = false) {
  if (old) return r < 0.5 ? 'timid' : 'shaken';
  return r < 0.1 ? 'timid' : r < 0.2 ? 'shaken' : r < 0.52 ? 'loud' : 'fighter';
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const yawTo = (dx, dz) => Math.atan2(-dz, dx), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Is (x, z) inside this car's outline grown by `pad`? Car: { x, z, yaw, hl, hw }. */
export function inCar(c, x, z, pad = 0) {
  const dx = x - c.x, dz = z - c.z, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
  return Math.abs(dx * cy - dz * sy) < c.hl + pad && Math.abs(dx * sy + dz * cy) < c.hw + pad;
}
/** The point of a car's outline nearest to (x, z). */
export function nearestOn(c, x, z) { const dx = x - c.x, dz = z - c.z, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); return onCar(c, clamp(dx * cy - dz * sy, -c.hl, c.hl), clamp(dx * sy + dz * cy, -c.hw, c.hw)); }
/** Where a car-space point (nose +X, right +Z) is in the world. */
export const onCar = (c, u, v) => { const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); return { x: c.x + u * cy + v * sy, z: c.z - u * sy + v * cy }; };

const PAD = 0.38;                                  // a body's half width beside a car
function crosses(c, ax, az, bx, bz) {              // does the walk a -> b cut through the car?
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), L = (x, z) => [(x - c.x) * cy - (z - c.z) * sy, (x - c.x) * sy + (z - c.z) * cy];
  const [a, b] = [L(ax, az), L(bx, bz)], H = [c.hl + PAD * 0.8, c.hw + PAD * 0.8]; let t0 = 0, t1 = 1;
  for (let k = 0; k < 2; k++) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-6) { if (Math.abs(a[k]) >= H[k]) return false; continue; }
    const p = (-H[k] - a[k]) / d, q = (H[k] - a[k]) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
  }
  return t1 - t0 > 1e-3;
}
/** The next point to make for on foot from (x, z) to the goal, round whatever cars are in between. Pure. */
export function roundCars(cars, x, z, gx, gz) {
  const pts = [[x, z], [gx, gz]];
  for (const c of cars) if (Math.hypot(c.x - x, c.z - z) < 14) for (const u of [-1, 1]) for (const v of [-1, 1]) {
    const q = onCar(c, u * (c.hl + PAD * 1.15), v * (c.hw + PAD * 1.15));
    if (!cars.some((o) => o !== c && inCar(o, q.x, q.z, PAD * 0.7))) pts.push([q.x, q.z]);
  }
  /* shortest way over the corners; a dozen points at most */
  const n = pts.length, D = new Array(n).fill(Infinity), via = new Array(n).fill(-1), done = new Array(n).fill(false); D[0] = 0;
  for (;;) {
    let i = -1; for (let k = 0; k < n; k++) if (!done[k] && D[k] < Infinity && (i < 0 || D[k] < D[i])) i = k;
    if (i < 0) return { x: gx, z: gz };            // boxed in: straight on, and the solver does what it can
    if (i === 1) break; done[i] = true;
    for (let k = 1; k < n; k++) { if (done[k]) continue; const d = D[i] + Math.hypot(pts[k][0] - pts[i][0], pts[k][1] - pts[i][1]); if (d < D[k] && !cars.some((c) => crosses(c, ...pts[i], ...pts[k]))) { D[k] = d; via[k] = i; } }
  }
  let k = 1; while (via[k] > 0) k = via[k];
  return { x: pts[k][0], z: pts[k][1] };
}

/** What sort of person it was: a hard hit shakes more people than it angers. Pure; tested. */
export function temperOf(r, force) {
  const w = { timid: 0.1, shaken: force > 8 ? 0.4 : 0.14, loud: 0.42, fighter: 0.38 };
  let sum = 0; for (const k in w) sum += w[k];
  r *= sum; for (const k in w) if ((r -= w[k]) <= 0) return k;
  return 'loud';
}

const SEATED = new Set(['door', 'legs', 'up', 'back', 'in', 'runs']);
class Scene {
  constructor(rage, kind, seed) {
    this.rage = rage; this.kind = kind; this.rand = mulberry32((seed * 6271 + 19) | 0);
    this.v = null; this.p = null; this.i = -1; this.t = 0; this.beat = 'start'; this.door = null;
    this.hp = 3; this.said = new Set(); this.over = false; this.force = 0; this.fighting = false; this.busy = 0;
    this.blows = this.row = 0; this.lastHit = -9; this.covered = 0; this.shove = null;
  }
  run(script) { this.script = script; return this; }
  step(dt) {
    this.t += dt; this.dt = dt; this.busy = Math.max(0, this.busy - dt);
    const p = this.p;
    if (p) {
      if (p.scene !== this || !p.live) { this.p = null; this.end(); return; }
      if (p.down) { this.wasDown = true; if (p.dead) this.end(); return; }          // the crowd has them: on the ground, getting up
      if (this.shove) { const k = this.shove, x = p.x + k.x * dt, z = p.z + k.z * dt; if (!inWall(p.walls, x, z, 0.25)) { p.x = x; p.z = z; } if ((k.t -= dt) <= 0) this.shove = null; }      // knocked back a step
      this.covered = Math.max(0, this.covered - dt);
      if (this.wasDown) { this.wasDown = false; p.panic = 0; this.hp = 1; this.fighting = this.cowed = false; this.stand(); this.run(this.rage.beaten(this)); }
      else if (p.panic > 0 && !this.cowed) { this.cowed = true; if (this.rage.you.gun) { p.panic = 0; this.run(this.rage.surrender(this)); } else { this.end(); return; } }
    }
    if (p && !this.cowed && !SEATED.has(this.beat) && this.rage.threat(this)) { this.stand(); this.run(this.rage.surrender(this)); }      // whatever they were doing, a gun stops it
    const v = this.v;
    if (v && !v.live) { this.v = null; this.door = null; if (p && !this.robbed) { this.robbed = true; this.run(this.rage.robbed(this)); } else if (!p) { this.end(); return; } }
    if (v?.live) { v.held = !this.free; if (!this.free) v.panic = Math.max(v.panic || 0, 0.5); }                       // the hazards blink while they are out
    if (this.script.next(dt).done) this.end();
  }
  end() {
    if (this.over) return; this.over = true; const p = this.p, v = this.v;
    if (p) { this.release(p, this.i); }
    if (v) { if (this.door && !v.empty) { this.door.shut(); if (v.occupant) v.occupant.visible = true; } if (!v.empty) { v.held = false; } else { this.rage.left.push({ v, door: this.door }); } }
    this.p = null; this.door = null;
  }
  release(p, i) { p.scene = null; p.posture = null; p.lift = 0; p.speed = p.speed || 1.2; if (this.rage.crowd.bodies) this.rage.crowd.bodies.unstage(i); }
  take(p) {                                        // this person is in the scene now
    this.p = p; this.i = this.rage.crowd.people.indexOf(p);
    Object.assign(p, { scene: this, want: 0, dir: 0, posture: 'normal', lift: 0, up: 0, lean: 0, headYaw: 0, headNod: 0, pin: false, watch: 0 });
  }
  get motion() { return this.rage.crowd.bodies?.motion[this.i]; }
  stand() { Object.assign(this.p, { want: 0, dir: 0, posture: 'normal', lift: 0, lean: 0, pin: false }); }
  /** crowd.js: is this body really under your car, or standing beside it? */
  under(car, p) { return inCar({ x: car.x, z: car.z, yaw: car.yaw, hl: 2.3, hw: 0.92 }, p.x, p.z, 0.12); }
  say(key, sub = null) { const pool = sub ? LINES[key][sub] : LINES[key], left = pool.filter((l) => !this.said.has(l)), l = (left.length ? left : pool)[Math.floor(this.rand() * (left.length || pool.length))]; this.said.add(l); this.rage.say(l, this); if (this.p) this.rage.crowd.bodies?.say?.(this.i, l, lineSeconds(l)); return l; }
  gesture(name) { if (this.p) this.rage.crowd.bodies?.gesture(this.i, name); }
  /** A one-shot clip; its length in seconds. */
  act(name, o) { return this.motion?.play(name, o) ?? 0.6; }
  mark(beat) { this.beat = beat; this.rage.log?.(this, beat); }
}

export class RoadRage {
  /**
   * deps: crowd, traffic, dark (material for cabins), seed,
   *   say(line, scene), blocked(x, z) (a wall there?), honk(x, z), hurt(share, x, z), dent(x, z), thud(k), door(x, z, shut), call(x, z, force), cars(x, z) -> [{x,z,yaw,hl,hw}]
   */
  constructor(deps) { Object.assign(this, deps); this.scenes = []; this.left = []; this.n = (deps.seed ?? 1) * 97; this.rand = mulberry32(this.n); this.you = { x: 0, z: 0, yaw: 0, speed: 0, onFoot: false, gun: false, stars: 0 }; this._jostle = 0; }

  get busy() { return this.scenes.length > 0; }
  sceneOf(v) { return this.scenes.find((s) => s.v === v && !s.over); }

  /** You drove into traffic car `v` at `force` m/s, touching at `at`. */
  bump(v, force, at) {
    if (!v?.live || v.racer || v.hunt || v.empty || force < 1.2) return null;
    const on = this.sceneOf(v);
    if (on) { on.force = Math.max(on.force, force); if (on.t > 2 && !(on.again > on.t - 4)) { on.again = on.t; if (on.p && !on.p.down) on.say('again'); } return on; }
    if (this.scenes.filter((s) => s.kind === 'car').length >= 2) return null;
    const s = new Scene(this, 'car', ++this.n); s.v = v; s.force = force; s.hit = at ? this.#onSkin(v, at) : { u: v.spec.L / 2, v: 0 };
    s.temper = temperOf(s.rand(), force); s.fit = s.rand();
    const T = TEMPERS[s.temper], bodies = this.crowd?.bodies, stays = v.spec.long || !v.occupant || !v.detail || !v.kit?.body || !bodies?.ready || this.you.stars >= 2 || s.temper === 'timid' || (force < 2.2 && s.rand() < 0.45) || s.rand() > T.out + (force > 5 ? 0.15 : 0);
    v.held = true; this.scenes.push(s.run(stays ? this.stays(s) : this.driver(s)));
    return s;
  }
  /** The contact in the car's own frame, on its outline: that is what they go and look at. */
  #onSkin(v, at) { const dx = at.x - v.x, dz = at.z - v.z, c = Math.cos(v.yaw), s = Math.sin(v.yaw), hl = v.spec.L / 2, hw = v.spec.wMax; let u = clamp(dx * c - dz * s, -hl, hl), w = clamp(dx * s + dz * c, -hw, hw); if (hl - Math.abs(u) < hw - Math.abs(w)) u = Math.sign(u) * hl; else w = Math.sign(w || 1) * hw; return { u, v: w }; }

  /**
   * Your fist met this person: `power` 1, or 2 for a hard one. Anybody in the
   * crowd will do. Returns 'hit', 'block' or 'down', or null when four are at you
   * already (main.js then knocks them down). Before the bodies are in, or without
   * them, the plain figures come at you just the same.
   */
  strike(p, power = 1) {
    if (!p?.live || p.down) return null;
    if (p.scene && !(p.scene instanceof Scene)) p.scene.leave?.();       // borrowed by the beach (game/beachPeople.js): theirs no longer
    if (p.scene) return this.struck(p, power);
    if (this.scenes.filter((s) => s.kind === 'brawl').length >= BRAWLS) return null;
    const s = this.#join(p, 'brawl'); s.temper = streetTemper(s.rand(), this.#old(s)); s.hp = TOUGH[s.temper].hp;
    this.#scatter(s); this.#friend(s);
    s.run(this.brawl(s));
    return this.struck(p, power, true);
  }
  #old(s) { const F = this.crowd.bodies?.fleet, n = F?.variants?.[F.variant[this.crowd.bodies.ids[s.i]]]?.name; return n === 'ruth' || n === 'walter'; }
  /** Somebody off the pavement is in a scene from now on; `was` is where they came from. */
  #join(p, kind) {
    const s = new Scene(this, kind, ++this.n), was = { x: p.x, z: p.z, yaw: p.watch > 0 ? p.wasYaw ?? p.yaw : p.yaw, speed: p.speed };
    s.take(p); p.panic = 0; p.cross = null; s.was = was; s.force = 3; this.scenes.push(s);
    return s;
  }

  /** Your fist met somebody who is in a scene. */
  struck(p, power = 1, first = false) {
    const s = p.scene; if (!s) return null;
    const y = this.you, dx = p.x - y.x, dz = p.z - y.z, d = Math.hypot(dx, dz) || 1, back = (v, t) => { s.shove = { x: dx / d * v, z: dz / d * v, t }; };
    s.lastHit = s.t; s.calmed = false;
    if (s.covered > 0 && power < 2) { this.thud?.(2); back(0.6, 0.15); return 'block'; }                         // still behind their arms
    /* the more they have just taken, the likelier the arms come up: nobody can be kept reeling for ever. Not in the middle of their own swing */
    const swinging = s.motion?.act?.name.startsWith('punch');
    if (!first && s.fighting && !swinging && s.rand() < (TOUGH[s.temper] ?? TOUGH.loud).guard * (1 + 0.5 * Math.min(3, s.row)) * (power > 1 ? 0.4 : 1)) {
      s.row = 0; s.act('block', { fade: 0.06, rate: 2.1 }); s.busy = s.covered = 0.55; s.counter = true; this.thud?.(2); back(0.6, 0.15); return 'block'; }
    s.hp -= power; s.blows++; s.row++; this.thud?.(power > 1 ? 9 : 5);                                                            // `blows`: a punch of theirs that was on its way is not any more
    if (s.hp <= 0) { p.down = 0.001; p.vx = dx / d * (power > 1 ? 1.9 : 1.1); p.vz = dz / d * (power > 1 ? 1.9 : 1.1); s.fighting = false; s.shove = null; return 'down'; }
    s.act('stagger', { fade: 0.05, rate: power > 1 ? 1.1 : 1.5 }); s.busy = power > 1 ? 0.85 : 0.6; back(power > 1 ? 1.7 : 0.9, 0.28);
    if (first || s.fighting) return 'hit';
    if (SEATED.has(s.beat)) s.stand();                                       // half out of their car: on their feet for this
    s.fighting = true; s.run(s.temper === 'timid' && s.kind === 'brawl' ? this.flees(s) : ['shaken', 'peace', 'timid'].includes(s.temper) ? this.surrender(s) : this.fight(s));
    return 'hit';
  }

  /** The people round about when a fist flies: one in five runs; `gather` has most of the others stop and look. */
  #scatter(s) {
    const p = s.p; let n = 0;
    for (const q of this.crowd.people) {
      if (q === p || !q.live || q.scene || q.down || q.panic > 0 || q === p.mate || Math.hypot(q.x - p.x, q.z - p.z) > 14 || this.rand() > 0.2) continue;
      q.panic = 4 + this.rand() * 4; q.watch = 0; q.cross = null; q.yaw = yawTo(q.x - p.x, q.z - p.z); n++;
    }
    if (n) this.crowd.onFright?.(n, p.x, p.z);
  }
  /** Now and then whoever they are with comes for you: three in four of those walking together, one stranger in four. */
  #friend(s) {
    const p = s.p, m = p.mate, fit = (q) => q?.live && !q.scene && !q.down && !(q.panic > 0) && !q.cross && Math.hypot(q.x - p.x, q.z - p.z) < 12;
    const q = fit(m) ? (s.rand() < 0.75 ? m : null) : s.rand() < 0.25 ? this.crowd.people.find((o) => o !== p && fit(o)) : null;
    if (!q || this.scenes.length > BRAWLS) return;
    const f = this.#join(q, 'brawl'); if (this.#old(f)) { f.temper = 'peace'; f.run(this.peace(f, s)); f.at = f.was; return; }
    f.temper = 'fighter'; f.hp = TOUGH.loud.hp; f.run(this.helps(f));
  }

  update(dt, you) {
    Object.assign(this.you, you); this._turn = Math.max(0, (this._turn ?? 0) - dt);
    for (let k = 0; k < this.scenes.length; k++) this.scenes[k].step(dt);
    if (this.scenes.some((s) => s.over)) this.scenes = this.scenes.filter((s) => !s.over);
    for (const l of this.left) if (!l.v.live || !l.v.empty || Math.hypot(l.v.x - this.you.x, l.v.z - this.you.z) > 130) { this.#clear(l); }      // a car nobody came back to
    this.#shoulder(dt);
  }
  #clear(l) { const v = l.v; l.door?.shut(); if (v.occupant) v.occupant.visible = true; if (v.empty) { v.live = false; v.mesh.visible = false; } v.empty = v.held = false; this.left.splice(this.left.indexOf(l), 1); }
  /** main.js took this car with nobody in it. */
  taken(v) { const l = this.left.find((q) => q.v === v); v.empty = false; if (l) this.#clear(l); else { const s = this.sceneOf(v); if (s?.door) { s.door.shut(); s.door = null; } if (v.occupant) v.occupant.visible = true; v.held = false; } }

  /* ---------------------------------------------------------------- the moves */

  *wait(s, t) { while (t > 0) t -= yield; }
  /** Turn towards (x, z), as fast as a person steps round. */
  face(s, x, z, dt, rate = 5) { const p = s.p, d = wrap(yawTo(x - p.x, z - p.z) - p.yaw); p.yaw += clamp(d, -rate * dt, rate * dt); p.headYaw = clamp(d, -1.1, 1.1); return Math.abs(d); }
  /** Walk to where `goal()` says until within `near`; false when it took too long. */
  *walk(s, goal, near, pace, limit = 12, posture = 'normal') {
    const p = s.p; p.posture = posture; p.dir = 0; let way = null, think = 0;
    while (limit > 0) {
      const g = goal(), d = Math.hypot(g.x - p.x, g.z - p.z);
      if (d < near) { p.want = 0; return true; }
      if ((think -= s.dt) <= 0 || !way) { think = 0.3; way = roundCars(this.cars(p.x, p.z), p.x, p.z, g.x, g.z); }
      if (Math.hypot(way.x - p.x, way.z - p.z) < 0.18) think = 0;
      const off = wrap(yawTo(way.x - p.x, way.z - p.z) - p.yaw); p.yaw += clamp(off, -7 * s.dt, 7 * s.dt);
      p.want = Math.abs(off) > 1.2 ? 0.35 : Math.min(pace, 0.5 + (d - near) * 1.6); p.headYaw = p.headNod = 0;
      limit -= yield;
    }
    p.want = 0; return false;
  }
  /** The door: out in half a second, or flung. */
  *swing(s, to, time) { const d = s.door, a = d.open; let t = 0; while (t < time) { t += yield; if (s.door !== d) return; d.set(a + (to - a) * smooth(t / time)); } if (to === 0) this.door?.(d.car.x, d.car.z, true); }

  /** Out of the seat: hips along the seat to the sill as the legs swing out, then up, bent under the roof. */
  *getOut(s) {
    const v = s.v, q = TEMPERS[s.temper].quick, seat = seatOf(v.spec), up = Math.max(0, seat.y - 0.56);
    v.speed = 0; s.mark('door');
    const at = onCar(v, seat.x, seat.z), p = this.crowd.stepOut(at.x, at.z, v.yaw, this.you, s.temper === 'fighter' ? (who) => who.name !== 'ruth' && who.name !== 'walter' && (who.sex === 'f') === s.fit < 0.23 : null);      // men own up to this over three times as often as women (AAA 2016), and nobody's grandparents square up
    if (!p) return false;
    s.take(p); v.occupant.visible = false; v.empty = true; p.hx = at.x; p.hz = at.z;
    const len = s.act('stand_up', { fade: 0.01, rate: 0, out: 0.35 }); p.pin = true;
    const put = (u, z, turn) => { const w = onCar(v, u, z); p.x = w.x; p.z = w.z; p.yaw = v.yaw + turn * Math.PI / 2; };
    put(seat.x, seat.z, 0); p.lift = up;                                                    // a person in the seat before the door shows them
    this.door?.(v.x, v.z, false); s.door = new TrafficDoor(v, this.dark); yield* this.swing(s, 1, 0.55 / q); s.mark('legs');
    for (let t = 0, T = 0.7 / q; t < T;) { const k = smooth(t / T); put(seat.x, seat.z + (seat.sillZ - seat.z) * k, k); p.lift = up; p.lean = 0.45 * Math.sin(k * Math.PI * 0.75); p.headNod = -0.35 * k; t += yield; }
    const m = s.motion, rate = 1.7 * q; if (m) m.actRate = rate; s.mark('up');
    const T = len === 0.6 ? 0.6 : m.act.seconds / rate;
    /* the clip ends a step ahead of where it began: as it fades out, the body takes that step over */
    const step = () => (!m ? 0.3 : !m.act ? 0.3 : m.actDone ? 0.3 * (1 - m.actW) : 0), z1 = seat.sillZ - 0.27;
    for (let t = 0; t < T || (m?.act && t < T + 1);) { const k = smooth(t / T); put(seat.x, seat.sillZ - 0.27 * k - (m ? step() : 0.3 * k), 1); p.lift = up * (1 - k); p.lean = 0.32 * (1 - smooth(k * 1.4)); p.headNod = -0.35 * (1 - k); t += yield; }
    put(seat.x, z1 - 0.3, 1); s.stand(); p.headNod = 0;
    return true;
  }
  /** Back in: down onto the sill, legs in after, door shut, a breath, away. */
  *getIn(s) {
    const v = s.v, p = s.p; if (!v?.live || !s.door) return;
    const seat = seatOf(v.spec), up = Math.max(0, seat.y - 0.56), z0 = seat.sillZ - 0.42;
    s.mark('back');
    if (!(yield* this.walk(s, () => onCar(v, seat.x, z0 - 0.12), 0.16, 1.4, 14))) return;
    if (s.door.open < 0.5) yield* this.swing(s, 1, 0.5);
    for (let d = 9; Math.abs(d) > 0.05;) { d = wrap(v.yaw + Math.PI / 2 - p.yaw); p.yaw += clamp(d, -5 * s.dt, 5 * s.dt); p.headYaw = 0; yield; }
    const from = { x: p.x, z: p.z }, to = onCar(v, seat.x, z0), m = s.motion; p.pin = true;
    const T = s.act('sit_down', { fade: 0.15, rate: 2.2, hold: true });
    for (let t = 0; t < T;) { const k = smooth(t / T); p.x = from.x + (to.x - from.x) * k; p.z = from.z + (to.z - from.z) * k; p.lift = up * k; p.lean = 0.35 * Math.sin(k * Math.PI); t += yield; }
    for (let t = 0; t < 0.6;) { const k = smooth(t / 0.6), yaw = v.yaw + (1 - k) * Math.PI / 2, hip = onCar(v, seat.x, seat.sillZ + (seat.z - seat.sillZ) * k); p.yaw = yaw; p.x = hip.x + 0.37 * Math.cos(yaw); p.z = hip.z - 0.37 * Math.sin(yaw); p.lean = 0.4 * Math.sin(k * Math.PI); t += yield; }
    yield* this.swing(s, 0, 0.4);
    m?.release(); m?.reset(0);
    s.release(p, s.i); p.live = false; this.crowd.gone?.(s.i); s.p = null; v.occupant.visible = true; v.empty = false;
    s.door?.shut(); s.door = null; s.mark('in');
    yield* this.wait(s, 0.9);
  }

  /** Where to stand to shout at you: your own window if you are in the car, else an arm away. */
  beside(s, r = FACE_R) {
    const y = this.you, p = s.p;
    if (y.onFoot) { const d = Math.hypot(p.x - y.x, p.z - y.z) || 1; return { x: y.x + (p.x - y.x) / d * r, z: y.z + (p.z - y.z) / d * r }; }
    const c = { x: y.x, z: y.z, yaw: y.yaw };
    for (const side of [-1, 1]) { const q = onCar(c, 0.15, side * (0.95 + 0.5)); if (!this.cars(q.x, q.z).some((o) => !o.you && inCar(o, q.x, q.z, 0.3)) && !this.blocked?.(q.x, q.z)) return q; }
    return onCar(c, 2.3 + 0.7, 0);                 // no room at either window: in front of the bonnet
  }
  /** Are your sights on this one? */
  threat(s) { const y = this.you, q = s.p ?? s.v, d = Math.hypot(q.x - y.x, q.z - y.z); return y.gun && d < 15 && (y.look === undefined || d < 2.5 || Math.abs(wrap(yawTo(q.x - y.x, q.z - y.z) - y.look)) < 0.4); }
  range(s) { return Math.hypot(s.p.x - this.you.x, s.p.z - this.you.z); }
  /** Look you in the face while `t` runs; true when something has changed: 'gun', 'gone', 'close', 'far'. */
  *hold(s, t) {
    const p = s.p, y = this.you;
    while (t > 0) {
      this.face(s, y.x, y.z, s.dt); p.headNod = y.onFoot ? 0 : -0.22;
      const d = this.range(s);
      if (this.threat(s)) return 'gun';
      if (d > (y.onFoot ? 14 : 9)) return 'gone';
      /* people keep their distance: come after you when you back off, give a step when you push in */
      const e = y.onFoot ? d - FACE_R : 0; p.dir = 0; p.want = 0;
      if (e > 0.5) p.want = Math.min(1.6, e * 1.2); else if (e < -0.25) { p.dir = Math.PI; p.want = 0.7; }
      t -= yield;
    }
    p.want = 0; p.dir = 0; return null;
  }

  /* ------------------------------------------------------------- the scripts */

  *stays(s) {
    const v = s.v, you = this.you, T = TEMPERS[s.temper]; s.mark('sits'); yield* this.wait(s, T.react * (0.8 + s.rand() * 0.4));
    if (s.temper === 'timid') { if (Math.hypot(v.x - you.x, v.z - you.z) < 16) s.say('timid'); yield* this.wait(s, this.threat(s) ? 0.3 : 2 + s.rand() * 2); v.baseCruise ??= v.cruise; v.cruise = v.baseCruise * 1.35; v.fleeT = 7; }
    else { this.honk?.(v.x, v.z); yield* this.wait(s, 0.5); s.say('window'); yield* this.wait(s, 1.6 + s.rand() * 1.5); }
    s.mark('drives'); s.free = true; v.held = false;
  }

  *driver(s) {
    const v = s.v, T = TEMPERS[s.temper], you = this.you;
    s.mark('stops'); yield* this.wait(s, T.react * (0.85 + s.rand() * 0.4));
    for (let t = 0; v.speed > 0.15 && t < 4;) t += yield;                                // rolled to a stop
    if (s.temper !== 'shaken') { this.honk?.(v.x, v.z); yield* this.wait(s, 0.35); }
    if (this.threat(s) || Math.hypot(v.x - you.x, v.z - you.z) > 30) { yield* this.stays(s); return; }       // you have gone, or you are pointing a gun: nobody gets out for that
    if (!(yield* this.getOut(s))) { s.door?.shut(); s.door = null; return; }
    s.say('open', s.temper);
    if (s.temper === 'shaken') { s.gesture('rub_nape'); yield* this.wait(s, 1.6); }
    if (s.temper === 'fighter') s.flung = true; else if (s.force < 6) yield* this.swing(s, 0, s.temper === 'loud' ? 0.22 : 0.45);      // slammed; a fighter leaves it standing open
    if (s.temper !== 'fighter') yield* this.inspect(s);
    s.mark('comes'); const near = yield* this.walk(s, () => this.beside(s), 0.3, T.pace, 11, 'normal');
    if (!near) { if (this.range(s) > 9) { yield* this.driveOff(s); return; } }
    yield* this.argue(s, T.rounds);
  }

  *inspect(s) {
    const v = s.v, h = s.hit, side = Math.abs(h.v) >= v.spec.wMax - 0.01, g = () => (side ? onCar(v, h.u, h.v + Math.sign(h.v) * 0.62) : onCar(v, h.u + Math.sign(h.u) * 0.62, h.v)), p = s.p, spot = onCar(v, h.u, h.v);
    s.mark('looks'); if (!(yield* this.walk(s, g, 0.3, 1.3, 7))) return;
    p.headNod = -0.5; for (let t = 0; t < 0.6;) { this.face(s, spot.x, spot.z, s.dt); t += yield; }
    s.gesture(s.rand() < 0.35 ? 'facepalm' : 'point_down'); s.say('damage');
    for (let t = 0; t < 2.3;) { this.face(s, spot.x, spot.z, s.dt); if (this.threat(s)) break; t += yield; }
    p.headNod = 0;
  }

  *argue(s, rounds) {
    const p = s.p, you = this.you; s.mark('argues'); this.gather(s);
    for (let n = 0; n < rounds; n++) {
      if (s.calmed) break;
      p.posture = s.rand() < 0.5 ? 'talk' : 'normal';
      s.say(!you.onFoot && s.temper === 'fighter' ? 'window2' : s.temper === 'shaken' ? 'hurt' : 'argue');
      s.gesture(s.temper === 'shaken' ? (n ? 'arms_wide' : 'rub_nape') : SAYS[Math.floor(s.rand() * SAYS.length)]);
      const why = yield* this.hold(s, 2.6 + s.rand() * 0.9);
      if (why === 'gun') { yield* this.surrender(s); return; }
      if (why === 'gone') { yield* this.driveOff(s); return; }
      if (s.temper === 'fighter' && !you.onFoot) {                                       // you will not come out: the car gets it
        s.mark('bangs'); const T = s.act('punch', { fade: 0.08, rate: 1.4 }); yield* this.hold(s, T * 0.42); if (this.range(s) < 2.1) { this.dent?.(p.x, p.z); this.thud?.(5); } yield* this.hold(s, T * 0.6);
      }
    }
    if (s.temper === 'fighter' && you.onFoot && !s.calmed) { yield* this.fight(s); return; }
    p.posture = 'normal';
    if (s.force > 4.5 && !s.calmed) { yield* this.ring(s, true); }
    s.say('leave'); s.gesture('wave_off'); yield* this.hold(s, 1.2); yield* this.home(s);
  }

  /** Phone out, plate read off. If you go before they have finished, the police have your number. */
  *ring(s, there) { const p = s.p; s.mark('phones'); p.posture = 'phone'; p.want = 0; s.say(s.kind === 'car' ? 'phone' : 'phoneFoot'); let gone = !there; for (let t = 0; t < 4.5;) { this.face(s, this.you.x, this.you.z, s.dt, 3); if (!gone && this.range(s) > 22) gone = true; t += yield; } if (gone) this.call?.(p.x, p.z, s.force); p.posture = 'normal'; }

  *driveOff(s) {
    const p = s.p; s.mark('left'); p.want = 0; s.say(s.kind === 'car' ? 'gone' : 'goneFoot'); s.gesture('shake_fist');
    for (let t = 0; t < 2.4;) { this.face(s, this.you.x, this.you.z, s.dt); t += yield; }
    if (s.force > 2.5) yield* this.ring(s, false);
    yield* this.home(s);
  }

  /** Fists. Untrained people swing wide and seldom, and are out of breath within seconds. */
  *fight(s, line = 'shove', first = 0.5) {
    const p = s.p, you = this.you, brawl = s.kind === 'brawl'; s.fighting = true; s.mark('fights'); if (line) s.say(line); this.gather(s, true); let swings = 3 + Math.floor(s.rand() * 3) + (brawl ? 2 : 0), wind = brawl ? 20 : 14;
    p.posture = 'guard'; let next = first, chase = 0, mouth = 2.5 + s.rand() * 2, side = s.rand() < 0.5 ? 1 : -1, turnIn = 1, off = 0;
    /* what you started goes on as long as you keep it going: nobody is out of breath while they are being hit */
    while (((swings > 0 && wind > 0) || s.t - s.lastHit < 2.5) && !s.calmed) {
      const d = this.range(s); this.face(s, you.x, you.z, s.dt, 6); p.dir = 0;
      if (this.threat(s)) { yield* this.surrender(s); return; }
      /* you walk off, they come after you, shouting: a dozen seconds or a street corner of it, then it is your loss */
      if (d > 3) chase += s.dt; else chase = Math.max(0, chase - s.dt * 0.5);
      if ((mouth -= s.dt) <= 0 && !s.busy) { mouth = 3 + s.rand() * 3; s.say('taunt'); if (d > 3) s.gesture('shake_fist'); }
      const gone = d > 16 || chase > 12;
      if (!you.onFoot || gone) { s.fighting = false; p.posture = 'normal'; if (gone || d > 9) { yield* this.driveOff(s); return; } yield* this.argue(s, 1); return; }
      p.want = s.busy ? 0 : d > REACH * 0.92 ? Math.min(4.4, 0.5 + (d - 0.9) * 2) : 0; if (d < 0.6) { p.dir = Math.PI; p.want = 0.8; }
      next -= s.dt; if (d < 3) wind -= s.dt; off -= s.dt;
      /* light on their feet between punches: a step back out of it, then round you, away from whoever else is at you */
      if (!s.busy && next > 0.3 && d < 1.7) {
        if ((turnIn -= s.dt) <= 0) { turnIn = 0.8 + s.rand() * 1.4; side = -side; }
        const mate = this.scenes.find((o) => o !== s && o.fighting && o.p && !o.p.down && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 1.1);
        if (mate) side = (mate.p.x - p.x) * -Math.sin(p.yaw) + (mate.p.z - p.z) * -Math.cos(p.yaw) > 0 ? -1 : 1;
        if (off > 0 && d < 1.45) { p.dir = Math.PI; p.want = 0.9; } else if (d < REACH && d > 0.7) { p.dir = side * Math.PI / 2; p.want = mate ? 1 : 0.65; }
      }
      if (s.counter && !s.busy) { s.counter = false; next = 0; }                             // off the block and straight back at you
      if (!s.busy && next <= 0 && d < REACH + 0.1 && !(this._turn > 0 && this._who !== s)) {      // one at a time: two at once is a beating, not a fight
        const clip = s.rand() < 0.35 ? 'punch_l' : 'punch', T = s.act(clip, { fade: 0.08, rate: 1.35 }); swings--; next = T + 0.35 + s.rand() * 0.9; off = 0.55 + T; p.want = 0; p.dir = 0; const blows = s.blows;
        this._turn = 1.1; this._who = s; s.row = 0;
        for (let t = 0; t < CLIPS[clip].at / 1.35;) { this.face(s, you.x, you.z, s.dt, 4); t += yield; }
        const wide = Math.abs(wrap(yawTo(you.x - p.x, you.z - p.z) - p.yaw));
        if (s.blows === blows && !s.busy && you.onFoot && this.range(s) < REACH + 0.15 && wide < 0.7) { this.hurt?.(0.05, p.x, p.z); this.thud?.(5); }      // step back and it is thin air
      }
      yield;
    }
    s.fighting = false; p.want = 0; p.posture = 'normal'; s.mark('spent'); if (!s.calmed) s.say('spent'); s.gesture('hands_on_hips'); yield* this.wait(s, 2.6); yield* this.home(s);
  }

  /** A gun, or a beating: hands up, backwards, and then as fast as they can. */
  *surrender(s) {
    const p = s.p, you = this.you; s.cowed = true; s.fighting = false; s.mark('hands up'); s.say(!this.threat(s) ? 'mercy' : s.kind === 'car' ? 'gun' : 'gunFoot'); p.posture = 'normal'; this.crowd.bodies?.habits[s.i].stop();
    let clear = 0;
    for (let t = 0; t < 5 && clear < 1.4;) { this.face(s, you.x, you.z, s.dt); p.up = Math.min(1, p.up + s.dt / 0.3); p.dir = Math.PI; p.want = t > 0.5 && this.range(s) < 6 ? 0.8 : 0; clear = this.threat(s) || (you.fists && this.range(s) < 1.8) ? 0 : clear + s.dt; t += yield; }
    p.want = 0; for (let t = 0; t < 0.25;) { p.up = Math.max(0, p.up - s.dt / 0.25); t += yield; }
    p.up = 0; s.mark('runs'); p.yaw = yawTo(p.x - you.x, p.z - you.z); p.dir = 0; p.hx = p.x; p.hz = p.z; p.panic = 9; p.speed = 1.3;       // the crowd takes it from here; the car stays where it is
  }
  *beaten(s) {
    const p = s.p, you = this.you;
    if (s.kind === 'brawl' && s.temper === 'fighter' && !s.rallied && s.rand() < 0.5 && this.crowd.bodies) {                 // up again, and not finished with you: once
      s.rallied = true; s.hp = 3; s.mark('rally'); for (let t = 0; (s.motion?.busy || t < 0.3) && t < 4;) t += yield;
      if (this.range(s) < 7) { yield* this.fight(s, 'rally'); return; }
    }
    s.mark('beaten'); for (let t = 0; t < 1.8;) t += yield; s.say('beaten'); s.gesture('calm_down'); for (let t = 0; t < 2.2;) { this.face(s, you.x, you.z, s.dt); p.dir = Math.PI; p.want = this.range(s) < 3 ? 0.9 : 0; t += yield; } p.dir = 0; yield* this.home(s);
  }
  *robbed(s) { const p = s.p; s.mark('robbed'); p.posture = 'normal'; p.want = 0; s.say('taken'); s.gesture('arms_wide'); for (let t = 0; t < 1.2;) { this.face(s, this.you.x, this.you.z, s.dt); t += yield; } yield* this.walk(s, () => this.you, 3, 3.4, 4); this.call?.(p.x, p.z, 6); s.say('gone'); s.gesture('shake_fist'); yield* this.wait(s, 2.5); p.posture = 'phone'; yield* this.wait(s, 5); p.speed = 1.3; }
  /** You hit them for nothing. What they do about it is who they are. */
  *brawl(s) {
    const p = s.p, you = this.you; s.mark('struck'); this.gather(s, true); yield* this.wait(s, 0.2);
    if (s.temper === 'timid') { yield* this.flees(s); return; }
    if (s.temper === 'shaken') { yield* this.surrender(s); return; }
    if (s.temper === 'loud') {                                   // cannot believe it; and if you are still there, it is on
      s.say('why'); for (let t = 0; t < 0.35 || s.busy > 0.1;) { this.face(s, you.x, you.z, s.dt, 9); p.want = 0; t += yield; }
      if (this.range(s) > 7) { s.gesture('shake_fist'); yield* this.ring(s, true); yield* this.home(s); return; }
    }
    yield* this.fight(s, s.temper === 'loud' ? null : 'square', 0.12);
  }
  /** Off, as fast as they can, and shouting. */
  *flees(s) { const p = s.p, you = this.you; s.mark('runs'); s.cowed = true; s.fighting = false; for (let t = 0; s.busy > 0.15 && t < 1;) t += yield; s.say('help'); p.yaw = yawTo(p.x - you.x, p.z - you.z); p.dir = p.want = 0; p.hx = p.x; p.hz = p.z; p.speed = 1.3; p.panic = 9; }
  /** A friend of theirs. */
  *helps(s) { s.mark('friend'); yield* this.wait(s, 0.5 + s.rand() * 0.7); s.say('friend'); if (!(yield* this.walk(s, () => this.you, 1.5, 3, 8))) { yield* this.home(s); return; } yield* this.fight(s, 'square'); }
  /** Back to the bit of pavement they came from, and on their way, away from you. */
  *leaves(s) {
    const p = s.p, w = s.was; s.mark('goes'); s.fighting = false; p.posture = 'normal'; p.dir = 0; p.headNod = 0;
    if (Math.hypot(w.x - p.x, w.z - p.z) > 1.5 || this.crowd.district?.roadDepth?.(p.x, p.z) < 0.8) yield* this.walk(s, () => w, 0.5, 1.5, 12);
    const away = yawTo(p.x - this.you.x, p.z - this.you.z); p.yaw = Math.abs(wrap(w.yaw - away)) < Math.PI / 2 ? w.yaw : w.yaw + Math.PI;
    p.want = 0; p.headYaw = 0; p.speed = Math.max(1.2, w.speed || 0); p.hx = p.x; p.hz = p.z;
  }
  *home(s) { if (s.kind !== 'car' && s.was) { yield* this.leaves(s); return; } if (s.kind === 'car' && s.v?.live) { yield* this.getIn(s); if (s.v) { s.mark('drives'); s.free = true; s.v.held = false; } } }

  /* ------------------------------------------------------- everybody else */

  /** A row stops people: they turn and look. In nine public fights out of ten somebody steps in (Philpot et al. 2020). */
  gather(s, fight = false) {
    const p = s.p, near = this.crowd.people.filter((q) => q.live && !q.scene && !q.down && !(q.panic > 0) && !q.cross && Math.hypot(q.x - p.x, q.z - p.z) < 16);
    for (const q of near) if (!(q.watch > 0) && this.rand() < 0.75) { q.wasYaw = q.yaw; q.watch = 7 + this.rand() * 9; q.yaw = yawTo(p.x - q.x, p.z - q.z); }
    if (s.helper || this.scenes.some((o) => o.kind === 'peace') || this.rand() > (s.kind === 'brawl' ? 0.3 : fight ? 0.6 : 0.3)) return;
    const q = near.filter((o) => !o.mate).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!q || !this.crowd.bodies) return;
    const h = s.helper = new Scene(this, 'peace', ++this.n); h.temper = 'peace'; h.at = { x: q.x, z: q.z, yaw: q.wasYaw ?? q.yaw, speed: q.speed }; h.take(q); this.scenes.push(h.run(this.peace(h, s)));
  }
  *peace(h, s) {
    h.mark('steps in'); yield* this.wait(h, 1.5 + h.rand() * 2);
    const spot = () => { const p = s.p ?? h.p, y = this.you, dx = p.x - y.x, dz = p.z - y.z, d = Math.hypot(dx, dz) || 1; return { x: p.x - dz / d * 1.1 - dx / d * 0.3, z: p.z + dx / d * 1.1 - dz / d * 0.3 }; };
    if (s.p && (yield* this.walk(h, spot, 0.45, 1.9, 10)) && s.p && !s.over) {
      h.say('peace'); h.gesture('calm_down');
      for (let t = 0; t < 2.6 && s.p;) { this.face(h, s.p.x, s.p.z, h.dt); if (this.threat(h)) { yield* this.surrender(h); return; } t += yield; }
      s.calmed = true; yield* this.wait(h, 2);
    }
    yield* this.walk(h, () => h.at, 0.5, 1.4, 20); h.p.yaw = h.at.yaw; h.p.speed = h.at.speed;
  }

  /** On foot: walk into somebody and they notice. */
  #shoulder(dt) {
    const y = this.you; if ((this._jostle -= dt) > 0 || !y.onFoot || y.speed < 1 || y.gun || this.scenes.some((s) => s.kind === 'walk')) return;
    for (const p of this.crowd.people) {
      if (!p.live || p.down || p.panic > 0 || Math.hypot(p.x - y.x, p.z - y.z) > 0.66 || (p.scene && p.scene.kind !== 'act')) continue;      // people are solid: 0.52 m is as near as you get
      p.scene?.leave(true); p.cross = null;
      this._jostle = 4; const s = new Scene(this, 'walk', ++this.n); const run = y.speed > 4; s.temper = this.#old(Object.assign(s, { i: this.crowd.people.indexOf(p) })) ? 'loud' : s.rand() < (run ? 0.75 : 0.4) ? 'fighter' : 'loud'; s.hard = run || s.temper === 'fighter'; const was = s.was = { x: p.x, z: p.z, yaw: p.yaw, speed: p.speed }; s.hp = TOUGH[s.temper].hp; s.take(p); this.scenes.push(s.run(this.jostled(s, was))); return;
    }
  }
  *jostled(s, was) {
    const p = s.p, hard = s.hard; s.mark('jostled'); s.act('stagger', { fade: 0.06, rate: 1.3 });
    const dx = p.x - this.you.x, dz = p.z - this.you.z, d = Math.hypot(dx, dz) || 1; for (let t = 0; t < 0.35;) { p.x += dx / d * 0.9 * s.dt; p.z += dz / d * 0.9 * s.dt; t += yield; }
    yield* this.wait(s, 0.3); s.say(hard ? 'jostleHard' : 'jostle'); s.gesture(hard ? 'point_at_you' : 'arms_wide');
    let why = yield* this.hold(s, s.temper === 'fighter' ? 1.3 : 2.4);
    if (why === 'gun') { yield* this.surrender(s); return; }
    if (s.temper === 'fighter' && !why && this.range(s) < 3) { yield* this.fight(s, 'square', 0.2); return; }       // still there: it is on
    p.want = 0; p.dir = 0; p.yaw = was.yaw; p.speed = was.speed;
  }
}
