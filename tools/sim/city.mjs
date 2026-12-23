/**
 * The game's own city under node, with no browser and no renderer: the real
 * District, DistrictWorld (every chunk it would stream), Landmarks, Showroom,
 * Stores, TokyoRail and Breakables, wired as src/main.js wires them.
 *
 * What is stubbed, and what that leaves out:
 *   - canvas 2D (textures are never looked at);
 *   - the GLB kit: each manifest asset is one triangle standing where the prop
 *     stands. Collision never came from those meshes (dressing.js pushes its
 *     own circles), and breakables.js only needs the place;
 *   - fetch reads public/ from disk, so terraces, towers and industrial yards
 *     (whose footprints decide some collision boxes) are the shipped ones;
 *   - geometry is dropped the moment a chunk is finished. The collision lists
 *     (solidsByChunk, parkedByChunk) are the world's own and are kept.
 */
import { readFileSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const ROOT = new URL('../../', import.meta.url);

/* ---- the browser things the modules touch while they build ---- */
const ctx2d = () => {
  const o = {};
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'createImageData' || k === 'getImageData') return (a, b, w, h) => { const W = k === 'getImageData' ? w : a, H = k === 'getImageData' ? h : b; return { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) }; };
      if (String(k).startsWith('create')) return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => { t[k] = v; return true; },
  });
};
const element = () => ({ style: {}, width: 1, height: 1, getContext: ctx2d, addEventListener() {}, removeEventListener() {}, setAttribute() {}, appendChild() {} });
globalThis.document ??= { createElement: element, createElementNS: element, addEventListener() {}, getElementById: () => null, body: element() };
globalThis.self ??= globalThis;
globalThis.Path2D ??= class {};
globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
globalThis.ProgressEvent ??= class { constructor(type, o) { Object.assign(this, { type }, o); } };
const netFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  const s = String(u?.url ?? u);
  if (!s.startsWith('/')) return /^(blob|data):/.test(s) ? netFetch(u, o) : new Response('', { status: 404 });
  const f = new URL('public' + s.split('?')[0], ROOT);
  if (!existsSync(f)) return new Response('', { status: 404 });
  return new Response(o?.method === 'HEAD' ? null : readFileSync(f), { status: 200, headers: { 'content-type': s.endsWith('.json') ? 'application/json' : 'application/octet-stream' } });
};
globalThis.Request = class { constructor(url) { this.url = url; } };       // three's FileLoader makes one; a bare path is no URL to node

const src = (p) => import(new URL('src/' + p, ROOT));
const THREE = await import('three');
const { District } = await src('world/district.js');
const { DistrictWorld } = await src('world/districtWorld.js');
const { COMPACT_POLY, RACEWAY_POLY, makePlayArea } = await src('world/playArea.js');
const { useDistrict, groundHeightAt } = await src('world/metrics.js');
const { createAssets } = await src('world/assets.js');
const { Landmarks } = await src('world/landmarks.js');
const { Showroom } = await src('world/showroom.js');
const { MilitaryBase } = await src('world/militaryBase.js');
const { Stores } = await src('world/stores.js');
const { TokyoRail } = await src('world/tokyoRail.js');
const { railHoles } = await src('world/railPlan.js');
const { railRoute, sandsPoly, trenchHole } = await src('world/railRoute.js');
const { registerRaceTrackPhysics } = await src('world/raceTrack.js');
const { Debris } = await src('world/breakables.js');
const { loadTerraces } = await src('world/terraceModels.js');
const { loadTokyoTowers } = await src('world/tokyoTowers.js');
const { loadIndustrial } = await src('world/industrialYard.js');
const { CATALOGUE } = await src('game/garage.js');
const { sedans } = await src('vehicle/sedans.js');

/** The manifest with a one-triangle stand-in for every mesh. */
async function propCatalogue() {
  const { Catalogue } = await src('world/catalogue.js');
  const c = new Catalogue(), m = JSON.parse(readFileSync(new URL('public/models/manifest.json', ROOT)));
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  for (const k of ['normal', 'uv']) geometry.setAttribute(k, new THREE.BufferAttribute(new Float32Array(k === 'uv' ? 6 : 9), k === 'uv' ? 2 : 3));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  const material = new THREE.MeshBasicMaterial();
  c.manifest = m;
  for (const [k, def] of Object.entries(m.assets)) c.assets.set(k, { def, lods: [] });
  c.fetchLevel = async () => [{ geometry, material }];
  c.fetchAsset = async () => [[{ geometry, material }]];
  return c;
}

/**
 * Build it. `full`: the whole bay (?fullmap, and what a hosted edition plays);
 * else the compact city. `onChunk(key, group, world)` sees each chunk's drawn
 * meshes before they are thrown away.
 */
export async function buildCity({ full = false, onChunk = null, quiet = true, hosted = false, near = null } = {})      /* hosted: the landmarks the public edition has; near: (x, z) => only these blocks */ {
  const say = { info: console.info, warn: console.warn };
  if (quiet) { console.info = () => {}; console.warn = () => {}; }
  try {
    const data = JSON.parse(readFileSync(new URL('public/halstead-bay.district.json', ROOT)));
    const district = new District(data, { play: full ? null : COMPACT_POLY });
    registerRaceTrackPhysics(district);
    useDistrict(district);
    const route = railRoute(district);
    district.railHoles = [...railHoles(district), ...(route ? [trenchHole(route)] : [])];
    if (route && district.wall) { district.railEnd = sandsPoly(route); district.wall = makePlayArea([COMPACT_POLY, RACEWAY_POLY, district.railEnd]); }
    await Promise.all([loadTerraces(), loadTokyoTowers(), loadIndustrial()]);
    const scene = new THREE.Scene(), assets = createAssets(), catalogue = await propCatalogue();
    let rail = null;
    const world = new DistrictWorld(scene, assets, district, { day: true, catalogue,
      keep: near ?? (district.wall ? (x, z) => district.wall.probe(x, z).d < 128 || !!rail?.nearLine(x, z, 140) : null) });
    await 0; await 0;
    const landmarks = new Landmarks(scene, district, world, { bridgeOnly: hosted });
    const showroom = new Showroom(scene, district, world, CATALOGUE.filter((c) => c.file in sedans));
    const base = new MilitaryBase(scene, district, world);
    const stores = new Stores(scene, district, world);
    rail = new TokyoRail({ add() {} }, district, world);
    /* main.js builds DistrictWorld before the rail exists, so its kept cells are
       asked for without `rail` there too: nearLine only counts once it is set. */
    const debris = new Debris(scene);
    debris.catalogue = catalogue;
    world.onBreakables = (k, tracked, solids, pools) => debris.registerChunk(k, tracked, solids, pools);
    /* Every cell that would ever stream, one after another. */
    const cells = world.keptCells ? [...world.keptCells] : [];
    if (!cells.length) for (let x = -1; x <= 17; x++) for (let z = -1; z <= 12; z++) cells.push(`${x},${z}`);
    const [kx, kz] = cells.reduce(([a, b], k) => { const [x, z] = k.split(',').map(Number); return [a + x, b + z]; }, [0, 0]).map((v) => Math.round(v / cells.length));
    world.radius = 40; world.primed = true;
    const seen = new Set(); let idle = 0;
    while (idle < 3) {
      world.update((kx + 0.5) * 256, (kz + 0.5) * 256);
      for (const [k, g] of world.chunks) {
        if (seen.has(k)) continue;
        seen.add(k);
        onChunk?.(k, g, world);
        g.clear(); world.propGroups.delete(k); world.facadeGroups.delete(k); world.parkedLod.delete(k); world.regentMeshes.delete(k); world.forest.cells?.delete(k);
      }
      idle = world.building || world.queue.length ? 0 : idle + 1;
    }
    for (let was = -1; was !== debris.byChunk.size;) { was = debris.byChunk.size; await new Promise((r) => setTimeout(r, 60)); }     // the props land a few tasks after their chunk
    scene.clear();
    return { THREE, district, world, landmarks, showroom, base, stores, rail, debris, scene, groundHeightAt };
  } finally { Object.assign(console, say); }
}
