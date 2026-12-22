import * as THREE from 'three';
import { uniform, materialColor, mix, vec3, smoothstep, positionLocal } from 'three/tsl';
import { texSky, cv, toTex } from '../world/textures.js';
import { glow } from './additive.js';
import { DAY_SUN } from './renderer.js';
import { seed, rp, rr } from './rng.js';

/**
 * Sky dome plus a PMREM environment map built from a throwaway copy of it, so
 * car paint and glazing have a real horizon to reflect. Without this the paint
 * reads as flat plastic no matter how good the material is.
 */
/** The sun: a hot core (~1/10 of the quad, so at parking distance it subtends
    about what the real disc does) inside a wide warm corona. */
function sunDisc() {
  const S = 256, c = cv(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0.00, 'rgba(255,255,250,1)');
  gr.addColorStop(0.07, 'rgba(255,250,228,1)');
  gr.addColorStop(0.11, 'rgba(255,214,150,0.80)');
  gr.addColorStop(0.24, 'rgba(255,170,90,0.34)');
  gr.addColorStop(0.50, 'rgba(255,130,60,0.11)');
  gr.addColorStop(1.00, 'rgba(255,110,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return toTex(c);
}

/** Rays: a starburst of soft spokes, uneven in length so it reads as glare
    through haze rather than a clip-art star. Drawn once, never rotated -- rays
    from a fixed sun do not spin. */
function sunRays() {
  const S = 512, c = cv(S, S), g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  /* Eight soft spokes, not fourteen hard ones -- the first pass drew a compass
     rose. Real glare through haze is a few broad, faint shafts with a bright
     halo, so: wide tapered spokes at low alpha, a soft radial halo under them,
     and everything blurred by a shadow pass so no edge survives. */
  g.shadowColor = 'rgba(255,200,140,0.9)'; g.shadowBlur = 28;
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.36);
  halo.addColorStop(0, 'rgba(255,214,160,0.30)'); halo.addColorStop(1, 'rgba(255,170,100,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(0, 0, S * 0.36, 0, 7); g.fill();
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.31;
    const len = (S / 2) * (i % 2 ? 0.62 : 0.96) * (0.88 + 0.12 * Math.sin(i * 2.7));
    const w = i % 2 ? 22 : 34;
    const gr = g.createLinearGradient(0, 0, len, 0);
    gr.addColorStop(0.0, 'rgba(255,220,170,0.28)');
    gr.addColorStop(0.4, 'rgba(255,190,120,0.10)');
    gr.addColorStop(1.0, 'rgba(255,160,90,0)');
    g.save(); g.rotate(a); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, -w); g.lineTo(len, 0); g.lineTo(0, w); g.closePath(); g.fill();
    g.restore();
  }
  return toTex(c);
}

export function createSky(scene, renderer, day = false) {
  const skyTex = texSky(day, day ? DAY_SUN : null);
  /* toTex() hands back RepeatWrapping on BOTH axes, which is right for a
     tiling surface and wrong for an equirectangular sky: wrapping V means the
     zenith row and the nadir row are neighbours, so every mip level blends
     deep blue into ground grey and the poles get a seam. Horizontal wrap is
     still wanted -- the sky is continuous around the compass. Anisotropy goes
     up too: this is one texture seen at the most grazing angles in the game,
     which is the other half of the reported moire. */
  skyTex.wrapS = THREE.RepeatWrapping;
  skyTex.wrapT = THREE.ClampToEdgeWrapping;
  skyTex.anisotropy = 16;                     // drivers clamp to their own max
  skyTex.generateMipmaps = true;
  skyTex.minFilter = THREE.LinearMipmapLinearFilter;
  skyTex.needsUpdate = true;

  /* A horizon band (2026-09-23): golden hour and dusk tinted the WHOLE dome
     through material.color, and a warm multiplier on the blue half of the
     texture is grey-beige mud -- the recording's sky. clock.js now keeps
     `color` near white and sets this band instead: full strength at the
     horizon, gone by ~20 degrees up, so the sky stays blue overhead and goes
     amber where the sun is. White is no effect (every other hour).
     materialColor is color x map: no second texture sample. */
  const horizon = uniform(new THREE.Color(1, 1, 1)), blush = uniform(new THREE.Color(1, 1, 1));   // the band above it: evening rose between the amber and the blue
  const domeMat = new THREE.MeshBasicNodeMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
  domeMat.colorNode = materialColor.mul(mix(mix(horizon, blush, smoothstep(0.02, 0.17, positionLocal.normalize().y)), vec3(1), smoothstep(0.12, 0.5, positionLocal.normalize().y)));
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(9000, 64, 32),   // must contain the mountain ring; 24 segments banded the sun glare
    domeMat,
  );
  dome.userData.horizon = horizon; dome.userData.blush = blush;
  dome.renderOrder = -1;
  scene.add(dome);

  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(
    new THREE.SphereGeometry(100, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }),
  ));
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshBasicMaterial({ color: day ? 0x23272e : 0x0d1015, side: THREE.DoubleSide }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.5;
  envScene.add(ground);

  /* THE SUN ITSELF. The disc on the day sky is BAKED into the equirect at
     DAY_SUN (48 degrees of elevation) and the dome is only spun about Y, so it
     can never sit low at the end of a street -- and it cannot follow the
     golden-hour azimuth bias clock.js applies to the light. This sprite is the
     real sun: clock.js parks it along the actual sun DIRECTION, so the disc you
     see and the light hitting the buildings are the same thing.
     glow(), not additive(): on a quad the zero-normal guard reads as full
     occlusion and GTAO paints a black square (core/additive.js). depthTest
     stays on so buildings and the mountain ring occlude it properly. */
  const sunMat = (map, strength) => {
    const m = new THREE.SpriteNodeMaterial({
      map, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, fog: false,
    });
    glow(m, strength);
    return m;
  };
  /* Two quads: the disc, and the rays behind it. glow() at 3.0 on the disc so
     its core clears the night bloom threshold (1.05 since the signage retune)
     by a wide margin -- at 0.9 it sat right at the line and did not bloom,
     which is why the first version read as a flat orange dot. Rays at 1.2:
     they should catch bloom softly, not become a second sun. */
  const sunSprite = new THREE.Sprite(sunMat(sunDisc(), 3.0));
  const sunRaySprite = new THREE.Sprite(sunMat(sunRays(), 1.2));
  sunSprite.renderOrder = 1; sunRaySprite.renderOrder = 0;   // rays under the disc
  sunSprite.visible = sunRaySprite.visible = false;   // clock.js turns them on for golden hour and dusk
  scene.add(sunRaySprite, sunSprite);

  const pmrem = new THREE.PMREMGenerator(renderer);
  // fromScene never samples an equirectangular map. Compiling that unused
  // variant would allocate a canvas-sized HDR target before the first frame.
  const envRT = pmrem.fromScene(envScene, 0, 1, 200);
  scene.environment = envRT.texture;
  scene.environmentIntensity = day ? 0.85 : 0.85;   // clock.js owns this per hour; 0.85 by day since 2026-09-08 (was 1.15: half the flat fill)

  /* A NIGHT environment (2026-09-25; it was the noon PMREM all night, so a
     glossy wall or the car reflected a blue daytime dome and clock.js had to
     choke the intensity to 0.05). An ink sky over a city glow at the horizon
     -- sodium amber with magenta and cyan neon patches, the cover art's
     palette -- over a near-black ground. Re-rendered INTO THE SAME render
     target: scene.environment keeps its texture object, so no material
     rebuilds its node graph and no pipeline recompiles. Costs one PMREM
     pass (a few ms) at dusk and again at dawn. */
  const nightCv = document.createElement('canvas');
  nightCv.width = 512; nightCv.height = 256;
  {
    const g = nightCv.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0.00, '#04060d'); v.addColorStop(0.36, '#0a0d1c'); v.addColorStop(0.47, '#2a1c2a');
    v.addColorStop(0.50, '#6b4526'); v.addColorStop(0.53, '#1a1418'); v.addColorStop(1.00, '#050608');
    g.fillStyle = v; g.fillRect(0, 0, 512, 256);
    seed(91);
    for (let i = 0; i < 26; i++) {   // neon patches along the horizon: the signs of a city you cannot see
      const x = rr(0, 512), w = rr(10, 46), h = rr(4, 14), c = ['#ff2fa8', '#2fe0ff', '#ffb040', '#9a5cff'][i % 4];
      const gg = g.createRadialGradient(x, 124, 0, x, 124, w);
      gg.addColorStop(0, c); gg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = rr(0.25, 0.55); g.fillStyle = gg; g.fillRect(x - w, 124 - h, w * 2, h * 2);
    }
    g.globalAlpha = 1;
  }
  const nightTex = new THREE.CanvasTexture(nightCv);
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.wrapS = THREE.RepeatWrapping; nightTex.wrapT = THREE.ClampToEdgeWrapping;
  const nightEnv = new THREE.Scene();
  nightEnv.add(new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.MeshBasicMaterial({ map: nightTex, side: THREE.BackSide })));
  let envNight = false;
  const setEnvNight = (on) => {
    if (on === envNight) return envNight;
    envNight = on;
    try { pmrem.fromScene(on ? nightEnv : envScene, 0, 1, 200, { renderTarget: envRT }); } catch (e) { console.warn('night env:', e.message); }
    return envNight;
  };

  // stars, only well clear of the afterglow
  seed(88);
  const N = 700, pos = new Float32Array(N * 3);
  let n = 0;
  while (n < N) {
    const u = rr(-1, 1);
    if (u < 0.45) continue;
    const th = rp() * 6.283;
    const s = Math.sqrt(1 - u * u);
    pos[n * 3] = Math.cos(th) * s * 8500;
    pos[n * 3 + 1] = u * 8500;
    pos[n * 3 + 2] = Math.sin(th) * s * 8500;
    n++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 1.7, sizeAttenuation: false, color: 0xc8d6f0,
    transparent: true, opacity: 0.5, depthWrite: false, fog: false,
  }));
  scene.add(stars);

  return { dome, stars, sunSprite, sunRaySprite, setEnvNight };
}
