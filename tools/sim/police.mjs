/**
 * The game's own Traffic (police and all) run under node round a scripted
 * player, with the calls main.js makes. `city` is buildCity()'s (tools/sim/
 * city.mjs), or `street()`: the real road plan and stores with no buildings,
 * which stands in a second.
 *
 *   const c = new Chase(city, { hard: true, x: 2355, z: 1408, wanted: 5 });
 *   c.run(30);  c.arrests; c.shots; c.traffic.wanted
 */
import './city.mjs';
import { readFileSync } from 'node:fs';

const src = (p) => import(new URL('../../src/' + p, import.meta.url));
const THREE = await import('three');
const { Traffic } = await src('game/traffic.js');
const { createAssets } = await src('world/assets.js');
const { District } = await src('world/district.js');
const { useDistrict } = await src('world/metrics.js');
const { Stores } = await src('world/stores.js');
const { StoreEntry } = await src('game/robbery.js');
const { Entries, RailEntry } = await src('game/railPolice.js');
const { DIFFICULTY } = await src('game/difficulty.js');

/** The clock officers read for "when did you last shoot": the sim's own. */
let ms = 1e6; performance.now = () => ms;

let assets = null;
export function street() {
  const district = new District(JSON.parse(readFileSync(new URL('../../public/halstead-bay.district.json', import.meta.url))));
  useDistrict(district);
  const world = { district, extraSolids: [], nearbyBuildings: () => world.extraSolids, nearbyParked: () => [] };
  const stores = new Stores(new THREE.Scene(), district, world);
  return { district, world, stores, rail: null };
}

export class Chase {
  constructor(city, { hard = false, x, z, y = 0, wanted = 0, cars = 8, settle = 0, difficulty = null } = {}) {
    assets ??= createAssets(); this.city = city; useDistrict(city.district);
    const t = this.traffic = new Traffic(new THREE.Scene(), assets, cars, 0);
    t.useGraph(city.district); t.world = city.world; t.difficulty = difficulty ?? (hard ? DIFFICULTY.hard : DIFFICULTY.easy);
    this.said = []; t.hud = { flash: (s) => this.said.push(s) };
    t.entry = new Entries(city.stores && new StoreEntry(city.stores, (s) => this.said.push(s)), city.rail?.frame ? new RailEntry(city.rail, (s) => this.said.push(s)) : null);
    this.me = { x, y, z, vx: 0, vz: 0, speed: 0, onFoot: true, crouch: false, firedAt: undefined };
    this.t = 0; this.arrests = 0; this.shots = 0; this.landed = 0; this.first = {};
    t.onBust = () => { this.arrests++; this.first.arrest ??= this.t; t.standDown(); };
    t.onShot = (_, hit) => { this.shots++; if (hit) this.landed++; this.first.shot ??= this.t; };
    if (settle) this.run(settle);
    this.t = 0;
    if (wanted) this.crime(wanted);
  }
  /** As main.js's store alarm does it. */
  crime(stars) { const t = this.traffic; t.wanted = Math.max(t.wanted, stars); t.cool = t.coldFor = 0; t.seenX = this.me.x; t.seenZ = this.me.z; }
  shoot() { this.me.firedAt = ms; }
  /** `each(chase, dt)` may move the player; return true to stop. */
  run(seconds, each = null, dt = 1 / 30) {
    for (const end = this.t + seconds; this.t < end;) {
      this.t += dt; ms += dt * 1000;
      const { me } = this, x = me.x, z = me.z;
      if (each?.(this, dt)) return true;
      me.vx = (me.x - x) / dt; me.vz = (me.z - z) / dt; me.speed = Math.hypot(me.vx, me.vz);
      this.traffic.update(me, dt);
    }
    return false;
  }
  /** Officers on foot and standing: { d, state, x, z, car } nearest first. */
  get officers() { return this.traffic.police.filter((c) => c.live && c.deployed && !c.down).map((c) => ({ c, state: c.state, x: c.coverX, z: c.coverZ, d: Math.hypot(c.coverX - this.me.x, c.coverZ - this.me.z), car: Math.hypot(c.x - this.me.x, c.z - this.me.z) })).sort((a, b) => a.d - b.d); }
}
