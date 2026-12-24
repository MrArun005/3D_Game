import { onceOnly } from '../core/letGo.js';
import { Things, boxesOf, carSolid, CAR } from './footThings.js';
import { useCityAttributes } from '../core/cityInstances.js';
import { trackDraws, forgetDraws } from '../core/drawRecords.js';
import { BlockRetirement, leadCell, streamPlan, retainAxis } from './streamPlan.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { step as tslStep, abs as tslAbs, float as tslFloat, normalLocal } from 'three/tsl';
import { InstanceBatch } from './catalogue.js';
import { inBuilding, tokyoSlide } from './frontage.js';
import { faceRotation } from './tokyoPlan.js';
import { buildLaneHouse, buildLanes, buildKerbside, localBlind, stripBlind, dressBare } from './tokyoLane.js';
import { Forest } from './forest.js';
import { dressChunk, dressRoofs, dressFacades, place as placeAsset, farLampHeads } from './dressing.js';
import { KERB_H, roadDepth } from './metrics.js';
import { ARCH, TOWER, MID, LOFT, PODIUM, DECK } from './facades.js';
import { mulberry32 } from '../core/rng.js';
import { SHADOW_FAR_LAYER, SHADOW_ONLY_LAYER } from '../core/renderer.js';
import { KIT_DISTRICT, pickKitModel } from './kitBuildings.js';
import { PAINT_COLOURS } from '../vehicle/config.js';
import { kerbFleet, NearKerb } from './kerbFleet.js';
import { signalState, LAMP_COLOURS } from './signals.js';
import { BREAK_CLASS } from './breakables.js';
import { ZEBRA_DEPTH, junctionHalves } from '../game/traffic.js';
import { buildTokyoBuilding, frontRotation, tokyoFacadeMaterial, ensureSurf, buildTokyoStreet, wireMaterial, buildShrine } from './tokyo.js';
import { buildTokyoLot } from './tokyoTypes.js';
import { loadTokyoTowers, towerFor } from './tokyoTowers.js';
import { loadTerraces, terraceFor, TERRACES } from './terraceModels.js';
import { loadIndustrial, industrialYard, INDUSTRIAL } from './industrialYard.js';
import { boardCell, tokyoBoardMesh } from './tokyoSigns.js';
import { buildDecals, decalMaterial, decalGeometry } from './decals.js';
import { buildGlare, setGlareRing, setGlareClip } from './glare.js';
import { keptCellSet, wallProps, ringHides, segmentSplit, segmentShares, pieceHas } from './playArea.js';
import { buildSpan, builtElsewhere, signatureBridge, deckProfile, profileAt } from './spans.js';
import { buildQuay } from './waterEdge.js';
import { skirtFoot } from './district.js';
import { treeColour, BARK } from './foliage.js';
import { wallTint } from './wallPalette.js';
import { styleFor, buildArt, artMaterial, ART_CAP } from './artBuildings.js';
import { regentChunk, regentEnabled, regentPlan } from './regent.js';

/**
 * Halstead Bay in three dimensions.
 *
 * The planner exports centrelines and footprints; the volume is built here.
 * Streaming works in 256m chunks: a chunk owns the road quads whose segments
 * fall inside it and the blocks whose centre does, so nothing is built twice
 * and a chunk can be thrown away without consulting its neighbours.
 */
const CHUNK = 256;
const LOG_SLICES = typeof location !== 'undefined' && new URLSearchParams(location.search).has('slices');
const BUILD_MS = 2.0;      // 2.0ms budget prevents micro-stutters and drops below 60fps
const ck = (ix, iz) => `${ix},${iz}`;

/* The file carries footprints, not heights — the 2D planner has no opinion on
   how tall anything is. Heights are derived here, deterministically from the
   footprint's own position, so every load agrees without storing 2,598 numbers. */
const HEIGHT = {
  tower: [34, 78], mid: [16, 30], row: [8, 13],
  yard: [7, 11], lot: [0, 0], park: [0, 0], vacant: [0, 0],
};
/* Downtown towers should tower. The block type says what KIND of thing stands
   here; the district says how hard the land is working. */
const DISTRICT_SCALE = {
  KINGSWAY: 1.7, NORTHLINE: 0.8, STEELGATE: 0.9, 'HARBOUR POINT': 0.85,
  'OLD QUARTER': 0.8, 'VELLERY ROW': 1.0, ASHMOOR: 0.85,
  'MARROW HILL': 0.8, 'THE FLATS': 0.95, 'GREENFELL PARK': 0.6,
  /* 1.15 made Little Tokyo a low-rise: `row` blocks came out 9-15 m (three
     storeys) and `mid` 18-35 m, against a 34 m carriageway. That is a
     boulevard with shops on it, not Shibuya. The reference frames are a
     continuous 10-20 storey wall either side of the street, so the land here
     has to work at least as hard as Kingsway's 1.7. tokyo.js caps the result
     (13 storeys on a wide footprint, 20 otherwise, 26 on a landmark), so this
     raises the floor of the street without letting a single slab run away. */
  'LITTLE TOKYO': 2.2,
};
const hash = (x, z) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

let REGENT_PROXY = null;
/** The Regent shadow proxies' material: they are only ever drawn by the far shadow cascades (layer SHADOW_FAR_LAYER alone). */
const regentProxyMaterial = () => (REGENT_PROXY ??= new THREE.MeshBasicNodeMaterial({ color: 0x808080 }));

/**
 * The tallest roofs within `radius` of a point, in world space, from the same
 * formula the massing uses -- so a sign placed here lands on a roof that exists.
 * Each: { x, z, h, w, d, angle } (centre, height, footprint, block yaw).
 */
/** How tall a footprint is built: a set piece's own height, the plan's (world/tokyoPlan.js), or the block type's range by district. */
export function plotHeight(bl, g, range, scale) {
  return g.heroH ?? Math.min(g.capH ?? Infinity, g.planH ?? (range[0] + hash(g.x + bl.x, g.y + bl.y) * (range[1] - range[0])) * scale);
}
export function roofsNear(district, x, z, radius, n = 6) {
  const out = [];
  for (const bl of district.data.blocks) {
    if (Math.hypot(bl.x - x, bl.y - z) > radius) continue;
    const range = HEIGHT[bl.type];
    if (!range || range[1] === 0) continue;
    const scale = DISTRICT_SCALE[bl.district] ?? 1;
    const ca = Math.cos(bl.angle), sa = Math.sin(bl.angle);
    for (const g of district.buildingsOf(bl.id)) {
      if (g.hero) continue;   // a Shibuya set piece is not the formula height, and its roof is taken (screens, boards)
      const h = plotHeight(bl, g, range, scale);
      const lx = g.x + g.w / 2, lz = g.y + g.d / 2;
      out.push({ x: bl.x + lx * ca - lz * sa, z: bl.y + lx * sa + lz * ca, h, w: g.w, d: g.d, angle: bl.angle });
    }
  }
  return out.sort((p, q) => q.h - p.h).slice(0, n);
}
const ARCHETYPE = { tower: TOWER, mid: MID, row: LOFT, yard: DECK, lot: PODIUM };
/* Each district builds differently, not just taller or shorter. `forms` are
   the massing shapes #massing may choose (weights), `style` biases the facade
   kit (dressing.js styleFor). KINGSWAY: podium-and-tower glass; OLD QUARTER
   and VELLERY ROW: narrow period blocks with wings; STEELGATE and the yards:
   long sheds; THE FLATS: stepped residential terraces; NORTHLINE and
   GREENFELL: low suburban rows. Same seed, same city -- these only weight
   the hashed choice. */
/* 2026-09-08: two new forms. 'gable' -- a pitched roof on a low building
   (the suburbs and the period rows had flat slabs everywhere, the single
   loudest "offices, not houses" tell); 'bays' -- full-height projecting bays
   on a period mid-rise, the relief a Victorian terrace is made of. Both fall
   through to the box forms when the footprint does not suit them. */
const DISTRICT_FORM = {
  KINGSWAY:        { forms: { podium: 0.45, setback: 0.35, slab: 0.2 }, style: 'modern' },
  NORTHLINE:       { forms: { gable: 0.45, slab: 0.25, wing: 0.2, terrace: 0.1 }, style: 'period' },
  STEELGATE:       { forms: { shed: 0.55, slab: 0.3, wing: 0.15 }, style: 'industrial' },
  'HARBOUR POINT': { forms: { shed: 0.4, slab: 0.35, wing: 0.25 }, style: 'industrial' },
  'OLD QUARTER':   { forms: { wing: 0.3, bays: 0.3, gable: 0.2, slab: 0.2 }, style: 'period' },
  'VELLERY ROW':   { forms: { bays: 0.35, wing: 0.3, slab: 0.2, setback: 0.15 }, style: 'period' },
  ASHMOOR:         { forms: { slab: 0.3, wing: 0.3, gable: 0.2, bays: 0.2 }, style: 'period' },
  'MARROW HILL':   { forms: { gable: 0.35, terrace: 0.3, slab: 0.2, wing: 0.15 }, style: 'period' },
  'THE FLATS':     { forms: { terrace: 0.4, bays: 0.3, slab: 0.15, setback: 0.15 }, style: 'modern' },
  'GREENFELL PARK': { forms: { gable: 0.55, slab: 0.25, wing: 0.2 }, style: 'period' },
  'LITTLE TOKYO':   { forms: { tokyo_walkup: 0.55, setback: 0.25, slab: 0.20 }, style: 'tokyo' },
};
const pickForm = (forms, r) => { let acc = 0; for (const [k, w] of Object.entries(forms)) { acc += w; if (r < acc) return k; } return 'slab'; };
/* Leaf colours moved to world/foliage.js (LEAF_OF, treeColour): per species AND
   per tree, since the leaf material only shades and the instance colour is the hue. */

const GANTRIES = typeof location !== 'undefined' && new URLSearchParams(location.search).has('gantries');
/* Scratch for the gantry's non-uniform placement matrix. Module scope so the
   signals pass does not allocate four objects per junction. */
const _gv = new THREE.Vector3(), _gq = new THREE.Quaternion();
const _ge = new THREE.Euler(), _gs = new THREE.Vector3();

/** A block's distant slab as rectangles { x, z, w, d }: whole, or in up to four pieces round the metro stairs. Pure. */
export function slabPieces(bl, holes) {
  const c = Math.cos(bl.angle), s = Math.sin(bl.angle), W = bl.w / 2, H = bl.h / 2;
  let rects = [[-W, -H, W, H]];
  for (const h of holes ?? []) {
    const dx = h.x - bl.x, dz = h.z - bl.y, u = dx * c + dz * s, v = dz * c - dx * s, a = h.angle - bl.angle, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a));
    const hu = h.hw * ca + h.hd * sa, hv = h.hw * sa + h.hd * ca, A = u - hu, B = v - hv, C = u + hu, E = v + hv;
    rects = rects.flatMap(([x0, y0, x1, y1]) => {
      if (C <= x0 || A >= x1 || E <= y0 || B >= y1) return [[x0, y0, x1, y1]];
      const p = Math.max(y0, B), q = Math.min(y1, E);
      return [[x0, y0, x1, p], [x0, q, x1, y1], [x0, p, Math.max(x0, A), q], [Math.min(x1, C), p, x1, q]].filter(([m, n, o, r]) => o - m > 0.01 && r - n > 0.01);
    });
  }
  return rects.map(([x0, y0, x1, y1]) => { const m = (x0 + x1) / 2, n = (y0 + y1) / 2; return { x: bl.x + m * c - n * s, z: bl.y + m * s + n * c, w: x1 - x0, d: y1 - y0 }; });
}

/**
 * A solid drawn in from any side that stands on tarmac, a metre at a time: two
 * Harbour Point yards are plotted over a street, and the street must stay open.
 */
export function offTheRoad(b, depth, most = 45) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle), o = { ...b };
  const onRoad = (u, v) => depth(o.x + u * c - v * s, o.z + u * s + v * c) < -0.5;
  for (const [along, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) for (let cut = 0; cut < most; cut++) {
    const end = along ? o.hd : o.hw, side = along ? o.hw : o.hd; let hit = false;
    for (let t = -side + 0.5; t < side && !hit; t += 1) hit = along ? onRoad(t, sign * end) : onRoad(sign * end, t);
    if (!hit || end < 8) break;
    if (along) { o.hd -= 0.5; o.x += sign * 0.5 * s; o.z -= sign * 0.5 * c; } else { o.hw -= 0.5; o.x -= sign * 0.5 * c; o.z -= sign * 0.5 * s; }
  }
  return o;
}

export class DistrictWorld {
  constructor(scene, assets, district, opts = {}) {
    this.scene = scene;
    this.assets = assets;
    this.district = district;
    this.pack = opts.pack;
    this.retirement = new BlockRetirement();
    this.retired = [];
    this.cityInstances = opts.cityInstances;
    if (opts.renderer) trackDraws(opts.renderer);
    this.forest = new Forest(scene,assets.geo.species,this.cityInstances);
    this.chunks = new Map();
    /* Arun's authored neon towers, baked once and merged into each Tokyo chunk
       mesh. Async: chunks build from frame one, so until this lands every
       footprint falls through to a generated building, and Tokyo chunks built
       before it are not rebuilt -- the towers simply appear on whatever streams
       in afterwards, which at boot is everything past the spawn ring. */
    this.towers = null;
    loadTokyoTowers().then((t) => { this.towers = t.length ? t : null; })
      .catch((e) => console.warn('tokyo towers:', e?.message ?? e));
    /* Arun's terraces, for the three districts whose brief the procedural
       styles never matched (see terraceModels.js). Async like the towers:
       until it lands those plots build as they always did. */
    this.terraces = null;
    /* THE COMPACT CITY (2026-09-23, world/playArea.js). `opts.keep` is a
       predicate (x, z) => bool: only the 256 m cells it accepts (centre or a
       corner, the #cellTouches sample) are ever built -- the city plus a 128 m
       margin, 50 of the map's 204 cells (73 with the raceway island). Unlike
       `only`, the far-city LOD is still built whole: it is the view across the
       river, and #cullFar / the far glare keep their stand-ins up wherever a
       cell will never be built, so the edge of the detail ring has no holes.
       `opts.liftClip` () => bool lifts the clip while it answers true (photo
       mode flies the camera anywhere; main passes `photo.on`). */
    this.keep = typeof opts.keep === 'function' ? opts.keep : null;
    this.keptCells = this.keep ? keptCellSet(this.keep, district.bounds, CHUNK) : null;
    this.liftClip = typeof opts.liftClip === 'function' ? opts.liftClip : null;
    this.clipLifted = false;
    /* The terraces are for Marrow Hill, Ashmoor and Vellery Row: fetched only
       if a block of theirs stands in a cell that will be built, or on the
       first lift of the clip (photo mode). None of the three is INSIDE the
       compact city, but four Vellery Row blocks stand in its SW margin cells,
       so today they still load -- a built chunk looks the same in either map;
       the gate pays off for any tighter clip. */
    this.terracesAsked = false;
    if (!this.keptCells || district.blocks.some((b) => TERRACES[b.district] && this.#cellKept(b.x, b.y))) this.#loadTerraces();
    /* The five industrial modules. Steelgate, Northline and Harbour Point were
       building on 15-16% of their plots because warehouse caps at 44x40 m and
       those yards run to 197x101; these lay a whole compound out instead. */
    this.industrial = null;
    loadIndustrial().then((m) => { this.industrial = m.size ? m : null; })
      .catch((e) => console.warn('industrial:', e?.message ?? e));
    // solid parked cars, kept per chunk so collision only ever asks about the
    // ones nearby. The old City had this; the district world shipped without
    // it, which is why kerbside cars went back to being scenery you drive
    // through.
    this.parkedByChunk = new Map();
    /* Signal heads, per chunk. The traffic has been obeying lights at every
       cross and tee since it moved onto the graph -- there was simply nothing
       to see, so a queue of stopped cars looked like a jam rather than a red. */
    this.signalsByChunk = new Map();
    /* Real building footprints, per chunk. Collision used to be "anything
       more than a pavement's width past the kerb is a wall", which was true
       of the 130m procedural grid and true of nothing in Halstead Bay: its
       roads run 14m to 44m wide and its blocks are set back irregularly, so
       that rule put invisible walls across car parks and left half the
       facades passable. */
    this.solidsByChunk = new Map();
    this.sigPlaced = new Map();
    this.things = new Things();              // benches, fences, bins: what stops a walker (footThings.js)
    this.poolsByChunk = new Map();
    this.queue = [];          // chunks waiting to be built
    this.pending = new Set(); // ...and their keys, so we never queue twice
    this.primed = false;
    /* The authored asset catalogue. Optional on purpose: if the manifest or
       the texture library fails to load, the city falls back to the procedural
       props it shipped with rather than appearing empty. */
    this.catalogue = opts.catalogue ?? null;
    // city-wide BatchedMesh per material (catalogue.js) -- the draw-call fix of 2026-09-02
    if (this.catalogue?.multiDraw) this.catalogue.attach(scene);
    this.propGroups = new Map();
    this.headsByChunk = new Map();
    this.heroLightsByChunk = new Map();
    this.gantryArmByNode = new Map();   // node id -> the edge index that carries its gantry
    this.nodeDegreeById = new Map();    // node id -> how many roads meet there   // chunk key -> [{x,y,z,colour,intensity,range}] block hero lights (game/lighting.js)     // chunk key -> [{x,y,z}] lamp heads (night light pool)
    this.facadeGroups = new Map();
    this.regentMeshes = new Map();     // chunk key -> { mesh, proxy }: the Regent street wall, OUTSIDE the chunk bundle so three culls it by frustum (see the build step)
    this.nearKerb = new NearKerb(this, scene);
    this.parkedLod = new Map();        // chunk key -> { near, far, byBody } parked-car LOD sets (#cullFar swaps them; #buildSteps sets, releaseChunk deletes). Dropped by the lite/radius constructor edit in 22c1c0c and every chunk build died on .set -- keep it.
    this.isLite = !!opts.lite;
    this.propRadius = opts.lite ? 1 : (opts.propRadius ?? 2);
    /* The WHOLE road graph, always. In the compact city (world/playArea.js)
       district.graph is the clipped gameplay graph; kerbs, markings, signals
       and gantries are drawn from fullGraph, or the inside half of every exit
       edge -- and the outside streets in the edge chunks -- lose them. */
    this.graph = district.fullGraph ?? district.graph;
    this.nodeById = new Map(this.graph.nodes.map((n) => [n.id, n]));
    this.radius = opts.lite ? 1 : (opts.radius ?? 2);   // 3x3 in LITE (9 chunks = 768m) or 5x5 in FULL (25 chunks = 1.28km)

    /* RACE MODE (2026-09-16): `opts.only` is a predicate (x, z) => bool. When
       it is set, a chunk is built only if its 256 m cell touches the area the
       predicate accepts, and the far-city LOD is not built at all. The
       raceway sits in the bay with the whole city behind it; layered on top of
       normal streaming, a race carried every stutter the city has -- chunks
       streaming in, the far grid flickering at the horizon, 36 civilian cars
       -- for scenery the driver never looks at. "We can have a separate run
       for this, so no unnecessary glitch or load on the race." This is that
       run. DistrictWorld still exists, so the sixteen `world.*` call sites in
       main.js keep working; they just have nothing to return. */
    this.only = typeof opts.only === 'function' ? opts.only : null;

    /* Bucket road segments, edges and blocks into chunks once -- BEFORE the
       far city, which keys its stand-ins' and far glare's "will a chunk
       replace this?" by these same owners (compact city, #buildFarCity). */
    this.segByChunk = new Map();
    /* A segment is built whole by its midpoint's chunk. In the compact city a
       long one whose midpoint cell is never built is SPLIT (playArea.js
       segmentSplit): its stretch in kept cells goes to the kept cell covering
       most of it, the rest stays with the midpoint (photo mode only) -- 17 of
       them ran into the city for 30-175 m with no near road, lamp or kerb
       furniture. `segPieces` holds `${chunk}|${index}` -> [[lo, hi), ...]
       metres along the segment for every split share (absent = whole), and
       `segSplit[i]` the split itself (the far glare reads it). Measured: 49
       split, 1,408 m of road inside the wall built again; the kept stretches
       are 9.8 km in all, within 4 m of the kept cells, +415 kerbside props
       over 21 edge chunks (worst chunk +101). */
    this.segPieces = new Map();
    this.segSplit = district.segments.map((s) => segmentSplit(s, this.keptCells, CHUNK));
    const bucketSeg = (k, i, pieces) => {
      (this.segByChunk.get(k) ?? this.segByChunk.set(k, []).get(k)).push(i);
      if (pieces) this.segPieces.set(`${k}|${i}`, pieces);
    };
    district.segments.forEach((s, i) => {
      const sp = this.segSplit[i], shares = segmentShares(s, this.keptCells, sp, CHUNK);
      if (shares) { for (const [key, pieces] of shares) bucketSeg(key, i, pieces); if (sp?.rest.length) bucketSeg(sp.mid, i, sp.rest); return; }      // a long street: every cell lays its own stretch
      if (!sp) { bucketSeg(ck(Math.floor((s.ax + s.bx) / 2 / CHUNK), Math.floor((s.az + s.bz) / 2 / CHUNK)), i, null); return; }
      bucketSeg(sp.key, i, [[sp.lo, sp.hi]]);
      if (sp.rest.length) bucketSeg(sp.mid, i, sp.rest);
    });
    /* What stands under and beside a deck (world/spans.js) is built by EVERY
       chunk the road runs through, each its own stretch (2026-12-22). It was
       built by the owner alone and clipped to the owner's square, so a bridge
       outside the middle cell of a long street had no parapet and no columns. */
    this.spanByChunk = new Map();
    district.segments.forEach((s, i) => {
      const x0 = Math.min(s.ax, s.bx) - s.half, x1 = Math.max(s.ax, s.bx) + s.half, z0 = Math.min(s.az, s.bz) - s.half, z1 = Math.max(s.az, s.bz) + s.half;
      const maybe = (district.isRacewayLand?.(s.bx, s.bz) ?? false) || (district.isRacewayLand?.(s.ax, s.az) ?? false) || district.spans.some((q) => q.minX < x1 && q.maxX > x0 && q.minZ < z1 && q.maxZ > z0);      // only then is its profile worth walking
      if (builtElsewhere(s, district) || !((maybe && deckProfile(district, s).peak > 0.12) || district.wetRuns?.(s).length)) return;
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az), on = new Set();
      for (let t = 0; ; t = Math.min(L, t + 4)) { on.add(ck(Math.floor((s.ax + ((s.bx - s.ax) * t) / L) / CHUNK), Math.floor((s.az + ((s.bz - s.az) * t) / L) / CHUNK))); if (t >= L) break; }
      for (const k of on) (this.spanByChunk.get(k) ?? this.spanByChunk.set(k, []).get(k)).push(i);
    });

    /* Kerbs and markings are built from graph EDGES, not road segments: an
       edge runs junction to junction, so it knows where to stop painting. A
       segment is just a polyline vertex pair and has no idea a crossroads is
       halfway along it. Edges are short enough that the compact clip loses
       none: every edge with a point inside the wall is owned by a kept cell
       (test/compactStreaming.test.js). */
    this.edgeByChunk = new Map();
    this.graph.edges.forEach((e, i) => {
      const p = e.points[Math.floor(e.points.length / 2)];
      const k = ck(Math.floor(p[0] / CHUNK), Math.floor(p[1] / CHUNK));
      (this.edgeByChunk.get(k) ?? this.edgeByChunk.set(k, []).get(k)).push(i);
    });

    this.blkByChunk = new Map();
    district.blocks.forEach((bl) => {
      const k = ck(Math.floor(bl.x / CHUNK), Math.floor(bl.y / CHUNK));
      (this.blkByChunk.get(k) ?? this.blkByChunk.set(k, []).get(k)).push(bl);
    });

    if (!this.only) this.#buildFarCity(opts.day);

    /* The compact city's edge, dressed (world/playArea.js wallProps): jersey
       barriers across every road and deck that leaves the city, timber
       hoarding across open ground -- 636 + 532 authored props on 21 chunks,
       walked once here (~37 ms cold in node, behind the loading screen) and
       bucketed like segByChunk; #buildSteps drops each chunk's share into its
       own dressing batch, so they merge into materials that chunk already
       draws. `opts.wallProps === false` leaves the edge bare. */
    this.wallByChunk = null;
    if (district.play && this.catalogue && opts.wallProps !== false) {
      this.wallByChunk = new Map();
      for (const p of wallProps(district, district.play)) {
        const k = ck(Math.floor(p.x / CHUNK), Math.floor(p.z / CHUNK));
        (this.wallByChunk.get(k) ?? this.wallByChunk.set(k, []).get(k)).push(p);
      }
    }
  }

  /** Fetch the authored terraces, once (see the constructor for when). */
  #loadTerraces() {
    if (this.terracesAsked) return;
    this.terracesAsked = true;
    loadTerraces().then((m) => { this.terraces = m.size ? m : null; })
      .catch((e) => console.warn('terraces:', e?.message ?? e));
  }

  /** Will the chunk under (x, z) ever be built? Always, without a keep predicate. */
  #cellKept(x, z) {
    return !this.keptCells || this.keptCells.has(ck(Math.floor(x / CHUNK), Math.floor(z / CHUNK)));
  }

  /**
   * The whole 4200x3000m map as five draw calls.
   *
   * Clear daylight sees to the mountains, and a detail radius of 1.2km left
   * the city as an island on an empty plain with a hard edge that slid around
   * as chunks streamed. So every road and every building in the file is also
   * drawn once, cheaply, for the whole map. The detailed chunks sit on top:
   * the far copies are deliberately a little shorter and a little narrower so
   * they can never fight the real geometry for the same pixel.
   */
  /** How many roads meet at `nodeId`. Cached: a scan per approach is not free. */
  /**
   * Which country's paint a road wears: 'london' beside the Regent frontages
   * (they stand in the grid round Little Tokyo, whose district label they
   * share) or in the Old Quarter, 'tokyo' in the rest of Little Tokyo, else
   * null. From the edge's midpoint; the Regent cells are 32 m squares within
   * 40 m of a building, built once.
   */
  #paintStyle(e) {
    const pts = e.points, m = pts[Math.floor(pts.length / 2)], q = pts[Math.max(0, Math.floor(pts.length / 2) - 1)];
    const mx = (m[0] + q[0]) / 2, mz = (m[1] + q[1]) / 2;
    if (!this.londonCells) {
      this.londonCells = new Set();
      if (regentEnabled()) for (const b of regentPlan(this.district).buildings) {
        for (let x = b.cx - 40; x <= b.cx + 40; x += 16) for (let z = b.cz - 40; z <= b.cz + 40; z += 16) this.londonCells.add(Math.floor(x / 32) * 4096 + Math.floor(z / 32));
      }
    }
    if (this.londonCells.has(Math.floor(mx / 32) * 4096 + Math.floor(mz / 32))) return 'london';
    const dn = this.district.districtAt?.(mx, mz);
    return dn === 'OLD QUARTER' ? 'london' : dn === 'LITTLE TOKYO' ? 'tokyo' : null;
  }

  #nodeDegree(nodeId) {
    let n = this.nodeDegreeById.get(nodeId);
    if (n !== undefined) return n;
    n = 0;
    for (const e of this.graph.edges) if (e.a === nodeId || e.b === nodeId) n++;
    this.nodeDegreeById.set(nodeId, n);
    return n;
  }

  /** The one approach at `nodeId` that may carry an overhead sign gantry. */
  #gantryArm(nodeId) {
    let arm = this.gantryArmByNode.get(nodeId);
    if (arm !== undefined) return arm;
    arm = -1;
    const edges = this.graph.edges;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if ((e.a !== nodeId && e.b !== nodeId) || e.width <= 26) continue;
      if (arm < 0 || i < arm) arm = i;
    }
    this.gantryArmByNode.set(nodeId, arm);
    return arm;
  }

  /** Does this 256 m chunk cell touch the `only` area? Centre and four corners. */
  #cellTouches(cx, cz) {
    const x0 = cx * CHUNK, z0 = cz * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK;
    const f = this.only;
    return f(x0 + CHUNK / 2, z0 + CHUNK / 2) || f(x0, z0) || f(x1, z0) || f(x0, z1) || f(x1, z1);
  }

  #buildFarCity(day) {
    const D = this.district;
    const far = new THREE.Group();

    /* The far roads wear the SAME tarmac as the near ones.
       They were a flat Lambert grey with no UVs, so the moment a chunk
       streamed out the road lost its grain, its tone and its normal map and
       became a paint band -- a visible cliff in every establishing shot.
       Same material, same 18.4m tile in metres, and the join disappears; the
       markings alone are absent out there, and at that range they are
       sub-pixel anyway. */
    const pos = [], uvs = [], lanes = [];
    for (const s of D.segments) {
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const L = Math.hypot(dx, dz) || 1;
      const nx = (-dz / L) * s.half, nz = (dx / L) * s.half;
      pos.push(
        s.ax + nx, 0, s.az + nz, s.bx + nx, 0, s.bz + nz, s.bx - nx, 0, s.bz - nz,
        s.ax + nx, 0, s.az + nz, s.bx - nx, 0, s.bz - nz, s.ax - nx, 0, s.az - nz,
      );
      const v = L / 18.4, u = (s.half * 2) / 18.4;
      uvs.push(0, 0, v, 0, v, u, 0, 0, v, u, 0, u);
      const h = s.half;
      lanes.push(0, h, 0, h, 1, h, 0, h, 1, h, 1, h);   // aLane: across 0..1, half-width (assets.js tarmac wear)
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    rg.setAttribute('normal', new THREE.BufferAttribute(
      new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    rg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    rg.setAttribute('aLane', new THREE.BufferAttribute(new Float32Array(lanes), 2));
    const farTarmac = this.assets.mat.tarmac.clone();
    farTarmac.polygonOffset = true;
    farTarmac.polygonOffsetFactor = 4;
    farTarmac.polygonOffsetUnits = 4;
    const roads = new THREE.Mesh(rg, farTarmac);
    roads.position.y = -0.08;               // sits clearly below near tarmac with positive polygonOffset so real roads always cleanly win
    roads.frustumCulled = false;
    /* The far city RECEIVES the sun's shadow (2026-09-08). Photo presets that
       stand outside the loaded ring (docks, beach, aerial) see only these
       meshes as ground, and until now nothing there could take a shadow --
       which is what the "no far-cascade shadow lands" hunt was looking at. */
    roads.receiveShadow = true;
    far.add(roads);

    const slabs = [], solids = [], uvScale = [], farWall = [];
    /* Compact city: will the chunk that builds this stand-in's REAL building
       ever build? That is the chunk of its BLOCK's centre (blkByChunk), not of
       the stand-in's own centre -- at the clip's edge the two differ (17 hidden
       over nothing, 18 drawn through their building, keyed by position). */
    const kept = [];
    const c = new THREE.Color();
    for (const bl of D.blocks) {
      for (const q of slabPieces(bl, D.railHoles)) slabs.push(mat4(q.x, 0, q.z, bl.angle, q.w, KERB_H * 0.9, q.d));
      const range = HEIGHT[bl.type];
      if (!range || !range[1]) continue;
      const blockKept = this.#cellKept(bl.x, bl.y);
      const scale = DISTRICT_SCALE[bl.district] ?? 1;
      const ca = Math.cos(bl.angle), sa = Math.sin(bl.angle);
      /* The stand-in wears the same tiled facade as the near building, so it
         needs the same per-instance UV scale: tiles across = width / tile
         width, tiles up = height / (floors * storey). The near massing does
         exactly this per stage in #massing; a stand-in is one stage. */
      const spec = ARCH[ARCHETYPE[bl.type]] ?? ARCH[MID];
      const tileW = spec.wide, tileH = spec.floors * spec.storey;
      for (const g of D.buildingsOf(bl.id)) {
        // a Shibuya set piece's stand-in is its own height (district.js heroH), not the formula's 100 m tower
        const h = plotHeight(bl, g, range, scale);
        const lx = g.x + g.w / 2, lz = g.y + g.d / 2;
        const w = Math.max(1, g.w - 0.3), hh = Math.max(1, h - 0.4);
        solids.push(mat4(bl.x + lx * ca - lz * sa, KERB_H,
                         bl.y + lx * sa + lz * ca, bl.angle,
                         w, hh, Math.max(1, g.d - 0.3)));
        uvScale.push(w / tileW, hh / tileH);
        const fx = bl.x + lx * ca - lz * sa, fz = bl.y + lx * sa + lz * ca;   // the near massing's own hash seeds, so the colour does not pop at the ring
        farWall.push(...wallTint(bl.district, hash(fx * 1.9, fz * 0.7), hash(fz * 2.3, fx * 0.4), 0.5));
        kept.push(blockKept);
      }
    }
    const box = this.assets.geo.box;
    const slabMesh = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({
      color: day ? 0x9d9a90 : 0x1b2027,
    }), slabs.length);
    slabs.forEach((m, i) => slabMesh.setMatrixAt(i, m));
    slabMesh.instanceMatrix.needsUpdate = true;
    slabMesh.frustumCulled = false;
    slabMesh.receiveShadow = true;
    far.add(slabMesh);

    /* Windows on the skyline.
       Flat PAL-grey Lambert boxes read as nothing against the ground: past two
       blocks the city looked like a plain of roads with three towers on it,
       although all 2,482 stand-ins were there. They now wear the near towers'
       own tiled facade material, driven by the same aUvScale attribute the
       near massing uses -- so from a rooftop the grid is buildings to the
       mountains, and at night they light up with the rest of the city. One
       material, one draw, and #cullFar's matrix bookkeeping is untouched. */
    const farGeo = box.clone();
    farGeo.userData = { ...farGeo.userData, owned: true };
    farGeo.setAttribute('aUvScale', new THREE.InstancedBufferAttribute(new Float32Array(uvScale), 2));
    farGeo.setAttribute('aWall', new THREE.InstancedBufferAttribute(new Float32Array(farWall), 4));   // the far city in its districts' colours too
    /* Their OWN copy of the tower facade (2026-09-23): the near material lit
       every window on the far boxes' ROOFS too (a box has a top face), so from
       any height at night the far city was a field of white slabs. The copy
       reads the same nodes (its emissive still follows the near material's
       night intensity through the pinned materialReference) with the glow cut
       on up- and down-facing faces and dimmed to 40% -- 2,482 boxes of lit
       windows at distance are a haze, not a light source. One draw, as before. */
    const nearFacade = this.assets.facades[TOWER][0];
    let farFacade = nearFacade;
    if (nearFacade.emissiveNode) {
      farFacade = nearFacade.clone();
      farFacade.name = `${nearFacade.name || 'facade'}_far`;
      farFacade.emissiveNode = nearFacade.emissiveNode.mul(tslStep(tslAbs(normalLocal.y), tslFloat(0.5))).mul(0.4);
    }
    const solidMesh = new THREE.InstancedMesh(farGeo, farFacade, solids.length);
    /* Where detail exists the far copy has to get out of the way: a stand-in
       box is full width to the top, so it burst out of every setback and
       crown as a pale cube sitting on the real building. */
    this.farSolids = solids;
    this.farAt = solids.map((m) => [m.elements[12], m.elements[14]]);
    // compact city: a stand-in whose block's chunk is never built stays up inside the ring (#cullFar)
    this.farKept = kept;
    this.farMesh = solidMesh;
    this.farHidden = new Set();
    solids.forEach((m, i) => solidMesh.setMatrixAt(i, m));
    solidMesh.instanceMatrix.needsUpdate = true;
    /* Skyline (item 5): every stand-in over 45m gets a mast and a red beacon,
       so the far city has a roofline and, at night, the blinking-red horizon
       every real city has. Two instanced draws for the whole map. */
    const tall = solids.filter((m) => m.elements[5] > 45);
    if (tall.length) {
      const masts = new THREE.InstancedMesh(box, this.assets.mat.pole, tall.length);
      const beacons = new THREE.InstancedMesh(this.assets.geo.lampCap, this.assets.mat.beacon, tall.length);
      tall.forEach((m, i) => {
        const e = m.elements, top = e[13] + e[5], mh = 6 + (e[5] % 7);
        masts.setMatrixAt(i, mat4(e[12], top + mh / 2, e[14], 0, 0.5, mh, 0.5));
        beacons.setMatrixAt(i, mat4(e[12], top + mh + 0.3, e[14], 0, 1.6, 1.6, 1.6));
      });
      masts.instanceMatrix.needsUpdate = beacons.instanceMatrix.needsUpdate = true;
      masts.frustumCulled = beacons.frustumCulled = false;
      far.add(masts, beacons);
      const at = new Int32Array(solids.length).fill(-1); tall.forEach((m, k) => { at[solids.indexOf(m)] = k; });      // a mast goes and comes back with its building (#cullFar)
      this.farMasts = { masts, beacons, at, m: masts.instanceMatrix.array.slice(), b: beacons.instanceMatrix.array.slice() };
    }
    // matrices are rewritten by #cullFar as you move, so the sphere would go
    // stale -- this one genuinely has to opt out
    solidMesh.frustumCulled = false;
    /* No shadows from the far stand-ins. With frustumCulled off, all 2,482 of
       them are submitted to the shadow pass every frame, and every one of
       them is outside the sun's 120m shadow frustum by construction. */
    solidMesh.castShadow = false;
    far.add(solidMesh);
    /* Every lamp in the district as a glare sprite (GTA's distant-light quads,
       docs/GTA-VISUALS-RESEARCH.md item 2): one instanced draw, night-faded,
       zero-scaled inside the detailed ring where the chunk's own glare sits. */
    /* `kept` per head (compact city): the ring zeroes only heads whose lamp a
       chunk will actually stand -- the chunk that builds that stretch of the
       SEGMENT (its midpoint's, or for a split segment the kept owner of
       [lo, hi)), never the head's own cell -- so the lamps of an unbuilt edge
       cell keep their far glare and no head is drawn twice beside its chunk's own. */
    const headKept = this.keptCells ? (s, i, t) => {
      const sp = this.segSplit[i];
      if (sp) return t >= sp.lo && t < sp.hi;
      return this.keptCells.has(ck(Math.floor((s.ax + s.bx) / 2 / CHUNK), Math.floor((s.az + s.bz) / 2 / CHUNK)));
    } : null;
    const farHeads = farLampHeads(this.district, headKept);
    // the flags handed to the shader, kept for debugging and test/compactStreaming.test.js (5 kB)
    this.farGlareKept = headKept ? Uint8Array.from(farHeads, (h) => h.kept) : null;
    { const fl = buildGlare(farHeads, 17, true); if (fl) { fl.renderOrder = 2; far.add(fl); this.farGlareCount = fl.count; } }

    this.scene.add(far);
    this.far = far;
  }

  /** Zero-scale the far stand-ins that the detailed chunks now cover. */
  #cullFar(x, z) {
    const R = (this.radius + 0.5) * CHUNK;
    setGlareRing(x, z, R);
    let dirty = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const lifted = this.clipLifted;
    for (let i = 0; i < this.farAt.length; i++) {
      const [px, pz] = this.farAt[i];
      /* Hidden only where detail will actually stand: in the compact city a
         ring cell that is never built keeps its stand-in, or the edge of the
         ring would be a hole in the skyline. */
      const inside = ringHides(px, pz, x, z, R, this.farKept[i], lifted);
      if (inside === this.farHidden.has(i)) continue;
      if (inside) { this.farHidden.add(i); this.farMesh.setMatrixAt(i, zero); }
      else { this.farHidden.delete(i); this.farMesh.setMatrixAt(i, this.farSolids[i]); }
      const F = this.farMasts, k = F ? F.at[i] : -1;
      if (k >= 0) for (const [mesh, keep] of [[F.masts, F.m], [F.beacons, F.b]]) { const a = mesh.instanceMatrix; if (inside) a.array.fill(0, k * 16, k * 16 + 16); else a.array.set(keep.subarray(k * 16, k * 16 + 16), k * 16); a.needsUpdate = true; }
      dirty = true;
    }
    if (dirty) this.farMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Stream, on a time budget.
   *
   * Building was fully synchronous: crossing a corner could construct five
   * 256m chunks inside one frame, and a chunk is roads, kerbs, markings,
   * pavements, facades, lamps, signals and parked cars. That is a visible
   * hitch exactly when you are moving fastest.
   *
   * Now chunks go on a queue sorted by distance and we spend at most
   * BUILD_MS per frame on it. The far-city LOD already covers anything not
   * yet built, so a chunk arriving a frame or two late is invisible; a 60 ms
   * frame is not.
   */
  update(x, z, vx = 0, vz = 0) {
    // Scatter GPU releases across frames instead of destroying hundreds
    // of buffers together when three adjacent cells retire on a border.
    this.retirement.tick(); this.nearKerb.update(x, z);
    const ix = Math.floor(x / CHUNK), iz = Math.floor(z / CHUNK);
    /* Compact city: photo mode lifts the clip (every preset still renders),
       and dropping it again releases whatever it built outside -- below. A
       change re-runs the far cull and the scan at once. */
    if (this.keptCells) {
      const lifted = !!this.liftClip?.();
      if (lifted !== this.clipLifted) {
        this.clipLifted = lifted;
        setGlareClip(lifted);
        this.lastCull = undefined;
        this._lastScanIx = undefined;
        if (lifted) this.#loadTerraces();
      }
    }
    const clipped = this.keptCells && !this.clipLifted;
    if (this.farAt && (this.lastCull === undefined
        || Math.abs(x - this.lastCull[0]) > 48 || Math.abs(z - this.lastCull[1]) > 48)) {
      this.#cullFar(x, z);
      this.lastCull = [x, z];
    }

    const wasPrimed = this.primed;
    const aheadX = wasPrimed ? leadCell(x, vx, CHUNK) : ix;
    const aheadZ = wasPrimed ? leadCell(z, vz, CHUNK) : iz;
    const retain = (cx, cz, k) => (!clipped || this.keptCells.has(k))
      && retainAxis(cx, x, aheadX, this.radius, CHUNK)
      && retainAxis(cz, z, aheadZ, this.radius, CHUNK);
    if (ix !== this._lastScanIx || iz !== this._lastScanIz ||
        aheadX !== this._aheadX || aheadZ !== this._aheadZ) {
      this.pack?.prepare(aheadX, aheadZ, this.radius);
      this._lastScanIx = ix;
      this._lastScanIz = iz;
      this._aheadX = aheadX;
      this._aheadZ = aheadZ;
      // Replan queued work on a turn. The active generator owns its partial
      // geometry until completion or teardown, so never queue its key twice.
      this.queue.length = 0;
      this.pending.clear();
      if (this.building) this.pending.add(this.building.k);
      for (const w of streamPlan(ix, iz, aheadX, aheadZ, this.radius)) {
        if (this.chunks.has(w.k) || this.pending.has(w.k)) continue;
        if (this.only && !this.#cellTouches(w.cx, w.cz)) continue;
        if (clipped && !this.keptCells.has(w.k)) continue;
        this.queue.push(w);
        this.pending.add(w.k);
      }
    }

    /* The first frame has to be complete -- streaming the world in around a
       stationary player at the start looks like a bug, not like streaming.
       After that, a build is a GENERATOR pumped for at most BUILD_MS a frame:
       the queue kept five chunks from landing on one frame, but a single
       chunk was still 40-70ms of roads, massing, dressing and instancing in
       one gulp — a felt steering hitch at exactly the moment you cross a
       boundary at speed. The group only enters the scene when its generator
       finishes, so nobody ever sees half a chunk. */
    // Drop abandoned work before resuming its generator, including after a warp.
    let released = false;
    const active = this.building;
    if (active && !retain(active.cx, active.cz, active.k)) {
      this.#releaseChunk(active.k, active.group);
      this.building = null;
      released = true;
    }
    const budget = wasPrimed ? BUILD_MS : Infinity;
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      if (!this.building) {
        const w = this.queue.shift();
        if (!w) break;
        /* A chunk is a RENDER BUNDLE (three BundleGroup). Its contents are
           static, so the renderer records their draws once and replays the
           recording every frame -- the CPU stops re-walking, re-culling and
           re-binding ~40 meshes per chunk. */
        this.building = {
          k: w.k, cx: w.cx, cz: w.cz,
          group: USE_BUNDLES ? new THREE.BundleGroup() : new THREE.Group(),
          gen: null,
        };
        this.building.gen = this.#buildSteps(w.cx, w.cz, this.building.group, w.d ?? 0);
      }
      const b = this.building;
      const t1 = performance.now();
      const done = b.gen.next().done;
      const step = performance.now() - t1;
      b.ms = (b.ms || 0) + step;                     // whole-chunk cost, across frames
      b.worst = Math.max(b.worst || 0, step);        // its longest step: nothing can interrupt one, so this is the hitch
      if (done) {
        if (wasPrimed && this.onChunkDone) this.onChunkDone(b.ms, b.worst);
        // bundle rule: nothing inside a bundle is culled per object
        b.group.traverse(o => {
          if (!o.isMesh) return;
          o.frustumCulled = false;
          if (this.cityInstances) useCityAttributes(o);
        });
        // Roads are owned by midpoint and can cross several chunk edges.
        // Include their full extent, rotated plots, towers and roadside props.
        const bounds = new THREE.Box3(
          new THREE.Vector3(b.cx * CHUNK, -30, b.cz * CHUNK),
          new THREE.Vector3((b.cx+1) * CHUNK, 350, (b.cz+1) * CHUNK));
        const include = (x,z) => bounds.expandByPoint(_v.set(x, 0, z));
        for (const i of this.segByChunk.get(b.k) ?? []) {
          const seg = this.district.segments[i];
          const own = this.segPieces.get(`${b.k}|${i}`), L = own ? Math.hypot(seg.bx - seg.ax, seg.bz - seg.az) : 1;      // the stretches it lays, not the whole of a street it shares
          for (const [lo, hi] of own ?? [[0, 1]]) for (const t of [lo / L, hi / L]) include(seg.ax + (seg.bx - seg.ax) * t, seg.az + (seg.bz - seg.az) * t);
        }
        for (const i of this.edgeByChunk.get(b.k) ?? []) {
          for (const [x,z] of this.graph.edges[i].points) include(x,z);
        }
        for (const bl of this.blkByChunk.get(b.k) ?? []) {
          const r = Math.hypot(bl.w, bl.h) / 2;
          include(bl.x-r, bl.y-r); include(bl.x+r, bl.y+r);
        }
        b.group.userData.chunkBounds = bounds.expandByScalar(32);
        b.group.needsUpdate = true;
        this.chunks.set(b.k, b.group);
        this.pending.delete(b.k);
        this.building = null;
        // Hard cap of 1 chunk build in flight/completed per frame when primed to prevent burst overruns
        if (wasPrimed) break;
      }
    }
    // what the budget line in the stats HUD actually promises: the time THIS
    // frame spent building, not the total cost of a chunk. The boot-time
    // prime (budget Infinity, hidden behind the loading screen) is excluded.
    const slice = performance.now() - t0;
    if (wasPrimed && slice > 0.2 && this.onChunkBuilt) this.onChunkBuilt(slice);
    this.primed = true;
    /* Dressing is visible only in the near ring. Props are small, numerous and
       the single biggest contributor to the draw count; at 400m they are a few
       pixels each and cost exactly as much as they do at 10m. One boolean per
       chunk is the whole LOD system for them. */
    /* Chunk-level frustum culling, because the meshes inside a bundle are not
       culled per object any more. The 3x3 ring around the player is always
       drawn -- it casts the shadows that fall into view from behind the camera
       -- and rings beyond it are drawn only when their box meets the frustum. */
    if (this.camera) {
      this.camera.updateMatrixWorld();
      _frustum.setFromProjectionMatrix(_pv.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse), this.camera.coordinateSystem);
      for (const [k, g] of this.chunks) {
        const [a, b] = k.split(',').map(Number);
        const d = Math.max(Math.abs(a - ix), Math.abs(b - iz));
        if (d <= 1) { g.visible = true; continue; }
        _box.min.set(a * CHUNK, -6, b * CHUNK); _box.max.set((a + 1) * CHUNK, 140, (b + 1) * CHUNK);
        g.visible = _frustum.intersectsBox(_box);
      }
    }
    // the Regent street wall casts its detailed shadow from the chunk you stand in only (the box proxies cast the far ones)
    for (const [key, r] of this.regentMeshes) {
      const [a, b] = key.split(',').map(Number);
      r.mesh.castShadow = Math.max(Math.abs(a - ix), Math.abs(b - iz)) === 0;
    }
    for (const [key, g] of this.propGroups) {
      const [a, b] = key.split(',').map(Number);
      const d = Math.max(Math.abs(a - ix), Math.abs(b - iz));
      const wasVisible = g.visible;
      g.visible = d <= this.propRadius;
      if (g.visible !== wasVisible) g.parent.needsUpdate = true;      // re-record the chunk's bundle
      if (g.userData.batched && g.userData.batchedVisible !== g.visible) {
        g.userData.batchedVisible = g.visible;
        this.catalogue.setBatchedVisible(g.userData.batched, g.visible);
      }
      const fg = this.facadeGroups.get(key);
      if (fg) {
        if (fg.visible !== (d <= 1)) fg.parent.needsUpdate = true;
        fg.visible = d <= 1;
        if (fg.userData.batched && fg.userData.batchedVisible !== fg.visible) {
          fg.userData.batchedVisible = fg.visible;
          this.catalogue.setBatchedVisible(fg.userData.batched, fg.visible);
        }
      }
      const pl = this.parkedLod.get(key);
      if (pl) {
        if (pl.ring !== d) { pl.ring = d; (pl.near[0] ?? pl.far[0])?.parent && ((pl.near[0] ?? pl.far[0]).parent.needsUpdate = true); }
        /* Full body + detail to d <= 1, the 492-tri LOD beyond. Moving the
           swap to d === 0 (tried 2026-09-22, -395k tris of glass/tyres/trim)
           put the pop at the edge of the chunk you STAND in: a parked car
           beside you flipped full <-> low-poly every time you crossed a chunk
           line -- 'the cars are flickering'. The swap stays a street away;
           the saving has to come from a detail mesh that is cheaper, not
           nearer. Shadows still cast only from the standing chunk.
           2026-12-22: a neighbour chunk whose nearest edge is past 92 m takes
           the far cars too, the distance at which moving traffic does
           (traffic.js LOD_FAR); back under 88 m. Never a car beside you. It
           pays for Little Tokyo's houses. */
        const gx = Math.max(a * CHUNK - x, x - (a + 1) * CHUNK, 0), gz = Math.max(b * CHUNK - z, z - (b + 1) * CHUNK, 0);
        const close = d <= 1 && Math.hypot(gx, gz) < (pl.close === false ? 88 : 92);
        if (pl.close !== close) { pl.close = close; const m = pl.near[0] ?? pl.far[0]; if (m?.parent) m.parent.needsUpdate = true; }
        for (const m of pl.near) { m.visible = close; m.castShadow = d === 0; }
        for (const m of pl.far) m.visible = !close;
        /* Shadows from the chunk you are standing in, and nowhere else.
           389 near parked cars were casting 950k triangles into the cascades
           -- more than the entire authored prop kit -- to draw a row of
           smudges under cars a street away. */
      }
      /* Shadows only from the ring you are standing in.
         A shadow-casting mesh is drawn once per camera and once per cascade,
         so the 733k triangles of street furniture were costing 2.2M. You
         cannot see a bollard's shadow from the next chunk over, and the
         cascade that would contain it covers 460m at 4.5 texels/m -- the
         shadow is sub-pixel long before the prop is. */
      if (g.userData.shadowRing !== d) {
        g.userData.shadowRing = d;
        g.needsUpdate = true;                                            // casters changed: re-record
        const cast = d === 0;
        /* Building shells are the exception: they are what the far cascade
           exists for (a tower's shadow falls across the next street), so they
           cast from the neighbouring ring too. They are the only meshes on
           SHADOW_FAR_LAYER, so this is all the far map draws. */
        for (const m of g.children) {
          m.castShadow = m.userData.shell ? d <= 1 : cast;
          if (m.name === 'tokyoShadow') { m.layers.set(SHADOW_FAR_LAYER); if (d === 1) m.layers.enable(SHADOW_ONLY_LAYER); }   // the next chunk's boxes stand in near you too; in your own the walls cast
        }
      }
    }
    for (const [k, g] of this.chunks) {
      const [a, b] = k.split(',').map(Number);
      if (!retain(a, b, k)) {
        this.#releaseChunk(k, g);
        released = true;
      }
    }
    if (this.pass) {
      this.pass.near(z < 620);
      if(this.pass.detail.visible)this.pass.trail(x,z);
    }
    this.forest.update(this.camera ? _frustum : null, ix+','+iz, this.camera ? this.camera.position : null);
    if (released) {
      this.retirement.enqueue(this.chunks, this.retired);
      this.retired = [];
    }
  }

  #releaseChunk(k, group) {
    this.scene.remove(group);
    this.forest.cells.delete(k);
    const regent = this.regentMeshes.get(k);
    if (regent) {
      for (const mesh of [regent.mesh, regent.proxy]) {
        if (mesh) { this.scene.remove(mesh); this.retired.push(mesh.geometry, { dispose: () => forgetDraws(mesh) }); }
      }
    }
    // InstanceBatch.emit checks this flag after each await, including on
    // child groups. Never dispose geometry shared with another street.
    group.traverse(o => {
      if (o.isGroup || o === group) o.userData.dead = true;
      if (o.userData?.batched) this.catalogue.releaseBatched(o.userData.batched);
      if (o.isInstancedMesh) this.retired.push(o);
      if (o.geometry?.userData?.owned) this.retired.push(o.geometry);
      if (o.userData?.ownMaterial) this.retired.push(o.material);
      if (o.material) this.retired.push({ dispose: () => forgetDraws(o) });   // last in, first out: before its buffers go
    });
    for (const registry of [this.chunks, this.pending, this.regentMeshes, this.propGroups,
      this.facadeGroups, this.parkedLod, this.parkedByChunk, this.signalsByChunk,
      this.solidsByChunk, this.poolsByChunk, this.headsByChunk, this.heroLightsByChunk]) {
      registry.delete(k);
    }
    this.things.leave(k); this.sigPlaced.delete(k);
    this.onBreakablesGone?.(k);
  }

  /**
   * One building, as a stack of volumes rather than a single extrusion: a
   * shopfront base, a shaft that may step back once or twice, a cornice
   * capping every step, and a crown on the towers. This is the difference
   * between a skyline and a bar chart.
   */
  #massing(arch, wx, wz, angle, w, d, h, out, district = null, chunkDist2 = 0) {
    const A = this.assets;
    const rand = mulberry32(Math.floor(hash(wx, wz) * 2147483647) >>> 0);
    const dform = DISTRICT_FORM[district] ?? DISTRICT_FORM.ASHMOOR;
    const form = pickForm(dform.forms, rand());
    // local (along, across) offsets on the block's own axes
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const at = (ox, oz) => [wx + ox * ca - oz * sa, wz + ox * sa + oz * ca];
    const spec = ARCH[arch];
    const BASE = A.baseHeight, SINK = 0.35;
    const variant = Math.floor(rand() * 3);

    // ground floor: shopfront, lobby or shutter, on its own material set
    const baseH = Math.min(h * 0.6, BASE + (rand() - 0.5) * 0.5);
    const bk = arch === PODIUM || arch === DECK ? 1 : rand() < 0.62 ? 0 : rand() < 0.7 ? 1 : 2;
    const bb = (out.bases[bk] ?? (out.bases[bk] = { m: [], uv: [] }));
    bb.m.push(mat4(wx, KERB_H, wz, angle, w + 0.12, baseH, d + 0.12));
    bb.uv.push((w + 0.12) / 9.0, baseH / BASE);

    const fb = out.facades[`${arch}|${variant}`]
      ?? (out.facades[`${arch}|${variant}`] = { m: [], uv: [] });
    const tileW = spec.wide, tileH = spec.floors * spec.storey;
    const y0 = KERB_H + baseH - SINK;
    const shaft = Math.max(2.5, h - (baseH - SINK));
    const glassTop = arch === TOWER || arch === MID;

    const stage = (y, hh, k) => {
      fb.m.push(mat4(wx, y, wz, angle, w * k, hh, d * k));
      fb.uv.push((w * k) / tileW, hh / tileH);
      relief(y, hh, w * k, d * k);
    };
    // a stage of its own footprint (sw x sd), offset (ox, oz) on the block axes
    const stageAt = (y, hh, sw, sd, ox, oz) => {
      const [px, pz] = at(ox, oz);
      fb.m.push(mat4(px, y, pz, angle, sw, hh, sd));
      fb.uv.push(sw / tileW, hh / tileH);
      (glassTop ? out.glassRoofs : out.roofs).push(mat4(px, y + hh - SINK, pz, angle, sw + 0.1, 0.7 + SINK, sd + 0.1));
      relief(y, hh, sw, sd, ox, oz);
    };
    const cap = (y, hh, k, pad) =>
      (glassTop ? out.glassRoofs : out.roofs).push(
        mat4(wx, y, wz, angle, w * k + pad, hh, d * k + pad));

    /* Relief: the shells were one scaled box wearing a tiled canvas facade, so
       a 60 m wall took ONE light value and cast no shadow on itself -- the
       "extruded cardboard" look. Belt courses every few storeys and pilasters
       at the corners give the sun something to catch: crisp horizontal and
       vertical shadow lines down the face. They ride the roof/trim bucket,
       which is already instanced, so the draw count does not move; the cost is
       ~10 boxes (120 triangles) a building. Self-built styles (world/buildings)
       carry their own relief and never come through here. */
    const relief = (y, hh, sw, sd, ox = 0, oz = 0) => {
      if (hh < 6 || sw < 5 || sd < 5) return;                   // a shed gets none
      const band = hh > 40 ? 12 : hh > 20 ? 9 : 6.5;            // a tower's courses sit further apart
      const [cx, cz] = at(ox, oz);
      for (let by = y + band; by < y + hh - 1.2; by += band) {
        out.roofs.push(mat4(cx, by, cz, angle, sw + 0.34, 0.26, sd + 0.34));   // belt course, 0.17 m proud
      }
      const pw = Math.min(1.1, sw * 0.12), pd = Math.min(1.1, sd * 0.12), pr = 0.16;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {     // corner pilasters, full height
        const [px, pz] = at(ox + sx * (sw / 2 - pw / 2 + pr * 0.5), oz + sz * (sd / 2 - pd / 2 + pr * 0.5));
        out.roofs.push(mat4(px, y, pz, angle, pw + pr, hh, pd + pr));
      }
    };
    let topK = 1, pitched = false;
    /* A parapet lip round a flat roof: 0.6 m up, 0.3 m thick, four boxes in
       the roof bucket. From the street it IS the roofline; without it the top
       of every box was a knife edge against the sky. */
    const lip = (y, sw, sd) => {
      const t = 0.3, hh = 0.6;
      for (const s of [-1, 1]) {
        let [px, pz] = at(0, s * (sd / 2 - t / 2)); out.roofs.push(mat4(px, y, pz, angle, sw, hh, t));
        [px, pz] = at(s * (sw / 2 - t / 2), 0);     out.roofs.push(mat4(px, y, pz, angle, t, hh, sd));
      }
    };
    const lipY = KERB_H + h + 0.7 - 0.05;          // on top of the final cap (cap() stands 0.7 above h)
    /* District forms first; the old tower/mid setbacks remain as 'setback'
       and the plain box as 'slab'. Every form is still a few instanced boxes
       in the same facade bucket, so the draw count does not move. */
    if (form === 'gable' && out.gables && shaft <= 13 && w <= 24 && d <= 24) {
      /* A pitched roof: the shell stops at the eaves and a prism (A.geo.gable,
         ridge along its local X) sits on it with a 0.45 m overhang, ridge
         along the longer side, pitch ~35 degrees, capped at 4.5 m tall. The
         ridge overshoots the planning height by a storey; h stays the
         collision height, and dressRoofs leaves the slope alone (pitched). */
      const rh = Math.min(4.5, Math.min(w, d) * 0.36);
      const wallH = Math.max(3.0, shaft - rh * 0.5);
      stage(y0, wallH, 1);
      const along = w >= d;
      out.gables.push(mat4(wx, y0 + wallH - SINK, wz, angle + (along ? 0 : Math.PI / 2), (along ? w : d) + 0.9, rh, (along ? d : w) + 0.9));
      pitched = true;
    } else if (form === 'bays' && w > 9 && shaft > 7) {
      /* Projecting bays: two or three full-height oriels on both long faces,
         each its own capped box in the SAME facade bucket, so the window
         rhythm continues round the bay. Four to six boxes of relief per
         building -- the cheapest thing a flat period wall can carry. */
      stage(y0, shaft, 1);
      cap(KERB_H + h - SINK, 0.7 + SINK, 1, 0.1);
      const n = w > 18 ? 3 : 2, pitch = w / n, bw = Math.min(3.0, pitch * 0.45), bd = 0.75, bh = shaft - 1.2;
      for (let i = 0; i < n; i++) {
        const ox = -w / 2 + pitch * (i + 0.5);
        for (const side of [-1, 1]) {
          const [px, pz] = at(ox, side * (d / 2 + bd / 2 - 0.05));
          fb.m.push(mat4(px, y0, pz, angle, bw, bh, bd));
          fb.uv.push(bw / tileW, bh / tileH);
          out.roofs.push(mat4(px, y0 + bh - SINK, pz, angle, bw + 0.3, 0.4 + SINK, bd + 0.3));
        }
      }
      lip(lipY, w + 0.1, d + 0.1);
    } else if (form === 'wing' && w > 15 && d > 11 && shaft > 6) {
      // an L: the main block along the frontage, a lower wing back on one side
      const side = rand() < 0.5 ? -1 : 1, wingW = w * (0.34 + rand() * 0.12), wingH = shaft * (0.55 + rand() * 0.25);
      stageAt(y0, shaft, w, d * 0.58, 0, -d * 0.21);
      stageAt(y0, wingH, wingW, d * 0.42, side * (w / 2 - wingW / 2), d * 0.29);
    } else if (form === 'podium' && shaft > 20) {
      // a two-storey podium the full footprint, a slimmer tower off-centre on top
      const podH = Math.min(shaft * 0.28, 8.5), k = 0.5 + rand() * 0.14, side = rand() < 0.5 ? -1 : 1;
      stage(y0, podH, 1);
      cap(y0 + podH - SINK, 0.5 + SINK, 1, 0.1);
      stageAt(y0 + podH - SINK, shaft - podH + SINK, w * k, d * k, side * w * (0.5 - k / 2) * 0.8, 0);
      topK = k;
    } else if (form === 'tokyo_walkup' && shaft > 8) {
      // Tokyo commercial street walk-up: narrow multi-tiered street building with stacked shops and setback upper floors
      const podH = Math.min(shaft * 0.45, 12.0);
      const k = 0.82 + rand() * 0.10;
      stage(y0, podH, 1);
      cap(y0 + podH - SINK, 0.5 + SINK, 1, 0.1);
      stageAt(y0 + podH - SINK, shaft - podH + SINK, w * k, d * k, (rand() - 0.5) * w * 0.08, 0);
      topK = k;
    } else if (form === 'terrace' && w > 12 && shaft > 9) {
      // stepped: three bands of the frontage at falling heights
      const n = 3, bw = w / n;
      for (let i = 0; i < n; i++) {
        const hh = shaft * (1 - 0.18 * ((i + Math.floor(rand() * 2)) % n));
        stageAt(y0, hh, bw + 0.02, d, -w / 2 + bw * (i + 0.5), 0);
      }
    } else if (form === 'shed' && w > 10) {
      // long low sheds: a wide body with a raised spine and roof huts
      const bodyH = Math.min(shaft, 9 + rand() * 3);
      stage(y0, bodyH, 1);
      stageAt(y0 + bodyH - SINK, 1.6 + rand(), w * 0.32, d * 1.02, 0, 0);
      cap(KERB_H + Math.min(h, baseH - SINK + bodyH) - SINK, 0.7 + SINK, 1, 0.1);
      for (let i = 0, k = 2 + Math.floor(rand() * 3); i < k; i++) {
        const [px, pz] = at((rand() - 0.5) * w * 0.7, (rand() - 0.5) * d * 0.6);
        out.plant.hut.push(mat4(px, KERB_H + baseH - SINK + bodyH + 0.6, pz, angle, 1, 1, 1));
      }
    } else if (arch === TOWER && shaft > 36) {
      // Elegant 3-stage neo-futurist stepped setback tower (consistent silhouette at all distances)
      const a = shaft * 0.40, b = shaft * 0.32;
      const k1 = 0.82 + rand() * 0.06, k2 = 0.62 + rand() * 0.06;
      stage(y0, a, 1);
      stage(y0 + a - SINK, b, k1);
      stage(y0 + a + b - SINK * 2, shaft - a - b + SINK * 2, k2);
      cap(y0 + a - SINK, 0.5 + SINK, 1, 0.12);
      cap(y0 + a + b - SINK * 2, 0.5 + SINK, k1, 0.12);
      cap(KERB_H + h - SINK, 0.7 + SINK, k2, 0.12);
      topK = k2;
    } else if (arch === TOWER || (arch === MID && shaft > 22)) {
      const split = shaft * (0.55 + rand() * 0.10);
      const k = 0.78 + rand() * 0.06;
      const shiftX = (rand() - 0.5) * w * 0.10;
      stage(y0, split, 1);
      stageAt(y0 + split - SINK, shaft - split + SINK, w * k, d * k, shiftX, 0);
      cap(y0 + split - SINK, 0.6 + SINK, 1, 0.12);
      topK = k;
    } else if (shaft > 14) {
      const split = shaft * 0.65;
      const k = 0.84 + rand() * 0.06;
      stage(y0, split, 1);
      stage(y0 + split - SINK, shaft - split + SINK, k);
      cap(y0 + split - SINK, 0.5 + SINK, 1, 0.12);
      cap(KERB_H + h - SINK, 0.7 + SINK, k, 0.12);
      lip(lipY, w * k + 0.12, d * k + 0.12);
      // a plant room, the way every office slab has one
      if (rand() < 0.6) {
        const [px, pz] = at((rand() - 0.5) * w * k * 0.3, (rand() - 0.5) * d * k * 0.3);
        out.roofs.push(mat4(px, lipY - 0.05, pz, angle, Math.max(3, w * k * 0.35), 3.0, Math.max(3, d * k * 0.35)));
      }
      topK = k;
    } else {
      stage(y0, shaft, 1);
      cap(KERB_H + h - SINK, 0.7 + SINK, 1, 0.1);
      lip(lipY, w + 0.1, d + 0.1);
    }

    if (arch === TOWER) {
      // Illuminated crown with spire for tall towers
      const ch1 = 2.0 + rand() * 1.5;
      out.crowns.push(mat4(wx, KERB_H + h + 0.6, wz, angle,
        w * topK * 0.60, ch1, d * topK * 0.60));

      if (shaft > 45 && rand() < 0.65) {
        const spireH = 12 + rand() * 14;
        out.masts.push(mat4(wx, KERB_H + h + ch1 + spireH / 2, wz, 0,
          0.22, spireH, 0.22));
      }
    } else if (!pitched && w > 12 && rand() < 0.4) {
      // Roof clutter on commercial mid-rises
      for (let i = 0, n = 1 + Math.floor(rand() * 2); i < n; i++) {
        const r = rand();
        out.plant[r < 0.5 ? 'ac' : r < 0.8 ? 'tank' : 'hut'].push(
          mat4(wx + (rand() - 0.5) * w * 0.5, KERB_H + h + 0.8,
               wz + (rand() - 0.5) * d * 0.5, rand() * 6.28, 1, 1, 1));
      }
    }
    return pitched;
  }

  /**
   * Everything that makes a carriageway read as a street: lane markings at the
   * real lane pitch, a kerb face, and a pavement behind it. Built per graph
   * edge and trimmed back from both junctions, so nothing is ever painted
   * across a crossroads.
   */
  *#streetFurniture(tick, edgeIds, group) {
    const A = this.assets;
    const white = [], warm = [], kerb = [], kerbN = [], walk = [], walkUv = [], walkN = [];

    /* Normals are written by hand rather than computed.
       computeVertexNormals() takes them from winding, and a ribbon laid down
       the left kerb winds opposite to the same ribbon on the right -- so half
       of every pavement in the city came out facing into the ground, which
       under a Lambert material is simply black. */
    const D = this.district;
    // every ribbon rides the deck: `y` is an offset above the road, not an
    // absolute height, or the paint stays at sea level under a bridge
    const lift = (px, pz) => D.elevationAt(px, pz);
    const ribbon = (out, ax, az, bx, bz, w, y, nrm) => {
      const dx = bx - ax, dz = bz - az;
      const L = Math.hypot(dx, dz);
      if (L < 0.01) return;
      const nx = (-dz / L) * (w / 2), nz = (dx / L) * (w / 2);
      const ya = y + lift(ax, az), yb = y + lift(bx, bz);
      out.push(
        ax + nx, ya, az + nz, bx + nx, yb, bz + nz, bx - nx, yb, bz - nz,
        ax + nx, ya, az + nz, bx - nx, yb, bz - nz, ax - nx, ya, az - nz,
      );
      if (nrm) for (let i = 0; i < 6; i++) nrm.push(0, 1, 0);
    };
    // a vertical face, for the kerb upstand; `ox,oz` is which way it looks
    const wall = (out, nrm, ax, az, bx, bz, y0, y1, ox, oz) => {
      const la = lift(ax, az), lb = lift(bx, bz);
      out.push(ax, y0 + la, az, bx, y0 + lb, bz, bx, y1 + lb, bz,
               ax, y0 + la, az, bx, y1 + lb, bz, ax, y1 + la, az);
      for (let i = 0; i < 6; i++) nrm.push(ox, 0, oz);
    };

    for (const ei of edgeIds) {
      yield* tick('streetFurniture');
      const e = this.graph.edges[ei];
      if (e.class === 'freeway' || e.class === 'ramp') continue;
      const half = e.width / 2;
      /* The file says lanes:2 on a 34m carriageway, which would put the lane
         line 8.5m off the centre. Lane COUNT is a planning number; lane WIDTH
         is a physical one, so the markings are derived from the metres. */
      const lanes = Math.max(1, Math.round((half - 1.8) / 3.6));
      const laneW = (half - 1.0) / lanes;
      // enough to clear a junction, but not so much that a 40m block of street
      // gets no paint at all -- which is exactly what half+3 was doing
      /* Per END, from the junction there (2026-09-24): lines stopped
         min(half, 11) + 2 from the node, so every dash and the centre line ran
         on through the crossing and the stop line (those sit up to 7 m further
         out) and, where a narrow street met a wide one, into the wide road.
         A signalled end clears its stop line; any other end clears the
         widest road that meets it. */
      const pts = e.points;
      const JH = (this.junctionHalf ??= junctionHalves(this.graph.edges));
      const endTrim = (id) => {
        const nd = this.nodeById.get(id), jh = Math.max(half, JH.get(id) ?? 0);
        const sig = nd && (nd.kind === 'cross' || nd.kind === 'tee') && this.#nodeDegree(id) < 5;
        return sig ? jh + 1.2 + ZEBRA_DEPTH + 1.6 + 0.8 : Math.min(jh, 11) + 2;
      };
      const p0 = pts[0], nA = this.nodeById.get(e.a), nB = this.nodeById.get(e.b);
      const aFirst = !nA || !nB || Math.hypot(nA.x - p0[0], nA.y - p0[1]) <= Math.hypot(nB.x - p0[0], nB.y - p0[1]);
      const trim0 = endTrim(aFirst ? e.a : e.b), trim1 = endTrim(aFirst ? e.b : e.a);
      // the kerb and the pavement keep the old, shorter setback: they must reach the corner
      const kt = (id) => this.#kerbStart(e, id);
      const kt0 = kt(aFirst ? e.a : e.b), kt1 = kt(aFirst ? e.b : e.a);
      for (const id of [e.a, e.b]) if (this.district.narrowed && this.#firstArm(id) === ei) this.#kerbCorners(id, walk, walkN, walkUv, kerb, kerbN, wall);
      const style = this.#paintStyle(e);
      let done = 0;
      const total = e.length || this.#polyLen(pts);
      if (total < kt0 + kt1 + 4) continue;

      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const segL = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / segL, uz = (bz - az) / segL;
        // clip this piece: [m0, m1] for the paint (clear of the crossings), [s0, s1] for kerb and pavement
        const m0 = Math.max(0, trim0 - done), m1 = Math.min(segL, total - trim1 - done);
        const s0 = Math.max(0, kt0 - done), s1 = Math.min(segL, total - kt1 - done);
        done += segL;
        if (s1 - s0 < 1) continue;
        const nx = -uz, nz = ux;
        const at = (o, t) => [ax + ux * t + nx * o, az + uz * t + nz * o];
        const paint = m1 - m0 >= 1;
        const px0 = ax + ux * m0, pz0 = az + uz * m0;
        const px1 = ax + ux * m1, pz1 = az + uz * m1;
        const dashes = (o, w, on, gap) => { for (let t = m0; t < m1; t += on + gap) { const [qx, qz] = at(o, t), [rx, rz] = at(o, Math.min(m1, t + on)); ribbon(white, qx, qz, rx, rz, w, 0.02); } };

        /* The centre line by place (2026-09-24, Arun: "correct road markings
           too"). London (the Regent streets and the Old Quarter): a WHITE
           dashed centre line (UK: 4 m on, 5 m off in town) and double yellow
           lines at the kerb. Little Tokyo: one solid white centre line and
           white lane lines, as Tokyo paints a wide street. Elsewhere the double
           yellow centre line it always had. */
        if (paint && style === 'london') dashes(0, 0.12, 4, 5);
        else if (paint && style === 'tokyo' && (lanes > 1 || e.width > 12)) ribbon(white, px0, pz0, px1, pz1, 0.16, 0.02);
        else if (paint && (lanes > 1 || e.width > 12)) {
          for (const o of [-0.22, 0.22]) {
            ribbon(warm, px0 + nx * o, pz0 + nz * o, px1 + nx * o, pz1 + nz * o, 0.14, 0.02);
          }
        } else if (paint) dashes(0, 0.14, 3, 6);

        // lane dividers: dashed, at the real lane pitch on both carriageways
        if (paint) for (let k = 1; k < lanes; k++) for (const side of [-1, 1]) dashes(side * laneW * k, 0.13, 3, 6);

        /* Edge line, then the kerb it runs alongside, then the pavement --
           but the kerb and the pavement are CLIPPED where they would land on
           another road's carriageway.

           Both used to be one unconditional ribbon per side, laid at a fixed
           offset from this edge's centreline with no idea what else was there.
           Wherever two roads run close and parallel -- which in a city grid is
           everywhere, and on the lift bridge is the deck beside its own
           approach -- one road's footpath was drawn straight over the other's
           lanes. Measured across the bridge deck at z=2450: tarmac from
           x=1917 to 1960 (two overlapping carriageways), and the pavement
           tiles sitting at x=1946 where tarmacDepth reads -12.8. You drove on
           the footpath while the physics said road. This is the same class of
           bug, and the same fix, as the 2026-08-31 pass that stopped props and
           parked cars standing in the road: ask tarmacDepth, which is the
           minimum over ALL nearby segments.

           No `exclude` is needed. The probe sits at half + 2.4, which is
           outside THIS edge's own half-width, so our own segment contributes
           +2.4 there; only another road's tarmac can drive it negative.

           Walked in 6 m steps and emitted as CONTIGUOUS RUNS, so a segment
           with nothing in the way still costs the single quad it always did
           and only a clipped one pays for extra geometry. */
        const STEP = 6;
        const clear = (o, t0, t1) => {
          const [cx, cz] = at(o, (t0 + t1) / 2);
          return this.district.tarmacDepth(cx, cz) > 0.2 && !this.district.afloat(cx, cz);   // no footpath out over the water beside a low deck
        };
        for (const side of [-1, 1]) {
          const o = side * (half - 0.45);
          if (paint && style === 'london') {
            // double yellow at the kerb (UK no waiting): two 0.1 m lines, 0.1 m apart, 0.25 m off the kerb
            for (const oo of [half - 0.3, half - 0.5]) ribbon(warm, px0 + nx * side * oo, pz0 + nz * side * oo, px1 + nx * side * oo, pz1 + nz * side * oo, 0.1, 0.021);
          } else if (paint) ribbon(white, px0 + nx * o, pz0 + nz * o, px1 + nx * o, pz1 + nz * o, 0.15, 0.02);
          const kx = side * half, w = side * (half + 2.4);
          // the slab texture is 2.4m; without UVs the pavement is flat colour
          const u = 4.8 / 2.4;
          let runStart = null;
          const flush = (t1) => {
            if (runStart === null) return;
            const [qx, qz] = at(w, runStart), [rx, rz] = at(w, t1);
            ribbon(walk, qx, qz, rx, rz, 4.8, KERB_H, walkN);
            const v = (t1 - runStart) / 2.4;
            walkUv.push(0, 0, v, 0, v, u, 0, 0, v, u, 0, u);
            // the kerb face looks back at the road it edges; it runs with its pavement
            const [ka, kb] = at(kx, runStart), [kc, kd] = at(kx, t1);
            wall(kerb, kerbN, ka, kb, kc, kd, 0, KERB_H, -nx * side, -nz * side);
            runStart = null;
          };
          for (let t = s0; t < s1; t += STEP) {
            const t2 = Math.min(s1, t + STEP);
            if (clear(w, t, t2)) { if (runStart === null) runStart = t; }
            else flush(t);
          }
          flush(s1);
        }
      }
    }

    const emit = (arr, mat, nrm, uv, shadow) => {
      if (!arr.length) return;
      const g = new THREE.BufferGeometry();
      g.userData.owned = true;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3));
      if (nrm) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
      if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = !!shadow;
      group.add(m);
    };
    // lit paint (assets.js): straight up, and it takes the shadows falling across the road
    const up = (arr) => { const n = new Float32Array(arr.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; return n; };
    emit(white, A.mat.paint, up(white), null, true);
    emit(warm, A.mat.paintWarm, up(warm), null, true);
    emit(kerb, A.mat.kerbFace, kerbN, null, true);   // granite (roadLook.js kerbStone), and a car's shadow runs up it
    emit(walk, A.mat.walkDistrict ?? A.mat.walk, walkN, walkUv, true);
  }

  /**
   * A signal head on every approach to every signalised junction, wired to the
   * same pure phase function the traffic reads. Lenses are one instanced mesh
   * per chunk whose colours are rewritten each frame.
   */
  *#signals(tick, edgeIds, group, key) {
    const A = this.assets;
    const posts = [], arms = [], lens = [], meta = [];
    const seen = new Set();
    const sigBatch = this.catalogue ? new InstanceBatch(this.catalogue) : null;
    const ly = (x, z) => this.district.elevationAt(x, z);

    /* Which approach at a junction carries the overhead gantry.
       The LOWEST-numbered wide edge at the node, cached. Lowest rather than a
       hash so it cannot depend on which chunk reached the node first: a node on
       a chunk seam is built from either side and must choose the same arm both
       times, or the board appears and disappears as you drive past. */
    /* Junction paint: stop lines and lane arrows.
       Kept here rather than in #streetFurniture because both are positioned
       from the APPROACH -- they need the junction node, the direction into it
       and the crossing depth, all of which this function already has and that
       one does not. */
    const jpaint = [];
    /* One triangle, laid flat, wound so it always faces UP.
       A.mat.paint is FrontSide, and the (forward, lateral) basis these shapes
       are built in is left-handed with respect to world XZ -- so the natural
       corner order emits a downward normal and the paint is invisible from
       above. Measured before fixing: 11,485 of 12,191 junction triangles faced
       down. Rather than hand-order the corners of every shape and get one of
       them wrong, the winding is corrected HERE, once, for every caller. It is
       the same trap `ribbon()` hit on the kerbs -- see the note in
       #streetFurniture about half the pavements coming out black. */
    const tri = (ax, az, bx, bz, cx, cz) => {
      // +Y component of (b-a) x (c-a) for points in the XZ plane
      const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      if (ny < 0) { const tx = bx, tz = bz; bx = cx; bz = cz; cx = tx; cz = tz; }
      jpaint.push(ax, 0.021 + ly(ax, az), az,
                  bx, 0.021 + ly(bx, bz), bz,
                  cx, 0.021 + ly(cx, cz), cz);
    };
    /* A rectangle from a centre, a forward unit vector and half-extents.
       `along` runs with the traffic, `across` is lateral. */
    const rect = (cx, cz, fx, fz, along, across) => {
      const lx = -fz, lz = fx;
      const p = (a, b) => [cx + fx * a + lx * b, cz + fz * a + lz * b];
      const [x0, z0] = p(-along, -across), [x1, z1] = p(along, -across);
      const [x2, z2] = p(along, across), [x3, z3] = p(-along, across);
      tri(x0, z0, x1, z1, x2, z2);
      tri(x0, z0, x2, z2, x3, z3);
    };
    /* A lane arrow pointing the way the traffic goes. `turn` bends the head:
       0 straight, -1 left, +1 right. */
    /* Sized like real road paint, not like a UI icon.
       The first pass used a 0.34m shaft and a 1.1m head, which is correct for
       an arrow you look at from two metres and invisible from the thirty
       metres a driver actually reads it at -- a few pixels, swamped by the
       lane dividers either side. A UK/US lane arrow is about 5m long and
       1.7m across the head, and at that size it reads from the stop line. */
    const arrow = (cx, cz, fx, fz, turn = 0) => {
      const lx = -fz, lz = fx;
      const p = (a, b) => [cx + fx * a + lx * b, cz + fz * a + lz * b];
      rect(cx + fx * -0.9, cz + fz * -0.9, fx, fz, 2.1, 0.28);
      if (turn === 0) {
        const [tx, tz] = p(2.6, 0);
        const [bx, bz] = p(0.9, -0.85), [dx2, dz2] = p(0.9, 0.85);
        tri(bx, bz, tx, tz, dx2, dz2);
      } else {
        // an elbow into the turn, then a head on the end of it
        rect(...p(1.2, turn * 0.85), lx * turn, lz * turn, 1.1, 0.28);
        const [tx, tz] = p(1.2, turn * 2.5);
        const [bx, bz] = p(2.05, turn * 1.15), [dx2, dz2] = p(0.35, turn * 1.15);
        tri(bx, bz, tx, tz, dx2, dz2);
      }
    };

    for (const ei of edgeIds) {
      yield* tick('signals');
      const e = this.graph.edges[ei];
      if (e.class === 'freeway' || e.class === 'ramp') continue;
      for (const end of [e.a, e.b]) {
        const node = this.nodeById.get(end);   // 1789 nodes; a scan per approach is not free
        if (!node || (node.kind !== 'cross' && node.kind !== 'tee')) continue;
        const tag = `${ei}:${end}`;
        if (seen.has(tag)) continue;
        seen.add(tag);

        // approach direction: from the edge's far end back into this junction
        const pts = this.#oriented(e, node);
        if (!pts) continue;
        const ux = pts[0][0] - pts[1][0], uz = pts[0][1] - pts[1][1];
        const L = Math.hypot(ux, uz) || 1;
        const dx = ux / L, dz = uz / L;             // points INTO the junction
        const half = e.width / 2;
        const jh = Math.max(half, (this.junctionHalf ??= junctionHalves(this.graph.edges)).get(end) ?? 0);   // clear the CROSSING road (traffic.js junctionHalves)
        const back = jh + 1.2 + ZEBRA_DEPTH + 1.0;
        // mounted on the right of the approach, at the stop line
        // the mast stands level with the stop line, behind the crossing
        /* On the pavement, 0.7 m behind the kerb. It stood 1.2 m out in the
           carriageway, its foot a kerb's height off the tarmac, at 1,263 of
           1,274 approaches (tools/inspect.mjs, 2026-12-22). Where another road
           or a shop front takes that spot it moves along or back; a stub between
           two junctions run together has no pavement at all, and gets no mast. */
        let px, pz, stands = false;
        for (let k = 0; k < 21 && !stands; k++) {                        // 0-9 m up the kerb, then the same 3 and 6 m further in
          const up = (k % 7) * 1.5, out = half + 0.7 + Math.floor(k / 7) * 3;
          px = node.x - dx * (back + up) - dz * out; pz = node.y - dz * (back + up) + dx * out;
          stands = this.district.tarmacDepth(px, pz) >= 0.3 && !inBuilding(this.district, px, pz);
        }
        const yaw = Math.atan2(-dz, dx);

        // One set of lanterns per Little Tokyo junction: its first street's, whichever chunks build the others (a Set per chunk lit a corner on a seam twice).
        if (node.kind === 'cross' && ei === this.#firstArm(end) && this.district.districtAt?.(node.x, node.y) === 'LITTLE TOKYO') {
          /* Globe lanterns on the four corners: black posts with old-style
             globes stand at every corner of the crossing in Arun's night photos.
             Kit props through the signal batch (no new draws); a corner whose
             point is not pavement -- a fifth road, a plaza -- gets none. */
          if (sigBatch) {
            for (const a of [-1, 1]) for (const b of [-1, 1]) {
              const r = half + 2.4, lx = node.x + (dx * a - dz * b) * r, lz = node.y + (dz * a + dx * b) * r;
              if (this.district.tarmacDepth(lx, lz) < 0.8 || inBuilding(this.district, lx, lz)) continue;
              sigBatch.add('props/double_lantern_lamp', placeAsset(lx, KERB_H + ly(lx, lz), lz, Math.atan2(-(dz * a + dx * b), dx * a - dz * b)));
            }
          }
        }

        // Keep complex junctions clear of overlapping lane arrows.
        if (this.#nodeDegree(end) >= 5) continue;

        /* Stop line and lane arrows.
           Traffic keeps RIGHT here -- traffic.js:#laneOffset returns a positive
           offset "right of the centreline" and #shift applies it along
           (-dz, dx) -- so the approach lanes are the right half of the
           carriageway and the paint only covers that half. Painting the full
           width would put a stop line across the oncoming side. */
        // Match the clearance used by traffic even on unpainted crossings.
        const stopBack = jh + 1.2 + ZEBRA_DEPTH + 1.6;
        const sx = node.x - dx * stopBack + -dz * (half / 2);
        const sz = node.y - dz * stopBack + dx * (half / 2);
        rect(sx, sz, dx, dz, 0.18, half / 2 - 0.3);

        /* Lane count from METRES, the same derivation the lane dividers use --
           the file's `lanes` field is a planning number and disagrees with the
           width on most edges. */
        const lanes = Math.max(1, Math.round((half - 1.8) / 3.6));
        const laneW = (half - 1.0) / lanes;
        // Restrict arrows to turn lanes to leave the through lanes clear.
        for (let i = 0; i < lanes; i++) {
          const isTurn = (lanes > 1 && i === lanes - 1) || (lanes > 2 && i === 0);
          if (!isTurn) continue;
          const off = laneW * (i + 0.5);
          const ax2 = node.x - dx * (stopBack + 9) + -dz * off;
          const az2 = node.y - dz * (stopBack + 9) + dx * off;
          // kerbside lane turns right, the lane against the centre turns left
          const turn = lanes > 1 && i === lanes - 1 ? 1
                     : lanes > 2 && i === 0 ? -1 : 0;
          arrow(ax2, az2, dx, dz, turn);
        }

        if (!stands) continue;
        const axis = Math.abs(dx) > Math.abs(dz) ? 0 : 1;
        if (sigBatch) {
          /* The authored mast, with the lenses this file already drives sitting
             on its head. Only the POSTS become an asset -- the lens cluster
             stays an InstancedMesh because updateSignals() rewrites its
             colours every frame from the same phase function the traffic
             reads, and an authored lamp cannot be recoloured per instance. */
          sigBatch.add('props/traffic_signal',
            placeAsset(px, KERB_H + ly(px, pz), pz, Math.atan2(-dx, -dz)));
          for (let k = 0; k < 3; k++) {
            /* One lens stretched THROUGH the head (0.13 half-depth), so it
               domes out of both faces. It used to sit 0.24 m past the mast:
               behind the housing for the traffic it governs, which could only
               read the far-side signal. Both faces are the same axis, so one
               instance colours them correctly. */
            lens.push(mat4(px, KERB_H + 3.82 - k * 0.32, pz,
              -yaw, 2.2, 1, 1));
          }
          /* ONE gantry per junction, on ONE approach (2026-09-14).
             This used to run per approach, so a wide crossroads got a board on
             every arm. Counted over the district file: 620 gantries across 337
             junctions, and 200 of those junctions carried TWO OR MORE -- 138
             with two, 42 with three, 19 with four, one with five. Standing at
             such a junction you are looking at a wall of identical boards
             facing different ways, which is what "so many boards on the road,
             next to each other, of no use" means.
             `gantryArm` is chosen once per NODE, so exactly one approach can
             carry it and the choice is stable per city seed. */
          /* OFF by default (2026-09-24, Arun: "remove that board ... red or
             orange top"): stretched to span a 30-44 m road, the kit's 9.1 m
             gantry read as a red-and-cream bridge closing the end of every
             wide street. ?gantries brings it back. */
          if (GANTRIES && e.width > 26 && ei === this.#gantryArm(end)) {
            /* STRETCHED ACROSS ITS ROAD, not scaled up (2026-09-14).
               props/sign_gantry is 9.1 m wide and 6.8 m tall, and the gate
               above only ever offers it roads WIDER than 26 m -- so at native
               size both legs stood in the middle of a 26-44 m carriageway
               instead of spanning it. That is the board you meet planted in
               the road.
               The scale has to be NON-UNIFORM, which is why this builds its own
               matrix instead of calling place(): scaling a 9.1 m gantry up to
               span 38 m uniformly also makes it 28 m TALL, a signpost the size
               of an office block. Width follows the road; height stays put. */
            const gx = Math.min(4.6, (e.width + 4.0) / 9.1);
            /* The beam is local +X and must lie ACROSS the road, and this yaw
               is the one that does it. A co-agent changed it to
               atan2(-dz, dx) with the right reasoning and the wrong result --
               three.js rotY(t) sends local +X to (cos t, 0, -sin t), so for a
               road direction (dx, dz) into the junction:

                 atan2(-dx, -dz) -> beam (-dz, dx)   |beam . road| = 0.00  ACROSS
                 atan2(-dz,  dx) -> beam ( dx, dz)   |beam . road| = 1.00  ALONG

               Checked for an east road, a north road and a diagonal; the dot
               product is 0.00 and 1.00 respectively in all three. The second
               form turns the gantry down the carriageway, and since gx stretches
               local X it would lay a 31-42 m board along the middle of the road
               instead of spanning it. */
            const gYaw = Math.atan2(-dx, -dz);
            _ge.set(0, gYaw, 0);
            sigBatch.add('props/sign_gantry', new THREE.Matrix4().compose(
              _gv.set(node.x - dx * (back + 3), KERB_H + ly(node.x, node.y), node.y - dz * (back + 3)),
              _gq.setFromEuler(_ge),
              _gs.set(gx, 1, 1),
            ));
          }
        } else {
          posts.push(mat4(px, KERB_H, pz, -yaw, 0.11, 3.9, 0.11));
          arms.push(mat4(px + dx * 1.1, KERB_H + 3.75, pz + dz * 1.1, -yaw, 2.4, 0.1, 0.1));
          // backing box, so a lens reads as a lamp rather than a floating dot
          arms.push(mat4(px + dx * 2.24, KERB_H + 2.62, pz + dz * 2.24, -yaw, 0.1, 1.06, 0.34));
          for (let k = 0; k < 3; k++) {
            lens.push(mat4(px + dx * 2.1, KERB_H + 3.35 - k * 0.3, pz + dz * 2.1, -yaw, 1, 1, 1));
          }
        }
        meta.push({ node: node.id, axis, base: lens.length - 3 });
        /* Little Tokyo: a pedestrian lamp pair beside the mast -- stop over
           walk -- lit from this approach's own phase: walk when its cars are
           red. Two more lens instances, recoloured in updateSignals. */
        if (this.district.districtAt?.(node.x, node.y) === 'LITTLE TOKYO') {
          for (let k = 0; k < 2; k++) lens.push(mat4(px - dz * 0.36 + dx * 0.12, KERB_H + 2.45 - k * 0.3, pz + dx * 0.36 + dz * 0.12, -yaw, 0.8, 0.8, 0.8));
          meta.push({ node: node.id, axis, base: lens.length - 2, ped: true });
        }
      }
    }

    if (!lens.length) return;
    const inst = (list, m2) => {
      /* Never build a zero-count InstancedMesh. With the catalogue loaded the
         authored mast replaces the box posts and arms, so both lists are
         EMPTY here -- and an InstancedMesh with count 0 owns a zero-byte
         instanceMatrix buffer that WebGPU refuses to bind:
           "Binding size for [Buffer ...UniformBuffer_N_(vertex)] is zero"
         once per mesh per frame, ~100 errors a second across the near
         chunks. The guard is the whole fix. */
      if (!list.length) return null;
      const mesh = new THREE.InstancedMesh(A.geo.box, m2, list.length);
      list.forEach((mm, i) => mesh.setMatrixAt(i, mm));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    if (jpaint.length) {
      const pg = new THREE.BufferGeometry();
      pg.userData.owned = true;
      pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(jpaint), 3));
      { const n = new Float32Array(jpaint.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; pg.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }   // lit paint needs an up normal
      pg.computeBoundingSphere();
      const jm = new THREE.Mesh(pg, A.mat.paint);
      jm.receiveShadow = true;
      group.add(jm);
    }
    if (sigBatch) this.sigPlaced.set(key, sigBatch);        // read once by #things: a mast is something to walk into
    if (sigBatch) sigBatch.emit(group, { shadow: false, lod: 1 }).then(() => { group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); group.needsUpdate = true; })   // late-landing signal masts join the bundle too
      .catch((e) => console.warn('signals failed:', e.message));
    inst(posts, A.mat.pole);
    inst(arms, A.mat.pole);
    const lensMesh = new THREE.InstancedMesh(
      A.geo.lens ?? new THREE.SphereGeometry(0.11, 8, 6),
      /* Basic, not Standard: instanceColor multiplies the DIFFUSE term, so an
         emissive-white Standard material renders every lens white no matter
         what colour the phase says it is. A lens is self-luminous anyway. */
      A.mat.signalLamp,      // one for the city: a new one for every block was never freed
      lens.length,
    );
    lens.forEach((mm, i) => lensMesh.setMatrixAt(i, mm));
    lensMesh.instanceMatrix.needsUpdate = true;
    if (lens.length) lensMesh.setColorAt(0, _colour.setHex(0xffffff));
    // only the colours change per frame; the transforms are fixed
    lensMesh.computeBoundingSphere();
    group.add(lensMesh);
    this.signalsByChunk.set(key, { mesh: lensMesh, meta });
  }

  /** Metres from a junction to where an edge's kerb and pavement begin. A narrowed street's start at the kerb of the road it meets. */
  #kerbStart(e, id) {
    const jh = Math.max(e.width / 2, (this.junctionHalf ??= junctionHalves(this.graph.edges)).get(id) ?? 0);
    return e.narrow && jh > e.width / 2 ? jh : Math.min(jh, 11) + 2;
  }
  /**
   * The pavement round the corners of a junction with a narrowed street. The
   * ribbons beside the roads stop short of each other there, and the block's own
   * corner no longer reaches the kerb: a rounded piece, and the kerb along it.
   */
  #kerbCorners(id, walk, walkN, walkUv, kerb, kerbN, wall) {
    if (!this.edgesByNode) { this.edgesByNode = new Map(); for (const e of this.graph.edges) for (const n of [e.a, e.b]) (this.edgesByNode.get(n) ?? this.edgesByNode.set(n, []).get(n)).push(e); }
    const node = this.nodeById.get(id), es = (this.edgesByNode.get(id) ?? []).filter((e) => e.class !== 'freeway' && e.class !== 'ramp');
    if (!node || es.length < 2 || !es.some((e) => e.narrow)) return;
    const arms = es.map((e) => { const p = this.#oriented(e, node); const dx = p[1][0] - p[0][0], dz = p[1][1] - p[0][1], l = Math.hypot(dx, dz) || 1; return { dx: dx / l, dz: dz / l, a: Math.atan2(dz, dx), h: e.width / 2, k: this.#kerbStart(e, id), narrow: e.narrow }; }).sort((p, q) => p.a - q.a);
    for (let i = 0; i < arms.length; i++) {
      const A = arms[i], B = arms[(i + 1) % arms.length];
      let turn = B.a - A.a; if (turn <= 0) turn += 2 * Math.PI;
      if (turn < 1.05 || turn > 2.1 || !(A.narrow || B.narrow)) continue;
      // A's side towards B is +90 degrees of its heading, B's towards A is -90
      const P = [node.x + A.dx * A.k - A.dz * A.h, node.y + A.dz * A.k + A.dx * A.h], Q = [node.x + B.dx * B.k + B.dz * B.h, node.y + B.dz * B.k - B.dx * B.h];
      if (Math.hypot(P[0] - Q[0], P[1] - Q[1]) < 0.1) continue;
      const s = Math.sin(turn), c = [(A.h * B.dx + B.h * A.dx) / s, (A.h * B.dz + B.h * A.dz) / s];   // the kerb lines' crossing, from the node
      const C = [node.x + c[0], node.y + c[1]], I = [P[0] + Q[0] - C[0], P[1] + Q[1] - C[1]];
      if (this.district.tarmacDepth((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2) < -0.5) continue;           // a third road runs there
      const N = 5, pts = [];
      for (let j = 0; j <= N; j++) { const t = j / N, u = 1 - t; pts.push([u * u * P[0] + 2 * u * t * C[0] + t * t * Q[0], u * u * P[1] + 2 * u * t * C[1] + t * t * Q[1]]); }
      for (let j = 0; j < N; j++) {
        const a = pts[j], b = pts[j + 1], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez);
        if (l < 1e-3) continue;
        const mx = (a[0] + b[0]) / 2 - I[0], mz = (a[1] + b[1]) / 2 - I[1], sg = -ez * (node.x - a[0]) + ex * (node.y - a[1]) > 0 ? 1 : -1;
        wall(kerb, kerbN, a[0], a[1], b[0], b[1], 0, KERB_H, (-ez / l) * sg, (ex / l) * sg);
        if (Math.hypot(mx, mz) < 0.05) continue;
        const up = (a[1] - I[1]) * (b[0] - I[0]) - (a[0] - I[0]) * (b[1] - I[1]) > 0, tri = up ? [I, a, b] : [I, b, a];
        for (const q of tri) { walk.push(q[0], KERB_H, q[1]); walkN.push(0, 1, 0); walkUv.push(q[0] / 2.4, q[1] / 2.4); }
      }
    }
  }

  /** The lowest-numbered street at a junction, the same from every chunk that asks. */
  #firstArm(id) {
    if (!this._firstArm) {
      this._firstArm = new Map();
      this.graph.edges.forEach((e, i) => { if (e.class !== 'freeway' && e.class !== 'ramp') for (const n of [e.a, e.b]) if (!this._firstArm.has(n)) this._firstArm.set(n, i); });
    }
    return this._firstArm.get(id);
  }

  /** Repaint every lens from the clock. Called once a frame from main. */
  updateSignals(t) {
    if (!this.signalsByChunk.size) return;
    const c = _colour;
    for (const { mesh, meta } of this.signalsByChunk.values()) {
      for (const m of meta) {
        const state = signalState(m.node, 0, m.axis, t);
        if (m.ped) {   // pedestrian pair: red man while cars flow, green man while they are held
          const walk = state === 'red';
          mesh.setColorAt(m.base, c.setHex(walk ? 0x2a0a08 : 0xff2a1c));
          mesh.setColorAt(m.base + 1, c.setHex(walk ? 0x2bd85a : 0x0a1408));
          continue;
        }
        const cols = LAMP_COLOURS[state];
        for (let k = 0; k < 3; k++) mesh.setColorAt(m.base + k, c.setHex(cols[k]));
      }
      mesh.instanceColor.needsUpdate = true;
    }
  }

  /** The edge polyline oriented so its FIRST point is the one nearest `node`. */
  #oriented(e, node) {
    const p = e.points;
    if (!p || p.length < 2) return null;
    const head = Math.hypot(p[0][0] - node.x, p[0][1] - node.y);
    const tail = Math.hypot(p[p.length - 1][0] - node.x, p[p.length - 1][1] - node.y);
    return head <= tail ? p : p.slice().reverse();
  }

  #polyLen(pts) {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return L;
  }

  /**
   * One chunk, as a resumable sequence of steps. Every `yield` is a point
   * where update()'s budget pump may park the build until next frame; all
   * state lives in generator locals, and `group` stays out of the scene
   * until the final step, so a parked build is invisible rather than half
   * a street. Yield placement is load-bearing: between sections, and inside
   * the two per-item loops that dominate the cost (building massing,
   * per-segment furniture).
   */
  *#buildSteps(ix, iz, group, chunkDist2 = 0) {
    const A = this.assets;
    const k = ck(ix, iz);
    let tLast = performance.now();
    /* A slice is the work BETWEEN two yields, and the budget only holds if
       every step calls tick(). `label` names the step so the worst slice can
       be attributed instead of guessed at: districtWorld.worstSlice keeps the
       longest one seen, and `?slices` logs anything over 8 ms as it happens.
       Costs one string compare per tick. */
    const self = this;
    let tLabel = 'start';
    /* A hard break between phases. It must reset the clock too: a bare `yield`
       left tLast pointing at the previous frame, so the next slice measured the
       time the generator sat PARKED and every worst-slice number was fiction. */
    const brk = function* (label) {
      const now = performance.now();
      const slice = now - tLast;
      if (slice > (self.worstSlice?.ms ?? 0)) self.worstSlice = { ms: slice, step: tLabel, chunk: k };
      if (LOG_SLICES && slice > 8) console.info(`[slice] ${slice.toFixed(1)}ms after ${tLabel} (chunk ${k})`);
      if (label) tLabel = label;
      yield;
      tLast = performance.now();
    };
    const tick = function* (label) {
      const now = performance.now();
      const slice = now - tLast;
      if (slice > (self.worstSlice?.ms ?? 0)) self.worstSlice = { ms: slice, step: tLabel, chunk: k };
      if (LOG_SLICES && slice > 8) console.info(`[slice] ${slice.toFixed(1)}ms after ${tLabel} (chunk ${k})`);
      if (label) tLabel = label;
      if (slice >= 1.8) {
        yield;
        tLast = performance.now();
      }
    };

    /* --- carriageway: one quad per segment, all merged into one mesh ---
       Overlaps at junctions are coplanar and the same colour, so the depth
       fight they provoke is invisible — far cheaper than mitring every join. */
    const D = this.district;
    const boxes = [];              // solid obstacles and footprints in this chunk
    const spanParts = new Map(), spanHeads = [];   // world/spans.js: pier/fascia/railing/soffit geo by material key, and its lamp heads
    const segs = this.segByChunk.get(k) ?? [];
    const square = { x0: ix * CHUNK, z0: iz * CHUNK, x1: (ix + 1) * CHUNK, z1: (iz + 1) * CHUNK };
    const stand = (sp) => {
      for (const p of sp.parts) (spanParts.get(p.mat) ?? spanParts.set(p.mat, []).get(p.mat)).push(p.geo);
      for (const b of sp.solids) boxes.push(b);
      for (const lp of sp.lamps ?? []) spanHeads.push(lp);
    };
    for (const id of this.spanByChunk.get(k) ?? []) { yield* tick('spans'); stand(buildSpan(D.segments[id], D, { bounds: square })); }
    yield* tick('quay');
    stand(buildQuay(D, square));                 // the parapet along the water beside a road
    if (segs.length) {
      const pos = [], nor = [], uv = [], lane = [];
      /* Structure under and beside any road that leaves the ground.
         Sampling deck height per corner made a bridge a ramp rather than a
         decal -- but only the top surface. From the bank you looked straight
         under the approach to the ground: no side faces, and the parapet in
         water.js sits at the fixed span height, so it neither follows the
         ramp nor exists on it. Both are emitted HERE, per segment, from the
         same corner heights the tarmac uses, so they cannot disagree with it. */
      const sk = [], skN = [], skUv = [];      // skirt: deck edge down to ground
      /* Every quad here is emitted through `face`, which checks the geometric
         normal of the first triangle against the normal the caller INTENDS and
         reverses the corner order if they disagree. The two edges of a road
         face opposite ways but are built by the same code, so hand-ordering
         the corners gets exactly one side back-culled -- the junction paint
         hit the identical trap (see tri() in #signals). Correct once, here. */
      const face = (out, nrm, uvs, c0, c1, c2, c3, n, uvq) => {
        const e1 = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]];
        const e2 = [c2[0] - c0[0], c2[1] - c0[1], c2[2] - c0[2]];
        const g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const flip = g[0] * n[0] + g[1] * n[1] + g[2] * n[2] < 0;
        const [p0, p1, p2, p3] = flip ? [c0, c3, c2, c1] : [c0, c1, c2, c3];
        const [t0, t1, t2, t3] = flip ? [uvq[0], uvq[3], uvq[2], uvq[1]] : uvq;
        out.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
        for (let i = 0; i < 6; i++) nrm.push(n[0], n[1], n[2]);
        uvs.push(...t0, ...t1, ...t2, ...t0, ...t2, ...t3);
      };
      const wall = (out, nrm, uvs, ax, ay, az, bx, by, bz, y0a, y0b, ox, oz) => {
        // a vertical quad from (a,b) at heights [y0..ay],[y0..by], facing (ox,oz)
        const L = Math.hypot(bx - ax, bz - az) / 2.4;
        const ha = (ay - y0a) / 2.4, hb = (by - y0b) / 2.4;
        face(out, nrm, uvs, [ax, y0a, az], [bx, y0b, bz], [bx, by, bz], [ax, ay, az],
             [ox, 0, oz], [[0, 0], [L, 0], [L, hb], [0, ha]]);
      };
      const top = (out, nrm, uvs, ax, ay, az, bx, by, bz, ox, oz, t) => {
        // the parapet's cap, `t` thick, spanning from the edge inward
        const ix = -ox * t, iz = -oz * t;
        const L = Math.hypot(bx - ax, bz - az) / 2.4;
        face(out, nrm, uvs, [ax, ay, az], [bx, by, bz], [bx + ix, by, bz + iz], [ax + ix, ay, az + iz],
             [0, 1, 0], [[0, 0], [L, 0], [L, t / 2.4], [0, t / 2.4]]);
      };
      for (const id of segs) {
        yield* tick('roads+spans');
        const s = this.district.segments[id];
        const dx = s.bx - s.ax, dz = s.bz - s.az;
        const L = Math.hypot(dx, dz) || 1;
        const nx = (-dz / L) * s.half, nz = (dx / L) * s.half;
        const q = [
          [s.ax + nx, s.az + nz], [s.bx + nx, s.bz + nz],
          [s.bx - nx, s.bz - nz], [s.ax - nx, s.az - nz],
        ];
        /* Compact city: a split segment (playArea.js segmentSplit) lays only
           its own stretches here, [lo, hi) metres along; the quad of each is
           cut from the whole one, so deck heights, UV pitch and the skirt read
           exactly as the unsplit road would. `null` is the whole segment. */
        const pieces = this.segPieces.get(`${k}|${id}`) ?? null;
        const quads = pieces ? pieces.map(([lo, hi]) => {
          const a = lo / L, b = hi / L;
          const pq = [
            [q[0][0] + (q[1][0] - q[0][0]) * a, q[0][1] + (q[1][1] - q[0][1]) * a],
            [q[0][0] + (q[1][0] - q[0][0]) * b, q[0][1] + (q[1][1] - q[0][1]) * b],
            [q[3][0] + (q[2][0] - q[3][0]) * b, q[3][1] + (q[2][1] - q[3][1]) * b],
            [q[3][0] + (q[2][0] - q[3][0]) * a, q[3][1] + (q[2][1] - q[3][1]) * a],
          ];
          pq.lo = lo; pq.hi = hi;
          return pq;
        }) : [Object.assign(q, { lo: 0, hi: L })];
        /* Deck height: sampled at the two END CENTRES, then applied flat across
           the width. Sampling each CORNER instead made a road ramp along AND
           bank across, and spanHeight is a cliff -- full height inside a band
           of half+5.5 about the bridge polyline, zero outside it. Where the
           road graph does not sit exactly on that polyline (on HALSTEAD LIFT
           BRIDGE it runs ~16 m west of it) one kerb landed inside the band and
           the other outside, so the signature bridge was banked 7.6 m across
           its 28 m width for 480 m, with one kerb on the ground. 51 of the
           163 elevated segments had their two long edges more than a metre
           apart. A real deck is flat across and ramped along, which is exactly
           what sampling the centreline gives. */
        /* ...and sampled ALONG the centreline too (District.deckProfile: ~4 m samples, merged to chords), on any
           segment that is lifted at an end or its middle (2026-09-25). The river
           bridges are arches now (district.js, 0 at both end nodes), and a
           BROADWAY deck segment ends at grade at both ends: end-centre
           interpolation drew it flat on the water while the car rode a 3.7 m
           crown -- an invisible road over a visible one. spans.js samples the
           same knots (deckProfile), so tarmac, fascia and parapet agree.
           Cost: one quad per 16 m of arch road instead of one per segment,
           ~+40 triangles a bridge; no draws. Ground roads keep one quad. */
        const prof = deckProfile(D, s);
        const deckY = (px, pz) => {
          const t = L > 0.001 ? Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / (L * L))) : 0;
          return profileAt(prof, t * L);
        };
        if (prof.knots.length > 2) {
          // cut every quad at the profile's knots, so the tarmac bends where the deck does
          const cutQ = [];
          for (const pq of quads) {
            const ts = [pq.lo, ...prof.knots.filter((t) => t > pq.lo + 0.01 && t < pq.hi - 0.01), pq.hi];
            for (let i = 0; i < ts.length - 1; i++) {
              const a = ts[i] / L, b = ts[i + 1] / L;
              const sq = [
                [q[0][0] + (q[1][0] - q[0][0]) * a, q[0][1] + (q[1][1] - q[0][1]) * a],
                [q[0][0] + (q[1][0] - q[0][0]) * b, q[0][1] + (q[1][1] - q[0][1]) * b],
                [q[3][0] + (q[2][0] - q[3][0]) * b, q[3][1] + (q[2][1] - q[3][1]) * b],
                [q[3][0] + (q[2][0] - q[3][0]) * a, q[3][1] + (q[2][1] - q[3][1]) * a],
              ];
              sq.lo = ts[i]; sq.hi = ts[i + 1];
              cutQ.push(sq);
            }
          }
          quads.length = 0; quads.push(...cutQ);
        }
        for (const pq of quads) {
          for (const [px, pz] of [pq[0], pq[1], pq[2], pq[0], pq[2], pq[3]]) {
            pos.push(px, deckY(px, pz), pz);
            nor.push(0, 1, 0);
          }
          // the tile is 18.4m square; stretching one across a 34m carriageway is
          // what turned every arterial into a car park with faint stripes on it.
          // Measured from the segment's start, so a split stretch tiles on unbroken.
          const v0 = pq.lo / 18.4, v = pq.hi / 18.4, u = (s.half * 2) / 18.4;
          uv.push(v0, 0, v, 0, v, u, v0, 0, v, u, v0, u);
          const h = s.half;
          lane.push(0, h, 0, h, 1, h, 0, h, 1, h, 1, h);   // aLane: across 0..1 + half-width, for the tarmac's wheel-path wear
        }

        // elevated? then this segment gets sides
        const e0 = deckY(q[0][0], q[0][1]), e1 = deckY(q[1][0], q[1][1]);
        const e3 = deckY(q[3][0], q[3][1]), e2 = deckY(q[2][0], q[2][1]);
        if (Math.max(e0, e1, e2, e3, prof.peak) > 0.12) {   // peak: an arch segment is at grade at both ends
          /* Piers, fascia, railing, soffit, lamps, joints, abutment --
             world/spans.js -- come from spanByChunk, above. Here only: does it
             stand on piers? NOT on the signature bridge: world/liftBridge.js
             builds that one whole, its own piers and railings included. */
          const sp = signatureBridge(s, D) ? null : buildSpan(s, D, { probe: true });
          const ground = (px, pz) => (D.inWater && D.inWater(px, pz) ? -2.6 : 0);
          for (const [a, b, ox, oz] of quads.flatMap((pq) => [
            [pq[0], pq[1],  nx / s.half,  nz / s.half],   // one edge, facing out
            [pq[3], pq[2], -nx / s.half, -nz / s.half],   // the other
          ])) {
            const ya = deckY(a[0], a[1]), yb = deckY(b[0], b[1]);   // the deck's own height, so the skirt and parapet cannot disagree with the tarmac
            /* Over water, or wherever spans.js carries this deck on piers, the
               skirt is the 0.9 m soffit band those piers hold up -- not a dam to
               the riverbed, and not a wall with the piers hidden inside it. On a
               land embankment it stays a wall. `carried` is the UNCLIPPED answer,
               so every chunk drawing this segment's skirt agrees which it is. */
            const carried = !!(sp && sp.carried);
            wall(sk, skN, skUv, a[0], ya, a[1], b[0], yb, b[1],
                 skirtFoot(ya, carried || D.inOpenWater?.(a[0], a[1]), s.cls),
                 skirtFoot(yb, carried || D.inOpenWater?.(b[0], b[1]), s.cls), ox, oz);
            /* The parapet used to be a blank 1 m wall along this edge -- the
               single worst thing about a bridge here. world/spans.js builds a
               low upstand and a post-and-rail railing you can see the water
               through, and returns the matching collision boxes in sp.solids,
               so both the geometry and the barrier come from one place. */
          }
        }
      }
      const concrete = this.catalogue?.materials.get('concrete_cast') ?? A.mat.kerbFace;
      for (const [arr, nrm, uvs] of [[sk, skN, skUv]]) {
        if (!arr.length) continue;
        const sg = new THREE.BufferGeometry();
        sg.userData.owned = true;
        sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3));
        sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
        sg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
        const sm = new THREE.Mesh(sg, concrete);
        sm.castShadow = true; sm.receiveShadow = true;
        group.add(sm);
      }
      const g = new THREE.BufferGeometry();
      g.userData.owned = true;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      g.setAttribute('aLane', new THREE.BufferAttribute(new Float32Array(lane), 2));
      const road = new THREE.Mesh(g, A.mat.tarmac);
      road.receiveShadow = true;
      group.add(road);
      /* Road wear (world/decals.js): repairs, oil, rubber, kerb salt, gully
         stains -- ONE instanced draw a chunk. Seeded per road SEGMENT and per
         junction NODE, so the chunk next door generates the identical stream and
         `bounds` keeps only its own half: no doubled wear at a seam. Built inside
         the generator, so it lands before the bundle records. Measured district
         wide: mean 111 a chunk, worst 308, cap 400, ~0.6 ms. */
      const wear = buildDecals(segs.map((id) => this.district.segments[id]), this.district, 0x5ea1,
        { bounds: { x0: ix * CHUNK, z0: iz * CHUNK, x1: (ix + 1) * CHUNK, z1: (iz + 1) * CHUNK } });
      if (wear.count) {
        const dg = decalGeometry();
        dg.userData.owned = true;
        const dm = new THREE.InstancedMesh(dg, decalMaterial(), wear.count);
        wear.matrices.forEach((m, i) => dm.setMatrixAt(i, m));
        dg.setAttribute('aTile', new THREE.InstancedBufferAttribute(wear.tiles, 2));
        dg.setAttribute('aFade', new THREE.InstancedBufferAttribute(wear.fades, 1));
        dm.instanceMatrix.needsUpdate = true;
        dm.computeBoundingSphere();
        dm.receiveShadow = true;       // no cast: a 12 mm quad's shadow is the road's own
        group.add(dm);
      }
    }
    yield* brk('blocks');

    /* --- blocks: a raised slab is its own kerb, and buildings stand on it --- */
    const blocks = this.blkByChunk.get(k) ?? [];
    const kitPlaced = {};          // kit -> [geometry with matrix applied] (whole Kenney buildings)
    const tokyoParts = [], tokyoBoards = [], tokyoProps = [], tokyoHeads = [];   // Little Tokyo: our own buildings (world/tokyo.js), one mesh per chunk
    /* A board into the chunk's Tokyo atlas mesh (world/tokyoSigns.js). The cell
       is a hash of its world position, so a shop wears the same sign every load;
       a vertical board rolls a quarter turn about its normal so the kanban tile's
       long axis runs up the column. `yaw` is the board's own facing plus the
       building's two turns. */
    const pushTokyoBoard = (bd, M, yaw) => {
      const p = new THREE.Vector3(bd.x, bd.y, bd.z).applyMatrix4(M);
      const cell = boardCell(bd, hash(p.x * 0.37 + bd.y, p.z * 1.3));
      const m = bd.vertical
        ? new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, Math.PI / 2, 'YXZ')), new THREE.Vector3(bd.h, bd.w, 1))
        : mat4(p.x, p.y, p.z, -yaw, bd.w, bd.h, 1);
      tokyoBoards.push({ m, cell });
    };
    const laneRoad = { pos: [], nor: [], uv: [], lane: [] }, laneLines = [], laneSolids = [], laneThings = [];   // the back lanes (world/tokyoLane.js)
    const kerbRails = [];                    // the guard rails among them, for whoever parks a bicycle there
    const artParts = new Map();    // the self-built styles (world/artBuildings.js): material key -> [geo], one mesh per key per chunk; boards and lamps ride tokyoBoards / tokyoHeads
    const slabs = { block: [], park: [], lot: [], vacant: [] };
    const facades = {}, bases = {};
    const roofs = [], glassRoofs = [], crowns = [], masts = [], gables = [];
    const plant = { ac: [], tank: [], hut: [] };
    const slabGeo = A.geo.box;

    let massed = 0;
    for (const bl of blocks) {
      const kind = bl.type === 'park' ? 'park'
                 : bl.type === 'lot' ? 'lot'
                 : bl.type === 'vacant' ? 'vacant' : 'block';
      const slab = mat4(bl.x, 0, bl.y, bl.angle, bl.w, KERB_H, bl.h);
      if (this.district.narrowed && bl.district === 'LITTLE TOKYO') slab.corner = 0.4;   // the kerb's curve is 4 m further out now (#kerbCorners)
      slabs[kind].push(slab);

      // Little Tokyo's park block carries a small shrine at its centre, in the Tokyo mesh
      if (bl.district === 'LITTLE TOKYO' && bl.type === 'park' && !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('notokyo'))) {
        const sh = buildShrine(bl.id);
        const shM = mat4(bl.x, KERB_H, bl.y, bl.angle, 1, 1, 1);
        sh.geo.applyMatrix4(shM);
        tokyoParts.push(sh.geo);
        // the two stone lanterns are warm night-light candidates (the same pool the kanban and lamp heads feed)
        for (const side of [-1, 1]) { const lp = new THREE.Vector3(-2.5, 2.55, side * 3.6).applyMatrix4(shM); tokyoHeads.push({ x: lp.x, y: lp.y, z: lp.z, colour: 0xffb060 }); }
        // the hall is solid (the torii you may drive through, as in life): its centre is 5.2 m behind the apron centre, in the block's frame
        const hca = Math.cos(bl.angle), hsa = Math.sin(bl.angle);
        boxes.push({ x: bl.x + (-5.2) * hca, z: bl.y + (-5.2) * hsa, angle: bl.angle, hw: 1.6, hd: 1.8, height: 3.0, district: bl.district, tokyo: true });
      }
      const arch = ARCHETYPE[bl.type];
      if (!arch) continue;
      if (this.district.lanes.length && bl.district === 'LITTLE TOKYO') {
        const mine = this.district.lanes.filter((l) => l.block === bl.id);
        if (mine.length) {
          yield* tick('lanes');
          const ln = buildLanes(mine, { seed: bl.id, inWall: (x, z, pad) => inBuilding(this.district, x, z, pad), offRoad: (x, z) => this.district.tarmacDepth(x, z) });
          tokyoParts.push(...ln.parts); tokyoHeads.push(...ln.heads); for (const bd of ln.boards) pushTokyoBoard(bd, new THREE.Matrix4(), bd.yaw); laneSolids.push(...ln.solids); laneThings.push(...ln.things); laneLines.push(...ln.lines);
          for (const n of ['pos', 'nor', 'uv', 'lane']) for (const v of ln.road[n]) laneRoad[n].push(v);
        }
      }
      const range = HEIGHT[bl.type] || [10, 20];
      for (const g of this.district.buildingsOf(bl.id)) {
        yield* tick('massing/art/tokyo');
        const scale = DISTRICT_SCALE[bl.district] ?? 1;
        const h = plotHeight(bl, g, range, scale);   // a set piece builds its own height
        // local footprint -> world, through the block's own transform
        const ca = Math.cos(bl.angle), sa = Math.sin(bl.angle);
        const lx = g.x + g.w / 2, lz = g.y + g.d / 2;
        const wx = bl.x + lx * ca - lz * sa;
        const wz = bl.y + lx * sa + lz * ca;
        /* A whole kit building instead of the box, where the district builds that
           way (kitBuildings.js). Height stays in the model's proportion to its
           footprint, so a scaled house is house-height and a skyscraper towers. */
        /* Little Tokyo builds its own (world/tokyo.js): no kit, no generic
           massing, no kit facade dressing. The footprint's street side is found
           by probing tarmac depth around it; the building is built facing +X and
           turned onto that side, then through the block's transform. Its sign
           boards join the chunk's atlas quads. ?notokyo restores the old massing. */
        const noTokyo = typeof location !== 'undefined' && new URLSearchParams(location.search).has('notokyo');
        /* Hoisted: the Tokyo branch below runs FIRST and used to take every
           Little Tokyo footprint, so a style the art router claims (glass
           towers, since 2026-09-13) could never land there. Same roll the art
           branch uses further down, so a footprint resolves to exactly one. */
        /* An authored terrace wins the row plots of its own district, ahead of
           the procedural style. These are the districts artBuildings.js flags
           as a language mismatch -- gable-ended hill terraces for MARROW HILL,
           inter-war render for ASHMOOR -- and at 308-636 triangles against
           brickRow's 1,207 mean they cost a third as much. They go into
           artParts by material key like any other art building, so they merge
           per key per chunk: real library textures, no extra draws. */
        /* A big industrial yard becomes a compound rather than one capped
           warehouse on an empty plot. Same artParts merge as the terraces. */
        if (this.industrial && INDUSTRIAL.has(bl.district) && bl.type === 'yard' && g.w >= 60 && g.d >= 50) {
          const yard = industrialYard(this.industrial, wx * 13.7 + wz * 5.1, g.w / 2, g.d / 2);
          if (yard) {
            const My = new THREE.Matrix4().makeRotationY(-bl.angle);
            My.setPosition(wx, KERB_H, wz);
            for (const p of yard.parts) { p.geo.applyMatrix4(My); (artParts.get(p.mat) ?? artParts.set(p.mat, []).get(p.mat)).push(p.geo); }
            boxes.push(offTheRoad({ x: wx, z: wz, angle: bl.angle, hw: g.w / 2, hd: g.d / 2, height: yard.height, district: bl.district, art: true }, (x, z) => this.district.tarmacDepth(x, z)));
            continue;
          }
        }

        if (this.terraces && TERRACES[bl.district] && g.w >= 6 && g.d >= 6) {
          const toWorldT = (lx, lz) => [wx + lx * ca - lz * sa, wz + lx * sa + lz * ca];
          const rotT = frontRotation((x, z) => this.district.tarmacDepth(x, z), toWorldT, g.w / 2, g.d / 2);
          const swapT = Math.abs(rotT) > Math.PI / 4 && Math.abs(Math.abs(rotT) - Math.PI) > 1e-6;
          const tr = terraceFor(this.terraces, bl.district, wx * 7.31 + wz * 3.17,
            swapT ? g.d / 2 : g.w / 2, swapT ? g.w / 2 : g.d / 2, h);
          if (tr) {
            const Mt = new THREE.Matrix4().makeRotationY(-bl.angle).multiply(new THREE.Matrix4().makeRotationY(rotT));
            Mt.setPosition(wx, KERB_H, wz);
            for (const p of tr.parts) { p.geo.applyMatrix4(Mt); (artParts.get(p.mat) ?? artParts.set(p.mat, []).get(p.mat)).push(p.geo); }
            boxes.push({ x: wx, z: wz, angle: bl.angle, hw: g.w / 2, hd: g.d / 2, height: tr.height, district: bl.district, art: true });
            continue;
          }
        }

        const artStyle = g.hero || g.plan ? null : styleFor(bl, g, hash(wx * 0.53, wz * 0.91));   // a Shibuya set piece (district.js #carveShibuya) is never an art building
        if (bl.district === 'LITTLE TOKYO' && !noTokyo && !artStyle && g.w >= 4 && g.d >= 4) {
          const toWorld = (lx, lz) => [wx + lx * ca - lz * sa, wz + lx * sa + lz * ca];
          const rot = g.plan ? faceRotation(g.face) : frontRotation((x, z) => this.district.tarmacDepth(x, z), toWorld, g.w / 2, g.d / 2);
          const swap = Math.abs(rot) > Math.PI / 4 && Math.abs(Math.abs(rot) - Math.PI) > 1e-6;   // a +/-90 turn swaps the footprint axes
          const fhw = swap ? g.d / 2 : g.w / 2, fhd = swap ? g.w / 2 : g.d / 2;

          /* One footprint in three gets one of Arun's authored neon towers
             instead of a generated building, wherever one fits the plot without
             being stretched (towerFor refuses past 1.6x/0.5x -- past that the
             signage smears and it reads worse than a built one). They are baked
             into the same color/emit/flick vertex format as the rest of this
             mesh, so they MERGE into it and cost no extra draw; drawn as they
             ship, 13 materials a building would be 13 draws each. Falls through
             to the generated building when the GLBs have not landed yet (the
             load is async and chunks build from frame one) or none fits. */
          /* A corner of the scramble ahead of the spawn (district.js #carveShibuya
             marks the footprint): a Shibuya set piece, never a kit tower. It is
             told which way the crossing lies in its own frame (`toward`, +X the
             street face), so its screens and its curved corner face the
             crossing whichever road its front was turned to. */
          const hero = g.hero ?? null;
          const nd0 = this.district.shibuya?.node, near = nd0 ? Math.hypot(nd0.x - wx, nd0.y - wz) : null;   // the streets off the crossing build the photos' street (pickTokyoType)
          let toward = null;
          if (hero && this.district.shibuya?.node) {
            const nd = this.district.shibuya.node, vx = nd.x - wx, vz = nd.y - wz, vl = Math.hypot(vx, vz) || 1, ph = bl.angle - rot;
            toward = [(vx * Math.cos(ph) + vz * Math.sin(ph)) / vl, (-vx * Math.sin(ph) + vz * Math.cos(ph)) / vl];
          }
          if (this.towers && !hero && !g.plan && !(near < 160) && hash(wx * 0.19, wz * 0.83) < 0.08) {
            // the plot's own world position is the seed, so the choice is stable per building
            const tw = towerFor(this.towers, wx * 7.31 + wz * 3.17, fhw, fhd, h);
            if (tw) {
              const Mt = new THREE.Matrix4().makeRotationY(-bl.angle).multiply(new THREE.Matrix4().makeRotationY(rot));
              Mt.setPosition(wx, KERB_H, wz);
              tw.geo.applyMatrix4(Mt);
              tokyoParts.push(tw.geo);
              boxes.push({ x: wx, z: wz, angle: bl.angle, hw: swap ? fhd : fhw, hd: swap ? fhw : fhd, height: tw.height, district: bl.district, tokyo: true });
              continue;
            }
          }

          /* The plot's KIND (world/tokyoTypes.js): the walk-up most often, else a
             tower, pencil, mansion, car park, machiya or department store where
             the plot suits one; same record either way. `probe` is tarmac depth
             at a point in the building's own frame (+X the street), which the
             corner-seeking types use to find a side street. */
          const blind = localBlind(g.face, g.blind), seed = Math.floor(hash(wx * 0.71, wz * 0.29) * 1e9);
          const b = g.plan === 'lane' ? buildLaneHouse(seed, fhw, fhd, h, { open: ['+z', '-z'].filter((q) => !blind.includes(q)) }) : buildTokyoLot(seed, fhw, fhd, h, {
            block: bl.type,
            hero,
            toward,
            near,
            probe: (bx, bz) => this.district.tarmacDepth(...toWorld(bx * Math.cos(rot) + bz * Math.sin(rot), -bx * Math.sin(rot) + bz * Math.cos(rot))),
          });
          if (g.plan) stripBlind(b, fhw, fhd, blind);   // what stands in the 0.6 m gap to the next house is never seen (world/tokyoLane.js)
          if (g.plan === 'street') dressBare(b, fhw, fhd, blind, seed);   // ... and a side that is on a street is not left bare
          // local (front +X) -> footprint local (turned onto the street side) -> world (the block's frame), same rotation sense as mat4()
          const M = new THREE.Matrix4().makeRotationY(-bl.angle).multiply(new THREE.Matrix4().makeRotationY(rot));
          /* Image 11 shops sit ON the kerb. Footprints are inset in the block,
             so the camera saw a 26 m void and a blank lot wall. Walk the front
             face to the pavement: retreat while it is in the road, advance
             while it is too far back, and stop in the 0.5-1.15 m dead band
             (which is why this cannot oscillate).

             BOTH directions loop. Measured over all 219 Little Tokyo
             footprints: 95 of them ship with the front face ALREADY inside the
             carriageway -- median 3.8 m in, worst 12.7 m -- so a single 0.45 m
             step back left a shopfront standing in the road. Retreat needs the
             full 14 m; the advance is capped at 6 m so an interior plot with no
             street in front of it stays where the planner put it instead of
             drifting 15 m into its neighbour. */
          const dir = new THREE.Vector3(1, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(-bl.angle).multiply(new THREE.Matrix4().makeRotationY(rot)));
          const [sx, sz] = g.plan ? [wx, wz] : tokyoSlide((x, z) => this.district.tarmacDepth(x, z), wx, wz, dir.x, dir.z, fhw, this.district.narrowed ? 3.6 : 0.5);   // world/frontage.js, which tells the lamps and the trees where the walls ended up
          M.setPosition(sx, KERB_H, sz);
          b.geo.applyMatrix4(M);
          tokyoParts.push(b.geo);
          const _p = new THREE.Vector3();
          for (const lp of b.lamps ?? []) { _p.set(lp.x, lp.y, lp.z).applyMatrix4(M); tokyoHeads.push({ x: _p.x, y: _p.y, z: _p.z, colour: lp.colour, neon: lp.neon, intensity: lp.intensity, range: lp.range, glare: lp.glare }); }   // the kanban as candidates for the real night lights
          for (const bd of b.boards) pushTokyoBoard(bd, M, bd.yaw + rot - bl.angle);   // the same two turns, applied to the board's facing
          boxes.push({ x: sx, z: sz, angle: bl.angle, hw: g.w / 2, hd: g.d / 2, height: b.height, district: bl.district, tokyo: true });
          // kerbside life in front of it (kit props, placed by us): a vending machine at one corner, sometimes an A-frame or a stall
          if (g.plan !== 'lane') {
            const fw = swap ? g.w / 2 : g.d / 2, fhw = swap ? g.d / 2 : g.w / 2;   // the built building's half sizes
            const q = new THREE.Vector3(), r0 = hash(wz * 0.53, wx * 0.11);
            /* on the pavement or not at all: the front is walked to within
               0.5-1.15 m of the kerb, so 1.3 m out was always in the road */
            const put = (name, lx, lz, room) => { q.set(lx, 0, lz).applyMatrix4(M); if (this.district.tarmacDepth(q.x, q.z) >= room && !this.district.laneAt(q.x, q.z, 0.6)) tokyoProps.push({ name, x: q.x, z: q.z, yaw: rot - bl.angle }); };
            if (r0 < 0.45) put('props/a_frame_sign', fhw + 0.4, -fw * 0.3, 0.1);
            if (!g.plan && r0 > 0.7 && fw > 3) put('props/market_stall', fhw + 1.9, 0.6, 1.0);
          }
          continue;
        }
        /* The self-built styles (world/buildings/*, dispatched by
           world/artBuildings.js) take the Tokyo route: built facing +X, turned
           onto the street side, then through the block's frame. Parts are kept
           per material key so a wall can wear the library's brick PBR; boards
           and lamps join the chunk's atlas quads and light heads like the
           kanban. A plot bigger than the style's envelope is clipped to it
           with the street face left where it is (the rest of the plot is
           apron); the collision box is the built footprint. ?noart / ?artall. */
        const style = artStyle;
        if (style) {
          const toWorld = (lx, lz) => [wx + lx * ca - lz * sa, wz + lx * sa + lz * ca];
          const rot = frontRotation((x, z) => this.district.tarmacDepth(x, z), toWorld, g.w / 2, g.d / 2);
          const swap = Math.abs(rot) > Math.PI / 4 && Math.abs(Math.abs(rot) - Math.PI) > 1e-6;   // a +/-90 turn swaps the footprint axes
          const [cw, cd] = ART_CAP[style];
          const fhw = swap ? g.d / 2 : g.w / 2, fhd = swap ? g.w / 2 : g.d / 2;   // the plot's half sizes in the building's frame (+X street)
          const bhw = Math.min(fhw, cw), bhd = Math.min(fhd, cd);
          const b = buildArt(style, Math.floor(hash(wx * 0.71, wz * 0.29) * 1e9), bhw, bhd, h, { rgb: bl.district === 'LITTLE TOKYO' });
          const M = new THREE.Matrix4().makeRotationY(-bl.angle).multiply(new THREE.Matrix4().makeRotationY(rot));
          M.setPosition(wx, KERB_H, wz);
          if (fhw > bhw) M.multiply(new THREE.Matrix4().makeTranslation(fhw - bhw, 0, 0));   // clipped: slide the building up to the street edge
          for (const p of b.parts) { p.geo.applyMatrix4(M); (artParts.get(p.mat) ?? artParts.set(p.mat, []).get(p.mat)).push(p.geo); }
          const _p = new THREE.Vector3();
          for (const lp of b.lamps ?? []) { _p.set(lp.x, lp.y, lp.z).applyMatrix4(M); tokyoHeads.push({ x: _p.x, y: _p.y, z: _p.z, colour: lp.colour, neon: lp.neon, intensity: lp.intensity, range: lp.range, glare: lp.glare }); }
          for (const bd of b.boards ?? []) pushTokyoBoard(bd, M, bd.yaw + rot - bl.angle);   // same as the Tokyo branch above
          _p.set(0, 0, 0).applyMatrix4(M);   // the built footprint's centre (moved if clipped), half sizes back in the block's frame
          boxes.push({ x: _p.x, z: _p.z, angle: bl.angle, hw: swap ? bhd : bhw, hd: swap ? bhw : bhd, height: b.height, district: bl.district, art: true });
          continue;
        }
        const noKit = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nokit');
        const kd = noKit ? null : KIT_DISTRICT[bl.district];
        const kits = this.assets.kitBuildings;
        const kit = kd && kits?.[kd[0]];
        if (kit && hash(wx * 0.37, wz * 0.61) < kd[1] && g.w > 6 && g.d > 6) {
          const wantTall = bl.type === 'tower' || (bl.type === 'mid' && h > 30);
          const m = pickKitModel(kit, g.w, g.d, wantTall, hash(wz, wx));
          const sx = g.w / m.w, sz = g.d / m.d;
          const minS = Math.min(sx, sz);
          const sy = wantTall ? Math.max(minS * 1.25, Math.min(minS * 3.2, h / m.h)) : minS;
          const geo = m.geo.clone().applyMatrix4(new THREE.Matrix4().compose(
            new THREE.Vector3(wx, KERB_H, wz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, bl.angle, 0)), new THREE.Vector3(sx, sy, sz)));
          (kitPlaced[kd[0]] ??= []).push(geo);
          boxes.push({ x: wx, z: wz, angle: bl.angle, hw: g.w / 2, hd: g.d / 2, height: m.h * sy, district: bl.district, kit: true });
          continue;
        }
        const pitched = this.#massing(arch, wx, wz, bl.angle, g.w, g.d, h,
                      { bases, facades, roofs, glassRoofs, crowns, masts, plant, gables }, bl.district, chunkDist2);
        /* This building's wall colour and grime (world/wallPalette.js), one
           vec4 per shell instance it just pushed -- base and shaft alike, so
           a building is one colour and the next one is not. */
        const wt = wallTint(bl.district, hash(wx * 1.9, wz * 0.7), hash(wz * 2.3, wx * 0.4), hash(wx * 0.13 + wz, wz * 0.17));
        for (const bucket of [...Object.values(facades), ...Object.values(bases)]) {
          const wl = (bucket.wall ??= []);
          while (wl.length < bucket.m.length * 4) wl.push(wt[0], wt[1], wt[2], wt[3]);
        }
        boxes.push({ x: wx, z: wz, angle: bl.angle, hw: g.w / 2, hd: g.d / 2, height: h, district: bl.district, pitched });
      }
    }

    /* Kingsway's street wall (world/regent.js): Regent Street stone frontages
       down the empty grid round Little Tokyo. ONE mesh a chunk on the Tokyo
       facade material (+1 draw where a chunk has any; the pipeline is the Tokyo
       mesh's, already warmed), cast like the Tokyo mesh. Their boxes join the
       chunk's solids (tagged `art`, so the kit dressing below leaves them alone)
       and each building's shop light joins the kanban as a night-light and glare
       candidate. The first chunk pays for the city-wide plan (~85 ms cold, in the
       boot's unbudgeted build); each building after that is its own slice. ?noregent */
    yield* brk('regent');
    if (regentEnabled()) {
      const rg = this.pack?.take(k) ?? (yield* regentChunk(this.district, k, tick));
      if (rg) {
        rg.geo.userData.owned = true;
        /* NOT in the chunk's bundle (review: the 3x3 ring's 295k regent
           triangles drew in the main pass whatever way you faced, and cast into
           all three cascades -- +1.2M a frame at kingsway-corner against the
           4.0M budget). Out here three culls it by its sphere per camera, it
           casts into cascade 0 only from the chunk you stand in (update), and a
           box a building on SHADOW_FAR_LAYER alone (~12 triangles each, never
           drawn in the main pass) throws the long shadows across the street. */
        const rm = new THREE.Mesh(rg.geo, tokyoFacadeMaterial());
        rm.name = 'regent'; onceOnly(rg.geo);
        rm.castShadow = false; rm.receiveShadow = true;
        rm.frustumCulled = true;
        const pg = rg.boxes.length ? mergeGeometries(rg.boxes.map((b) => new THREE.BoxGeometry(2 * b.hw, b.height, 2 * b.hd).applyMatrix4(mat4(b.x, KERB_H + b.height / 2, b.z, b.angle, 1, 1, 1))), false) : null;
        const proxy = pg ? new THREE.Mesh(pg, regentProxyMaterial()) : null;
        if (proxy) { pg.userData.owned = true; proxy.name = 'regentShadow'; proxy.castShadow = true; proxy.layers.set(SHADOW_FAR_LAYER); }
        this.regentMeshes.set(k, { mesh: rm, proxy });
        for (const b of rg.boxes) boxes.push(b);
        for (const l of rg.lamps) tokyoHeads.push(l);
      }
    }

    if (this.district.narrowed) {
      const D = this.district, own = segs.map((id) => D.segments[id]).filter((s) => s.narrow);
      if (own.length) {
        const at = new Map(segs.map((id) => [D.segments[id], id]));
        const ks = buildKerbside(own, { trim: 21, pieces: (s) => this.segPieces.get(`${k}|${at.get(s)}`) ?? null,
          clear: (x, z, pad) => !D.laneAt(x, z, pad) && D.tarmacDepth(x, z) > 0.2 && !D.railKeepOut?.(x, z) && !D.kerbOpen?.(x, z) && !inBuilding(D, x, z, 0.1) });
        tokyoParts.push(...ks.parts); boxes.push(...ks.boxes); kerbRails.push(...ks.boxes);
      }
    }
    yield* brk('streetFurniture');
    yield* this.#streetFurniture(tick, this.edgeByChunk.get(k) ?? [], group);
    yield* brk('signals');
    yield* this.#signals(tick, this.edgeByChunk.get(k) ?? [], group, k);
    yield* brk('lamps');

    /* Lamps every 30m down each segment, alternating sides. The old procedural
       city got all its night light from these; the district world shipped
       without a single one, which is why Halstead Bay looked like a dark plain
       rather than a lit street. */
    const lamps = [], heads = [], pools = [], solidParked = laneSolids;
    const grilles = [];
    const parked = {}, parkedCol = {}, fleet = kerbFleet(...k.split(',').map(Number), this.assets.geo.stunt ?? {});       // keyed by silhouette; six models a cell
    const dressed = !!this.catalogue;
    // one bucket per species, so a street never plants the same tree twice over
    const trees = { plane: [], pine: [], poplar: [], palm: [], sakura: [], ginkgo: [], willow: [], red_maple: [], autumn_oak: [], cypress: [], magnolia: [] };
    const leafCol = { plane: [], pine: [], poplar: [], palm: [], sakura: [], ginkgo: [], willow: [], red_maple: [], autumn_oak: [], cypress: [], magnolia: [] };
    for (const id of segs) {
      yield* tick('lamp rows');
      const s2 = this.district.segments[id];
      if (s2.cls === 'freeway' || s2.cls === 'ramp') continue;
      const dx = s2.bx - s2.ax, dz = s2.bz - s2.az;
      const L = Math.hypot(dx, dz);
      if (L < 24) continue;
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
      const off = s2.half + 1.4;
      const pieces = this.segPieces.get(`${k}|${id}`) ?? null;   // a split segment: only this chunk's stretches (see the carriageway loop)
      for (let t = 16, i = 0; t < L - 8; t += 38, i++) {
        if (!pieceHas(pieces, t)) continue;
        const side = i % 2 ? 1 : -1;
        const px = s2.ax + ux * t + nx * off * side;
        const pz = s2.az + uz * t + nz * off * side;
        const yaw = Math.atan2(-nz * side, -nx * side);
        const ly = this.district.elevationAt(px, pz);
        const onTarmac = this.district.tarmacDepth(px, pz) <= 0.2 || !!this.district.laneAt(px, pz, 0.5);
        /* With a catalogue loaded the authored lamp and its light pool come
           from dressing.js instead, placed by the same loop -- keeping both
           would stand a box lamp inside every real one. Trees used to ride
           that continue, so a dressed city only had the kit cube canopy. */
        if (!dressed && !onTarmac) {
          lamps.push(mat4(px, KERB_H + ly, pz, -yaw, 1, 1, 1));
          solidParked.push({ x: px, z: pz, yaw: 0, offsets: [0],
                             radius: 0.22, reach: 0.6, tag: 'prop' });
          heads.push(mat4(px, KERB_H + ly, pz, -yaw, 1, 1, 1));
          const hx = px + Math.cos(yaw) * 1.42, hz = pz - Math.sin(yaw) * 1.42;
          pools.push(flat(hx, 0.03 + ly, hz, 13));
        }
        if (!dressed && !onTarmac && hash(px, pz) < 0.35) {
          /* Species by place (2026-09-28, the owner: London plane trees and
             Tokyo street trees, not palms as a theme). London streets are
             plane-dominated with lime (poplar crown) and a few oaks and
             magnolias; Little Tokyo is ginkgo and zelkova (the plane crown)
             with cherries as a minority and the maple a rare accent. Palms
             stand only where the kerb actually looks at water. Colours:
             foliage.js LEAF_OF / treeColour -- per tree, never one green. */
          const r = hash(pz * 1.7, px * 0.9);
          const isTokyo = this.district.name === 'LITTLE TOKYO' || (px > 1950 && px < 2400 && pz > 1300 && pz < 1850);
          const D2 = this.district;
          const isShore = !isTokyo && !!D2.inWater && (D2.inWater(px + 28, pz) || D2.inWater(px - 28, pz) || D2.inWater(px, pz + 28) || D2.inWater(px, pz - 28));
          const sp = isTokyo ? (r < 0.40 ? 'ginkgo' : r < 0.76 ? 'plane' : r < 0.91 ? 'sakura' : r < 0.96 ? 'red_maple' : 'willow')
                   : isShore ? (r < 0.4 ? 'palm' : r < 0.7 ? 'plane' : 'pine')
                   : s2.cls === 'arterial' ? (r < 0.7 ? 'plane' : 'poplar')
                   : r < 0.55 ? 'plane' : r < 0.70 ? 'magnolia' : r < 0.85 ? 'autumn_oak' : r < 0.95 ? 'poplar' : 'pine';
          const sc = 0.85 + hash(px, pz) * 0.45;
          const tx = px + nx * 2.2 * side, tz = pz + nz * 2.2 * side;
          if (this.district.tarmacDepth(tx, tz) > 0.2 && !D2.afloat?.(tx, tz)) {
            const ty = KERB_H + this.district.elevationAt(tx, tz);
            trees[sp].push(mat4(tx, ty, tz, hash(pz, px) * 6.28, sc, sc * (0.9 + hash(px, pz) * 0.3), sc));
            solidParked.push({ x: tx, z: tz, yaw: 0, offsets: [0],
                               radius: 0.34, reach: 0.7, tag: 'prop' });
            leafCol[sp].push(treeColour(sp, hash(tx * 0.71, tz * 1.3), hash(tz * 0.53, tx * 0.37)));
          }
        }
      }
      // kerbside parking on the quieter streets
      if (s2.cls === 'street') {
        for (let t = 20; t < L - 12; t += 12) {
          if (!pieceHas(pieces, t)) continue;
          if (hash(s2.ax + t, s2.az) > 0.42) continue;
          const side = hash(s2.az, s2.ax + t) < 0.5 ? 1 : -1;
          const px = s2.ax + ux * t + nx * (s2.half - 1.2) * side;
          const pz = s2.az + uz * t + nz * (s2.half - 1.2) * side;
          /* A bay is legal on its OWN street's tarmac and nowhere else.
             Segments run straight through junctions, so before this guard
             1,995 of 6,305 bays (32%) sat inside another road's carriageway
             -- a parked car in the middle of the crossing street. 1.5m keeps
             the body (±1.45m offsets, 0.98m radius) clear of the other kerb. */
          if (this.district.tarmacDepth(px, pz, s2) < 1.5) continue;
          if (this.district.laneAt(px, pz, 4.5) || this.district.laneAt(px + nx * side * 2.6, pz + nz * side * 2.6, 2.6)) continue;   // nor across the mouth of a lane
          if (this.district.getawayBay?.(px, pz)) continue;       // where STICK-UP leaves your car (world/stores.js)
          /* Six silhouettes, not one (which six: kerbFleet.js). BODY_TYPES has had a hatch, wagon, suv,
             van and pickup in it the whole time and every parked car in
             Halstead Bay was a sedan -- the colours varied, so the street read
             as one model in eleven paint jobs. */
          const bk = fleet[Math.floor(hash(s2.ax + t * 2.3, s2.bz) * fleet.length)];
          if (this.takenBays?.has(bayKey(px, pz))) continue;     // you drove this one away: it does not grow back when the street is built again
          (parked[bk] ?? (parked[bk] = [])).push(
            mat4(px, 0, pz, Math.atan2(uz, ux), 1, 1, 1));   // along the street: mat4's angle runs +x towards +z (it was mirrored until 2026-12-22)
          // one shared white material would give us a street of identical
          // ghosts, which is exactly what it did
          (parkedCol[bk] ?? (parkedCol[bk] = [])).push(
            ((p) => p[Math.floor(hash(s2.az + t, s2.ax) * p.length)])(A.geo.stunt[bk]?.palette ?? PAINT_COLOURS));
          solidParked.push({
            x: px, z: pz,
            yaw: -Math.atan2(uz, ux),     // three's turn, the other way round
            offsets: [-1.45, 0, 1.45], radius: 0.98, reach: 2.9, tag: 'parked',
            // enough to find and hide this exact instance when it gets stolen
            body: bk, index: parked[bk].length - 1, chunk: k,
            colour: parkedCol[bk][parkedCol[bk].length - 1],
          });
        }
      }
    }

    /* Parks: the kit tree_broadleaf is a chamfered box (lod1 reads as a cube).
       Same species instances as the kerb, so a park does not add a draw. */
    for (const bl of blocks) {
      if (bl.type !== 'park') continue;
      const ca = Math.cos(bl.angle), sa = Math.sin(bl.angle);
      const step = 11;
      for (let lx = -bl.w / 2 + 7; lx < bl.w / 2 - 7; lx += step) {
        for (let lz = -bl.h / 2 + 7; lz < bl.h / 2 - 7; lz += step) {
          const r = hash(bl.x + lx, bl.y + lz);
          if (r > 0.55) continue;
          const jx = lx + (hash(lz, lx) - 0.5) * step * 0.6;
          const jz = lz + (hash(lx, lz) - 0.5) * step * 0.6;
          const px = bl.x + jx * ca - jz * sa;
          const pz = bl.y + jx * sa + jz * ca;
          if (this.district.tarmacDepth(px, pz) <= 0.5) continue;
          if (this.district.landmarkKeepOut?.(px, pz)) continue;   // not inside the bandstand or the palm house
          const rs = hash(px * 0.29, pz * 0.83);          // r < 0.55 here, so species needs its own roll
          const sp = rs < 0.45 ? 'plane' : rs < 0.7 ? 'autumn_oak' : rs < 0.85 ? 'poplar' : 'pine';
          const sc = 1.05 + hash(pz, px) * 0.55;
          const py = KERB_H + this.district.elevationAt(px, pz);
          trees[sp].push(mat4(px, py, pz, hash(px, pz) * 6.28, sc, sc * (0.9 + hash(px, pz) * 0.25), sc));
          leafCol[sp].push(treeColour(sp, hash(px * 1.3, pz), hash(pz * 0.61, px * 1.7)));
          solidParked.push({ x: px, z: pz, yaw: 0, offsets: [0], radius: 0.38, reach: 0.8, tag: 'prop' });
        }
      }
    }

    /* --- authored dressing ---------------------------------------------
       91 ingested assets, placed from the tables in dressing.js. They go into
       their own child group so the whole lot can be hidden by distance in one
       assignment: props are the bulk of the draw calls and nobody reads a
       parking meter from 400m. */
    if (this.catalogue) {
      const props = new THREE.Group();
      props.name = 'dressing';
      group.add(props);
      this.propGroups.set(k, props);
      const batch = new InstanceBatch(this.catalogue);
      /* record where each breakable prop's triangles land in the merged
         buffers, so world/breakables.js can knock them over (see its header) */
      batch.trackNames = BREAK_CLASS;
      const dressPools = [], dressHeads = [];
      yield* brk('dressChunk');
      dressChunk(batch, {
        /* a split segment goes in as a view carrying its `pieces` (dressing.js
           kerbside reads them); the shared segment object itself is never written */
        segments: segs.map((id) => {
          const sg = this.district.segments[id], pieces = this.segPieces.get(`${k}|${id}`);
          return pieces ? Object.assign(Object.create(sg), { pieces }) : sg;
        }),
        blocks, district: this.district, solids: solidParked, pools: dressPools,
        heads: dressHeads, boxes,
        plant: (x,y,z) => {
          const tokyo = (x>1950 && x<2400 && z>1300 && z<1850) || this.district.districtAt?.(x,z)==='LITTLE TOKYO';
          const r=hash(x*.29,z*.83);
          const shore=this.district.inWater?.(x+28,z)||this.district.inWater?.(x-28,z)||this.district.inWater?.(x,z+28)||this.district.inWater?.(x,z-28);
          const sp=tokyo ? (r<.55?'ginkgo':r<.84?'sakura':'red_maple')
            : shore ? (r<.5?'palm':'willow')
            : r<.62?'plane':r<.86?'magnolia':'autumn_oak';
          const scale=.85+.32*hash(z,x);
          const width=scale*(sp==='plane' ? .82 : .92);
          trees[sp].push(mat4(x,y,z,hash(x,z)*6.28,width,scale,width));
          leafCol[sp].push(treeColour(sp,hash(x*.71,z*1.3),hash(z*.53,x*.37)));
          grilles.push(mat4(x,y,z,0,1,1,1));
          solidParked.push({x,z,yaw:0,offsets:[0],radius:.29,reach:.65,tag:'prop'});
        },
      });
      // the compact city's barriers and hoarding, when this chunk carries part of its edge
      for (const p of this.wallByChunk?.get(k) ?? []) batch.add(p.name, placeAsset(p.x, p.y, p.z, p.yaw));
      // emissive caps on the authored lamps, so the heads bloom at night
      for (const hd of dressHeads) heads.push(mat4(hd.x, hd.y, hd.z, -hd.yaw, 1, 1, 1));
      // lamp-head positions for game/lighting.js: the pool of real lights follows the nearest
      this.headsByChunk.set(k, [...dressHeads.map((hd) => ({ x: hd.x, y: hd.y, z: hd.z })), ...tokyoHeads, ...spanHeads]);
      // glare sprites on every head (GTA-style; world/glare.js): one instanced Sprite per chunk, fades in with the night
      { const gl = buildGlare([...dressHeads, ...tokyoHeads, ...spanHeads], ix * 31 + iz); if (gl) group.add(gl); }
      yield* brk('dressRoofs');
      // sliced: one big dressRoofs was a 10+ ms step against a 4 ms budget
      const dressable = boxes.filter((b) => !b.tokyo && !b.art);   // Little Tokyo and the self-built styles dress themselves (tokyo.js, artBuildings.js)
      /* One building at a time, yielding on the CLOCK rather than on a count.
         A fixed batch cannot know what it is about to cost: measured, 10
         buildings of facade dressing took 25 ms in a single slice -- a dropped
         frame every time you crossed into a dense chunk. tick() yields only
         once 1.8 ms has actually gone, so cheap buildings still batch up and
         an expensive one yields immediately. Same total work, spread. */
      for (let i = 0; i < dressable.length; i++) { dressRoofs(batch, dressable.slice(i, i + 1), this.district); yield* tick('dressRoofs'); }

      /* Facades are their own batch and their own group. They are far and away
         the most expensive thing in the kit -- a dressed frontage is roughly a
         thousand triangles -- so they get a tighter visibility ring than the
         street furniture, set in update(). */
      const faces = new THREE.Group();
      faces.name = 'facades';
      group.add(faces);
      this.facadeGroups.set(k, faces);
      const fbatch = new InstanceBatch(this.catalogue);
      const signs = [], windows = [];   // Little Tokyo's boards have their own atlas and mesh (added after the shop signs below)
      for (const p of tokyoProps) if (!boxes.some((b) => b.tokyo && Math.abs((p.x - b.x) * Math.cos(b.angle) + (p.z - b.z) * Math.sin(b.angle)) < b.hw && Math.abs(-(p.x - b.x) * Math.sin(b.angle) + (p.z - b.z) * Math.cos(b.angle)) < b.hd)) fbatch.add(p.name, placeAsset(p.x, KERB_H, p.z, p.yaw));   // and its kerbside props
      // sliced: the frontage walk (modules, signs, windows, side walls) was the worst step
      for (let i = 0; i < dressable.length; i++) { dressFacades(fbatch, dressable.slice(i, i + 1), this.district, roadDepth, signs, windows); yield* tick('dressFacades'); }   // see dressRoofs above: yield on the clock, not on a count
      /* Phase 1: the shop signs, one instanced draw per chunk. Per-instance
         atlas cell in aTile; the quad's width/height ride the matrix. They
         live in the facade group so they share its tighter visibility ring.
         No shadow: a 0.85m board's shadow is a smear on the wall behind it. */
      if (signs.length) {
        const sg = A.geo.sign.clone();
        sg.userData = { ...sg.userData, owned: true };
        const tiles = new Float32Array(signs.length * 2);
        const sm = new THREE.InstancedMesh(sg, A.mat.sign, signs.length);
        signs.forEach((s, i) => { sm.setMatrixAt(i, s.m); tiles[i * 2] = s.u; tiles[i * 2 + 1] = s.v; });
        sg.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 2));
        sm.instanceMatrix.needsUpdate = true;
        sm.computeBoundingSphere();
        sm.receiveShadow = true;
        /* Phase 5: one warm doorway per ~12 shopfronts, pooled by game/lighting.js.
           The sign boards ARE the shopfronts, so they are the cheapest honest
           source of "a lit door someone walks out of". */
        { const hero = this.heroLightsByChunk.get(k) ?? [];
          for (let i = 3; i < signs.length; i += 12) {
            const p = new THREE.Vector3().setFromMatrixPosition(signs[i].m);
            hero.push({ x: p.x, y: Math.max(2.4, p.y - 1.0), z: p.z, colour: 0xffc07a, intensity: 26, range: 13 });
          }
          this.heroLightsByChunk.set(k, hero); }
        faces.add(sm);
      }
      // Little Tokyo's boards: fascias, kanban, tenant signs and screens, all in one instanced draw
      if (tokyoBoards.length) faces.add(tokyoBoardMesh(tokyoBoards));
      if (windows.length) {
        const wg = A.geo.sign.clone();
        wg.userData = { ...wg.userData, owned: true };
        const tints = new Float32Array(windows.length * 3);
        const wm = new THREE.InstancedMesh(wg, A.mat.windowQuad, windows.length);
        windows.forEach((w, i) => { wm.setMatrixAt(i, w.m); tints.set(w.tint, i * 3); });
        wg.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
        wm.instanceMatrix.needsUpdate = true;
        wm.computeBoundingSphere();
        faces.add(wm);
      }
      /* The batches land AFTER the chunk's bundle was recorded, and nothing
         re-recorded it until a ring change -- so at the spawn every facade and
         prop mesh was a direct draw (~450 of them at kingsway). Each landing
         now applies the bundle rule (no per-object culling inside a recording)
         and bumps the bundle once. */
      const landed = (g) => {
        g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
        /* The shadow ring gate in update() only re-applies when a chunk's ring
           changes; a batch landing after it ran kept the emit's default
           castShadow = true in EVERY chunk until you crossed a boundary --
           measured 1161 casters at the spawn, ~700 of them prop batches.
           Forget the ring so the next frame re-applies the rule. */
        props.userData.shadowRing = undefined;
        group.needsUpdate = true;
      };
      this.#things(k, [batch, fbatch, this.sigPlaced.get(k)], solidParked, laneThings); this.sigPlaced.delete(k);
      fbatch.emit(faces, { shadow: false, lod: 1 }).then(() => landed(faces))
        .catch((e) => console.warn('facades failed:', e.message));
      // fire and forget: the chunk is usable now, the props land a frame later
      /* lod1 throughout. The re-ingested kit is 5.7x heavier at lod0 (31k triangles
         across the placed assets against 9k for the blockouts it replaced) and its
         LOD chains are finally real -- tree 964/280/272 -- so lod1 lands the kit back
         at the old cost with better geometry. A 3.6m bay's lod0 detail is sub-pixel
         past fifteen metres anyway. */
      batch.emit(props, { lod: 1 }).then(() => {
        if (props.userData.dead) return;
        landed(props);
        if (batch.tracked.length) {
          this.onBreakables?.(k, batch.tracked, solidParked, this.poolsByChunk.get(k), kerbRails);
        }
      }).catch((e) => console.warn('dressing failed:', e.message));
      /* The lift bridge's own lamps light its deck like the city's light a street: in the same batch, by the chunk they stand in. */
      if (this.district.liftSystem) for (const l of this.heroLightsByChunk.get('landmarks') ?? []) if (l.deck && Math.floor(l.x / CHUNK) === ix && Math.floor(l.z / CHUNK) === iz) dressPools.push({ x: l.x, y: KERB_H + this.district.elevationAt(l.x, l.z) + 0.03, z: l.z, size: 16 });
      for (const p of dressPools) pools.push(flat(p.x, p.y, p.z, p.size));
    }

    if (laneRoad.pos.length) {   // the lanes' asphalt, on the road's own material: +1 draw
      const lg = new THREE.BufferGeometry();
      lg.userData.owned = true;
      for (const [name, arr, n] of [['position', laneRoad.pos, 3], ['normal', laneRoad.nor, 3], ['uv', laneRoad.uv, 2], ['aLane', laneRoad.lane, 2]]) lg.setAttribute(name, new THREE.BufferAttribute(new Float32Array(arr), n));
      const lm = new THREE.Mesh(lg, A.mat.tarmac);
      lm.name = 'lanes'; lm.receiveShadow = true;
      group.add(lm);
    }
    // Little Tokyo: every building in the chunk in one mesh, one material (tokyo.js)
    if (tokyoParts.length) {
      // the street's overhead: poles join the building mesh, the wires are one LineSegments
      const tBoxes = boxes.filter((b) => b.tokyo && !b.rail);
      const near = (x, z) => tBoxes.some((b) => Math.hypot(b.x - x, b.z - z) < Math.max(b.hw, b.hd) + 14);
      const street = this.district.narrowed ? { parts: [], lines: new Float32Array(laneLines) } : buildTokyoStreet(segs.map((id) => this.district.segments[id]).filter((s) => s && s.cls !== 'freeway' && s.cls !== 'ramp'), near, Math.floor(hash(tBoxes[0].x * 0.13, tBoxes[0].z * 0.47) * 1e9));   // seeded by the chunk's first building, not a chunk coordinate this scope does not have
      tokyoParts.push(...street.parts);
      if (street.lines.length) {
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.BufferAttribute(street.lines, 3));
        lg.userData.owned = true;
        const wires = new THREE.LineSegments(lg, wireMaterial());
        wires.frustumCulled = false;
        group.add(wires);
      }
      for (const g of tokyoParts) ensureSurf(g);   // the kit towers come without `surf`; mergeGeometries needs one attribute set
      const merged = mergeGeometries(tokyoParts, false);
      for (const g of tokyoParts) g.dispose();
      if (merged) {
        merged.userData.owned = true;
        merged.computeBoundingSphere();
        const tm = new THREE.Mesh(merged, tokyoFacadeMaterial());
        /* Its own shadow from the chunk you stand in only; everywhere else a box
           a building (12 triangles), as Regent Street does. The far cascades drew
           every sign and window frame again, up to three times over: that is what
           pays for four times as many buildings (2026-12-22). */
        tm.name = 'tokyo'; onceOnly(merged);
        tm.castShadow = true; tm.receiveShadow = true;
        group.add(tm);
        const pg = tBoxes.length ? mergeGeometries(tBoxes.map((b) => new THREE.BoxGeometry(2 * b.hw, b.height, 2 * b.hd).applyMatrix4(mat4(b.x, KERB_H + b.height / 2, b.z, b.angle, 1, 1, 1))), false) : null;
        if (pg) {
          pg.userData.owned = true;
          const proxy = new THREE.Mesh(pg, regentProxyMaterial());
          proxy.name = 'tokyoShadow'; proxy.castShadow = true; proxy.userData.shell = true;
          proxy.layers.set(SHADOW_FAR_LAYER);
          group.add(proxy);
        }
      }
    }
    /* The self-built styles: one mesh per material key per chunk (<= 8), the
       textured keys on the library PBR sets, 'emit' on the Tokyo material so
       their windows light with the same night factor. Every part carries the
       same attribute set (artKit paint: position/normal/uv/color/emit/flick),
       which mergeGeometries needs. */
    // span structure rides the self-built styles' per-key meshes: 0 extra draws
    for (const [key, geos] of spanParts) (artParts.get(key) ?? artParts.set(key, []).get(key)).push(...geos);
    for (const [key, geos] of artParts) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      merged.userData.owned = true;
      merged.computeBoundingSphere();
      const am = new THREE.Mesh(merged, artMaterial(key));
      /* The 'emit' bucket is the window PANES -- coplanar with reveals the
         opaque wall bucket already shadows. They were 575k of free roam's
         2.40M shadow-caster triangles (24%, census 2026-09-22) for shadows
         that are never separable from the wall's. Everything else casts. */
      am.castShadow = key !== 'emit'; am.receiveShadow = true;
      am.frustumCulled = false;                       // bundle contents are culled at record time (see the header)
      if (key !== 'emit') {
        am.userData.shell = true;                     // casts into the far cascades like a shell
        am.layers.enable(SHADOW_FAR_LAYER);
      }
      group.add(am);
    }
    // one merged mesh per kit per chunk: the whole Kenney buildings placed above
    for (const [kitName, geos] of Object.entries(kitPlaced)) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      merged.userData.owned = true;
      merged.computeBoundingSphere();
      const km = new THREE.Mesh(merged, this.assets.kitBuildings[kitName].mat);
      km.castShadow = true; km.receiveShadow = true;
      km.userData.shell = true;                       // casts into the far cascades like a shell
      km.layers.enable(SHADOW_FAR_LAYER);
      group.add(km);
    }
    yield* brk('instancing');
    const inst = (geo, mat, list, shadow, colours) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((mm, i) => m.setMatrixAt(i, mm));
      m.instanceMatrix.needsUpdate = true;
      if (colours) {
        const c = new THREE.Color();
        colours.forEach((hex, i) => m.setColorAt(i, c.setHex(hex)));
        m.instanceColor.needsUpdate = true;
      }
      m.receiveShadow = true;
      if (shadow) m.castShadow = true;
      m.computeBoundingSphere();          // static for the life of the chunk
      group.add(m);
    };
    /* Block slabs with radiused corners.
       A block slab IS the pavement and its kerb, and as an instanced unit box
       every corner in the city met at a hard 90 degrees -- a tell you see at
       every junction, because that is where you look. Each block becomes a
       rounded rectangle (3.5m kerb return, or a third of the short side on a
       small block) extruded to KERB_H, merged per kind per chunk, so the draw
       count is unchanged and the top carries UVs in metres for the slabs. */
    const roundedSlab = (list) => {
      if (!list.length) return null;
      const geos = [];
      for (const m of list) {
        const e = m.elements;
        const w = Math.hypot(e[0], e[2]), d = Math.hypot(e[8], e[10]);   // scale x, z
        const r = m.corner ?? Math.min(3.5, Math.min(w, d) / 3);
        const shape = new THREE.Shape();
        const hw = w / 2, hd = d / 2;
        shape.moveTo(-hw + r, -hd);
        shape.lineTo(hw - r, -hd); shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
        shape.lineTo(hw, hd - r); shape.quadraticCurveTo(hw, hd, hw - r, hd);
        shape.lineTo(-hw + r, hd); shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
        shape.lineTo(-hw, -hd + r); shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
        // the instance matrix carried the block's yaw and centre; apply it minus the scale
        const yaw = Math.atan2(e[8] / d, e[10] / d);
        const place = new THREE.Matrix4().makeRotationY(yaw).setPosition(e[12], e[13], e[14]);
        for (const h of this.district.railHoles ?? []) {                          // stairs down to the metro (world/railPlan.js): a real hole
          const back = place.clone().invert(), c = Math.cos(h.angle), s = Math.sin(h.angle);
          const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = new THREE.Vector3(h.x + c * i * h.hw - s * j * h.hd, 0, h.z + s * i * h.hw + c * j * h.hd).applyMatrix4(back); return new THREE.Vector2(p.x, -p.z); });
          if (pts.every((p) => Math.abs(p.x) < hw - 0.2 && Math.abs(p.y) < hd - 0.2)) shape.holes.push(new THREE.Path(pts));
        }
        const g = new THREE.ExtrudeGeometry(shape, { depth: KERB_H, bevelEnabled: false, curveSegments: 6 });
        // Extrude builds in XY and extrudes +Z; stand it up so the slab lies in XZ with its top at KERB_H
        g.rotateX(-Math.PI / 2);
        /* rotateX already turned the extrusion to 0..KERB_H. This used to lift it
           ANOTHER kerb (2026-12-22): every block was drawn 15 cm above the
           ground everything stands on. 8 mm under, so the pavement ribbons win. */
        g.translate(0, -0.008, 0);
        // UVs in metres: the extrude writes shape-space XY into uv, so scale to the slab tile
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.4, uv.getY(i) / 2.4);
        g.applyMatrix4(place);
        geos.push(g);
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) return null;
      merged.userData.owned = true;
      merged.computeBoundingSphere();
      return merged;
    };
    const slabMesh = (list, mat) => {
      const g = roundedSlab(list);
      if (!g) return;
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      group.add(m);
    };
    slabMesh(slabs.block, A.mat.walkDistrict ?? A.mat.walk);
    yield* tick('slabs-park');
    slabMesh(slabs.park, A.mat.parkGround ?? A.mat.leaf);
    yield* tick('slabs-lot');
    slabMesh(slabs.lot, A.mat.kerb);
    yield* tick('slabs-vacant');
    slabMesh(slabs.vacant, A.mat.kerb);
    yield* brk('lamp inst');
    inst(A.geo.lamp, A.mat.pole, lamps, true);
    /* Two head geometries share one list: the legacy lamp's head is offset to
       sit on its own arm; the authored lamps' cap is origin-centred because
       dressing.js already placed it at the arm tip. Only one is in use per
       world, so pick by whether the catalogue dressed this chunk. */
    inst(dressed ? A.geo.lampCap : A.geo.lampHead, A.mat.lampGlow, heads);
    if (grilles.length) inst(A.geo.treeGrille,A.mat.pole,grilles,false,grilles.map(()=>0x4b4943));
    for (const sp of Object.keys(trees)) {
      const model = A.geo.species[sp];
      if (model?.leaves) {
        trees[sp].forEach((matrix,i)=>this.forest.add(k,sp,matrix,leafCol[sp][i]));
        continue;
      }
      inst(model.trunk, A.mat.bark, trees[sp], true, trees[sp].map(() => BARK[sp] ?? BARK.plane));
      inst(model.canopy, A.mat.leaf, trees[sp], true, leafCol[sp]);
    }
    yield* brk('parked fleet');
    /* No glazing on the parked fleet. There are ~390 of them in the streaming
       radius and nobody ever looks into a parked car; adding their windows
       took the scene from 4.9M triangles to 7.5M. */
    /* Two versions of the kerbside fleet, and the ring decides which you see.
       Both are built once with the chunk; only the instance matrices cost
       anything to keep, and the geometry is shared. */
    const nearParked = [], farParked = [], byBody = {};
    for (const bk of Object.keys(parked)) {
      const kit = A.geo.stunt[bk]?.kerb ?? A.geo.stunt[bk];   // `kerb`: a street car's own parked version (vendorCars.js)
      if (!kit) continue;
      inst(kit.body, kit.paintMat ?? A.mat.parked, parked[bk], true, parkedCol[bk]);
      const n = group.children[group.children.length - 1];
      if (n) { n.name = `parkedNear:${bk}`; nearParked.push(n); }
      /* Vendor kits split paint from detail (glass, tyres, trim in the kit's
         own palette); the detail rides the near ring with the paint. */
      let dm = null;
      if (kit.detail && kit.detailMat) {
        inst(kit.detail, kit.detailMat, parked[bk], true);
        dm = group.children[group.children.length - 1];
        if (dm && dm !== n) { dm.name = `parkedNearDetail:${bk}`; nearParked.push(dm); } else dm = null;
      }
      inst(kit.lodBody ?? kit.body, kit.lodMat ?? A.mat.parked, parked[bk], false, parkedCol[bk]);
      const f = group.children[group.children.length - 1];
      if (f && f !== n && f !== dm) { f.name = `parkedFar:${bk}`; f.visible = false; farParked.push(f); }
      byBody[bk] = { near: n, detail: dm, far: f !== n && f !== dm ? f : null };
    }
    if (nearParked.length) this.parkedLod.set(k, { near: nearParked, far: farParked, byBody });
    if (pools.length) {
      const pm = new THREE.InstancedMesh(A.geo.plane, A.mat.pool, pools.length);
      pm.frustumCulled = false; pm.renderOrder = 2;
      pools.forEach((m, i) => pm.setMatrixAt(i, m));
      pm.instanceMatrix.needsUpdate = true;
      group.add(pm);
      /* breakables need to find a felled lamp's glow pool, or the sodium
         spill keeps floating over an empty pavement all night */
      this.poolsByChunk.set(k, {
        mesh: pm, at: pools.map((m) => [m.elements[12], m.elements[14]]),
      });
    }
    /* Facade textures tile through a per-instance aUvScale attribute. Without
       it a single 4-storey tile is stretched over a 78m tower, which is exactly
       why every building here used to read as a plain grey box. */
    const tiled = (mat, bucket) => {
      if (!bucket.m.length) return;
      const geo = slabGeo.clone();
      geo.userData = { ...geo.userData, owned: true };   // clone() shares userData with A.geo.box
      const m = new THREE.InstancedMesh(geo, mat, bucket.m.length);
      geo.setAttribute('aUvScale', new THREE.InstancedBufferAttribute(new Float32Array(bucket.uv), 2));
      const wall = new Float32Array(bucket.m.length * 4).fill(1);   // city.js makeTileable: per-building wall tint + grime
      if (bucket.wall) wall.set(bucket.wall.slice(0, wall.length));
      geo.setAttribute('aWall', new THREE.InstancedBufferAttribute(wall, 4));
      bucket.m.forEach((mm, i) => m.setMatrixAt(i, mm));
      m.instanceMatrix.needsUpdate = true;
      /* Culled. InstancedMesh bounds account for instance matrices now, and
         these are built once and never touched again -- which is the whole
         condition for it being safe. Anything whose matrices are rewritten
         per frame (the crowd, the far-city stand-ins) keeps culling off,
         because a cached sphere goes stale the moment the instances move. */
      m.computeBoundingSphere();
      m.receiveShadow = true;
      /* A building shell: the one kind of mesh the far shadow cascade draws
         (see renderer.js SHADOW_FAR_LAYER), and the one kind that keeps
         casting from the neighbouring ring in update(). */
      m.userData.shell = true;
      m.layers.enable(SHADOW_FAR_LAYER);
      /* Set here, not left to the ring gate in update(): the gate runs on the
         frame the chunk group is added, before this generator has emitted the
         shells, and re-runs only when the ring changes -- so shells built at
         the spawn never cast until you crossed a chunk boundary. */
      m.castShadow = true;
      group.add(m);
    };
    for (const key of Object.keys(facades)) {
      const [arch, v] = key.split('|');
      tiled(A.facades[arch][+v], facades[key]);
    }
    yield* brk('tiled bases');
    for (const key of Object.keys(bases)) tiled(A.base.materials[+key], bases[key]);
    inst(slabGeo, A.mat.roof, roofs);
    inst(A.geo.gable, A.mat.roofPitch, gables, true);   // pitched roofs cast: their shadow is half of what says "roof"
    inst(slabGeo, A.mat.roofGlass, glassRoofs);
    inst(slabGeo, A.mat.crown, crowns);
    inst(slabGeo, A.mat.pole, masts);
    // Phase 5: a red beacon on every mast tip
    inst(A.geo.lampCap, A.mat.beacon, masts.map((m) => { const e = m.elements; return mat4(e[12], e[13] + e[5] / 2 + 0.2, e[14], 0, 1.2, 1.2, 1.2); }));
    inst(A.geo.ac, A.mat.plant, plant.ac, true);
    inst(A.geo.tank, A.mat.plant, plant.tank, true);
    inst(A.geo.hut, A.mat.plant, plant.hut, true);

    this.parkedByChunk.set(k, solidParked); this._parkedCache = null;
    /* world.extraSolids (landmarks.js: the lift bridge's towers and deck-edge
       parapets, the skyline pieces) were documented as "folded into each
       chunk's box list" and never were (2026-09-25): no landmark stopped a car.
       Each goes to the chunk its centre is in; nearbyBuildings reads 3x3. */
    for (const b of this.extraSolids ?? []) {
      if (Math.floor(b.x / CHUNK) === ix && Math.floor(b.z / CHUNK) === iz) boxes.push(b);
    }
    this.solidsByChunk.set(k, boxes);
    this.scene.add(group);   // the last step: the chunk appears whole
    const rgm = this.regentMeshes.get(k);
    if (rgm) { this.scene.add(rgm.mesh); if (rgm.proxy) this.scene.add(rgm.proxy); }
  }

  /**
   * A parked car gets stolen: hide its instance on both LOD meshes and drop
   * its collision body, so the space it stood in is empty and nothing else
   * changes. The chunk still owns the buffers; the instance is just scaled to
   * nothing, which is how #cullFar hides the far stand-ins too. Returns the
   * paint so the hero can take it.
   */
  /**
   * What the chunk bundles replay in the main pass. renderer.info counts only
   * the draws the CPU issues; a replayed render bundle is invisible to it, so
   * after 2026-09-02 the HUD's own figure would have read 211 draws for a
   * frame that really drew ~1,000. Summed over visible chunks, visible meshes.
   */
  bundleStats() {
    let draws = 0, tris = 0;
    for (const g of this.chunks.values()) {
      if (!g.visible) continue;
      g.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        for (let p = o; p && p !== g; p = p.parent) if (!p.visible) return;
        const geo = o.geometry;
        const n = (geo.index ? geo.index.count : geo.attributes.position?.count ?? 0) / 3;
        const k = o.isInstancedMesh ? o.count : o.geometry.instanceCount ?? 1;
        if (k === 0) return;
        draws++; tris += n * k;
      });
    }
    return { draws, tris };
  }

  takeParked(solid) {
    this.nearKerb.drop(solid);
    const lod = this.parkedLod.get(solid.chunk);
    const meshes = lod?.byBody?.[solid.body];
    if (meshes) {
      for (const m of [meshes.near, meshes.detail, meshes.far]) {
        if (!m) continue;
        m.setMatrixAt(solid.index, _zero);
        m.instanceMatrix.needsUpdate = true;
      }
    }
    const list = this.parkedByChunk.get(solid.chunk);
    if (list) { const i = list.indexOf(solid); if (i >= 0) list.splice(i, 1); }
    (this.takenBays ??= new Set()).add(bayKey(solid.x, solid.z));
    this._parkedCache = null;                                      // or the empty bay stays solid, and can be broken into again
    return solid.colour;
  }

  /** What the kit put on this chunk's ground, as something to walk into. Before the solids list is anybody's: the heavy ones go in it. */
  #things(k, batches, solids, extra) {
    const list = [...extra], stands = solids.filter((s) => s.tag === 'prop');
    for (const b of batches) for (const [name, places] of b?.buckets ?? []) {
      const bounds = this.catalogue.assets.get(name)?.def?.bounds; if (!bounds) continue;
      for (const pl of places) {
        const e = (pl.isMatrix4 ? pl : pl.matrix).elements;
        for (const box of boxesOf(name, e, bounds, this.district.elevationAt?.(e[12], e[14], e[13]) ?? 0)) {
          if (stands.some((s) => Math.hypot(s.x - box.x, s.z - box.z) < 0.45 && s.radius > 0.1)) continue;      // it has a circle of its own already
          list.push(box); if (CAR.has(name)) solids.push(carSolid(box));
        }
      }
    }
    this.things.arrive(k, list);
    this.onSolids?.(k, solids);      // breakables.js: what a car stands on stays down
  }

  /** Solid building footprints in the 3x3 chunks around a point. */
  nearbyBuildings(x, z) {
    if (z < -15 && this.pass) return this.pass.nearby(x,z);
    const ix = Math.floor(x / CHUNK), iz = Math.floor(z / CHUNK);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.solidsByChunk.get(ck(ix + dx, iz + dz));
        if (list) for (const b of list) {
          /* 60 m from its middle, or 20 m from its nearest corner for the big ones: the
             industrial yards are up to 197 m long and lost their ends (2026-12-22). */
          const r = Math.max(60, 20 + b.hw + b.hd);
          if (Math.abs(b.x - x) < r && Math.abs(b.z - z) < r) out.push(b);
        }
      }
    }
    return out;
  }

  /** A cut to somewhere else (a film begun on foot, and back): the blocks round it at once, as at the start of the game, instead of growing up round you. */
  bring(x, z) {
    if (!this.chunks.has(ck(Math.floor(x / CHUNK), Math.floor(z / CHUNK)))) this.primed = false;
    this.update(x, z);
  }

  /** Collision bodies for the parked cars and street furniture nearby. */
  nearbyParked(x, z, target = null) {
    const ix = Math.floor(x / CHUNK), iz = Math.floor(z / CHUNK);
    if (!target && this._parkedCache && this._parkedLeft === this.leftSolids && this._lastParkedIx === ix && this._lastParkedIz === iz) {
      return this._parkedCache;
    }
    const out = target || [];
    if (!target) out.length = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.parkedByChunk.get(ck(ix + dx, iz + dz));
        if (list) {
          for (let i = 0; i < list.length; i++) out.push(list[i]);
        }
      }
    }
    for (const s of this.leftSolids ?? []) if (Math.abs(s.x - x) < CHUNK && Math.abs(s.z - z) < CHUNK) out.push(s);      // the cars you left standing (game/leftCars.js)
    if (!target) {
      this._parkedLeft = this.leftSolids;
      this._parkedCache = out;
      this._lastParkedIx = ix;
      this._lastParkedIz = iz;
    }
    return out;
  }
}

const bayKey = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`;
const _colour = new THREE.Color();
const _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _box = new THREE.Box3();
/* Render bundles are ON by default (2026-09-02, after the fix in
   core/renderer.js:patchNestedRenderInBundle). They cut render CPU
   11.6 -> 8.8 ms. The ghosts (a building at the player's transform, cars in
   the sky) were truncated recordings: a nested shadow-map render inside a
   recording cleared three's current-bundle pointer, so the spawn chunk's
   recording held 1 of 81 objects. Fixed at the renderer; verified 76/76
   recorded afterwards. ?nobundles turns them off for A/B. */
const USE_BUNDLES = typeof location !== 'undefined' ? !new URLSearchParams(location.search).has('nobundles') : false;
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);   // hides an instance in place
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
/** a ground-plane quad, laid flat and scaled — light pools, decals */
function flat(x, y, z, size) {
  _e.set(-Math.PI / 2, 0, 0);
  return new THREE.Matrix4().compose(
    _v.set(x, y, z), _q.setFromEuler(_e), _s.set(size, size, 1),
  );
}

function mat4(x, y, z, angle, sx, sy, sz) {
  _e.set(0, -angle, 0);
  return new THREE.Matrix4().compose(
    _v.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz),
  );
}
