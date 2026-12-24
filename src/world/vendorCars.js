import { streetBuilding, streetMaterials, paced, originOf } from '../vehicle/bodies.js';   // not import(): see noEntryLoop in vite.config.js
import { builtKit, isBuilt } from '../vehicle/sedans.js';
import { detailSheet } from '../vehicle/streetArt.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BODY_TYPES, BODY_KEYS } from '../vehicle/config.js';
import { toTex } from './textures.js';
import { wearPaint } from './ultraTextures.js';
import * as TSL from 'three/tsl';
import { isTouchDevice } from '../core/device.js';
import { drawn } from '../vehicle/bodySpecs.js';
import { cutKit } from '../vehicle/trafficDoor.js';
import { londonKit, londonKitFor, londonEnabled, LONDON_SPECS } from './londonVehicles.js';

/**
 * The traffic and parked fleet from Kenney's Car Kit (CC0, kenney.nl).
 *
 * Replaces the lofted "stunt" bodies -- a swept cross-section with a tyre
 * cylinder at each corner -- with authored low-poly cars: real wheel arches,
 * bumpers, grilles, lamps, mirrors. Same contract as buildStuntGeometries(),
 * so traffic.js and districtWorld.js keep working:
 *
 *   assets.geo.stunt[key] = { body, glass, lodBody, occupant, detail, detailMat }
 *
 * `body` is the PAINT: the faces whose palette colour is the model's dominant
 * one, so a plain material tinted per car (traffic: material.color; parked:
 * instance colour) gives the fleet its variety. `detail` is everything else --
 * glass, tyres, chrome, lamps -- drawn once with the kit's own 512^2 palette.
 * Two draws per body style per chunk instead of one; the price of colour.
 *
 * Kenney's proportions are toy-like (a sedan is 2.55 x 1.5m). The body is
 * scaled to the BODY_TYPES spec on each axis so traffic's collision radii and
 * lane offsets still describe the car you see; the wheels are scaled
 * uniformly and re-seated at the scaled hubs so they stay round.
 * Kenney cars face +Z; the fleet drives along local +X, so everything turns
 * a quarter turn (see buildKit).
 */
const BASE = '/models/vendor/kenney/cars/';
const QBASE = '/models/vendor/quaternius/cars/';

/**
 * Every body the game can wear, from two CC0 sources. Quaternius' Realistic
 * Car Pack (OBJ, flat colours, real proportions: a sports car is 3.96 x 1.8 x
 * 1.15 m) is the GTA-looking set; Kenney's Car Kit fills the shapes it lacks
 * (van, pickup). `k-` ids load a GLB with the palette texture, `q-` ids load
 * OBJ + MTL and bake the material colours into vertex colours.
 */
export const BODIES = {
  'q-sports':  { src: 'q', file: 'SportsCar' },
  'q-sports2': { src: 'q', file: 'SportsCar2' },
  'q-normal1': { src: 'q', file: 'NormalCar1' },
  'q-normal2': { src: 'q', file: 'NormalCar2' },
  'q-suv':     { src: 'q', file: 'SUV' },
  'q-taxi':    { src: 'q', file: 'Taxi' },
  'q-cop':     { src: 'q', file: 'Cop' },
  'k-van':     { src: 'k', file: 'van' },
  'k-truck':   { src: 'k', file: 'truck' },
  'k-suv-luxury': { src: 'k', file: 'suv-luxury' },
  'k-hatch':   { src: 'k', file: 'hatchback-sports' },
  'k-sedan':   { src: 'k', file: 'sedan' },
  /* London's two, authored in code (world/londonVehicles.js): nothing to
     download, built once at boot (~80 ms for both, node, first build) and
     shared by the fleet. */
  'l-bus': { src: 'l', file: 'bus' },
  'l-cab': { src: 'l', file: 'cab' },
};
/** Traffic / parked style -> body id. */
/* The streets run on the cars this game draws itself (vehicle/bodies.js,
   2026-12-22; Arun: "use only cars with proper detailing"). `?oldcars` brings
   back the downloaded Quaternius and Kenney bodies, which are fetched only then. */
export const OLD_FLEET = (() => { try { return new URLSearchParams(location.search).has('oldcars'); } catch { return false; } })();
const DRAWN_CARS = {
  sedan: 'h-saloon', hatch: 'h-hatch', suv: 'h-suv', van: 'h-van', wagon: 'h-estate', pickup: 'drayman',
  taxi: 'h-taxi', police: 'h-police', sports: 'morrow-v8', sports2: 'bracken', hatch2: 'h-hatch',
  coupe: 'riva-6', open: 'lumen-t', super: 'kestrel-r', saloon2: 'alpine-rs', hatch3: 'vela-gt',   // 2026-12-24: something to look at between the family cars, and worth stealing
};
/** Paint of the street cars: what is on real streets, mostly quiet, some not. The taxi and the cruiser have their own. */
const STREET_PAINT = [0x1b1e23, 0x2f343a, 0x6f7479, 0xa9acae, 0xd2d4d3, 0x27333f, 0x1f3f66, 0x5e1f22, 0x30392c, 0x55504a, 0x7c8a8a, 0xefe6d2, 0x2c6e73];
/** And of the ones people buy with their eyes: loud for the fast ones, ice cream for the open one. */
const LOUD_PAINT = [0xb4100a, 0xffaa16, 0x126eda, 0xf2f2ee, 0x101216, 0x1f8f5a, 0xe4552b, 0x5b2a86], PASTEL_PAINT = [0x8fd6cf, 0xf2a7b5, 0xf6d98a, 0xbfe0f2, 0xf4efe2, 0xd3485a];
const paletteOf = (id) => (id === 'lumen-t' ? PASTEL_PAINT : ['riva-6', 'kestrel-r', 'alpine-rs', 'vela-gt', 'morrow-v8'].includes(id) ? LOUD_PAINT : STREET_PAINT);
export const KENNEY_CARS = {
  sedan: 'q-normal1', hatch: 'q-normal2', suv: 'q-suv', van: 'k-van',
  wagon: 'k-suv-luxury', pickup: 'k-truck',
  taxi: 'q-taxi', police: 'q-cop',
  sports: 'q-sports', sports2: 'q-sports2', hatch2: 'k-hatch',   // extra traffic styles, sedan-sized specs
  cab: 'l-cab',   // the black cab: carjack one and you drive one (fitted over the hero hull, a near match at 4.58 m)
  ...(OLD_FLEET ? {} : DRAWN_CARS),
};
/* Traffic styles that are NOT a body the hero can wear. KENNEY_CARS doubles
   as main.js's carjack map (style -> body id), and a 10.5 m double-decker
   scaled onto the 4.6 m hero hull is a toy; stealing a bus leaves you in your
   own body (main.js warns 'no body for style bus'). A drivable bus would be
   its own vehicle, like the tank. */
/* What the downloaded toy bodies became. A save, a command or a phone card that
   still names one gets the car this game draws itself; `?oldcars` keeps them. */
const NOW = { 'q-sports': 'riva-6', 'q-sports2': 'kestrel-r', 'q-normal1': 'h-saloon', 'q-normal2': 'h-hatch', 'q-suv': 'h-suv', 'q-taxi': 'h-taxi', 'q-cop': 'h-police',
  'k-hatch': 'h-hatch', 'k-van': 'h-van', 'k-truck': 'drayman', 'k-suv-luxury': 'h-suv' };
export const modern = (file) => (OLD_FLEET ? file : NOW[file] ?? file);
export const FLEET_ONLY = { bus: 'l-bus' };
/* Spawn weights: the pooled fleet picks a style per car at start, so common
   bodies are listed several times and the heavy textured ones once. */
/* London (2026-09-23): black cabs are common (4 of 27, ~15% of the pool: 2-3
   in an 18-car fleet, beside the yellow taxis); the bus is weight 0 in the
   RANDOM pick because it is a quota instead -- traffic.js forces pool slot 4
   of every 11 (londonVehicles.fleetStyle), so there are always a few and
   never a race grid of them (rivals use the random pick). */
const STYLE_WEIGHT = { sedan: 2, hatch: 2, suv: 2, van: 1, wagon: 1, pickup: 1, taxi: 3, hatch2: 1, sports: 1, sports2: 1, coupe: 2, open: 2, super: 1, saloon2: 2, hatch3: 1, cab: 4, bus: 0 };   // explicit 0: the picker defaults a missing key to 1
/* Never bodywork, whatever else a car is made of -- the fallback below may
   pick a neutral as the paint, but never one of these. */
const NON_PAINT = new Set(['windows', 'window', 'glass', 'headlights', 'taillights', 'lights', 'chrome', 'tyre', 'tire', 'rubber']);
const NEUTRAL = new Set(['black', 'grey', 'gray', 'windows', 'window', 'glass', 'headlights', 'taillights', 'chrome', 'silver', 'lights', 'darkgrey', 'darkgray', 'white', 'tyre', 'tire', 'rubber']);
// styles with no spec of their own borrow the sedan's dimensions
const SPEC_OF = { taxi: 'sedan', police: 'sedan', sports: 'sedan', sports2: 'sedan', hatch2: 'hatch' };

const loader = new GLTFLoader();
const gltfCache = new Map();          // file -> Promise<gltf>; the fleet, the hero skin and the garage share one fetch
const fetchGltf = (file, base = BASE) => { const k = base + file; let p = gltfCache.get(k); if (!p) { p = new Promise((res, rej) => loader.load(base + file + '.glb', res, undefined, rej)); gltfCache.set(k, p); } return p; };
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();

function samplePalette(image) {
  const c = document.createElement('canvas');
  c.width = image.width; c.height = image.height;
  const g = c.getContext('2d');
  g.drawImage(image, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  return (u, v) => {
    const x = Math.min(c.width - 1, Math.max(0, Math.floor(u * c.width)));
    const y = Math.min(c.height - 1, Math.max(0, Math.floor((1 - v) * c.height)));
    const i = (y * c.width + x) * 4;
    /* Chroma, not colour: the Kenney colormap shades every hue down a
       gradient, so one body paint samples as a dozen RGB values (a sedan's
       grey ran 193..220). Divide by the max channel and the shades of one
       hue collapse together while cream, chrome and glass stay apart. */
    const r = data[i], gg = data[i + 1], b = data[i + 2], m = Math.max(1, r, gg, b);
    return [r / m, gg / m, b / m];
  };
}

/** Split an indexed geometry into (faces in the dominant paint hue, the rest). */
function splitByPaint(geo, sample) {
  const idx = geo.index.array, uv = geo.attributes.uv.array, pos = geo.attributes.position.array;
  const n = idx.length / 3, cluster = new Int32Array(n), centres = [], area = [];
  const TOL = 0.12;
  for (let f = 0; f < n; f++) {
    const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2];
    const u = (uv[a * 2] + uv[b * 2] + uv[c * 2]) / 3, v = (uv[a * 2 + 1] + uv[b * 2 + 1] + uv[c * 2 + 1]) / 3;
    const ch = sample(u, v);
    // face area weights the vote so a big roof outvotes a hundred tiny bolts
    const ax = pos[b * 3] - pos[a * 3], ay = pos[b * 3 + 1] - pos[a * 3 + 1], az = pos[b * 3 + 2] - pos[a * 3 + 2];
    const bx = pos[c * 3] - pos[a * 3], by = pos[c * 3 + 1] - pos[a * 3 + 1], bz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const ar = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
    let k = -1;
    for (let i = 0; i < centres.length; i++) {
      const cc = centres[i];
      if (Math.hypot(cc[0] - ch[0], cc[1] - ch[1], cc[2] - ch[2]) < TOL) { k = i; break; }
    }
    if (k < 0) { k = centres.length; centres.push(ch); area.push(0); }
    cluster[f] = k; area[k] += ar;
  }
  let paint = 0;
  for (let i = 1; i < area.length; i++) if (area[i] > area[paint]) paint = i;
  const pi = [], di = [];
  for (let f = 0; f < n; f++) (cluster[f] === paint ? pi : di).push(idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]);
  const sub = (list) => { const g = geo.clone(); g.setIndex(list); return g; };
  return { paint: sub(pi), detail: sub(di) };
}

function buildKit(gltf, spec, palette, { wheels: keepWheels = true } = {}) {
  gltf.scene.updateMatrixWorld(true);
  let body = null; const wheels = [], extras = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    if (o.name === 'body') body = g;
    else if (o.name.startsWith('wheel')) wheels.push(g);
    else extras.push(g);   // spoilers, grilles, doors: ride with the body
  });
  if (!body) throw new Error('no body node');
  if (extras.length) body = mergeGeometries([body, ...extras], false);

  body.computeBoundingBox();
  const bb = body.boundingBox;
  const len = bb.max.z - bb.min.z, wid = bb.max.x - bb.min.x;
  const sx = spec.L / len, sz = (spec.wMax * 2) / wid, sy = sz * 0.9;   // a touch lower than the toy proportions
  // centre the body on its footprint before scaling so the hubs land right
  const cz = (bb.max.z + bb.min.z) / 2, cx = (bb.max.x + bb.min.x) / 2;
  body.translate(-cx, 0, -cz);
  body.applyMatrix4(_m.makeScale(sz, sy, sx));   // x is width, z is length in Kenney space

  const { paint, detail } = splitByPaint(body, palette);
  const lodBody = body;                          // body without wheels: ~700 tris, fine at 200m

  const wheelParts = [];
  for (const w of wheels) {
    w.computeBoundingBox();
    w.boundingBox.getCenter(_v);
    w.translate(-_v.x, -_v.y, -_v.z);
    w.applyMatrix4(_m.makeScale(sz, sz, sz));
    w.translate((_v.x - cx) * sz, _v.y * sz, (_v.z - cz) * sx);
    wheelParts.push(w);
  }
  const detailAll = mergeGeometries(keepWheels ? [detail, ...wheelParts] : [detail], false);

  /* Kenney faces +Z; the fleet drives along local +X, so +Z -> +X. Verified
     the assumption-free way: camera placed 8m ahead along a moving van's
     measured travel direction sees its nose with this turn and its tail with
     the opposite one (the -pi/2 attempt lasted one frame). */
  const q = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  for (const g of [paint, detailAll, lodBody]) { g.applyMatrix4(q); g.computeBoundingSphere(); }
  paint.userData = { length: spec.L, width: spec.wMax * 2 };
  return { paint, detail: detailAll, lodBody };
}

import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';

const objCache = new Map();
/** OBJ + MTL as a Group of Meshes with material arrays and geometry groups. */
function fetchObj(file) {
  let p = objCache.get(file);
  if (!p) {
    p = new Promise((res, rej) => {
      new MTLLoader().setPath(QBASE).load(file + '.mtl', (mtl) => {
        mtl.preload();
        new OBJLoader().setMaterials(mtl).setPath(QBASE).load(file + '.obj', res, undefined, rej);
      }, undefined, rej);
    });
    objCache.set(file, p);
  }
  return p;
}

/**
 * A Quaternius car into the kit contract. Every mesh is non-indexed with
 * material groups; the paint is the largest-area group whose material name
 * is not a neutral (black, grey, glass, lamps). Detail keeps every other
 * group with its MTL colour baked as vertex colour, wheels included, so one
 * vertexColors material draws all of it. Front is wherever the objects named
 * Front*Wheel sit, so the quarter turn onto +X is decided per car.
 */
function buildKitFromObj(group, spec, { wheels: keepWheels = true } = {}) {
  const bodies = [], wheels = [];
  group.updateMatrixWorld(true);
  group.traverse((o) => { if (o.isMesh) (/wheel/i.test(o.name) ? wheels : bodies).push(o); });
  if (!bodies.length) throw new Error('no body mesh');
  // front: mean z of the front wheels
  let fz = 0, fn = 0;
  for (const w of wheels) if (/front/i.test(w.name)) { w.geometry.computeBoundingBox(); fz += (w.geometry.boundingBox.min.z + w.geometry.boundingBox.max.z) / 2; fn++; }
  const frontPlusZ = fn ? fz / fn > 0 : true;
  // area per material name across the body meshes
  const area = new Map(), colourOf = new Map();
  const faceArea = (p, i) => { const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]; return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx); };
  const groupsOf = (m) => { const mats = Array.isArray(m.material) ? m.material : [m.material]; const gs = m.geometry.groups.length ? m.geometry.groups : [{ start: 0, count: m.geometry.attributes.position.count, materialIndex: 0 }]; return gs.map((g) => ({ ...g, mat: mats[g.materialIndex] || mats[0] })); };
  for (const m of bodies) { const p = m.geometry.attributes.position.array; for (const g of groupsOf(m)) { let a = 0; for (let v = g.start; v < g.start + g.count; v += 3) a += faceArea(p, v * 3); const n = (g.mat.name || '').toLowerCase(); area.set(n, (area.get(n) || 0) + a); colourOf.set(n, g.mat.color); } }
  let paintName = null, best = -1;
  for (const [n, a] of area) if (!NEUTRAL.has(n.replace(/[^a-z]/g, '')) && a > best) { best = a; paintName = n; }
  /* Every material neutral -- which is SUV and SportsCar2 exactly: their MTLs
     carry only Black, Grey, Headlights, TailLights, White, Windows, and all six
     are in NEUTRAL. paintName stayed null, no group matched it, paintParts came
     out EMPTY, and mergeGeometries([]) reads geometries[0].index and throws
     "Cannot read properties of undefined (reading 'index')" -- which is why two
     of the fleet's body styles silently fell back to the loft.
     A white or grey car is still a car: fall back to the largest material that
     CANNOT be bodywork-excluded. NEUTRAL stays as it is, because its job is to
     stop a chrome bumper winning the hue vote on a car that has a real colour. */
  if (!paintName) {
    for (const [n, a] of area) {
      if (NON_PAINT.has(n.replace(/[^a-z]/g, '')) || a <= best) continue;
      best = a; paintName = n;
    }
  }
  // split: paint ranges vs detail ranges (detail gets vertex colours)
  const paintParts = [], detailParts = [];
  const slice = (m, g, withColour) => {
    const src = m.geometry, geo = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) { const at = src.attributes[k]; if (!at) continue; geo.setAttribute(k, new THREE.BufferAttribute(at.array.slice(g.start * at.itemSize, (g.start + g.count) * at.itemSize), at.itemSize)); }
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.count * 2), 2));
    if (withColour) { const c = g.mat.color, arr = new Float32Array(g.count * 3); for (let i = 0; i < g.count; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(arr, 3)); }
    geo.applyMatrix4(m.matrixWorld);
    return geo;
  };
  // every part carries a colour attribute (paint parts too) so mergeGeometries accepts any mix of them
  for (const m of bodies) for (const g of groupsOf(m)) ((g.mat.name || '').toLowerCase() === paintName ? paintParts : detailParts).push(slice(m, g, true));
  if (keepWheels) for (const w of wheels) for (const g of groupsOf(w)) detailParts.push(slice(w, g, true));
  // a clear failure beats mergeGeometries reading geometries[0].index on an empty array
  if (!paintParts.length) throw new Error(`no paint material found (materials: ${[...area.keys()].join(', ')})`);
  const paint = mergeGeometries(paintParts, false), detail = mergeGeometries(detailParts, false);
  const all = mergeGeometries([...paintParts, ...detailParts], false);
  if (!paint || !detail || !all) throw new Error('merge failed (mixed attributes)');
  // centre on the footprint, scale to the spec, turn the front onto +X
  paint.computeBoundingBox(); const bb = paint.boundingBox.clone();
  for (const g of [detail, all]) { g.computeBoundingBox(); bb.union(g.boundingBox); }
  const len = bb.max.z - bb.min.z, wid = bb.max.x - bb.min.x, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, y0 = bb.min.y;
  const M = new THREE.Matrix4().makeRotationY(frontPlusZ ? Math.PI / 2 : -Math.PI / 2)
    .multiply(new THREE.Matrix4().makeScale((spec.wMax * 2) / wid, (spec.wMax * 2) / wid, spec.L / len))
    .multiply(new THREE.Matrix4().makeTranslation(-cx, -y0, -cz));
  for (const g of [paint, detail, all]) { g.applyMatrix4(M); g.computeBoundingSphere(); }
  paint.userData = { length: spec.L, width: spec.wMax * 2 };
  return { paint, detail, lodBody: all };
}

// Share the parsed scene with fetchKit without cloning or fitting it twice.
export async function preloadBody(id) {
  if (isBuilt(id)) return;
  const def = BODIES[id] ?? BODIES['q-sports'];
  if (def.src === 'q') await fetchObj(def.file);
  else if (def.src !== 'l') await fetchGltf(def.file);
}

/** Any body id -> { paint, detail, detailMat, lodBody }, from either source. */
export async function fetchKit(id, spec, assets, opts = {}) {
  const def = BODIES[id] ?? BODIES['q-sports'];
  if (def.src === 'l') {
    // built in code, shared per size; `london` carries what traffic needs beyond the car contract (spec, lamps, paints, LOD)
    const kit = londonKitFor(def.file, spec, opts);
    return { paint: kit.paint, detail: kit.detail, detailMat: kit.detailMat, lodBody: kit.lodBody, london: kit };
  }
  if (def.src === 'q') {
    const group = await fetchObj(def.file);
    const kit = buildKitFromObj(group, spec, opts);
    assets.mat.carVertex ??= (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }); m.name = 'car_vertex'; return m; })();
    return { ...kit, detailMat: assets.mat.carVertex };
  }
  const gltf = await fetchGltf(def.file);
  if (!assets.mat.carKit) {
    let map = null; gltf.scene.traverse((o) => { if (!map && o.isMesh && o.material?.map) map = o.material.map; });
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    assets.mat.carKit = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.08 }); assets.mat.carKit.name = 'car_kit_palette';
    assets.kenneyPalette = samplePalette(map.image);
  }
  return { ...buildKit(gltf, spec, assets.kenneyPalette, opts), detailMat: assets.mat.carKit };
}

/**
 * The hero car skin loader: the drawn cars, and the old fleet with `?oldcars`.
 */
export const PHONE = (() => { try { return isTouchDevice(); } catch { return false; } })();
export const HOSTED = import.meta.env?.VITE_HOSTED === '1';
/** THE default car, in this one place: the garage and the boot both read it. */
export const DEFAULT_BODY = 'riva-6';
/** A body from before 2026-12-23, when the downloaded sports cars left the game: an old save may still name one. */
export const isGone = (file) => /^s-/.test(file || '');

/** Wear body `file` on the hero. Resolves true when it is on, false when it failed (the old body stays), null when a newer fit superseded it. */
export async function loadHeroSkin(assets, hero, file = DEFAULT_BODY) {
  const u = hero.userData;
  u.loftHull ??= u.hull;
  if (!u.loftHull) return false;
  /* Two fits can be in flight at once -- the boot skin and the race's
     equipRaceCar a moment later -- and both used to read
     u.skin as null before their await, so both bodies ended up on the car:
     the census found the Camaro's 24 meshes drawn beside the GT3's 43. The
     generation counter lets the newer fit win and the older one step aside;
     the stale skin is removed AFTER the await, when it actually exists. */
  const gen = u.skinGen = (u.skinGen ?? 0) + 1;
  const kit = await buildHeroKit(assets, hero, file);
  if (u.skinGen !== gen) return null;                   // a newer fit landed while this one loaded (or failed: it is no longer the one being fitted): null, not false -- the garage leaves the flash to the newer fit
  if (!kit) return false;
  const old = wearKit(assets, hero, file, kit);
  if (old) freeKit(hero, old);
  return true;
}

/** The nose of a drawn body, in metres ahead of the car's own origin once it is worn (`originOf` in bodies.js is what puts it there). */
export const noseOf = (spec) => originOf(spec) - 0.0888;
/**
 * How far the middle of a street car stands ahead of the car's origin when the
 * same body is worn: a body in the traffic is centred on its length, yours on
 * the simulation's axles. Whoever swaps one for the other moves it by this, or
 * the car jumps up to 16 cm as you take it.
 */
export const middleOf = (file) => { const s = drawn[file] ?? (file === 'l-cab' ? cabSpec : null); return s ? noseOf(s) - s.length / 2 : 0; };
const cabSpec = { length: LONDON_SPECS.cab.L, front: LONDON_SPECS.cab.axleF, rear: LONDON_SPECS.cab.axleR };

/**
 * The black cab as you drive it: the very meshes of the street's, at their own
 * size, with the driver's door cut out of them (vehicle/trafficDoor.js). It used
 * to be stretched over the hull of the default car.
 */
function cabKit(assets, u) {
  const k = londonKit('cab'), cut = cutKit({ body: k.paint, glass: k.detail }, k.spec), x = noseOf(cabSpec) - cabSpec.length / 2;
  const finish = (assets.mat?.parked ?? u.loftHull.material).clone(); finish.color.setHex(k.paints[0]); Object.assign(finish, k.finish);
  const dark = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.9, metalness: 0 }), wrap = new THREE.Group(), car = new THREE.Group(); car.position.x = x + 0.0888; wrap.add(car); wrap.name = 'l-cab';
  const own = cut.paint.rest.clone(); own.userData = { ...own.userData, owned: true };   // the one you drive dents
  const add = (g, m, to) => { if (!g.attributes.position.count) return null; const o = new THREE.Mesh(g, m); o.castShadow = m === finish; o.receiveShadow = true; to.add(o); return o; };
  const hull = add(own, finish, car), detail = add(cut.trim.rest, k.detailMat, car), cabin = add(cut.cabin, dark, car), pivot = new THREE.Group();
  pivot.position.fromArray(cut.hinge); car.add(pivot); add(cut.paint.door, finish, pivot); const pane = add(cut.trim.door, k.detailMat, pivot); add(cut.inner, dark, pivot);
  const own2 = { hire: 0, route: 0, roll: 0 }; detail.userData = own2; if (pane) pane.userData = own2;      // read per object by londonMaterial: the sign is off, you are nobody's taxi
  add(k.lamps.head, u.headMat, car); add(k.lamps.tail, u.tailMat, car);
  const root = new THREE.Group();
  return { group: wrap, finish, hull, hides: [detail, pane, cabin].filter(Boolean), doors: { doorFL: { pivot, target: 0, open: -1.15, speed: 5.5 } },
    driveRig: { root, wheels: [], update(c, dt) { own2.roll = (own2.roll + (c.fwdSpeed || 0) * dt) % (2 * Math.PI * k.spec.wheelR); } },
    free() { own.dispose(); finish.dispose(); dark.dispose(); } };
}

/** Make body `file` for the hero without putting it on: a kit for wearKit(), or null if it cannot be had. */
export async function buildHeroKit(assets, hero, file) {
  const u = hero.userData, hull = u.loftHull ??= u.hull;
  hull.geometry.computeBoundingBox();
  const bb = hull.geometry.boundingBox;                 // shell space: nose at 0, tail at +L
  try {
    if (file === 'l-cab') return cabKit(assets, u);
    if (!isBuilt(file)) return await fetchKit(file, { L: bb.max.x - bb.min.x, wMax: (bb.max.z - bb.min.z) / 2 }, assets, { wheels: false, hero: true });
    const kit = await builtKit(file, u);
    wearPaint(kit.finish);   // ultra only: the paint's flakes and orange peel
    return kit;
  } catch (e) { console.warn('hero skin', file, e.message); return null; }
}

/** Give back what a body took from the memory, if it was built here. */
export function freeKit(hero, { file, kit }) {
  const u = hero.userData;
  if (kit.free) return kit.free();
  if (!isBuilt(file)) return;
  for (const old of [kit.group, kit.driveRig?.root]) old?.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    if (![u.headMat, u.tailMat, u.reverseMat].includes(o.material)) { o.material.map?.dispose(); o.material.dispose(); }
  });
}

/**
 * Put a kit on the hero, now, in one go. Returns { file, kit } of the body that
 * came off, whole and out of the scene, for whoever wants to leave it standing in
 * the street (game/leftCars.js) or free it; null when there was none to keep.
 * The same kit can be put on again.
 */
export function wearKit(assets, hero, file, kit) {
  const u = hero.userData, hull = u.loftHull ??= u.hull;
  if (!hull.geometry.boundingBox) hull.geometry.computeBoundingBox();
  const bb = hull.geometry.boundingBox, old = u.worn?.kit?.group ? u.worn : null;
  u.skinGen = (u.skinGen ?? 0) + 1;                     // a fit still loading steps aside
  u.worn = { file, kit };
  if (u.skin) { u.skin.parent?.remove(u.skin); u.skin = null; }

  u.driveRig?.root.removeFromParent();
  u.driveRig = kit.driveRig ?? null;
  u.finish = kit.finish ?? null;
  u.cabinFit = null; u.cabinHides = kit.hides; u.cabinTrim = kit.trim;   // vehicle/cabin.js: the inside, cut to this body
  u.loftDoors ??= u.doors;
  u.doors = kit.group ? kit.doors ?? {} : u.loftDoors;   // the doors you can see are the ones that swing
  const shellG = hull.parent;
  if (kit.group) {
    // Whole textured body (Sketchfab): hide procedural loft shell & procedural wheels
    shellG.traverse((o) => { if (o.isMesh) o.visible = false; });
    u.cockpit = kit.cockpit ?? null;   // the eye for this body's own interior (camera.js cockpit rig)
    if (u.wheels) {
      for (const w of u.wheels) if (w.steer) w.steer.visible = !!kit.standardWheels;
    }
    const cxG = (bb.min.x + bb.max.x) / 2;
    // Tyre contact plane is at y=0, perfectly seated on the asphalt
    kit.group.position.set(shellG.position.x - cxG, 0, 0);
    shellG.parent.add(kit.group);
    if (u.driveRig) {
      u.driveRig.root.position.x = kit.group.position.x;
      hero.add(u.driveRig.root);
    }
    u.skin = kit.group;
    u.cabinFit = kit.fit?.(kit.group.position.x) ?? null;
    u.hull = kit.hull ?? hull;                                         // dents land on the hidden loft: invisible, harmless
    return old;
  }

  // Restore procedural shell & wheels when switching to standard or Quaternius body
  shellG.traverse((o) => { if (o.isMesh) o.visible = true; });
  if (u.driver) u.driver.visible = false;   // fleet glass is painted on: nobody sees him, and his head came out through the low roofs
  u.cockpit = null;   // back on the loft: its interior, its tuned eye
  if (u.wheels) {
    for (const w of u.wheels) if (w.steer) w.steer.visible = true;
  }
  const trim = assets.carMats.trim, paint = hull.material, glass = u.glass?.material;
  shellG.traverse((o) => { if (o.isMesh && (o.material === paint || o.material === glass || o.material === trim)) o.visible = false; });
  const paintGeo = kit.paint.clone();                    // the hero crumples its own copy
  paintGeo.userData = { ...paintGeo.userData, owned: true };
  const skin = new THREE.Group();
  const cx = (bb.min.x + bb.max.x) / 2;
  skin.position.set(shellG.position.x - cx, bb.min.y, 0);
  const pm = new THREE.Mesh(paintGeo, paint); pm.castShadow = true; pm.receiveShadow = true;
  const dm = new THREE.Mesh(kit.detail, kit.detailMat); dm.castShadow = true; dm.receiveShadow = true;
  skin.add(pm, dm);
  shellG.parent.add(skin);
  u.hull = pm;                                           // damage.attach() reads this
  u.skin = skin;
  return old;
}

/**
 * The traffic styles the boot installs: the ones the fleet can actually spawn
 * (STYLE_WEIGHT > 0, a missing key counting 1 as in the picker below).  The police cruiser has
 * no weight key, so it stays.
 */
/* The London pair (`l-` bodies) install unless `?nolondon`; the bus is
   weight 0 in the random pick but still installs -- it arrives by quota. */
export const bootStyles = () => Object.entries({ ...KENNEY_CARS, ...FLEET_ONLY })
  .filter(([k, id]) => ((STYLE_WEIGHT[k] ?? 1) > 0 || k in FLEET_ONLY) && (BODIES[id]?.src !== 'l' || londonEnabled()));
/** Every body id the boot downloads, and nothing else (tested: no `s-` id). The street cars are built, not fetched. */
export const bootBodyIds = () => [...new Set(bootStyles().map(([, id]) => id))].filter((id) => !isBuilt(id) && BODIES[id]?.src !== 'l');

/** A body of vehicle/bodies.js in the contract of the fleet. One at a time, in slices: the loading bar keeps moving. */
let queue = Promise.resolve();
const drawnKit = (id, assets) => (queue = queue.catch(() => {}).then(async () => {
  const mats = streetMaterials(TSL), k = await paced(streetBuilding(id), 24), dress = drawn[id].dress;
  const finish = { metalness: 0.3, roughness: 0.2, env: 1 };
  assets.mat.parkedFar ??= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.42, envMapIntensity: 0.6 }), { name: 'street_car_far' });
  return {
    body: k.near.paint, glass: k.near.detail, detail: k.near.detail, detailMat: mats.seen, lodBody: k.far, lodMat: assets.mat.parkedFar, occupant: k.drivers[0], vendor: true,
    street: k, paintMat: mats.paint, sheet: detailSheet(), spec: k.spec, lamps: k.near, finish, paints: dress === 'taxi' ? [drawn[id].color] : null, palette: paletteOf(id),
    // along the kerb: nobody inside, so the middle distance version and nothing to blend
    kerb: { paintMat: mats.paint, body: k.mid.paint, detail: k.mid.detail, detailMat: mats.shut, lodBody: k.far, lodMat: assets.mat.parkedFar },
  };
}));

/**
 * Load every spawnable style's model and install it over assets.geo.stunt.
 * Resolves when done; on any failure that style keeps its lofted body, so the
 * game never waits on or breaks for a missing file.
 */
export async function loadVendorCars(assets) {
  const installed = [];
  await Promise.all(bootStyles().map(async ([key, id]) => {
    try {
      if (isBuilt(id)) { assets.geo.stunt[key] = await drawnKit(id, assets); installed.push(key); return; }
      const spec = BODY_TYPES[key] ?? LONDON_SPECS[key] ?? BODY_TYPES[SPEC_OF[key]] ?? BODY_TYPES.sedan;
      const kit = await fetchKit(id, spec, assets);
      const old = assets.geo.stunt[key];
      const L = kit.london;
      assets.geo.stunt[key] = kit.group
        ? { group: kit.group, heavy: true, occupant: old?.occupant ?? assets.geo.stunt.sedan.occupant, vendor: true }
        : {
          body: kit.paint, glass: kit.detail, detail: kit.detail, detailMat: kit.detailMat,
          lodBody: kit.lodBody, occupant: old?.occupant ?? assets.geo.stunt.sedan.occupant, vendor: true,
          /* A London kit brings its own spec (BODY_TYPES has no bus), fixed
             paints and finish, lamp geometry on its lenses, a LOD distance,
             and no occupant: its glazing is opaque, so a driver would be a
             draw nobody sees. traffic.js #makeCar reads each of these. */
          ...(L ? { spec: L.spec, lamps: L.lamps, paints: L.paints, finish: L.finish, lodFar: L.lodFar, occupant: null, london: true } : {}),
        };
      installed.push(key);
    } catch (e) { console.warn(`vendor car ${key} (${id}) failed: ${e.message}; keeping the loft`); }
  }));
  // traffic picks from every installed style except the police cruiser, weighted (STYLE_WEIGHT)
  const keys = [...new Set([...BODY_KEYS, ...installed.filter((k) => k !== 'police')])];
  assets.geo.stuntKeys = keys.flatMap((k) => Array(STYLE_WEIGHT[k] ?? 1).fill(k));
  console.info(`vendor cars: ${installed.length}/${bootStyles().length} installed (${installed.join(', ')})`);
  return installed;
}
