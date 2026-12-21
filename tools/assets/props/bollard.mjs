import { Mesh } from '../../lib/mesh.mjs';

/** Cast pavement bollard: stepped foot, neck ring, domed head, white band. */

export const tags = ["street","kerb","clutter","painted"];

export default () => new Mesh()
  .paint(0x4a5254)
  .lathe('metal_painted', { seg: 11, pts: [[0.14, 0], [0.14, 0.1], [0.1, 0.16], [0.09, 0.62]] })
  .paint(0xffffff)
  .lathe('plastic_signage', { seg: 11, pts: [[0.093, 0.62], [0.091, 0.72]] })
  .paint(0x4a5254)
  .lathe('metal_painted', { seg: 11, pts: [[0.088, 0.72], [0.085, 0.8], [0.115, 0.82], [0.09, 0.88]] })
  .lathe('metal_painted', { seg: 11, smooth: true, pts: [[0.09, 0.88], [0.105, 0.93], [0.075, 0.99], [0, 1.01]] });
