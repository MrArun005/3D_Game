import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';
/**
 * Which six models are parked in a cell of the city (2026-12-24). Every parked
 * model is two draws a cell, so a cell keeps to six; which six differs from cell to
 * cell. It was the same six in the whole city, and none of the coupes, open
 * cars and second saloons the traffic drives. One of each row, always.
 */
export const KERB_ROWS = [['sedan', 'saloon2'], ['hatch', 'hatch2', 'hatch3'], ['suv'], ['van', 'pickup'], ['wagon', 'saloon2', 'sedan'], ['coupe', 'open', 'sports', 'sports2']];
/** The first model of a row that has a parked version stands in for one that has none (a file that did not load). */
export function kerbFleet(cx, cz, stunt) {
  const out = [], rnd = mulberry32(((cx * 73856093) ^ (cz * 19349663)) >>> 0);
  KERB_ROWS.forEach((row, i) => { const ok = row.filter((b) => !out.includes(b) && stunt[b]?.kerb); out.push(ok[Math.floor(rnd() * ok.length)] ?? ['sedan', 'hatch', 'suv', 'van', 'wagon', 'pickup'][i]); });
  return out;
}

/* ---- the ones beside you ---- */
const SLOTS = 3, IN = 16, OUT = 19;
/**
 * The parked cars nearest you as the traffic shows a car close by: door lines,
 * handles, mirrors, a windscreen in the open one, seats behind clear glass. The
 * row at the kerb is the middle distance version, which is right from a few metres
 * on and bare beside you. Its place in the row is empty meanwhile. Three at a time.
 */
export class NearKerb {
  constructor(world, scene) { this.world = world; this.scene = scene; this.slots = []; this.wait = 0; }
  /** Every eighth call: who is near (x, z) now. */
  update(x, z) {
    if (this.wait-- > 0) return; this.wait = 7;
    const W = this.world, stunt = W.assets?.geo?.stunt; if (!stunt) return;
    const all = W.nearbyParked(x, z), d = (s) => Math.hypot(s.x - x, s.z - z);
    for (const o of this.slots) if (o.solid && (d(o.solid) > OUT || !all.includes(o.solid) || W.parkedLod.get(o.solid.chunk)?.byBody?.[o.solid.body] !== o.row)) this.#back(o);
    const want = []; for (const s of all) if (s.index !== undefined && stunt[s.body]?.street?.near?.paint && stunt[s.body].kerb && d(s) < IN && W.parkedLod.get(s.chunk)?.byBody?.[s.body]) want.push(s);
    want.sort((a, b) => d(a) - d(b)); want.length = Math.min(want.length, SLOTS);
    for (const s of want) {
      if (this.slots.some((o) => o.solid === s)) continue;
      let o = this.slots.find((q) => !q.solid);
      if (!o && this.slots.length < SLOTS) this.slots.push(o = this.#slot(stunt[s.body]));
      if (!o) { o = this.slots.filter((q) => !want.includes(q.solid)).sort((a, b) => d(b.solid) - d(a.solid))[0]; if (!o || d(o.solid) < d(s) + 2) continue; this.#back(o); }      // two metres nearer, or they would take turns
      this.#take(o, s, stunt[s.body]);
    }
  }
  #slot(kit) {
    const mesh = new THREE.Mesh(kit.street.near.paint, kit.paintMat.clone()), detail = new THREE.Mesh(kit.street.near.detail, kit.detailMat); mesh.name = 'kerb_near'; mesh.castShadow = mesh.receiveShadow = true; detail.receiveShadow = true;
    mesh.matrixAutoUpdate = detail.matrixAutoUpdate = false; mesh.visible = false; mesh.add(detail); this.scene.add(mesh); return { mesh, detail, solid: null, was: new THREE.Matrix4() };
  }
  #take(o, s, kit) {
    const row = this.world.parkedLod.get(s.chunk).byBody[s.body]; row.near.getMatrixAt(s.index, o.was); if (Math.abs(o.was.elements[15] - 1) > 0.5 || o.was.elements[5] < 0.5) return;      // driven away already
    o.solid = s; o.row = row; o.mesh.geometry = kit.street.near.paint; o.detail.geometry = kit.street.near.detail; o.detail.material = kit.detailMat; o.detail.userData.plate = s.index * 7;
    const m = o.mesh.material; m.color.setHex(s.colour); if (kit.finish) { m.metalness = kit.finish.metalness; m.roughness = kit.finish.roughness; m.envMapIntensity = kit.finish.env ?? 1; }
    o.mesh.matrix.copy(o.was); o.mesh.matrixWorldNeedsUpdate = true; o.mesh.visible = true; this.#set(o, NONE);
  }
  #set(o, m) { for (const q of [o.row.near, o.row.detail]) if (q) { q.setMatrixAt(o.solid.index, m); q.instanceMatrix.needsUpdate = true; } }
  #back(o) { if (this.world.parkedLod.get(o.solid.chunk)?.byBody?.[o.solid.body] === o.row) this.#set(o, o.was); this.#free(o); }
  #free(o) { o.solid = o.row = null; o.mesh.visible = false; }
  /** You are taking this one: its place in the row stays empty. */
  drop(solid) { const o = this.slots.find((q) => q.solid === solid); if (o) this.#free(o); }
}
const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
