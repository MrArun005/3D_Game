/* The light of every hour, as one table (2026-12-23; Arun: "night and evening and morning
   mode looks kinda bad"). Pure: clock.js puts it on the lamps, sky.js on the dome.

   It was five branches with their own arithmetic, and each seam was a jump: at 20:30 the sky
   went from pink to ink in one frame, at 07:12 from white to blue. Evenings were one colour
   times the noon sky, which is flat pink; the moon stood 4 degrees up, so no road ever got any
   of it. Now: keys, and a straight line between two of them.

   sun, sunI    the one directional light: the sun from 05:15 to 20:00, else the moon
   sky, ground  the hemisphere fill, fillI
   env          how much of the reflection map (noon's by day, the city's at night: `night`)
   tint         the painted noon sky times this; `paint` of the gradient over it:
   zen mid hor  straight up, half way, the horizon; `glow` round the sun and under the clouds */
const K = [
  // midnight: a moon high over the roofs, violet from the sky, warm from the street below
  { h: 0,    sun: [0.42, 0.55, 0.95], sunI: 0.9, sky: [0.23, 0.25, 0.36], ground: [0.27, 0.20, 0.15], fillI: 1.05, env: 0.55, tint: [0.02, 0.025, 0.05], paint: 1, zen: [0.006, 0.009, 0.026], mid: [0.009, 0.015, 0.038], hor: [0.036, 0.025, 0.028], glow: [0.03, 0.03, 0.05], stars: 0.75 },
  { h: 4.6,  sun: [0.42, 0.55, 0.95], sunI: 0.86, sky: [0.23, 0.26, 0.38], ground: [0.27, 0.20, 0.16], fillI: 1.10, env: 0.55, tint: [0.02, 0.025, 0.05], paint: 1, zen: [0.008, 0.013, 0.038], mid: [0.020, 0.024, 0.062], hor: [0.085, 0.052, 0.075], glow: [0.10, 0.06, 0.06], stars: 0.7 },
  // the light turns round from the moon to the sun while neither is there
  { h: 5.25, sun: [1.0, 0.56, 0.36], sunI: 0,    sky: [0.34, 0.40, 0.66], ground: [0.30, 0.24, 0.22], fillI: 0.95, env: 0.50, tint: [0.2, 0.24, 0.36], paint: 1, zen: [0.030, 0.058, 0.155], mid: [0.13, 0.13, 0.24], hor: [0.62, 0.30, 0.24], glow: [0.95, 0.40, 0.20], stars: 0.3 },
  { h: 6.2,  sun: [1.0, 0.66, 0.40], sunI: 2.5,  sky: [0.50, 0.60, 0.86], ground: [0.42, 0.33, 0.27], fillI: 0.78, env: 0.60, tint: [0.6, 0.66, 0.85], paint: 1, zen: [0.06, 0.17, 0.48], mid: [0.26, 0.38, 0.68], hor: [1.0, 0.62, 0.38], glow: [1.5, 0.82, 0.40], stars: 0 },
  { h: 7.3,  sun: [1.0, 0.78, 0.54], sunI: 3.9,  sky: [0.57, 0.68, 0.90], ground: [0.50, 0.40, 0.31], fillI: 0.80, env: 0.80, tint: [0.6, 0.72, 0.95], paint: 0.8, zen: [0.08, 0.25, 0.72], mid: [0.25, 0.50, 0.95], hor: [1.0, 0.78, 0.55], glow: [1.5, 1.05, 0.62], stars: 0 },
  { h: 8.6,  sun: [1.0, 0.89, 0.70], sunI: 4.1,  sky: [0.62, 0.73, 0.90], ground: [0.54, 0.47, 0.38], fillI: 0.80, env: 0.95, tint: [0.5, 0.67, 1.0], paint: 0.35, zen: [0.12, 0.32, 0.82], mid: [0.32, 0.58, 1.0], hor: [0.95, 0.88, 0.74], glow: [0.45, 0.42, 0.36], stars: 0 },
  { h: 10,   sun: [1.0, 0.95, 0.86], sunI: 3.5,  sky: [0.66, 0.77, 0.88], ground: [0.56, 0.53, 0.45], fillI: 0.80, env: 1.05, tint: [0.46, 0.64, 1.0], paint: 0, zen: [0.17, 0.36, 0.80], mid: [0.44, 0.62, 0.90], hor: [0.95, 0.92, 0.86], glow: [1.1, 1.0, 0.9], stars: 0 },
  { h: 15,   sun: [1.0, 0.95, 0.86], sunI: 3.4,  sky: [0.66, 0.77, 0.88], ground: [0.56, 0.53, 0.45], fillI: 0.80, env: 1.05, tint: [0.46, 0.64, 1.0], paint: 0, zen: [0.17, 0.36, 0.80], mid: [0.44, 0.60, 0.88], hor: [1.0, 0.86, 0.66], glow: [1.4, 1.0, 0.6], stars: 0 },
  // the afternoon and the golden hour as they were: nobody complained of those
  { h: 16.2, sun: [1.0, 0.88, 0.63], sunI: 4.76, sky: [0.576, 0.674, 0.894], ground: [0.49, 0.39, 0.293], fillI: 0.79, env: 1.03, tint: [0.8, 0.85, 0.98], paint: 0.15, zen: [0.16, 0.33, 0.74], mid: [0.44, 0.54, 0.78], hor: [1.05, 0.78, 0.50], glow: [1.6, 1.0, 0.5], stars: 0 },
  { h: 17.7, sun: [1.0, 0.70, 0.405], sunI: 4.46, sky: [0.546, 0.629, 0.849], ground: [0.432, 0.332, 0.24], fillI: 0.68, env: 0.88, tint: [1.0, 0.885, 0.78], paint: 0.7, zen: [0.13, 0.25, 0.58], mid: [0.42, 0.42, 0.58], hor: [1.15, 0.66, 0.34], glow: [1.9, 0.95, 0.36], stars: 0 },
  // sunset: the sun on the skyline at the end of the street, blue overhead, rose between
  { h: 18.6, sun: [1.0, 0.55, 0.27], sunI: 3.9,  sky: [0.50, 0.52, 0.80], ground: [0.44, 0.30, 0.22], fillI: 0.66, env: 0.66, tint: [0.9, 0.6, 0.55], paint: 1, zen: [0.085, 0.15, 0.40], mid: [0.38, 0.27, 0.45], hor: [1.15, 0.46, 0.20], glow: [2.1, 0.80, 0.25], stars: 0 },
  { h: 19.3, sun: [1.0, 0.44, 0.22], sunI: 2.5,  sky: [0.42, 0.40, 0.72], ground: [0.42, 0.27, 0.21], fillI: 0.80, env: 0.45, tint: [0.6, 0.35, 0.4], paint: 1, zen: [0.045, 0.075, 0.23], mid: [0.23, 0.13, 0.31], hor: [0.95, 0.30, 0.16], glow: [1.8, 0.55, 0.18], stars: 0.08 },
  { h: 20.0, sun: [1.0, 0.40, 0.24], sunI: 0,    sky: [0.32, 0.33, 0.50], ground: [0.36, 0.24, 0.19], fillI: 1.3, env: 0.55, tint: [0.2, 0.15, 0.2], paint: 1, zen: [0.012, 0.030, 0.095], mid: [0.042, 0.050, 0.125], hor: [0.34, 0.15, 0.10], glow: [0.55, 0.20, 0.10], stars: 0.3 },
  { h: 21.2, sun: [0.42, 0.55, 0.95], sunI: 0.9, sky: [0.23, 0.25, 0.36], ground: [0.27, 0.20, 0.15], fillI: 1.05, env: 0.55, tint: [0.02, 0.025, 0.05], paint: 1, zen: [0.007, 0.011, 0.032], mid: [0.011, 0.018, 0.046], hor: [0.042, 0.029, 0.032], glow: [0.05, 0.04, 0.06], stars: 0.7 },
];
export const KEYS = [...K, { ...K[0], h: 24 }];
export const SUNRISE = 5.25, SUNSET = 20;      // the light is the moon outside these, and dark at both
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), ramp = (a, b, x) => clamp((x - a) / (b - a)), soft = (a, b, x) => { const t = ramp(a, b, x); return t * t * (3 - 2 * t); };

/** Lamps, signs and windows: 0 by day, 1 after dark. */
export const lampsAt = (h) => Math.max(ramp(18, 19.8, h), 1 - ramp(5.4, 7, h));

/** The light at hour `h`, into `out` (kept by the caller: this runs every frame). */
export function lightAt(h, out = {}) {
  h = ((h % 24) + 24) % 24;
  let i = 1; while (KEYS[i].h < h) i++;
  const a = KEYS[i - 1], b = KEYS[i], t = (h - a.h) / (b.h - a.h);
  for (const k in a) if (Array.isArray(a[k])) { const o = out[k] ??= [0, 0, 0]; for (let c = 0; c < 3; c++) o[c] = a[k][c] + (b[k][c] - a[k][c]) * t; } else out[k] = a[k] + (b[k] - a[k]) * t;
  /* Its colour goes from fire to moonlight only while it is out: between keys it would be a grey sun or a pink moon. */
  const near = h > SUNSET && h < 21.2 ? b : h > 4.6 && h < SUNRISE ? a : null; if (near) for (let c = 0; c < 3; c++) out.sun[c] = near.sun[c];
  out.h = h; out.moon = h >= SUNSET || h < SUNRISE; out.night = lampsAt(h);
  return out;
}

/** Where the light stands, seen from you: metres x, y, z into `v` (any object). Low sun runs ALONG the
    streets, up the
    avenue at both ends of the day: square to it, or behind the houses, it lights nothing but roofs. */
export function lightFrom(h, v) {
  h = ((h % 24) + 24) % 24;
  if (h >= SUNSET || h < SUNRISE) { v.x = 210; v.y = 430; v.z = -190; return v; }        // the moon: 57 degrees up, off the street's line, so that things have shadows
  const a = (h - 6) / 24 * Math.PI * 2, R = 420, up = Math.sin(a) * R;
  const eve = soft(15.4, 16.6, h), dawn = 1 - soft(8.4, 10.4, h), b = Math.max(eve, dawn);
  /* On the skyline (the hills are 11 degrees up) until it goes down behind it */
  const floor = h > 12 ? 95 - 5 * ramp(18, 19.3, h) - 70 * ramp(19.3, SUNSET, h) : 40 + 60 * ramp(SUNRISE, 6.2, h) + 60 * ramp(7, 8.4, h);
  v.x = -Math.cos(a) * R * (1 - b); v.y = Math.max(floor, up); v.z = 120 * Math.cos(a * 0.5) * (1 - b) + b * R;
  return v;
}
