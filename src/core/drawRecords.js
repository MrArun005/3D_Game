import * as THREE from 'three';

/**
 * three keeps one "render object" (shader state, uniform buffers, bind groups)
 * for every mesh it has drawn, and lets go of it only when the mesh's MATERIAL
 * is disposed. The city's materials are shared and never are, so every block
 * ever visited stayed in memory: 4 to 6 MB each (audit 1-21, 2026-12-23).
 *
 * three r185 has no public way to say "this mesh is gone". This notes each
 * record as it is made, so that `forgetDraws(mesh)` can free them. It wraps a
 * PRIVATE call, checked for r185 only: on any other version nothing is wrapped
 * and the console says so. test/drawRecords.test.js names the version.
 */
export const CHECKED_REVISION = '185';
const records = new WeakMap();       // mesh -> Set of three's RenderObjects

/* Every texture also lists the bind groups that ever read it, for the day it is
   disposed itself. The city's textures are shared too: 31 dead groups a block. */
const texturesOf = (group) => group.bindings.filter((b) => b.isSampler && b.texture).map((b) => b.texture);

export function trackDraws(renderer) {
  const objects = renderer?._objects;
  if (THREE.REVISION !== CHECKED_REVISION || typeof objects?.createRenderObject !== 'function') {
    console.warn(`drawRecords: three r${THREE.REVISION} is not the version this was checked with (r${CHECKED_REVISION}); blocks you leave will stay in memory`);
    return false;
  }
  if (objects.tracksDraws) return true;
  objects.tracksDraws = true;
  const make = objects.createRenderObject;
  objects.createRenderObject = function (...args) {
    const record = make.apply(this, args), mesh = args[3];
    let set = records.get(mesh);
    if (!set) records.set(mesh, set = new Set());
    set.add(record);
    const onDispose = record.onDispose;       // three also frees one itself when a shader has to change
    record.onDispose = () => {
      const groups = record._bindings ?? [], used = groups.map(texturesOf);      // read first: freeing a group empties it
      set.delete(record); onDispose();
      groups.forEach((g, i) => { if (!renderer._bindings.has(g)) for (const t of used[i]) renderer._textures.get(t).bindGroups?.delete(g); });
    };
    return record;
  };
  return true;
}

/** Free what three holds for a mesh that will not be drawn again. Drawn again after all, it is simply made anew. */
export function forgetDraws(mesh) {
  const set = records.get(mesh);
  if (!set) return 0;
  const n = set.size;
  for (const record of [...set]) record.dispose();
  records.delete(mesh);
  return n;
}
