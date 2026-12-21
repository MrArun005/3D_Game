import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** 6 m local street lamp: fluted base, collar, short bracket, flat LED head.
 *  dressing.js hangs the glowing cap (0.34 x 0.12 x 0.62) at y 6.02, z 0.30:
 *  the housing closes over it from y 6.02 up. */

export const tags = ["street","kerb","lighting","local","painted"];

export default () => {
  const lo = getDetail() > 0;      // 1,170 of these stand in the compact city: no moulding a car cannot see
  const m = new Mesh();
  m
  .paint(0xc8c8c4)
  .box('concrete_cast', { size: [0.36, 0.06, 0.36], pos: [0, 0.03, 0], skip: ['ny'] })
  .paint(0x6f7a7c)
  .lathe('metal_painted', { seg: 10, pts: lo ? [[0.15, 0.06], [0.115, 0.2], [0.115, 1.0], [0.05, 1.12]] : [[0.15, 0.06], [0.15, 0.16], [0.115, 0.22], [0.105, 0.95], [0.125, 0.98], [0.125, 1.04], [0.075, 1.12]] })
  .lathe('metal_painted', { seg: 8, pts: lo ? [[0.075, 1.1], [0.05, 6.14]] : [[0.075, 1.12], [0.05, 5.9], [0.07, 5.92], [0.07, 6.16], [0, 6.2]] })
  .box('metal_painted', { size: [0.08, 0.07, 0.3], pos: [0, 6.11, 0.1], skip: ['pz', 'nz'] })
  .paint(0x4d5557)
  .box('metal_painted', { size: [0.42, 0.1, 0.78], pos: [0, 6.09, 0.32], bevel: 0.035 })
  .box('metal_painted', { size: [0.2, 0.05, 0.34], pos: [0, 6.16, 0.2], skip: ['ny'] })
  .paint(0xfff4dc)
  .box('plastic_signage', { size: [0.3, 0.05, 0.56], pos: [0, 6.03, 0.3], only: ['ny'] });
  return m;
};
