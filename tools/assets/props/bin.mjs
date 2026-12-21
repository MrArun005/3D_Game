import { Mesh } from '../../lib/mesh.mjs';

/** Street litter bin: a drum under a domed hood, open all round. */

export const tags = ["street","kerb","clutter","painted"];

export default () => {
  const m = new Mesh();
  m.paint(0x33584a);
  m.lathe('metal_painted', { seg: 13, pts: [[0.2, 0], [0.25, 0.08], [0.27, 0.67], [0.285, 0.67], [0.285, 0.72], [0.25, 0.72]] });
  m.paint(0x1c2422).lathe('metal_painted', { seg: 13, pts: [[0.25, 0.72], [0, 0.6]] });      // the dark inside
  m.paint(0xd8b040).lathe('metal_painted', { seg: 13, pts: [[0.271, 0.5], [0.273, 0.55]] });
  m.paint(0x33584a);
  for (const [x, z] of [[0.21, 0], [-0.21, 0], [0, -0.21]]) m.box('metal_painted', { size: [0.05, 0.2, 0.05], pos: [x, 0.8, z], skip: ['py', 'ny'] });
  m.lathe('metal_painted', { seg: 13, smooth: true, pts: [[0.29, 0.88], [0.22, 0.98], [0, 1.02]] });
  m.lathe('metal_painted', { seg: 13, pts: [[0, 0.88], [0.29, 0.88]] });
  return m;
};
