import * as THREE from 'three';
import { toTex } from './textures.js';
import { additive } from '../core/additive.js';
import { spriteCloud } from '../core/spriteCloud.js';
import { WATER_Y } from './spans.js';

/**
 * What a swimmer does to the water: rings and foam that spread and fade behind you, and drops
 * that fly and fall back. Two draws, and none once the last ring is gone (`mesh.visible`).
 */
const RINGS = 40, DROPS = 120;
/* Lace, not flakes: fine bubbles strung along a few broken rings. */
function foam() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.translate(N / 2, N / 2);
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [R, wide, n, a0] of [[98, 9, 2600, 0.5], [70, 14, 1500, 0.26], [36, 26, 1300, 0.2]]) for (let i = 0; i < n; i++) {
    const a = r() * 6.283, gap = 0.5 + 0.5 * Math.sin(a * 5 + R) * Math.sin(a * 2 + 1), d = R + (r() + r() + r() - 1.5) * wide + 5 * Math.sin(a * 7 + R);
    if (r() > gap + 0.15) continue;
    g.fillStyle = `rgba(255,255,255,${a0 * (0.3 + r() * 0.7)})`; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 0.5 + r() * r() * 1.9, 0, 7); g.fill();
  }
  return toTex(c);
}
function drop() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), q = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,0.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return toTex(c);
}
export class SwimWater {
  constructor(scene) {
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(quad, additive(new THREE.MeshBasicMaterial({ map: foam(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), RINGS);
    this.mesh.name = 'swim_rings'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    this.rings = Array.from({ length: RINGS }, () => ({ t: 1, life: 1, x: 0, z: 0, r: 1, k: 0, a: 0 })); this.next = 0; this.light = 1;
    for (let i = 0; i < RINGS; i++) { this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, _c.setRGB(0, 0, 0)); }
    this.pos = new Float32Array(DROPS * 3).fill(-100); this.vel = new Float32Array(DROPS * 3); this.live = new Uint8Array(DROPS); this.nd = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.drops = new THREE.Points(g, additive(new THREE.PointsMaterial({ map: drop(), size: 0.13, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    this.drops.frustumCulled = false; this.drops.renderOrder = 5; spriteCloud(this.drops); this.drops.visible = this.mesh.visible = false;
    scene.add(this.mesh, this.drops); this.trail = 0;
  }
  ring(x, z, r = 1.2, k = 0.4, life = 1.6) { const o = this.rings[this.next = (this.next + 1) % RINGS]; Object.assign(o, { t: 0, life, x, z, r, k, a: Math.random() * 6.28 }); this.mesh.visible = true; }
  /** `n` drops thrown up from a point, `up` m/s. */
  splash(x, z, n = 8, up = 2, wide = 0.8, vx = 0, vz = 0) {
    for (let i = 0; i < n; i++) { const o = (this.nd = (this.nd + 1) % DROPS) * 3, a = Math.random() * 6.28, s = wide * (0.3 + Math.random()); this.live[this.nd] = 1;
      this.pos[o] = x + Math.cos(a) * 0.12; this.pos[o + 1] = WATER_Y + 0.03; this.pos[o + 2] = z + Math.sin(a) * 0.12; this.vel[o] = Math.cos(a) * s + vx; this.vel[o + 1] = up * (0.4 + 0.8 * Math.random()); this.vel[o + 2] = Math.sin(a) * s + vz; }
    this.drops.visible = true;
  }
  /** Into the water from `v` m/s. */
  plunge(x, z, v) { const k = Math.min(1, v / 8); this.ring(x, z, 1.6 + 1.6 * k, 0.6, 2.2); this.ring(x, z, 0.9 + 0.8 * k, 0.7, 1.3); this.splash(x, z, 24 + 50 * k | 0, 2.4 + 3.6 * k, 1.3 + k); }
  /** A swimmer at x, z on `yaw`: foam at the feet all the while. */
  wake(dt, x, z, yaw, speed) {
    this.trail -= dt; if (this.trail > 0) return; const c = Math.cos(yaw), s = -Math.sin(yaw);
    if (speed > 0.6) { this.trail = 0.5 / speed; const j = (Math.random() - 0.5) * 0.3; this.ring(x - c * 0.8 - s * j, z - s * 0.8 + c * j, 0.34 + 0.16 * speed, 0.1 + 0.07 * speed, 1.3); if (speed > 1.9) this.splash(x - c * 0.95, z - s * 0.95, 3, 1.3, 0.35); }
    else { this.trail = 0.75; this.ring(x, z, 0.95, 0.16, 1.8); }
  }
  /** `light` 0..1: how much there is for foam to throw back. */
  update(dt, light = 1) {
    if (this.mesh.visible) {
      let any = false;
      this.rings.forEach((o, i) => {
        if (o.t >= 1) return; o.t = Math.min(1, o.t + dt / o.life); any ||= o.t < 1;
        const r = o.t >= 1 ? 0 : o.r * (0.35 + 0.65 * Math.sqrt(o.t)) * 2, k = o.k * (1 - o.t) ** 1.4 * light;
        this.mesh.setMatrixAt(i, _m.makeRotationY(o.a).scale(_s.set(r, 1, r)).setPosition(o.x, WATER_Y + 0.02 + i * 0.0004, o.z)); this.mesh.setColorAt(i, _c.setRGB(k * 0.92, k, k));
      });
      this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true; this.mesh.visible = any;
    }
    if (this.drops.visible) {
      let n = 0; const P = this.pos, V = this.vel;
      for (let i = 0; i < DROPS; i++) { if (!this.live[i]) continue; const o = i * 3; V[o + 1] -= 9.8 * dt; P[o] += V[o] * dt; P[o + 1] += V[o + 1] * dt; P[o + 2] += V[o + 2] * dt; if (P[o + 1] < WATER_Y - 0.02) { this.live[i] = 0; P[o + 1] = -100; } else n++; }
      this.drops.geometry.attributes.position.needsUpdate = true; this.drops.material.opacity = 0.12 + 0.45 * light; this.drops.visible = n > 0;
    }
  }
}
const _m = new THREE.Matrix4(), _c = new THREE.Color(), _s = new THREE.Vector3();
