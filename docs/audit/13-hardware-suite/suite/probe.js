/**
 * The hands on the game. It runs in an iframe of our own origin and is driven only through what it already
 * puts on `window` (main.js, last block; ?debug hooks). Nothing in src/ is changed; a hook that is missing makes boot() say so.
 *
 * How a frame is seen: main.js ends every frame with grade.render(renderer, now / 1000), where `now` is the
 * clock at the frame's start: the same clock its own F9 benchmark uses. A microtask queued there runs when the
 * frame's script is over. So: interval = start to start, script = start to end, and no second animation loop.
 */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NEED = ['grade', 'renderer', 'camera', 'car', 'photo', 'stats', 'traffic', 'debris', 'damageModel', 'start', '__warp', '__time', '__rain', '_world'];

/**
 * Draws and triangles of a frame. On WebGPU three.js replays each city chunk from a recording (a render bundle) that its own
 * counter does not see, so the game counts those apart and they are added. Its WebGL backend cannot record (no beginBundle):
 * there the chunks are in the first figure already, and adding them counts the city twice. The same holds with ?nobundles.
 * A game with the mended counter (review/00-counters) has `replayedDraws` and no `bundledDraws`: its figures are whole already.
 */
export const replays = (renderer, chunks) => typeof renderer.backend?.beginBundle === 'function' && [...chunks.values()].some((g) => g.isBundleGroup);
export const countOf = (s, replayed) => ({ draws: s.draws + (replayed ? s.bundledDraws || 0 : 0), tris: s.tris + (replayed ? s.bundledTris || 0 : 0) });

/** Times of single passes -> per frame: everything the chip did, and the part of it that was compute work. Only frames that drew something. */
export function byFrame(pools) {
  const sum = { render: new Map(), compute: new Map() };
  for (const [k, times] of pools) for (const [uid, d] of times) { const f = /:f(\d+)$/.exec(uid)?.[1]; if (f && d >= 0 && d < 5000) sum[k].set(f, (sum[k].get(f) || 0) + d); }
  const drawn = [...sum.render].filter(([, v]) => v > 0);
  return { all: drawn.map(([f, v]) => v + (sum.compute.get(f) || 0)), compute: drawn.filter(([f]) => sum.compute.has(f)).map(([f]) => sum.compute.get(f)) };
}

export class Probe {
  constructor(frame) { this.frame = frame; this.errors = []; this.reset(); }
  get win() { return this.frame.contentWindow; }

  reset() { this.t = []; this.cpu = []; this.sub = []; this.draws = []; this.tris = []; this.sizes = new Set(); this.long = []; this.longFrom = this.win?.performance?.now?.() ?? 0; }

  /** Load the game. Resolves with the load figures when its loading screen is gone and the city stands. */
  async boot(url, { limit = 180000, say = () => {} } = {}) {
    const t0 = performance.now(); let win = null, seen = null, dcl = 0;
    this.errors = []; this.hooked = null; this.replayed = undefined;
    this.frame.src = url;
    for (;;) {
      await sleep(seen ? 100 : 4);
      win = this.win;
      let doc = null; try { doc = win.document; } catch { throw new Error('the game left this address'); }
      if (win !== null && win.location.href !== 'about:blank' && doc !== seen && doc.documentElement) {           // a new document: also when the game reloads itself with ?webgl
        seen = doc; this.#early(win);
      }
      if (!seen) { if (performance.now() - t0 > limit) throw new Error('the game page never answered'); continue; }
      try { if (win.performance.__room !== doc) { win.performance.__room = doc; win.performance.setResourceTimingBufferSize(6000); win.performance.addEventListener('resourcetimingbufferfull', () => { this.lost = true; }); } } catch { /* an old browser */ }
      if (!dcl && doc.readyState !== 'loading') dcl = performance.now() - t0;
      const w = win._world, up = doc.getElementById('boot');
      if (w?.chunks?.size && w.primed && NEED.every((k) => win[k] !== undefined) && (!up || up.classList.contains('out'))) break;
      const err = doc.getElementById('booterr')?.innerText; if (err) this.note(err);
      say(doc.getElementById('bootmsg')?.textContent ?? 'Loading the game');
      if (performance.now() - t0 > limit) {
        const none = NEED.filter((k) => win[k] === undefined);
        throw new Error(`the game was not ready after ${Math.round(limit / 1000)} s${none.length ? ` (missing: ${none.join(', ')})` : ''}${err ? `: ${err.slice(0, 200)}` : ''}`);
      }
    }
    const readyMs = performance.now() - t0;
    this.#hook(win);
    return { readyMs, htmlMs: dcl, ...this.bytes() };
  }

  /** Before the game's own script: room for every download in the browser's list (it stops at 250), and ears for errors. */
  #early(win) {
    win.addEventListener('error', (e) => { if (e.message) this.note(e.message); });
    win.addEventListener('unhandledrejection', (e) => this.note('promise: ' + (e.reason?.message ?? e.reason)));
    const err = win.console.error; win.console.error = (...a) => { this.note(a.map((x) => x?.message ?? String(x)).join(' ')); err.apply(win.console, a); };
  }
  note(s) { const k = String(s).slice(0, 240), e = this.errors.find((x) => x.text === k); if (e) e.n++; else if (this.errors.length < 30) this.errors.push({ text: k, n: 1 }); }

  bytes() {
    const e = this.win.performance.getEntriesByType('resource'), n = this.win.performance.getEntriesByType('navigation')[0], all = n ? [n, ...e] : e, sum = (k) => all.reduce((s, x) => s + (x[k] || 0), 0);
    return { files: all.length, complete: !this.lost, overWire: sum('transferSize'), encoded: sum('encodedBodySize'), decoded: sum('decodedBodySize') };
  }

  #hook(win) {
    if (this.hooked === win.document) return;
    this.hooked = win.document;
    const { grade, renderer, photo, debris } = win, me = this;
    const draw = grade.render;
    grade.render = function (r, seconds) {
      const a = win.performance.now(), out = draw.apply(grade, arguments), b = win.performance.now(), start = seconds * 1000;
      if (me.rec) {
        me.t.push(start); me.sub.push(b - a); me.sizes.add(`${renderer.domElement.width}x${renderer.domElement.height}`);
        win.queueMicrotask(() => { me.cpu.push(win.performance.now() - start); const c = me.count1(); me.draws.push(c.draws); me.tris.push(c.tris); });
      }
      me.last = win.performance.now(); me.count = (me.count || 0) + 1;
      if (me.onDrawn) me.onDrawn(b);
      return out;
    };
    /* The camera is ours while photo mode is on; the car while `rail` is set (called just before the physics step). */
    const look = photo.update; photo.update = function (dt) { if (me.lens) me.lens(win.camera, win.performance.now()); else look.call(photo, dt); };
    const sweep = debris.update; debris.update = function (...a) { if (me.rail) me.rail(win.car, win.performance.now()); return sweep.apply(debris, a); };
    try {
      if (win.PerformanceObserver?.supportedEntryTypes?.includes('longtask')) {
        this.seesLong = true;
        new win.PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.startTime >= me.longFrom) me.long.push(e.duration); }).observe({ entryTypes: ['longtask'] });
      }
    } catch { /* not here */ }
  }

  /** Hold the picture at one size. mp: megapixels, or null for what the game itself starts with. Call before begin(). */
  pin(mp = null) {
    const { renderer, grade, innerWidth: w, innerHeight: h, devicePixelRatio: d } = this.win;
    const set = this.setRatio ??= renderer.setPixelRatio.bind(renderer), k = mp ? Math.sqrt(mp * 1e6 / (w * h)) : renderer.getPixelRatio();
    if (!this.guarded) {                                          // the game's own steps down arrive as a home-made 'resize'
      this.guarded = true; this.win.addEventListener('resize', (e) => { if (!e.isTrusted) e.stopImmediatePropagation(); }, true);
      renderer.setPixelRatio = () => {};
    }
    if (mp) { set(k); renderer.setSize(w, h, false); grade.resize(w * k, h * k); }
    return { ratio: k, panel: d, w: renderer.domElement.width, h: renderer.domElement.height };
  }

  /** Past the title, no sound, no police, clock held. */
  begin() {
    const w = this.win;
    w.renderer.domElement.requestPointerLock = () => Promise.resolve();          // nobody plays: a pointer taken and lost again opens the pause menu
    w.start();
    w.audio?.mute?.(true);
    this.calm();
  }
  calm() { const w = this.win; w.__wanted?.(0); w.traffic.wanted = 0; try { w.damageModel.repair(); } catch { /* nothing to mend */ } }

  count1() { const w = this.win; return countOf(w.stats.snapshot, this.replayed ??= replays(w.renderer, w._world.chunks)); }

  ready() {
    const w = this.win, c = w._catalogue;
    return !w._world.queue.length && !w._world.building && w._world.primed && !(c?.pendingLoads > 0) && !c?.texturesLoading;
  }

  /** GPU time, in a window of its own so that asking for it cannot disturb the frame times. */
  async gpu(ms, patient = 0) {
    const w = this.win, r = w.renderer, b = r.backend, out = { queue: [], pass: [], compute: [], how: 'none' };
    const q = b.device?.queue;
    if (q?.onSubmittedWorkDone) this.onDrawn = (at) => { q.onSubmittedWorkDone().then(() => out.queue.push(w.performance.now() - at), () => {}); };
    const can = b.isWebGPUBackend ? !!b.device?.features?.has('timestamp-query') : !!b.disjoint;
    const end = performance.now() + ms;
    const go = () => performance.now() < end || (performance.now() < end + patient && (can ? out.pass : out.queue).length < 2 && (can || q));
    if (!can) { while (go()) await sleep(60); this.onDrawn = null; return out; }
    out.how = b.isWebGPUBackend ? 'webgpu timestamp-query' : 'webgl timer query';
    const was = b.trackTimestamp; b.trackTimestamp = true;
    let n = 0, busy = null;
    try {
      while (go()) {
        await sleep(60); if (busy) continue;
        const pools = ['render', 'compute'].map((k) => [k, b.timestampQueryPool[k]]).filter(([, p]) => p); if (!b.timestampQueryPool.render) continue;      // work without a picture (a light volume) is timed apart: both belong to the frame
        const fresh = b.isWebGPUBackend ? pools.filter(([, p]) => !p.__each) : [];
        for (const [, p] of fresh) {                             // three keys a pass by target and frame: a target drawn twice in a frame would count once
          p.__each = true; const get = p.allocateQueriesForContext.bind(p); p.allocateQueriesForContext = (uid) => get(`${n++}~${uid}`);
        }
        if (fresh.length) { for (const [, p] of pools) p.timestamps.clear(); continue; }
        busy = Promise.all(pools.map(([k]) => r.resolveTimestampsAsync(k))).then(() => {      // on a busy chip the answer comes frames later
          const { all, compute } = byFrame(pools.map(([k, p]) => [k, p.timestamps]));
          for (const [, p] of pools) p.timestamps.clear();
          out.pass.push(...all); out.compute.push(...compute);
        }).catch(() => {}).then(() => { busy = null; });
      }
    } catch (e) { out.how += ` (stopped: ${e.message})`; } finally { if (busy) await Promise.race([busy, sleep(3000)]); b.trackTimestamp = was; this.onDrawn = null; }
    return out;
  }

  memory() {
    const w = this.win, m = w.renderer.info.memory, p = w.performance.memory, mb = (x) => (x ? +(x / 1e6).toFixed(1) : null);
    return {
      heapMB: mb(p?.usedJSHeapSize), textures: m.textures, texturesMB: mb(m.texturesSize), geometries: m.geometries, buffersMB: mb((m.attributesSize || 0) + (m.indexAttributesSize || 0) + (m.storageAttributesSize || 0)),
      threeTotalMB: mb(m.total), programs: m.programs || null, chunks: w._world.chunks.size, people: w.crowd?.people?.filter((x) => x.live).length ?? null, cars: w.traffic.cars.filter((x) => x.live).length,
    };
  }

  /** Which haze option is on, as the game itself says (docs/audit/12-fog). */
  haze() { const w = this.win; return { can: typeof w.__airNow === 'function', air: w.__airNow?.()?.name ?? null, fog: !!w.scene?.fogNode }; }

  about() {
    const w = this.win, b = w.renderer.backend, a = b.device?.adapterInfo;
    return {
      backend: b.isWebGPUBackend ? 'WebGPU' : 'WebGL2', gpu: w.__gpuInfo?.gpuDesc || [a?.vendor, a?.architecture].filter(Boolean).join(' ') || null, softwareGpu: a?.isFallbackAdapter ?? null,
      timestamps: b.isWebGPUBackend ? !!b.device?.features?.has('timestamp-query') : !!b.disjoint, counts: 'replayedDraws' in w.stats.snapshot ? 'whole frame' : replays(w.renderer, w._world.chunks) ? 'chunks added' : 'counter alone', quality: w.__quality?.name, qualitySource: w.__quality?.source, lite: !!w.__isLite,
      map: w._world.district?.play ? 'compact' : 'full', view: [w.innerWidth, w.innerHeight], dpr: w.devicePixelRatio, isolated: !!w.crossOriginIsolated, haze: this.haze(), revision: w.__THREE__ ?? null,
    };
  }
}
