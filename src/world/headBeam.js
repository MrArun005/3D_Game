import { Matrix4, Vector3 } from 'three';
import { CG_X } from '../vehicle/config.js';

/* What a pair of dipped headlamps leaves on the road, worked out and not
   painted: every spot of tarmac asks each lamp how brightly it shines that way.
   Dipped light is wide and low with a flat top and a bump of extra throw on the
   kerb side (the traffic keeps right), so on the ground it is a fan, brightest
   a few metres out, that thins to nothing: no edge anywhere. Pure. */
export const BEAM = { length: 46, width: 22, lamp: 0.62, high: 0.72 };
/** The two spotlights that light walls, cars and signs: candela, how it falls with distance (not at all:
    the road falls off by itself as the light grazes it), half the cone, and where a dipped lamp aims 45 m out. */
export const LAMP = { dipped: 52, high: 110, decay: 0, cone: 0.52, dip: -7.6 };
const bell = (x, s) => Math.exp(-(x * x) / (2 * s * s));
/** Light on the road `d` metres ahead of the lamps, `z` to the right of the middle: 0 to 1. */
export function beamAt(d, z) {
  if (d <= 0) return 0;
  let sum = 0;
  for (const s of [-1, 1]) {
    const dz = z - s * BEAM.lamp, r = Math.hypot(d, dz), a = Math.atan2(dz, d), down = Math.atan2(BEAM.high, r);
    const wide = bell(a, 0.36) * 0.5, hot = bell(a - 0.035, 0.17), throwTo = 0.021 - 0.012 * Math.max(0, Math.min(1, (a - 0.01) / 0.12));   // the cut-off, lower to the left
    const top = Math.max(0, Math.min(1, (down - throwTo + 0.012) / 0.05)), foot = 1 - Math.max(0, Math.min(1, (down - 0.1) / 0.36));
    sum += (wide + hot) * top * top * (3 - 2 * top) * foot * foot * (r / (r + 3)) / (1 + (r / 15) ** 1.7);
  }
  const end = Math.max(0, Math.min(1, (BEAM.length - d) / 16)), side = Math.max(0, Math.min(1, (BEAM.width / 2 - Math.abs(z)) / 4));
  return Math.min(1, sum * 0.75) * end * end * side * side;
}
/** The same as RGBA bytes, the road running up the picture: a cool white, warmer where it is thin. */
export function beamPixels(w = 128, h = 256) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = beamAt((1 - (y + 0.5) / h) * BEAM.length, ((x + 0.5) / w - 0.5) * BEAM.width), i = (y * w + x) * 4, n = ((x * 7919 + y * 104729) % 17) / 17 - 0.5;
    px[i] = 255; px[i + 1] = 246 + 6 * v; px[i + 2] = 226 + 29 * v; px[i + 3] = v ? v * 255 + n : 0;
  }
  return px;
}

const NOSE = { x: CG_X - 0.05, y: 0.74, z: 0.55 }, found = new WeakMap(), v = new Vector3(), M = new Matrix4();
/** Where the worn car's headlamps are, in the car's own frame: the front of its lit lenses. The dazzle sits there, whatever the body. */
export function lampsOf(hero) {
  const mat = hero.userData.headMat, body = hero.userData.body;
  if (!mat || !body) return NOSE;
  if (found.has(body)) return found.get(body);
  hero.updateMatrixWorld(true); const inv = hero.matrixWorld.clone().invert(); let n = 0, x = -9, y = 0, z = 0;
  hero.traverseVisible((o) => {
    if (!o.isMesh || o.material !== mat) return;
    const P = o.geometry.attributes.position; M.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); if (v.x < 1) continue; n++; x = Math.max(x, v.x); y += v.y; z += Math.abs(v.z); }
  });
  const at = n ? { x: x + 0.02, y: y / n, z: z / n } : NOSE;
  found.set(body, at);
  return at;
}
