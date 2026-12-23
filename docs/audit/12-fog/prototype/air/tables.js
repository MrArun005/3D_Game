/* Option 4: precomputed scattering after Sebastien Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering
   Technique" (EGSR 2020). Written from the paper's equations; no code taken over. Lengths in here are kilometres.
   Four tables, all drawn as ordinary full-screen passes, so WebGL runs them too: transmittance 256x64 and multiple
   scattering 32x32 once, sky view 192x108 and aerial perspective 32x32x32 (kept as a 1024x32 strip) every frame. */
import * as THREE from 'three';
import { Fn, Loop, uv, vec2, vec3, vec4, float, int, uniform, texture, exp, dot, max, min, mix, sqrt, clamp, sin, cos, acos, asin, select, normalize, floor, fract, abs, smoothstep, positionWorld, cameraPosition } from 'three/tsl';
import { U, hg } from './env.js';
import { Quad } from './quad.js';

const RG = 6360, RT = 6460, PI = Math.PI;
const RAY = vec3(5.802e-3, 13.558e-3, 33.1e-3), MIE = 3.996e-3, MIE_X = 4.44e-3, OZO = vec3(0.650e-3, 1.881e-3, 0.085e-3), GROUND = 0.3;
const air = (h) => { const r = RAY.mul(exp(h.div(-8))), m = exp(h.div(-1.2)).mul(U.kM.mul(0.5).max(1)), o = max(0, float(1).sub(abs(h.sub(25)).div(15))); return { r, m: m.mul(MIE), x: r.add(m.mul(MIE_X)).add(OZO.mul(o)) }; };
/** Distance along a ray from height r (from the planet's middle) with cosine mu to a sphere R; -1 if missed. */
const hit = (r, mu, R, far) => { const b = r.mul(mu), D = b.mul(b).sub(r.mul(r).sub(R * R)); return select(D.lessThan(0), float(-1), far ? b.negate().add(sqrt(max(D, 0))) : b.negate().sub(sqrt(max(D, 0)))); };
const tUv = (h, mu) => vec2(mu.mul(0.5).add(0.5), clamp(h.div(RT - RG), 0, 1));

export class Tables {
  static SKY = [192, 108]; static AIR = 32;
  constructor() {
    this.trans = new Quad('transmittance', 256, 64, Fn(() => {
      const at = uv(), mu = at.x.mul(2).sub(1).toVar(), r = at.y.mul(RT - RG).add(RG + 0.001).toVar(), end = hit(r, mu, RT, true).toVar(), od = vec3(0).toVar();
      Loop(40, ({ i }) => { const t = end.mul(float(i).add(0.5).div(40)), h = sqrt(r.mul(r).add(t.mul(t)).add(r.mul(t).mul(mu).mul(2))).sub(RG).max(0); od.addAssign(air(h).x.mul(end.div(40))); });
      const g = hit(r, mu, RG, false); return vec4(exp(od.negate()).mul(select(g.greaterThan(0), float(0), float(1))), 1);
    })());
    const T = (h, mu) => texture(this.trans.rt.texture, tUv(h, mu)).level(0).rgb;
    this.multi = new Quad('multiscatter', 32, 32, Fn(() => {
      const at = uv(), mu = at.x.mul(2).sub(1).toVar(), r = at.y.mul(RT - RG).add(RG + 0.01).toVar(), sun = vec3(sqrt(max(0, float(1).sub(mu.mul(mu)))), mu, 0).toVar(), L2 = vec3(0).toVar(), F = vec3(0).toVar(), N = 8;
      Loop(N * N, ({ i }) => {
        const a = float(int(i).mod(N)).add(0.5).div(N).mul(2 * PI), c = float(1).sub(float(int(i).div(N)).add(0.5).div(N).mul(2)).toVar(), s = sqrt(max(0, float(1).sub(c.mul(c)))), w = vec3(s.mul(cos(a)), c, s.mul(sin(a))).toVar();
        const g = hit(r, c, RG, false).toVar(), end = select(g.greaterThan(0), g, hit(r, c, RT, true)).toVar(), t2 = vec3(1).toVar(), dt = end.div(20).toVar();
        Loop({ start: 0, end: 20, name: 'j' }, ({ j }) => {
          const t = dt.mul(float(j).add(0.3)), p = vec3(0, r, 0).add(w.mul(t)).toVar(), rr = p.length().toVar(), h = rr.sub(RG).max(0).toVar(), m = air(h), x = m.x.toVar(), sc = m.r.add(m.m).toVar(), st = exp(x.mul(dt).negate()).toVar(), f = float(1).sub(st).div(x);
          L2.addAssign(t2.mul(sc).mul(T(h, dot(p, sun).div(rr))).mul(f).mul(1 / (4 * PI))); F.addAssign(t2.mul(sc).mul(f)); t2.mulAssign(st);
        });
        const p = vec3(0, r, 0).add(w.mul(end)).toVar(), n = p.div(p.length()).toVar(), lit = max(0, dot(n, sun));
        L2.addAssign(t2.mul(T(float(0), dot(n, sun))).mul(lit).mul(GROUND / PI).mul(select(g.greaterThan(0), float(1), float(0))));
      });
      L2.divAssign(N * N); F.divAssign(N * N); return vec4(L2.div(vec3(1).sub(F)), 1);
    })());
    const MS = (h, mu) => texture(this.multi.rt.texture, tUv(h, mu)).level(0).rgb;
    const sunV = vec3(cos(U.elev), sin(U.elev), 0);                         // in the table's own frame the sun is always at +x
    /** March from height h0 (km) along w for `end` km in n steps: light and transmittance. Two table reads a step. */
    const march = (h0, w, end, n) => {
      const L = vec3(0).toVar(), t2 = vec3(1).toVar(), mu = dot(w, sunV).toVar(), pr = mu.mul(mu).add(1).mul(3 / (16 * PI)).toVar(), pm = hg(0.8, mu).toVar(), dt = end.div(float(n)).toVar();
      Loop({ start: int(0), end: int(n), type: 'int', condition: '<', name: 'k' }, ({ k }) => {
        const t = dt.mul(float(k).add(0.3)), p = vec3(0, h0.add(RG), 0).add(w.mul(t)).toVar(), rr = p.length().toVar(), h = rr.sub(RG).max(0).toVar(), m = air(h), sr = m.r.toVar(), sm = m.m.toVar(), x = m.x.toVar(), cs = dot(p, sunV).div(rr).toVar(), st = exp(x.mul(dt).negate()).toVar();
        const S = T(h, cs).mul(sr.mul(pr).add(sm.mul(pm))).add(MS(h, cs).mul(sr.add(sm)));
        L.addAssign(t2.mul(S).mul(float(1).sub(st)).div(x)); t2.mulAssign(st);
      });
      return { L, t: t2 };
    };
    const camH = max(U.camPos.y, 1).mul(0.001);
    this.sky = new Quad('skyview', ...Tables.SKY, Fn(() => {
      const at = uv(), az = at.x.mul(2 * PI).toVar(), q = at.y.mul(2).sub(1).toVar(), el = select(q.greaterThan(0), q.mul(q), q.mul(q).negate()).mul(PI / 2).toVar(), w = vec3(cos(el).mul(cos(az)), sin(el), cos(el).mul(sin(az))).toVar(), r = camH.add(RG);
      const g = hit(r, w.y, RG, false), end = select(g.greaterThan(0), g, hit(r, w.y, RT, true)).toVar(), m = march(camH, w, end, 30);
      return vec4(m.L.mul(U.E0), 1);
    })());
    /* Slice s holds the air between the lens and (s + 1)^2 / 32^2 of FAR; the world's kilometre counts as `reach` (the
       district is 4 km wide: at true scale there is hardly any air in it). */
    this.far = uniform(6); const N = Tables.AIR;
    const local = (dir) => { const c = dir.x.mul(U.sunAz.x).add(dir.z.mul(U.sunAz.z)), s = dir.z.mul(U.sunAz.x).sub(dir.x.mul(U.sunAz.z)); return vec3(c, dir.y, s); };
    this.air = new Quad('aerial', N * N, N, Fn(() => {
      const at = uv(), sx = at.x.mul(N), s = floor(sx).toVar(), scr = vec2(fract(sx).sub(0.5 / N).div(1 - 1 / N), at.y.sub(0.5 / N).div(1 - 1 / N)).toVar();
      const view = U.projInv.mul(vec4(scr.x.mul(2).sub(1), float(1).sub(scr.y.mul(2)), 0.5, 1)), dir = normalize(U.camWorld.mul(vec4(view.xyz.div(view.w), 0)).xyz).toVar();
      const d = s.add(1).div(N).toVar(), m = march(camH, local(dir), d.mul(d).mul(this.far).mul(U.reach), int(s).div(2).add(4));
      return vec4(m.L.mul(U.E0), m.t.dot(vec3(1 / 3)));
    })());
    this.passes = [this.sky, this.air]; this.once = [this.trans, this.multi]; this.local = local; this.fresh = true;
  }
  /** The sky in a world direction: one read. */
  skyAt(dir) {
    const w = this.local(dir), az = w.z.atan(w.x).div(2 * PI), el = asin(clamp(dir.y, -1, 1)).div(PI / 2), q = select(el.greaterThan(0), sqrt(max(el, 0)), sqrt(max(el.negate(), 0)).negate());
    return texture(this.sky.rt.texture, vec2(fract(az.add(1)).mul(1 - 1 / 192).add(0.5 / 192), q.mul(0.5).add(0.5))).level(0).rgb;
  }
  /** Air in front of a surface: two reads of the strip, mixed by hand. */
  apply(at, rel, sky) {
    const N = Tables.AIR, d = rel.length().mul(0.001), s = sqrt(clamp(d.div(this.far), 0, 1)).mul(N).sub(1).toVar(), near = clamp(s.add(1), 0, 1), k = max(s, 0).toVar(), a = floor(k), q = at.mul(1 - 1 / N).add(0.5 / N);
    const get = (i) => texture(this.air.rt.texture, vec2(i.add(q.x).div(N), q.y)).level(0);
    const v = mix(get(a), get(min(a.add(1), N - 1)), fract(k)).toVar(), on = sky.oneMinus(), t = mix(float(1), v.a, near.mul(on));
    return { L: v.rgb.mul(near).mul(on).add(U.city.mul(t.oneMinus())), T: vec3(t) };
  }
  /** Put the table's sky on the game's own dome; the painted one stays after sunset, when the tables have nothing left. */
  wearSky(dome) {
    const m = dome.material, painted = m.colorNode, day = smoothstep(-0.07, 0.02, U.elev);
    m.colorNode = mix(painted, this.skyAt(normalize(positionWorld.sub(cameraPosition))).mul(U.skyK), day); m.needsUpdate = true;
    return () => { m.colorNode = painted; m.needsUpdate = true; };
  }
  draw(renderer) { if (this.fresh || this.kM !== U.kM.value) { this.fresh = false; this.kM = U.kM.value; for (const p of this.once) p.draw(renderer); } for (const p of this.passes) p.draw(renderer); }
  dispose() { for (const p of [...this.once, ...this.passes]) p.dispose(); }
}
