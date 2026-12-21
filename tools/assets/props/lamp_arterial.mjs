import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** 8 m arterial lamp: stepped base with a service door, tapered column and a
 *  bent swan-neck. dressing.js hangs the glowing cap (0.34 x 0.12 x 0.62) at
 *  y 8.2, z 1.55: the housing closes over it from y 8.2 up. */

export const tags = ["street","kerb","lighting","arterial","painted"];

export default () => {
  const m = new Mesh();
  const lo = getDetail() > 0;
  const n = [7, 4, 3][getDetail()];
  const neck = Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI / 2;
    return [0, 7.3 + Math.sin(t) * 1.0, (1 - Math.cos(t)) * 1.15];
  });
  m.paint(0xc8c8c4).box('concrete_cast', { size: [0.46, 0.08, 0.46], pos: [0, 0.04, 0], skip: ['ny'] });
  m.paint(0x6f7a7c);
  m.lathe('metal_painted', { seg: 10, pts: lo ? [[0.2, 0.08], [0.155, 0.26], [0.155, 1.34], [0.1, 1.46]] : [[0.2, 0.08], [0.2, 0.2], [0.155, 0.28], [0.145, 1.25], [0.17, 1.28], [0.17, 1.36], [0.1, 1.46]] });
  m.lathe('metal_painted', { seg: 10, pts: [[0.1, 1.46], [0.065, 7.3]] });
  m.tube('metal_painted', { path: neck, r: [0.062, 0.045], seg: 8, caps: false });
  m.box('metal_painted', { size: [0.1, 0.5, 0.02], pos: [0, 0.75, 0.15], skip: ['nz'] });
  m.paint(0x4d5557);
  m.box('metal_painted', { size: [0.44, 0.12, 0.95], pos: [0, 8.28, 1.55], bevel: 0.04 });
  m.box('metal_painted', { size: [0.24, 0.06, 0.4], pos: [0, 8.36, 1.36], skip: ['ny'] });
  m.paint(0xfff4dc).box('plastic_signage', { size: [0.3, 0.05, 0.56], pos: [0, 8.21, 1.55], only: ['ny'] });
  return m;
};
