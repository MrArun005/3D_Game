import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** Precast planter: tapered tub, moulded rim, clipped shrubs and flowers. */

export const tags = ["street","kerb","green","painted"];

export default () => {
  const m = new Mesh();
  const ring = (w, d, y) => [[-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d]];
  const skin = (a, b) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad('concrete_precast', a[j], a[i], b[i], b[j]); } };
  m.paint(0xf0ece2);
  skin(ring(0.68, 0.32, 0), ring(0.68, 0.32, 0.06));
  skin(ring(0.64, 0.28, 0.06), ring(0.74, 0.38, 0.52));
  m.box('concrete_precast', { size: [1.6, 0.1, 0.88], pos: [0, 0.57, 0], bevel: 0.02, keepBevel: true });
  m.paint(0x6a5038).box('grass', { size: [1.4, 0.02, 0.68], pos: [0, 0.625, 0], only: ['py'] });
  // shrubs are squashed domes, not cubes; the low ring sits in the soil
  const dome = (mat, x, z, r, h, seg = 9) => m.lathe(mat, { seg, smooth: true, pos: [x, 0.6, z], pts: [[r * 0.7, 0], [r, h * 0.35], [r * 0.72, h * 0.8], [0, h]] });
  m.paint(0xc8e0a0); dome('foliage', -0.44, 0.02, 0.24, 0.42);
  m.paint(0x9cc890); dome('foliage', 0.06, -0.04, 0.29, 0.62);
  m.paint(0xd8e8a0); dome('foliage', 0.5, 0.04, 0.21, 0.36);
  const n = [14, 6, 5][getDetail()];
  for (let i = 0; i < n; i++) {
    const x = -0.62 + (i / (n - 1)) * 1.24, z = (i % 2 ? 0.27 : -0.27) + Math.sin(i * 5.1) * 0.03;
    m.paint([0xff7898, 0xffe070, 0xf8f0ff][i % 3]);
    m.lathe('plastic_signage', { seg: 5, pos: [x, 0.66 + Math.sin(i * 3.7) * 0.03, z], pts: [[0.035, 0], [0.055, 0.05], [0, 0.07]] });
  }
  return m;
};
