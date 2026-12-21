import { Mesh } from '../../lib/mesh.mjs';

/** Glazed notice board: posts, framed case, pinned sheets, pitched cap. */

export const tags = ["park","clutter","painted"];

export default () => {
  const m = new Mesh();
  m.paint(0xf0c090);
  for (const x of [-0.8, 0.8]) m.box('timber_bare', { size: [0.1, 2.05, 0.1], pos: [x, 1.025, 0], skip: ['ny'] });
  m.paint(0x4a7058);
  m.box('timber_painted', { size: [1.5, 1.05, 0.08], pos: [0, 1.5, 0] });
  m.box('timber_painted', { size: [1.56, 0.07, 0.13], pos: [0, 1.99, 0.01] });
  m.box('timber_painted', { size: [1.56, 0.07, 0.13], pos: [0, 1.0, 0.01] });
  m.profile('timber_painted', { pts: [[-0.17, 0], [0.17, 0], [0.17, 0.03], [0, 0.16], [-0.17, 0.03]], length: 1.9, pos: [0, 2.05, 0] });
  m.paint(0xd8b890).box('plastic_signage', { size: [1.4, 0.86, 0.01], pos: [0, 1.5, 0.045], only: ['pz'] });
  for (const [x, y, w, h, c] of [[-0.48, 1.6, 0.3, 0.42, 0xf4f4ee], [-0.1, 1.68, 0.32, 0.24, 0xf0d860], [-0.12, 1.33, 0.26, 0.34, 0xf4f4ee], [0.24, 1.6, 0.28, 0.4, 0x78b0d8], [0.56, 1.42, 0.22, 0.32, 0xe88870]]) {
    m.paint(c).box('plastic_signage', { size: [w, h, 0.006], pos: [x, y, 0.054], only: ['pz'] });
  }
  m.paint(0xffffff).box('glass_shop', { size: [1.42, 0.9, 0.01], pos: [0, 1.5, 0.068], only: ['pz'] });
  return m;
};
