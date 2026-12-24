import { saves } from '../core/saves.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as THREE from 'three';

export const STREET_START = 10;
export const STYLES = ['longsleeve', 'woman', 'man', 'woman2', 'suit', 'casual'];
export const DEFAULT_STYLE = { body: 0, shades: false, skin: '#ac6746', hair: '#241b1a', jacket: '#116367', pants: '#1a2435', shoes: '#f1e8dc', trim: '#f5a740' };
export const STYLE_KEY = 'hb.street.v1';

export function readStyle() {
  const style = { ...DEFAULT_STYLE };
  try {
    const saved = JSON.parse(saves.getItem(STYLE_KEY));
    if (Number.isInteger(saved?.body) && STYLES[saved.body]) style.body = saved.body;
    for (const key of Object.keys(style)) {
      if (key === 'shades' && typeof saved?.shades === 'boolean') style.shades = saved.shades;
      if (key !== 'body' && key !== 'shades' && /^#[0-9a-f]{6}$/i.test(saved?.[key])) style[key] = saved[key];
    }
  } catch { /* storage is optional */ }
  return style;
}

// Each vertex keeps the source garment ID, so a change only updates one
// vertex buffer. All garments still draw with one skinned material.
export function dress(root, style) {
  const palette = [style.skin, style.hair, style.jacket, style.pants, style.shoes, '#211c23', style.trim]
    .map(value => new THREE.Color(value));
  root.traverse(o => {
    if (o.name === 'StreetShades') o.visible = style.shades;
    const slot = o.geometry?.attributes?._style;
    if (!slot) return;
    let color = o.geometry.attributes.color;
    if (!color) {
      color = new THREE.BufferAttribute(new Float32Array(slot.count * 3), 3);
      o.geometry.setAttribute('color', color);
      o.material.vertexColors = true;
      o.material.needsUpdate = true;
    }
    const occlusion = o.geometry.attributes._occlusion;
    for (let i = 0; i < slot.count; i++) {
      const c = palette[slot.getX(i)], light = occlusion?.getX(i) ?? 1;
      color.setXYZ(i,c.r*light,c.g*light,c.b*light);
    }
    color.needsUpdate = true;
  });
}

// Anchor the glasses to each rig's eye vertices in the bind pose, before
// normalising height. They follow the head through all animation clips.
export function fitShades(model, box) {
  const head = model.getObjectByName('Head');
  if (!head) return;
  const eyes = new THREE.Box3(), v = new THREE.Vector3();
  model.traverse(o => {
    const slot = o.geometry?.attributes?._style;
    if (!slot) return;
    for (let i = 0; i < slot.count; i++) {
      if (slot.getX(i) !== 5) continue;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      if (v.y > box.min.y + 0.84 * (box.max.y - box.min.y)) eyes.expandByPoint(v);
    }
  });
  if (eyes.isEmpty()) return;
  const pieces = [new THREE.BoxGeometry(.10,.022,.022).translate(0,.021,0)];
  for (const side of [-1,1]) {
    pieces.push(new RoundedBoxGeometry(.205,.145,.027,2,.013)
      .rotateY(side * .17).translate(side * .122, 0, -.011));
    pieces.push(new THREE.BoxGeometry(.021,.027,.36).translate(side * .218,.04,-.20));
  }
  const glasses = new THREE.Mesh(mergeGeometries(pieces.map(g => g.index ? g.toNonIndexed() : g)),
    new THREE.MeshStandardMaterial({ color:0x121c29, metalness:.36, roughness:.19 }));
  glasses.name = 'StreetShades';
  eyes.getCenter(glasses.position);
  glasses.position.z = eyes.max.z + .024;
  head.attach(glasses);
}
