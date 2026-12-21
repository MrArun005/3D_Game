// The worker owns a copy of each reusable template. Only finished buffers
// cross back to the render thread, never the shared catalogue buffers.
import { Matrix3, Matrix4, Vector3, Box3, Sphere } from 'three';
const templates = new Map();
const model = new Matrix4(), normal = new Matrix3(), v = new Vector3();
self.onmessage = ({ data: { id, sources, placements, count, tinted } }) => {
  try {
    for (const part of sources) templates.set(part.id, part);
    const position = new Float32Array(count * 3), normals = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2), color = tinted ? new Float32Array(count * 3) : null;
    const box = new Box3();
    let start = 0;
    for (const [key, elements, tint] of placements) {
      const src = templates.get(key);
      model.fromArray(elements);
      normal.getNormalMatrix(model);
      uv.set(src.uv, start * 2);
      for (let i = 0; i < src.position.length; i += 3) {
        const offset = start++ * 3;
        v.fromArray(src.position, i).applyMatrix4(model).toArray(position, offset);
        box.expandByPoint(v);
        v.fromArray(src.normal, i).applyNormalMatrix(normal).toArray(normals, offset);
        if (color) for (let k = 0; k < 3; k++) color[offset + k] = (src.paint ? src.paint[i + k] : 1) * (tint ? tint[k] : 1);
      }
    }
    const arrays = { position, normal: normals, uv };
    if (color) arrays.color = color;
    const sphere = box.getBoundingSphere(new Sphere());
    self.postMessage({ id, arrays, center: sphere.center.toArray(), radius: sphere.radius },
      Object.values(arrays).map(a => a.buffer));
  } catch (error) { self.postMessage({ id, error: error.message }); }
};
