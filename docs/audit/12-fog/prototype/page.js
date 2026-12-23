/* Loaded into the page by shots.mjs. __place(): stand somewhere at an hour and let the city build with no picture; then __draw(option). */
window.__place = async ({ pos, look, hour, rain = false, wait = 60, fov = 58 }) => {
  document.getElementById('start')?.click(); const H = window.__airHooks, cam = window.__camera, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!window.__virtual) { window.__virtual = true; window.__hold(); }
  if (window.renderer.getPixelRatio() > 1) window.renderer.setPixelRatio(1);   // 3,840 px wide otherwise, four times the wait
  H.held = false; H.blind = true; if (!window.photo.on) window.photo.enter(); window.__time(hour); window.__rain(rain);
  cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(...pos); cam.lookAt(...look); cam.updateMatrixWorld();
  const d = cam.getWorldDirection(cam.position.clone()); window.photo.yaw = Math.atan2(d.x, d.z); window.photo.pitch = Math.asin(d.y);
  const t = performance.now(); let same = 0, was = -1;
  for (let i = 0; i < wait; i++) { window.__step(33); await sleep(20); const n = window._world.chunks.size; same = n === was ? same + 1 : 0; was = n; if (i > 30 && same > 20) break; }
  window.__time(hour); H.blind = false; window.__step(33); await sleep(0); window.__step(33); H.held = true;
  return { chunks: window._world.chunks.size, at: cam.position.toArray().map((v) => +v.toFixed(1)), rain: window.__airNow?.()?.name };
};
window.__draw = (name) => { if ((window.__airNow()?.name ?? 'none') !== name) window.__air(name); return window.__airDraw(); };
