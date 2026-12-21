import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** Street bench: cast scroll ends with armrests, shaped timber seat and back. */

export const tags = ["street","kerb","seating","painted"];

export default () => {
  const m = new Mesh();
  const lo = getDetail() > 0;
  m.paint(0x3f5a4c);
  for (const x of [-0.74, 0.74]) {
    // back leg, sweeping up into the back; front leg, bending over into the arm
    m.tube('metal_painted', { r: 0.028, seg: 6, path: [[x, 0, -0.3], [x, 0.4, -0.2], [x, 0.94, -0.33]] });
    m.tube('metal_painted', { r: 0.028, seg: 6, caps: !lo, path: [[x, 0, 0.27], [x, 0.36, 0.2], [x, 0.62, 0.24], [x, 0.68, 0.16], [x, 0.66, -0.26]] });
    m.box('metal_painted', { size: [0.05, 0.05, 0.44], pos: [x, 0.4, 0], skip: ['py', 'pz', 'nz'] });
  }
  m.paint(0xffd9a8);
  // seat: four slats dished toward the back
  for (const [z, y, a] of [[0.2, 0.45, 0.14], [0.08, 0.44, 0], [-0.04, 0.435, 0], [-0.16, 0.44, -0.12]]) {
    m.box('timber_bare', { size: [1.8, 0.035, 0.105], pos: [0, y, z], rot: [a, 0, 0], skip: ['ny'] });
  }
  for (const [y, z] of [[0.58, -0.215], [0.72, -0.25], [0.86, -0.283]]) {
    m.box('timber_bare', { size: [1.8, 0.11, 0.035], pos: [0, y, z], rot: [-0.24, 0, 0] });
  }
  return m;
};
