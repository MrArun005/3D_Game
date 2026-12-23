import * as THREE from 'three';
import { lightAt, lightFrom } from './daylight.js';

// Diurnal color grade anchor profiles

export const DIURNAL_PROFILES = {
  /* Aesthetic pass 2026-09-25 (GTA V's afternoon: punchy, clean, cool
     shadows under a warm sun): sat 1.10 -> 1.14 (the test's 'natural' cap), vibrance 0.08 -> 0.18,
     contrast 0.40 -> 0.47, shadows a step cooler, vignette 0.35 -> 0.42.
     Uniform values only: zero cost. */
  DAY: {
    sat: 1.14,
    vibrance: 0.26,
    contrast: 0.34,
    split: 0.55,
    shadowTint: [0.91, 0.96, 1.06],
    midTint: [1.0, 1.0, 1.0],
    highTint: [1.04, 1.01, 0.99],   // was 0.95 blue: the day sky IS the highlight, and a warm highlight tint turned its blue grey-green (2026-09-23, measured (161,167,165) on screen)
    slope: [1.02, 1.01, 1.0],
    offset: [-0.004, -0.004, -0.003],
    power: [1.02, 1.02, 1.02],
    bloomStrength: 0.35,
    bloomRadius: 0.35,
    bloomThreshold: 0.85,
    vignette: 0.22,
    grain: 0.012,
    filmic: 0.0,
  },
  /* Dusk is the hour this city looks best -- low sun down the long streets,
     glass going gold on one face and blue on the other, signs just lighting --
     and it was graded as a slightly weaker DAY. Now it splits hard: warm,
     lifted highlights against genuinely blue shadows (that separation is what
     makes a building read as two planes rather than one flat wall), more
     saturation and contrast than day, and enough bloom that the first lit
     windows and the sun off the glass bloom while the sky does not. `filmic`
     comes half on so the sodium and the first neon keep their colour through
     the tone map instead of washing toward white as AgX does. */
  DUSK: {
    sat: 1.24,
    vibrance: 0.28,
    contrast: 0.36,
    split: 1.0,
    shadowTint: [0.86, 0.92, 1.12],
    midTint: [1.05, 1.0, 0.96],
    highTint: [1.10, 1.01, 0.92],
    slope: [1.04, 1.01, 0.98],
    offset: [-0.006, -0.006, -0.003],
    power: [1.02, 1.03, 1.04],
    bloomStrength: 0.40,   // same reason as NIGHT below: far more emissive area than this was tuned against
    bloomRadius: 0.40,
    bloomThreshold: 0.95,
    vignette: 0.30,
    grain: 0.018,
    filmic: 0.5,
  },
  /* Golden hour (2026-09-28): the T stop between the afternoon and sunset.
     The lighting carries it -- a low warm key against a cool sky fill, the
     ratio set in GameClock.update below -- so the grade here is gentler than
     DUSK: less contrast (the fill ratio already makes it), modest saturation
     so Portland stone reads warm off-white rather than orange (REF-REGENT-
     STREET: ~#dcd5c7 in sun, cool grey in shade), highlights a touch warm,
     shadows a touch cool. Every key the other profiles carry (blendVal). */
  GOLDEN: {
    sat: 1.22,
    vibrance: 0.26,
    contrast: 0.30,
    split: 0.80,
    shadowTint: [0.90, 0.95, 1.08],
    midTint: [1.02, 1.0, 0.98],
    highTint: [1.10, 1.02, 0.92],
    slope: [1.04, 1.01, 0.97],
    offset: [-0.005, -0.005, -0.003],
    power: [1.02, 1.02, 1.03],
    bloomStrength: 0.38,
    bloomRadius: 0.38,
    bloomThreshold: 0.90,
    vignette: 0.24,
    grain: 0.014,
    filmic: 0.25,
  },
  NIGHT: {
    sat: 1.32,
    vibrance: 0.22,
    contrast: 0.24,   // 0.24 -> 0.34 with the darker moon/fill (2026-09-23): the owner called night 'bad' -- it read as a flat blue wash
    split: 1.0,
    shadowTint: [0.92, 0.93, 1.06],
    midTint: [1.0, 0.99, 1.0],
    highTint: [1.06, 1.0, 0.98],
    slope: [1.01, 1.0, 1.01],
    offset: [0, 0, 0],
    power: [0.90, 0.90, 0.90],
    /* Retuned 2026-09-13. 0.95 / 0.55 / 0.85 was correct when a building
       carried ~8 lit sign panels; the Little Tokyo signage pass took that to
       ~40, and bloom scales with EMISSIVE AREA, not with how bright any one
       sign is. The street went milky -- "fog settled on the lights". Proved it
       with ?nobloom, which is crisp. The fix is to raise the threshold so only
       the hot tubes (emissive 2.4) bloom and the sign faces (~1.0) do not,
       and to cut strength to match. Same direction the 1.35/0.72/0.72 -> 0.95
       retune went, just further, because there is far more emitter now. */
    bloomStrength: 0.48,
    bloomRadius: 0.40,
    bloomThreshold: 1.05,
    vignette: 0.40,
    grain: 0.018,
    filmic: 1.0,   // per-channel Hable tone map (grade.js): neon keeps its chroma
  },
  /* A clear morning, 2026-12-23: it was a milky one (black lifted by 0.01, bloom from 0.30 up, colours under 1). */
  DAWN: {
    sat: 1.18,
    vibrance: 0.24,
    contrast: 0.32,
    split: 0.75,
    shadowTint: [0.91, 0.96, 1.08],
    midTint: [1.01, 1.0, 0.99],
    highTint: [1.09, 1.03, 0.94],
    slope: [1.03, 1.01, 0.98],
    offset: [-0.005, -0.005, -0.003],
    power: [1.02, 1.02, 1.03],
    bloomStrength: 0.38,
    bloomRadius: 0.38,
    bloomThreshold: 0.90,
    vignette: 0.24,
    grain: 0.014,
    filmic: 0.2,
  },
};

export function interpolateGradeProfile(hour, weather) {
  let wNight = 0, wDawn = 0, wDay = 0, wDusk = 0, wGold = 0;

  if (hour < 5.0 || hour >= 21.0) {
    wNight = 1.0;
  } else if (hour >= 5.0 && hour < 7.5) {
    const t = (hour - 5.0) / 2.5;
    wNight = 1.0 - t;
    wDawn = t;
  } else if (hour >= 7.5 && hour < 9.5) {
    const t = (hour - 7.5) / 2.0;
    wDawn = 1.0 - t;
    wDay = t;
  } else if (hour >= 9.5 && hour < 16.0) {
    wDay = 1.0;
  } else if (hour >= 16.0 && hour < 17.3) {
    // the afternoon boot (16.85) stays mostly DAY; golden hour takes over by 17.3
    const t = (hour - 16.0) / 1.3;
    wDay = 1.0 - t;
    wGold = t;
  } else if (hour >= 17.3 && hour < 18.2) {
    wGold = 1.0;
  } else if (hour >= 18.2 && hour < 19.5) {
    const t = (hour - 18.2) / 1.3;
    wGold = 1.0 - t;
    wDusk = t;
  } else if (hour >= 19.5 && hour < 21.0) {
    const t = (hour - 19.5) / 1.5;
    wDusk = 1.0 - t;
    wNight = t;
  }

  const pDay = DIURNAL_PROFILES.DAY;
  const pDusk = DIURNAL_PROFILES.DUSK;
  const pNight = DIURNAL_PROFILES.NIGHT;
  const pDawn = DIURNAL_PROFILES.DAWN;
  const pGold = DIURNAL_PROFILES.GOLDEN;

  const blendVal = (k) => pDay[k] * wDay + pDusk[k] * wDusk + pNight[k] * wNight + pDawn[k] * wDawn + pGold[k] * wGold;
  const blendVec = (k) => [0, 1, 2].map((i) =>
    pDay[k][i] * wDay + pDusk[k][i] * wDusk + pNight[k][i] * wNight + pDawn[k][i] * wDawn + pGold[k][i] * wGold);

  let sat = blendVal('sat');
  let vibrance = blendVal('vibrance');
  let contrast = blendVal('contrast');
  let split = blendVal('split');
  let vignette = blendVal('vignette');
  let grain = blendVal('grain');
  let bloomStrength = blendVal('bloomStrength');
  let bloomRadius = blendVal('bloomRadius');
  let bloomThreshold = blendVal('bloomThreshold');
  const filmic = blendVal('filmic');

  let shadowTint = blendVec('shadowTint');
  let midTint = blendVec('midTint');
  let highTint = blendVec('highTint');
  let slope = blendVec('slope');
  let offset = blendVec('offset');
  let power = blendVec('power');

  // Atmospheric weather adjustments
  if (weather === 'OVERCAST') {
    sat *= 0.86;
    contrast *= 0.90;
    vignette += 0.05;
    shadowTint = [shadowTint[0] * 0.96, shadowTint[1] * 0.98, shadowTint[2] * 1.02];
  } else if (weather === 'RAIN') {
    sat *= 0.92;
    contrast += 0.04;
    vignette += 0.08;
    grain += 0.005;
  } else if (weather === 'STORM') {
    sat *= 0.88;
    contrast += 0.06;
    vignette += 0.14;
    grain += 0.010;
  }

  return {
    sat, vibrance, contrast, split, vignette, grain,
    bloomStrength, bloomRadius, bloomThreshold, filmic,
    shadowTint, midTint, highTint,
    slope, offset, power,
  };
}

/**
 * 24-minute real-world day-night clock with smooth dynamic celestial cycle,
 * dynamic solar vector, lighting states (Day, Sunset, Night, Dawn),
 * and weather transitions.
 */
const ramp = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const STEP_COS = Math.cos(0.12 * Math.PI / 180);
const _dir = new THREE.Vector3(), _tgt = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _s = new THREE.Vector3();

export class GameClock {
  constructor({ startHour = 19.5, speed = 1.0 } = {}) {
    this.hour = startHour; // 0.0 - 24.0
    this.timeScale = speed; // 1 real min = 1 game hr (1 sec = 1 game min)
    this.weather = 'CLEAR'; // CLEAR, RAIN, STORM: follows the rain (update); OVERCAST stays a grade profile nothing sets

    this.sunPosition = new THREE.Vector3();
    this.sunColor = new THREE.Color();
    this.hemiSky = new THREE.Color();
    this.hemiGround = new THREE.Color();
  }

  update(dt, { sun, hemi, scene, grade, lightPool, heroLights, weatherSystem, assets, player, dome, stars, sunSprite, sunRaySprite } = {}) {
    // 24 minutes real time = 24 game hours => dt / 60 hours per second
    this.hour = (this.hour + (dt / 60) * this.timeScale) % 24;

    const px = player?.x ?? 2350, pz = player?.z ?? 1350, sunAngle = ((this.hour - 6) / 24) * Math.PI * 2;
    const L = this.light = lightAt(this.hour, this.light);           // every hour's light: game/daylight.js
    lightFrom(this.hour, this.sunPosition); this.sunPosition.x += px; this.sunPosition.z += pz;
    this.sunColor.setRGB(...L.sun); this.hemiSky.setRGB(...L.sky); this.hemiGround.setRGB(...L.ground);

    // Apply to scene lights if provided
    if (sun) {
      if (sun.target) {
        sun.target.position.set(px, 0, pz);
        sun.target.updateMatrixWorld();
      }
      /* Stepped sun direction (2026-09-28). The clock turns the sun ~0.25 deg a
         real second; turned every frame, the light's orientation changes every
         frame and CSM's texel snap (it snaps in LIGHT space) can never hold,
         so every shadow edge crawled. The direction now moves in 0.12 deg
         steps (about two a second at the default speed) and the shadow maps sit
         still between them. */
      const dir = _dir.copy(this.sunPosition).sub(_tgt.set(px, 0, pz));
      const len = dir.length() || 1;
      dir.divideScalar(len);
      if (!this._sunDir || this._sunDir.dot(dir) < STEP_COS) this._sunDir = (this._sunDir || new THREE.Vector3()).copy(dir);
      sun.position.copy(this._sunDir).multiplyScalar(len).add(_tgt);
      /* The WebGL2 backend's one plain shadow map rides on sun.target, which
         follows the player continuously -- sub-texel moves re-rasterise every
         edge (shimmer). Snap the target to the map's texel grid in light
         space; renderer.js sets userData.shadowTexel on that path only. */
      const texel = sun.userData?.shadowTexel;
      if (texel && sun.target) {
        const d = this._sunDir;
        const right = _r.set(d.z, 0, -d.x).normalize();
        const upv = _u.crossVectors(d, right);
        const a = sun.target.position.dot(right), b = sun.target.position.dot(upv);
        _s.copy(right).multiplyScalar(Math.round(a / texel) * texel - a).addScaledVector(upv, Math.round(b / texel) * texel - b);
        sun.target.position.add(_s); sun.target.updateMatrixWorld();
        sun.position.add(_s);
      }
      sun.color.copy(this.sunColor);
      sun.intensity = L.sunI;
    }
    if (hemi) {
      hemi.color.copy(this.hemiSky);
      hemi.groundColor.copy(this.hemiGround);
      hemi.intensity = L.fillI;
    }
    if (scene) scene.environmentIntensity = L.env;                   // of whichever map is in: noon's or the night city's (nightK below)

    if (dome) {
      dome.rotation.y = sunAngle;
      const S = dome.userData.sky;
      if (S) {
        for (const k of ['tint', 'zen', 'mid', 'hor', 'glow']) S[k].value.setRGB(...L[k]);
        S.paint.value = L.paint;
        const y = dome.rotation.y, c = Math.cos(y), s = Math.sin(y), d = _tgt.set(this.sunPosition.x - px, 0, this.sunPosition.z - pz).normalize();
        S.sun.value.set(d.x * c - d.z * s, 0, d.x * s + d.z * c);     // the bearing of the sun, in the turned dome's own frame
      }
      dome.material?.color?.setRGB(1, 1, 1);                          // the weather darkens it from here (weather.js)
    }
    /* Park the sun sprite on the real light direction, out past the mountain
       ring so the range silhouettes against it. Because golden hour biases the
       azimuth up the avenue, this puts the disc at the end of the street -- the
       rays that rake the buildings and the sun you can see are now the same
       direction, which is the whole point of it being a sprite and not a blob
       baked into the sky texture. */
    if (sunSprite) {
      const fade = L.moon ? 0 : Math.min(ramp(15.4, 16.4, this.hour) + 1 - ramp(8.4, 9.6, this.hour), ramp(20, 19.5, this.hour), ramp(5.4, 6.0, this.hour)), show = fade > 0.01;
      sunSprite.visible = show;
      if (sunRaySprite) sunRaySprite.visible = show;
      if (show) {
        const dx = this.sunPosition.x - px, dy = this.sunPosition.y, dz = this.sunPosition.z - pz;
        /* BEHIND the mountain range, not in front of it. 7000 is past the belt's
           outer edge (~5.8 km from the map centre), so the ridge silhouettes
           against the disc and the corona spills over the skyline -- the first
           version parked it at 2400, inside the ring, and it drew on top of the
           mountains like a sticker. The ridge is low enough now (surrounds.js
           PEAK) that a ~12 degree sun clears it. */
        const far = Math.hypot(dx, dy, dz) || 1, D = 7000;
        const sx = px + (dx / far) * D, sy = (dy / far) * D, sz = pz + (dz / far) * D;
        sunSprite.position.set(sx, sy, sz);
        // lower sun, bigger and redder: the atmosphere we do not simulate
        const low = 1 - Math.min(1, (dy / far) / 0.45);
        sunSprite.scale.setScalar(820 + low * 620);   // core is ~1/10 of the quad: ~0.7 deg at 7 km
        sunSprite.material.opacity = fade;
        sunSprite.material.color.setRGB(1.0, 0.86 - low * 0.22, 0.66 - low * 0.34);
        if (sunRaySprite) {
          sunRaySprite.position.set(sx, sy, sz);
          sunRaySprite.scale.setScalar(2600 + low * 1400);
          sunRaySprite.material.opacity = fade * (0.95 + low * 0.45);   // rays strengthen as the sun reddens; the soft texture needs this much to read as shafts at all
          sunRaySprite.material.color.copy(sunSprite.material.color);
        }
      }
    }
    if (stars && stars.material) {
      stars.material.opacity = L.stars;
      stars.visible = stars.material.opacity > 0.02;
    }

    // Task 2.3: Staggered dusk switch-on for streetlamps, signs, windows (18.2 - 19.8)
    const nightFactor = L.night;
    this.nightK = nightFactor;   // main.js swaps the environment map on it (sky.js setEnvNight)

    /* The real point lights ride the same dusk curve as the painted ones, so a
       lamp's emissive cap and the light it actually casts come up together. */
    lightPool?.setNight?.(nightFactor);

    if (assets) {
      // Stagger 1: Street lamps & sodium pools turn on at 35% dusk
      const lampOn = nightFactor > 0.35;
      if (assets.mat?.pool) assets.mat.pool.opacity = lampOn ? 0.6 * Math.min(1, (nightFactor - 0.35) / 0.3) : 0;
      if (assets.mat?.lampCone) assets.mat.lampCone.opacity = lampOn ? 0.12 * Math.min(1, (nightFactor - 0.35) / 0.3) : 0;
      if (assets.mat?.lampGlow) assets.mat.lampGlow.emissiveIntensity = lampOn ? 0.15 + 2.0 * nightFactor : 0.15;

      // Stagger 2: Commercial neon signs ignite at 20% dusk
      const signOn = nightFactor > 0.20;
      if (assets.mat?.sign) assets.mat.sign.emissiveIntensity = signOn ? 0.06 + 2.4 * nightFactor : 0.06;   // neon that blooms (grade.setNight threshold 0.85 via bloomThresholdFor)
      if (assets.mat?.beacon) assets.mat.beacon.emissiveIntensity = signOn ? 0.6 + 1.8 * nightFactor : 0.6;

      // Stagger 3: Tower & residential window illumination staggers between 40% and 85% dusk
      if (assets.facades) {
        let idx = 0;
        for (const k of Object.keys(assets.facades)) {
          const threshold = 0.35 + ((idx * 0.13) % 0.50); // staggered per facade group
          const on = nightFactor > threshold;
          const factor = on ? Math.min(1, (nightFactor - threshold) / 0.25) : 0;
          for (const m of assets.facades[k]) {
            m.emissiveIntensity = 0.04 + 0.96 * factor;
          }
          idx++;
        }
      }

      // Stagger 4: 3D Kit building window illumination illuminates as twilight falls
      if (assets.kitBuildings) {
        for (const k of Object.keys(assets.kitBuildings)) {
          const mat = assets.kitBuildings[k]?.mat;
          if (mat && mat.emissiveMap) {
            mat.emissiveIntensity = 0.05 + 1.25 * nightFactor;
          }
        }
      }
    }

    // Continuous Diurnal & Weather Color Grade Profile
    // the one writer of the grade's look uniforms; grade.setNight() delegates back here
    grade?.setGradeProfile?.(interpolateGradeProfile(this.hour, this.weather));

    /* The grade's weather is the weather you can SEE (2026-09-23). It used to
       re-roll every six minutes with Math.random() -- unseeded, and three
       chances in four of OVERCAST / RAIN / STORM -- while the sky stayed clear
       and dry, so a sunny street would drop 12-14% saturation and gain a
       storm vignette for no visible reason. Now: raining hard is STORM, any
       rain is RAIN, otherwise CLEAR. */
    const rain = weatherSystem?.enabled ? (weatherSystem.amount ?? 0) : 0;
    this.weather = rain > 0.7 ? 'STORM' : rain > 0.02 ? 'RAIN' : 'CLEAR';
  }

  get formattedTime() {
    const totalMinutes = Math.floor(this.hour * 60);
    const h = Math.floor(totalMinutes / 60) % 24;
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
}
