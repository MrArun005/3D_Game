/* The switch. ?air=<name> picks an option at boot, __air(name) while running, __airBench() times them all.
   Every option sits in one place of the post stack: after AO, before bloom, on linear light. The emissive picture that feeds
   the bloom goes through the same air, or a sign behind 800 m of haze would still glow at full strength. */
import { Fn, vec3, vec4, float, uv, normalize } from 'three/tsl';
import { U, rayAt, updateEnv, shadowOf, sunSeen } from './env.js';
import { MODELS } from './models.js';
import { Tables } from './tables.js';
import { Froxel } from './froxel.js';
import { Cones, Cards, Shafts, March } from './cheap.js';

export const OPTIONS = {
  none: 'nothing', fog: '1 plain distance fog', height: '2 height fog, colour of the sky', scatter: '3 analytic scattering',
  tables: '4 scattering tables, painted sky', tablesky: '4b scattering tables, their own sky', froxel: '5 froxel volume',
  cones: '6a lamp cones', cards: '6b haze cards', shafts: '6c screen shafts', march: '6d half-size march', mix: '2 + 6a + 6c',
};
export class Air {
  constructor({ name, renderer, scene, camera, depthTex, sun, dome, raster = false }) {
    Object.assign(this, { name, renderer, scene, camera, parts: [], depthTex }); const gl = !!renderer.backend.isWebGLBackend;
    if (!OPTIONS[name]) throw new Error(`air: ${name}? ${Object.keys(OPTIONS)}`);
    const map = shadowOf(sun)?.map?.depthTexture ?? null, add = (p) => { this.parts.push(p); return p; };
    this.shadowed = !!map;
    if (name.startsWith('table')) { this.vol = add(new Tables()); if (name === 'tablesky' && dome) this.undress = this.vol.wearSky(dome); }
    if (name === 'froxel') this.vol = add(new Froxel(sunSeen(map, !(gl || raster)), gl || raster));
    if (name === 'cones' || name === 'mix') add(new Cones(scene));
    if (name === 'cards') add(new Cards(scene));
    if (name === 'shafts' || name === 'mix') this.shafts = add(new Shafts(depthTex));
    if (name === 'march') this.march = add(new March(depthTex, sunSeen(map)));
    this.model = MODELS[name] ?? (name === 'mix' || name === 'march' ? MODELS.height : null);
    this.changes = name !== 'none' && name !== 'cones' && name !== 'cards';      // false: nothing after the scene
  }
  #at() {
    const at = uv(), r = rayAt(this.depthTex)(at).toVar(), rel = r.xyz, sky = r.w;
    const a = this.model ? this.model(rel, sky) : this.vol ? this.vol.apply(at, rel, sky) : { L: vec3(0), T: vec3(1) };
    let L = a.L; if (this.shafts) L = L.add(this.shafts.light(at)); if (this.march) L = L.add(this.march.light(at, rel.length().add(sky.mul(60000))));
    return { L, T: a.T };
  }
  apply(lit) { return this.changes ? Fn(() => { const a = this.#at(); return vec4(lit.rgb.mul(a.T).add(a.L), lit.a); })() : lit; }
  emissive(e) { return this.changes && this.name !== 'shafts' ? Fn(() => vec4(e.rgb.mul(this.#at().T), e.a))() : e; }
  update(game, w, h) { updateEnv(game, this.camera, w, h); for (const p of this.parts) { p.size?.(w, h); p.update?.(); } }
  draw() { for (const p of this.parts) p.draw?.(this.renderer); }
  dispose() { this.undress?.(); for (const p of this.parts) p.dispose(); }
}
export { U };
