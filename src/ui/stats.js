import * as THREE from 'three';
import { BUILD_MS } from '../core/budgets.js';

/**
 * The dev overlay. F3.
 *
 * Every number in docs/BUDGETS.md, live, red when over. It exists because
 * nothing else on the roadmap can be honestly claimed without it: "no frame
 * over 20 ms" and "texture memory is flat, not climbing" are acceptance tests,
 * and an acceptance test you cannot read is a wish.
 *
 * Frame time is reported as a rolling 1% -worst as well as a median. A median
 * hides exactly the thing chunk streaming does wrong -- one 60 ms frame in
 * sixty is invisible in an average and very visible to a player.
 */

const BUDGET = {
  frameMs: 16.6,
  draws: 1400,   // docs/BUDGETS.md; 1150 / 3.2M is the Phase-0 target, not the limit
  tris: 4.0e6,
  textureMB: 512,
  chunks: 25,
  chunkBuildMs: BUILD_MS,   // the streamer's own per-frame budget (core/budgets.js), not a second opinion
};

const PERF = typeof location !== 'undefined' && new URLSearchParams(location.search).has('perf');

/**
 * Make `renderer.info.render` tell the truth on WebGPU. three r185 counts a draw
 * when it is issued, and a chunk's draws are issued once, into its render bundle;
 * every later frame, and every shadow pass, only replays the bundle and counts
 * nothing. So each bundle's own draws are noted while it is recorded and added
 * each time it is replayed. WebGL cannot record (no beginBundle): the chunks are
 * ordinary draws there, already counted, and this does nothing.
 * WebGPU also has no call for mipmaps: three draws a triangle for each level of
 * a texture it refreshes, and does not count those either. Here they count.
 * Install before the first frame: a bundle recorded earlier has no note.
 * Returns the frame's replayed share, or null on WebGL. Nothing is allocated
 * per frame, only once per bundle.
 */
export function countReplays(renderer) {
  const backend = renderer?.backend, info = renderer?.info;
  if (typeof backend?.beginBundle !== 'function') return null;
  if (backend.__replays) return backend.__replays;
  const share = backend.__replays = { draws: 0, tris: 0 }, notes = new WeakMap();
  const update = info.update, reset = info.reset, finish = backend.finishBundle, add = backend.addBundle;
  info.update = function (object, count, instances) {
    const before = this.render.triangles;
    update.call(this, object, count, instances);
    // null inside a nested pass (core/renderer.js patchNestedRenderInBundle), so a shadow map drawn while a chunk is recorded stays out of its note
    const bundle = renderer._currentRenderBundle;
    if (!bundle) return;
    let n = notes.get(bundle);
    if (!n) notes.set(bundle, n = { draws: 0, tris: 0, newDraws: 0, newTris: 0, fresh: false });
    n.newDraws++; n.newTris += this.render.triangles - before;
  };
  info.reset = function () { share.draws = share.tris = 0; reset.call(this); };
  backend.finishBundle = function (context, bundle) {
    finish.call(this, context, bundle);
    const n = notes.get(bundle);
    if (n) { n.draws = n.newDraws; n.tris = n.newTris; n.newDraws = n.newTris = 0; n.fresh = true; }
  };
  const pictures = backend.textureUtils, levels = pictures?._generateMipmaps;
  if (typeof levels === 'function') pictures._generateMipmaps = function (texture, encoder) {
    levels.call(this, texture, encoder);
    const n = (texture.mipLevelCount - 1) * texture.depthOrArrayLayers;
    info.render.drawCalls += n; info.render.triangles += n;
  };
  backend.addBundle = function (context, bundle) {
    add.call(this, context, bundle);
    const n = notes.get(bundle);
    if (!n) return;
    if (n.fresh) { n.fresh = false; return; }      // recorded just now: three has counted it
    info.render.drawCalls += n.draws; info.render.triangles += n.tris;
    share.draws += n.draws; share.tris += n.tris;
  };
  return share;
}

/**
 * three r185 books every compressed texture as ONE byte (Info.js
 * _getTextureMemorySize), so its texture sum leaves the KTX2 library out. Book
 * the bytes that are uploaded instead: the levels the file brings.
 * It also books a texture once, when it is first used: one whose image is still
 * loading is a 1 x 1 stand-in then, and stays 5 bytes in the sum for ever. Book
 * it again when its real texture is made. The levels are added up right there:
 * the ultra set drops its own copy as soon as it is uploaded, before three books it.
 */
export function sizeTextures(renderer) {
  const info = renderer?.info, backend = renderer?.backend;
  if (!info?.memoryMap || info.__sized) return;
  info.__sized = true;
  const create = info.createTexture, sent = new WeakMap();
  const levels = (texture) => { let n = 0; for (const level of texture.mipmaps ?? []) n += level.data?.byteLength ?? 0; return n; };
  const mend = (texture) => {
    if (!texture.isCompressedTexture || info.memoryMap.get(texture) !== 1) return;
    const bytes = levels(texture) || sent.get(texture);
    if (!bytes) return;
    info.memoryMap.set(texture, bytes); info.memory.texturesSize += bytes - 1; info.memory.total += bytes - 1;      // destroyTexture() takes away what the map holds
  };
  info.createTexture = function (texture) { create.call(this, texture); mend(texture); };
  for (const texture of info.memoryMap.keys()) mend(texture);
  const make = backend?.createTexture;
  if (typeof make === 'function') backend.createTexture = function (texture, options) {
    make.call(this, texture, options);
    if (texture.isCompressedTexture) sent.set(texture, levels(texture));
    const was = info.memoryMap.get(texture);
    if (was === undefined) return;              // the first time: three books it itself, right after this
    const now = info._getTextureMemorySize(texture);
    info.memoryMap.set(texture, now); info.memory.texturesSize += now - was; info.memory.total += now - was;
    mend(texture);
  };
}

/* Bytes of one pixel in the formats a picture buffer is made of; four unless listed. */
const WIDE = { rgba16float: 8, rgba32float: 16, rg16float: 4, rg32float: 8, r16float: 2, r8unorm: 1, rg8unorm: 2, depth16unorm: 2, 'depth32float-stencil8': 8,
  0x881A: 8, 0x8814: 16, 0x822F: 4, 0x8230: 8, 0x822D: 2, 0x8229: 1, 0x822B: 2, 0x81A5: 2, 0x8CAD: 8 };
const pixels = (g) => g.width * g.height * (g.depthOrArrayLayers ?? 1) * (WIDE[g.format] ?? 4);

/**
 * Picture buffers: the copies with several samples a pixel (smooth edges), and
 * WebGL's renderbuffers. They grow with the picture, and three r185 books none of
 * them: on WebGPU it books a colour target without its `-msaa` twin and a depth
 * target as if it had one sample; on WebGL no renderbuffer at all. This adds up
 * exactly what the texture figure leaves out, so textures + these = the whole.
 *
 * It is what the game ASKS the driver for. It cannot be known from a page what a
 * tile-based chip (Apple's, a phone's) really keeps: it may hold the samples in
 * tile memory and never write them out. Nor are the canvas's own pictures in it:
 * the browser makes those and does not say how many.
 * Returns () => bytes. Install before the first frame.
 */
export function countPictureBuffers(renderer) {
  const backend = renderer?.backend, made = new Map(), tools = backend?.textureUtils, gl = backend?.gl;
  let bytes = 0, stale = false;
  if (gl?.renderbufferStorageMultisample) {
    let bound = null;
    const on = (name, note) => { const call = gl[name]; gl[name] = function (...a) { note(a); return call.apply(this, a); }; };
    const put = (samples, format, width, height) => { made.set(bound, pixels({ width, height, format }) * Math.max(1, samples)); stale = true; };
    on('bindRenderbuffer', ([, b]) => { bound = b; });
    on('renderbufferStorage', ([, f, w, h]) => put(1, f, w, h));
    on('renderbufferStorageMultisample', ([, n, f, w, h]) => put(n, f, w, h));
    on('deleteRenderbuffer', ([b]) => { stale = made.delete(b) || stale; });
    return () => { if (stale) { stale = false; bytes = 0; for (const b of made.values()) bytes += b; } return bytes; };
  }
  if (typeof tools?.createTexture !== 'function') return () => 0;
  const create = tools.createTexture, destroy = tools.destroyTexture, colour = tools.getColorBuffer;
  tools.createTexture = function (texture, options) {
    create.call(this, texture, options);
    const { texture: one, msaaTexture: twin } = backend.get(texture);
    if (twin || one?.sampleCount > 1) { made.set(texture, { one, twin }); stale = true; }
  };
  tools.destroyTexture = function (texture, isDefault) { stale = made.delete(texture) || stale; destroy.call(this, texture, isDefault); };
  // the canvas's own colour buffer, only without the post stack (?nopost)
  if (colour) tools.getColorBuffer = function () { const one = colour.call(this); if (made.get(tools)?.one !== one) { made.set(tools, { one }); stale = true; } return one; };
  return () => {
    if (!stale) return bytes;
    stale = false; bytes = 0;
    for (const [texture, { one, twin }] of made) {
      if (twin) bytes += pixels(twin) * twin.sampleCount;
      if (one?.sampleCount > 1) bytes += pixels(one) * one.sampleCount - (renderer.info.memoryMap.get(texture) ?? 0);      // one sample of a depth target is in the texture figure already
    }
    return bytes;
  };
}

export class Stats {
  constructor(renderer = null) {
    this.replays = countReplays(renderer);
    sizeTextures(renderer);
    this.pictureBuffers = countPictureBuffers(renderer);
    this.on = false;
    this.samples = [];          // rolling 600 frames
    this.spikeLog = [];         // recorded spikes
    this.frameIndex = 0;
    this.currentFrameChunkMs = 0;
    this.currentFrameChunkSlices = 0;
    this.lastPrograms = 0;
    this.worstCause = 'normal';

    this.chunkMs = 0;
    this.worstChunkMs = 0;
    this.spikeCount = 0;          // whole session
    this.byCause = {};            // cause -> count, whole session
    this.sessionFrames = 0;
    this.sessionWorst = { ms: 0, cause: 'none', frame: 0, t: 0 };
    this.lastSpikeLog = 0;
    this.lastSummary = performance.now();
    this.summarySpikes = 0;
    this.chunkTotals = [];      // whole-chunk build cost, last ten, for photo.line()
    this.worstStepMs = 0;       // longest single un-yielded generator step of any chunk since load
    this.el = null;
    this.snapshot = { draws: 0, tris: 0, replayedDraws: 0, replayedTris: 0, textureMB: 0, pictureMB: 0 };

    if (typeof window !== 'undefined') {
      /* The paste-back report. Plain text, one call, everything a stall
         diagnosis needs in ~15 lines: how long you played, the frame-time
         distribution, every spike cause with a count, the worst single frame
         and where you were, the last ten whole-chunk build costs, and the
         last 20 spikes with timestamps. Type __lagReport() in the console and
         paste what it prints. */
      window.__lagReport = () => {
        const win = this.samples.map((e) => e.ms).sort((a, b) => a - b);
        const q = (p) => win.length ? win[Math.min(win.length - 1, Math.floor(p * win.length))].toFixed(1) : '-';
        const causes = Object.entries(this.byCause).sort((a, b) => b[1] - a[1])
          .map(([c, n]) => `    ${String(n).padStart(4)}  ${c}`).join('\n') || '    (none)';
        const recent = this.spikeLog.slice(-20)
          .map((e) => `    f${e.frame}  ${e.ms.toFixed(1)} ms  ${e.cause}`).join('\n') || '    (none)';
        const text = [
          `HALSTEAD BAY LAG REPORT  ${new Date().toISOString()}`,
          `  session   ${(performance.now() / 1000).toFixed(0)} s, ${this.sessionFrames} frames, ${this.spikeCount} spikes (${(100 * this.spikeCount / Math.max(1, this.sessionFrames)).toFixed(2)}%)`,
          `  last 600  p50 ${q(0.5)} ms · p95 ${q(0.95)} ms · p99 ${q(0.99)} ms · worst ${q(1)} ms`,
          `  worst     ${this.sessionWorst.ms.toFixed(1)} ms at ${this.sessionWorst.t.toFixed(1)} s (frame ${this.sessionWorst.frame}): ${this.sessionWorst.cause}`,
          `  chunks    last ten whole builds: ${this.chunkTotals.map((m) => m.toFixed(0)).join(' ') || '-'} ms · worst slice ${this.worstChunkMs.toFixed(1)} ms`,
          `  scene     ${this.snapshot.draws} draws · ${(this.snapshot.tris / 1e6).toFixed(2)}M tris · ${this.snapshot.programs} shader programs · ${this.snapshot.textures} textures · ${this.snapshot.textureMB.toFixed(0)} MB + ${this.snapshot.pictureMB.toFixed(0)} MB picture buffers`,
          `  gpu       ${window.__gpuInfo ? JSON.stringify(window.__gpuInfo).slice(0, 120) : 'n/a'}${window.__isLite ? ' · LITE' : ''}`,
          `  spikes by cause:`, causes,
          `  last 20 spikes:`, recent,
        ].join('\n');
        console.log(text);
        return text;
      };
      window.dumpSpikes = () => {
        if (!this.spikeLog.length) {
          console.log('[perf] No frame spikes recorded.');
          return;
        }
        console.table(this.spikeLog.map((s) => ({
          Frame: s.frame,
          'Time (ms)': s.ms.toFixed(1),
          Cause: s.cause,
          'Chunk ms': s.chunkMs.toFixed(1),
          'Compiles': s.compiles,
        })));
      };
    }

    addEventListener('keydown', (e) => {
      if (e.code === 'F3') { this.on = !this.on; this.#ensure().style.display = this.on ? 'block' : 'none'; }
    });
  }

  #ensure() {
    if (this.el) return this.el;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:12px;left:12px;z-index:50;display:none;'
      + 'font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;'
      + 'background:rgba(8,11,16,.82);color:#cfe0f5;padding:10px 13px;'
      + 'border-radius:7px;white-space:pre;pointer-events:none;'
      + 'text-shadow:0 1px 2px rgba(0,0,0,.6)';
    document.body.appendChild(el);
    this.el = el;
    return el;
  }

  /** Called by the world when it builds a chunk, in milliseconds. */
  reportChunkTotal(ms, worstStep = 0) {
    this.chunkTotals.push(ms);
    if (this.chunkTotals.length > 10) this.chunkTotals.shift();
    if (worstStep > this.worstStepMs) this.worstStepMs = worstStep;
  }

  reportChunkBuild(ms) {
    this.chunkMs = ms;
    this.currentFrameChunkMs += ms;
    this.currentFrameChunkSlices++;
    this.worstChunkMs = Math.max(this.worstChunkMs * 0.995, ms);
  }

  /**
   * THE count: everything else (F3, photo mode, /perf, the banner) reads the
   * snapshot this writes. `draws` and `tris` are the whole frame on both
   * backends, replayed chunks included; `replayed*` is the part of it that came
   * out of bundles. Never add the two.
   *
   * Read `renderer.info` AFTER grade.render() -- the counters accumulate
   * across every pass in the frame (the renderer's own animation pump resets
   * them once per rAF), and since Tier 1.1 the pipeline render IS the frame:
   * scene MRT pass, shadows, GTAO, bloom chain, output quad, all of it.
   * Not in any figure here: during the shader warm-up at the start, which runs
   * on after the loading card, compileAsync draws the shadow map BETWEEN
   * frames, and three clears its counter before this is read
   * (High, WebGPU: about 232 draws and 0.8M triangles each time; audit 14).
   */
  sample(renderer) {
    /* WebGPU counts differently: `render.calls` includes every pass three
       issues (shadows, the grade quad, compute) and accumulates across the
       frame, while `render.drawCalls` is the comparable number to WebGL's
       `calls`. Prefer it where it exists so the budget still means something. */
    const r = renderer.info.render;
    this.snapshot.draws = r.drawCalls ?? r.calls;
    this.snapshot.tris = r.triangles;
    this.snapshot.replayedDraws = this.replays?.draws ?? 0;
    this.snapshot.replayedTris = this.replays?.tris ?? 0;
    this.snapshot.programs = renderer.info.memory.programs;      // vertex, fragment and compute shaders alive; r185 has no info.programs
    this.snapshot.geometries = renderer.info.memory.geometries;
    this.snapshot.textures = renderer.info.memory.textures;
    this.snapshot.textureMB = (renderer.info.memory.texturesSize ?? 0) / 1048576;   // size, format and levels of every texture and render target, as asked for; not what the chip really holds
    this.snapshot.pictureMB = this.pictureBuffers() / 1048576;      // on top of textureMB, see countPictureBuffers
  }

  update(dt, world, renderer, framePhases = null, ctx = null) {
    this.frameIndex++;
    /* WALL CLOCK, not `dt`. The frame loop clamps dt to 50 ms so the physics
       cannot explode after a stall, which means dt*1000 saturates at exactly
       50.0 -- and the first report from this logger showed every spike as
       "50.0 ms", including one whose render phase measured 20,932 ms. A lag
       logger that cannot say how long the lag was is not one. */
    const wall = performance.now();
    const frameMs = this.lastWall ? wall - this.lastWall : dt * 1000;
    this.lastWall = wall;
    const currentPrograms = this.snapshot.programs;
    const compiles = this.lastPrograms > 0 && currentPrograms > this.lastPrograms
      ? currentPrograms - this.lastPrograms
      : 0;
    this.lastPrograms = currentPrograms;

    const chunkMs = this.currentFrameChunkMs;
    const chunkSlices = this.currentFrameChunkSlices;
    this.currentFrameChunkMs = 0;
    this.currentFrameChunkSlices = 0;

    // Diagnose spike cause
    const reasons = [];
    if (chunkMs > 3.0 || chunkSlices > 0) {
      reasons.push(`chunk build (${chunkSlices} slice${chunkSlices > 1 ? 's' : ''}, ${chunkMs.toFixed(1)}ms)`);
    }
    if (compiles > 0) {
      reasons.push(`${compiles} new shader program${compiles > 1 ? 's' : ''}`);
    }
    if (framePhases) {
      if (framePhases.physics > 6.0) reasons.push(`physics (${framePhases.physics.toFixed(1)}ms)`);
      if (framePhases.render > 16.0) reasons.push(`render pass (${framePhases.render.toFixed(1)}ms)`);
    }
    /* Causes the game can actually know about, beyond its own render loop
       (2026-09-15). These are what a stall usually IS when it is not a chunk:
       an asset still downloading, the texture library still decoding, or a
       boot phase still running. Without them every such frame said
       "GC / script execution", which is the diagnosis you give when you have
       not looked. */
    if (ctx?.pendingLoads > 0) reasons.push(`${ctx.pendingLoads} asset fetch${ctx.pendingLoads > 1 ? 'es' : ''} in flight`);
    if (ctx?.texturesLoading) reasons.push('textures still loading');
    if (ctx?.bootPhase) reasons.push(`boot: ${ctx.bootPhase}`);
    if (frameMs > 28.0 && reasons.length === 0) {
      reasons.push('GC / script execution');
    }
    const cause = reasons.length ? reasons.join(' + ') : 'normal';

    const entry = {
      frame: this.frameIndex,
      ms: frameMs,
      chunkMs,
      chunkSlices,
      compiles,
      cause,
    };

    // Rolling 600-frame window
    this.samples.push(entry);
    if (this.samples.length > 600) this.samples.shift();
    this.sessionFrames++;
    if (frameMs > this.sessionWorst.ms) this.sessionWorst = { ms: frameMs, cause, frame: this.frameIndex, t: performance.now() / 1000 };

    /* A summary line every 30 s, so a pasted console has a TIMELINE and not
       just the bad frames: what the median and 95th were, how many spikes and
       of what kind, how many chunks were built. A quiet 30 s prints nothing. */
    const tNow = performance.now();
    if (tNow - this.lastSummary > 30000) {
      this.lastSummary = tNow;
      const win = this.samples.map((e) => e.ms).sort((a, b) => a - b);
      if (win.length > 30) {
        const q = (p) => win[Math.min(win.length - 1, Math.floor(p * win.length))].toFixed(1);
        const spikesHere = this.spikeCount - this.summarySpikes; this.summarySpikes = this.spikeCount;
        if (spikesHere > 0 || PERF) {
          console.info(`[lag] ${(tNow / 1000).toFixed(0)}s summary: p50 ${q(0.5)} ms · p95 ${q(0.95)} ms · worst ${win[win.length - 1].toFixed(1)} ms · ${spikesHere} spikes in 30 s · chunks built ${this.chunkTotals.length}`);
        }
      }
    }

    // Log spike if ?perf active or significant hitch
    if (frameMs > 33.3 || (frameMs > 24.0 && (chunkMs > 2.0 || compiles > 0))) {
      this.spikeLog.push(entry);
      if (this.spikeLog.length > 100) this.spikeLog.shift();
      this.spikeCount++;
      this.byCause[cause] = (this.byCause[cause] || 0) + 1;
      /* Logged BY DEFAULT now, not only under ?perf, because the ask is "if it
         lags, the console must have something I can paste back". Rate-limited
         to one line per 250 ms so a bad second is a few lines, not a hundred;
         the full ring is still in __lagReport(). Position included so a stall
         can be walked to. */
      const nowMs = performance.now();
      if (PERF || nowMs - this.lastSpikeLog > 250) {
        this.lastSpikeLog = nowMs;
        const at = world?.camera ? ` @ ${Math.round(world.camera.position.x)},${Math.round(world.camera.position.z)}` : '';
        console.warn(`[lag] ${(nowMs / 1000).toFixed(1)}s frame ${this.frameIndex}: ${frameMs.toFixed(1)} ms — ${cause}${at}`);
      }
    }

    if (!this.on) return;

    // Statistical percentiles (computed only when F3 overlay is visible)
    const sorted = [...this.samples].sort((a, b) => a.ms - b.ms);
    const n = sorted.length;
    const median = sorted[n >> 1]?.ms || 0;
    const p95 = sorted[Math.min(n - 1, Math.floor(n * 0.95))]?.ms || 0;
    const p99 = sorted[Math.min(n - 1, Math.floor(n * 0.99))]?.ms || 0;
    const worstSample = sorted[n - 1];
    const worst = worstSample?.ms || 0;
    this.worstCause = worstSample?.cause || 'normal';

    const live = world && world.chunks ? world.chunks.size : 0;
    const isLite = world?.isLite ?? (world?.radius === 1);
    const chunkBudget = isLite ? 9 : BUDGET.chunks;

    const row = (label, value, budget, unit = '', fmt = (v) => v.toFixed(0)) => {
      const over = budget !== null && value > budget;
      const b = budget === null ? '' : ` / ${fmt(budget)}`;
      return `${over ? '!' : ' '} ${label.padEnd(13)}${fmt(value).padStart(7)}${b}${unit}\n`;
    };

    let out = '';
    out += `  quality     ${(isLite ? 'LITE' : 'FULL').padStart(7)}\n`;
    out += row('frame med', median, BUDGET.frameMs, ' ms', (v) => v.toFixed(1));
    out += row('frame 95th', p95, 20, ' ms', (v) => v.toFixed(1));
    out += row('frame 99th', p99, 24, ' ms', (v) => v.toFixed(1));
    out += row('frame worst', worst, 33.3, ' ms', (v) => v.toFixed(1));
    out += `  worst cause: ${this.worstCause}\n`;
    out += row('draw calls', this.snapshot.draws, BUDGET.draws);
    out += row('triangles', this.snapshot.tris / 1e6, BUDGET.tris / 1e6, ' M', (v) => v.toFixed(2));
    out += `  of which replayed ${String(this.snapshot.replayedDraws).padStart(4)} draws / ${(this.snapshot.replayedTris / 1e6).toFixed(2)} M\n`;
    out += row('texture mem', this.snapshot.textureMB, BUDGET.textureMB, ' MB');
    out += `  picture bufs${String(Math.round(this.snapshot.pictureMB)).padStart(7)} MB asked for, not in texture mem; a tiled chip may keep less\n`;
    out += row('live chunks', live, chunkBudget);
    out += row('chunk build', this.worstChunkMs, BUDGET.chunkBuildMs, ' ms', (v) => v.toFixed(1));
    out += row('chunk step', this.worstStepMs, BUDGET.chunkBuildMs, ' ms', (v) => v.toFixed(1));   // longest un-yielded generator step
    out += row('emit slice', window._catalogue?.emitWorstMs || 0, BUDGET.chunkBuildMs, ' ms', (v) => v.toFixed(1));   // longest catalogue merge slice (catalogue.js)
    out += `  geometries  ${String(this.snapshot.geometries).padStart(7)}\n`;
    out += `  textures    ${String(this.snapshot.textures).padStart(7)}\n`;
    out += `  programs    ${String(this.snapshot.programs).padStart(7)}\n`;
    out += `  px ratio    ${renderer.getPixelRatio().toFixed(2).padStart(7)}`;
    this.#ensure().textContent = out;
  }
}
