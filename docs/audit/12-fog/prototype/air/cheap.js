/* Option 6: stand-ins. Cones and cards are meshes in the scene; shafts and the ray march are small passes after it. */
import * as THREE from 'three';
import { Fn, Loop, uv, vec2, vec3, vec4, float, int, texture, exp, dot, max, min, mix, clamp, select, normalize, smoothstep, positionWorld, cameraPosition, normalWorld, abs, positionGeometry, screenCoordinate, floor } from 'three/tsl';
import { U, skyAt, ign, rayAt, hg, lampsNear } from './env.js';
import { lampAir } from './froxel.js';
import { Quad } from './quad.js';

/** Lit cones under the street lamps: one instanced draw, 256 at most, 48 triangles each. */
export class Cones {
  constructor(scene) {
    const g = new THREE.ConeGeometry(3.4, 7.2, 24, 1, true); g.translate(0, -3.6, 0);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const rim = abs(dot(normalize(normalWorld), normalize(cameraPosition.sub(positionWorld)))), down = positionGeometry.y.div(-7.2), near = smoothstep(1.5, 7, cameraPosition.sub(positionWorld).length());
    m.colorNode = vec3(1, 0.70, 0.40).mul(rim.pow(1.6)).mul(float(1).sub(down).pow(1.5)).mul(near).mul(U.night).mul(U.wet.mul(0.30).add(0.35));
    this.mesh = new THREE.InstancedMesh(g, m, 256); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.name = 'air.cones'; this.scene = scene; scene.add(this.mesh); this.M = new THREE.Matrix4();
  }
  update() { const n = Math.min(256, lampsNear.length); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, this.M.makeTranslation(lampsNear[i].x, lampsNear[i].y, lampsNear[i].z)); if (n) this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = U.night.value > 0.01 ? n : 0; }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
/** Three rings of haze round the lens at 250, 800 and 2,200 m, drawn over what is behind them. */
export class Cards {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.group.name = 'air.cards';
    for (const [r, h, k] of [[250, 90, 0.10], [800, 200, 0.22], [2200, 520, 0.40]]) {
      const g = new THREE.CylinderGeometry(r, r, h, 64, 1, true); g.translate(0, h / 2 - 6, 0);
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, fog: false }), dir = normalize(positionWorld.sub(cameraPosition));
      m.colorNode = skyAt(normalize(vec3(dir.x, dir.y.max(0.015), dir.z))).add(U.city); m.opacityNode = float(k).mul(U.wet.mul(0.8).add(1)).mul(uv().y.oneMinus().pow(1.4)).min(0.9);
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5 - r / 1000; this.group.add(mesh);
    }
    scene.add(this.group);
  }
  update() { this.group.position.set(U.camPos.value.x, 0, U.camPos.value.z); }
  dispose() { this.scene.remove(this.group); for (const m of this.group.children) { m.geometry.dispose(); m.material.dispose(); } }
}
/** Shafts on the screen: from each pixel 24 steps towards the sun, counting sky. Quarter of the width and height. */
export class Shafts {
  static STEPS = 24;
  constructor(depthTex) {
    this.pass = new Quad('shafts', 4, 4, Fn(() => {
      const at = uv(), to = U.sunUv.sub(at).toVar(), step = to.mul(0.9 / Shafts.STEPS), p = at.add(step.mul(ign(screenCoordinate.xy))).toVar(), sum = float(0).toVar(), w = float(1).toVar(), all = float(0).toVar();
      Loop(Shafts.STEPS, () => { const inside = p.x.greaterThan(0).and(p.x.lessThan(1)).and(p.y.greaterThan(0)).and(p.y.lessThan(1)); sum.addAssign(select(inside, select(depthTex.sample(p).r.greaterThanEqual(0.9999999), w, float(0)), float(0))); all.addAssign(w); w.mulAssign(0.955); p.addAssign(step); });
      const r = to.mul(vec2(U.res.x.div(U.res.y), 1)).length();
      return vec4(vec3(sum.div(all).mul(exp(r.mul(-2.4)))), 1);
    })());
  }
  size(w, h) { this.pass.resize(Math.max(4, w >> 2), Math.max(4, h >> 2)); }
  light(at) { return U.sun.mul(texture(this.pass.rt.texture, at).r).mul(0.085).mul(U.shafts).mul(U.sunOn); }
  draw(r) { if (U.sunOn.value > 0) this.pass.draw(r); }
  dispose() { this.pass.dispose(); }
}
/** A ray march at half width and height: 12 steps to 160 m, lamps and the sun through the shadow map; joined to the picture by depth. */
export class March {
  static STEPS = 12;
  constructor(depthTex, seen) {
    this.depthTex = depthTex; const ray = rayAt(depthTex);
    this.pass = new Quad('march', 4, 4, Fn(() => {
      const at = uv(), r = ray(at).toVar(), len = mix(r.xyz.length(), 60000, r.w).toVar(), dir = normalize(r.xyz).toVar(), end = min(len, 160).toVar(), j = ign(screenCoordinate.xy.add(U.frame.mul(5.588238))).toVar(), L = vec3(0).toVar(), mu = hg(0.7, dot(dir, U.sunDir)).toVar(), N = March.STEPS;
      Loop(N, ({ i }) => {
        const a = float(i).add(j).div(N), b = a.mul(a), dt = a.mul(2 / N).mul(end), p = U.camPos.add(dir.mul(b.mul(end))).toVar();
        L.addAssign(lampAir(p, dir).mul(U.glowK).mul(dt)); L.addAssign(U.sun.mul(mu).mul(U.shafts.mul(0.0012)).mul(U.night.oneMinus()).mul(seen(p)).mul(dt));
      });
      return vec4(L, min(len, 4000));
    })(), { filter: THREE.NearestFilter });
  }
  size(w, h) { this.pass.resize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  /** Four half-size neighbours weighed by how close their distance is to this pixel's. */
  light(at, d) {
    const half = floor(U.res.mul(0.5)), g = at.mul(half).sub(0.5).toVar(), b = floor(g).toVar(), f = g.sub(b).toVar(), sum = vec3(0).toVar(), all = float(0).toVar(), D = min(d, 4000);
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const v = texture(this.pass.rt.texture, b.add(vec2(x + 0.5, y + 0.5)).div(half)).level(0).toVar(), w = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.02).div(abs(v.a.sub(D)).div(D.mul(0.05).add(0.2)).add(0.05));
      sum.addAssign(v.rgb.mul(w)); all.addAssign(w);
    }
    return sum.div(all);
  }
  draw(r) { this.pass.draw(r); }
  dispose() { this.pass.dispose(); }
}
