import * as THREE from 'three';

/**
 * Keep a face on whoever it is talking to. The captured `idle` looks about: Mika's
 * head went 70 degrees to the side in the middle of a line to you (2026-12-23).
 * After the clip, neck and head give back what the whole spine turned away, but for
 * `FREE` either way, so the small movements stay, and come upright to within `TILT`. q: 24 local quaternions; k: 0..1.
 */
export const FREE = 0.14;
const G = new THREE.Quaternion(), L = new THREE.Quaternion(), R = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(1, 0, 0), F = new THREE.Vector3();
/** Which way the face points, in the body's frame: 0 is ahead. */
export function gazeOf(q) { G.identity(); for (let j = 0; j < 6; j++) G.multiply(L.fromArray(q, j * 4)); F.set(1, 0, 0).applyQuaternion(G); return Math.atan2(-F.z, F.x); }
export function faceAhead(q, k = 1) {
  if (k <= 0) return;
  ahead(q, k); level(q, k);
}
/** How far the head hangs to one side, in the body's frame: 0 is upright. */
export function tiltOf(q) { G.identity(); for (let j = 0; j < 6; j++) G.multiply(L.fromArray(q, j * 4)); F.set(0, 1, 0).applyQuaternion(G); return Math.atan2(F.z, F.y); }
export const TILT = 0.07;
/* The same clip lets the head hang: Teddy and Mrs. Oda told you their plans with an ear on one shoulder (2026-12-24). */
function level(q, k) {
  const all = tiltOf(q), over = all - Math.max(-TILT, Math.min(TILT, all)), room = TILT * k + Math.abs(all) * (1 - k); if (!over) return;
  for (const [j, share] of [[4, 0.5], [5, 1]]) {
    const now = tiltOf(q), left = j === 4 ? over * share : now - Math.max(-room, Math.min(room, now));
    G.identity(); for (let i = 0; i < j; i++) G.multiply(L.fromArray(q, i * 4));
    R.setFromAxisAngle(AHEAD, -left * (j === 4 ? k : 1)); L.fromArray(q, j * 4).premultiply(R.premultiply(G.invert()).multiply(G.invert())).normalize().toArray(q, j * 4);
  }
}
function ahead(q, k) {
  const yaw = gazeOf(q), over = yaw - Math.max(-FREE, Math.min(FREE, yaw)); if (!over) return;
  for (const [j, share] of [[4, 0.45], [5, 1]]) {
    const left = j === 4 ? over * share : gazeOf(q) - Math.max(-FREE, Math.min(FREE, gazeOf(q)));
    G.identity(); for (let i = 0; i < j; i++) G.multiply(L.fromArray(q, i * 4));
    R.setFromAxisAngle(UP, -left * k); L.fromArray(q, j * 4).premultiply(R.premultiply(G.invert()).multiply(G.invert())).normalize().toArray(q, j * 4);
  }
}
