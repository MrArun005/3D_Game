/* Options 1 to 3: arithmetic only, no texture of their own. Each takes the camera-to-surface vector and says what the air
   between does: rgb in-scattered light, and how much of the surface is left (vec3). Usable after the picture or in the material. */
import * as THREE from 'three';
import { Fn, vec3, vec4, float, exp, dot, max, min, mix, normalize, select, output, positionWorld, cameraPosition } from 'three/tsl';
import { U, skyAt, thinPath, hg } from './env.js';

/** 1: exponential-squared distance fog in one colour. The sky is left alone, as three's own fog leaves it. */
export const plainFog = (rel, sky) => { const od = rel.length().mul(U.plain), t = mix(exp(od.mul(od).negate()), 1, sky); return { L: U.flat.mul(t.oneMinus()), T: vec3(t) }; };

/** 2: fog that thins with height, in the colour the painted sky has in that direction, brighter towards the sun. */
export const heightFog = (rel, sky) => {
  const d = mix(rel.length(), 60000, sky), dir = normalize(rel), od = thinPath(dir.mul(d), d, U.fall, U.start).mul(U.dens).clamp(0, 30);
  const t = exp(od.negate()), low = normalize(vec3(dir.x, dir.y.max(0.015), dir.z));
  return { L: skyAt(low).add(U.sun.mul(hg(0.7, dot(dir, U.sunDir)).mul(0.22)).mul(U.night.oneMinus())).add(U.city).mul(t.oneMinus()), T: vec3(t) };
};

/** 3: one sum of Rayleigh and Mie along the ray, extinction per colour. Sky pixels stay the painted ones. */
const BR = [5.802e-6, 13.558e-6, 33.1e-6], BM = 4.0e-6;
export const scatter = (rel, sky) => {
  const d = rel.length(), dir = normalize(rel), mu = dot(dir, U.sunDir);
  const r = vec3(...BR).mul(U.kR).mul(thinPath(rel, d, float(1 / 8000), float(0))), m = float(BM).mul(U.kM).mul(thinPath(rel, d, float(1 / 400), float(0))).mul(6);
  const sum = r.add(m).max(1e-7), T = mix(exp(sum.negate()), vec3(1), sky);
  const S = U.sun.mul(r.mul(mu.mul(mu).add(1).mul(3 / (16 * Math.PI))).add(m.mul(hg(0.76, mu)))).add(skyAt(vec3(dir.x, 0.12, dir.z)).mul(r.mul(vec3(0.75, 0.95, 1.2)).add(m)).mul(0.85)).add(U.city.mul(sum));
  return { L: S.div(sum).mul(T.oneMinus()), T };
};
export const MODELS = { fog: plainFog, height: heightFog, scatter };

/** ?airstage=material: the same arithmetic inside every material (scene.fogNode). No depth read; right for glass, sprites and antialiased edges. */
export function inMaterials(scene, name) {
  const f = MODELS[name]; if (!f) throw new Error(`?airstage=material has only ${Object.keys(MODELS)}`);
  scene.fogNode = Fn((_, builder) => {
    const m = builder.material, a = f(positionWorld.sub(cameraPosition), float(0));
    if (m?.blending === THREE.AdditiveBlending || m?.isSpriteNodeMaterial) return vec4(output.rgb.mul(a.T), output.a);   // light on top of a picture only gets weaker
    return vec4(output.rgb.mul(a.T).add(a.L), output.a);
  })();
}
