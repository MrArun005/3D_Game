import * as THREE from 'three';

let worker, serial = 0, disabled = false;
const jobs = new Map(), known = new Set();

function disable(reason) {
  console.warn('Street geometry falling back to local merges', reason);
  disabled = true;
  worker?.terminate();
  for (const resolve of jobs.values()) resolve(null);
  jobs.clear();
  known.clear();
}

export function mergeInBackground(items, template) {
  if (disabled || typeof Worker === 'undefined') return null;
  try {
    if (!worker) {
      worker = new Worker(new URL('./geometryWorker.js', import.meta.url), { type: 'module' });
      worker.onerror = event => disable(event.message);
      worker.onmessageerror = () => disable('invalid message');
      worker.onmessage = ({ data }) => {
        if (data.error) return disable(data.error);
        const resolve = jobs.get(data.id);
        if (!resolve) return;
        jobs.delete(data.id);
        const geometry = new THREE.BufferGeometry();
        for (const [name, array] of Object.entries(data.arrays)) {
          geometry.setAttribute(name, new THREE.BufferAttribute(array, name === 'uv' ? 2 : 3));
        }
        geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3().fromArray(data.center), data.radius);
        resolve(geometry);
      };
    }
    const sources = [], placements = [];
    let count = 0;
    for (const it of items) {
      const g = template(it.part);
      if (!known.has(g.id)) {
        const { position, normal, uv } = g.attributes;
        sources.push({ id: g.id, position: position.array, normal: normal.array, uv: uv.array, paint: it.part.paint ?? null });
        known.add(g.id);
      }
      count += g.attributes.position.count;
      placements.push([g.id, it.matrix.elements, it.color && [it.color.r, it.color.g, it.color.b]]);
    }
    const id = ++serial;
    const result = new Promise(resolve => jobs.set(id, resolve));
    worker.postMessage({ id, sources, placements, count, tinted: !!items[0].coloured });
    return result;
  } catch (error) {
    disable(error);
    return null;
  }
}
