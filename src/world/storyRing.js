import * as THREE from 'three';

/**
 * The ring a story starts in: a band on the road, a low glowing wall and a thin
 * tall beam in the middle (as wide as the ring it hid the road behind it), all one mesh with the fade in its vertex colours. One draw,
 * 384 triangles, and none at all while there is no story to offer.
 */
export function ringGeometry(r, n = 48, tall = 42) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  /* [radius, height, alpha] of the lower and the upper edge */
  const bands = [[r - 0.55, 0.07, 0.15, r, 0.07, 0.95], [r, 0.07, 0.95, r + 0.35, 0.07, 0], [r, 0.07, 0.7, r, 1.3, 0], [0.4, 0.07, 0.5, 0.4, tall, 0]];
  for (const [r0, y0, a0, r1, y1, a1] of bands) {
    const at = pos.length / 3, flat = y0 === y1;
    for (let i = 0; i <= n; i++) {
      const c = Math.cos((i / n) * Math.PI * 2), s = Math.sin((i / n) * Math.PI * 2);
      for (const [q, y, a, v] of [[r0, y0, a0, 0], [r1, y1, a1, 1]]) { pos.push(c * q, y, s * q); nor.push(flat ? 0 : c, flat ? 1 : 0, flat ? 0 : s); uv.push(i / n, v); col.push(1, 0.62, 0.12, a); }
      if (i < n) { const k = at + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

export function createStoryRing(scene, r, groundAt) {
  /* One pass: a two-sided transparent material is otherwise drawn twice. */
  const m = new THREE.Mesh(ringGeometry(r), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false }));
  m.name = 'story ring'; m.visible = false; m.renderOrder = 2; scene.add(m);
  let at = null, t = 0;
  return {
    mesh: m,
    show(spot, dt) {
      m.visible = !!spot; if (!spot) return;
      if (spot !== at) { at = spot; m.position.set(spot.x, groundAt(spot.x, spot.z), spot.z); }
      t += dt; const k = 1 + 0.035 * Math.sin(t * 3.2); m.scale.set(k, 1, k);
    },
  };
}
