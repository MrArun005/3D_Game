import * as THREE from 'three';
import { loadTexture } from '../core/pbrTexture.js';
import { treeGrille } from './boulevard.js';
import { additive } from '../core/additive.js';
import { texAsphalt, texWalk, texPool, anisotropyOf } from './textures.js';
import { buildFacadeMaterials, buildBaseMaterials, BASE_H } from './facades.js';
import { makeTileable } from './city.js';
import { leafMaterial, barkMaterial, lawnMaterial } from './foliage.js';
import { roadWear, wornPaint, kerbStone } from './roadLook.js';
import { materialColor } from 'three/tsl';
import { texSignAtlas, buildSignMaterial, signGeometry, buildWindowMaterial } from './signs.js';
import {
  buildStreetLamp, buildLampHead, buildTrafficPost, buildTree,
  buildCanopy, buildBollard, buildBin, buildShelter,
  buildAcUnit, buildWaterTank, buildRoofHut, buildSpecies, TREE_SPECIES,
} from './props.js';
import { buildStuntGeometries, buildMaterials } from '../vehicle/model.js';
import { PAINT_COLOURS, BODY_KEYS, BODY_TYPES } from '../vehicle/config.js';
import { CELL, ROAD_HALF, WALK_W } from './metrics.js';
import { buildLampGeometry } from './signals.js';
import { ultraTexture, ultraOn } from './ultraTextures.js';

/** Every geometry and material the city draws from, built once at boot. */
export function createAssets() {
  const road = texAsphalt('road');
  const intersection = texAsphalt('inter');
  const walk = texWalk();
  const pool = texPool();

  const armLen = CELL - ROAD_HALF * 2;
  road.repeat.set(1, armLen / (ROAD_HALF * 2));
  walk.repeat.set(WALK_W / 2.4, CELL / 2.4);

  const carMats = buildMaterials();

  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);      // origin at the footprint, so scale.y is height
  /* A pitched roof, unit-sized: eaves at y=0 on a 1x1 footprint, ridge along X
     at y=1. Two slopes, two gable ends, no soffit (nobody sees it). UVs are
     planar per face so an instance scaled to a house tiles in metres on its
     own slope. 8 triangles; the suburbs' single strongest "houses" cue. */
  const gable = (() => {
    const p = [], n = [], u = [];
    const tri = (a, b, c, nx, ny, nz, ua, ub, uc) => { p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) n.push(nx, ny, nz); u.push(...ua, ...ub, ...uc); };
    const s = Math.SQRT1_2;
    tri([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], 0, s, s, [0, 0], [1, 0], [1, 1]);      // +z slope
    tri([-0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0], 0, s, s, [0, 0], [1, 1], [0, 1]);
    tri([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, 0], 0, s, -s, [0, 0], [1, 0], [1, 1]);  // -z slope
    tri([0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 1, 0], 0, s, -s, [0, 0], [1, 1], [0, 1]);
    tri([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, 0], 1, 0, 0, [0, 0], [1, 0], [0.5, 1]);    // gable ends
    tri([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0], -1, 0, 0, [0, 0], [1, 0], [0.5, 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    return g;
  })();

  const geo = {
    box,
    gable,
    plane: new THREE.PlaneGeometry(1, 1),
    lens: new THREE.SphereGeometry(0.09, 8, 6),
    lamp: buildStreetLamp(),
    lampHead: buildLampHead(),
    signal: buildTrafficPost(),
    signalLamp: buildLampGeometry(),
    tree: buildTree(),
    canopy: buildCanopy(),
    bollard: buildBollard(),
    bin: buildBin(),
    treeGrille: treeGrille(),
    shelter: buildShelter(),
    ac: buildAcUnit(),
    tank: buildWaterTank(),
    hut: buildRoofHut(),
    stunt: buildStuntGeometries(),      // keyed by body style
  };

  const loadPBR = (path, srgb = true, tile = 1) => {
    const t = ultraTexture(path, srgb, anisotropyOf()) ?? loadTexture(path);   // ultra preset only; null everywhere else
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(tile, tile);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = anisotropyOf();   // the device max (main.js sets it): the road is the one surface always seen at a grazing angle, where 8 samples still shimmer
    return t;
  };
  const setORM = (m, ormTex) => {
    m.aoMap = ormTex;
    m.roughnessMap = ormTex;
    m.metalnessMap = ormTex;
    ormTex.channel = 0;
  };

  const mat = {
    // Standard rather than Lambert on the carriageway: roughness plus the
    // environment map is what makes wet asphalt catch the sky and the lamps.
    road: new THREE.MeshStandardMaterial({
      map: road, roughness: 0.36, metalness: 0.08, envMapIntensity: 1.05,
    }),
    // Scanned PBR tarmac with aggregate, clean uniform surface and normal relief (zero black patches)
    tarmac: (() => {
      const tile = ultraOn() ? 4 : 2;   // ultra: 4.6 m a tile, not 9.2 -- 890 texels a metre; the set has no patch big enough to show it
      const orm = loadPBR('/textures/asphalt_orm.png', false, tile);
      const m = new THREE.MeshStandardNodeMaterial({
        map: loadPBR('/textures/asphalt_albedo.png', true, tile),
        normalMap: loadPBR('/textures/asphalt_normal.png', false, tile),
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: orm,
        metalnessMap: orm,
        roughness: 0.82, metalness: 0.0, envMapIntensity: 0.25,
      });
      orm.channel = 0;
      m.colorNode = materialColor.rgb.mul(roadWear());   // wheel paths, resurfacing, kerb grit (world/roadLook.js)
      return m;
    })(),
    /* Road paint, drawn as geometry a hair above the tarmac. LIT since
       2026-09-23: as MeshBasicMaterial all the road markings glowed at full
       white in the shade of a tower, took no shadow (a car's shadow stopped at
       the stripe) and shone at night like a light source -- one of the loudest
       "not GTA" tells in the recording. Now it is worn paint on the road:
       shadowed, dark at night outside the lamp pools. */
    paint: wornPaint(new THREE.MeshStandardNodeMaterial({
      color: 0xbebfb7, roughness: 0.62, metalness: 0, envMapIntensity: 0.4,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    })),
    paintWarm: wornPaint(new THREE.MeshStandardNodeMaterial({
      color: 0xd1a453, roughness: 0.62, metalness: 0, envMapIntensity: 0.4,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    })),
    kerbFace: kerbStone(),
    intersection: new THREE.MeshStandardMaterial({
      map: intersection, roughness: 0.38, metalness: 0.08, envMapIntensity: 1.0,
    }),
    walk: new THREE.MeshLambertMaterial({ map: walk }),
    // Scanned PBR pavement slabs with mortar relief and surface roughness
    walkDistrict: (() => {
      const m = new THREE.MeshStandardMaterial({
        map: loadPBR('/textures/pavement_slab_albedo.png', true, 1),
        normalMap: loadPBR('/textures/pavement_slab_normal.png', false, 1),
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 0.72, metalness: 0.04,
      });
      setORM(m, loadPBR('/textures/pavement_slab_orm.png', false, 1));
      return m;
    })(),
    // Scanned weathered kerb stones with chipped edges and occlusion
    kerb: (() => {
      const m = new THREE.MeshStandardMaterial({
        map: loadPBR('/textures/kerb_stone_albedo.png', true, 1),
        normalMap: loadPBR('/textures/kerb_stone_normal.png', false, 1),
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.68, metalness: 0.05,
      });
      setORM(m, loadPBR('/textures/kerb_stone_orm.png', false, 1));
      return m;
    })(),
    roof: new THREE.MeshLambertMaterial({ color: 0x2a2e34 }),
    roofPitch: new THREE.MeshStandardMaterial({ color: 0x4a4644, roughness: 0.92, metalness: 0 }),   // slate; a pitched roof reads by its shape, not its tile
    roofGlass: new THREE.MeshStandardMaterial({
      color: 0x1a222c, roughness: 0.18, metalness: 0.55, envMapIntensity: 1.35,
    }),
    crown: new THREE.MeshStandardMaterial({
      color: 0x90e0ef, emissive: 0x00b4d8, emissiveIntensity: 2.2,
      roughness: 0.2, metalness: 0.35,
    }),
    // Scanned galvanised painted metal for posts and street fixtures
    pole: (() => {
      const m = new THREE.MeshStandardMaterial({
        map: loadPBR('/textures/metal_galv_albedo.png', true, 2),
        normalMap: loadPBR('/textures/metal_galv_normal.png', false, 2),
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.5, metalness: 0.65,
      });
      setORM(m, loadPBR('/textures/metal_galv_orm.png', false, 2));
      return m;
    })(),
    /* Emissive, not Basic. main.js dims lampGlow.emissiveIntensity for daylight
       -- a property a MeshBasicMaterial does not have -- and the bloom pass
       reads the emissive MRT channel, so as a Basic material the lamp heads
       neither dimmed by day nor bloomed by night. Now they do both. */
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0x3a3226, emissive: 0xffe2b2, emissiveIntensity: 3.2, roughness: 0.35,
    }),
    // unlit so a red lens stays red at night; brightness comes from instance colour
    signalLamp: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    plant: new THREE.MeshStandardMaterial({ color: 0x4b4f55, roughness: 0.78, metalness: 0.4 }),
    // additive cone under each lamp head: haze doing what a real light would
    lampCone: additive(new THREE.MeshBasicMaterial({
      color: 0xffd499, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, fog: false,
    })),
    /* Trees and lawns are node materials (world/foliage.js, 2026-09-28): the
       canopy's hue is the instance colour, the material only shades it, and the
       park ground is a mown lawn, not the leaf material. `leafPlain` keeps the
       old flat green for the legacy grid (city.js), which has no instance colour. */
    bark: barkMaterial(),
    barkPlain: new THREE.MeshLambertMaterial({ color: 0x312b25 }),
    leaf: leafMaterial(),
    leafPlain: new THREE.MeshStandardMaterial({ color: 0x2f4328, roughness: 0.92, metalness: 0 }),
    parkGround: lawnMaterial(),
    bin: new THREE.MeshStandardMaterial({ color: 0x282c31, roughness: 0.7, metalness: 0.4 }),
    tailDim: new THREE.MeshStandardMaterial({
      color: 0x4a1013, emissive: 0xa8181c, emissiveIntensity: 0.7, roughness: 0.3,
    }),
    pool: additive(new THREE.MeshBasicMaterial({
      map: pool, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, opacity: 1.0, fog: false,
    })),
    // one white material for every parked car; colour comes per instance, so a
    // whole street of mixed cars is one draw call per silhouette
    parked: carMats.stunt,
    carGlass: carMats.glass,
  };

  geo.lampCone = new THREE.ConeGeometry(3.1, 8.4, 12, 1, true);
  // origin-centred glowing cap for the catalogue lamps (dressing.js places it)
  geo.lampCap = new THREE.BoxGeometry(0.34, 0.12, 0.62);
  // Phase 1 shop signs: one atlas, one node material, one quad (world/signs.js)
  geo.sign = signGeometry();
  mat.sign = buildSignMaterial(texSignAtlas());
  mat.windowQuad = buildWindowMaterial();
  mat.beacon = new THREE.MeshStandardMaterial({ color: 0x3a0a0a, emissive: 0xff2a1a, emissiveIntensity: 1.5, roughness: 0.6 });
  mat.beacon.name = 'beacon';
  geo.species = Object.fromEntries(TREE_SPECIES.map((k) => [k, buildSpecies(k)]));

  return {
    geo, mat, carMats,
    bodyKeys: BODY_KEYS, bodySpecs: BODY_TYPES, paints: PAINT_COLOURS,
    facades: (() => {
      const f = buildFacadeMaterials();
      // makeTileable returns a NODE material, so the result must be kept
      for (const k of Object.keys(f)) f[k] = f[k].map(makeTileable);
      return f;
    })(),
    base: (() => {
      const b = buildBaseMaterials();
      b.materials = b.materials.map(makeTileable);
      return b;
    })(),
    baseHeight: BASE_H,
    poolTexture: pool,
  };
}
