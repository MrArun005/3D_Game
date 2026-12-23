/* What every option needs to know about the moment: camera, sun, painted sky, lamps. Written once a frame by
   updateEnv() from the game's own lights and sky uniforms, so no option carries a second table of colours. */
import * as THREE from 'three';
import { Fn, uniform, uniformArray, vec2, vec3, vec4, float, mix, dot, normalize, smoothstep, exp, max, clamp, fract, abs, select, getViewPosition, texture, ivec2 } from 'three/tsl';

export const LIGHTS = 24;
const col = (r = 0, g = r, b = r) => uniform(new THREE.Color(r, g, b)), arr = () => uniformArray(Array.from({ length: LIGHTS }, () => new THREE.Vector4()), 'vec4');
export const U = {
  projInv: uniform(new THREE.Matrix4()), camWorld: uniform(new THREE.Matrix4()), camPos: uniform(new THREE.Vector3()),
  sunDir: uniform(new THREE.Vector3(0, 1, 0)), sunAz: uniform(new THREE.Vector3(1, 0, 0)), sun: col(1),       // colour times intensity, as the lit surfaces get it
  tint: col(1), zen: col(), mid: col(), hor: col(), glow: col(), paint: uniform(0), weather: col(1), noonLow: col(1), noonHigh: col(1),
  flat: col(1),                                                                                               // one colour for the whole horizon (plain fog)
  city: col(),                                                                                                // light the city throws up into the air after dark
  plain: uniform(0.0004), dens: uniform(0.0002), fall: uniform(1 / 120), start: uniform(30),                  // plain fog; height fog: extinction at street level, 1 / scale height
  kR: uniform(3), kM: uniform(4), glowK: uniform(0), wet: uniform(0), night: uniform(0), frame: uniform(0), res: uniform(new THREE.Vector2(1, 1)),
  shadow: uniform(new THREE.Matrix4()), shafts: uniform(0), sunUv: uniform(new THREE.Vector2()), sunOn: uniform(0),
  elev: uniform(0.5), E0: uniform(20), reach: uniform(3), skyK: uniform(1),
  lp: arr(), lc: arr(),
};

/** The painted dome's colour in a world direction (core/sky.js domeMat, without its clouds). 2 + 1 mixes, no texture. */
export const skyAt = Fn(([dir]) => {
  const up = dir.y.max(0).toVar(), round = dot(normalize(vec3(dir.x, 0, dir.z).add(vec3(1e-5, 0, 0))), U.sunAz).mul(0.5).add(0.5).toVar();
  const g = mix(mix(U.hor, U.mid, smoothstep(0, 0.24, up)), U.zen, smoothstep(0.16, 0.72, up)).mul(mix(0.62, 1, round)).add(U.glow.mul(round.pow(9)).mul(exp(up.mul(-7))).mul(0.8));
  return mix(mix(U.noonLow, U.noonHigh, smoothstep(0.02, 0.5, up)).mul(U.tint).mul(U.weather), g.mul(U.weather), U.paint);
});
/** World ray of a pixel: xyz = camera to surface in metres, w = 1 where there is only sky. */
export const rayAt = (depthTex) => Fn(([at]) => {
  const z = depthTex.sample(at).r.toVar(), sky = select(z.greaterThanEqual(0.9999999), float(1), float(0));
  return vec4(U.camWorld.mul(vec4(getViewPosition(at, z, U.projInv), 0)).xyz, sky);
});
export const ign = Fn(([p]) => fract(fract(dot(p, vec2(0.06711056, 0.00583715))).mul(52.9829189)));
/** Path length through air that thins with height `1 / fall`, seen from the camera's own height, start metres left out. */
export const thinPath = Fn(([rel, d, fall, start]) => {
  const k = clamp(rel.y.div(d).mul(d.sub(start).max(0)).mul(fall), -12, 60).toVar();
  const f = select(abs(k).lessThan(0.001), float(1), float(1).sub(exp(k.negate())).div(select(abs(k).lessThan(0.001), float(1), k)));
  return d.sub(start).max(0).mul(f).mul(exp(max(U.camPos.y, 0).mul(fall).negate()));
});
export const hg = (g, mu) => { const g2 = g * g; return float((1 - g2) / (4 * Math.PI)).div(float(1 + g2).sub(mu.mul(2 * g)).max(1e-3).pow(1.5)); };

/** Sun visibility at a world point from the game's own near shadow map (one compare read); 1 outside it or without shadows. */
export function sunSeen(map, compute = false) {
  if (!map) return () => float(1);
  return Fn(([p]) => {
    const s = U.shadow.mul(vec4(p, 1)).toVar(), c = vec3(s.x.div(s.w), s.y.div(s.w).oneMinus(), s.z.div(s.w)).toVar();
    const inside = c.x.greaterThan(0).and(c.x.lessThan(1)).and(c.y.greaterThan(0)).and(c.y.lessThan(1)).and(c.z.lessThan(1));
    // three r185 cannot compare in a compute shader ("compareFunction() does not support compute shader"): there the depth is read and compared by hand, unfiltered
    const lit = compute ? select(c.z.lessThanEqual(texture(map).load(ivec2(c.xy.mul(map.image.width))).r), float(1), float(0)) : texture(map, c.xy).compare(c.z).r;
    return select(inside, lit, float(1));
  });
}
const rows = (canvas, deg) => {      // mean linear colour of the painted noon sky at an elevation
  const h = canvas.height, y = Math.round((0.5 - deg / 180) * h), d = canvas.getContext('2d').getImageData(0, y, canvas.width, 1).data, m = [0, 0, 0], c = new THREE.Color();
  for (let i = 0; i < d.length; i += 4) { c.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); m[0] += c.r; m[1] += c.g; m[2] += c.b; }
  return m.map((v) => v * 4 / d.length);
};
const ramp = (t, h) => { let i = 1; while (i < t.length - 1 && t[i][0] < h) i++; const [a, x] = t[i - 1], [b, y] = t[i]; return x + (y - x) * Math.min(1, Math.max(0, (h - a) / (b - a))); };
/* The game keeps its sun about 11 degrees up until 19.3 h so that it stands on the hills (daylight.js lightFrom). Scattering
   needs the height that belongs to the painted colour, so the tables get this one instead. */
const ELEV = [[0, -30], [4.6, -12], [5.25, -4], [6.2, 3], [7.3, 10], [8.6, 24], [10, 45], [12, 75], [15, 45], [16.2, 22], [17.7, 8], [18.6, 2.5], [19.3, -0.5], [20, -6], [21.2, -15], [24, -30]];
let noonFrom = null, lastPick = -1; const v = new THREE.Vector3(), c = new THREE.Color();
export const shadowOf = (sun) => sun?.shadow?.shadowNode?.lights?.[0]?.shadow ?? sun?.shadow;

/** `g`: { sun, hemi, dome, hour, wet, heads: iterable of arrays of {x,y,z,colour,neon}, time }; everything optional but sun. */
export function updateEnv(g, camera, w, h) {
  U.projInv.value.copy(camera.projectionMatrixInverse); U.camWorld.value.copy(camera.matrixWorld); U.camPos.value.setFromMatrixPosition(camera.matrixWorld); U.res.value.set(w, h);
  U.sunDir.value.copy(g.sun.position).sub(g.sun.target.position).normalize(); U.sunAz.value.copy(U.sunDir.value).setY(0).normalize(); U.sun.value.copy(g.sun.color).multiplyScalar(g.sun.intensity);
  const S = g.dome?.userData.sky, hour = g.hour ?? 12, wet = g.wet ?? 0, night = Math.max(ramp([[18, 0], [19.8, 1]], hour), ramp([[5.4, 1], [7, 0]], hour));
  if (S) { for (const k of ['tint', 'zen', 'mid', 'hor', 'glow']) U[k].value.copy(S[k].value); U.paint.value = S.paint.value; U.weather.value.copy(g.dome.material.color); }
  const im = g.dome?.material.map?.image; if (im?.getContext && noonFrom !== im) { noonFrom = im; U.noonLow.value.setRGB(...rows(im, 3)); U.noonHigh.value.setRGB(...rows(im, 40)); }
  U.night.value = night; U.wet.value = wet; U.frame.value = (U.frame.value + 1) % 64;
  U.city.value.setRGB(0.030, 0.021, 0.024).multiplyScalar(night * (1 + wet));
  U.flat.value.copy(U.noonLow.value).multiply(U.tint.value).lerp(c.copy(U.hor.value).lerp(U.mid.value, 0.45).multiplyScalar(0.85), U.paint.value).multiply(U.weather.value);
  /* The amounts. One place, so that they can be turned while looking. */
  const low = ramp([[5, 1.5], [6.5, 2], [9, 1], [15, 1], [18, 1.8], [19.5, 1.8], [21, 1.4]], hour);
  U.plain.value = (night > 0.5 ? 0.0012 : 0.0004) * (1 + 0.5 * wet);                    // what the game itself had until 2026-09-13
  U.dens.value = 0.00022 * low * (1 + 3.5 * wet); U.fall.value = 1 / (120 + 60 * wet);
  U.kR.value = 3; U.kM.value = 4 * low * (1 + 9 * wet); U.glowK.value = night * (0.010 + 0.018 * wet);
  const sh = shadowOf(g.sun); if (sh?.map) U.shadow.value.copy(sh.matrix);
  U.shafts.value = ramp([[6, 0], [6.4, 1], [9, 0.4], [10, 0.12], [15, 0.12], [16.5, 0.6], [18.6, 1], [19.6, 0]], hour);
  U.elev.value = ramp(ELEV, hour) * Math.PI / 180;
  v.copy(U.sunDir.value).multiplyScalar(5000).add(U.camPos.value).project(camera); U.sunUv.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5);
  U.sunOn.value = v.z < 1 && U.shafts.value > 0 ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - 1) * 2) : 0;
  const t = g.time ?? performance.now() / 1000; if (night > 0.01 && Math.abs(t - lastPick) > 0.25) { lastPick = t; pickLights(g.heads ?? [], camera); }
}
/** The LIGHTS lamp heads and signs that matter most from here: near, and in front of the lens. */
export const lampsNear = [];         // every plain lamp head within 260 m, for the cones
function pickLights(heads, camera) {
  const p = U.camPos.value, f = camera.getWorldDirection(v), all = []; lampsNear.length = 0;
  for (const list of heads) for (const l of list) {
    const x = l.x - p.x, y = l.y - p.y, z = l.z - p.z, d = Math.hypot(x, y, z); if (d > 260) continue;
    const ahead = x * f.x + y * f.y + z * f.z; if (ahead < -20) continue;
    if (!l.neon) lampsNear.push(l); if (d < 170) all.push([d * (l.neon ? 0.8 : 1) * (ahead < 0 ? 3 : 1), l]);
  }
  all.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < LIGHTS; i++) {
    const l = all[i]?.[1]; if (!l) { U.lc.array[i].set(0, 0, 0, 0); U.lp.array[i].set(0, -999, 0, 1); continue; }
    c.setHex(l.colour ?? 0xffba75); const k = l.intensity ?? 60; U.lp.array[i].set(l.x, l.y, l.z, l.neon ? 16 : 13); U.lc.array[i].set(c.r * k, c.g * k, c.b * k, l.neon ? 0 : 1);
  }
}
