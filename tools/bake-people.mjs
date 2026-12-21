import { finishRig } from './cloth-light.mjs';
// Build single-draw animated characters from the project's CC0 Quaternius rigs.
// Preserve the original animation tracks, skin weights, geometry and facial detail.
import { NodeIO } from '@gltf-transform/core';
import { joinPrimitives, prune } from '@gltf-transform/functions';
import { mkdir } from 'node:fs/promises';
const io = new NodeIO();
const folder = 'public/models/characters';
await mkdir(folder + '/street', { recursive: true });
for (const name of ['longsleeve','woman','man','woman2','suit','casual']) {
  const doc = await io.read(folder + '/civilian_' + name + '.glb');
  const root = doc.getRoot(), buffer = root.listBuffers()[0];
  const mat = doc.createMaterial('Streetwear').setRoughnessFactor(0.73).setMetallicFactor(0);
  for (const mesh of root.listMeshes()) {
    const parts = mesh.listPrimitives();
    for (const p of parts) {
      const zone = p.getMaterial().getName();
      const slot = /Skin/.test(zone) ? 0 : /Hair|Eyebrows/.test(zone) ? 1 :
        /Pants/.test(zone) ? 3 : /Shoes/.test(zone) ? 4 : /Eyes/.test(zone) ? 5 :
        /Shirt2|LightJacket|Socks|Details|Tie/.test(zone) ? 6 : 2;
      const n = p.getAttribute('POSITION').getCount();
      p.setMaterial(mat);
      p.setAttribute('_STYLE',doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Float32Array(n).fill(slot)));
      for (const sem of p.listSemantics()) if (sem.startsWith('TEXCOORD')) p.setAttribute(sem, null);
    }
    const joined = joinPrimitives(parts);
    joined.setAttribute('_OCCLUSION',doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(finishRig(joined)));
    for (const p of parts) mesh.removePrimitive(p);
    mesh.addPrimitive(joined);
  }
  await doc.transform(prune({ keepLeaves: true }));
  await io.write(folder + '/street/' + name + '.glb', doc);
}
