import { Mesh } from '../../lib/mesh.mjs';

/** Café A-board: framed blackboards, chalked lines, both faces. */

export const tags = ["signage","spillout","clutter","painted"];

export default () => {
  const m = new Mesh();
  const A = 0.2;                           // splay of each leaf
  for (const s of [1, -1]) {
    // local (x, y up the leaf, out of its face) -> the leaning leaf
    const at = (x, y, o) => [x, y * Math.cos(A) + o * Math.sin(A), s * (0.24 - y * Math.sin(A) + o * Math.cos(A))];
    const bar = (mat, w, h, d, x, y, o) => m.box(mat, { only: mat === 'plastic_signage' ? [s > 0 ? 'pz' : 'nz'] : undefined, skip: h === 0.8 ? ['px', 'nx', 'py', 'ny'] : [], size: [w, h, d], pos: at(x, y, o), rot: [-s * A, 0, 0] });
    m.paint(0xc08a58);
    bar('timber_painted', 0.05, 1.04, 0.04, -0.31, 0.52, 0);
    bar('timber_painted', 0.05, 1.04, 0.04, 0.31, 0.52, 0);
    bar('timber_painted', 0.57, 0.05, 0.04, 0, 1.015, 0);
    bar('timber_painted', 0.57, 0.05, 0.04, 0, 0.17, 0);
    m.paint(0x3a4442);
    bar('timber_painted', 0.57, 0.8, 0.02, 0, 0.59, 0);
    m.paint(0xf2f2ec);
    bar('plastic_signage', 0.38, 0.09, 0.006, 0, 0.86, 0.012);
    m.paint(0xf0c850);
    bar('plastic_signage', 0.3, 0.03, 0.006, 0, 0.73, 0.012);
    m.paint(0xc8ccca);
    for (const [w, y] of [[0.42, 0.6], [0.36, 0.51], [0.4, 0.42]]) bar('plastic_signage', w, 0.025, 0.006, 0, y, 0.012);
  }
  return m;
};
