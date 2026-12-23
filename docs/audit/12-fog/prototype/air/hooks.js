/* What a benchmark or a picture script needs from the page: __air(name), __airHold(on), __airDraw(), __airBench(). */
import { OPTIONS } from './air.js';
/* The mountain belt has `fog: false` (world/surrounds.js:166), from the days when fog had eaten it. Far, solid things take part again; the sky does not. */
const wakeBelts = (scene) => scene.traverse((o) => { const m = o.material; if (m && !Array.isArray(m) && m.fog === false && !m.transparent && m.depthWrite) { m.fog = true; m.needsUpdate = true; } });
export function installAir({ name, material, grade, renderer, camera, airLights, updateEnv }) {
  const p = new URLSearchParams(location.search);
  /* ?airblind: no picture until the city stands. Without a GPU a frame takes 17 s, and the boot needs dozens. */
  const hooks = { held: false, frames: 0, blind: p.has('airblind'), before() {
    if (this.blind) return false;
    this.frames++;
    if (material) { updateEnv(airLights(), camera, 1, 1); if (this.frames % 60 === 8) wakeBelts(window.scene); }
    else if (this.frames === 8 && name !== 'none') grade.setAir(name);      // the shadow map exists only after the first pictures
    return true;
  } };
  const gl = renderer.backend.gl, q = renderer.backend.device?.queue;
  /** Until the GPU has really finished: queue on WebGPU, one read pixel on WebGL. */
  const done = async () => { if (q) return q.onSubmittedWorkDone(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); };
  const draw = () => { renderer._nodes.nodeFrame.update(); renderer.info.reset();   // a new frame, or the scene pass takes the last one's picture
    grade.render(renderer, 1); return { draws: renderer.info.render.drawCalls, passes: renderer.info.render.frameCalls, dispatches: renderer.info.compute.frameCalls, tris: renderer.info.render.triangles }; };
  window.__air = (n) => grade.setAir(n); window.__airNow = () => grade.air; window.__airHold = (on = true) => { hooks.held = on; }; window.__airDraw = draw; window.__airNames = OPTIONS;
  /** Times a whole frame, submit to finished, with the world held still. Rounds are interleaved, so that a machine getting warm hurts all alike. */
  window.__airBench = async ({ names = Object.keys(OPTIONS), frames = 40, rounds = 3, warm = 12, show = true } = {}) => {
    hooks.held = true; const ms = Object.fromEntries(names.map((n) => [n, []])), info = {};
    for (let r = 0; r < rounds; r++) for (const n of r % 2 ? [...names].reverse() : names) {
      grade.setAir(n); for (let i = 0; i < warm; i++) { info[n] = draw(); await done(); }
      for (let i = 0; i < frames; i++) { const t = performance.now(); draw(); await done(); ms[n].push(performance.now() - t); await new Promise((f) => requestAnimationFrame(f)); }
    }
    const at = (a, k) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))], zero = at(ms[names[0]], 0.5);
    const rows = names.map((n) => ({ option: n, median: +at(ms[n], 0.5).toFixed(2), p95: +at(ms[n], 0.95).toFixed(2), over: +(at(ms[n], 0.5) - zero).toFixed(2), ...info[n] }));
    const out = { when: new Date().toISOString(), agent: navigator.userAgent, backend: gl ? 'WebGL2' : 'WebGPU', gpu: window.__gpuInfo?.gpuDesc ?? '', quality: window.__quality?.name, pixels: [renderer.domElement.width, renderer.domElement.height], frames: frames * rounds, rows };
    if (show) { const p = document.createElement('pre'); p.style.cssText = 'position:fixed;inset:0;z-index:999;margin:0;padding:12px;background:#111;color:#eee;font:12px ui-monospace,monospace;overflow:auto;user-select:text'; p.textContent = JSON.stringify(out, null, 1); document.body.appendChild(p); }
    hooks.held = false; return out;
  };
  window.__airHooks = hooks;
  if (p.has('airbench')) { const wait = setInterval(() => { if (!document.getElementById('boot') && hooks.frames > 600) { clearInterval(wait); window.__airBench(); } }, 1000); }
  return hooks;
}
