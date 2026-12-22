/**
 * Quality presets: Low / Medium / High, plus Auto (pick by GPU tier).
 *
 * Owner's policy (2026-09-22): protect frame time before fidelity. Every knob
 * here is sized from the census on the M2 Air (integrated, auto-LITE):
 *   - shadows are 48% of all triangles (3.27M -> 1.71M with ?noshadow) and
 *     ~300 draws, so the shadow TIER is the biggest single lever;
 *   - the render submit is 74-95% of frame CPU, so DENSITY (traffic, far
 *     traffic) is the cheapest runtime lever -- no reallocation, no pipeline;
 *   - fill: 0.78 MP 16.6 ms vs 8.29 MP 40.6 ms at the same draws, so the
 *     pixel budget is the second runtime lever.
 *
 * BOOT-TIME knobs (WebGPU trap, CLAUDE.md: toggling castShadow / shadowMap /
 * post passes at runtime invalidates pipelines -> black frames or a ~2 s
 * stall): shadows, bloom, aa (SMAA), msaa, precompile, blur, streamRadius, and the CONSTRUCTED counts.
 * RUNTIME-SAFE knobs: pixel ratio, traffic live count, farTraffic count.
 */

export const QUALITY_NAMES = ['auto', 'mobile', 'low', 'balanced', 'medium', 'high', 'ultra'];   // the title-card cycle order
export const STORAGE_KEY = 'hb.quality';                          // shared with core/gpu.js ('lite' | 'full' live there too)

export const PRESETS = {
  /* Mobile (2026-09-24, Arun: "make a mobile version too, iPhone 15"): Auto's
     pick on a touch device. A phone GPU is a quarter of a laptop's and the
     panel is DPR 3 (2556x1179 on an iPhone 15): 0.35 MP drawn and upscaled,
     no shadows, the night glow kept at a quarter resolution, one real light,
     a thin fleet and crowd. Unmeasured on a device. */
  mobile: {
    shadows: 'off',
    shadowMap: 1024,           // unused while shadows are off
    bloom: true,
    msaa: false,
    precompile: false,
    aa: false,
    blur: false,
    pixelBudget: 1200 * 554,  // ~0.66 MP (was 0.35: the car read as a smear on a 3 MP iPhone panel); DRS walks it down if the frame runs over
    streamRadius: 1,
    traffic: 8,
    crowd: 30,
    farTraffic: 30,
    lights: 1,
    bloomScale: 0.25,
    birds: 24,               // world/birds.js pool: ONE draw whatever the count, ~16 tris a bird
  },
  low: {
    shadows: 'off',           // -48% triangles, -~300 draws (census)
    shadowMap: 1024,           // unused while shadows are off
    bloom: false,             // ~12 passes
    msaa: false,
    precompile: false,
    aa: false,                // SMAA, 3 passes
    blur: false,
    pixelBudget: 960 * 573,   // ~0.55 MP: 30% fewer pixels than LITE's 0.78 MP
    streamRadius: 1,          // 3x3 chunks, what LITE ships today
    traffic: 14,
    crowd: 80,
    farTraffic: 60,
    lights: 2,              // real night point lights (game/lighting.js LightPool); the rest glow as sprites
    bloomScale: 0.5,          // bloom mip chain resolution (1 = full)
    birds: 48,               // world/birds.js pool: ONE draw whatever the count, ~16 tris a bird
  },
  /* Balanced (2026-09-22): Auto's pick on an integrated GPU. Medium was sized
     on the M2 Air and the owner still called it "very sad" there -- a fanless
     machine throttles its GPU after a few minutes, so a preset measured cold
     runs slow warm. Keeps what makes the city read (near shadows under the car
     and lamps, the night bloom), drops SMAA, renders 0.55 MP (-30% pixels vs
     medium), and runs lighter traffic and crowds (the submit is 74-95% of
     frame CPU). Explicit Medium / High are unchanged. */
  /* 2026-09-24 (Arun: "remove them"): Balanced also runs 3 real night lights
     (was 6) and bloom at a QUARTER resolution (was a half: the glow softens a
     little, its mip chain costs a quarter). */
  balanced: {
    shadows: 'near',
    shadowMap: 1024,           // the M2 Air's auto pick: unchanged cost
    bloom: true,
    msaa: false,
    precompile: false,
    aa: false,
    blur: false,
    pixelBudget: 960 * 573,
    streamRadius: 1,
    traffic: 14,
    crowd: 80,
    farTraffic: 60,
    lights: 2,              // real night point lights (game/lighting.js LightPool); the rest glow as sprites
    bloomScale: 0.25,          // bloom mip chain resolution (1 = full)
    birds: 64,               // world/birds.js pool: ONE draw whatever the count, ~16 tris a bird
  },
  medium: {
    shadows: 'near',          // 1 cascade, 1024 map, 160 m: the near ring only (cascade 0 is 0-52 m today; 160 m keeps street shadows under the car and lamps)
    shadowMap: 2048,           // one near cascade 2x sharper: depth-only fill 1 -> 4 MP, 0 draws (2026-09-28)
    bloom: true,
    msaa: true,
    precompile: true,
    aa: false,
    blur: false,
    pixelBudget: 1152 * 680,  // 0.78 MP, LITE's budget (renderer.js RENDER_BUDGET_PX_LITE)
    /* 1, not 2: the auto pick on the target machine is medium, and LITE runs a
       3x3 ring there today (districtWorld.js:192). 5x5 is 25/9 the chunk work
       with no measurement behind it; radius is a boot-time knob, so the safe
       side is the measured one. High gets the 5x5. */
    streamRadius: 1,
    traffic: 26,
    crowd: 160,
    farTraffic: 120,
    lights: 4,              // real night point lights (game/lighting.js LightPool); the rest glow as sprites
    bloomScale: 0.5,          // bloom mip chain resolution (1 = full)
    birds: 96,               // world/birds.js pool: ONE draw whatever the count, ~16 tris a bird
  },
  high: {
    shadows: 'full',          // whatever the GPU tier already runs: 2x1024/320 m LITE, 3x2048/520 m FULL
    shadowMap: null,           // the GPU tier's own rule (3x2048 FULL, 2x1024 LITE)
    bloom: true,
    msaa: true,
    precompile: true,
    aa: true,
    blur: true,
    pixelBudget: 1440 * 860,  // 1.24 MP, the 60 fps floor (renderer.js RENDER_BUDGET_PX)
    streamRadius: 2,          // 5x5
    traffic: 36,
    trafficNight: 40,         // main.js: DAY ? 36 : 40, kept
    crowd: 320,
    farTraffic: 220,
    lights: 6,              // real night point lights (game/lighting.js LightPool); the rest glow as sprites
    bloomScale: 0.5,          // bloom mip chain resolution (1 = full)
    birds: 128,               // world/birds.js pool: ONE draw whatever the count, ~16 tris a bird
  },
  /* ULTRA 4K (2026-12-22, Arun: "assets should be of 4k"). Only ever chosen by
     hand: Auto and phones never land here. High's city, plus the 2048 / 4096
     texture sets (world/ultraTextures.js, ~150 MB more to download), all three
     shadow cascades at 2048 whatever the GPU tier, MSAA and SMAA. The drawing
     buffer is renderScale()'s 3840 on the long side, as on every preset. */
  ultra: {
    shadows: 'full',
    shadowMap: 2048,
    bloom: true,
    msaa: true,
    precompile: true,
    aa: true,
    blur: true,
    pixelBudget: 3840 * 2160,
    streamRadius: 2,
    traffic: 36,
    trafficNight: 40,
    crowd: 320,
    farTraffic: 220,
    lights: 6,
    bloomScale: 0.5,
    birds: 128,
  },
};

/** What the menus call a preset. */
export const qualityLabel = (name) => (name === 'ultra' ? 'ULTRA 4K' : name.toUpperCase());

export const FIELDS = Object.keys(PRESETS.low);   // the required set; high's trafficNight is optional

/** The preset one step down, or null at the bottom. */
export function nextLower(name) {
  return name === 'ultra' ? 'high' : name === 'high' ? 'medium' : name === 'medium' ? 'balanced' : name === 'balanced' ? 'low' : null;
}

/**
 * ?quality=low|medium|high|auto  >  localStorage hb.quality  >  'auto'.
 * Auto picks medium on an integrated / LITE GPU, high otherwise (the tier
 * comes from core/gpu.js: resolveQualityMode already honours ?lite / ?full).
 * `hb.quality` may also hold 'lite' | 'full' (gpu.js's tier override) -- those
 * are not preset names, so they fall through to auto, and the tier they set
 * decides the auto pick. One key, two vocabularies, no mapping table.
 */
export function resolveQuality({ isLite = false, mobile = false, search = null, storage = null } = {}) {
  const q = new URLSearchParams(search ?? (typeof location !== 'undefined' ? location.search : ''));
  let name = (q.get('quality') || '').toLowerCase();
  let source = 'url';
  if (!QUALITY_NAMES.includes(name)) {
    name = '';
    /* A phone always boots on the mobile preset (2026-09-24): a desktop preset
       saved in hb.quality (or picked once from the menu) must never land a
       phone on High. Only ?quality= overrides it. */
    if (!mobile) try {
      const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
      const saved = (store?.getItem(STORAGE_KEY) || '').toLowerCase();
      if (PRESETS[saved]) { name = saved; source = 'saved'; }
    } catch { /* private mode */ }
  }
  if (!name || name === 'auto') {
    if (mobile) { name = 'mobile'; source = 'auto, touch device'; }
    else { name = isLite ? 'balanced' : 'high'; source = `auto, ${isLite ? 'integrated' : 'discrete'} GPU`; }
  }
  if (mobile && name === 'ultra') { name = 'mobile'; source = 'ultra is not for phones'; }   // 0.6 GB of textures: Safari closes the tab
  return { name, source, preset: PRESETS[name] };
}

/** The one boot line: 'quality: MEDIUM (auto, integrated GPU) shadows near, bloom on, aa off, 0.78 MP, radius 1, traffic 26, crowd 0'. */
export function describeQuality(name, source, p, { traffic = p.traffic, crowd = p.crowd } = {}) {
  const on = (b) => (b ? 'on' : 'off');
  return `quality: ${name.toUpperCase()} (${source}) shadows ${p.shadows}, bloom ${on(p.bloom)}, aa ${on(p.aa)}, ${(p.pixelBudget / 1e6).toFixed(2)} MP, radius ${p.streamRadius}, traffic ${traffic}, crowd ${crowd}`;
}

/**
 * Is this machine too slow for ULTRA? Fed the real time between frames; answers
 * true ONCE, when every 2 s stretch of the last `hold` seconds averaged under
 * `fps`. The first `warm` seconds (streaming, first shaders) do not count, nor
 * does a gap over a second (a tab in the background, the pause menu).
 */
export class SlowWatch {
  constructor({ fps = 40, warm = 15, hold = 8 } = {}) { Object.assign(this, { fps, warm, hold, t: 0, n: 0, slow: 0, rate: 0, done: false }); }
  frame(dt) {
    if (this.done || !(dt > 0) || dt > 1) return false;
    if (this.warm > 0) { this.warm -= dt; return false; }
    this.t += dt; this.n++;
    if (this.t < 2) return false;
    this.rate = this.n / this.t;
    this.slow = this.rate < this.fps ? this.slow + this.t : 0;
    this.t = this.n = 0;
    return (this.done = this.slow >= this.hold);
  }
}

/* Runtime density ladder. Step 0 is the preset; each step keeps this fraction
   of the civilian and far-traffic counts. Two steps before resolution moves:
   the render submit is 74-95% of frame CPU and a hidden car is a draw that
   never happens, while a resolution step reallocates every render target. */
export const DENSITY_STEPS = [1, 0.6, 0.35];

/**
 * Cap the live civilian fleet WITHOUT touching traffic.js: cars past `n` are
 * spliced off `traffic.cars` into `traffic._spare` and hidden, so the update
 * loop (traffic.js:1078 respawns every !live car) never sees them. Restoring
 * pushes them back; their meshes were compiled at boot, so unhiding is free.
 * ponytail: `_losBlockers` (traffic.js:1407) is a cached spread of `cars`
 * and can hold a hidden car until the parked set changes -- a stale, invisible
 * LOS blocker for a few seconds, not a crash.
 */
export function limitTraffic(traffic, n) {
  if (!traffic?.cars) return 0;
  traffic._spare ??= [];
  while (traffic.cars.length > n) {
    const c = traffic.cars.pop();
    c.live = false; if (c.mesh) c.mesh.visible = false;
    traffic._spare.push(c);
  }
  while (traffic.cars.length < n && traffic._spare.length) traffic.cars.push(traffic._spare.pop());
  return traffic.cars.length;
}

/** farTraffic.n sizes its loops and the sprite count; the buffers were sized at boot, so only ever lower it below that. */
export function limitFarTraffic(far, n) {
  if (!far) return 0;
  far._n0 ??= far.n;
  far.n = Math.max(0, Math.min(far._n0, Math.round(n)));
  return far.n;
}
