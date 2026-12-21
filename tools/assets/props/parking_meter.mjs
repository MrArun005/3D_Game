import { Mesh } from '../../lib/mesh.mjs';

/** Pay-and-display head on a post: solar cap, screen, keypad, card slot. */

export const tags = ["street","kerb","clutter","painted"];

export default () => new Mesh()
  .paint(0xb9bdbd)
  .lathe('metal_galv', { seg: 8, pts: [[0.1, 0], [0.045, 0.06], [0.045, 1.1]] })
  .paint(0x2f5f9a)
  .box('metal_painted', { size: [0.27, 0.48, 0.18], pos: [0, 1.32, 0], bevel: 0.03, keepBevel: true })
  .paint(0x34393b)
  .box('metal_painted', { size: [0.3, 0.04, 0.24], pos: [0, 1.585, 0], rot: [0.18, 0, 0] })
  .box('metal_painted', { size: [0.2, 0.36, 0.012], pos: [0, 1.32, 0.092], only: ['pz'] })
  .paint(0xa8d8c0)
  .box('plastic_signage', { size: [0.15, 0.09, 0.012], pos: [0, 1.42, 0.1], only: ['pz'] })
  .paint(0xd8dada)
  .box('plastic_signage', { size: [0.09, 0.1, 0.012], pos: [-0.03, 1.29, 0.1], only: ['pz'] })
  .paint(0xffc020)
  .box('plastic_signage', { size: [0.1, 0.025, 0.02], pos: [0, 1.19, 0.1], skip: ['nz'] });
