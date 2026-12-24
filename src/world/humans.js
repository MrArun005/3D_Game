import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mulberry32 } from '../core/rng.js';
import { ViewCone } from '../core/viewCone.js';
import { SHADOW_ONLY_LAYER } from '../core/renderer.js';
import { humanMaterial, ROOT, LOOK, TINT, ANCHORS, STYLE, SIZES, FACE, SKIN, TEX_W, TOPS, BOTTOMS, SHOES } from './humanLook.js';
import { buildParts, coverMap, measure, packParts, COVER_W, COVER_H, STYLES, SKIN_OF, HATS, VERT_W, INDEX_W } from './humanParts.js';
import { crowdLook, fits, suits } from './looks.js';
import { NB, NJ, prepareClip, restPositions, samplePose, writePalette } from './humanSkeleton.js';

/**
 * HumanFleet: real human bodies, many at once (2026-12-22).
 *
 * Twelve people (public/models/humans, built by tools/humans from MakeHuman's
 * CC0 data) with three LODs each, one 4096 atlas, any clip on any body.
 *
 * HOW IT DRAWS. One float texture holds everything that changes: a row per
 * person, 36 skinning matrices (3 texels each), then place, colours and what
 * they wear (the list is at the top of humanLook.js). The CPU samples the clips
 * and walks the skeleton (~3 us a person); the vertex stage reads the row and
 * skins. Three levels, ONE draw each, whoever is in them:
 *   near  (< NEAR_R, at most `nearCap`)  ~8k triangles, 4 bones a vertex
 *   mid   (< MID_R)                      ~2.3k triangles, 3 bones
 *   far                                  ~0.95k triangles, 2 bones
 * Everything is vertex-pulled: the bodies, hair, hats and bags of a level lie in
 * one vertex texture and one index texture (humanParts.js), and an instance
 * says which four pieces it is made of. The draw is "N corners x M people",
 * N the most anybody in this frame needs.
 * Skinning is in positionNode, so the shadow pass walks too. Shadows are cast by
 * two meshes of their own (SHADOW_ONLY_LAYER), one level below what is drawn:
 * mid bodies for the near people, far ones for the mid. With `eye` set to the
 * camera, only the people it can see are drawn; the rest still cast.
 *
 * Textures, not storage buffers, because the WebGL2 backend has no storage
 * buffers in the vertex stage; textureLoad of RGBA32F works on both.
 *
 *   const fleet = new HumanFleet(scene, 64, { shadows: true });
 *   await fleet.load(renderer);
 *   fleet.addClip(walk); fleet.addClip(idle);
 *   const id = fleet.spawn(3, seed);
 *   fleet.setPose(id, x, y, z, yaw, 'walk', t, 'idle', t2, 0.3);   // every frame
 *   fleet.flush(camera.position);                                    // once a frame
 */
export const HUMAN_DIR = '/models/humans/';
const _c = new THREE.Color();
const NO = [0, 0], PLAIN = {}, MOST = [Infinity, 2380 * 3, 960 * 3];         // corners a person may cost at each level

/** GLB mesh -> plain typed arrays in metres (EXT_mesh_quantization undone on the CPU once). */
function unpack(mesh) {
  const g = mesh.geometry, m = mesh.matrixWorld, n = g.attributes.position.count, v = new THREE.Vector3();
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const A = g.attributes, nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(A.position, i).applyMatrix4(m).toArray(pos, i * 3);
    v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray(nrm, i * 3);
    uv[i * 2] = A.uv.getX(i); uv[i * 2 + 1] = A.uv.getY(i);
  }
  const tight = (a, scale = 1) => { const o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) o[i * 4 + k] = Math.round(a.getComponent(i, k) * scale); return o; };
  return { n, pos, nrm, uv, joints: tight(A.skinIndex), weights: tight(A.skinWeight, 255), look: tight(A._look), index: Uint16Array.from(g.index.array) };
}

const floatTex = (data, w, h, name, format = THREE.RGBAFormat) => {
  const t = new THREE.DataTexture(data, w, h, format, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.name = name; t.needsUpdate = true;
  return t;
};

export class HumanFleet {
  /**
   * @param parent   scene or group (identity transform)
   * @param capacity most people alive at once
   * @param opts     { shadows, nearCap 8, nearR 11, midR 34, farShadows false }
   */
  constructor(parent, capacity, opts = {}) {
    this.parent = parent; this.capacity = capacity;
    this.opts = { shadows: false, nearCap: 8, nearR: 11, midR: 34, farShadows: false, ...opts };
    this.clips = new Map(); this.variants = []; this.ready = false;
    this.data = new Float32Array(TEX_W * capacity * 4);
    this.live = new Uint8Array(capacity);         // 0 free, 1 hidden, 2 posed
    this.variant = new Uint8Array(capacity); this.lod = new Int8Array(capacity).fill(2);
    this.pose = Array.from({ length: capacity }, () => ({ a: null, ta: 0, b: null, tb: 0, mix: 0, curl: .15, look: 0, nod: 0, hook: null, mouth: 15 }));
    this.parts = Array.from({ length: capacity }, () => ['', '', '', '']);      // body, hair, headwear, gear
    this._d = new Float64Array(capacity); this._ids = []; this._cone = new ViewCone(0.08);
    this.self = -1;                               // the player's own body
    this.eye = null;                              // a camera: flush() then only notes the focus and draw() does the work, just before the picture
    this._q = new Float32Array(NJ * 4); this._h = new Float32Array(3);
    this.joints = new Float32Array(NJ * 3);
    this.stats = { near: 0, mid: 0, far: 0, draws: 0, triangles: 0 };
  }

  /** `src` overrides files: { glb, meta, color, data } (URLs; .png is accepted for the atlas, for tools). */
  async load(renderer, src = {}) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const ktx = new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer);
    const map = async (u, srgb) => {
      const t = /\.ktx2/.test(u) ? await ktx.loadAsync(u) : await new THREE.TextureLoader().loadAsync(u);
      if (this.opts.half && t.isCompressedTexture && t.mipmaps.length > 1) { t.mipmaps.shift(); t.image.width = t.mipmaps[0].width; t.image.height = t.mipmaps[0].height; }      // a phone: 2,048 px of everybody's clothes, not 4,096
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; t.needsUpdate = true;
      return t;
    };
    try {
      const [gltf, meta, color, data] = await Promise.all([loader.loadAsync(src.glb ?? HUMAN_DIR + 'humans.glb'),
        fetch(src.meta ?? HUMAN_DIR + 'skeleton.json').then(r => r.json()),
        map(src.color ?? HUMAN_DIR + 'humans_color.ktx2', true), map(src.data ?? HUMAN_DIR + 'humans_data.ktx2', false)]);
      this.#build(gltf, meta, { color, data });
    } finally { ktx.dispose(); }
    return this;
  }

  #build(gltf, meta, maps) {
    this.meta = meta; this.maps = maps;
    gltf.scene.updateMatrixWorld(true);
    const lods = [[], [], []];
    meta.people.forEach((p) => {
      for (let l = 0; l < 3; l++) { const o = gltf.scene.getObjectByName(`${p.name}_l${l}`); lods[l].push(unpack(o)); o.geometry.dispose(); o.material.dispose(); }
      this.variants.push({ ...p, rest: restPositions(p.offsets) });
    });
    this.at = this.variants.map((p, v) => measure(lods[0][v], p.rest, p.sex));
    const T = this.people = floatTex(this.data, TEX_W, this.capacity, 'humans-pose');
    const { shadows, farShadows } = this.opts, parts = buildParts(meta.people, lods, this.at), idle = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const inst = (n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.trash = [];
    const add = (level, name, mat, n, cast) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', level.corners); g.boundingSphere = idle;
      const a = [inst(n, 1), inst(n, 4), inst(n, 4)]; g.setAttribute('aRow', a[0]); g.setAttribute('aBase', a[1]); g.setAttribute('aEnd', a[2]);
      const mesh = new THREE.Mesh(g, mat);
      mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = !cast; mesh.name = name;
      if (cast) mesh.layers.set(SHADOW_ONLY_LAYER);
      this.parent.add(mesh); this.trash.push(mat);
      return { mesh, attrs: a, rows: a[0].array, base: a[1].array, end: a[2].array, range: level.range, most: level.most, far: level.far, n: 0, max: 0, tris: 0 };
    };
    const cover = new THREE.DataTexture(coverMap(parts), COVER_W, COVER_H * STYLES.length, THREE.RedFormat, THREE.UnsignedByteType);
    cover.minFilter = cover.magFilter = THREE.LinearFilter; cover.wrapS = THREE.RepeatWrapping; cover.unpackAlignment = 1; cover.name = 'humans-hair-cover'; cover.needsUpdate = true;
    maps = { ...maps, cover }; this.trash.push(cover);
    const make = (l, name, n) => {
      const k = packParts(parts, l), geo = { verts: floatTex(k.verts, VERT_W, k.vertRows, name + '-verts'), index: floatTex(k.index, INDEX_W, k.indexRows, name + '-index', THREE.RedFormat) };
      this.trash.push(geo.verts, geo.index);
      // x = which corner; nothing here is a position. Room for the longest of each kind of piece
      const most = ['body', 'hair', 'head', 'gear'].reduce((s, kind) => s + Math.max(0, ...Object.keys(k.range).filter((n) => n.startsWith(kind + ':')).map((n) => k.range[n][1])), 0), id = new Float32Array(most * 3);
      for (let i = 0; i < most; i++) id[i * 3] = i;
      const level = { most: MOST[l], far: l === 2, range: k.range, corners: new THREE.BufferAttribute(id, 3) }, bones = 4 - l, detail = 2 - l;
      const L = add(level, name, humanMaterial(T, maps, geo, { bones, detail }), n, false);
      if (l && shadows) L.cast = add(level, name + '-cast', humanMaterial(T, maps, geo, { bones, detail, shadow: true }), this.capacity, true);
      return L;
    };
    this.near = make(0, 'humans-near', Math.min(this.capacity, this.opts.nearCap)); this.mid = make(1, 'humans-mid', this.capacity); this.far = make(2, 'humans-far', this.capacity);
    this.farCasts = !!farShadows;
    this.drawn = [this.near, this.mid, this.far]; this.casts = [this.mid.cast, this.far.cast].filter(Boolean);
    this.meshes = [...this.drawn, ...this.casts].map(n => n.mesh);
    this.ready = true;
  }

  /** Clip: { name, fps, frames, loop, speed, hips, rot } (humanSkeleton.js). */
  addClip(clip) { const c = prepareClip(clip); this.clips.set(c.name, c); return c; }

  /** A person: variant 0..variants-1, `seed` picks clothes, hair colour and a little height. -> id, or -1 when full. */
  spawn(variantIndex, seed = 0) {
    const id = this.live.indexOf(0);
    if (id < 0) return -1;
    this.live[id] = 1; this.lod[id] = 2; this.dress(id, variantIndex, seed);
    Object.assign(this.pose[id], { a: null, b: null, mix: 0, curl: .15, look: 0, nod: 0, hook: null, mouth: 15 });
    return id;
  }

  /**
   * Change who `id` is. Seed 0 is the look on the contact sheet, any other a
   * passer-by out of looks.js crowdLook. `over` forces what it names: colours
   * { top, bottom, hair, accent, shoe, skin, trim } and the rest of what
   * looks.js wear() gives. `over.fixed`: only what it names, nothing by chance.
   */
  dress(id, variantIndex, seed = 0, over = PLAIN) {
    const n = this.variants.length, v = ((variantIndex % n) + n) % n, who = this.variants[v], p = who.palette, r = mulberry32((seed * 7919 + v * 131) | 0), at = this.at?.[v];
    this.variant[id] = v;
    const W = over.fixed ? { ...crowdLook(who.name, 0), ...over } : { ...crowdLook(who.name, seed), ...over };
    const o = id * TEX_W * 4, D = this.data, put = (t, x, y, z, w) => { const a = o + t * 4; D[a] = x; D[a + 1] = y; D[a + 2] = z; D[a + 3] = w; };
    const by = seed && !over.fixed, pick = (list) => list[by ? Math.floor(r() * list.length) : 0], j = () => (by ? 1 + (r() - .5) * .16 : 1);
    const drawnShoe = SHOES.indexOf(W.shoeKind);
    ['top', 'bottom', 'hair', 'accent', 'shoe'].forEach((k, i) => {
      // atlas cloth is grey at half brightness (tools/humans); a plain texture is tinted by a list of near-whites
      _c.set(W[k] ?? pick(p[k])); const plain = k === 'shoe' && p.shoe[0].toLowerCase() === '#ffffff' && drawnShoe < 0 ? .5 : 1, g = j() * 2 * plain;
      put(TINT + i, _c.r * g, _c.g * g, _c.b * g, 1);
    });
    // skin: a colour of its own against what the atlas paints on this face, or a shade either way
    const own = SKIN_OF[who.name] ?? [.6, .4, .3];
    if (W.skin) { _c.set(W.skin); put(TINT + 5, _c.r / own[0], _c.g / own[1], _c.b / own[2], 1); }
    else { const pale = own[0] > .5 ? .84 : 1, s = (W.shade ?? 1) * pale, w = by ? .985 + r() * .03 : 1; put(TINT + 5, s, s * w * (pale < 1 ? .96 : 1), s * (pale < 1 ? .93 : 1), 1); }      // the light faces are painted as light as paper
    put(LOOK, v, W.size ?? 1, 15, 0);

    const style = fits(who.name, W.hairStyle) ? W.hairStyle : 'bob2', piece = style !== 'none' && style !== 'painted', hat = W.hat && HATS.has(W.hat), P = this.parts[id];
    P[0] = 'body:' + who.name; P[1] = piece ? (hat ? 'under:' : 'hair:') + style : ''; P[2] = W.hat ? 'head:' + W.hat : ''; P[3] = W.gear ? 'gear:' + W.gear : '';
    const top = Math.max(0, TOPS.indexOf(suits(who.name, W.topKind) ? W.topKind : 'plain')), tunic = W.topKind === 'suit' || W.topKind === 'dress', a = at ?? { skull: { c: [0, 0, 0], h: [1, 1, 1] }, chest: { c: [0, 0, 0], h: [1, 1, 1] }, hips: { c: [0, 0, 0], h: [1, 1, 1] }, eye: [0, 0, 0] };
    [[[0, 0, 0], [1, 1, 1]], [a.skull.c, a.skull.h], [a.chest.c, a.chest.h], [a.hips.c, a.hips.h]].forEach(([c, h], i) => { put(ANCHORS + i * 2, ...c, 0); put(ANCHORS + i * 2 + 1, ...h, i === 1 ? a.ear ?? 1.1 : 0); });
    const crop = W.long && a.hemY > a.hipY + .15, f = W.face ?? [0, 0, 0, 0], long = W.hem ?? (tunic ? a.hipY - .075 : W.topKind === 'combat' ? a.hipY - .02 : crop ? a.hipY + .015 : 0);
    put(STYLE, top, Math.max(0, BOTTOMS.indexOf(W.bottomKind)), W.long ? 1 : W.bareArms ? -1 : 0, W.trousers || W.tights ? 1 : 0);
    put(STYLE + 1, W.build ?? 0, W.thin ?? 0, W.stubble ?? 0, W.wrinkles ?? (who.name === 'ruth' || who.name === 'walter' ? .8 : 0));
    _c.set(W.trim ?? '#8d9196'); put(STYLE + 2, _c.r, _c.g, _c.b, !piece ? 0 : style === 'crew' ? 2 : W.thin > .25 ? 0 : 1);
    put(STYLE + 3, Math.max(0, drawnShoe), (seed * .6180339887) % 1, long && a.hemY > long ? long : 0, piece ? STYLES.indexOf(style) + 1 : 0);
    put(SIZES, a.wristZ, a.ankleY, a.shoulderZ, a.hipY); put(SIZES + 1, crop ? long : a.hemY < a.hipY - .2 ? a.hipY - .03 : a.hemY, a.sleeveZ, a.collarY, a.footZ);
    put(FACE, ...a.eye, W.hairStyle === crowdLook(who.name, 0).hairStyle ? 0 : who.name === 'leo' ? 2 : who.name === 'yuki' || who.name === 'ruth' ? 3 : 1); put(FACE + 1, ...f); put(SKIN, ...own, style === 'painted' ? 0 : 1);
  }

  /**
   * This frame's pose. Clips by name or by the object addClip returned; times in
   * seconds; `mix` 0 = all A, 1 = all B. yaw maps +X to (cos yaw, 0, -sin yaw),
   * the way crowd.js walks.
   */
  setPose(id, x, y, z, yaw, clipA, timeA, clipB = null, timeB = 0, mixK = 0) {
    const p = this.pose[id], o = (id * TEX_W + ROOT) * 4, D = this.data;
    D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = yaw;
    p.a = typeof clipA === 'string' ? this.clips.get(clipA) : clipA; p.ta = timeA;
    p.b = typeof clipB === 'string' ? this.clips.get(clipB) : clipB; p.tb = timeB; p.mix = mixK;
    this.live[id] = 2;
  }

  /** Fingers: 0 relaxed-open .. 1 fist. */
  setHands(id, curl) { this.pose[id].curl = curl; }
  /** Turn the head (radians, left positive / up positive), shared between neck and head. */
  setLook(id, yaw, pitch = 0) { this.pose[id].look = yaw; this.pose[id].nod = pitch; }
  /** Lips and jaw: open 0..1, round -1 (ee) .. 1 (oo). Seen within 11 m (game/speech.js). */
  setMouth(id, open, round = 0) { this.pose[id].mouth = open > 0.01 || round ? Math.floor((Math.max(-1, Math.min(1, round)) + 1) * 15 + .5) + Math.max(0, Math.min(1, open)) * .98 : 15; }
  /** hook(q, hips): edit the 24 local quaternions / hips (metres) after the clips and before skinning. */
  setHook(id, fn) { this.pose[id].hook = fn; }

  /** How much bigger or smaller than their variant `id` is. */
  sizeOf(id) { return this.data[(id * TEX_W + ROOT) * 4 + 5]; }

  hide(id) { if (this.live[id]) this.live[id] = 1; }
  release(id) { this.live[id] = 0; }

  /** Joint positions of `id` in the world, from its current clips (22 + 2 fingers, xyz): props in hands, foot locks. */
  jointsOf(id, out = this.joints) {
    this.#skin(id, null, out);
    const o = (id * TEX_W + ROOT) * 4, D = this.data, c = Math.cos(D[o + 3]), s = Math.sin(D[o + 3]), k = D[o + 5];
    for (let i = 0; i < NJ * 3; i += 3) { const x = out[i] * k, z = out[i + 2] * k; out[i] = x * c + z * s + D[o]; out[i + 1] = out[i + 1] * k + D[o + 1]; out[i + 2] = z * c - x * s + D[o + 2]; }
    return out;
  }

  #skin(id, out, joints = null) {
    const p = this.pose[id], v = this.variants[this.variant[id]], q = this._q, h = this._h;
    if (p.a) samplePose(p.a, p.ta, p.b, p.tb, p.mix, q, h);
    else { q.fill(0); for (let i = 3; i < 88; i += 4) q[i] = 1; h[0] = h[2] = 0; h[1] = 1; }
    const hh = v.hipHeight; h[0] *= hh; h[1] *= hh; h[2] *= hh;
    // fingers curl about X; toward the palm is -X rotation on the left (-Z) hand, +X on the right
    const a = p.curl * .62, s = Math.sin(a), c = Math.cos(a);
    q[88] = -s; q[89] = q[90] = 0; q[91] = c; q[92] = s; q[93] = q[94] = 0; q[95] = c;
    if (p.look || p.nod) for (const j of [16, 20]) turnHead(q, j, p.look * .5, p.nod * .5);
    p.hook?.(q, h);
    writePalette(q, v.offsets, v.rest, h[0], h[1], h[2], out ?? this._scratch ?? (this._scratch = new Float32Array(NB * 12)), out ? id * TEX_W * 4 : 0, joints);
  }

  /** Once a frame, after the setPose calls. `focus` {x, y?, z}: the camera. */
  flush(focus) { this._focus = focus; if (!this.eye) this.draw(); }

  /** Who is drawn at which level, and their bones. By itself only when `eye` is set: call it when the camera has settled. */
  draw() {
    if (!this.ready) return;
    const { nearCap, nearR, midR } = this.opts, D = this.data, ids = this._ids, focus = this.eye?.position ?? this._focus; ids.length = 0;
    const fx = focus?.x ?? 0, fy = focus?.y, fz = focus?.z ?? 0, cone = this.eye ? this._cone.from(this.eye) : this._cone;
    for (let i = 0; i < this.capacity; i++) {
      if (this.live[i] !== 2) continue;
      const o = (i * TEX_W + ROOT) * 4, dy = fy === undefined ? 0 : fy - D[o + 1] - 1;
      this._d[i] = Math.sqrt((D[o] - fx) ** 2 + (D[o + 2] - fz) ** 2 + dy * dy); ids.push(i);
    }
    ids.sort(this._nearest ??= (a, b) => this._d[a] - this._d[b]);
    for (const L of this.drawn) L.n = L.max = L.tris = 0;
    for (const L of this.casts) L.n = L.max = L.tris = 0;
    this._now = performance.now() / 1000; let near = 0, posed = 0;
    for (const i of ids) {
      const o = (i * TEX_W + ROOT) * 4, seen = cone.sees(D[o], D[o + 1] + .95, D[o + 2], 1.5);
      // a little hysteresis, so nobody flickers between two meshes on the line
      const d = this._d[i], was = this.lod[i];
      const l = d < nearR * (was === 0 ? 1.08 : 1) && near < nearCap ? 0 : d < midR * (was <= 1 ? 1.06 : 1) ? 1 : 2;
      const by = l === 0 ? this.mid.cast : l === 1 || this.farCasts ? this.far.cast : null;
      this.lod[i] = l;
      if (!seen && !by) continue;
      this.#skin(i, D); posed++;
      if (by) this.#put(by, i);
      if (!seen) continue;
      if (l === 0) { near++; const t = (this._now + i * 1.37) % (3.1 + (i % 5) * .7); D[o + 7] = t < .16 ? Math.sin(t / .16 * Math.PI) : 0; D[o + 6] = this.pose[i].mouth; }      // a blink, a word
      this.#put(this.drawn[l], i);
    }
    const S = this.stats; S.near = near; S.mid = this.mid.n; S.far = this.far.n; S.draws = S.triangles = 0;
    for (const list of [this.drawn, this.casts]) for (const L of list) {
      L.mesh.count = L.n; L.mesh.visible = L.n > 0;
      if (!L.n) continue;
      for (const a of L.attrs) a.needsUpdate = true;
      L.mesh.geometry.setDrawRange(0, L.max);
      if (list === this.casts) continue;
      S.draws++; S.triangles += L.n * L.max / 3;
    }
    if (posed) this.people.needsUpdate = true;
  }

  /** Person `i` joins this frame's draw of `L`: which four pieces, and how many corners they come to. */
  #put(L, i) {
    const n = L.n++, P = this.parts[i], R = L.range, len = (k) => (R[P[k]] ?? NO)[1]; L.rows[n] = i; let c = 0, hair = P[1];
    // from 11 m on nobody costs more than the longest body did before there were bags and hats: spectacles go first, then the bag, then half the hair
    if (L.far && P[0] === 'body:andre' && !R[hair]) hair = 'hair:crew';      // his own far skull is flat on top
    const own = i === this.self && this._d[i] < 0.95 && this.drawn.includes(L);      // the lens is in this one's own head: no head, hair or hat, though the shadow has them
    let spare = L.most - len(0) - len(1) - len(2) - len(3), hat = true, bag = true;
    if (spare < 0 && P[2] && !HATS.has(P[2].slice(5))) { hat = false; spare += len(2); }
    if (spare < 0 && P[3]) { bag = false; spare += len(3); }
    if (spare < 0 && hair.startsWith('under:')) hair = 'under:crew';           // most of it is in the hat
    if (spare + len(1) - (R[hair] ?? NO)[1] < 0 && hair.startsWith('under:')) hair = '';
    if (spare < 0 && hair.startsWith('hair:')) hair = fits(P[0].slice(5), 'crew') ? 'hair:crew' : 'hair:bob2';
    for (let k = 0; k < 4; k++) { let [at, len, below] = (own && (k === 1 || k === 2)) || (k === 2 && !hat) || (k === 3 && !bag) ? NO : R[k === 1 ? hair : P[k]] ?? NO; if (own && !k) len = below; L.base[n * 4 + k] = at - c; c += len; L.end[n * 4 + k] = c; }
    if (c > L.max) L.max = c;
  }

  dispose() {
    for (const m of this.meshes ?? []) { m.parent?.remove(m); m.geometry.dispose(); }
    for (const x of [...(this.trash ?? []), this.people, this.maps?.color, this.maps?.data]) x?.dispose();
    this.live.fill(0); this.ready = false; this.meshes = [];
  }
}

/* q[j] = q[j] * yaw(Y) * pitch(Z) */
function turnHead(q, j, yaw, pitch) {
  const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2), sp = Math.sin(pitch / 2), cp = Math.cos(pitch / 2);
  const bx = sy * sp, by = sy * cp, bz = cy * sp, bw = cy * cp, ax = q[j], ay = q[j + 1], az = q[j + 2], aw = q[j + 3];
  q[j] = aw * bx + ax * bw + ay * bz - az * by; q[j + 1] = aw * by - ax * bz + ay * bw + az * bx;
  q[j + 2] = aw * bz + ax * by - ay * bx + az * bw; q[j + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
