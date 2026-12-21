import { Mesh } from '../../lib/mesh.mjs';

/** Street-name plate over a round regulatory disc, on a capped post. */

export const tags = ["street","kerb","junction","painted"];

export default () => new Mesh()
  .paint(0xb9bdbd)
  .lathe('metal_galv', { seg: 8, pts: [[0.085, 0], [0.038, 0.07], [0.038, 2.42], [0, 2.45]] })
  .paint(0xf2f2ec)
  .box('plastic_signage', { size: [0.96, 0.24, 0.03], pos: [0.36, 2.26, 0] })
  .paint(0x14508c)
  .box('plastic_signage', { size: [0.92, 0.2, 0.042], pos: [0.36, 2.26, 0], only: ['pz', 'nz'] })
  .paint(0xf2f2ec)                      // the name, as the bars it reads as from a car
  .box('plastic_signage', { size: [0.5, 0.06, 0.05], pos: [0.28, 2.285, 0], only: ['pz', 'nz'] })
  .box('plastic_signage', { size: [0.16, 0.06, 0.05], pos: [0.68, 2.285, 0], only: ['pz', 'nz'] })
  .box('plastic_signage', { size: [0.34, 0.025, 0.05], pos: [0.2, 2.205, 0], only: ['pz', 'nz'] })
  .paint(0x9a9e9e)
  .lathe('metal_galv', { seg: 16, axis: 'z', pos: [0, 1.72, 0.04], pts: [[0, 0], [0.3, 0], [0.3, 0.02]] })
  .paint(0xc01818)
  .lathe('plastic_signage', { seg: 16, axis: 'z', pos: [0, 1.72, 0.06], pts: [[0.3, 0], [0.225, 0.003]] })
  .paint(0xf2f2ec)
  .lathe('plastic_signage', { seg: 16, axis: 'z', pos: [0, 1.72, 0.063], pts: [[0.225, 0], [0, 0]] })
  .paint(0x202224)
  .box('plastic_signage', { size: [0.3, 0.075, 0.012], pos: [0, 1.72, 0.066], only: ['pz'] });
