import { Color } from 'three';
import { BikeFleet, setBikeNight } from '../world/bikeModel.js';
import { BikePark, PAINT } from '../world/bikePark.js';
import { groundHeightAt } from '../world/metrics.js';
import { HD, toWorld } from '../world/stores.js';
import { BikeHud } from '../ui/bikeHud.js';
import { BikeSound } from './bikeSound.js';
import { BikeRamps } from '../world/bikeRamps.js';
import { Cycling, HINTS } from './cycling.js';
import { Cyclists } from './cyclists.js';

/**
 * All the bicycles of the game in one place (2026-12-22), so main.js needs a line here and there:
 * the parked ones (world/bikePark.js), yours (cycling.js) and the street's (cyclists.js), drawn by
 * one fleet (world/bikeModel.js). `?nobikes` is the switch.
 *
 * `g`: { scene, district, world, onFoot, audio, stores, solid, shadows, lite, touch, flash, hurt, dead, stunt(event) (paid and counted, game/stunts.js), crime(speed), rage(person) -> true when it took them, wet() }
 */
const THUMB = {
  [HINTS.ride]: 'STICK OR PEDAL TO GO · HOLD HOP TO GO HIGHER · EXIT TO GET OFF', [HINTS.wheel]: 'HOLD TRICK · FRONT WHEEL UP, PEDAL AND BRAKE BALANCE IT · BRAKE THEN TRICK · STOPPIE, OR A SKID WITH THE STICK OVER',
  [HINTS.air]: 'IN THE AIR · STICK SIDEWAYS SPINS · DOWN BACKFLIP · UP FRONTFLIP · TRICK HANDS OFF',
};
export class Bikes {
  constructor(g) {
    this.g = g; const tints = new Map(), tint = (h) => tints.get(h) ?? tints.set(h, new Color(h)).get(h); this.tint = tint;
    this.fleet = new BikeFleet(g.scene, { shadows: g.shadows !== false }); this.fleet.prime();
    this.park = new BikePark(g.district, { near: (g.stores?.list ?? []).map((s) => { const [x, z] = toWorld(s, 0, HD + 1.8); return { x, z }; }), ground: groundHeightAt, tint }); this.sound = new BikeSound(g.audio); this.cars = []; this.you = { x: 0, z: 0, onFoot: true, speed: 0 }; this.riders = null;
    /* The kickers: ground to a wheel, a wall to your feet, and nothing in your way while you ride. */
    this.ramps = new BikeRamps(g.scene, groundHeightAt); const stood = this.park.solids.bind(this.park); this.park.solids = (x, z, out, skip) => { stood(x, z, out, skip); return this.ride?.riding ? out : this.ramps.solids(x, z, out); };
    this.ride = new Cycling({ onFoot: g.onFoot, park: this.park, fleet: this.fleet, sound: this.sound, hud: new BikeHud(), hooks: {
      stay: () => { const r = this.rush; if (!r?.on) return false; if (r.state === 'over') { r.stop(); return true; } const t = performance.now(); if (t - (this.asked ?? -9e9) < 3000) r.stop('BIKE RUSH · YOU LEFT THE RACE'); else { this.asked = t; g.flash('F AGAIN TO LEAVE THE RACE'); } return true; },
      hurt: (k, x, z) => g.hurt(this.rush?.on ? k * 0.12 : k, x, z), dead: g.dead, wet: g.wet, stunt: (e) => { if (this.rush?.on) this.rush.stunt(e); else g.stunt(e); }, ramp: this.ramps.at, flash: (t) => g.flash((g.touch && THUMB[t]) || t), soft: (x, z) => (g.district.tarmacDepth(x, z) > 9 ? 0.6 : 0),
      people: (x, z, r) => (this.crowd?.people ?? []).filter((p) => p.live && !p.down && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r),
      knock: (p, vx, vz, v) => { g.crime(v); if (p.scene && p.scene.kind !== 'ride' && p.scene.kind !== 'beach' && g.rage(p)) return; p.vx = vx; p.vz = vz; p.dead = false; p.down = 0.001; },
    } });
  }
  /** Your bike while its lamp is worth a light: after dark, switched on. */
  lamp = () => { const b = this.ride.bike; return b?.lamps && this.dark > 0.25 && !this.ride.phase?.startsWith('crash') ? b : null; };
  get riding() { return this.ride.riding; }
  use() { return this.ride.use(); }
  prompt() { return this.ride.prompt(); }
  /** The street's people are in their bodies: some of them may ride. */
  street(crowd) {
    this.crowd = crowd; const g = this.g;
    this.riders = new Cyclists({ crowd, park: this.park, most: g.lite ? 3 : 5, tint: this.tint, ground: groundHeightAt, walls: crowd.solids, cars: () => this.cars,
      solids: (x, z) => { const out = this._near ??= []; out.length = 0; for (const s of g.world.nearbyParked?.(x, z) ?? []) if (Math.abs(s.x - x) < 4 && Math.abs(s.z - z) < 4) out.push(s); return this.park.solids(x, z, out); },
      ring: (x, z, high) => { const y = this.you, d = Math.hypot(x - y.x, z - y.z); if (d < 40) this.sound.bell(-Math.sin(Math.atan2(-(z - y.z), x - y.x) - y.yaw), d / 40, high); } });
  }
  /** `lists`: arrays of traffic cars; `own`: your car as an obstacle, or null; `signal`: the lights' clock; `away`: on a platform, in a train. */
  update(dt, you, yaw, lists, own, signal, away) {
    const Y = this.you, C = this.cars; Y.x = you.x; Y.z = you.z; Y.yaw = yaw; Y.onFoot = this.g.onFoot.active; if (away && this.riding) this.ride.drop(); this.ramps.see(you.x, you.z);
    C.length = 0; for (const l of lists) for (const v of l) if (v.live) C.push(v); if (own) C.push(own);
    this.riders?.update(dt, Y, signal); this.rush?.update(dt, this.g.dead()); this.ride.update(dt, Y, C, this.g.solid, (f) => { this.riders?.put(f); if (this.rush?.on) this.rush.put(f); });
  }
  /** The left button on a motorbike: a kick, in a race. */
  kick() { if (this.rush?.on) this.rush.kick(); }
  draw(camera) { this.fleet.draw(camera); }
  night(k) { this.dark = k; setBikeNight(k); }
  /** One brought to you (the phone): at your right hand and pointing where you look, on its stand: across your way, the first push went into a wall. */
  bring(kind = 'city') {
    const o = this.g.onFoot; if (!o.active || this.riding) return false; const a = o.camYaw, r = this.g.solid(o.x + Math.cos(a) * 0.3 + Math.sin(a) * 0.95, o.z - Math.sin(a) * 0.3 + Math.cos(a) * 0.95, 0.4, null, o.y), p = PAINT[kind]; this.n = (this.n ?? -1) + 1;
    this.park.drop({ kind, x: r[0], y: o.y, z: r[1], yaw: a, lean: kind === 'city' ? 0 : 0.157, pitch: 0, steer: 0.15, wheel: 0, crank: Math.PI / 2, seat: 0.7, stand: 1, color: this.tint(p[this.n % p.length]) }); return true;
  }
  dispose() { this.sound.stop(); this.fleet.dispose(); this.ramps.dispose(); }
}
