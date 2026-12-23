import * as THREE from 'three';
/** One full-screen draw into a target of its own. `count` is what the report's table is built from. */
export class Quad {
  constructor(name, w, h, node, { filter = THREE.LinearFilter, type = THREE.HalfFloatType } = {}) {
    this.name = name; this.rt = new THREE.RenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: false, minFilter: filter, magFilter: filter, generateMipmaps: false });
    this.rt.texture.name = `air.${name}`; this.mat = new THREE.NodeMaterial(); this.mat.name = `air.${name}`; this.mat.fragmentNode = node; this.mat.depthTest = this.mat.depthWrite = false;
    this.quad = new THREE.QuadMesh(this.mat); this.quad.name = `air.${name}`;
  }
  get bytes() { return this.rt.width * this.rt.height * (this.rt.texture.type === THREE.HalfFloatType ? 8 : 16); }
  resize(w, h) { if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); }
  draw(renderer) { const t = renderer.getRenderTarget(), m = renderer.getMRT(); renderer.setMRT(null); renderer.setRenderTarget(this.rt); this.quad.render(renderer); renderer.setRenderTarget(t); renderer.setMRT(m); }
  dispose() { this.rt.dispose(); this.mat.dispose(); }
}
