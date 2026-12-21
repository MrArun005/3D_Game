import { Mesh } from '../../lib/mesh.mjs';

/** Traffic cone: orange, two white sleeves, black rubber foot. */

export const tags = ["roadworks","clutter","painted"];

export default () => new Mesh()
  .paint(0x26282a)
  .box('plastic_signage', { size: [0.38, 0.045, 0.38], pos: [0, 0.0225, 0], bevel: 0.015 })
  .paint(0xff5a14)
  .lathe('plastic_signage', { seg: 12, pts: [[0.15, 0.045], [0.14, 0.08], [0.118, 0.24]] })
  .paint(0xf6f6f2)
  .lathe('plastic_signage', { seg: 12, pts: [[0.12, 0.24], [0.098, 0.38]] })
  .paint(0xff5a14)
  .lathe('plastic_signage', { seg: 12, pts: [[0.095, 0.38], [0.078, 0.48]] })
  .paint(0xf6f6f2)
  .lathe('plastic_signage', { seg: 12, pts: [[0.08, 0.48], [0.063, 0.58]] })
  .paint(0xff5a14)
  .lathe('plastic_signage', { seg: 12, pts: [[0.06, 0.58], [0.036, 0.72], [0.02, 0.73], [0, 0.71]] });
