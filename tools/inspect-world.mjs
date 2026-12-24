/**
 * The city main.js boots, stood up in plain node for tools/inspect.mjs: the
 * same constructors in the same order (main.js, "Building the streets..."),
 * every chunk built, every prop placement written down instead of drawn.
 * No renderer, no browser. Files are read from public/.
 */
import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const hosted = process.argv.includes('--hosted');
registerHooks({
  resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c),
  load(url, c, next) {                                               // vite writes import.meta.env into a build; here it is written for --hosted
    const r = next(url, c);
    if (hosted && url.includes('/src/') && r.source) { const s = String(r.source); if (s.includes('import.meta.env')) r.source = s.replaceAll('import.meta.env', "({ VITE_HOSTED: '1', PROD: true, BASE_URL: '/' })"); }
    return r;
  },
});

/* a canvas that takes everything and paints nothing */
const image = (w = 1, h = 1) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const ctx2d = new Proxy({}, { get: (o, k) => (k === 'createImageData' || k === 'getImageData' ? (a, b, c, d) => image(k === 'getImageData' ? c : a, k === 'getImageData' ? d : b)
  : k === 'measureText' ? (t) => ({ width: String(t).length * 8 }) : k === 'canvas' ? { width: 1, height: 1 }
    : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx2d, width: 1, height: 1, style: {}, addEventListener() {} }), createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
globalThis.self ??= globalThis;
globalThis.Path2D ??= class {};
globalThis.ProgressEvent ??= class { constructor(type, o) { Object.assign(this, { type }, o); } };
globalThis.createImageBitmap ??= async () => image();

/** Every path the running modules asked for, and whether public/ has it. */
export const asked = new Map();
const realFetch = globalThis.fetch;
globalThis.Request = class { constructor(url) { this.url = String(url?.url ?? url); } };
globalThis.fetch = async (req, opts) => {
  const url = String(req?.url ?? req);
  if (!url.startsWith('/')) return realFetch(url, opts);
  const p = url.split('?')[0], file = ROOT + 'public' + decodeURIComponent(p), ok = existsSync(file);
  asked.set(p, ok);
  return ok ? new Response(opts?.method === 'HEAD' ? null : readFileSync(file)) : new Response(null, { status: 404 });
};

export const THREE = await import('three');
const { District } = await import('../src/world/district.js');
const { DistrictWorld } = await import('../src/world/districtWorld.js');
const { InstanceBatch } = await import('../src/world/catalogue.js');
const { COMPACT_POLY, RACEWAY_POLY, makePlayArea } = await import('../src/world/playArea.js');
const { useDistrict } = await import('../src/world/metrics.js');
const { Landmarks } = await import('../src/world/landmarks.js');
const { Showroom } = await import('../src/world/showroom.js');
const { MilitaryBase } = await import('../src/world/militaryBase.js');
const { Stores } = await import('../src/world/stores.js');
const { TokyoRail } = await import('../src/world/tokyoRail.js');
const { registerRaceTrackPhysics } = await import('../src/world/raceTrack.js');
const { railHoles } = await import('../src/world/railPlan.js');
const { railRoute, trenchHole, sandsPoly } = await import('../src/world/railRoute.js');
const { Forest } = await import('../src/world/forest.js');
const { StreetLife } = await import('../src/world/streetLife.js');
const { CATALOGUE } = await import('../src/game/garage.js');
const { sedans } = await import('../src/vehicle/sedans.js');

export const manifest = JSON.parse(readFileSync(ROOT + 'public/models/manifest.json')).assets;
export const readPlan = () => JSON.parse(readFileSync(ROOT + 'public/halstead-bay.district.json'));

const mat = () => new THREE.MeshStandardMaterial();
const kids = () => new Proxy({}, { get: (o, k) => (o[k] ??= new THREE.BoxGeometry()) });
const stubAssets = () => ({
  mat: new Proxy({}, { get: (o, k) => (o[k] ??= mat()) }),
  geo: new Proxy({}, { get: (o, k) => (o[k] ??= (k === 'species' ? new Proxy({}, { get: () => ({ leaves: true }) }) : k === 'stunt' || k === 'parked' ? new Proxy({}, { get: (p, q) => (p[q] ??= kids()) }) : new THREE.BoxGeometry())) }),
  facades: new Proxy({}, { get: () => [mat()] }),
  base: { materials: new Proxy({}, { get: () => mat() }) },
});

/** Boot it. `full`: the whole bay (?fullmap, and what a hosted build plays). */
export async function bootWorld({ full = false, landmarks = true } = {}) {
  const info = console.info, warn = console.warn; console.info = console.warn = () => {};
  const props = [], trees = [];
  const add = InstanceBatch.prototype.add, emit = InstanceBatch.prototype.emit;
  let where = null;
  InstanceBatch.prototype.add = function (name, matrix) { if (name) props.push({ name, m: matrix.isMatrix4 ? matrix.clone() : new THREE.Matrix4().fromArray(matrix), chunk: where }); };
  InstanceBatch.prototype.emit = async () => null;
  const plant = Forest.prototype.add; Forest.prototype.add = function (key, sp, m) { trees.push({ name: 'tree', sp, m: m.clone(), chunk: key }); };
  try {
    const district = new District(readPlan(), full ? {} : { play: COMPACT_POLY });
    registerRaceTrackPhysics(district); useDistrict(district);
    const route = railRoute(district);
    district.railHoles = [...railHoles(district), ...(route ? [trenchHole(route)] : [])];
    if (route && district.wall) { district.railEnd = sandsPoly(route); district.wall = makePlayArea([COMPACT_POLY, RACEWAY_POLY, district.railEnd]); }
    const scene = new THREE.Scene();
    let rail = null;
    const catalogue = { assets: new Map(Object.entries(manifest).map(([k, def]) => [k, { def }])), materials: new Map(), multiDraw: false, setBatchedVisible() {}, releaseBatched() {}, fetchLevel: async () => [] };
    const world = new DistrictWorld(scene, stubAssets(), district, {
      day: true, catalogue, radius: 0,
      keep: district.wall ? (x, z) => district.wall.probe(x, z).d < 128 || !!rail?.nearLine(x, z, 140) : null,
    });
    const lm = landmarks ? new Landmarks(scene, district, world, { search: '', bridgeOnly: landmarks === 'bridge' }) : null;      // 'bridge': as the public edition has it
    const showroom = new Showroom(scene, district, world, CATALOGUE.filter((c) => c.file in sedans));
    const base = new MilitaryBase(scene, district, world);
    const stores = new Stores(scene, district, world);
    rail = new TokyoRail(scene, district, world, {});
    await new Promise((r) => setTimeout(r, 1500));                    // towers, terraces and yards: read off the disk before the first chunk, as a warm cache has them
    const parked = [], solids = [], keys = world.keptCells ? [...world.keptCells] : (() => { const o = []; for (let i = -1; i <= Math.ceil(district.bounds.w / 256); i++) for (let j = -1; j <= Math.ceil(district.bounds.h / 256); j++) o.push(`${i},${j}`); return o; })();
    for (const k of keys) {
      const [i, j] = k.split(',').map(Number); where = k;
      world.primed = false; world.update(i * 256 + 128, j * 256 + 128, 0, 0);
      for (const p of world.parkedByChunk.get(k) ?? []) parked.push(p);
      for (const b of world.solidsByChunk.get(k) ?? []) solids.push(b);
    }
    where = null;
    const street = new StreetLife(scene, district);
    return { district, world, landmarks: lm, showroom, base, stores, rail, route, props, trees, parked, solids: [...new Set(solids)], street, chunks: keys.length };
  } finally { InstanceBatch.prototype.add = add; InstanceBatch.prototype.emit = emit; Forest.prototype.add = plant; console.info = info; console.warn = warn; }
}
