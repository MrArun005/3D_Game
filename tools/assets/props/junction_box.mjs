import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** Roadside services cabinet: two doors, louvres, overhanging lid. */

export const tags = ["street","kerb","service","painted"];

export default () => {
  const m = new Mesh();
  m.paint(0xc8c8c4).box('concrete_cast', { size: [0.92, 0.08, 0.52], pos: [0, 0.04, 0], skip: ['ny'] });
  m.paint(0x7d9684);
  m.box('metal_painted', { size: [0.82, 1.18, 0.4], pos: [0, 0.67, 0], skip: ['ny'], bevel: 0.02, keepBevel: true });
  m.box('metal_painted', { size: [0.9, 0.06, 0.48], pos: [0, 1.29, 0] });
  for (const x of [-0.2, 0.2]) m.box('metal_painted', { size: [0.375, 1.06, 0.02], pos: [x, 0.67, 0.205], skip: ['nz'] });
  m.paint(0x4c5a50);
  for (const x of [-0.2, 0.2]) {
    const n = [5, 3, 2][getDetail()];
    for (let i = 0; i < n; i++) m.box('metal_painted', { size: [0.24, 0.02, 0.012], pos: [x, 1.1 - i * 0.055, 0.219], only: ['pz', 'py'] });
  }
  m.paint(0x34393b).box('metal_painted', { size: [0.03, 0.16, 0.03], pos: [0.06, 0.66, 0.225], skip: ['nz'] });
  m.paint(0xffc020).box('plastic_signage', { size: [0.11, 0.11, 0.01], pos: [-0.2, 0.82, 0.218], only: ['pz'], rot: [0, 0, Math.PI / 4] });
  return m;
};
