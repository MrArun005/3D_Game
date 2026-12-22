import * as THREE from 'three';
import { exp, float, normalView, positionViewDirection, smoothstep, uniform, uv } from 'three/tsl';
import { additive } from '../core/additive.js';

/**
 * The police helicopter's searchlight (2026-12-22): what you see of it, that
 * is the pool on the ground and the shaft in the air. The light itself is a
 * SpotLight (game/helicopter.js) with the same half-angle.
 *
 * The pool is a hot middle inside a wide dim skirt that reaches zero before
 * the edge of its quad, so there is no outline to see. It lies on the ground
 * as a cone of light does: long away from the lamp, narrow across.
 */
export const HALF_ANGLE = 0.085;
const LIFT = 0.2;                 // over the pavement slab (0.15), under a car's sill
const LONGEST = 2.4;              // a lamp near the horizon would stretch it for ever

/** How much of the lamp arrives `beam` metres away: all of it on station (about 90 m), nothing by 200. While the machine was still a kilometre off the pool lay over the whole district. */
export function reach(beam) { const t = Math.max(0, Math.min(1, (200 - beam) / 80)); return t * t * (3 - 2 * t); }

/** Brightness of the pool at r (0 middle, 1 edge). The same sum the shader does. */
export function poolAt(r) {
  const s = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return (0.62 * Math.exp(-r * r * 7) + 0.38 * (1 - s(0.1, 0.95, r))) * (1 - s(0.7, 1, r));
}

/** Where the pool lies for a lamp at `from` held on (x, y, z): half-width, half-length, and the heading it is long along. */
export function poolShape(from, x, y, z) {
  const dx = x - from.x, dz = z - from.z, flat = Math.hypot(dx, dz), h = Math.max(1, from.y - y), beam = Math.hypot(flat, h);
  const across = beam * Math.tan(HALF_ANGLE);
  return { across, along: across * Math.min(LONGEST, beam / h), yaw: flat > 0.5 ? Math.atan2(-dz, dx) : 0, beam };
}

export class Searchlight {
  constructor(scene) {
    this.power = uniform(0.2); this.shaft = uniform(0.05);
    const basic = () => new THREE.MeshBasicNodeMaterial({ color: 0xe9f1ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const pm = basic(), r = uv().sub(0.5).length().mul(2);
    pm.name = 'searchlight_pool';
    pm.opacityNode = exp(r.mul(r).mul(-7)).mul(0.62).add(float(1).sub(smoothstep(0.1, 0.95, r)).mul(0.38)).mul(float(1).sub(smoothstep(0.7, 1, r))).mul(this.power);
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), additive(pm));
    this.pool.name = 'searchlight-pool';

    /* The shaft: bright at the lamp, gone before it lands, and thin where you
       look along its skin, so it has no outline either. uv.y is 1 at the lamp. */
    const cm = basic(), face = normalView.dot(positionViewDirection).abs();
    cm.name = 'searchlight_shaft';
    cm.opacityNode = face.mul(face).mul(uv().y.mul(0.92).pow(1.6)).mul(this.shaft);
    this.cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 32, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), additive(cm));      // the tip at the origin, opening along +Z
    this.cone.name = 'searchlight-shaft';
    for (const m of [this.pool, this.cone]) { m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m); }
  }
  set visible(v) { this.pool.visible = this.cone.visible = v; }
  /** `from`: the lamp's lens in the world. `night` 0 noon .. 1 dark. */
  aim(from, x, y, z, night) {
    const s = poolShape(from, x, y, z), k = reach(s.beam);
    this.visible = k > 0; if (!k) return;
    this.pool.position.set(x, y + LIFT, z); this.pool.rotation.y = s.yaw; this.pool.scale.set(s.along, 1, s.across);
    this.cone.position.copy(from); this.cone.lookAt(x, y, z); this.cone.scale.set(s.across, s.across, s.beam);
    this.power.value = (0.16 + 0.5 * night) * k; this.shaft.value = (0.05 + 0.2 * night) * k;
  }
}
