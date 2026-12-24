import * as THREE from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { attribute, float, max, mix, uniform, uv, vec4 } from 'three/tsl';
import { HOTELS, SEAWALL, wallLine } from './seafront.js';

/**
 * What the neon does to the walls and the pavement of the front after dark
 * (2026-12-24): the tubes shone and lit nothing. One mesh for the whole row, laid
 * over the houses and added to them: no lamp of the renderer is used, and by day it
 * is not drawn at all. uv is the place in the pool, `disc` 1 for a round one.
 */
const WARM = 0xffc27a, GLOBE = 0xffe2b0;
export function glowGeometry() {
  const P = [], C = [], U = [], D = [], N = [], I = [], col = new THREE.Color();
  const quad = (at, n, hex, k, uvs, disc = 0) => { const b = P.length / 3; col.setHex(hex); for (let i = 0; i < 4; i++) { P.push(...at[i]); N.push(...n); C.push(col.r * k, col.g * k, col.b * k); U.push(...uvs[i]); D.push(disc); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const UP = [[-1, 0], [1, 0], [1, 1], [-1, 1]], ALL = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const q of HOTELS) {
    const c = Math.cos(q.a), s = Math.sin(q.a), top = 4.5 + (q.floors - 1) * 3.25, half = q.w / 2 - (q.kind === 'liner' ? 4.2 : q.kind === 'blade' ? 1.6 : 1), p = (x, y, z) => [q.u + x * c - z * s, y, q.v + x * s + z * c], n = [-s, 0, c];
    const up = (x0, x1, y0, y1, z, hex, k) => quad([p(x0, y0, z), p(x1, y0, z), p(x1, y1, z), p(x0, y1, z)], n, hex, k, UP), flat = (x0, x1, z0, z1, y, hex, k, uvs = ALL) => quad([p(x0, y, z0), p(x1, y, z0), p(x1, y, z1), p(x0, y, z1)], [0, 1, 0], hex, k, uvs);
    up(-half, half, 3.8, 9.4, 0.05, q.neon, 0.4); up(-half, half, top + 1.1, top - 4.2, 0.06, q.neon, 0.34);            // from the porch's edge upwards; from the parapet's line down
    up(-half, half, 3.4, 0.2, 0.04, WARM, 0.35);                                                                            // the wall under the porch
    flat(-q.w / 2 + 0.4, q.w / 2 - 0.4, -0.6, 4.2, 0.25, WARM, 0.5); flat(-q.w / 2 - 0.5, q.w / 2 + 0.5, 3.6, 13, 0.235, q.neon, 0.24, [[-1, 0], [1, 0], [1, 1], [-1, 1]]); flat(-q.w / 2, q.w / 2, 3.6, 9, 0.24, WARM, 0.22, [[-1, 0], [1, 0], [1, 1], [-1, 1]]);
  }
  /* the globes along the wall: a round pool under each */
  for (const [a, b] of SEAWALL) if (Math.round(a / 12) % 2) { const u = b + 1.4, v = wallLine((a + b) / 2) - 1.1, r = 6.5; quad([[u - r, 0.245, v - r], [u + r, 0.245, v - r], [u + r, 0.245, v + r], [u - r, 0.245, v + r]], [0, 1, 0], GLOBE, 0.42, ALL, 1); }
  const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); set('position', P, 3); set('normal', N, 3); set('color', C, 3); set('uv', U, 2); set('disc', D, 1); g.setIndex(I); return g;
}
/** 0 by day, 1 after dark. */
export const darkAt = (hour) => { const h = ((hour % 24) + 24) % 24, s = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }; return h > 12 ? s((h - 17.6) / 1.7) : 1 - s((h - 5) / 1.2); };
export function glowMaterial() {
  const level = uniform(0), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const x = uv().x, y = uv().y, x2 = x.mul(x), e = max(float(0), y.mul(y).oneMinus()), bar = x2.mul(x2).mul(x2).oneMinus().mul(e).mul(e), r = max(float(0), x2.add(y.mul(y)).oneMinus()), f = mix(bar, r.mul(r), attribute('disc', 'float'));
  m.colorNode = vec4(attribute('color', 'vec3').mul(f).mul(level), 1); m.level = level; return m;
}
