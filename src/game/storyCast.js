import { groundHeightAt } from '../world/metrics.js';
import { CREW_LINES } from './campaign.js';
import { CAST, wear } from '../world/looks.js';

/**
 * The cast in person (2026-12-23; Arun: "story should improvise"). Until now Mika
 * and the rest were subtitles. Now whoever gives you the next job stands by its
 * ring, whoever a step sends you to is there, they come up to you, and while they
 * talk the camera is theirs: a scene, with bars, cut line by line, that any key
 * ends. The bodies are the crowd's own (crowd.js stepOut), so nothing more is drawn.
 *
 * It decides nothing in the story: storyMissions.js says the lines, this looks at
 * who is speaking. Nobody there, police about, or `?noscenes`: the lines are heard
 * as before. main.js holds your controls while `on`.
 */

/** Which body, and what they wear. `like`: one of world/humans.js's people, always the same one. */
export const LOOKS = Object.fromEntries(['mika', 'teddy', 'oda', 'pip', 'vale', 'strake'].map((n) => [n, { like: CAST[n].body, over: wear(n) }]));      // world/looks.js, docs/LOOKS.md

/** Who waits at a step: job -> step number -> name. The numbers are the job's own, before `if` takes any out, so they are kept on the step (`meet`). */
export const MEET = {
  first_train: { last: 'mika' },
  crew_1: { 2: 'mika' }, crew_2: { 2: 'mika' }, crew_3: { 2: 'mika' }, crew_4: { 2: 'mika' },
  camp_1: { 0: 'teddy', 1: 'mika' }, camp_2: { 2: 'oda', 3: 'oda' }, camp_3: { last: 'pip' }, sea_1: { 1: 'teddy' }, sea_2: { 0: 'oda' }, camp_4: { 0: 'vale', 2: 'mika' }, camp_5: { last: 'mika' },
  camp_6: { last: 'mika' }, camp_7: { last: 'mika' }, camp_8: { 0: 'vale', last: 'oda' }, camp_9a: { 0: 'teddy' }, camp_9b: { last: 'vale' }, camp_10: { last: 'mika' }, camp_11: { 0: 'mika', last: 'oda' },
};
export function addMeetings(defs) {
  for (const d of defs) for (const [k, who] of Object.entries(MEET[d.id] ?? {})) { const s = d.steps[k === 'last' ? d.steps.length - 1 : +k]; if (s) s.meet = who; }
  return defs;
}
/** Who is standing by the ring of the next job: whoever speaks first in its call. */
export const giverOf = (def) => (def.call ?? CREW_LINES[def.id]?.call ?? []).map(([w]) => w).find((w) => LOOKS[w]) ?? null;

const OPEN = 0.24;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NEAR = 75, FAR = 130, TALK = 26, LONGEST = 30;
export const HEAD = 5;                                   // skeleton.json's joint
const SPOKEN = new Set(['call', 'step', 'end']);

/** The pavement nearest to (x, z), not on top of it: where somebody would wait. `open`: off the streets (the sand) stand right there. */
export function standAt(x, z, district, blocked, far = 16) {
  let best = null, d = Infinity;
  for (let r = 2; r <= far; r += 1) for (let a = 0; a < 16; a++) {
    const px = x + Math.cos(a / 8 * Math.PI) * r, pz = z + Math.sin(a / 8 * Math.PI) * r, t = district.tarmacDepth(px, pz);
    if (t < 0.7 || blocked(px, pz) || district.inWater?.(px, pz)) continue;
    const cost = r + Math.max(0, t - 3) * 0.6; if (cost < d) { d = cost; best = { x: px, z: pz }; }
  }
  return best;
}

export class StoryCast {
  /** deps: { crowd(), district, blocked(x, z), clear(x, y, z, dx, dy, dz, r) -> metres free, talk } */
  constructor(deps) { Object.assign(this, deps); this.actors = new Map(); this.lent = []; this.on = false; this.t = 0; this.shot = 0; this.last = null; this.cool = 0; this.gone = {}; this.spots = new Map(); }

  /** Is this one of the cast close enough to be talking to your face, not to your phone? */
  here(who, you, r = TALK) { const a = this.actors.get(who); return !!a && !a.p.down && Math.hypot(a.p.x - you.x, a.p.z - you.z) < r; }

  /** The same, for storyMissions.js, which does not know where you stand. */
  met(who) { return !!this.you && this.here(who, this.you); }

  #enter(who, at, you) {
    const C = this.crowd(), B = C?.bodies, L = LOOKS[who]; if (!B?.ready || !L) return;
    const key = `${at.x}|${at.z}`; if (!this.spots.has(key)) this.spots.set(key, standAt(at.x, at.z, this.district, this.blocked));
    const s = this.spots.get(key); if (!s || Math.hypot(s.x - you.x, s.z - you.z) < 3) return;
    const taken = new Set(this.lent.map((l) => l.i));
    const me = B.fleet.variants.findIndex((v) => v.name === L.like); if (me < 0) return;
    const p = C.stepOut(s.x, s.z, Math.atan2(-(at.z - s.z), at.x - s.x), you); if (!p) return;
    const i = C.people.indexOf(p); if (taken.has(i)) { p.live = false; C.gone(i); return; }
    const a = { who, p, i, home: s, waved: false, under: (car) => Math.hypot(car.x - p.x, car.z - p.z) < 1.2, leave: () => this.#exit(a) };
    Object.assign(p, { scene: a, want: 0, dir: 0, posture: 'normal', lift: 0, up: 0, lean: 0, headYaw: 0, headNod: 0, pin: false, panic: 0, watch: 0 });
    const id = B.ids[i], v = B.fleet.variant[id]; B.fleet.dress(id, me, 0, L.over);      /* anybody's body, Mika's face: it has to be the same Mika every time */ this.lent.push({ i, id, v, p });
    this.actors.set(who, a);
  }
  /** The part is over: somebody walking off down the street, in the same clothes until nobody can see them change. */
  #exit(a) { this.actors.delete(a.who); const p = a.p; if (p.scene === a) { p.scene = null; p.posture = null; p.eyes = false; p.speed = 1.3; this.crowd()?.bodies?.unstage(a.i); } }

  /** The scene is cut short: what was being said is over, the job goes on. */
  skip() { if (!this.on || this.t < 0.5) return false; this.talk.skip(...SPOKEN); this.#cut(); return true; }
  #cut() { this.on = false; this.cool = 1.5; this.last = null; }

  /**
   * Once a frame, before the crowd moves. `you`: { x, z, yaw, speed, onFoot }.
   * `want`: [{ who, at }] who should be about. `calm`: no police, no fight, nobody dying, nothing open.
   */
  update(dt, you, want, calm) {
    this.you = you; const C = this.crowd(), T = this.talk; this.cool = Math.max(0, this.cool - dt);
    this.lent = this.lent.filter((l) => { if (l.p.scene || (l.p.live && Math.hypot(l.p.x - you.x, l.p.z - you.z) < 90)) return true; C?.bodies?.fleet.dress(l.id, l.v, l.i + 1); return false; });
    for (const { who, at } of want) {
      if (this.actors.has(who) || (this.gone[who] ?? 0) > 0) continue;
      if (Math.hypot(at.x - you.x, at.z - you.z) < NEAR) this.#enter(who, at, you);
    }
    for (const k in this.gone) this.gone[k] -= dt;
    const line = T.line, speaks = line && SPOKEN.has(line.tag);
    for (const a of [...this.actors.values()]) {
      const { p } = a, d = Math.hypot(p.x - you.x, p.z - you.z), due = want.some((w) => w.who === a.who);
      if (p.scene !== a || !p.live || p.down || p.panic > 0) { this.gone[a.who] = 60; if (p.down) a.hurt = true; this.actors.delete(a.who); if (p.scene === a) { p.scene = null; p.posture = null; C.bodies?.unstage(a.i); } if (a.hurt) this.onHurt?.(a.who); continue; }
      if (d > FAR || (!due && !T.busy && !this.on)) { this.#exit(a); continue; }
      const mine = speaks && line.who === a.who, to = Math.atan2(-(you.z - p.z), you.x - p.x), near = d < 26;
      if (!a.waved && d < 24 && calm) { a.waved = true; C.bodies.motion[a.i]?.play('wave'); }
      /* They come up to you, and stop where you would talk to somebody: an arm and a half on foot, at the car's side in it. */
      const gap = you.onFoot ? 1.9 : 2.7, go = near && calm && you.speed < 1.5 && (speaks || d < 9) && d > gap + (a.go ? 0 : 0.7) && Math.hypot(p.x - a.home.x, p.z - a.home.z) < 14;
      a.go = go;
      /* In a scene they stand a little open to the lens, as an actor does: from 30 degrees round, Mika's hair hid her face. */
      const open = this.on && this.partner === a && this.face && this.set && this.shot % 4 !== 3 ? this.set.s * OPEN : 0, turn = wrap(to + open - p.yaw);
      if (near) p.yaw += Math.max(-3 * dt, Math.min(3 * dt, turn));
      p.want = go && Math.abs(turn) < 0.7 ? 1.35 : 0; p.posture = p.want ? 'normal' : mine || (this.on && this.last?.who === a.who) ? 'talk' : (speaks || this.on) && near ? 'listen' : 'normal';
      if (mine && (line !== a.line || T.left > a.left + 0.1)) C.bodies.say?.(a.i, line.text, T.left); else if (!mine && a.line) C.bodies.hush?.(a.i);      // lips and hands (speech.js); a line that comes back after the menu starts again
      a.line = mine ? line : null; a.left = T.left;
      p.eyes = near && !p.want && (mine || this.on || speaks);                                                    // on you while there is talk (world/eyeContact.js)
      p.headNod = mine ? Math.sin(this.k * 5.1) * 0.05 + Math.sin(this.k * 2.3) * 0.06 : 0;                // a head moves with what it says
      p.headYaw += ((near && Math.abs(turn) < 1.3 ? turn * 0.7 : 0) - p.headYaw) * Math.min(1, dt * 5);
    }
    /* A scene: somebody of the cast is in front of you, and they (or whoever is on the line with them) are talking. */
    const partner = [...this.actors.values()].filter((a) => Math.hypot(a.p.x - you.x, a.p.z - you.z) < TALK).sort((a, b) => (b.who === line?.who) - (a.who === line?.who))[0];
    const going = speaks || (this.on && T.queue.length > 0 && SPOKEN.has(T.queue[0].tag) && T.queue[0].wait < 2);
    if (!this.on) { if (speaks && partner && line.who === partner.who && calm && you.speed < 3 && this.cool <= 0) { this.on = true; this.t = 0; this.shot = 0; this.last = null; this.k = 0; } } else if (!going || !partner || !calm || this.t > LONGEST) this.#cut();
    if (!this.on) return;
    this.t += dt; this.k += dt; this.partner = partner;
    if (speaks && line !== this.last) { if (this.last) this.shot++; this.last = line; this.k = 0; this.face = line.who === partner.who; this.set = null; }
  }

  /** A lamp on their face: a headlight spot the city is not using (lighting.js), lent after it has been set for this frame. No light is added. */
  light(spot, night) {
    if (!this.on || !this.key || !spot) { if (this.lit) { this.lit.intensity = 0; this.lit.color.copy(this.was); this.lit = null; } return; }
    if (!this.lit) { this.lit = spot; this.was = spot.color.clone(); }
    spot.color.setHex(0xffdcb4); spot.position.set(this.key.x, this.key.y, this.key.z); spot.target.position.set(this.key.at.x, this.key.at.y, this.key.at.z); spot.target.updateMatrixWorld(); spot.intensity = 4 + 14 * night;
  }

  /** The lens for this moment. After every other camera. */
  frame(camera, you) {
    if (!this.on) { if (this.fov) { camera.fov = this.fov; this.fov = 0; camera.updateProjectionMatrix(); } return false; }
    this.fov ||= camera.fov;
    const p = this.partner.p, yy = groundHeightAt(you.x, you.z), B = this.crowd().bodies;
    const tall = B.fleet.jointsOf(B.ids[this.partner.i])[HEAD * 3 + 1] + 0.06;                                    // where this one's head really is: down a kerb, up a step
    this.tall = this.k < 0.05 || !this.tall ? tall : this.tall + (tall - this.tall) * 0.12;
    const A = { x: p.x, y: this.tall, z: p.z }, Y = { x: you.x, y: yy + (you.onFoot ? 1.55 : 1.05), z: you.z }, to = Math.atan2(-(Y.z - A.z), Y.x - A.x);
    const flip = this.shot % 2 ? -1 : 1, wide = !this.face || this.shot % 4 === 3, push = Math.min(1, this.k / 5);
    /* [angle off the line between you, how far, how high, what it looks at, lens]: their face from beside your shoulder; the other side, closer; or both of you from the side. */
    const mid = { x: (A.x + Y.x) / 2, y: (A.y + Y.y) / 2 - 0.15, z: (A.z + Y.z) / 2 }, span = Math.hypot(A.x - Y.x, A.z - Y.z);
    const plan = (s) => (wide ? { at: mid, a: to + s * 1.35, r: 2.6 + span * 0.75, h: 0.25, fov: 40 } : { at: A, a: to + s * (this.shot ? 0.38 : 0.42), r: (this.shot ? 1.35 : 1.75) - push * 0.12, h: 0.04, fov: 34 });
    if (!this.set) {                                                       // which side has room: chosen once a shot
      const free = (s) => { const q = plan(s); return Math.min(q.r, this.clear(q.at.x, q.at.y, q.at.z, Math.cos(q.a), 0, -Math.sin(q.a), q.r + 0.3) - 0.25); };
      const one = free(flip), two = free(-flip); this.set = one > plan(flip).r * 0.8 || one >= two ? { s: flip, r: one } : { s: -flip, r: two };
    }
    const q = plan(this.set.s), r = Math.max(0.8, Math.min(q.r, this.set.r));
    camera.position.set(q.at.x + Math.cos(q.a) * r, q.at.y + q.h, q.at.z - Math.sin(q.a) * r);
    camera.lookAt(q.at.x, q.at.y - (wide ? 0 : 0.12), q.at.z);
    this.key = { x: q.at.x + Math.cos(to + this.set.s * 0.9) * 2.4, y: q.at.y + 0.9, z: q.at.z - Math.sin(to + this.set.s * 0.9) * 2.4, at: A };
    if (Math.abs(camera.fov - q.fov) > 0.01) { camera.fov = q.fov; camera.updateProjectionMatrix(); }
    return true;
  }
}
