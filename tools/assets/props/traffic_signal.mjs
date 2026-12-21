import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** Three-aspect signal on a post, one face toward the traffic (+Z) and one
 *  toward the far side. districtWorld runs its live lenses THROUGH the head at
 *  y 3.82 / 3.50 / 3.18, so the dark glass here is only what shows unlit. */

export const tags = ["street","junction","painted"];

export const LENS_Y = [3.82, 3.50, 3.18];
export const HEAD_DEPTH = 0.13;      // half-depth of the housing: a live lens has to reach past it

export default () => {
  const m = new Mesh();
  m.paint(0xc8c8c4).box('concrete_cast', { size: [0.4, 0.06, 0.4], pos: [0, 0.03, 0] });
  m.paint(0x565d60);
  m.lathe('metal_painted', { seg: 9, pts: [[0.13, 0.06], [0.13, 0.5], [0.075, 0.6], [0.07, 3.0]] });
  m.box('metal_painted', { size: [0.14, 0.24, 0.1], pos: [0, 1.15, 0.1] });          // push-button unit
  m.paint(0xffc020).box('plastic_signage', { size: [0.1, 0.12, 0.02], pos: [0, 1.17, 0.155] });
  m.paint(0x3c4244);
  m.box('metal_painted', { size: [0.31, 1.0, HEAD_DEPTH * 2], pos: [0, 3.5, 0], bevel: 0.03, keepBevel: true });
  m.paint(0xb8bcbc);                                                                 // the pale edge of the backing board
  m.box('metal_painted', { size: [0.5, 1.2, 0.02], pos: [0, 3.5, 0] });
  m.paint(0x34393b);
  const n = [6, 4, 3][getDetail()];
  for (const y of LENS_Y) {
    for (const s of [1, -1]) {
      // the hood: a half-tube over the lens, seen from below and from outside
      for (let i = 0; i < n; i++) {
        const at = (k) => { const t = Math.PI * (k / n); return [Math.cos(t) * 0.125, Math.sin(t) * 0.125]; };
        const [a, b] = [at(i), at(i + 1)], z0 = s * HEAD_DEPTH, z1 = s * (HEAD_DEPTH + 0.2);
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(...mid);
        const q = [[a[0], y + a[1], z0], [b[0], y + b[1], z0], [b[0], y + b[1], z1], [a[0], y + a[1], z1]];
        m.quad('metal_painted', ...q, null, [mid[0] / l, mid[1] / l, 0]);
        m.quad('metal_painted', ...q, null, [-mid[0] / l, -mid[1] / l, 0]);
      }
    }
  }
  return m;
};
