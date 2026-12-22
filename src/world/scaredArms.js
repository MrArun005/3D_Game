import * as THREE from 'three';
import { elbowOf } from './officerHuman.js';

/**
 * Both hands up, or over the head, on top of whatever clip somebody is in:
 * a hook for HumanFleet (q: 24 local quaternions, h: the hips). For people who
 * are only a record and a body; officers and clerks have their own arms.
 */
const Q = Array.from({ length: 7 }, () => new THREE.Quaternion()), V = Array.from({ length: 8 }, () => new THREE.Vector3());
const REST = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1)], Z = new THREE.Vector3(0, 0, 1);

export function scaredArms(q, h, off, how, k) {
  const at = (j, o) => o.fromArray(q, j * 4).normalize();
  if (how === 'cower') for (const j of [1, 2]) at(j, Q[0]).premultiply(Q[1].setFromAxisAngle(Z, -0.2 * k)).toArray(q, j * 4);
  const G = Q[2].identity(), chest = V[0].fromArray(h);
  for (let j = 0; j < 4; j++) { if (j) chest.add(V[1].fromArray(off[j]).applyQuaternion(G)); G.multiply(at(j, Q[0])); }
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, J = i ? 10 : 6, Gs = Q[3].copy(G).multiply(at(J, Q[0]));
    const sh = V[2].copy(chest).add(V[1].fromArray(off[J]).applyQuaternion(G)).add(V[1].fromArray(off[J + 1]).applyQuaternion(Gs));
    const goal = how === 'cower' ? V[3].set(chest.x + 0.2, chest.y + 0.42, 0.12 * s) : V[3].set(chest.x + 0.12, chest.y + 0.48, 0.36 * s);
    const a = Math.abs(off[J + 2][2]), b = Math.abs(off[J + 3][2]), elbow = elbowOf(sh, goal, a, b, V[1].set(-0.25, how === 'cower' ? -1 : -0.5, (how === 'cower' ? 0.55 : 1) * s), V[4]);
    const swing = (Gp, to, j) => { const now = at(j, Q[0]); now.slerp(Q[4].copy(Gp).invert().multiply(Q[5].setFromUnitVectors(REST[i], to)), k).toArray(q, j * 4); return Gp.multiply(now); };
    const Ga = swing(Gs, V[5].subVectors(elbow, sh).normalize(), J + 1); swing(Ga, V[5].subVectors(goal, elbow).normalize(), J + 2);
  }
}
