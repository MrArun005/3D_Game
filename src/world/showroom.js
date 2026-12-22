import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { artMaterial } from './artBuildings.js';
import { toTex } from './textures.js';
import { KERB_H } from './metrics.js';

/**
 * The garage you can drive into (2026-12-22): the empty Little Tokyo lot
 * (block 313, 295 m from the spawn), one bay per player car, nine a side
 * along a drive-through aisle.
 *
 * Whatever you are wearing is out of its bay; everything else stands in its
 * own. Drive or walk up to a car and N takes it (or buys it): this file only
 * points game/garage.js at the car in front of you, so prices, ownership and
 * the save stay in one place.
 *
 * Local frame: +X along the aisle, +Z across it, origin on the floor in the
 * middle. `toWorld` is the block's own turn, the one its buildings use.
 *
 * The cars are display copies (tools/showroom-cars.mjs, 12-37k triangles, 3-9
 * draws, 9.2 MB for all seventeen) fetched inside LOAD_R only, so a boot at
 * the spawn downloads none of them, and drawn inside CAR_R only.
 */
export const BLOCK = 313;
const OFF_X = -26, OFF_Z = -25;                   // the building's middle, in the block's frame: the north-west corner
export const HL = 21; const HD = 10.75, EAVE = 4.3, TOP = 5.9; // half length, half depth, underside of the roof band, parapet
const DOOR = 4.7;                                 // half width of the opening at either end
const PITCH = 4, ROW_Z = 7.5;
export const LOAD_R = 220, CAR_R = 90, SHELL_R = 700, REACH = 5.2;

/** Bays for a list of car ids: the first half along the glass, the rest along the brick. Pure; tested. */
export function bayPlan(files) {
  const per = Math.ceil(files.length / 2);
  return files.map((file, i) => {
    const row = i < per ? -1 : 1, k = i % per;
    return { file, x: (k - (per - 1) / 2) * PITCH, z: row * ROW_Z, row, yaw: (row * Math.PI) / 2 };   // noses to the aisle
  });
}

/** Walls as { x, z, hw, hd } in the local frame: two long sides, four stubs beside the openings. */
export const WALLS = [
  { x: 0, z: -HD, hw: HL, hd: 0.2 }, { x: 0, z: HD, hw: HL, hd: 0.2 },
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * HL, z: sz * (HD + DOOR) / 2, hw: 0.2, hd: (HD - DOOR) / 2 }))),
];

/** The car you are standing at: nearest bay within REACH that still has its car in it. */
export function bayAt(bays, lx, lz, out) {
  let best = null, bd = REACH;
  for (const b of bays) {
    if (b.file === out) continue;
    const d = Math.hypot(b.x - lx, b.z - lz);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

export const displayFile = (id) => (id.startsWith('s-')
  ? `/models/vendor/sketchfab/show/${id.slice(2)}.glb` : `/models/garage/${id}.glb`);

/** A box with UVs in metres, so a library texture keeps its real size on every face. */
function box(w, h, d, x, y, z, hex = 0xffffff) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal, c = new THREE.Color(hex);
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)) > 0.5, ay = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, uv.getX(i) * (ax ? d : w), uv.getY(i) * (ay ? d : h));
  }
  const col = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g.translate(x, y, z);
}
function tint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/* The atlas: the fascia on top, then a 5 x 5 grid of bay plates. */
const AW = 2048, AH = 1024, SIGN_H = 256, PW = 409, PH = 153;
const plateCell = (i) => [(i % 5) * PW, SIGN_H + Math.floor(i / 5) * PH];
/** A quad facing +Z showing one pixel rect of the atlas. */
function panel(w, h, [px, py, pw, ph]) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + uv.getX(i) * pw) / AW, 1 - (py + (1 - uv.getY(i)) * ph) / AH);
  return g;
}

function shell(bays) {
  const parts = { brick: [], concrete: [], metal: [], floor: [], paint: [], light: [], glass: [], sign: [] };
  const { brick, concrete, metal, floor, light, glass, sign } = parts;
  const STEEL = 0x2b3036, CREAM = 0xd9d2c4, YELLOW = 0xe3a91c;

  floor.push(box(HL * 2, 0.3, HD * 2, 0, -0.15, 0, 0xb9bcbd));
  for (const s of [-1, 1]) floor.push(box(9, 0.3, DOOR * 2, s * (HL + 4.5), -0.15, 0, 0x9a9da0));   // the aprons
  // the long brick wall, and the glazed one facing the street: sill, mullions, transom, glass
  brick.push(box(HL * 2, EAVE, 0.4, 0, EAVE / 2, HD, CREAM), box(HL * 2, 0.55, 0.4, 0, 0.275, -HD, CREAM));
  for (let i = 0; i <= 18; i++) metal.push(box(0.09, EAVE - 0.55, 0.14, -HL + (i * HL) / 9, (EAVE + 0.55) / 2, -HD, STEEL));
  metal.push(box(HL * 2, 0.09, 0.14, 0, 3.1, -HD, STEEL));
  glass.push(box(HL * 2, EAVE - 0.55, 0.03, 0, (EAVE + 0.55) / 2, -HD, 0xffffff));
  // the two ends: brick either side of the opening, hazard posts on the jambs
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    brick.push(box(0.4, EAVE, HD - DOOR, sx * HL, EAVE / 2, (sz * (HD + DOOR)) / 2, CREAM));
    metal.push(box(0.5, 1.1, 0.14, sx * HL, 0.55, sz * (DOOR + 0.06), YELLOW));
    metal.push(box(0.24, EAVE, 0.12, sx * HL, EAVE / 2, sz * (DOOR + 0.05), STEEL));
  }
  // the roof: slab, a band all round it, a coping
  concrete.push(box(HL * 2, 0.3, HD * 2, 0, EAVE + 0.85, 0, 0xcfd0cf));
  for (const s of [-1, 1]) {
    metal.push(box(HL * 2 + 0.7, TOP - EAVE, 0.3, 0, (TOP + EAVE) / 2, s * (HD + 0.2), STEEL), box(0.3, TOP - EAVE, HD * 2 + 0.4, s * (HL + 0.2), (TOP + EAVE) / 2, 0, STEEL));
    concrete.push(box(HL * 2 + 0.9, 0.1, 0.5, 0, TOP + 0.05, s * (HD + 0.2), 0xe6e4de), box(0.5, 0.1, HD * 2 + 0.6, s * (HL + 0.2), TOP + 0.05, 0, 0xe6e4de));
  }
  for (const [x, z] of [[-9, 4], [6, -3], [10, 5]]) metal.push(box(2.2, 1.1, 1.5, x, EAVE + 1.55, z, 0x9aa0a4));   // roof plant
  // steel frames between every pair of bays: flanged posts and an I-beam
  for (let i = -5; i <= 5; i++) {
    const x = i * PITCH;
    if (Math.abs(x) > HL) continue;
    for (const s of [-1, 1]) metal.push(box(0.22, EAVE, 0.05, x, EAVE / 2, s * (HD - 0.25), STEEL), box(0.05, EAVE, 0.24, x, EAVE / 2, s * (HD - 0.38), STEEL), box(0.22, EAVE, 0.05, x, EAVE / 2, s * (HD - 0.52), STEEL));
    metal.push(box(0.05, 0.36, HD * 2 - 0.5, x, EAVE + 0.4, 0, STEEL), box(0.2, 0.04, HD * 2 - 0.5, x, EAVE + 0.2, 0, STEEL));
  }
  // tube lights: two runs over the noses, one down the aisle
  for (const z of [-5.2, 0, 5.2]) for (let i = 0; i < 9; i++) {
    light.push(box(2.6, 0.06, 0.16, (i - 4) * PITCH, EAVE + 0.1, z));
    metal.push(box(2.7, 0.07, 0.28, (i - 4) * PITCH, EAVE + 0.16, z, 0xe8e8e4));
  }
  // painted floor: bay lines, the aisle edge
  const paint = (w, d, x, z, hex) => parts.paint.push(box(w, 0.012, d, x, 0.004, z, hex));
  const per = Math.ceil(bays.length / 2);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= per; i++) paint(0.1, 5.3, (i - per / 2) * PITCH, s * 7.55, 0xf4f2ea);
    paint(HL * 2 - 0.4, 0.12, 0, s * 4.55, YELLOW);
  }
  // the four corners the bays leave free: tool chests, a bench, tyres
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    const x = sx * (HL - 1.4), z = sz * 9.6;
    if (sx * sz > 0) {
      metal.push(box(1.7, 0.95, 0.65, x, 0.62, z, 0xb3221c), box(1.6, 0.42, 0.5, x, 1.31, z + sz * 0.05, 0xb3221c), box(1.74, 0.04, 0.7, x, 1.11, z, 0x202326));
      for (let r = 0; r < 4; r++) for (const c of [-0.42, 0.42]) metal.push(box(0.78, 0.03, 0.03, x + c, 0.28 + r * 0.23, z - sz * 0.34, 0xc9ccce));
      for (const c of [-0.7, 0.7]) metal.push(box(0.12, 0.15, 0.5, x + c, 0.075, z, 0x17191b));
    } else {
      for (const c of [-0.45, 0.35]) for (let r = 0; r < 4 - (c > 0); r++) metal.push(tint(new THREE.TorusGeometry(0.235, 0.105, 10, 24).rotateX(Math.PI / 2).translate(x + c, 0.105 + r * 0.205, z - sz * 0.1), 0x17181a));
    }
  }
  // signs: the fascia on both ends and over the street, a plate on the wall behind every car
  const word = [0, 0, AW, SIGN_H];
  sign.push(panel(9.6, 1.2, word).rotateY(Math.PI).translate(0, (TOP + EAVE) / 2, -HD - 0.37));
  for (const s of [-1, 1]) sign.push(panel(9.6, 1.2, word).rotateY((s * Math.PI) / 2).translate(s * (HL + 0.37), (TOP + EAVE) / 2, 0));
  bays.forEach((b, i) => {
    const [px, py] = plateCell(i);
    // hung from the roof frames over the nose, readable from the aisle
    sign.push(panel(1.7, 0.64, [px, py, PW, PH]).rotateY(b.row < 0 ? 0 : Math.PI).translate(b.x, 3.55, b.row * 4.9));
    metal.push(box(1.8, 0.72, 0.04, b.x, 3.55, b.row * 4.93, STEEL), box(0.03, 0.5, 0.03, b.x - 0.7, 4.1, b.row * 4.93, STEEL), box(0.03, 0.5, 0.03, b.x + 0.7, 4.1, b.row * 4.93, STEEL));
  });
  const out = {};
  for (const [k, list] of Object.entries(parts)) {
    out[k] = mergeGeometries(list, false);
    for (const g of list) g.dispose();
  }
  return out;
}

export class Showroom {
  /**
   * `garage` arrives later than the building (main makes it after the first
   * chunks), so it is a property. `prepare` compiles an object's pipelines
   * before it is shown, as the landmarks do.
   */
  constructor(scene, district, world, cars, { prepare = null } = {}) {
    this.block = district.blocks.find((b) => b.id === BLOCK);
    this.garage = null; this.onBring = null; this.prepare = prepare;
    this.cars = cars; this.bays = bayPlan(cars.map((c) => c.file));
    this.at = null; this.fitted = null; this.loading = false; this.gone = false;
    const { x, y, angle } = this.block;
    this.ca = Math.cos(angle); this.sa = Math.sin(angle); this.angle = angle;
    this.x = x + OFF_X * this.ca - OFF_Z * this.sa;
    this.z = y + OFF_X * this.sa + OFF_Z * this.ca;

    const g = this.group = new THREE.Group();
    g.name = 'showroom';
    g.position.set(this.x, KERB_H + 0.012, this.z);
    g.rotation.y = -angle;
    g.visible = false;

    // solids go in before the first chunk builds its box list; a bay's box leaves with its car
    const solids = (world.extraSolids ??= []);
    const solid = (lx, lz, hw, hd, height) => {
      const [wx, wz] = this.toWorld(lx, lz), b = { x: wx, z: wz, hw, hd, angle, height, district: this.block.district, landmark: true };
      solids.push(b);
      return b;
    };
    for (const w of WALLS) solid(w.x, w.z, w.hw, w.hd, TOP);
    for (const b of this.bays) { b.solid = solid(b.x, b.z, 0.95, 2.3, 1.4); b.home = b.solid.x; }

    // the yard clutter stays off the building, its aprons and the way out across the lot
    const before = district.landmarkKeepOut;
    district.landmarkKeepOut = (px, pz, pad = 1.5) => {
      const [lx, lz] = this.toLocal(px, pz);
      return (Math.abs(lx) < HL + 9 + pad && Math.abs(lz) < HD + 1 + pad) || (lx > 0 && lx < 90 && Math.abs(lz) < DOOR + pad)
        || (before?.(px, pz, pad) ?? false);
    };
    // two of the ceiling lights are candidates for the night pool
    (world.heroLightsByChunk ??= new Map()).set('showroom', [-9, 0, 9].map((lx) => {
      const [wx, wz] = this.toWorld(lx, 0);
      return { x: wx, y: KERB_H + EAVE - 0.2, z: wz, colour: 0xfff0d8 };
    }));

    this.#build();
    scene.add(g);
  }

  toWorld(lx, lz) { return [this.x + lx * this.ca - lz * this.sa, this.z + lx * this.sa + lz * this.ca]; }
  toLocal(x, z) { const dx = x - this.x, dz = z - this.z; return [dx * this.ca + dz * this.sa, -dx * this.sa + dz * this.ca]; }

  #build() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = AW; this.canvas.height = AH;
    this.#paint();
    const tex = this.tex = toTex(this.canvas);
    const floor = artMaterial('concrete').clone();
    floor.roughness = 0.5; floor.envMapIntensity = 0.8;
    this.own = {
      floor,
      paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      light: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: 1.2 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x9fb6bd, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.6 }),
      sign: new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45, roughness: 0.6 }),
    };
    this.geos = shell(this.bays);
    for (const [k, geo] of Object.entries(this.geos)) {
      const m = new THREE.Mesh(geo, this.own[k] ?? artMaterial(k));
      m.name = `showroom_${k}`;
      m.castShadow = k === 'brick' || k === 'concrete' || k === 'metal';
      m.receiveShadow = k !== 'glass' && k !== 'light';
      this.group.add(m);
    }
    /* The contact shadow under each car: the roof keeps the sun out, so
       nothing else sits them on the floor. One draw for all of them. */
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const q = c.getContext('2d'), im = q.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const e = (t) => Math.min(1, Math.min(t, 127 - t) / 22), s = (t) => t * t * (3 - 2 * t);
      im.data[(y * 128 + x) * 4 + 3] = 235 * s(e(x)) * s(e(y));
    }
    q.putImageData(im, 0, 0);
    this.own.blob = new THREE.MeshBasicMaterial({ map: toTex(c), transparent: true, depthWrite: false });
    this.geos.blob = new THREE.PlaneGeometry(2.5, 5.3).rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(this.geos.blob, this.own.blob, Math.max(1, this.bays.length));
    this.blobs.name = 'showroom_shadows'; this.blobs.frustumCulled = false; this.blobs.visible = false;
    this.group.add(this.blobs);
  }

  /** The fascia and the bay plates: name, then DRIVING / OWNED / the price. */
  #paint() {
    const g = this.canvas.getContext('2d'), F = 'Helvetica, Arial, sans-serif';
    g.fillStyle = '#0f1215'; g.fillRect(0, 0, AW, AH);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e3a91c'; g.fillRect(0, SIGN_H - 18, AW, 18);
    g.fillStyle = '#f6f1e4'; g.font = `800 168px ${F}`; g.fillText('HALSTEAD GARAGE', AW / 2, 124, AW - 120);
    this.bays.forEach((b, i) => {
      const [x, y] = plateCell(i), c = this.cars[i];
      const driving = b.file === this.fitted, owned = this.garage?.owned.has(b.file) ?? !c.price;
      g.fillStyle = '#14181c'; g.fillRect(x, y, PW, PH);
      g.fillStyle = driving ? '#4ab4e0' : owned ? '#3fae6a' : '#e3a91c'; g.fillRect(x, y, 12, PH);
      g.fillStyle = '#f6f1e4'; g.font = `800 47px ${F}`; g.fillText(c.name, x + PW / 2 + 7, y + 54, PW - 50);
      g.fillStyle = '#b9c0c6'; g.font = `600 36px ${F}`;
      g.fillText(driving ? 'OUT' : owned ? 'YOURS' : `$${c.price.toLocaleString('en-US')}`, x + PW / 2 + 7, y + 110, PW - 50);
    });
  }

  /** Cars, one after another: a car that fails leaves an empty bay, not a broken garage. */
  async #load() {
    this.loading = true;
    const loader = new GLTFLoader();
    for (const b of this.bays) {
      try {
        const car = (await loader.loadAsync(displayFile(b.file))).scene;
        if (this.gone) { free(car); return; }
        car.traverse((o) => {
          if (!o.isMesh) return;
          o.receiveShadow = true;                                  // no castShadow: they stand under a roof
          o.material.envMapIntensity = 1.4; o.material.forceSinglePass = true;
        });
        car.position.set(b.x, 0, b.z); car.rotation.y = b.yaw;
        await this.prepare?.(car);
        if (this.gone) { free(car); return; }
        b.car = car;
        this.group.add(car);
        this.#sync();
      } catch (e) { console.warn('showroom', b.file, e.message); b.home = b.solid.x = 1e7; }   // an empty bay has nothing to walk into
    }
  }

  /** Bays against what you are wearing: the car you took leaves, the one you came in returns. */
  #sync() {
    const m = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0);
    this.bays.forEach((b, i) => {
      const here = b.file !== this.fitted;
      if (b.car) b.car.visible = here && this.near;
      b.solid.x = here ? b.home : 1e7;
      this.blobs.setMatrixAt(i, here && b.car ? m.makeTranslation(b.x, 0.02, b.z) : none);
    });
    this.blobs.instanceMatrix.needsUpdate = true;
    this.blobs.visible = this.near;
  }

  /**
   * Every frame, with the player's position. Out of range it is one distance
   * test. `walking`: on foot, the car you pick is brought to the aisle.
   */
  update(px, pz, walking = false) {
    const d = Math.hypot(px - this.x, pz - this.z);
    this.group.visible = d < SHELL_R;
    if (d < LOAD_R && !this.loading) this.#load();
    const near = d < CAR_R, garage = this.garage, fitted = garage?.fitted ?? null, owned = garage?.owned.size ?? 0;
    if (near !== this.near || fitted !== this.fitted || owned !== this.ownedN) {
      const took = this.fitted !== null && fitted !== this.fitted ? this.bays.find((b) => b.file === fitted) : null;
      const repaint = fitted !== this.fitted || owned !== this.ownedN;
      this.near = near; this.fitted = fitted; this.ownedN = owned;
      this.#sync();
      if (repaint) { this.#paint(); this.tex.needsUpdate = true; }
      if (took && took === this.at && walking) { const [x, z] = this.toWorld(took.x, 0); this.onBring?.(x, z, -this.angle); }
    }
    const [lx, lz] = this.toLocal(px, pz);
    const inside = Math.abs(lx) < HL && Math.abs(lz) < HD;
    const at = inside ? bayAt(this.bays, lx, lz, this.fitted) : null;
    if (at === this.at) return;
    this.at = at;
    if (at) garage?.point(at.file); else garage?.point(null);
  }

  dispose() {
    this.gone = true;
    this.group.removeFromParent();
    for (const b of this.bays) if (b.car) free(b.car);
    for (const g of Object.values(this.geos)) g.dispose();
    for (const m of Object.values(this.own)) { if (m.map && m !== this.own.floor) m.map.dispose(); m.dispose(); }
    this.blobs.dispose();
  }
}

function free(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose();
    o.material.dispose();
  });
}
