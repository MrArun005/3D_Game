/* Option 5: a volume of 160 x 90 x 64 cells in front of the lens (Wronski 2014, Hillaire 2015). Each cell gets the air's
   density there and the light that reaches it: sky, sun through the near shadow map, the 24 nearest lamps and signs; a second
   step adds the cells up front to back. Compute with 3D storage textures on WebGPU, two strips drawn as quads on WebGL.
   Beyond FAR metres the height fog of option 2 carries on. */
import * as THREE from 'three';
import { Fn, Loop, uv, vec2, vec3, vec4, float, int, uint, ivec2, uvec3, uvec2, ivec3, uniform, texture, texture3D, textureStore, textureLoad, exp, dot, max, min, mix, clamp, select, normalize, floor, fract, sqrt, smoothstep, instanceIndex } from 'three/tsl';
import { U, LIGHTS, skyAt, hg } from './env.js';
import { heightFog } from './models.js';
import { Quad } from './quad.js';

/** Light from the lamps that a metre of air at p sends to the lens. A lamp has a hood: its light goes down. */
export const lampAir = Fn(([p, dir]) => {
  const L = vec3(0).toVar();
  Loop(LIGHTS, ({ i }) => {
    const a = U.lp.element(i).toVar(), b = U.lc.element(i).toVar(), to = p.sub(a.xyz).toVar(), d2 = dot(to, to).toVar(), d = sqrt(d2).toVar(), edge = clamp(float(1).sub(d2.div(a.w.mul(a.w))), 0, 1);
    const down = mix(float(1), smoothstep(0.35, 0.95, to.y.negate().div(d.max(0.05))), b.w), mu = dot(dir, to.div(d.max(0.05)).negate());
    L.addAssign(b.rgb.mul(edge.mul(edge)).div(d2.add(1.2)).mul(down).mul(hg(0.35, mu)));
  });
  return L;
});
/** What is in the air at p: rgb light sent to the lens per metre, a extinction per metre. */
export const airAt = (seen) => Fn(([p, dir]) => {
  const x = U.dens.mul(exp(max(p.y, 0).mul(U.fall).negate())).toVar();
  const S = skyAt(normalize(vec3(dir.x, dir.y.max(0.015), dir.z))).add(U.city).mul(x).toVar();
  const sunny = U.night.oneMinus();
  S.addAssign(U.sun.mul(hg(0.7, dot(dir, U.sunDir))).mul(x.mul(0.22).add(U.shafts.mul(0.0012))).mul(seen(p)).mul(sunny));
  S.addAssign(lampAir(p, dir).mul(U.glowK));
  return vec4(S, x.add(U.glowK.mul(0.05)));
});

export class Froxel {
  static W = 160; static H = 90; static D = 64; static TX = 8; static TY = 8;
  constructor(seen, raster) {
    const { W, H, D, TX, TY } = Froxel; this.raster = raster; this.far = uniform(260);
    const at = airAt(seen), depthOf = (s) => { const k = s.div(D); return k.mul(k).mul(this.far); };
    const cell = (scr, s) => { const view = U.projInv.mul(vec4(scr.x.mul(2).sub(1), float(1).sub(scr.y.mul(2)), 0.5, 1)), dir = normalize(U.camWorld.mul(vec4(view.xyz.div(view.w), 0)).xyz).toVar(); return at(U.camPos.add(dir.mul(depthOf(s.add(0.5)))), dir); };
    const add = (acc, v, i) => { const dt = depthOf(float(i).add(1)).sub(depthOf(float(i))), t = exp(v.a.mul(dt).negate()).toVar(); acc.assign(vec4(acc.rgb.add(v.rgb.mul(acc.a).mul(float(1).sub(t)).div(v.a.max(1e-7))), acc.a.mul(t))); };
    if (raster) {
      const id = Fn(() => { const g = uv().mul(vec2(TX, TY)), c = floor(g).toVar(); return vec3(fract(g), c.y.mul(TX).add(c.x)); });
      this.inject = new Quad('froxel.light', W * TX, H * TY, Fn(() => { const c = id().toVar(); return cell(c.xy, c.z); })(), { filter: THREE.NearestFilter });
      this.sum = new Quad('froxel.sum', W * TX, H * TY, Fn(() => {
        const c = id().toVar(), acc = vec4(0, 0, 0, 1).toVar(), n = int(c.z.add(0.5)).add(1);
        Loop({ start: int(0), end: n, type: 'int', condition: '<', name: 'k' }, ({ k }) => { const f = float(k); const v = texture(this.inject.rt.texture, vec2(f.mod(TX), floor(f.div(TX))).add(c.xy).div(vec2(TX, TY))).level(0).toVar(); add(acc, v, k); });
        return acc;
      })());
      this.passes = [this.inject, this.sum];
    } else {
      const vol = (n) => { const t = new THREE.Storage3DTexture(W, H, D); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.name = `air.froxel.${n}`; t.generateMipmaps = false; return t; };
      this.a = vol('light'); this.b = vol('sum');
      this.cInject = Fn(() => { const i = instanceIndex, x = i.mod(W), y = i.div(W).mod(H), z = i.div(W * H); textureStore(this.a, uvec3(x, y, z), cell(vec2(float(x).add(0.5).div(W), float(y).add(0.5).div(H)), float(z))).toWriteOnly(); })().compute(W * H * D);
      this.cSum = Fn(() => { const x = instanceIndex.mod(W), y = instanceIndex.div(W), acc = vec4(0, 0, 0, 1).toVar(); Loop({ start: uint(0), end: uint(D), type: 'uint', condition: '<', name: 'k' }, ({ k }) => { const v = texture3D(this.a, vec3(float(x).add(0.5).div(W), float(y).add(0.5).div(H), float(k).add(0.5).div(D))).level(0).toVar(); add(acc, v, k); textureStore(this.b, uvec3(x, y, k), acc).toWriteOnly(); }); })().compute(W * H);
      this.passes = [];
    }
  }
  get bytes() { const { W, H, D } = Froxel; return this.raster ? this.inject.bytes + this.sum.bytes : 2 * W * H * D * 8; }
  apply(at, rel, sky) {
    const { W, H, D, TX, TY } = Froxel, d = mix(rel.length(), 60000, sky).toVar(), s = sqrt(clamp(d.div(this.far), 0, 1)).mul(D).toVar();
    let v;
    if (this.raster) {
      const q = clamp(at, vec2(0.5 / W, 0.5 / H), vec2(1 - 0.5 / W, 1 - 0.5 / H)), k = s.sub(1).max(0).toVar(), lo = floor(k), get = (i) => texture(this.sum.rt.texture, vec2(i.mod(TX), floor(i.div(TX))).add(q).div(vec2(TX, TY))).level(0);
      v = mix(get(lo), get(min(lo.add(1), D - 1)), fract(k)).toVar();
    } else v = texture3D(this.b, vec3(at, s.sub(0.5).div(D))).level(0).toVar();
    const near = clamp(s, 0, 1), L = v.rgb.mul(near), t = mix(float(1), v.a, near), past = heightFog(rel, sky), far = smoothstep(this.far.mul(0.8), this.far, d);
    /* What the height fog has gathered over the volume's own length is already in it; past the volume only the rest is added. */
    const inT = heightFog(normalize(rel).mul(this.far), float(0)).T.x, rest = min(past.T.x.div(inT.max(1e-4)), 1), hue = past.L.div(past.T.x.oneMinus().max(1e-4));
    const more = float(1).sub(rest).mul(far);
    return { L: L.add(hue.mul(more).mul(t)), T: vec3(t.mul(more.oneMinus())) };
  }
  draw(renderer) { if (this.raster) for (const p of this.passes) p.draw(renderer); else { renderer.compute(this.cInject); renderer.compute(this.cSum); } }
  dispose() { for (const p of this.passes) p.dispose(); this.a?.dispose(); this.b?.dispose(); }
}
