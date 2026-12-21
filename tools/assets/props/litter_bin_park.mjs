import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** Timber-slat park bin with a steel liner and rim. */

export const tags = ["park","clutter","painted"];

export default () => {
  const m = new Mesh();
  m.paint(0x30383a).lathe('metal_painted', { seg: 12, pts: [[0.23, 0], [0.25, 0.8]] });
  m.paint(0xf0c090);
  const n = [14, 10, 8][getDetail()];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    m.box('timber_bare', { size: [[0.105, 0.145, 0.18][getDetail()], 0.74, 0.025], pos: [Math.sin(t) * 0.275, 0.42, Math.cos(t) * 0.275], rot: [0, t, 0], skip: getDetail() ? ['nz', 'ny', 'py'] : ['nz', 'ny'] });
  }
  m.paint(0x4d5557).lathe('metal_painted', { seg: 12, pts: [[0.29, 0.79], [0.315, 0.8], [0.315, 0.85], [0.23, 0.85]] });
  m.paint(0x1c2422).lathe('metal_painted', { seg: 12, pts: [[0.23, 0.85], [0, 0.6]] });      // the dark inside
  return m;
};
