import { mulberry32 } from '../core/rng.js';
import { inWall } from './crowd.js';
import { thingAt } from '../world/footThings.js';
import { lineSeconds } from './dialogue.js';

/**
 * The street goes about its business without you (2026-12-23; Arun: "they dont act").
 *
 * A few small scenes at a time near you: two people having a row that now and then
 * comes to blows with everybody looking, friends who meet and hug, somebody pacing
 * on the phone, sitting on a bench, waiting, taking a picture, late for the green
 * man. And they notice you: they jump back when you come running, wave, say things.
 *
 * Every scene is a generator, like roadRage.js, on bodies the crowd already has
 * (`p.scene`): no body, draw or triangle is added. crowd.js walks them where `want`,
 * `dir` and `yaw` say. Your fist, a car or a fright ends it for them (`leave`) and
 * roadRage.js takes over; a friend they stood with is then their `mate`, and helps.
 *
 * Nobody appears where you could see it: a second person is put down only out of
 * your sight or `SEEN` metres off, nearer than which the crowd itself puts people.
 */
export const MOST = 5, BODIES = 10;                // scenes at once, and people in them
export const NEAR = 38, SEEN = 25, GONE = 62;      // they start this close; a body may appear from here on; and are let go out there
const LINES = {
  phone: ['No. No, I said TUESDAY.', 'You are breaking up. Hello? Hello?', 'I am two minutes away. ...Ten. Ten minutes.', 'And then she just LEFT!', 'Tell him I am not paying for that.', 'Yeah. Yeah. Yeah. No.'],
  row: ['You SAID you would be here at six!', 'That is MY money!', 'Do not walk away from me!', 'You always do this. ALWAYS!', 'I saw the messages!', 'Oh, so it is my fault now?!', 'Say that again. Go on.', 'You owe me, and you know it!'],
  blows: ['Right, that is IT!', 'Do not TOUCH me!', 'Come on then!'],
  won: ['And stay down!', 'Tell your brother I said hello.', 'Anybody else?!'],
  sorry: ['Fine. FINE. Forget it.', 'We are done. Done!', 'I am not doing this in the street.'],
  crowd: ['Fight! FIGHT!', 'Hey, break it up!', 'Oh, that is going to hurt.', 'Is nobody going to stop them?'],
  hello: ['Heyyy! Look who it is!', 'There you are!', 'Oh my God, it has been ages!', 'My friend! How are you?'],
  chat: ['So how is the new place?', 'You look great, honestly.', 'Did you see the match?', 'We should get ramen.', 'He did WHAT?', 'I know, I know. Right?'],
  bye: ['Call me!', 'See you Friday!', 'Say hi to your mum!'],
  wait: ['Where IS he...', 'Ten minutes late. Typical.', 'Come on, come on...'],
  photo: ['One more...', 'Oh, that is a good one.', 'Hold on, the light is perfect.'],
  late: ['Wait, wait, hold the light!', 'Late, late, late!', 'Sorry! Coming through!'],
  whoa: ['Whoa!', 'Hey, watch it!', 'Slow down!', 'Where is the fire?!', 'Jeez!'],
  hi: ['Hey there.', 'Morning. Evening. Whatever.', 'All right?', 'Nice jacket.'],
  fighter: ['That is the one who hit somebody!', 'Stay away from that one.', 'I saw what you did.'],
  stars: ['The police are looking for you, you know!', 'I do not want any part of this.'],
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), yawTo = (dx, dz) => Math.atan2(-dz, dx);
const SHOUTS = ['point_at_you', 'arms_wide', 'are_you_mad', 'shake_fist', 'wave_off', 'facepalm'], FIDGETS = ['check_watch', 'scratch_head', 'yawn', 'rub_nape', 'scratch_nose', 'stretch', 'stroke_chin'];
/** Which way a bench's sitter looks: its back is on the asset's own -Z. */
export const benchFace = (b) => ({ x: -Math.sin(b.angle), z: Math.cos(b.angle) });
/** Both places on a bench: { x, z, yaw }, the feet's origin of a sitting body (its hips are 0.44 m behind that). */
export function seatsOn(b) {
  const f = benchFace(b), c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [-0.42, 0.42].map((u) => ({ x: b.x + c * u + f.x * 0.46, z: b.z + s * u + f.z * 0.46, yaw: yawTo(f.x, f.z) }));
}

export class StreetActs {
  /** deps: crowd, things() -> world.things, say(line, { p, i, x, z, angry }) , fight() -> has the player been hitting people, seed */
  constructor(deps) { Object.assign(this, deps); this.acts = []; this.rand = mulberry32((deps.seed ?? 1) * 5237 + 11); this.t = 1; this.nod = 2; this.quiet = 0; this.you = { x: 0, z: 0, speed: 0 }; this.was = null; this.stats = {}; this.clock = 0; this.mean = 0; }

  get busy() { let n = 0; for (const a of this.acts) n += a.cast.length; return n; }

  /* -------------------------------------------------- bodies, lent and given back */

  #take(act, p) {
    const i = this.crowd.people.indexOf(p), m = { act, p, i, hp: 3, busy: 0 };
    const scene = { kind: 'act', act, m, under: (car, q) => Math.hypot(car.x - q.x, car.z - q.z) < 1.7, leave: (hit) => this.#hurt(m, hit) };
    Object.assign(p, { scene, want: 0, dir: 0, posture: 'normal', lift: 0, up: 0, lean: 0, headYaw: 0, headNod: 0, pin: false, watch: 0, cross: null });
    act.cast.push(m); return m;
  }
  #free(m) {
    const p = m.p; m.act.cast = m.act.cast.filter((o) => o !== m); if (p.scene?.m !== m) return;
    p.scene = null; p.posture = null; p.lift = 0; p.speed = Math.max(1.1, p.speed || 0); p.hx = p.x; p.hz = p.z; this.crowd.bodies?.unstage(m.i);
  }
  /** Somebody or something got at one of them: the scene is over, and whoever was with them is on their side. */
  #hurt(m, hit = true) {
    const act = m.act, others = act.cast.filter((o) => o !== m), pal = others[0]; this.#end(act);
    if (hit && pal && !act.foes && !pal.p.down && !pal.p.mate && !m.p.mate) { m.p.mate = pal.p; pal.p.mate = m.p; m.p.met = pal.p.met = true; m.p.talks = true; pal.p.talks = false; }
  }
  #end(act) { act.over = true; for (const m of [...act.cast]) this.#free(m); }

  /** Pavement with room on it? */
  #room(x, z) {
    const C = this.crowd; if (C.district?.roadDepth && C.district.roadDepth(x, z) < 0.7) return false;
    if (inWall(C.solids?.(x, z), x, z, 0.4)) return false;
    return !thingAt(this.things?.()?.near(x, z, 2.6), x, z, 0.3);
  }
  /** Could you see somebody appear there? */
  #hidden(x, z) {
    const y = this.you, dx = x - y.x, dz = z - y.z, d = Math.hypot(dx, dz);
    return d > SEEN || (d > 7 && y.look !== undefined && Math.abs(wrap(yawTo(dx, dz) - y.look)) > 1.5);
  }
  #body(act, x, z, yaw, fit = null) { if (!this.#hidden(x, z) || !this.#room(x, z)) return null; const p = this.crowd.stepOut(x, z, yaw, this.you, fit); return p && !p.scene ? this.#take(act, p) : null; }
  #old(i) { const F = this.crowd.bodies?.fleet, n = F?.variants?.[F.variant[this.crowd.bodies.ids[i]]]?.name; return n === 'ruth' || n === 'walter'; }

  /* ----------------------------------------------------------------- what they can do */

  say(m, key) { const L = LINES[key], l = L[Math.floor(this.rand() * L.length)]; this.crowd.bodies?.say?.(m.i, l, lineSeconds(l)); this.onSay?.(l, { p: m.p, i: m.i, angry: ['row', 'blows', 'won', 'whoa', 'fighter'].includes(key) }); }
  gesture(m, name) { this.crowd.bodies?.gesture(m.i, name); }
  play(m, clip, o) { return this.crowd.bodies?.motion[m.i]?.play(clip, o) ?? 0.8; }
  face(m, x, z, dt, rate = 4.5) { const p = m.p, d = wrap(yawTo(x - p.x, z - p.z) - p.yaw); p.yaw += clamp(d, -rate * dt, rate * dt); p.headYaw = clamp(d, -1, 1); return Math.abs(d); }
  *pause(t) { while (t > 0) t -= yield; }
  *look(m, o, t) { while (t > 0) { const dt = yield; this.face(m, o.x, o.z, dt); t -= dt; } }
  /** There on foot, round what is in the way as far as a step aside does it. True when they got there. */
  *walk(m, x, z, pace = 1.3, near = 0.25, limit = 14) {
    const p = m.p; p.dir = 0; let side = 0;
    while (limit > 0) {
      const dt = yield; limit -= dt; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < near) { p.want = 0; p.dir = 0; return true; }
      const c = Math.cos(p.yaw), s = -Math.sin(p.yaw), b = d > 0.9 ? thingAt(this.things?.()?.near(p.x, p.z, 2.6), p.x + c * 0.8, p.z + s * 0.8, 0.3) : null;
      side = b ? side || ((b.x - p.x) * -s + (b.z - p.z) * c > 0 ? 1 : -1) : 0;
      const off = wrap(yawTo(dx, dz) - p.yaw); p.yaw += clamp(off, -6 * dt, 6 * dt); p.headYaw = 0; p.dir = side * 1.1;
      p.want = Math.abs(off) > 1.2 ? 0.3 : Math.min(pace, 0.4 + (d - near) * 1.8);
    }
    p.want = 0; p.dir = 0; return false;
  }

  /* ------------------------------------------------------------------------- the scenes */

  *phone(a) {
    const [m] = a.cast, p = m.p, x = p.x, z = p.z, yaw = p.yaw; p.posture = 'phone';
    for (let n = 0, k = 1; n < 6; n++, k = -k) {
      if (this.rand() < 0.8) this.say(m, 'phone');
      const r = 1.2 + this.rand() * 1.4, gx = x + Math.cos(yaw) * r * k, gz = z - Math.sin(yaw) * r * k;
      if (this.#room(gx, gz)) yield* this.walk(m, gx, gz, 0.9, 0.3, 6); yield* this.pause(1 + this.rand() * 3);
    }
  }
  *waits(a) { const [m] = a.cast; for (let n = 0; n < 5; n++) { const t = 3 + this.rand() * 3; this.gesture(m, n % 2 ? FIDGETS[Math.floor(this.rand() * FIDGETS.length)] : 'check_watch'); if (n === 2) this.say(m, 'wait'); const h = (this.rand() - 0.5) * 1.8; for (let u = 0; u < t;) { const dt = yield; u += dt; m.p.headYaw += (h - m.p.headYaw) * Math.min(1, dt * 2.5); } } m.p.headYaw = 0; }
  *photo(a) { const [m] = a.cast, p = m.p; for (let n = 0; n < 3; n++) { this.gesture(m, 'take_photo'); if (n) this.say(m, 'photo'); yield* this.pause(4.4); const yaw = p.yaw + (this.rand() - 0.5) * 1.6; for (let u = 0; u < 1;) { const dt = yield; u += dt; p.yaw += clamp(wrap(yaw - p.yaw), -2 * dt, 2 * dt); } const x = p.x + Math.cos(p.yaw), z = p.z - Math.sin(p.yaw); if (this.#room(x, z)) yield* this.walk(m, x, z, 0.8, 0.2, 3); } }
  /** Late for the green man: over the road at a run. */
  *late(a) { const [m] = a.cast, p = m.p, x = p.x + p.ox, z = p.z + p.oz; this.say(m, 'late'); yield* this.walk(m, x, z, 3.6, 0.4, 14); this.gesture(m, 'sore_back'); p.crossed = true; yield* this.pause(2.5); }
  *sits(a) {
    const [m] = a.cast, p = m.p, s = a.seat;
    if (!a.there) { if (!(yield* this.walk(m, s.x, s.z, 1.2, 0.22, 25))) return; for (let d = 9; Math.abs(d) > 0.06;) { const dt = yield; d = wrap(s.yaw - p.yaw); p.yaw += clamp(d, -3.5 * dt, 3.5 * dt); } }
    p.x = s.x; p.z = s.z; p.yaw = s.yaw; p.posture = this.rand() < 0.35 ? 'sit_crossed' : 'sit';
    for (let t = 40 + this.rand() * 60, g = 5; t > 0;) { const dt = yield; t -= dt; if ((g -= dt) <= 0) { g = 6 + this.rand() * 8; this.gesture(m, ['check_watch', 'scratch_nose', 'rub_nape', 'yawn', 'stroke_chin'][Math.floor(this.rand() * 5)]); } const y = this.you, w = wrap(yawTo(y.x - p.x, y.z - p.z) - p.yaw), see = y.onFoot && Math.hypot(y.x - p.x, y.z - p.z) < 5 && Math.abs(w) < 1.2; p.headYaw += ((see ? w : 0) - p.headYaw) * Math.min(1, dt * 3); }
    p.headYaw = 0; p.posture = 'normal'; yield* this.pause(2.8);
  }
  *meet(a) {
    const [m, o] = a.cast, p = m.p, q = o.p; this.gesture(o, 'arms_wide'); this.say(o, 'hello'); this.play(m, 'wave', { fade: 0.2, rate: 1.2 });
    const hug = this.rand() < 0.55, r = hug ? 0.5 : 0.92;
    for (let t = 0; t < 14 && Math.hypot(p.x - q.x, p.z - q.z) > r + 0.04;) { const dt = yield; t += dt; const d = Math.hypot(p.x - q.x, p.z - q.z), off = this.face(o, p.x, p.z, dt, 6); this.face(m, q.x, q.z, dt); q.want = off > 1 ? 0.2 : Math.min(1.7, Math.max(0.25, (d - r) * 1.6)); }
    q.want = 0; this.gesture(m, hug ? 'hug' : 'handshake'); this.gesture(o, hug ? 'hug' : 'handshake');
    yield* this.pause(3); if (hug) { for (let t = 0; t < 0.9;) { const dt = yield; t += dt; q.dir = Math.PI; q.want = 0.6; } q.want = 0; q.dir = 0; }
    for (let n = 0, T = 4 + Math.floor(this.rand() * 4); n < T; n++) { const [s, l] = n % 2 ? [m, o] : [o, m]; s.p.posture = 'talk'; l.p.posture = 'listen'; this.say(s, 'chat'); for (let t = 0; t < 3.4;) { const dt = yield; t += dt; this.face(m, q.x, q.z, dt); this.face(o, p.x, p.z, dt); } }
    p.posture = q.posture = 'normal'; this.say(o, 'bye'); this.play(o, 'wave', { fade: 0.2, rate: 1.2 }); yield* this.pause(1.8); q.yaw += Math.PI;
  }
  *row(a) {
    const [m, o] = a.cast, p = m.p, q = o.p; a.foes = true;
    for (let n = 0, T = 5 + Math.floor(this.rand() * 4); n < T; n++) {
      const s = n % 2 ? m : o, l = n % 2 ? o : m; s.p.posture = 'normal'; this.say(s, 'row'); this.gesture(s, SHOUTS[Math.floor(this.rand() * SHOUTS.length)]); if (n > 2) this.watch(a, 0.35);
      for (let t = 0; t < 2.5;) { const dt = yield; t += dt; this.face(s, l.p.x, l.p.z, dt); this.face(l, s.p.x, s.p.z, dt); const d = Math.hypot(p.x - q.x, p.z - q.z); s.p.dir = 0; s.p.want = d > 0.95 ? 0.6 : 0; if (d < 0.7) { l.p.dir = Math.PI; l.p.want = 0.7; } else l.p.want = 0; }
    }
    p.want = q.want = p.dir = q.dir = 0;
    if (!a.angry) { this.say(o, 'sorry'); this.gesture(o, 'wave_off'); yield* this.pause(1.8); q.yaw = p.yaw; return; }
    yield* this.blows(a);
  }
  /** It comes to blows. One at a time, wide and slow, until somebody is on the pavement. */
  *blows(a) {
    const [m, o] = a.cast, p = m.p, q = o.p; a.fight = true; this.say(o, 'blows'); p.posture = q.posture = 'guard'; this.watch(a, 0.9); let next = 0.6, who = this.rand() < 0.5 ? m : o, shout = 3;
    for (let t = 0; t < 30;) {
      const dt = yield; t += dt; next -= dt; const d = Math.hypot(p.x - q.x, p.z - q.z);
      if ((shout -= dt) <= 0) { shout = 5; this.watch(a, 0.8); this.heckle(a); }
      for (const [s, l] of [[m, o], [o, m]]) { this.face(s, l.p.x, l.p.z, dt, 6); s.p.dir = 0; s.p.want = 0; if (d > 1.08) s.p.want = 1.1; else if (d < 0.75) { s.p.dir = Math.PI; s.p.want = 0.7; } else if (next > 0.35) { s.p.dir = (s === m ? 1 : -1) * Math.PI / 2; s.p.want = 0.45; } }
      if (next > 0 || d > 1.25) continue;
      const s = who, l = s === m ? o : m, left = this.rand() < 0.4; who = this.rand() < 0.7 ? l : s; this.play(s, left ? 'punch_l' : 'punch', { fade: 0.08, rate: 1.35 }); s.p.want = l.p.want = 0;
      for (let u = 0, hit = left ? 0.41 : 0.28; u < hit;) { const e = yield; u += e; t += e; this.face(s, l.p.x, l.p.z, e, 5); }
      if (this.rand() < 0.3) this.play(l, 'block', { fade: 0.05, rate: 2 }); else {
        this.thud?.(l.p.x, l.p.z);
        if (--l.hp <= 0) { const dx = l.p.x - s.p.x, dz = l.p.z - s.p.z, n = Math.hypot(dx, dz) || 1; l.p.down = 0.001; l.p.dead = false; l.p.vx = dx / n * 1.2; l.p.vz = dz / n * 1.2; this.#free(l); s.p.posture = 'normal'; s.p.want = 0; yield* this.pause(0.5); this.say(s, 'won'); this.gesture(s, 'arms_wide'); yield* this.pause(2.2); s.p.yaw += Math.PI * 0.8; s.p.speed = 1.6; return; }
        this.play(l, 'stagger', { fade: 0.05, rate: 1.4 });
      }
      next = 0.75 + this.rand() * 0.9;
    }
    p.posture = q.posture = 'normal'; this.say(m, 'sorry'); this.gesture(o, 'hands_on_hips'); yield* this.pause(2.5);
  }
  *dodge(a) { const [m] = a.cast, p = m.p, y = this.you; if (this.quiet <= 0) this.say(m, 'whoa'); for (let t = 0; t < 0.8;) { const dt = yield; t += dt; this.face(m, y.x, y.z, dt, 9); p.dir = Math.PI; p.want = this.#room(p.x - Math.cos(p.yaw) * 0.6, p.z + Math.sin(p.yaw) * 0.6) ? 1.7 : 0; } p.want = 0; p.dir = 0; this.gesture(m, this.rand() < 0.5 ? 'arms_wide' : 'wave_off'); yield* this.look(m, y, 1.6); }
  *notice(a) { const [m] = a.cast, y = this.you; yield* this.look(m, y, 0.5); if (a.key === 'hi' && this.rand() < 0.6) this.play(m, 'wave', { fade: 0.2, rate: 1.2 }); else if (a.key !== 'hi') this.gesture(m, this.rand() < 0.5 ? 'point_at_you' : 'calm_down'); this.say(m, a.key); yield* this.look(m, y, 2.2); }

  /** The people round about stop and look. */
  watch(a, share) { const p = a.cast[0]?.p; if (p) for (const q of this.crowd.people) if (q.live && !q.scene && !q.down && !(q.panic > 0) && !q.cross && !(q.watch > 0) && Math.hypot(q.x - p.x, q.z - p.z) < 14 && this.rand() < share) { q.wasYaw = q.yaw; q.watch = 5 + this.rand() * 6; q.yaw = yawTo(p.x - q.x, p.z - q.z); } }
  heckle(a) { const c = a.cast[0]?.p, k = c ? this.crowd.people.findIndex((q) => q.live && q.watch > 0 && !q.scene && Math.hypot(q.x - c.x, q.z - c.z) < 14) : -1; if (k >= 0) this.say({ p: this.crowd.people[k], i: k }, 'crowd'); }

  /* ---------------------------------------------------------------------- what happens next */

  begin(kind, cast, extra = {}) {
    const a = { kind, cast: [], over: false, t: 0, ...extra }; if (cast) this.#take(a, cast);
    a.script = this[kind](a); this.acts.push(a); this.stats[kind] = (this.stats[kind] ?? 0) + 1; return a;
  }
  /** One try at one scene. Pure luck which; what the place allows. */
  #start() {
    const y = this.you, C = this.crowd, free = C.people.filter((p) => p.live && !p.scene && !p.down && !p.mate && !p.cross && !(p.panic > 0) && !(p.watch > 0) && !p.kerbWait && Math.abs(p.x - y.x) < NEAR && Math.abs(p.z - y.z) < NEAR && Math.hypot(p.x - y.x, p.z - y.z) > 6);
    const has = (k) => this.acts.some((a) => a.kind === k), r = this.rand(), two = this.busy + 2 <= BODIES;
    if (r < 0.3 && !(C.rain > 0.3) && this.acts.filter((a) => a.kind === 'sits').length < 2) { if (this.#bench(free)) return true; }
    if (r < 0.62 && two) {
      const kind = has('row') || (r > 0.45 && !has('meet')) ? 'meet' : 'row', near = kind === 'meet' ? 4 : 0.95;
      /* beside somebody who is there already, where you cannot see the other one come from nowhere; else both of them */
      const spots = free.filter((p) => this.#room(p.x, p.z)).map((p) => ({ p, x: p.x + Math.cos(p.yaw) * near, z: p.z - Math.sin(p.yaw) * near }));
      for (const { p, x, z } of spots) if (this.#hidden(x, z) && this.#room(x, z) && !this.#old(C.people.indexOf(p))) {
        const a = { cast: [] }, o = this.#body(a, x, z, p.yaw + Math.PI, (w) => w.name !== 'ruth' && w.name !== 'walter'); if (!o) return false;
        const b = this.begin(kind, p, { angry: this.rand() < 0.45 }); o.act = b; o.p.scene.act = b; b.cast.push(o); return true;
      }
    }
    const p = free.length ? free[Math.floor(this.rand() * free.length)] : null; if (!p) return false;
    if (p.j && !p.crossed && Number.isFinite(p.ox) && Math.hypot(p.j.x - p.x, p.j.y - p.z) < 14 && this.#clear(p) && !has('late') && this.rand() < 0.5) { this.begin('late', p); return true; }
    const kinds = ['phone', 'waits', 'photo'].filter((k) => this.acts.filter((a) => a.kind === k).length < (k === 'photo' ? 1 : 2)); if (!kinds.length || !this.#room(p.x, p.z)) return false;
    this.begin(kinds[Math.floor(this.rand() * kinds.length)], p); return true;
  }
  /** No car on its way through the line they would run. */
  #clear(p) {
    const x = p.x + p.ox, z = p.z + p.oz; if (!this.#room(x, z)) return false;
    return !(this.cars?.(p.x + p.ox / 2, p.z + p.oz / 2) ?? []).some((c) => Math.hypot(c.x - p.x - p.ox / 2, c.z - p.z - p.oz / 2) < 22 && (c.speed ?? 1) > 0.5);
  }
  #bench(free) {
    const y = this.you, T = this.things?.(); if (!T) return false;
    const taken = this.acts.map((a) => a.seat).filter(Boolean), list = T.near(y.x, y.z, NEAR).filter((b) => /bench$/.test(b.thing) && Math.hypot(b.x - y.x, b.z - y.z) < NEAR + 12);
    for (let n = 0; n < Math.min(3, list.length); n++) {
      const b = list[Math.floor(this.rand() * list.length)], s = seatsOn(b)[this.rand() < 0.5 ? 0 : 1]; if (taken.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 0.5)) continue;
      const d = this.crowd.district; if ((d?.roadDepth && d.roadDepth(s.x, s.z) < 0.2) || inWall(this.crowd.solids?.(s.x, s.z), s.x, s.z, 0.15)) continue;      // its feet are in the road, or it faces a wall
      const p = free.filter((q) => Math.hypot(q.x - s.x, q.z - s.z) < 14).sort((u, v) => Math.hypot(u.x - s.x, u.z - s.z) - Math.hypot(v.x - s.x, v.z - s.z))[0];
      if (p) { this.begin('sits', p, { seat: s }); return true; }
      if (this.#hidden(s.x, s.z)) { const q = this.crowd.stepOut(s.x, s.z, s.yaw, y); if (!q || q.scene) return false; const a = this.begin('sits', q, { seat: s, there: true }); const M = this.crowd.bodies?.motion[a.cast[0].i]; q.posture = 'sit'; if (M) M.reset(0); return true; }
    }
    return false;
  }
  /** What you do is seen: you come running, you stand about, you have just hit somebody. */
  #react(dt) {
    const y = this.you, w = this.was; this.nod -= dt; this.quiet -= dt; this.mean = this.fight?.() ? 25 : Math.max(0, this.mean - dt);
    if (y.onFoot && w && y.speed > 4.4 && dt > 0) {
      const c = (y.x - w.x) / dt / y.speed, s = (y.z - w.z) / dt / y.speed;
      for (const p of this.crowd.people) {
        const dx = p.x - y.x, dz = p.z - y.z; if (!p.live || Math.abs(dx) > 3.2 || Math.abs(dz) > 3.2 || p.down || p.panic > 0 || p.cross || (p.scene && !['phone', 'waits', 'photo'].includes(p.scene.act?.kind))) continue;
        const on = dx * c + dz * s, off = Math.abs(dx * s - dz * c); if (on < 1 || on > 3 || off > 0.8 || p.dodged > this.clock - 5) continue;      // right at them, half a second away
        p.dodged = this.clock; p.scene?.leave(false); this.begin('dodge', p); this.quiet = 2.5; break;
      }
    }
    if (this.nod > 0 || !y.onFoot || y.speed > 3.6) return; this.nod = 1;
    if (this.fight?.()) return;
    const p = this.crowd.people.find((q) => { const dx = y.x - q.x, dz = y.z - q.z, d = Math.hypot(dx, dz); return q.live && !q.scene && !q.down && !q.mate && !q.cross && !(q.panic > 0) && d > 1.6 && d < 6.5 && Math.abs(wrap(yawTo(dx, dz) - q.yaw)) < 0.9 && !(q.dodged > this.clock - 40); });
    if (!p || this.rand() > 0.35) return; p.dodged = this.clock; this.nod = 9 + this.rand() * 8; this.begin('notice', p, { key: y.stars >= 1 ? 'stars' : this.mean > 0 ? 'fighter' : 'hi' });
  }

  update(dt, you) {
    Object.assign(this.you, you); this.clock += dt; const y = this.you;
    this.#react(dt); (this.was ??= {}).x = y.x; this.was.z = y.z;
    for (const a of this.acts) {
      if (a.over) continue; a.t += dt; const m = a.cast[0];
      if (!m || a.cast.some((o) => o.p.scene?.m !== o || !o.p.live)) { this.#end(a); continue; }
      const bad = a.cast.find((o) => o.p.down || o.p.panic > 0); if (bad) { this.#hurt(bad, false); continue; }
      if (Math.hypot(m.p.x - y.x, m.p.z - y.z) > GONE || a.t > 130) { this.#end(a); continue; }
      if (a.script.next(dt).done) this.#end(a);
    }
    if (this.acts.some((a) => a.over)) this.acts = this.acts.filter((a) => !a.over);
    if ((this.t -= dt) > 0) return; this.t = 0.8;
    if (y.stars >= 2 || (!y.onFoot && y.speed > 14) || this.acts.length >= MOST || this.busy >= BODIES) return;
    if (this.#start()) this.t = 1.6;
  }
}
