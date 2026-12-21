import { Mesh } from '../../lib/mesh.mjs';

/** Red pillar box: black plinth, banded cap, slot, collection plate. */

export const tags = ["street","kerb","clutter","painted"];

export default () => new Mesh()
  .paint(0x34393b)
  .lathe('metal_painted', { seg: 16, pts: [[0.34, 0], [0.34, 0.16], [0.31, 0.2]] })
  .paint(0xff2a1c)
  .lathe('metal_painted', { seg: 16, pts: [[0.31, 0.2], [0.31, 1.24], [0.36, 1.3], [0.36, 1.37]] })
  .lathe('metal_painted', { seg: 16, smooth: true, pts: [[0.36, 1.37], [0.24, 1.48], [0, 1.52]] })
  .box('metal_painted', { size: [0.34, 0.16, 0.08], pos: [0, 1.08, 0.3], bevel: 0.02, keepBevel: true })
  .box('metal_painted', { size: [0.36, 0.55, 0.05], pos: [0, 0.62, 0.285], skip: ['nz'] })
  .paint(0x101214)
  .box('metal_painted', { size: [0.26, 0.045, 0.01], pos: [0, 1.09, 0.342], only: ['pz'] })
  .paint(0xf2f2ec)
  .box('plastic_signage', { size: [0.2, 0.14, 0.01], pos: [0, 0.76, 0.313], only: ['pz'] })
  .paint(0xd8b040)
  .box('metal_painted', { size: [0.035, 0.05, 0.015], pos: [0.13, 0.6, 0.312], only: ['pz'] });
