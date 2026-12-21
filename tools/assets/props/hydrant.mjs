import { Mesh, getDetail } from '../../lib/mesh.mjs';

/** Kerbside hydrant: flanged barrel, bonnet, two side caps and a pumper cap. */

export const tags = ["street","kerb","clutter","painted"];

export default () => {
  const m = new Mesh();
  m.paint(0xb8b0a8).lathe('metal_rust', { seg: 12, pts: [[0.19, 0], [0.19, 0.05], [0.12, 0.07]] });
  m.paint(0xff3a20);
  m.lathe('metal_painted', { seg: 12, pts: [[0.125, 0.06], [0.115, 0.58], [0.165, 0.6], [0.165, 0.65]] });
  m.lathe('metal_painted', { seg: 12, smooth: true, pts: [[0.165, 0.65], [0.125, 0.75], [0.045, 0.84]] });
  m.lathe('metal_painted', { seg: 6, pts: [[0.045, 0.83], [0.045, 0.9], [0, 0.9]] });
  m.lathe('metal_painted', { seg: 10, axis: 'z', pos: [0, 0.42, 0.1], pts: [[0.075, 0], [0.075, 0.06]] });
  m.tube('metal_painted', { r: 0.055, seg: 9, caps: false, path: [[-0.17, 0.48, 0], [0.17, 0.48, 0]] });
  m.paint(0xe8e8e0);
  m.lathe('metal_painted', { seg: 10, axis: 'z', pos: [0, 0.42, 0.16], pts: [[0.09, 0], [0.09, 0.05], [0, 0.07]] });
  for (const s of [-1, 1]) {
    m.tube('metal_painted', { r: 0.07, seg: 9, path: [[s * 0.16, 0.48, 0], [s * 0.21, 0.48, 0]] });
    if (!getDetail()) m.tube('metal_painted', { r: 0.025, seg: 5, path: [[s * 0.21, 0.48, 0], [s * 0.24, 0.48, 0]] });
  }
  return m;
};
