import { Mesh } from '../../lib/mesh.mjs';

/** Park bench: tapered stone ends, timber slats, a raked back. */

export const tags = ["park","seating","painted"];

export default () => {
  const m = new Mesh();
  m.paint(0xf2eee4);
  for (const x of [-0.78, 0.78]) {
    m.box('stone_dressed', { size: [0.2, 0.07, 0.62], pos: [x, 0.035, 0], skip: ['ny'] });
    m.box('stone_dressed', { size: [0.14, 0.36, 0.5], pos: [x, 0.25, 0], bevel: 0.03, skip: ['py', 'ny'] });
  }
  m.paint(0x4d5557);
  for (const x of [-0.78, 0.78]) {
    m.box('metal_painted', { size: [0.05, 0.6, 0.04], pos: [x, 0.7, -0.27], rot: [-0.2, 0, 0], skip: ['ny'] });
  }
  m.paint(0xf0c090);
  for (const z of [-0.2, -0.075, 0.05, 0.175]) m.box('timber_bare', { size: [1.95, 0.045, 0.108], pos: [0, 0.455, z], skip: ['ny'] });
  for (const [y, z] of [[0.62, -0.235], [0.77, -0.265], [0.92, -0.295]]) {
    m.box('timber_bare', { size: [1.95, 0.115, 0.04], pos: [0, y, z], rot: [-0.2, 0, 0] });
  }
  return m;
};
