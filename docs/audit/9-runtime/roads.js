/* In the page: hand the wheel to the game's own benchmark driver (F9) on its own route, sixty junctions from the spawn;
   at the end of it, from the start again. */
window.__drive = () => {
  if (!window.film) window.startFilm({ record: false, bench: true }); const p = window.film.pilot; Object.defineProperty(p, 'done', { get: () => false, set() {} });
  window.__laps = 0; window.__metres = p.route.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - p.route[i - 1][0], q[1] - p.route[i - 1][1]) : 0), 0); return Math.round(window.__metres);
};
window.__keepDriving = () => { const p = window.film?.pilot; if (!p || p.index < p.route.length - 8) return; p.index = 0; window.__laps++; const R = p.route; window.__warp(R[0][0], R[0][1], Math.atan2(-(R[2][1] - R[0][1]), R[2][0] - R[0][0])); };
