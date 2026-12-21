import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** Sheffield cycle stands: bent hoops on floor flanges. */

export const tags = ["street","kerb","clutter","painted"];

export default () => {
  const m = new Mesh();
  const n = [5, 1, 1][getDetail()];
  const R = 0.16;
  m.repeatX(4, 0.8, (x) => {
    const path = [[x - 0.3, 0, 0]];
    for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI / 2; path.push([x - 0.3 + R - Math.cos(t) * R, 0.62 + Math.sin(t) * R, 0]); }
    for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI / 2; path.push([x + 0.3 - R + Math.sin(t) * R, 0.62 + Math.cos(t) * R, 0]); }
    path.push([x + 0.3, 0, 0]);
    m.paint(0xd4d8d8).tube('metal_galv', { path, r: 0.026, seg: 7, caps: false });
    m.paint(0x9a9e9e);
    if (!getDetail()) for (const s of [-0.3, 0.3]) m.lathe('metal_galv', { seg: 7, pos: [x + s, 0, 0], pts: [[0.07, 0], [0.07, 0.012], [0.026, 0.016]] });
  });
  return m;
};
