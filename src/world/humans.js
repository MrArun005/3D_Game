import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  Fn, attribute, texture, textureLoad, ivec2, int, vec2, vec3, vec4, float, floor, sin, cos, abs, max, mix, select, step, clamp, dot, cross, normalize,
  varying, dFdx, dFdy, cameraViewMatrix, positionView, positionWorld, normalWorld,
} from 'three/tsl';
import { mulberry32 } from '../core/rng.js';
import { ViewCone } from '../core/viewCone.js';
import { SHADOW_ONLY_LAYER } from '../core/renderer.js';
import { NB, NJ, prepareClip, restPositions, samplePose, writePalette } from './humanSkeleton.js';

/**
 * HumanFleet: real human bodies, many at once (2026-12-22).
 *
 * Twelve people (public/models/humans, built by tools/humans from MakeHuman's
 * CC0 data) with three LODs each, one 4096 atlas, any clip on any body.
 *
 * HOW IT DRAWS. One float texture holds everything that changes: a row per
 * person, 36 skinning matrices (3 texels each) + 8 texels of place and colours.
 * The CPU samples the clips and walks the skeleton (~3 us a person); the vertex
 * stage reads the row and skins.
 *   near  (< NEAR_R, at most `nearCap`)  one indexed instanced draw per distinct
 *         person in view, ~7.8k triangles, 4 bones a vertex, normal map
 *   mid   (< MID_R)   ONE draw for everybody, ~2.3k triangles, 3 bones
 *   far               ONE draw for everybody, ~0.95k triangles, 2 bones
 * Mid and far are vertex-pulled: twelve different meshes cannot share an index
 * buffer, so their triangles live in a second float texture and the draw is
 * just "N corners x M people", each instance reading its own variant's corners.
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
const TEX_W = NB * 3 + 8;                 // 116 texels a row
const ROOT = NB * 3, LOOK = ROOT + 1, TINT = ROOT + 2;     // TINT..+5: top, bottom, hair, accent, shoe, skin
const PULL_W = 1024;                      // corner texture width; 4 texels a corner
const REG = { asis: 0, top: 1, bottom: 2, hair: 3, accent: 4, shoe: 5, eye: 6, skin: 7 };
const TINT_OF = [-1, 0, 1, 2, 3, 4, -1, 5];
const _c = new THREE.Color();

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

/** Meshes -> the corner texture: 4 texels a corner, variants padded to the same length with zero-area corners. */
export function buildCorners(parts) {
  const corners = Math.max(...parts.map(p => p.index.length)), total = corners * parts.length * 4;
  const h = Math.ceil(total / PULL_W), data = new Float32Array(PULL_W * h * 4);
  parts.forEach((p, v) => {
    for (let c = 0; c < p.index.length; c++) {
      const i = p.index[c], o = (v * corners + c) * 16;
      // three strongest bones, weights as they come (sorted by the generator)
      const w0 = p.weights[i * 4], w1 = p.weights[i * 4 + 1], w2 = p.weights[i * 4 + 2], s = w0 + w1 + w2;
      data.set([p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], p.look[i * 4],
        p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2], p.look[i * 4 + 1] / 255,
        p.joints[i * 4], p.joints[i * 4 + 1], p.joints[i * 4 + 2], w0 / s,
        w1 / s, w2 / s, p.uv[i * 2], p.uv[i * 2 + 1]], o);
    }
  });
  return { corners, height: h, data };
}

const floatTex = (data, w, h, name) => {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.name = name; t.needsUpdate = true;
  return t;
};

/**
 * One material for every LOD: `src` says where a vertex comes from (attributes
 * or the corner texture); everything after that is the same.
 */
function humanMaterial(people, maps, src, { bones, normalMap }) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });   // hair cards show both faces
  m.name = 'humans';
  const row = int(attribute('aRow', 'float').add(.5)).toVar();
  const cell = (x) => textureLoad(people, ivec2(x, row));
  const V = src(row, cell);
  const vUv = varying(V.uv, 'vHumanUv'), vTint = varying(vec3(), 'vHumanTint'), vMat = varying(vec4(), 'vHumanMat'), vN = varying(vec3(), 'vHumanN');

  m.positionNode = Fn(() => {
    const p = vec4(V.pos, 1).toVar(), n = vec4(V.nrm, 0).toVar();
    const P = vec3(0).toVar(), N = vec3(0).toVar();
    for (let k = 0; k < bones; k++) {
      const b = int(V.bone[k].add(.5)).mul(3).toVar(), w = V.weight[k];
      const r0 = cell(b).toVar(), r1 = cell(b.add(1)).toVar(), r2 = cell(b.add(2)).toVar();
      P.addAssign(vec3(dot(r0, p), dot(r1, p), dot(r2, p)).mul(w));
      N.addAssign(vec3(dot(r0, n), dot(r1, n), dot(r2, n)).mul(w));
    }
    const root = cell(int(ROOT)).toVar(), look = cell(int(LOOK)).toVar();
    const c = cos(root.w).toVar(), s = sin(root.w).toVar();
    const turn = (a) => vec3(a.x.mul(c).add(a.z.mul(s)), a.y, a.z.mul(c).sub(a.x.mul(s)));
    vN.assign(turn(N));
    // region -> colour: a tint for cloth, hair, shoes and skin; white (texture as it is) for the rest
    const reg = floor(V.region.add(.5)).toVar(), is = (r) => reg.equal(r);
    const slot = select(is(REG.top), 0, select(is(REG.bottom), 1, select(is(REG.hair), 2, select(is(REG.accent), 3, select(is(REG.shoe), 4, 5)))));
    const plain = is(REG.asis).or(is(REG.eye));
    vTint.assign(mix(cell(int(TINT).add(int(slot))).xyz, vec3(1), select(plain, 1, 0)));
    // roughness, hair flag, AO, skin flag
    const rough = select(is(REG.skin), .58, select(is(REG.hair), .72, select(is(REG.eye), .12, select(is(REG.shoe), .5, .88))));
    vMat.assign(vec4(rough, select(is(REG.hair), 1, 0), V.ao, select(is(REG.skin), 1, 0)));
    return turn(P).mul(look.y).add(root.xyz);
  })();

  const uv = vUv, data = texture(maps.data, uv).toVar();
  /* `mix`, never `select`, over anything that reads `data`: select compiles to an
     if/else, the texture read lands inside whichever branch was built first and
     the other branch sees zero (the first build drew twelve bald people). */
  const hair = step(.5, vMat.y);
  const ao = vMat.z.mul(mix(mix(float(1), data.z, .7), float(1), hair));
  const base = texture(maps.color, uv).xyz.mul(vTint);
  // occlusion darkens skin toward red, not grey: light that gets in there has been through skin
  const aoC = mix(vec3(ao), vec3(mix(float(1), ao, .62), ao, ao), vMat.w);
  m.colorNode = vec4(base.mul(mix(vec3(1), aoC, .55)), 1);
  m.aoNode = ao;
  m.opacityNode = mix(float(1), clamp(data.z.sub(.38).mul(4).add(.5), 0, 1), hair);
  m.alphaTest = .5;
  m.roughnessNode = vMat.x;

  const geoN = normalize(vN);
  if (normalMap) {
    // tangent frame from screen derivatives (works for pulled vertices and mirrored islands alike)
    m.normalNode = Fn(() => {
      const N = normalize(cameraViewMatrix.mul(vec4(geoN, 0)).xyz).toVar();
      const dp1 = dFdx(positionView).toVar(), dp2 = dFdy(positionView).toVar(), du1 = dFdx(uv).toVar(), du2 = dFdy(uv).toVar();
      const a = cross(dp2, N).toVar(), b = cross(N, dp1).toVar();
      const T = a.mul(du1.x).add(b.mul(du2.x)).toVar(), B = a.mul(du1.y).add(b.mul(du2.y)).toVar();
      const inv = float(1).div(max(dot(T, T), dot(B, B)).max(1e-20).sqrt());
      const t = data.xy.mul(2).sub(1).toVar();
      const z = float(1).sub(dot(t, t)).max(.05).sqrt();
      return normalize(T.mul(inv).mul(t.x).sub(B.mul(inv).mul(t.y)).add(N.mul(z)));
    })();
  } else m.normalNode = normalize(cameraViewMatrix.mul(vec4(geoN, 0)).xyz);
  m.receivedShadowPositionNode = positionWorld.add(geoN.mul(.03));      // figure.js: small curved bodies self-shadow in dots without it
  return m;
}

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
    this.pose = Array.from({ length: capacity }, () => ({ a: null, ta: 0, b: null, tb: 0, mix: 0, curl: .15, look: 0, nod: 0, hook: null }));
    this._d = new Float64Array(capacity); this._ids = []; this._cone = new ViewCone(0.08);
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
    const T = this.people = floatTex(this.data, TEX_W, this.capacity, 'humans-pose');
    const { shadows, farShadows } = this.opts;
    const row = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); a.setUsage(THREE.DynamicDrawUsage); return a; };
    const add = (g, m, name, cast, n) => {
      const mesh = new THREE.Mesh(g, m);
      const rows = row(n); g.setAttribute('aRow', rows);
      mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = true; mesh.name = name;
      this.parent.add(mesh);
      return { mesh, rows: rows.array, attr: rows, n: 0 };
    };

    // near: attributes, one mesh per person, one shared material
    const nearMat = humanMaterial(T, maps, () => {
      const j = attribute('aBones', 'vec4'), w = attribute('aWeights', 'vec4'), l = attribute('aLook', 'vec4');
      return { pos: attribute('position', 'vec3'), nrm: attribute('normal', 'vec3'), uv: attribute('uv', 'vec2'), bone: [j.x, j.y, j.z, j.w], weight: [w.x, w.y, w.z, w.w], region: l.x.mul(255), ao: l.y };
    }, { bones: 4, normalMap: true });
    this.near = lods[0].map((p, v) => {
      const g = new THREE.BufferGeometry();
      g.setIndex(new THREE.BufferAttribute(p.index, 1));
      g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
      g.setAttribute('aBones', new THREE.BufferAttribute(new Float32Array(p.joints), 4));
      g.setAttribute('aWeights', new THREE.BufferAttribute(p.weights, 4, true)); g.setAttribute('aLook', new THREE.BufferAttribute(p.look, 4, true));
      return add(g, nearMat, `humans-near-${meta.people[v].name}`, false, this.opts.nearCap);
    });

    // mid, far: pulled corners, one mesh for everybody
    const pulled = (parts, bones, normalMap, name, cast) => {
      const c = buildCorners(parts), tex = floatTex(c.data, PULL_W, c.height, name + '-corners');
      const mat = humanMaterial(T, maps, (r, cell) => {
        const at = int(cell(int(LOOK)).x.add(.5)).mul(c.corners).add(int(attribute('position', 'vec3').x.add(.5))).mul(4).toVar();
        const f = (k) => { const i = at.add(k); return textureLoad(tex, ivec2(i.mod(PULL_W), i.div(PULL_W))).toVar(); };
        const t0 = f(0), t1 = f(1), t2 = f(2), t3 = f(3);
        return { pos: t0.xyz, nrm: t1.xyz, uv: vec2(t3.z, t3.w), bone: [t2.x, t2.y, t2.z], weight: bones === 2 ? [t2.w.div(t2.w.add(t3.x)), t3.x.div(t2.w.add(t3.x))] : [t2.w, t3.x, t3.y], region: t0.w, ao: t1.w };
      }, { bones, normalMap });
      const g = new THREE.BufferGeometry(), id = new Float32Array(c.corners * 3);
      for (let i = 0; i < c.corners; i++) id[i * 3] = i;                       // x = which corner; nothing here is a position
      g.setAttribute('position', new THREE.BufferAttribute(id, 3));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
      const L = { ...add(g, mat, name, false, this.capacity), tex, mat };
      if (cast) {
        const s = new THREE.BufferGeometry(); s.setAttribute('position', g.attributes.position); s.boundingSphere = g.boundingSphere;
        L.cast = add(s, mat, name + '-cast', true, this.capacity); L.cast.mesh.layers.set(SHADOW_ONLY_LAYER);
      }
      return L;
    };
    this.mid = pulled(lods[1], 3, true, 'humans-mid', !!shadows);
    this.far = pulled(lods[2], 2, false, 'humans-far', !!shadows);
    this.nearMat = nearMat; this.farCasts = !!farShadows;
    this.drawn = [...this.near, this.mid, this.far]; this.casts = [this.mid.cast, this.far.cast].filter(Boolean);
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
    Object.assign(this.pose[id], { a: null, b: null, mix: 0, curl: .15, look: 0, nod: 0, hook: null });
    return id;
  }

  /** Change who `id` is. Seed 0 is the look on the contact sheet; `over` = { top, bottom, hair, accent, shoe } hex to force one. */
  dress(id, variantIndex, seed = 0, over = {}) {
    const n = this.variants.length, v = ((variantIndex % n) + n) % n, p = this.variants[v].palette, r = mulberry32((seed * 7919 + v * 131) | 0);
    this.variant[id] = v;
    const o = (id * TEX_W + ROOT) * 4, D = this.data;
    const pick = (list) => list[seed ? Math.floor(r() * list.length) : 0];
    const j = () => (seed ? 1 + (r() - .5) * .16 : 1);
    ['top', 'bottom', 'hair', 'accent', 'shoe'].forEach((k, i) => {
      // atlas cloth is grey at half brightness (tools/humans); a plain texture is tinted by a list of near-whites
      _c.set(over[k] ?? pick(p[k])); const g = j() * 2, a = o + 8 + i * 4;
      const plain = k === 'shoe' && p.shoe[0].toLowerCase() === '#ffffff' ? .5 : 1;
      D[a] = _c.r * g * plain; D[a + 1] = _c.g * g * plain; D[a + 2] = _c.b * g * plain; D[a + 3] = 1;
    });
    const s = seed ? .93 + r() * .14 : 1;                          // skin: a shade either way
    D[o + 28] = s; D[o + 29] = s * (seed ? .985 + r() * .03 : 1); D[o + 30] = s; D[o + 31] = 1;
    D[o + 4] = v; D[o + 5] = seed ? .965 + r() * .06 : 1;          // variant, size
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
    for (const L of this.drawn) L.n = 0;
    for (const L of this.casts) L.n = 0;
    let near = 0, posed = 0;
    for (const i of ids) {
      const o = (i * TEX_W + ROOT) * 4, seen = cone.sees(D[o], D[o + 1] + .95, D[o + 2], 1.5);
      // a little hysteresis, so nobody flickers between two meshes on the line
      const d = this._d[i], was = this.lod[i];
      const l = d < nearR * (was === 0 ? 1.08 : 1) && near < nearCap ? 0 : d < midR * (was <= 1 ? 1.06 : 1) ? 1 : 2;
      const by = l === 0 ? this.mid.cast : l === 1 || this.farCasts ? this.far.cast : null;
      this.lod[i] = l;
      if (!seen && !by) continue;
      this.#skin(i, D); posed++;
      if (by) by.rows[by.n++] = i;
      if (!seen) continue;
      const L = l === 0 ? this.near[this.variant[i]] : l === 1 ? this.mid : this.far;
      if (l === 0) near++;
      L.rows[L.n++] = i;
    }
    const S = this.stats; S.near = near; S.mid = this.mid.n; S.far = this.far.n; S.draws = S.triangles = 0;
    for (const list of [this.drawn, this.casts]) for (const L of list) {
      L.mesh.count = L.n; L.mesh.visible = L.n > 0;
      if (!L.n) continue;
      L.attr.needsUpdate = true;
      if (list === this.casts) continue;
      S.draws++; S.triangles += L.n * (L.mesh.geometry.index?.count ?? L.mesh.geometry.attributes.position.count) / 3;
    }
    if (posed) this.people.needsUpdate = true;
  }

  dispose() {
    for (const m of this.meshes ?? []) { m.parent?.remove(m); m.geometry.dispose(); }
    for (const x of [this.nearMat, this.mid?.mat, this.far?.mat, this.mid?.tex, this.far?.tex, this.people, this.maps?.color, this.maps?.data]) x?.dispose();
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
