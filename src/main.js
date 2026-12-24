import { passAt, hillside, buildPass, road as passRoad, bends, summit } from './world/highPass.js';
import { frameGate } from './core/frameGate.js';
import { installCityInstances } from './core/cityInstances.js';
import { CityPack } from './world/cityPack.js';
import './core/base.js';   // FIRST: teaches the loaders and fetch() the site's base path before any module asks for a file
import { saves } from './core/saves.js';
import { saveNotice } from './ui/saveNotice.js';
import { takenOver } from './game/takenOver.js';
import { createHaze } from './core/haze.js';
import * as THREE from 'three';
import { additive } from './core/additive.js';
import './style.css';
import { wardrobe } from './ui/wardrobe.js';

import { ScreenPixels } from './core/screenPixels.js';
import { createRenderer, createScene, createLights, DAY_SUN, renderScale } from './core/renderer.js';
import { detectGpuInfo, resolveQualityMode } from './core/gpu.js';
import { createSky } from './core/sky.js';
import { createGrade } from './core/grade.js';
import { resolveQuality, describeQuality, qualityLabel, SlowWatch, QUALITY_NAMES, STORAGE_KEY as QUALITY_KEY } from './core/quality.js';
import { enableUltra, ultraReady } from './world/ultraTextures.js';
import { warmArtMaterials } from './world/artBuildings.js';
import { ultraOffer } from './ui/ultraOffer.js';
import { setAnisotropy, setTexScale, wetTarmacLook } from './world/textures.js';
import { createAssets } from './world/assets.js';
import { HOSTED, loadVendorCars, preloadBody, loadHeroSkin, KENNEY_CARS, DEFAULT_BODY, isGone, modern } from './world/vendorCars.js';
import { loadTreeModels } from './world/treeModels.js';
import { LightPool } from './game/lighting.js';
import { Jobs, onPavementAtSpeed } from './game/jobs.js';
import { Garage, CATALOGUE, CHOP_SHOP_COMPACT } from './game/garage.js';
import { StoryManager } from './game/storyMissions.js';
import { NextStory, storySpots, RING } from './game/nextStory.js';
import { createStoryRing } from './world/storyRing.js';
import { Hands } from './game/grab.js';
import { Coach, useVerb } from './game/coach.js';
import { campaign, CAST } from './game/campaign.js';
import { Dialogue, lineSeconds } from './game/dialogue.js';
import { StoryCast, addMeetings, giverOf } from './game/storyCast.js';
import { HURT } from './game/improv.js';
import { inBuilding } from './world/frontage.js';
import { createSubtitles } from './ui/subtitles.js';
import { RailEntry, RideTrail, Entries } from './game/railPolice.js';
import { firstTrain, firstPlaces } from './game/firstTrain.js';
import { ReputationSystem } from './game/reputation.js';
import { IntelScanner } from './game/intel.js';
import { Phone } from './ui/phone.js';
import { placeAt } from './world/placeNames.js';
import { VehicleVFX } from './vehicle/vfx.js';
import { PuddleSystem } from './world/puddles.js';
import { People } from './game/people.js';
import { Roadblock } from './game/roadblock.js';
import { Radio } from './game/radio.js';
import { loadKitBuildings } from './world/kitBuildings.js';
import { Metro } from './world/metro.js';
import { Landmarks } from './world/landmarks.js';
import { Showroom } from './world/showroom.js';
import { MilitaryBase } from './world/militaryBase.js';
import { GETAWAY, Stores, toWorld as storeSpot } from './world/stores.js';
import { Robbery, doorstep, StoreEntry } from './game/robbery.js';
import { TokyoRail } from './world/tokyoRail.js';
import { RailPeople } from './world/railPeople.js';
import { railHoles } from './world/railPlan.js';
import { railRoute, trenchHole, sandsPoly } from './world/railRoute.js';
import { storeBodies } from './world/storePeople.js';
import { Hero } from './game/hero.js';
import { sedans } from './vehicle/sedans.js';
import { createCarStreet } from './vehicle/carLook.js';
import { BEAM, LAMP, beamPixels, lampsOf } from './world/headBeam.js';
import { BillboardSystem } from './world/billboards.js';
import { StreetLife } from './world/streetLife.js';
import { Airspace } from './world/airspace.js';
import { Catalogue, dressCarMaterials, spawnEssential } from './world/catalogue.js';
import { shareCompressed } from './core/pbrTexture.js';
import { isHandheld, isTouchDevice } from './core/device.js';
import { letGo as oneCopy } from './core/letGo.js';
import { FirstLook } from './core/firstLook.js';
import { mergeDrive, driveSteer } from './game/input.js';
import { createSkill } from './game/skill.js';
import { offline } from './core/offline.js';
import { ready as releaseReady } from './core/release.js';
import { benchStats } from './game/bench.js';
import { createSkillHud } from './ui/skillHud.js';
import { createFocus, FOCUS } from './game/focus.js';
import { createFocusHud } from './ui/focusHud.js';
import { City, releaseCell } from './world/city.js';
import { DistrictWorld } from './world/districtWorld.js';
import { loadDistrict } from './world/district.js';
import { pickMapMode, MAP_KEY, COMPACT_POLY, RACEWAY_POLY, makePlayArea, holdInside, heliInset } from './world/playArea.js';
import { buildSurrounds } from './world/surrounds.js';
import { buildWater } from './world/water.js';
import { buildPlaces } from './world/places.js';
import { buildBeach } from './world/beach.js';
import { createBirds } from './world/birds.js';
import { buildRiverside } from './world/riverside.js';
import { useDistrict } from './world/metrics.js';
import { buildCar } from './vehicle/model.js';
import { createCarState, resetCar, stepVehicle } from './vehicle/dynamics.js';
import { carPose } from './vehicle/carPose.js';
import { Vehicle, CarVehicle } from './game/vehicle.js';
import { HelicopterVehicle, FLIGHT_HELP } from './game/flight.js';
import { TankVehicle } from './game/tank.js';
import { buildTankModel } from './world/tankModel.js';
import { pickDifficulty, DIFFICULTY_KEY, withCity, fireFromFor } from './game/difficulty.js';
import { buildHeliModel } from './world/heliModel.js';
import { DispatchService } from './game/dispatch.js';
import { groundHeightAt } from './world/metrics.js';
import { BODY_TYPES, CG_X, WHEEL_R, getVehicleProfile, HANDLING, HANDLING_KEY, pickHandling } from './vehicle/config.js';
import { ChaseCamera } from './game/camera.js';
import { keysHere } from './ui/keysHere.js';
import { createInput, padConnected, rumble } from './game/input.js';
import { createPadNav } from './ui/padnav.js';
import { Traffic, policeMaterials } from './game/traffic.js';
import { decalMaterial as wearDecalMaterial, decalGeometry as wearDecalGeometry } from './world/decals.js';
import { Crowd } from './game/crowd.js';
import { StreetPeople } from './game/streetPeople.js';
import { Helicopter } from './game/helicopter.js';
import { OnFoot, makeSolver } from './game/onfoot.js';
import { Bikes } from './game/bikes.js';
import { BusRide } from './game/busRide.js';
import { AtTheWheel } from './game/wheelBody.js';
import { StreetActs } from './game/streetActs.js';
import { RoadRage, nearestOn } from './game/roadRage.js';
import { TakeCar } from './game/takeCar.js';
import { Fists, GUARD_VIEW } from './game/fists.js';
import { caption } from './ui/caption.js';
import { BeachPeople } from './game/beachPeople.js';
import { CHARACTERS, NAMED_CHARACTERS, shippedPersonas } from './game/character.js';
import { Navigation } from './game/navigation.js';
import { GameClock } from './game/clock.js';
import { Mission } from './game/mission.js';
import { HALSTEAD_MILE, DEFAULT_HOUR, startYaw, missionPoints, drivingLine } from './game/scenicRoute.js';
import { buildRaceTrack, registerRaceTrackPhysics, isRacewayArea } from './world/raceTrack.js';
import { RaceCircuit } from './game/raceCircuit.js';
import { Rush } from './game/rush.js';
import { Multiplayer, roomFromUrl, createRoom } from './game/multiplayer.js';
import { Weapon } from './game/weapon.js';
import { ARSENAL, WEAPON_KINDS, carries, buildWeaponMesh, weaponMaterial } from './game/weapons.js';
import { officerMaterial } from './world/officer.js';
import { officerPool, useHumanOfficers } from './world/officerSkinned.js';
import { HumanOfficers } from './world/officerHuman.js';
import { Modes } from './game/modes.js';
import { Grenades, PressLatch, BLAST_R, KILL_R, HURT_R, blastFalloff } from './game/grenade.js';
import { Crosshair, DecalPool, ADS, ADS_BLEND_S, spreadToPixels, spreadFor, recoilFor, firstBuildingHit, swayFor, swayPhaseStep, reloadPose, movementSpread, aimAssist } from './game/shooting.js';
import { Tracers } from './game/tracers.js';
import { Puffs } from './world/puffs.js';
import { tokyoMaterial, tokyoFacadeMaterial, tokyoWarmGeometry, setTokyoNight } from './world/tokyo.js';
import { tokyoBoardMesh } from './world/tokyoSigns.js';
import { setGlareNight } from './world/glare.js';
import { setWindowNight, setSignNight } from './world/signs.js';
import { FarTraffic } from './world/farTraffic.js';
import { playerNow, boardForFilm, backFromFilm } from './game/player.js';
import { HeadlightStreaks, setStreakNight } from './world/streaks.js';
let streaks = null;   // anamorphic headlight streak pool, built on the first frame that needs it
import { glow } from './core/additive.js';
import { titleShot, TITLE_HOUR } from './game/titleShots.js';
import { absorb, hasLineOfSight, raceRefused } from './game/policeAi.js';
import { SkidMarks } from './world/skidmarks.js';
import { Damage } from './game/damage.js';
import { signalState } from './world/signals.js';
import { Hud } from './ui/hud.js';
import { Chat } from './ui/chat.js';
import { CommandEngine, LANDMARKS } from './game/commands.js';
import { ChatterEngine, spoken } from './game/chatter.js';
import { Stats } from './ui/stats.js';
import { createMenu, escapeTo } from './ui/menu.js';
import { FPP_NEAR } from './game/eyes.js';
import { Settings } from './game/settings.js';
import { stopClock } from './core/stopClock.js';
import { seatView } from './vehicle/cabin.js';
import { Photo, photoAllows } from './game/photo.js';
import { buildRoute, Autopilot, useGraphForRoutes } from './game/autopilot.js';
import { Cinematic } from './game/cinematic.js';
import { Recorder } from './game/recorder.js';
import { VideoMode } from './game/video.js';
import { FeatureTour } from './game/featureTour.js';
import { Ears } from './game/ears.js';
import { SwimWater } from './world/swimWater.js';
import { createAudio } from './game/audio.js';
import { createWeather, rainSpell } from './world/weather.js';
import { buildHuman } from './world/human.js';
import { Debris } from './world/breakables.js';

/* Day first. Night is still fully built -- ?night in the URL brings it back --
   but daylight is the honest view: nothing hides behind a lamp glow. */
const DAY = !new URLSearchParams(location.search).has('night');
const RAIN_ON = new URLSearchParams(location.search).has('rain');
/* ?mode=race -- the raceway as its OWN run. Only the chunks under the circuit
   are built, no far-city LOD, no civilian traffic, no crowd, no landmarks, no
   beach or riverside dressing, and the race stages itself on the grid at
   boot. The city is still the same District (roads, collision, elevation),
   there is just nothing in it that is not the track. See DistrictWorld's
   `only` option for the mechanism. */
const RACE_MODE = new URLSearchParams(location.search).get('mode') === 'race';
/* The compact city (2026-09-23, world/playArea.js): "make the game smaller".
   ?fullmap > ?compact > localStorage hb.map > compact. Known here, before the
   district fetch below, because the District clips its gameplay graph as it
   parses. The race run has its own `only` streaming and always loads whole. */
/* The public edition used to force the whole bay (4.2 x 3.0 km). Since 2026-12-24 it is the compact city too (Arun: "reduce map if it's too big").
   Nothing is gone: ?fullmap and ?pass bring the rest back. */
const MAP_MODE = pickMapMode(new URLSearchParams(location.search).has('pass') && !location.search.includes('compact') ? '?fullmap' : location.search, (() => { try { return saves.getItem(MAP_KEY); } catch { return null; } })());
const COMPACT = MAP_MODE === 'compact' && !RACE_MODE;
/* Frame-phase marks are ?perf ONLY (2026-09-22). frameBody() called
   performance.mark() eight times a frame and nothing in src/ ever read them;
   the User Timing buffer for marks is unbounded, so they piled up forever.
   Measured in node: 1.9 us/frame of CPU and 144,000 entries / +11.8 MB of heap
   after five minutes at 60 fps. Now: 0 us and 0 entries unless ?perf is set,
   and under ?perf the buffer is cleared at each frame start so it holds one
   frame at most. */
const PERF_MARKS = new URLSearchParams(location.search).has('perf');
const mark = PERF_MARKS ? (name) => performance.mark(name) : () => {};

const canvas = document.getElementById('gl');
/* The boot overlay is static HTML in index.html so it paints before this
   module even parses; from here we narrate the slow phases into it and
   frame() removes it on the first rendered frame. */
let boot = document.getElementById('boot');
const bootMsg = document.getElementById('bootmsg');
const bootProgress = document.getElementById('bootprogress');
const bootPercent = document.getElementById('bootpercent');
/* The stuck-boot guard. It used to be a flat 12 s from module parse, which is
   not what it is for: measured on this machine a healthy boot clears at ~16.5 s
   with the catalogue pre-warm and ~17.1 s without, so the flat cap fired on
   EVERY boot and tore the loading screen away while the city was still
   building. The point is to catch a boot that has STOPPED, so the timer resets
   on every reported phase and only fires after 12 s of no progress at all. */
const firstLook = new FirstLook();      // the loading card's pictures meet the city's materials a few at a time
function dropBoot() { firstLook.done = true; if (!boot) return; const b = boot; boot = null; b.classList.add('out'); setTimeout(() => b.remove(), 900); }   // the art dissolves into the title shot
let bootStall = null;
const armBootStall = () => {
  clearTimeout(bootStall);
  bootStall = setTimeout(() => {
    if (!boot) return;
    /* Never drop it before the car is at its spawn (2026-09-24, Arun: "it
       lands at the map's corner bottom left, then takes me somewhere else").
       A slow phone spends >12 s parsing the district: the guard tore the
       screen away with the car still at the origin, and the spawn jumped it
       across the map a moment later. Until the district lands it only says
       so and waits again. */
    let waiting = true;   // a `let` read before its line runs (a top-level await still pending) throws: that is 'not landed yet'
    try { waiting = !districtRef && !districtFailed; } catch { /* TDZ */ }
    if (waiting) {
      if (bootMsg) bootMsg.textContent = 'Still loading the city…';
      armBootStall();
      return;
    }
    console.warn('boot: no progress for 12 s, dropping the loading screen'); boot.remove(); boot = null;
  }, 12000);
};
armBootStall();
let bootPhaseName = '';        // the lag logger names the phase a boot-time spike fell in
let catalogueRef = null;       // set once the catalogue resolves; the lag logger reads pendingLoads
/* The loader (2026-09-24): says exactly what is loading. Every phase is a
   line with its own time (a tick when done, a pulse while running), the bar
   never goes backwards, and the bytes are the real transfer total from the
   Resource Timing entries -- not an estimate. */
const bootSteps = document.getElementById('bootsteps');
const bootBytes = document.getElementById('bootbytes');
const bootTime = document.getElementById('boottime');
const bootT0 = performance.now();
let bootPct = 0, bootLi = null, bootLiT = 0, bootLiKey = '';
const bootTick = () => {
  if (!document.getElementById('boot')) return;
  let bytes = 0;
  try { for (const e of performance.getEntriesByType('resource')) bytes += e.transferSize || e.encodedBodySize || 0; } catch { /* no resource timing */ }
  if (bootBytes) bootBytes.textContent = `${(bytes / 1e6).toFixed(1)} MB downloaded`;
  if (bootTime) bootTime.textContent = `${((performance.now() - bootT0) / 1000).toFixed(1)} s`;
  setTimeout(bootTick, 200);
};
bootTick();
const setBootProgress = (pct, m) => {
  bootPhaseName = m;
  bootPct = Math.max(bootPct, pct);
  if (bootMsg) bootMsg.textContent = m;
  if (bootProgress) bootProgress.style.width = `${bootPct}%`;
  if (bootPercent) bootPercent.textContent = `${bootPct}%`;
  // one line per phase; a counter ("3/12") updates its line instead of adding one
  const key = String(m).replace(/[\d/]+\s*$/, '').replace(/…$/, '');
  if (bootSteps && key !== bootLiKey) {
    const now = performance.now();
    if (bootLi) { bootLi.classList.remove('run'); bootLi.querySelector('b').textContent = `✓ ${((now - bootLiT) / 1000).toFixed(1)}s`; }
    bootLi = document.createElement('li'); bootLi.className = 'run';
    bootLi.innerHTML = '<span></span><b>…</b>';
    bootSteps.prepend(bootLi);
    bootLiT = now; bootLiKey = key;
  }
  if (bootLi) bootLi.firstChild.textContent = m;
  document.getElementById('booterr')?.remove();   // index.html's error line: a boot that moved on was not stopped by it
  armBootStall();
};
window.__bootRan = true;   // index.html's 20 s 'the module never started' notice
await releaseReady;   // before the first file: an old service worker would still answer with the last release's
setBootProgress(10, 'Waking the GPU…');
const renderer = createRenderer(canvas);
setBootProgress(25, 'Starting the renderer…');
/* Start the district fetch + parse now: it needs no GPU, and waiting behind
   renderer.init() and the vendor car loads cost the boot its overlap (commit
   31510ca put it here; a merge lost it). */
const cityPack = import.meta.env.PROD && !COMPACT && !RACE_MODE &&
  typeof DecompressionStream !== 'undefined' && !new URLSearchParams(location.search).has('noregent')
  ? new CityPack() : null;

cityPack?.load();
const districtReady = loadDistrict(undefined, { play: COMPACT ? COMPACT_POLY : null });
/* The district callback below (Promise.all) touches traffic, jobs, garage and
   more, declared further down this module -- past the top-level await for the
   hero skin. A district that landed during that await ran the callback into
   their temporal dead zone ("Cannot access 'traffic' before initialization":
   the city never loaded; caught by tools/smoke-boot.mjs, 2026-09-24). It waits
   for the module's last line now. */
let moduleDone;
const moduleReady = new Promise((r) => { moduleDone = r; });
districtReady.catch(() => {});   // handled where it is awaited; this only stops an early 'unhandled rejection' before that
/* renderer.init() can HANG, not fail: on some machines WebGPU's adapter or
   device request never settles (a sleeping or blocklisted GPU, a driver
   mid-reset), and with no rejection three never falls back to WebGL2 -- the
   card sat on this phase for good (2026-12-12, Arun: "stuck at loading").
   Fifteen seconds without an answer and the page reloads ONCE on the WebGL2
   backend (?webgl, the path browsers without WebGPU already take); if that
   one hangs too, the card says so instead of reloading in a loop. */
{
  let done = false;
  const init = renderer.init().then(() => { done = true; });
  const hung = new Promise((r) => setTimeout(r, 15000, 'hung'));
  if (await Promise.race([init, hung]) === 'hung' && !done) {
    const q = new URLSearchParams(location.search);
    if (!q.has('webgl')) {
      setBootProgress(25, 'The GPU did not answer: retrying on WebGL…');
      q.set('webgl', '');
      location.replace(location.pathname + '?' + q.toString().replace(/=(&|$)/g, '$1') + location.hash);
      await new Promise(() => {});   // the reload is on its way: nothing below may run on a dead device
    }
    window.__bootSay?.('The graphics device did not start', 'Neither WebGPU nor WebGL answered within 15 s. Close other tabs or apps using the GPU, or restart the browser.');
    await init;   // keep waiting: a slow answer still boots
  }
}
/* Safari's WebGPU throws "Range consisting of offset and length are out of
   bounds" from getMappedRange on a zero-byte buffer (Chrome allows it), and
   three maps every vertex buffer at creation -- so ONE empty attribute
   anywhere killed every frame on an iPhone: buttons worked, the car never
   moved (2026-09-24, Arun's screenshot). An empty attribute gets one zeroed
   element instead: under three vertices it can never draw a triangle. */
{
  const au = renderer.backend?.attributeUtils;
  if (au?.createAttribute) {
    const create = au.createAttribute.bind(au);
    au.createAttribute = (attribute, usage) => {
      const a = attribute?.isInterleavedBufferAttribute ? attribute.data : attribute;
      if (a?.array && a.array.byteLength === 0) {
        a.array = new a.array.constructor(Math.max(1, a.itemSize || a.stride || 1));
      }
      return create(attribute, usage);
    };
  }
}

setBootProgress(35, 'Analyzing GPU architecture…');
const TOUCH = isTouchDevice();   // core/device.js; ?mobile / ?desktop override
if (TOUCH) oneCopy(renderer);      // one copy of the city on a phone, the graphics device's own
const kitLoad = TOUCH ? import('./phone/kit.js') : null;   // the overlay, its styles and the rest of the phone's own: a desktop never downloads it
const gpuInfo = await detectGpuInfo(renderer);
const qualityChoice = resolveQualityMode(gpuInfo);
const isLite = qualityChoice.isLite;
if (TOUCH) document.body.classList.add('touch');
window.__gpuInfo = gpuInfo;
window.__isLite = isLite;
/* Quality preset (core/quality.js): ?quality= > localStorage hb.quality > auto
   (medium on the LITE tier, high otherwise). Every knob below reads Q; the
   tier (isLite) still decides the FULL cascades and the light-pool count. */
const quality = resolveQuality({ isLite, mobile: TOUCH });   // a phone gets the mobile preset (core/quality.js)
const Q = quality.preset;
const kit = await kitLoad;
/* A handheld draws what its panel can show (phone/pixels.js), a computer too (core/screenPixels.js), and both walk down while frames are late.
   null: renderScale, 3,840 px whatever the screen: ULTRA, a fixed ?res= or ?nodrs, a bench. */
const PX_FIXED = ['res', 'nodrs', 'native', 'bench', '4k'].some((k) => new URLSearchParams(location.search).has(k));
const pixels = kit?.createPixels(quality.name, isHandheld()) ?? (quality.name === 'ultra' || PX_FIXED ? null : new ScreenPixels({ lite: isLite, key: quality.name }));
const drawScale = (w = innerWidth, h = innerHeight) => pixels?.scale(w, h) ?? renderScale(w, h, isLite, Q.pixelBudget);
const ULTRA = quality.name === 'ultra';
if (ULTRA && !enableUltra(renderer)) console.warn('ultra: this GPU has no compressed textures or no 4096 maps; ordinary textures');
cityPack?.prepare(9, 5, Q.streamRadius);
window.__quality = quality;
/* Easy by default (2026-09-23, game/difficulty.js): the owner asked for "easy
   game play, no complications". ?hard is the full game. A `let`: easy is also
   JUST DRIVE (no patrol calls, far sirens/gunfire or street voices), and any
   title card but Just drive upgrades it with withCity (MENU_MODES); ?city does
   the same from the address. Every reader below reads DIFF when it runs. */
let DIFF = pickDifficulty(location.search, (() => { try { return saves.getItem(DIFFICULTY_KEY); } catch { return null; } })());
console.info(`difficulty: ${DIFF.name.toUpperCase()} (stars x${DIFF.crimeScale}, max ${DIFF.maxWanted} from crimes, decay x${DIFF.decayScale}, hurt x${DIFF.hurtScale}, crashes x${DIFF.crashScale})`);
const crowdWanted = !new URLSearchParams(location.search).has('nocrowd') && !RACE_MODE;   // on by default again (2026-09-23): two GPU-posed draws now, see world/figure.js
console.info(describeQuality(quality.name, `${quality.source}, tier ${isLite ? 'LITE' : 'FULL'}: ${qualityChoice.reason}, gpu ${gpuInfo.gpuDesc || 'unknown'}`, Q, { traffic: RACE_MODE ? 0 : Q.traffic, crowd: crowdWanted ? Q.crowd : 0 }));

// Apply initial render scale for the preset's pixel budget
renderer.setPixelRatio(drawScale());
renderer.setSize(innerWidth, innerHeight, false);

setBootProgress(45, 'Building the scene & lights…');
setAnisotropy(TOUCH ? 4 : (renderer.capabilities?.getMaxAnisotropy?.() ?? 16));
if (TOUCH) setTexScale(0.5);   // world/textures.js: phones upload generated textures at half size (Safari's tab memory limit)

const scene = createScene(DAY);
/* ?haze: opt-in aerial haze (core/haze.js). Off by default -- the owner ruled fog out on 2026-09-13 (renderer.js createScene). */
const haze = new URLSearchParams(location.search).has('haze') ? createHaze(scene) : null;
window.scene = scene;
/* far 14000, not 8000. The sky dome is a radius-9000 sphere recentred on the
   car every frame (sky.js:74, main.js dome.position.set), so EVERY vertex of it
   sits ~9000 m from the camera: any far plane under ~9010 clips the entire dome
   and the sky renders black at noon. Measured 2026-09-16 at Little Tokyo 12:00,
   same viewpoint: far 8000 top-quarter mean RGB (43,51,56) -- black -- against
   (53,65,69) with 14000. Depth precision is bought at the NEAR plane, not here. */
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.5, 14000);
const { sun, hemi } = createLights(scene, DAY, { lite: isLite && !ULTRA, shadows: Q.shadows, shadowMap: Q.shadowMap, webgl: !!renderer.backend?.isWebGLBackend });   // boot-time: castShadow never changes after the first frame (WebGPU pipeline trap)
const { dome, stars, sunSprite, sunRaySprite, setEnvNight } = createSky(scene, renderer, DAY);
const carStreet = createCarStreet(renderer);   // what the paint and glass of every car reflect (vehicle/carLook.js)
carStreet.at(DAY ? 15.5 : 21);

setBootProgress(60, 'Initializing TSL post-processing pipeline…');
const grade = createGrade(renderer, scene, camera, {
  ssr: new URLSearchParams(location.search).has('ssr'),
  ao: new URLSearchParams(location.search).has('ao'),
  // bloom (~12 passes) and SMAA (3) are pipeline topology: the preset decides them at boot, the flags still force them off
  bloom: Q.bloom && !new URLSearchParams(location.search).has('nobloom'),
  bloomScale: Q.bloomScale,
  msaa: Q.msaa || new URLSearchParams(location.search).has('msaa'),
  aa: Q.aa && !new URLSearchParams(location.search).has('noaa'),
  blur: (new URLSearchParams(location.search).has('blur') || (!new URLSearchParams(location.search).has('noblur') && Q.blur)),   // high-speed radial blur: 7-tap full-screen pass; high preset only (was !isLite)
  post: !new URLSearchParams(location.search).has('nopost'),
});
const initialBody = (() => { const b = modern(saves.getItem('hb.body')); return b && !isGone(b) ? b : DEFAULT_BODY; })();
// Start the selected body while procedural textures are being painted.
preloadBody(initialBody).catch(() => {}); // loadHeroSkin handles failure on the shared promise
if (kit && pixels) kit.shareTextures(renderer, shareCompressed);
const assets = createAssets();
const kitReady = new URLSearchParams(location.search).has('nokit') ? null : loadKitBuildings(assets).catch((e) => console.warn('kit buildings:', e.message));
setBootProgress(75, 'Loading car fleet…');
// These populate separate geometry collections. Both must finish before city construction.
await Promise.all([
  loadVendorCars(assets).catch((e) => console.warn('vendor cars:', e.message)),
  loadTreeModels(assets).catch((e) => console.warn('tree models:', e.message)),
]);
setBootProgress(90, 'Reading the city plan…');
grade.resize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
/* Bloom needs no day/night switch: it reads the emissive MRT channel, and
   daylightAssets() below dims facade emissive to 0.04 — under the bloom
   threshold — so at noon only signal lenses and brake lights carry a halo
   while at night the baked-emissive windows and lamps bleed as designed. */
if (DAY) {
  daylightAssets(assets);
  grade.vignette.uniforms.uStrength.value = 0.26;   // noon is not a film noir
  grade.grain.uniforms.uAmount.value = 0.012;
} else {
  /* Night ran genuinely too dark away from lit facades — silhouettes on a
     horizon glow. A nudged exposure lifts the mid-tones without touching the
     look of the emissive windows (they are already past the bloom knee). */
  renderer.toneMappingExposure = 1.15;
}
/* `world` is whatever is currently building geometry. It starts as the old
   procedural grid so the game runs immediately, and is swapped for Halstead
   Bay the moment the district file arrives. Both answer update(x,z). */
/* Every facade bakes its lit windows into an emissive map. At night that IS
   the lighting; at noon a glowing window is the single loudest tell that a
   scene is a night scene with the sun turned up, so it goes away. */
function daylightAssets(A) {
  for (const k of Object.keys(A.facades)) {
    for (const m of A.facades[k]) { m.emissiveIntensity = 0.04; m.envMapIntensity = 0.85; }
  }
  for (const m of A.base.materials) m.emissiveIntensity = 0.05;
  A.mat.pool.opacity = 0;                 // sodium pools on sunlit tarmac: no
  if (A.mat.lampCone) A.mat.lampCone.opacity = 0; // additive haze cone under lamps: no in daylight
  A.mat.lampGlow.emissiveIntensity = 0.15;
  A.mat.sign.emissiveIntensity = 0.06;
  A.mat.windowQuad.emissiveIntensity = 0.0;   // daylight: glass, not lamps
  A.mat.beacon.emissiveIntensity = 0.6;    // a shop sign at noon is a painted board, not a light
  A.mat.road.envMapIntensity = 0.35;
  A.mat.parked.emissiveIntensity = 0;
  A.mat.parked.roughness = 0.42;
  A.mat.parked.envMapIntensity = 0.5;
  // block ground: night navy on a sunlit lot reads as a hole in the world
  A.mat.kerb.color.setHex(0x8d8c83);
  A.mat.walk.color.setHex(0xb9b7ad);
  A.mat.leaf.color.setHex(0x4e6b3a);
  A.mat.bark.color.setHex(0x5b4a3a);
  // the asphalt was painted for sodium light; at noon it reads as tar.
  // 0xb4b8bd was a silver sheet — a modest lift keeps grain without going concrete.
  A.mat.tarmac.color.setHex(0x8e9298);
  A.mat.tarmac.metalness = 0.0;
  const dry = wetTarmacLook(0);
  A.mat.tarmac.roughness = dry.roughness;
  A.mat.tarmac.envMapIntensity = dry.envMapIntensity;
  A.mat.tarmac.normalScale.setScalar(dry.normalScale);
}

let world = new City(scene, assets);
/* Destructible street furniture (world/breakables.js). Inert until the
   catalogue resolves and DistrictWorld starts reporting breakable chunks. */
const debris = new Debris(scene);
/* ?debug: expose the live car state for the browser-automation harness —
   closed-loop test drivers need to read position and yaw. Dev-only surface,
   not a save-game: nothing in the game reads it back. */
if (new URLSearchParams(location.search).has('debug')) {
  window.__car = () => car;
  window.__camera = camera;
  // the chase rig and the car shell: functions, so this block can run before either is constructed
  window.__chase = () => chase;
  window.__hero = () => hero;
  window.__fit = (id) => loadHeroSkin(assets, hero, id);   // wear any body without buying it: the cockpit pictures go through them all
  // shooting-layer state the harness cannot otherwise see or set (pointer lock is refused headless)
  window.__dbg = () => ({ started, aiming, ads, crouch, burst, heat: weapon.heat, ready: weapon.ready, kind: weapon.kind, ammo: weapon.ammo, health });
  window.__aim = (v) => { aiming = !!v; };
  window.__traffic = () => traffic;   // ?debug: squad roles and movement straight off the officers. A FUNCTION, not the value: this block runs long before `const traffic` and touching it here is a TDZ crash at boot
  window.__police = () => traffic.police.filter((c) => c.live).map((c) => ({ deployed: !!c.deployed, state: c.state, gun: c.gunKind, hp: c.hp, down: +c.down.toFixed(1), pose: c.pose, mode: c.mode, hunt: !!c.hunt, chase: !!c.chase, spd: +(c.speed || 0).toFixed(1), cruise: +(c.cruise || 0).toFixed(1), stale: +(c.stale || 0).toFixed(1), lost: +(c.lost || 0).toFixed(1), x: Math.round(c.x), z: Math.round(c.z), d: Math.round(Math.hypot(c.x - (onFoot.active ? onFoot.x : car.x), c.z - (onFoot.active ? onFoot.z : car.z))) }));
  window.__wanted = (n) => { traffic.wanted = n; };
  window.__hurt = (h) => { health = Math.max(0, health - (+h || 1)); hud.setHealth(health); if (health <= 0) onDeath(); };   // the death flow, on demand
  window.__hud = () => hud; window.__dying = () => ({ dying, wastedAnim, drowning, holdFire: traffic.holdFire });
  window.__audio = () => audio;   // ?debug: fire any sound by hand, and check the bank is wired
  window.__time = (h) => { clock.hour = ((+h) % 24 + 24) % 24; };          // the recording harness sets the hour
  window.__cmd = (line) => (commands ? commands.execute(line) : false);   // and runs chat commands ('/time 22', '/tp ...')
  window.__rain = (v) => { rainForce = v; };   // true/false forces the weather on/off; null returns it to the spells
  window.__breakNear = (x, z, r = 3) => debris.breakNear(x, z, r, car, 12);
  // frame-time distribution + worst chunk-build slice, for the perf harness
  window.__perf = () => ({ frames: [...stats.samples], chunk: stats.worstChunkMs });
}
let birds = null, beach = null, water = null, crowd = null, heli = null, districtRef = null, drowning = 0;
let districtFailed = false;
let spawnSnap = false;        // the frame loop snaps the chase camera on its next update (chase is declared later; see the top-level awaits)   // lets the boot gate drop on the legacy grid if the district never lands
let lightPool = null;
let farTraffic = null;   // distant headlight sprites on the far road graph (world/farTraffic.js)
let jobs = null, garage = null, story = null, phone = null, dispatch = null, reputation = null, intelScanner = null;
let circuit = null, racewayTrackGroup = null;
let activeVehicle = null;
let chat = null, chatter = null, commands = null;
let vehicleVFX = null, puddles = null;
let people = null;
const skill = createSkill();
const skillHud = createSkillHud();
const focus = createFocus();   // the driver's slow-motion bar, filled by the skill loop (game/focus.js)
const focusHud = createFocusHud();
let focusScale = 1;            // this frame's dt factor from focus.update(); 1 = off
/* Focus works in the car and on foot (bullet time: hits on officers and range
   targets fill it there). Not in the tank or helicopter, in photo or film
   mode, during the wasted clip, or in multiplayer (clocks must agree). */
function focusAllowed() {
  return started && !net && !film && !photo.on && !wastedAnim
    && (onFoot.active || !activeVehicle || activeVehicle === carVehicle);
}
const FOCUS_HIT = { target: 60, body: 110, head: 260, down: 300 };   // skill-point equivalents (focus.charge): a headshot is a good near miss
let hornCooldown = 0;
let hitStop = 0, lastHitStopAt = -1e9;
/* F9: the benchmark (game/bench.js). The film autopilot drives the route for
   30 s, the first 3 s (streaming, first compiles) are not counted, every
   frame after is, and the result stays on screen until F9 or Esc. Built
   because frame rate cannot be measured from an automated browser: this
   measures it on the machine you actually play on. */
let bench = null;
function benchTick(rawDt) {
  /* Two phases (2026-09-25). WARM: the film start teleports the car to the
     route, and the ring around the new spot builds -- one frame took 122 s in
     the software-GL container, and it ate the old fixed 3 s warm-up AND the
     30 s window in one step, so the whole result was that single frame. So
     recording starts only after 1.5 s of steady frames (none over 200 ms, at
     least 3 s in), or after 60 s regardless, and then it measures a full 30 s
     of its own. Streaming while it DRIVES is counted: that is gameplay. */
  bench.t += rawDt;
  if (bench.phase === 'warm') {
    bench.calm = rawDt > 0.2 ? 0 : bench.calm + rawDt;
    if ((bench.t > 3 && bench.calm > 1.5) || bench.t > 60) { bench.phase = 'rec'; bench.recT = 0; }
    if (bench.label) bench.label.textContent = 'BENCHMARK · loading the route…';
    return;
  }
  bench.ms.push(rawDt * 1000);
  bench.recT += rawDt;
  if (bench.label) bench.label.textContent = `BENCHMARK · ${Math.max(0, 30 - bench.recT).toFixed(0)} s`;
  if (bench.recT >= 30) {
    const r = benchStats(bench.ms), label = bench.label;
    bench = null;
    stopFilm({ download: false });
    const px = renderer.getDrawingBufferSize?.(new THREE.Vector2());
    const col = r?.verdict === 'SMOOTH' ? '#39ffb0' : r?.verdict === 'PLAYABLE' ? '#ffd24a' : '#ff5a5a';
    label.style.cssText += ';pointer-events:auto;text-align:left;padding:14px 18px;font:500 12px/1.7 ui-monospace,Menlo,monospace;letter-spacing:.04em';
    label.innerHTML = r ? `<div style="font:800 18px system-ui;letter-spacing:.12em;color:${col}">${r.verdict}</div>`
      + `AVG <b>${r.avgFps} fps</b> · 1% LOW <b>${r.low1Fps} fps</b><br>median ${r.p50Ms} ms · 99th ${r.p99Ms} ms · worst ${r.worstMs} ms<br>`
      + `hitches (&lt;30 fps) ${r.over33} of ${r.frames} frames<br>quality ${quality.name.toUpperCase()} · ${px ? `${px.x}x${px.y}` : ''}<br><span style="opacity:.6">fn+F9 again to re-run · Esc to close · screenshot this for Claude</span>` : 'no frames recorded';
  }
}
function runBenchmark() {
  document.getElementById('bench')?.remove();
  if (bench) return;
  const label = document.createElement('div');
  label.id = 'bench';
  label.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:95;background:rgba(6,9,15,.86);border:1px solid rgba(120,140,170,.35);border-radius:10px;padding:10px 16px;color:#dbe6f5;font:700 13px ui-monospace,Menlo,monospace;letter-spacing:.14em;pointer-events:none';
  document.body.appendChild(label);
  started = true; hud.dismiss();
  if (!film) startFilm({ record: false, bench: true });
  bench = { t: 0, ms: [], label, phase: 'warm', calm: 0, recT: 0 };
}
addEventListener('keydown', (e) => {
  if (e.code === 'F9') { e.preventDefault(); if (document.getElementById('bench') && !bench) document.getElementById('bench').remove(); else runBenchmark(); }
  else if (e.code === 'Escape' && !bench) document.getElementById('bench')?.remove();
});
window.runBenchmark = runBenchmark;   // seconds of hit-stop left (the frame loop, below the dt clamp)
let warming = false;
let roadblock = null, metro = null, landmarks = null, showroom = null, base = null, stores = null, robbery = null, rail = null;
let billboards = null, streetLife = null, airspace = null;
let photo = null;
let radio = null;                           // generative car radio (game/radio.js), built once audio exists
/* The static photoreal figure beside the spawn is opt-in (`?person`): six
   JPGs (2.70 MB) for one person standing 7.5 m from the car, and the crowd
   already fills the pavement (world/figure.js). */
const person = new URLSearchParams(location.search).has('person') ? buildHuman() : null;
if (person) scene.add(person.root);
const DEBUG_KEYS = new URLSearchParams(location.search).has('debug');
let muted = false;
try { muted = saves.getItem('hb.muted') === '1'; } catch { /* private mode */ }
let firing = false, clicked = false;   // clicked: pressed since the last frame, however short the click
let mission = null;
let net = null;
let bustFlash = 0;
let health = 1;

let sitOut = false;      // the room is racing without you: you were wanted when it started
/**
 * Join or create a room. The URL is the invite: whoever opens it lands in the
 * same city, on the same course, and can see you drive.
 */
async function joinRoom(id) {
  if (net) { net.leave(); net = null; }
  const room = id || createRoom();
  try {
    net = new Multiplayer(scene, room);
  } catch (e) {
    hud.setRoom(`ROOM FAILED — ${e.message}`);
    return;
  }
  sitOut = false;
  net.onRace = (msg) => {
    if (!mission) return;
    // both ends lay the same course from the room's own seed
    if (msg.k === 'start') { sitOut = raceRefused(traffic, hud); if (!sitOut) mission.start(car, msg.seed); }
    if (msg.k === 'stop' && !sitOut) {         // not in it: whatever you are on is yours
      mission.stop(`BEATEN · ${(msg.t ?? 0).toFixed(1)}s`);
    }
  };
  net.onChatMessage = (text, author, channel) => {
    chat?.post(channel || 'PEER', text, author);
  };
  const url = new URL(location.href);
  url.searchParams.set('room', room);
  /* The invite carries the map: seeded mission and versus courses are laid on
     the gameplay graph, which the compact city clips -- a peer booting the
     other map would race a different course. The URL outranks hb.map. */
  url.searchParams.delete(MAP_MODE === 'full' ? 'compact' : 'fullmap');
  url.searchParams.set(MAP_MODE === 'full' ? 'fullmap' : 'compact', '');
  hud.setRoom(url.toString());
}
let damage = 0;
/* The middle of Kingsway, the downtown grid. The spawn already used this point
   and death now returns you to it, so it is a constant rather than the same
   pair of magic numbers written out twice. */
const CITY_CENTRE = { x: 2350, z: 1350 };
let dying = 0;

/* Being shot at, and being nicked. Damage is deliberately cosmetic for now --
   a shot rocks the car and marks it; there is no health bar to lose. */
/* A vehicle's engine: vhp starts at 8. Bullets take one each (a shotgun's
   pellets count once), a hard ram from your car one or two. At zero the
   cruise drops to 0 and it rolls to a stop; a cruiser's officers step out, a
   civilian's driver bails. One place, for the trigger and the collision. */
/** The hero's paint as a word for the radio: nearest of a small palette, from whichever mesh carries the paint (Kenney skin body or the loft hull). */
function paintName() {
  const col = hero?.userData?.body?.material?.color ?? hero?.userData?.hull?.material?.color;
  if (!col || hero.userData.body?.material?.map || (hero.userData.skin && !hero.userData.body?.visible)) return '';      // its colour is in a picture: say nothing rather than call a blue car black
  const NAMES = [['black', 0.05, 0.05, 0.06], ['white', 0.9, 0.9, 0.9], ['silver', 0.6, 0.62, 0.66], ['red', 0.7, 0.08, 0.08], ['blue', 0.1, 0.2, 0.7], ['green', 0.1, 0.5, 0.2], ['yellow', 0.9, 0.75, 0.1], ['orange', 0.9, 0.4, 0.05], ['grey', 0.35, 0.36, 0.38]];
  let best = '', bd = Infinity;
  for (const [n, r, g, b] of NAMES) { const d = (col.r - r) ** 2 + (col.g - g) ** 2 + (col.b - b) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}

function damageVehicle(v, amount, isPolice) {
  if (!v || v.vhp === 0) return;
  v.stoppedBy = 'player';   // the vigilante bounty pays only for a fugitive YOU stopped (every player hit, ram and blast comes through here)
  v.vhp = Math.max(0, (v.vhp ?? 8) - amount);
  if (v.vhp === 0) {
    v.cruise = 0; v.baseCruise = 0; v.fleeT = 0; hud.flash(isPolice ? 'CRUISER DISABLED' : 'ENGINE OUT'); audio.thud?.(8);
    if (!isPolice && !v.empty && !rage?.sceneOf(v)) crowd?.eject(v.x, v.z, v.yaw);
  }
}

/** A fist, a fall off a bicycle: a share of your health, on foot. */
function hurtYou(full, x, z) {
  if (!onFoot.active || wastedAnim !== 0 || dying > 0) return;
  const share = held === 'fists' ? fists.taken(full, onFoot, x, z) : full;             // your guard was up
  const a = absorb(armour, share * Math.max(0.5, DIFF.hurtScale)); armour = Math.max(0, armour - a.toArmour); health = Math.max(0, health - a.toHealth); hud.setHealth(health);
  if (share === full) { onFoot.character?.flinch?.(); onFoot.kick(0.05); } lastHurtAt = performance.now(); hurtPulse = share === full ? 0.5 : 0.15;
  if (health <= 0) onDeath();
}
/** RoadRage's hands in the game: what a scene may do to it. */
const _rageCars = [], _rageYou = {};
function startRage() {
  if (new URLSearchParams(location.search).has('norage')) return;
  const dark = assets.mat.parked.clone(); dark.color.setHex(0x17181b); dark.metalness = 0; dark.roughness = 0.9;
  const me = () => (onFoot.active ? onFoot : car), box = (o, hl, hw, you = false) => _rageCars.push({ x: o.x, z: o.z, yaw: o.yaw, hl, hw, you });
  rage = new RoadRage({ crowd, traffic, dark,
    say: (line, s) => {
      const at = s.p ?? s.v, y = me(); if (!at || Math.hypot(at.x - y.x, at.z - y.z) > 24) return;
      const B = crowd.bodies, woman = s.i >= 0 && B?.fleet.variants[B.fleet.variant[B.ids[s.i]]]?.sex === 'f';
      caption(s.kind === 'car' ? 'DRIVER' : 'PASSER-BY', line); chatter?.person?.(line, { woman, angry: s.temper !== 'shaken' && s.temper !== 'peace' });
    },
    honk: (x, z) => traffic.honk?.(x, z),
    door: (x, z, shut) => { const y = me(); if (Math.hypot(x - y.x, z - y.z) < 25) (shut ? audio.doorShut : audio.doorOpen)?.call(audio); },
    thud: (k) => audio.thud?.(k),
    hurt: hurtYou,
    dent: (x, z) => { damageModel.hit(2.6, { x, z }, DIFF.crashScale); chase.shake = Math.max(chase.shake || 0, 0.35); },
    call: (x, z, force) => traffic.reportCrime('traffic', force, { called: true }),
    blocked: (x, z) => (world.nearbyBuildings?.(x, z) ?? []).some((b) => !(b.baseY > 2) && inBox(b, x, z)),
    cars: (x, z) => {
      _rageCars.length = 0;
      if (!activeVehicle || activeVehicle === carVehicle) box(car, 2.3, 0.95, !onFoot.active);
      for (const l of [traffic.cars, traffic.police]) for (const v of l) if (v.live && Math.abs(v.x - x) < 14 && Math.abs(v.z - z) < 14) box(v, v.spec.L / 2, v.spec.wMax);
      if (world.nearbyParked) for (const s of world.nearbyParked(x, z)) if (s.tag === 'parked' && Math.abs(s.x - x) < 14 && Math.abs(s.z - z) < 14) box(s, 2.3, 0.92);
      return _rageCars;
    } });
  window._rage = rage;
  /* What the street does by itself, and about you (game/streetActs.js). A caption only when it is close enough to be said to you. */
  let heard = 0;
  if (!new URLSearchParams(location.search).has('noacts')) window._acts = acts = new StreetActs({ crowd, things: () => world?.things, seed: 7, thud: (x, z) => { if (Math.hypot(x - me().x, z - me().z) < 20) audio.thud?.(4); },
    fight: () => rage.scenes.some((s) => s.kind === 'brawl'), cars: (x, z) => traffic.cars.filter((v) => v.live && Math.abs(v.x - x) < 24 && Math.abs(v.z - z) < 24),
    onSay: (line, { p, i, angry }) => {
      const y = me(), now = performance.now(); if (!DIFF.pedVoices && !angry && now - heard < 9000) return; if (Math.hypot(p.x - y.x, p.z - y.z) > (angry ? 14 : 8) || now - heard < 3500 || rage.busy) return; heard = now;
      const B = crowd.bodies; caption('PASSER-BY', line); chatter?.person?.(line, { woman: B?.fleet.variants[B.fleet.variant[B.ids[i]]]?.sex === 'f', angry });
    } });
}
function inBox(b, x, z) { const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c + dz * s) < b.hw + 0.35 && Math.abs(dz * c - dx * s) < b.hd + 0.35; }
function updateRage(dt) {
  if (!rage) return;
  const w = onFoot.active, o = w ? onFoot : car, Y = _rageYou;
  Y.x = o.x; Y.z = o.z; Y.yaw = o.yaw; Y.onFoot = w; Y.speed = w ? Math.hypot(onFoot.vx, onFoot.vz) : Math.abs(car.fwdSpeed || 0);
  Y.gun = held === 'gun' && (aiming || (onFoot.ads || 0) > 0.3 || performance.now() - lastFiredAt < 900); Y.look = w ? onFoot.camYaw : undefined; Y.stars = traffic.wanted; Y.fists = w && fists.up;
  rage.update(dt, Y); acts?.update(dt, Y);
}

function onShot(gap, landed = null, damage = 26, from = null, kind = 'pistol') {
  if (rail?.hidden && !railShot) return;                 // ten metres down in the metro: nothing on the street reaches you
  audio.gunshot(Math.max(0.12, 1 - gap / 70), kind);   // quieter and duller with distance, in the weapon's voice
  // a landed round tells you which way it came from, as a wedge on the screen edge
  if (from) {
    const px = onFoot.active ? onFoot.x : car.x, pz = onFoot.active ? onFoot.z : car.z; const look = onFoot.active ? onFoot.camYaw : car.yaw;
    const bearing = Math.atan2(-(from.z - pz), from.x - px) - look;
    if (landed) hud.hitFrom?.(bearing);
    else if (gap < 32 && Math.random() < 0.6) { audio.whiz?.(-Math.sin(bearing)); if (onFoot.active) onFoot.camYaw += (Math.random() - 0.5) * 0.012; }   // and you flinch a hair   // a near miss you hear go past, on the side it came from (if it sounds mirrored, the sign here is the fix)
  }
  /* Aimed fire (game/policeAi.js): `landed` says whether THIS shot connected,
     and `damage` is the weapon's. The old distance-only field is kept as the
     fallback for any caller that has not been given a line of sight. */
  if (rail?.at) rail.people?.alarm(onFoot.x, onFoot.y, onFoot.z, 20);
  const hit = landed === null ? Math.max(0, 1 - gap / 18) : (landed ? damage / 26 : 0);
  if (hit > 0) { lastHurtAt = performance.now(); hurtPulse = Math.min(1, 0.45 + hit * 0.5); kit?.buzz.play('hurt'); }
  if (landed === false) return;                    // a miss: the shot is heard, nothing else
  if (landed && from) {
    // where it landed, you see it: blood off you on foot, sparks off the bodywork in the car
    const px = onFoot.active ? onFoot.x : car.x, pz = onFoot.active ? onFoot.z : car.z;
    const dl = Math.hypot(px - from.x, pz - from.z) || 1, ddx = (px - from.x) / dl, ddz = (pz - from.z) / dl;
    if (onFoot.active) weapon.bloodAt?.(px - ddx * 0.2, (onFoot.y || 0) + 1.1, pz - ddz * 0.2, ddx, ddz);
    else weapon.sparksAt?.(px - ddx * 1.2 + (Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 0.5, pz - ddz * 1.2 + (Math.random() - 0.5) * 1.4, ddx, ddz);
  }
  if (onFoot.active && landed) {
    onFoot.character?.flinch?.();   // the body reacts before the number does
    // and so does the camera: a pitch kick scaled by the round, recovering with the usual look damping
    onFoot.kick(0.035 * Math.min(2, damage / 26));
    onFoot.camYaw += (Math.random() - 0.5) * 0.05;
  }
  if (wastedAnim !== 0 || dying > 0) return;   // already dying: the clip plays out, nothing lands on the body
  if (onFoot.active) {
    // on foot there is no bodywork to absorb it -- unless you bought some
    const a = absorb(armour, hit * 0.16 * DIFF.hurtScale); armour = Math.max(0, armour - a.toArmour);   // easy: a third
    health = Math.max(0, health - a.toHealth);
    hud.setHealth(health);
    grade.setDrops(0.9);
    if (health <= 0) onDeath();
    return;
  }
  car.impact = Math.max(car.impact || 0, 1.6 + hit * 2.2);
  car.yawRate += (Math.random() - 0.5) * hit * 0.9 * DIFF.hurtScale;   // +-0.45 rad/s a pistol round (a held key's worth at 80 km/h); easy scales it like the damage, to +-0.16
  damageModel.hit(2 + hit * 5, null, DIFF.hurtScale);
  // Car hull absorbs bullet impacts without crippling tyre blowouts, preserving thrilling high-speed police chase dynamics
}

/**
 * Put the car somewhere real.
 *
 * resetCar() only resets STATE -- its x/z are the origin of the procedural
 * grid this game stopped using, so pressing R dropped you in an empty corner
 * of the map. Everywhere that resets the car has to say where, and the
 * drowning recovery was the only place that did.
 */
/**
 * Put the car on the Halstead Mile's start line and run the route.
 *
 * Shift+R, or `/mile` in the chat. The route is data in game/scenicRoute.js;
 * this only places the car and hands the waypoints to Mission, which already
 * owns the rings, the beam, the countdown and the arrival tests.
 *
 * The clock is set to 16:20 unless it is already inside golden hour, because
 * the whole ORDER of the route exists to put the sun down the lift bridge deck
 * on leg 4 -- see the header of scenicRoute.js. Starting it at midnight is
 * allowed, it just throws away the reason the waypoints are in that order.
 */
const RIVALS = +(new URLSearchParams(location.search).get('rivals') ?? 5);

function startHalsteadMile() {
  if (!districtRef) { hud.flash('THE HALSTEAD MILE · CITY STILL LOADING'); return; }
  // six of its eight marks (the lift bridge, the bay) are past the compact city's wall (world/playArea.js)
  if (districtRef.play) { hud.flash('THE HALSTEAD MILE · NEEDS ?fullmap (THE WHOLE BAY)'); return; }
  if (raceRefused(traffic, hud)) return;
  const start = HALSTEAD_MILE[0];
  resetCar(car);
  car.x = start.x;
  car.z = start.z;
  car.y = (districtRef.elevationAt?.(start.x, start.z) ?? 0) + 0.62;
  car.yaw = startYaw();
  if (clock.hour < 16.0 || clock.hour > 18.0) clock.hour = DEFAULT_HOUR;
  const pts = missionPoints();
  mission?.route(pts, 'THE HALSTEAD MILE · 5.7 km');
  navigation?.setWaypoint?.(pts[0].x, pts[0].y);
  if (navigation) navigation.lastTarget = null;
  /* A FIELD, not a time trial. The rivals are ordinary fleet cars driven by
     the same steering that makes a cruiser chase you, following the route
     expanded through the road graph -- see traffic.startRace. */
  const line = drivingLine(navigation);
  const n = traffic.startRace?.(line, RIVALS, car.yaw) ?? 0;
  hud.flash(n ? `THE HALSTEAD MILE · ${n} RIVALS · GOLDEN HOUR` : 'THE HALSTEAD MILE · 8 MARKS · GOLDEN HOUR');
  return true;
}

function startCircuitRace() {
  if (rail?.at) { hud.flash('HALSTEAD RACEWAY · NOT FROM THE RAILWAY'); return; }
  if (!districtRef) { hud.flash('HALSTEAD RACEWAY · CITY STILL LOADING'); return; }
  if (!raceCircuit) {
    hud.flash('HALSTEAD RACEWAY · CIRCUIT STILL PREPARING');
    return;
  }
  if (dying > 0 || wastedAnim !== 0) return;
  if (raceRefused(traffic, hud)) return;
  if (robbery?.inside) { hud.flash('HALSTEAD RACEWAY · NOT FROM INSIDE A SHOP'); return; }
  /* Your car goes to the grid, so you go in it, from wherever you stand. Walking up to a door took 7 s and the car had already gone. */
  if (activeVehicle && activeVehicle !== carVehicle) {
    if (activeVehicle.type === 'helicopter' && activeVehicle.altitudeAboveGround > 3.5 && !activeVehicle.landed) { hud.flash('HALSTEAD RACEWAY · LAND FIRST'); return; }
    activeVehicle.exit(); activeVehicle = window._activeVehicle = carVehicle; car.type = 'car';
  }
  if (onFoot.active) onFoot.enter();
  hero.visible = true;
  resetCar(car);
  car.x = 3560;
  car.z = 2457;
  car.yaw = 0;
  car.y = (districtRef.elevationAt?.(3560, 2457) ?? 1.2) + 0.62;
  car.vx = 0;
  car.vz = 0;
  car.speed = 0;
  car.fwdSpeed = 0;
  if (!onFoot.active) world?.update?.(car.x, car.z);      // on foot the blocks stay round you (game/player.js)
  spawnSnap = true;
  raceCircuit.startCircuitRace(car);
  return true;
}
window._startCircuitRace = () => startCircuitRace();
/** Bike Rush, from wherever you stand or drive: your car stays where it is, a motorbike is on the grid. */
function startBikeRush() {
  const R = bikes?.rush, no = !R?.line ? 'CITY STILL LOADING' : R.on ? null : rail?.at ? 'NOT FROM THE RAILWAY' : robbery?.inside ? 'NOT FROM INSIDE A SHOP' : flying ? 'LAND FIRST' : '';
  if (no === null || dying > 0 || wastedAnim !== 0) return; if (no) { hud.flash(`BIKE RUSH · ${no}`); return; } if (raceRefused(traffic, hud)) return;
  if (jobs?.job || (mission.active && !mission.isStory)) { hud.flash('BIKE RUSH · FINISH YOUR JOB FIRST'); return; }
  if (activeVehicle && activeVehicle !== carVehicle) { activeVehicle.exit(); activeVehicle = window._activeVehicle = carVehicle; car.type = 'car'; }
  const p = R.start; if (!onFoot.active) { car.vx = car.vz = car.fwdSpeed = car.speed = 0; onFoot.exit({ x: p.x, z: p.z, yaw: p.yaw }); hero.visible = true; }
  const k = `${Math.floor(p.x / 256)},${Math.floor(p.z / 256)}`; return R.begin(() => world.chunks?.has(k) ?? true);
}
window._startBikeRush = startBikeRush;
window.startTrackRace = () => startCircuitRace();

function respawnCar(nearX = car.x, nearZ = car.z, kinds = null) {
  const nodes = districtRef?.graph?.nodes;
  resetCar(car);
  if (nodes) {
    let best = null, bestD = Infinity;
    for (const n of nodes) {
      if (kinds && !kinds.includes(n.kind)) continue;
      const d = Math.hypot(n.x - nearX, n.y - nearZ);
      if (d < bestD) { bestD = d; best = n; }
    }
    if (best) {
      // Align with connected road segment and place in driving lane rather than dead intersection center
      const edges = districtRef?.graph?.edges?.filter((e) => e.a === best.id || e.b === best.id);
      if (edges && edges.length > 0) {
        const edge = edges[0];
        const otherId = edge.a === best.id ? edge.b : edge.a;
        const otherNode = nodes.find((q) => q.id === otherId);
        if (otherNode) {
          const dx = otherNode.x - best.x, dz = otherNode.y - best.y;
          const len = Math.hypot(dx, dz) || 1;
          const yaw = Math.atan2(-dz, dx);
          const off = Math.min(6.5, (edge.width || 26) * 0.22);
          car.x = best.x + (dx / len) * 8.0 - (dz / len) * off;
          car.z = best.y + (dz / len) * 8.0 + (dx / len) * off;
          car.yaw = yaw;
        } else {
          car.x = best.x; car.z = best.y;
        }
      } else {
        car.x = best.x; car.z = best.y;
      }
    }
  } else {
    car.x = 2351.5; car.z = 1356.0; car.yaw = -Math.PI / 2 - 0.03;
  }
  const gy = groundHeightAt(car.x, car.z);
  car.y = gy + 0.62;
  if (hero) {
    hero.position.set(car.x, gy, car.z);
    hero.rotation.set(0, car.yaw, 0);
  }
  damageModel.repair();
  spawnSnap = true;
  chase.snap(car);
}

/**
 * Killed. Distinct from being arrested: the police take you to a station,
 * a fireball takes you to a hospital.
 */
function onDeath() {
  if (story?.active && wastedAnim !== 1 && !story.fail(robbery?.loot > 0)) hud.flash('MISSION FAILED');   // a heist does not continue from the hospital; the guided first job does (game/firstTrain.js)
  /* On foot, the body falls first and the fade follows: the Death clip runs,
     input is dead, then the respawn. In a car it is the old instant fade. */
  if (wastedAnim === 1) return;        // the clip is still playing; the timer will call us back
  if (onFoot.active && wastedAnim === 0 && onFoot.character?.ready) {
    const ms = onFoot.character.die();
    if (ms > 0) {
      wastedAnim = 1; controlsLockedUntil = performance.now() + ms + 300;
      traffic.holdFire = true;         // the officers lower their guns while you fall (the hit handler ignores the rest)
      wastedTimer = setTimeout(() => { wastedTimer = 0; hud.blackout(() => { wastedAnim = 2; onDeath(); }); }, ms + 300);
      return;
    }
  }
  wastedAnim = 0;                      // 2 -> 0: the animation ran, now the real WASTED path
  traffic.holdFire = false;
  bustFlash = 2.8;
  /* The hospital bills you: GTA's rule, and the reason a death costs something
     when the ammo comes back with you. Never more than you have. */
  if (garage && garage.cash > 0) { const fee = Math.min(garage.cash, 500); garage.spendCash(fee); hud.flash(`HOSPITAL FEE · -$${fee}`); }
  jobs?.fail('WASTED · JOB LOST'); robbery?.lose(); raceCircuit?.endRace();
  hud.setDead(true);
  traffic.standDown();
  if (mission && mission.active) mission.stop('WASTED');
  health = 1; hud.setHealth(1);
  /* Armour is what you were wearing when you went down: gone. Weapons and
     ammo come back with you (GTA V's hospital, not III's). */
  if (armour > 0) { armour = 0; saveArsenal(); }
  // Wake up outside the nearest hospital
  const hospitals = (districtRef?.places || []).filter((p) => p.type === 'hosp');
  const at = hospitals.reduce((best, p) => {
    const d = Math.hypot(p.x - car.x, p.y - car.z);
    return d < best.d ? { d, p } : best;
  }, { d: Infinity, p: null }).p;
  respawnCar(at ? at.x : CITY_CENTRE.x, at ? at.y + 12 : CITY_CENTRE.z);
  /* You wake up ON FOOT at the hospital doors, the car parked at the kerb
     beside you with whatever body it had (a stolen one stays stolen -- the
     chop shop is still the only way to turn it into cash). Getting back in
     is the same F as always. No hospital on the map: the old in-car respawn. */
  if (at) {
    exitCarOnFoot();
    car.throttle = 0; car.brake = 1; car.hand = 1;
  } else if (onFoot.active) onFoot.enter();
  hero.visible = true;
  drowning = 0;
  chase.shake = 0;
}

/* The stores, once a frame (game/robbery.js). */
const _me = {};
const rideTrail = new RideTrail();           // what a train ride does to a chase (game/railPolice.js)
let bathers = null, bikes = null, busRide = null, rage = null, acts = null;                              // the people you run into, and what they do about it (game/roadRage.js)
let railShot = false;                         // a shot from the railway's own police, which does reach you below ground
const hands = new Hands();                    // in the till: your feet stay where they are (game/grab.js)
let nextUp = null, storyRing = null;          // the next story, out in the street (game/nextStory.js)
const coach = new Coach();                    // the keys worth knowing right now (game/coach.js)
function updateStores(dt) {
  if (!robbery) return;
  const walk = onFoot.active, x = walk ? onFoot.x : car.x, z = walk ? onFoot.z : car.z;
  stores.update(x, z);
  _me.x = x; _me.z = z; _me.yaw = walk ? onFoot.camYaw : 0; _me.onFoot = walk; _me.armed = held === 'gun';
  _me.aiming = (onFoot.ads || 0) > 0.3; _me.fired = walk && performance.now() - lastFiredAt < 900;
  robbery.update(dt, _me);
  hands.settle(dt, onFoot);                    // a step up to the till
  onFoot.watch = hands.at?.view ?? null;
  onFoot.holding = !!(robbery?.inside && aiming && ['handsup', 'bagging'].includes(robbery.store?.hold.state));
  onFoot.character?.human?.carry((robbery.loot > 0 || bagCarried) && !hands.busy ? stores.bagGeo : null, stores.own.prop);
  const top = (t) => (!TOUCH && t?.startsWith('F · ') ? null : t ?? null);      // what F does is said at the bottom (coach.js)
  const line = top(rail?.at ? rail.prompt(onFoot) : robbery.prompt() ?? rail?.prompt(onFoot) ?? (onFoot.bus ? busRide.prompt() : null) ?? bikes?.prompt() ?? (carCloser() ? null : busRide?.prompt()) ?? (bikes?.rush?.offer(onFoot) ? 'F · BIKE RUSH · THREE RIVALS, ONE LAP' : null)), aim = top(story?.objective() ?? nextUp?.line(walk)), all = robbery.inside ? line : line && aim && !/^(TAKE \$|NEXT TRAIN|WALK TO AN OPEN)/.test(line) && !aim.includes(line) ? `${aim}\n${line}` : aim ?? line;
  if (all !== robbery.line && !jobs?.job && !modes?.active) { robbery.line = all; hud.setJob(all ?? ''); }
}

/** The bag a step sends you to (`bag` in campaign.js): on the ground until you have it, then over your shoulder until you sit in something. */
let atWheel = null;
let bagLies = null, bagCarried = false;
function storyBag() {
  const s = story.active?.steps?.[story.stepIdx], t = s?.bag ? s.target : null;
  if (t && !bagLies && stores?.bagGeo) { bagLies = new THREE.Mesh(stores.bagGeo, stores.own.prop); bagLies.name = 'story_bag'; bagLies.position.set(t.x, 0.12 + (districtRef.elevationAt?.(t.x, t.z) ?? 0), t.z); bagLies.rotation.y = 0.7; bagLies.castShadow = true; scene.add(bagLies); }
  if (!t && bagLies) { bagCarried = onFoot.active && Math.hypot(bagLies.position.x - onFoot.x, bagLies.position.z - onFoot.z) < 12; scene.remove(bagLies); bagLies = null; }      // the shop owns its geometry
  if (bagCarried && !onFoot.active) bagCarried = false;
}

/** What the story can see of the world (game/firstTrain.js, game/storyMissions.js). */
let storyHits = 0;                                                         // people under your car, for the crew to bring up (game/improv.js)
const _facts = {}, _bikeCar = { offsets: [-1.45, 0, 1.45], radius: 0.98 };
function firstFacts(who) {
  const w = _facts, t = rail?.at === 'car' ? rail.ride : null, line = rail?.by?.local;
  story.guide ||= guideOn;
  w.free = started && !net && !film && !jobs?.job && !modes?.active && !traffic.racePath && (raceCircuit?.state ?? 'idle') === 'idle' && !bikes?.rush?.on && !(mission.active && !mission.isStory);
  w.hot = performance.now() - lastFiredAt < 6000 || !!rage?.busy || dying > 0 || wastedAnim !== 0; w.aloft = !!flying && !flying.landed;
  w.onFoot = onFoot.active; w.x = who.x; w.z = who.z; w.speed = Math.hypot(who.vx || 0, who.vz || 0); w.wanted = traffic.wanted;
  w.inside = !!robbery?.inside; w.damage = damageModel.value; w.at = onFoot.active && rail ? rail.at : null;
  w.health = health; w.hits = storyHits; w.bike = !!onFoot.bike; w.rain = weather?.amount ?? 0; const at = placeAt(districtRef, rail, who.x, who.z); w.street = at ? spoken(at) : ''; w.rolling = !!t && t.now.at < 0; w.to = t ? rail.bound : ''; w.wait = line?.table?.wait(line.clock, 0);
  return w;
}

function onBust() {
  if (wastedAnim !== 0 || dying > 0) return;   // you are dying, not surrendering: the WASTED path owns this respawn
  if (story?.active && !story.fail(robbery?.loot > 0)) hud.flash('MISSION FAILED');
  /* The station takes your guns (GTA's classic): reserves to zero, grenades
     gone, armour off; you walk out with the pistol and one magazine. Cash
     stays -- the fine is the confiscation. */
  for (const k of WEAPON_KINDS) { weapon.reserve[k] = 0; if (k !== 'pistol') weapon.mags[k] = 0; }
  weapon.mags.pistol = ARSENAL.pistol.mag; weapon.switchTo('pistol'); held = 'gun';
  grenades.count = 0; armour = 0; refreshHeldGun(); saveArsenal();
  hud.flash('BUSTED · WEAPONS CONFISCATED');
  jobs?.fail('BUSTED · JOB LOST'); robbery?.lose(); raceCircuit?.endRace();
  bustFlash = 2.6;
  traffic.standDown();
  if (heli) heli.update(car, traffic, 0);
  if (mission && mission.active) mission.stop('BUSTED');
  damageModel.repair();
  health = 1; hud.setHealth(1);
  // wake up outside the nearest station the map knows about
  const stations = (districtRef?.places || []).filter((p) => p.type === 'police');
  const at = stations.reduce((best, p) => {
    const d = Math.hypot(p.x - car.x, p.y - car.z);
    return d < best.d ? { d, p } : best;
  }, { d: Infinity, p: null }).p;
  respawnCar(at ? at.x : car.x, at ? at.y + 14 : car.z);
  if (onFoot.active) onFoot.enter();
  hero.visible = true;
}
const onFoot = new OnFoot(scene);
onFoot.onSplash = (x, z, v) => { swimWater.plunge(x, z, v); audio.splash(Math.min(1, v / 9)); };
onFoot.onStroke = (hand) => { const c = Math.cos(onFoot.yaw), s = Math.sin(onFoot.yaw), k = hand === 'R' ? 0.24 : -0.24, x = onFoot.x + c * 1.25 + s * k, z = onFoot.z - s * 1.25 + c * k;
  swimWater.ring(x, z, 0.4, 0.3, 0.9); swimWater.splash(x, z, 5, 1.3, 0.4, c * 0.8, -s * 0.8); audio.splash(0.12, hand === 'R' ? 0.15 : -0.15); };
const closet = wardrobe(onFoot);
window.onFoot = onFoot;   // the phone's range card reads where you stand
const weapon = new Weapon(scene);
/* The feel layer (game/shooting.js). aiming is the right mouse button held;
   ads blends 0..1 over ADS_BLEND_S so the sights come UP rather than snap.
   burst counts shots since you last let go, which is what indexes the recoil
   pattern; it resets after 0.4 s of not firing. */
const crosshair = new Crosshair();
const decals = new DecalPool(scene);
const tracers = new Tracers(scene);        // every round in the air, one draw
weapon.tracers = tracers;                  // yours too: the one-frame line in weapon.js is the fallback
const swimWater = new SwimWater(scene);
const puffs = new Puffs(scene);            // smoke and dust: muzzles, blasts, dead engines
const bloodDecals = new DecalPool(scene, { color: 0x4a0709, radius: 0.32, roughness: 0.55 });   // pools under the fallen
/* Slot 5. In grenade mode E throws instead of firing; any digit 1-4 puts a gun
   back in your hand. The blast goes through the same debris system as the car
   and the tank, so a bin flies the same way whoever broke it. */
const grenades = new Grenades(scene, weapon.light);   // shares the muzzle-flash light
/* What is in your hands: 'fists' | 'gun' | 'grenade'. One value, so the
   three cannot disagree the way two booleans could after a pickup or a buy. */
let held = 'fists';   // everybody starts with bare hands (a gun in hand makes the whole street give up): 1 draws the pistol
let wasReloading = false;
let lastArsKey = '';
let wastedTimer = 0;  // the clip's respawn timer, so a bust or a second death cannot double it
let wastedAnim = 0;   // 0 idle, 1 Death clip playing, 2 clip done -> run the WASTED path once   // slot 0: bare hands. E swings at whoever is in front of you
grenades.onBlast = (bx, by, bz) => {
  for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 1.6; puffs.puff(bx + Math.cos(a) * rr, by + 0.5 + Math.random(), bz + Math.sin(a) * rr, { r: 0.14, g: 0.13, b: 0.12, life: 2.4 + Math.random() * 1.5, vy: 1.4 + Math.random(), vx: Math.cos(a) * 1.2, vz: Math.sin(a) * 1.2 }); }
  debris.breakNear(bx, bz, BLAST_R, car, 30);
  decals.stamp(bx, groundHeightAt(bx, bz) + 0.02, bz, 0, 1, 0, 34);   // the scorch: the bullet-hole disc at ~2 m
  // vehicles in the blast: shoved, and four rounds' worth off the engine (small damage, no fireballs -- Arun's rule)
  for (const v of [...traffic.cars, ...traffic.police]) {
    if (!v.live) continue;
    const d = Math.hypot(v.x - bx, v.z - bz);
    if (d >= BLAST_R) continue;
    const k = blastFalloff(d, BLAST_R);
    v.speed = (v.speed || 0) * (1 - 0.6 * k);
    damageVehicle(v, Math.round(4 * k + 1), !!v.hunt || traffic.police.includes(v));   // the same engine rule as bullets and rams
    v.mesh?.material?.color?.offsetHSL(0, -0.1, -0.12 * k);
  }
  for (const c of traffic.police) {
    if (!c.live || !c.deployed || c.down > 0) continue;
    if (Math.hypot(c.officer.position.x - bx, c.officer.position.z - bz) < KILL_R) traffic.officerHit?.(c, 100);
  }
  for (const m of traffic.marks ?? []) if (Math.hypot(m.group.position.x - bx, m.group.position.z - bz) < KILL_R && Math.abs(m.group.position.y - by) < 6) traffic.hitMark?.(m, 100);
  for (const p of roadblock?.posts ?? []) if (roadblock.block && p.down <= 0 && Math.hypot(p.group.position.x - bx, p.group.position.z - bz) < KILL_R) roadblock.hitPost?.(p, 100);
  const px = onFoot.active ? onFoot.x : car.x, pz = onFoot.active ? onFoot.z : car.z;
  const dp = Math.hypot(px - bx, pz - bz);
  if (dp < HURT_R) onShot(dp, true, 26 * 3.5 * blastFalloff(dp, HURT_R), { x: bx, z: bz });
  if (onFoot.active) onFoot.kick(0.08 * blastFalloff(dp, 14)); else chase.shake += 0.8 * blastFalloff(dp, 20);
  crowd?.panic(bx, bz, 34); rail?.people?.alarm(bx, by, bz, 34);
  const dc = Math.hypot(car.x - bx, car.z - bz);
  if (dc < 9) damageModel?.hit?.(4 + 14 * blastFalloff(dc, 9), { x: bx, z: bz });   // your own car takes the blast, dents included
  for (const v of traffic.cars) {   // drivers near a blast floor it
    if (!v.live || Math.hypot(v.x - bx, v.z - bz) > 30) continue;
    v.baseCruise ??= v.cruise; v.cruise = Math.max(v.cruise, v.baseCruise * 1.7); v.fleeT = 10;
  }
  traffic.reportCrime('traffic', 6);
  chatter?.radioPool?.('blast');
  { const [pan, far] = ears.place(bx, bz, 260); audio.explosion?.(pan * 0.7, 1 - (1 - far) ** 2); }
  weapon.bloodAt?.(bx, by + 0.3, bz, 0, 0);   // reuse the pool for a dark puff of debris
};
let modes = null;   // range / hold-out, built once the HUD and traffic exist
let raceCircuit = null; // Halstead International Raceway manager
let aiming = false, ads = 0, burst = 0, sinceShot = 9, swayPhase = 0, crouch = false;
let lastFiredAt = -1e9;   // officers advance when you have been quiet for a while
let lastHurtAt = -1e9;    // health regenerates to half once this is six seconds old
let healTick = 0;
let skidT = 0, exhaustT = 0;   // tyre-smoke and exhaust cadences
let farShotT = 25;        // distant gunfire cadence (ambient, night)
let farSirenT = 70;       // distant siren cadence (ambient, any hour)
let rainHeard = null;     // last rain amount handed to the audio
let rainForce = null;     // ?debug __rain(): force the weather on or off
let tokyoAmbT = 0, tokyoNodes = null, chimeT = 0;   // district-ambience poll cadence; the district's junctions; crossing-chime cadence
let clockRestored = false;
/* The title card's camera (game/titleShots.js): on while the card is up, over a
   dusk of its own. Your clock is put back, and the chase camera cut in, behind
   the same black the shots fade through. */
const veil = document.createElement('div'); veil.id = 'veil'; document.body.appendChild(veil);
let titleT = 0, titleOn = false, titleClock = null;
if (/[?&]debug\b/.test(location.search)) window.__title = (t) => { titleT = t; };
const titleUp = () => !started && !document.getElementById('hud').classList.contains('gone');
function titleCamera(dt, target) {
  if (!titleUp()) {
    if (!titleOn) return;
    titleOn = false;
    if (titleClock !== null) { clock.hour = titleClock; titleClock = null; }
    chase.snap(target);
    veil.style.transition = 'none'; veil.style.opacity = 1; void veil.offsetWidth; veil.style.transition = 'opacity .9s ease-out'; veil.style.opacity = 0;
    return;
  }
  titleOn = true;
  if (titleClock === null && clockRestored && !/[?&](time|hour|night|dusk)\b/.test(location.search)) { titleClock = clock.hour; clock.hour = TITLE_HOUR; }
  titleT += Math.min(dt, 0.05);
  const s = titleShot(titleT, target, hero.position.y);
  camera.position.set(s.x, s.y, s.z); camera.lookAt(s.ax, s.ay, s.az);
  if (camera.fov !== s.fov) { camera.fov = s.fov; camera.updateProjectionMatrix(); }
  veil.style.opacity = s.black.toFixed(3);
}
let idleT = 0, idleCam = false, idleCamShown = false;   // seconds since any input; the parked-car orbit camera; whether the HUD is currently faded for it
let lastDistrict = null, distT = 0, wantedWas = 0;   // wantedWas: the first star's dispatch call  // for the area toast and the dispatch call-out on a district change (polled twice a second)
let vigilante = null;     // { f: fugitive car, t: seconds left } while a patrol chase near you is yours to finish
let hurtPulse = 0;        // the red edge on the frame, decays each frame (grade.setHurt)
let armour = 0;           // body armour 0..1, bought at Ammu-Nation, soaks 60% of a hit until gone
/* The arsenal survives a reload of the page like cash and the garage do. */
function restoreArsenal(d) { if (d) { weapon.restore(d); grenades.count = d.grenades ?? grenades.count; armour = d.armour ?? 0; } else grenades.count = 0; }
try { restoreArsenal(JSON.parse(saves.getItem('hb.arsenal') || 'null')); } catch { /* private mode */ }
let arsenalSaveT = 0;
addEventListener('pagehide', () => { saveArsenal(); try { saves.setItem('hb.clock', (titleClock ?? clock.hour).toFixed(3)); } catch { /* private mode */ }  saves.leave(); });
addEventListener('storage', (e) => saves.heard(e.key));   // a tab opened after this one has the save now (core/saves.js)
let choosing = false, letMouse = null;            // the line at the top has buttons to press: the pointer is free (screenUp)
saveNotice(saves, document, undefined, (on) => { choosing = on; letMouse?.(on); });
let lastArsenalJson = '';
function saveArsenal() { try { const j = JSON.stringify({ ...weapon.serialize(), grenades: grenades.count, armour }); if (j !== lastArsenalJson) { lastArsenalJson = j; saves.setItem('hb.arsenal', j); } } catch { /* private mode */ } }
const _rayHit = new THREE.Vector3();
const _hand = new THREE.Vector3();   // the skinned hero's palm, when the rig is up
/* The gun you are actually holding.
   NOT parented to onFoot.group: that group is the blocky stand-in body, and
   onfoot.js hides it the moment the skinned character finishes loading, which
   would take the weapon with it. Scene-level and placed each frame from the
   player's own position and look direction instead, so it survives whichever
   body is on screen. Rebuilt only when the weapon changes -- four meshes over
   a session, not one a frame. */
let heldGun = null;
function refreshHeldGun() {
  if (heldGun) { scene.remove(heldGun); heldGun = null; }
  heldGun = buildWeaponMesh(weapon.kind);
  heldGun.visible = false;
  scene.add(heldGun);
}
function placeHeldGun() {
  if (!heldGun) return;
  if (closet.open || !onFoot?.active || onFoot.door || onFoot.vault || onFoot.swimming || onFoot.climb || onFoot.bike || onFoot.bus) { heldGun.visible = false; return; }
  /* onFoot.yaw is the BODY's facing (atan2 of its velocity, onfoot.js:109) and
     camYaw is where you are looking. Using camYaw put the weapon at world +X
     whenever you stood still, which is nowhere near the hand. */
  const yaw = onFoot.yaw ?? 0;
  const fx = Math.cos(yaw), fz = -Math.sin(yaw);
  const sx = Math.cos(yaw + Math.PI / 2), sz = -Math.sin(yaw + Math.PI / 2);
  // right hand: forward of the chest and out to the side, same convention as
  // the officer's stance in traffic.js
  const sw = swayFor(onFoot.speed ?? 0, swayPhase, ads > 0.5);
  const rl = weapon.reloading ? reloadPose(1 - weapon.reloadT / weapon.spec.reload) : { dy: 0, tilt: 0 };
  const lift = 0.22 * ads, inward = 0.12 * ads, drop = crouch ? 0.30 : 0;   // sights to the eye line, down when crouched
  /* Prefer the animated hand: when the skinned hero is up, the palm bone's
     world position is where the gun goes, so it walks, runs and jumps with the
     arm. The offsets below are the fallback for the blocky stand-in body. */
  if (onFoot.character?.ready && onFoot.character.handWorldPosition(_hand)) {
    heldGun.position.set(_hand.x + fx * 0.06 + sw.dx * 0.5, _hand.y + 0.02 + lift * 0.4 + sw.dy * 0.5 + rl.dy, _hand.z + fz * 0.06);
  } else {
    heldGun.position.set(
      onFoot.x + fx * (0.26 + 0.06 * ads) + sx * (0.20 - inward + sw.dx), (onFoot.y || 0) + 1.14 + lift + sw.dy + rl.dy - drop,
      onFoot.z + fz * (0.26 + 0.06 * ads) + sz * (0.20 - inward + sw.dx));
  }
  const me = onFoot.character?.human;
  if (me) {                                          // two hands on it: the body says where the weapon is
    me.grip(heldGun); heldGun.position.copy(me.hand.position); heldGun.quaternion.copy(me.hand.quaternion); heldGun.rotateZ(-rl.tilt * 0.6);
    heldGun.visible = held === 'gun' && me.hold > 0.05 && me.arms === 'gun'; return;
  }
  heldGun.rotation.set(sw.roll, yaw, -rl.tilt);
  heldGun.visible = held === 'gun';   // the one place that decides it
}
refreshHeldGun();                   // the pistol you start the game holding
const skids = new SkidMarks(scene);
const damageModel = new Damage(scene);

/**
 * Pull the trigger. On foot you shoot where you are looking; in the car it is
 * a drive-by along the same sightline, which is why free look and the gun were
 * always going to be the same feature.
 */
const _triggerDir = new THREE.Vector3();
const _triggerTargets = [];
const nadePress = new PressLatch();
/* Bare hands: game/fists.js says when a punch arrives, this says who is there and what it does to them. */
const fists = new Fists(), _fistAt = [], _fistMe = { x: 0, z: 0, yaw: 0, look: 0 };
const fistIo = {
  people() {
    const at = _fistAt, near = (x, z) => Math.abs(x - onFoot.x) < 3 && Math.abs(z - onFoot.z) < 3; at.length = 0;
    if (rail?.at) { rail.people?.targets(at, onFoot.y); return at; }
    if (crowd) for (const p of crowd.people) if (p.live && !p.down && near(p.x, p.z)) at.push({ x: p.x, z: p.z, who: p, ref: p, kind: 'person' });
    for (const v of traffic.police) if (v.live && v.deployed && !v.down && near(v.officer.position.x, v.officer.position.z)) at.push({ x: v.officer.position.x, z: v.officer.position.z, who: v.officer.position, ref: v, kind: 'officer' });
    if (robbery?.inside) for (const p of robbery.people) if (!p.down && !(p.c?.gone > 0) && near(p.x, p.z)) at.push({ x: p.x, z: p.z, who: p, ref: p, kind: 'clerk' });
    if (!at.length) for (const v of traffic.cars) if (v.live && Math.hypot(v.x - onFoot.x, v.z - onFoot.z) < 5) { const q = nearestOn({ x: v.x, z: v.z, yaw: v.yaw, hl: v.spec.L / 2, hw: v.spec.wMax }, onFoot.x, onFoot.z); at.push({ x: q.x, z: q.z, ref: v, kind: 'car' }); }
    return at;
  },
  play: (clip, rate) => onFoot.character?.punch?.(clip, rate),
  land({ kind, ref, x, z }, power) {
    let down = false;
    if (kind === 'person') {
      const how = rage?.strike(ref, power) ?? null; down = how === 'down';
      if (!how) { ref.down = 0.001; down = true; audio.thud?.(6); crowd.panic(onFoot.x, onFoot.z, 14); }      // no bodies to play it with (?figures, ?norage)
      /* A fight is nobody's business until a policeman sees it, or somebody is on the floor. */
      if (traffic.wanted < 1 && copSees()) { traffic.wanted = 1.2; traffic.cool = traffic.coldFor = 0; traffic.seenX = onFoot.x; traffic.seenZ = onFoot.z; hud.flash('ASSAULT · A PATROL SAW YOU'); }
      else if (down) traffic.reportCrime('person', 1);
      if (how === 'block') return;
    } else {
      audio.thud?.(power > 1 ? 9 : 6);
      if (kind === 'rail') { const law = ref.kind === 'police'; if (law) rail.people.hit(ref, 18 * power); else down = rail.people.struck(ref, power, onFoot.x, onFoot.z); if (law || down) { traffic.reportCrime(law ? 'police' : 'person', 3); rail.people.alarm(onFoot.x, onFoot.y, onFoot.z, 10); } }
      else if (kind === 'clerk') { down = robbery.struck(ref, power); if (down) traffic.reportCrime('person', 3); }
      else if (kind === 'officer') { if (traffic.officerHit?.(ref, 18 * power)) hud.flash('OFFICER DOWN'); traffic.reportCrime('police', 4); }
      else traffic.reportCrime('traffic', 1);
    }
    onFoot.kick(power > 1 ? 0.03 : 0.012);
    if (down || power > 1) weapon.bloodAt?.(x, 1.2, z, Math.cos(onFoot.yaw), -Math.sin(onFoot.yaw));
  },
};
/** Is there a cruiser or an officer near enough, with nothing in between, to have seen that? */
function copSees() {
  const near = world.nearbyBuildings?.(onFoot.x, onFoot.z) ?? [], y = (onFoot.y || 0) + 1.3;
  return traffic.police.some((c) => c.live && !c.down && c.vhp !== 0 && Math.hypot(c.x - onFoot.x, c.z - onFoot.z) < 50 && hasLineOfSight(c.x, y, c.z, onFoot.x, y, onFoot.z, near));
}
/** Bare hands, once a frame, before your feet move: `block` is the right button, L2 or BLOCK. */
function throwHands(dt, block) {
  const M = onFoot.motion;
  if (held !== 'fists' || onFoot.door || onFoot.vault || onFoot.swimming || onFoot.climb || onFoot.sit || onFoot.bike || onFoot.bus || hands.busy || dying > 0 || wastedAnim) { if (fists.up) fists.reset(); M.fists = M.block = false; return; }
  const me = _fistMe; me.x = onFoot.x; me.z = onFoot.z; me.yaw = onFoot.yaw ?? 0; me.look = onFoot.camYaw;
  const go = fists.update(dt, me, block, fistIo);
  if (go) onFoot.push = go;
  M.fists = fists.up; M.block = fists.blocking;
}
function pullTrigger() {
  if (!started || flying || photo.on || onFoot.door || onFoot.vault || onFoot.swimming || onFoot.climb || onFoot.bike || onFoot.bus || closet.open) return;
  if (held === 'fists' && onFoot.active) {
    if (nadePress.pull()) fists.press();             // one press, one punch: game/fists.js has the arms, throwHands() above the rest
    return;
  }
  if (held === 'grenade') {
    if (!nadePress.pull()) return;
    if (!grenades.ready) { hud.flash(grenades.count ? 'ARM IN THE AIR' : 'NO GRENADES'); return; }
    camera.getWorldDirection(_triggerDir);
    const gx = onFoot.active ? onFoot.x : car.x, gz = onFoot.active ? onFoot.z : car.z, gy = (onFoot.active ? (onFoot.y || 0) + 1.5 : 1.2);
    audio.pin?.(); audio.throwArc?.();
    grenades.throw(gx + _triggerDir.x * 0.6, gy, gz + _triggerDir.z * 0.6, _triggerDir.x, _triggerDir.y, _triggerDir.z);
    if (onFoot.active) onFoot.character?.flinch?.();   // the throw clip we do not have, borrowed from the hit
    return;
  }
  if (!weapon.ready) return;
  camera.getWorldDirection(_triggerDir);
  const off = onFoot.active ? onFoot.shoulder ?? 0 : 0;          // the lens is over the shoulder: the round goes where the crosshair is
  const ox = onFoot.active ? onFoot.x + Math.sin(onFoot.camYaw) * off : car.x;
  const oz = onFoot.active ? onFoot.z + Math.cos(onFoot.camYaw) * off : car.z;
  const oy = onFoot.active ? ((onFoot.y || 0) + 1.35) : 1.0;
  if (onFoot.active) onFoot.character?.human?.kick(0.1);

  _triggerTargets.length = 0;
  if (crowd) {
    for (const p of crowd.people) {
      if (p.live && !p.down) _triggerTargets.push({ x: p.x, z: p.z, y: 0.95, r: 0.55, kind: 'person', ref: p });
    }
  }
  for (const v of traffic.cars) if (v.live) _triggerTargets.push({ x: v.x, z: v.z, y: 0.8, r: 1.25, kind: 'car', ref: v });
  for (const v of traffic.police) {
    if (!v.live) continue;
    _triggerTargets.push({ x: v.x, z: v.z, y: 0.8, r: 1.35, kind: 'police', ref: v });
    // an officer out of the car is his own target: chest height, crouched is lower and smaller
    if (v.deployed && v.officer?.visible && !v.down) {
      const crouched = v.pose === 'crouch';
      _triggerTargets.push({ x: v.officer.position.x, z: v.officer.position.z, y: v.officer.position.y + (crouched ? 0.75 : 1.15), r: crouched ? 0.34 : 0.42, kind: 'officer', ref: v });
      // the head is its own, smaller target: three times the damage, so a marksman's shot is a marksman's shot
      _triggerTargets.push({ x: v.officer.position.x, z: v.officer.position.z, y: v.officer.position.y + (crouched ? 1.22 : 1.62), r: 0.13, kind: 'officer', head: true, ref: v });
    }
  }

  /* A tower stops a bullet. Find the first building face along the sightline
     and drop every target beyond it, then let the weapon pick among the rest.
     The miss lands a decal on that face, or on the ground if the shot dips. */
  const dx = _triggerDir.x, dy = _triggerDir.y, dz = _triggerDir.z;
  const wall = districtRef && world.nearbyBuildings && !rail?.at
    ? firstBuildingHit(ox, oy, oz, dx, dy, dz, world.nearbyBuildings(ox, oz), weapon.spec.range)
    : Infinity;
  // a parked car in the way is a wall too: nearest sphere along the ray
  let carT = Infinity;
  if (world.nearbyParked && !rail?.at) {
    for (const s of world.nearbyParked(ox, oz)) {
      if (s.tag !== 'parked') continue;
      const px = s.x - ox, py = 0.8 - oy, pz = s.z - oz, along = px * dx + py * dy + pz * dz;
      if (along < 1 || along > carT) continue;
      const cx = px - dx * along, cy = py - dy * along, cz = pz - dz * along;
      if (Math.hypot(cx, cy, cz) < (s.radius ?? 1) + 0.25) carT = along;
    }
  }
  const wall2 = Math.min(wall, carT);
  if (carT < wall && carT < 60) { const look = onFoot.active ? onFoot.camYaw : car.yaw; audio.alarm?.(-Math.sin(Math.atan2(-dz, dx) - look), carT / 60); }   // a round into a parked car sets its alarm off
  if (wall2 < Infinity) {
    for (let i = _triggerTargets.length - 1; i >= 0; i--) {
      const t = _triggerTargets[i];
      const along = (t.x - ox) * dx + ((t.y ?? 0.9) - oy) * dy + (t.z - oz) * dz;
      if (along > wall2) _triggerTargets.splice(i, 1);
    }
  }
  modes?.targets(_triggerTargets);
  roadblock?.targets?.(_triggerTargets);
  robbery?.targets(_triggerTargets);
  if (rail?.at) { _triggerTargets.length = 0; for (const v of traffic.police) if (v.live && v.deployed && !v.down && traffic.entry?.together(v)) _triggerTargets.push({ x: v.officer.position.x, z: v.officer.position.z, y: v.officer.position.y + 1.15, r: 0.42, kind: 'officer', ref: v }); rail.people?.targets(_triggerTargets, onFoot.y); }   // up here the street is out of reach
  traffic.markTargets?.(_triggerTargets);
  // a pad gets GTA's soft lock; a mouse does not need it and would resent it
  if (padConnected()) aimAssist(_triggerDir, ox, oy, oz, _triggerTargets, ads > 0.5 ? 0.05 : 0.08, 0.55);   // padConnected is a function (input.js)
  let ax = dx, ay = dy, az = dz;
  if (kit && onFoot.active) {              // a round from a thumb bends to the officer or board it nearly points at; a bystander never draws one
    const d = aimAssist(_triggerDir, ox, oy, oz, _triggerTargets.filter(kit.aim.fair), ads > 0.5 ? 0.045 : 0.075, 0.6);
    ax = d.x; ay = d.y; az = d.z;
  }
  weapon.spreadMul = (1 - ads * (1 - (ADS[weapon.kind]?.spread ?? 0.4))) * (onFoot.active ? movementSpread(onFoot.speed ?? 0, crouch) : 1.3);   // sights, feet and crouch shape THIS shot's cone; heat is untouched
  const hit = weapon.fire(ox, oy, oz, ax, ay, az, _triggerTargets);
  if (hit === null && !weapon.ready && weapon.ammo === 0) { const t = performance.now(); if (t - dryAt > 900) audio.dryFire?.(); dryAt = t; return; }   // dry: reload started, no shot; one click however long it is held
  // recoil: a learnable path, indexed by shots in this burst; gentler on the sights
  const rc = recoilFor(weapon.kind, burst++);
  sinceShot = 0;
  lastFiredAt = performance.now();
  if (onFoot.active) { onFoot.kick(rc.pitch * (1 - ads * 0.4)); onFoot.camYaw -= rc.yaw * (1 - ads * 0.4); }
  else chase.shake += weapon.spec.shake * 0.02;
  modes?.onShot(hit, hit ? oy + dy * ((hit.x - ox) * dx + (hit.z - oz) * dz) : 0);
  if (hit?.kind === 'clerk') { robbery.hit(hit.ref); traffic.reportCrime('person', 9); }
  if (hit && (hit.kind === 'person' || hit.kind === 'officer' || hit.kind === 'clerk' || hit.kind === 'rail')) {
    // where the round met the body, along the ray
    const along = (hit.x - ox) * dx + ((hit.y ?? 0.9) - oy) * dy + (hit.z - oz) * dz;
    weapon.bloodAt(ox + dx * along, oy + dy * along, oz + dz * along, dx, dz);
  }
  if (hit) { crosshair.hit(hit.kind === 'person'); if (hit.kind !== 'target' && hit.kind !== 'car') audio.hitmark?.(!!hit.head); }   // the marker you hear
  if (hit && (hit.kind === 'officer' || hit.kind === 'target')) focus.charge(hit.kind === 'target' ? FOCUS_HIT.target : hit.head ? FOCUS_HIT.head : FOCUS_HIT.body);   // marksmanship fills the Focus bar; civilians never do
  else {
    let t = wall2;
    if (t === Infinity && dy < -1e-4 && !rail?.at) t = Math.min(weapon.spec.range, (oy - groundHeightAt(ox, oz)) / -dy);
    if (t < Infinity) {
      _rayHit.set(ox + dx * t, oy + dy * t, oz + dz * t);
      const onGround = wall2 === Infinity;
      decals.stamp(_rayHit.x, _rayHit.y, _rayHit.z, onGround ? 0 : -dx, onGround ? 1 : 0, onGround ? 0 : -dz, weapon.kind === 'shotgun' ? 1.8 : 1);
      // a round into a bin, a cone or a meter knocks it over: Debris.breakNear was written as the bullet hook
      debris?.breakNear?.(_rayHit.x, _rayHit.z, weapon.kind === 'shotgun' ? 1.1 : 0.6, car, 9);
    }
  }
  rail?.people?.alarm(ox, oy, oz, 24);
  crowd?.panic(ox, oz, 24);                     // gunfire scatters the street
  for (const v of traffic.cars) {              // and drivers put their foot down
    if (!v.live || Math.hypot(v.x - ox, v.z - oz) > 45) continue;
    v.baseCruise ??= v.cruise; v.cruise = Math.max(v.cruise, v.baseCruise * 1.6); v.fleeT = 8;
  }
  audio.gunshot(1, weapon.kind);
  puffs.puff(weapon.flash.position.x, weapon.flash.position.y, weapon.flash.position.z, { r: 0.22, g: 0.21, b: 0.20, life: 0.55, vy: 0.5, vx: dx * 1.5, vz: dz * 1.5 });   // a wisp off the muzzle
  // firing at all is a crime; hitting something is a worse one
  if (hit?.kind === 'rail') traffic.reportCrime(rail.people.hit(hit.ref, weapon.spec.damage), 9);
  else if (hit?.kind !== 'target' && modes?.active !== 'range') traffic.reportCrime(hit ? (hit.kind === 'person' ? 'person' : (hit.kind === 'police' || hit.kind === 'officer') ? 'police' : 'traffic') : 'traffic',
                      hit ? 9 : 1);
  // one path per officer hit: hitAny returns false on a non-downing hit, and the old `hitAny || hitPost` then took the same hp again through hitPost
  if (hit && hit.kind === 'officer') { const dmg = weapon.spec.damage * (hit.head ? 3 : 1); if (hit.head) hud.flash('HEADSHOT'); const downed = (hit.ref.mesh || hit.ref.roof) ? traffic.hitAny?.(hit.ref, dmg) : roadblock?.hitPost?.(hit.ref, dmg); if (downed) { focus.charge(FOCUS_HIT.down); modes?.onOfficerDown(); hud.flash(modes?.active === 'holdout' ? 'OFFICER DOWN · +50' : 'OFFICER DOWN'); } crosshair.hit(hit.ref.down > 0); }
  if (hit && hit.kind === 'person') { hit.ref.down = 0.001; hit.ref.dead = true;   /* a shot pedestrian stays down (crowd.js clears the body later) */ bloodDecals.stamp(hit.ref.x, groundHeightAt(hit.ref.x, hit.ref.z) + 0.01, hit.ref.z, 0, 1, 0, 0.8 + Math.random() * 0.5); }
  if (hit && (hit.kind === 'car' || hit.kind === 'police')) {   // vehicles only: boards, marksmen and posts have no .mesh
    hit.ref.speed *= 0.55;
    hit.ref.mesh?.material?.color?.offsetHSL(0, -0.05, -0.04);
    /* A vehicle takes eight rounds (a shotgun's pellets count once). Then the
       engine is done: cruise 0, so a cruiser rolls to a stop where it is and
       its officers have to come out on foot. spawnGraph resets it on respawn. */
    damageVehicle(hit.ref, 1, hit.kind === 'police');
  }
}
const _obsBuffer = [];
/* Distance-to-BAY test for the surf bed. The first cut called
   districtRef.nearShore(), which does not exist on District -- it would have
   returned undefined, gone falsy, and left the beach silent with nothing to
   show for it. Walks the bay polyline, same shape as nearRiver below. */
let _bayPts = null;
function nearBay(x, z, r = 150) {
  if (!_bayPts) {
    _bayPts = districtRef?.data?.water?.bay ?? [];
    if (!_bayPts.length) return false;
  }
  const r2 = r * r;
  for (let i = 1; i < _bayPts.length; i++) {
    const [ax, az] = _bayPts[i - 1], [bx, bz] = _bayPts[i];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ox = x - (ax + t * dx), oz = z - (az + t * dz);
    if (ox * ox + oz * oz < r2) return true;
  }
  return false;
}

/* Distance-to-river test for the ambience bed. Cheap: the polyline is 99 points
   and this runs once a frame, so it walks it rather than building a grid. */
let _riverPts = null;
function nearRiver(x, z, r = 130) {
  if (!_riverPts) {
    _riverPts = districtRef?.data?.water?.river?.points ?? [];
    if (!_riverPts.length) return false;
  }
  const r2 = r * r;
  for (let i = 1; i < _riverPts.length; i++) {
    const [ax, az] = _riverPts[i - 1], [bx, bz] = _riverPts[i];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ox = x - (ax + t * dx), oz = z - (az + t * dz);
    if (ox * ox + oz * oz < r2) return true;
  }
  return false;
}

function getObstacles(x, z) {
  _obsBuffer.length = 0;
  if (world.nearbyParked) world.nearbyParked(x, z, _obsBuffer);
  if (traffic.bodies) traffic.bodies(_obsBuffer);
  return _obsBuffer;
}
const walkSolid = makeSolver(
  (x, z) => (world.nearbyBuildings ? world.nearbyBuildings(x, z) : null),
  getObstacles,
);

/* The same for your feet, with your own car in it: it is there to be walked round
   now that it shows. Not while a door sequence plays, and not from a deck above. */
const _ownBody = { x: 0, z: 0, yaw: 0, offsets: [-1.45, 0, 1.45], radius: 0.98, reach: 2.9, tag: 'own' };
const footSolid = makeSolver(
  (x, z) => { const b = world.nearbyBuildings?.(x, z); return b && world.things ? world.things.near(x, z, 3, b.slice()) : b; },      // and benches, fences, bins (world/footThings.js)
  (x, z) => {
    const out = getObstacles(x, z);
    if (!onFoot.door && Math.abs((onFoot.y || 0) - (car.y - 0.62)) < 1.5) { _ownBody.x = car.x; _ownBody.z = car.z; _ownBody.yaw = car.yaw; out.push(_ownBody); }
    bikes?.park.solids(x, z, out);
    crowd?.bodiesNear?.(x, z, out);
    return out;
  },
);

/** Supply OnFoot's safe-exit chooser with the live collision world. */
function exitCarOnFoot(vehicle = car) {
  return onFoot.exit(
    vehicle,
    (x, z, y) => Math.max(world.district?.elevationAt?.(x, z, y) ?? 0, groundHeightAt(x, z, y)),
    walkSolid,
    (x, z) => !world.district?.inWater?.(x, z),
  );
}

/**
 * Get out, or get in.
 *
 * Getting in is the whole point: whatever you walk up to becomes the car you
 * are driving. The hero mesh is the only fully-detailed vehicle in the game,
 * so a jack moves the PLAYER into the target's place and repaints the hero to
 * match, rather than promoting a traffic car's simpler body to hero status.
 */
/**
 * Flying. Deliberately arcade: collective on Space/Shift, cyclic on W/S, yaw
 * on A/D. A real helicopter model would be a project of its own and would
 * make the one machine in the city nobody can fly.
 */
let flying = null;          // the helicopter you are in, or null
function flightUpdate(c, dt) {
  const h = flying;
  h.yawA = (h.yawA ?? 0) + ((c.steer || 0) * 1.5 - (h.yawA ?? 0)) * Math.min(1, dt * 3);
  h.heading = (h.heading ?? 0) + h.yawA * dt;

  const push = (c.throttle || 0) - (c.brake || 0);
  const climb = (c.handbrake ? 1 : 0) - (c.hold ? 1 : 0);
  h.vel.y += (climb * 9 - 2.2 - h.vel.y * 0.9) * dt;
  const want = 34 * push;
  h.vel.x += (Math.cos(h.heading) * want - h.vel.x) * Math.min(1, dt * 1.1);
  h.vel.z += (-Math.sin(h.heading) * want - h.vel.z) * Math.min(1, dt * 1.1);

  h.pos.x += h.vel.x * dt;
  h.pos.y = Math.max(1.15, h.pos.y + h.vel.y * dt);
  h.pos.z += h.vel.z * dt;
  if (h.pos.y <= 1.16) h.vel.y = Math.max(0, h.vel.y);

  h.group.position.copy(h.pos);
  h.group.rotation.set(0, h.heading, 0);
  h.group.rotateZ(-h.yawA * 0.3);
  h.group.rotateX(-Math.min(0.3, Math.abs(push) * 0.28) * Math.sign(push || 1));
  h.rotor.rotation.y += dt * 34;
  h.tail.rotation.x += dt * 52;

  // the car rides along underneath so the world keeps streaming around us
  car.x = h.pos.x; car.z = h.pos.z; car.vx = 0; car.vz = 0;

  const back = 15, up = 5.5;
  camera.position.set(
    h.pos.x - Math.cos(h.heading) * back,
    h.pos.y + up,
    h.pos.z + Math.sin(h.heading) * back,
  );
  camera.lookAt(h.pos.x + Math.cos(h.heading) * 12, h.pos.y - 1, h.pos.z - Math.sin(h.heading) * 12);
}

let controlsLockedUntil = 0;

/* Getting into a car: game/takeCar.js walks you to the door, opens it and swaps
   the bodies in one frame. What is told here is who gets hurt and who saw it. */
let _takeCar = null;
function takeCar() {
  if (garage && !garage.eye) garage.eye = { get x() { return camera.position.x; }, get z() { return camera.position.z; } };   // how near the cars you left are drawn goes by the lens, not by the car you are in
  return _takeCar ??= new TakeCar({
    onFoot, car, hero, garage, damage: damageModel, audio, world, solid: footSolid,
    rage: () => rage, flash: (t) => hud.flash(t), dead: () => dying > 0 || !!wastedAnim,
    lock: (ms) => { controlsLockedUntil = Math.max(controlsLockedUntil, performance.now() + ms); },
    place: (x, z, yaw) => { resetCar(car); car.x = x; car.z = z; car.yaw = yaw; car.y = 0.62 + Math.max(world.district?.elevationAt?.(x, z, onFoot.y) ?? 0, groundHeightAt(x, z, onFoot.y)); hero.visible = true; },
  });
}
const noBus = () => hud.flash('A BUS? NOT WITHOUT A BUS LICENCE');

/**
 * The carjack. The driver comes out when the door is open; one in three does not
 * run but squares up: a hit lands on you half a second later and he legs it at
 * 1.1 s. Police always fight.
 */
function carjackSequence(best) {
  if (best.style === 'bus' && busRide?.use()) return;
  if (!KENNEY_CARS[best.style] || KENNEY_CARS[best.style] === 'l-bus') { noBus(); return; }
  const fights = !best.empty && (best.hunt || Math.random() < 0.3);      // its driver may be out shouting at you already
  takeCar().traffic(best, { out: (empty) => {
    if (crowd && !empty) {
      crowd.eject(best.x, best.z, best.yaw);
      if (fights) {
        const p = crowd.people.find((q) => q.live && q.speed === 2.6 && Math.hypot(q.x - best.x, q.z - best.z) < 3);
        if (p) { p.speed = 0; p.yaw = Math.atan2(-(onFoot.z - p.z), onFoot.x - p.x); p.fighting = true; }
      }
    }
    if (traffic.wanted > 0 && !traffic.hot) traffic.coldFor = Math.max(traffic.coldFor || 0, 6);   // new wheels: the description they were working from is stale, the trail goes colder
    /* The wanted system only cares if somebody SAW it. A carjack in front of a
       pavement full of people is a crime; the same carjack on an empty street
       at the edge of the docks is just a car changing hands. Police are their
       own witnesses. */
    if (best.hunt || witnesses(best.x, best.z) > 0) traffic.reportCrime(best.hunt ? 'police' : 'traffic', 6);
    if (!fights) return;
    setTimeout(() => {
      if (dying > 0 || wastedAnim) return;
      health = Math.max(0, health - 0.12);
      hud.setHealth(health);
      chase.shake = 0.7;
      hud.flash(best.hunt ? 'THE OFFICER FOUGHT BACK' : 'THE DRIVER FOUGHT BACK');
      if (health <= 0) onDeath();
    }, 500);
    setTimeout(() => {
      const p = crowd?.people.find((q) => q.fighting);
      if (p) { p.fighting = false; p.speed = 2.6; p.yaw += Math.PI; }
    }, 1100);
  } });
}

/**
 * Breaking into a parked car: your fist through the driver's window, an arm in to
 * the handle. Witnesses count here too: glass in front of a crowd is a crime, in
 * an empty street it is a Tuesday.
 */
function breakInSequence(bay) {
  if (!KENNEY_CARS[bay.body] || KENNEY_CARS[bay.body] === 'l-bus') { noBus(); return; }
  takeCar().parked(bay, assets.geo.stunt[bay.body]?.spec ?? BODY_TYPES[bay.body] ?? BODY_TYPES.sedan, { broke: (x, z) => {
    debris.shatter(x, 1.05 + (onFoot.y || 0), z);
    if (witnesses(bay.x, bay.z) > 0) traffic.reportCrime('traffic', 3);
  } });
}

/** How many people can see this spot. The wanted system only cares if someone did. */
function witnesses(x, z, radius = 26) {
  if (!crowd) return 0;
  let n = 0;
  for (const p of crowd.people) {
    if (!p.live || p.down) continue;
    if (Math.hypot(p.x - x, p.z - z) < radius) n++;
  }
  return n;
}

/** Swing the driver's door: open, then close after `hold` seconds. */
function driverDoor(hold = 0.9) {
  const d = hero.userData.doors?.doorFL;
  if (!d) return;
  d.target = d.open;
  audio.doorOpen?.();
  clearTimeout(d.timer);
  d.timer = setTimeout(() => {
    d.target = 0;
    audio.doorShut?.();
  }, hold * 1000);
}

/* F at speed: the brakes go on and you get out when the car stands. 1 while the
   throttle you were holding is still down, 2 once it is up: then W calls it off. */
let pullUp = 0;
function useVehicle() {
  if (film || onFoot.door || onFoot.script || onFoot.vault || onFoot.swimming || onFoot.climb) return;
  if (!started) { started = true; hud.dismiss(); }
  if (activeVehicle && activeVehicle !== carVehicle) {
    if (activeVehicle.type === 'helicopter' && activeVehicle.altitudeAboveGround > 3.5 && !activeVehicle.landed) {
      hud.flash('TOO HIGH TO EXIT — DESCEND WITH SHIFT OR S TO LAND SAFELY');
      return;
    }
    // Step out of helicopter or tank
    const prev = activeVehicle;
    prev.exit();
    activeVehicle = carVehicle;
    window._activeVehicle = activeVehicle;
    car.type = 'car';
    hero.visible = false;
    const exitOffset = prev.type === 'helicopter' ? 2.6 : 3.2;
    const cy = Math.cos(prev.yaw || 0), sy = Math.sin(prev.yaw || 0);
    onFoot.exit({
      x: prev.x - sy * exitOffset,
      z: prev.z - cy * exitOffset,
      yaw: prev.yaw || 0,
    }, (x, z) => Math.max(world.district?.elevationAt?.(x, z) ?? 0, groundHeightAt(x, z)), walkSolid);   // not into the wall you landed beside
    hud.flash('EXITED VEHICLE');
    return;
  }
  if (onFoot.active) {
    // 1. Check nearby dispatched vehicles (heli, tank)
    if (dispatch?.dispatchedVehicles?.length) {
      for (const v of dispatch.dispatchedVehicles) {
        const reach = v.type === 'helicopter' ? 8.5 : 5.5;
        const d = Math.hypot(v.x - onFoot.x, v.z - onFoot.z);
        if (d < reach) {
          onFoot.enter();
          v.enter(hero);
          activeVehicle = v;
          window._activeVehicle = activeVehicle;
          car.type = v.type;
          hero.visible = false;
          car.throttle = 0; car.brake = 1; car.hand = 1; car.vx = 0; car.vz = 0;
          if (v.type === 'helicopter') {
            hud.flash(FLIGHT_HELP);
          } else if (v.type === 'tank') {
            hud.flash('HEAVY ARMOR — W/S drive, A/D pivot steer, MOUSE AIM cannon');
          }
          return;
        }
      }
    }
    // 2. Check landed police air support helicopter
    if (heli && heli.landed && Math.hypot(heli.pos.x - onFoot.x, heli.pos.z - onFoot.z) < 9) {
      onFoot.enter();
      heli.board();
      const playerHeli = new HelicopterVehicle(scene, world, {
        x: heli.pos.x,
        y: heli.pos.y,
        z: heli.pos.z,
        yaw: heli.group.rotation.y,
        running: true,
      });
      dispatch?.dispatchedVehicles.push(playerHeli);
      playerHeli.enter(hero);
      activeVehicle = playerHeli;
      window._activeVehicle = activeVehicle;
      car.type = 'helicopter';
      hero.visible = false;
      car.throttle = 0; car.brake = 1; car.hand = 1; car.vx = 0; car.vz = 0;
      hud.flash(FLIGHT_HELP);
      return;
    }
    // 3. Nearest vehicle within reach: your own car, or somebody else's
    const reach = 4.2;
    let best = null, bestD = reach;
    const dOwn = Math.hypot(car.x - onFoot.x, car.z - onFoot.z);
    if (dOwn < bestD) { best = 'own'; bestD = dOwn; }
    for (const list of [traffic.cars, traffic.police]) {
      for (const v of list) {
        if (!v.live) continue;
        const d = Math.hypot(v.x - onFoot.x, v.z - onFoot.z);
        if (d < bestD) { best = v; bestD = d; }
      }
    }
    if (performance.now() < controlsLockedUntil) return;   // one beat at a time
    const mine = garage?.left?.near(onFoot.x, onFoot.z, bestD, onFoot.y);      // one you left standing is still yours
    if (mine) { takeCar().left(mine.car); return; }
    /* No occupied car in reach: a PARKED one will do, but it is locked. You
       break the window to get in -- the Punch clip finally earns its place --
       and the glass goes, and then the car is yours the same way. */
    if (!best && world.nearbyParked) {
      let bay = null, bd = reach;
      for (const s of world.nearbyParked(onFoot.x, onFoot.z)) {
        if (s.tag !== 'parked' || s.index === undefined) continue;
        const d = Math.hypot(s.x - onFoot.x, s.z - onFoot.z);
        if (d < bd) { bd = d; bay = s; }
      }
      if (bay) { breakInSequence(bay); return; }
    }
    if (!best) return;
    if (best !== 'own') { carjackSequence(best); return; }
    hero.visible = true;
    takeCar().own();
  } else {
    if (Math.abs(car.fwdSpeed) > 4) { pullUp = 1; hud.flash('PULLING OVER'); return; }          // not at speed: brake first, then out (frameBody)
    // Check if parked right next to a dispatched helicopter or tank
    if (dispatch?.dispatchedVehicles?.length) {
      for (const v of dispatch.dispatchedVehicles) {
        const reach = v.type === 'helicopter' ? 9.0 : 6.5;
        const d = Math.hypot(v.x - car.x, v.z - car.z);
        if (d < reach) {
          activeVehicle = v;
          window._activeVehicle = activeVehicle;
          car.type = v.type;
          v.enter(hero);
          hero.visible = false;
          car.throttle = 0; car.brake = 1; car.hand = 1; car.vx = 0; car.vz = 0;
          if (v.type === 'helicopter') {
            hud.flash(FLIGHT_HELP);
          } else if (v.type === 'tank') {
            hud.flash('HEAVY ARMOR — W/S drive, A/D pivot steer, MOUSE AIM cannon');
          }
          return;
        }
      }
    }
    driverDoor(1.4);                       // step out; it swings shut behind you
    if (!exitCarOnFoot()) {
      hud.flash('NO SAFE PLACE TO EXIT');
      return;
    }
    onFoot.doorMotion(car,false);
    hero.visible = true;
    car.throttle = 0; car.brake = 1; car.hand = 1;
  }
}
const city = world;                       // legacy alias, same object

/* The authored asset catalogue, loaded alongside the district.
   Failing to load it is survivable -- the city falls back to the procedural
   props -- so this resolves to null rather than rejecting. */
const catalogueReady = new Catalogue().load(renderer)
  .then((c) => {
    console.info(`catalogue: ${c.assets.size} assets, ${c.materials.size} materials`);
    window._catalogue = c;   // F3 'emit slice' reads emitWorstMs
    return c;
  })
  .catch((e) => { console.warn('catalogue unavailable:', e.message); return null; });

Promise.all([districtReady, catalogueReady, moduleReady, kitReady]).then(async ([district, catalogue]) => {
  registerRaceTrackPhysics(district);
  useDistrict(district);                  // roadDepth() now answers from the file
  if (!RACE_MODE && !new URLSearchParams(location.search).has('norail')) {
    const route = railRoute(district);
    district.railHoles = [...railHoles(district), ...(route ? [trenchHole(route)] : [])];   // the metro's stairs and its cutting: out of the pavement slab and the ground (districtWorld.js, water.js)
    if (route && district.wall) { district.railEnd = sandsPoly(route); district.railSands = route.sands; district.wall = makePlayArea([COMPACT_POLY, RACEWAY_POLY, district.railEnd]); }   // the terminus is a third island you may stand on
  }
  traffic.useGraph(district);
  useGraphForRoutes(district);             // and the fleet drives the real streets
  hud.useDistrict(district);              // minimap draws real streets, not a lattice
  navigation = new Navigation(district);
  hud.useNavigation(navigation);
  /* PRE-WARM THE CATALOGUE (2026-09-14).
     Every asset is fetched and parsed HERE, behind the boot screen, instead of
     on the frame a chunk first asks for it. The whole library is small -- 141
     assets / 337 GLB files including LODs, 12.99 MB on disk -- and fetchAsset
     already caches per record and de-dupes concurrent callers, so this is a
     cache fill and nothing downstream changes.

     A BOUNDED POOL, not Promise.all over 337 urls. The fetch is cheap; the
     PARSE is not, and it is main-thread: firing all of them at once lands 337
     GLTFLoader parses back to back, which blocks the very frame loop that
     paints the progress bar, so the screen freezes and then jumps. A small
     pool leaves gaps for rAF and keeps the bar moving.

     Deliberately BEFORE `new DistrictWorld`, so the initial 5x5 ring builds
     from a warm cache instead of racing the network. The streaming ring itself
     is untouched -- this removes pop-in, not the 2 ms slicing that holds 60 fps.

     `?nowarm` skips it and restores the old lazy behaviour. */
  catalogueRef = catalogue;
  if (catalogue && !new URLSearchParams(location.search).has('nowarm')) {
    const allNames = [...catalogue.assets.keys()];
    /* catalogue.js spawnEssential: `hero` and `corvette` are gone from the old
       regex -- no manifest key holds 'corvette', and 'hero' matched only
       characters/hero, which nothing placed (removed 2026-12-22). Character-tagged assets never warm. */
    const isSpawnEssential = (k) => spawnEssential(k, catalogue.assets.get(k)?.def);
    const tier1Names = allNames.filter(isSpawnEssential);

    const t0 = performance.now();
    let done = 0, next = 0;
    const POOL = 16;   // fetch overlaps; the parse is main-thread and serialises anyway
    const worker = async () => {
      while (next < tier1Names.length) {
        const i = next++;
        try { await catalogue.fetchLevel(tier1Names[i], 1); } catch { /* fetchAsset already warns and caches an empty */ }
        done++;
        if (done % 4 === 0 || done === tier1Names.length) {
          setBootProgress(45 + Math.round((done / tier1Names.length) * 22), `Loading essentials… ${done}/${tier1Names.length}`);
          await new Promise((r) => requestAnimationFrame(r));   // let the bar actually paint
        }
      }
    };
    /* Boot in ~5 s (2026-09-24): the essentials get a fixed window, then the
       game starts and the rest lands on demand (fetchAsset caches, the chunk
       emit awaits the same promise). A phone gets the shorter window. */
    await Promise.race([Promise.all(Array.from({ length: POOL }, worker)), new Promise((r) => setTimeout(r, TOUCH ? 2000 : 3000))]);
    console.info(`catalogue tier 1 fast-warm: ${tier1Names.length} assets in ${Math.round(performance.now() - t0)} ms`);

    // Tier 2 background streaming disabled: on-demand chunk loading via InstanceBatch.emit
    // loads props as needed without saturating the main thread with 105+ GLB parses during gameplay.
    window._startBackgroundAssetStream = null;

    /* And the textures. Do not block boot indefinitely on textures: give them up to 1.5s max */
    if (catalogue.texturesReady) {
      setBootProgress(68, 'Preparing graphics…');
      await Promise.race([catalogue.texturesReady, new Promise((r) => setTimeout(r, TOUCH ? 800 : 1500))]);
    }
  }

  /* ULTRA 4K: hold the loading screen until its maps are in (they cannot be
     swapped under a running game); a late one falls back to the ordinary PNG. */
  if (ULTRA) warmArtMaterials();
  if (ULTRA) await ultraReady((done, all) => setBootProgress(69, `Loading 4K textures (about 150 MB the first time)… ${done}/${all}`));

  setBootProgress(70, 'Building the streets…');
  /* `lite` in DistrictWorld means exactly "radius 1 + propRadius 1" (districtWorld.js:189-192, its only
     three reads) and it overrides `radius`, so the preset's streamRadius drives it: 1 -> the 3x3 ring LITE
     runs today, 2 -> the 5x5 FULL ring. Boot-time: the ring is built once and streamed, never re-sized. */
  /* Compact city: build only the cells within 128 m of where a body may stand
     (the city and the raceway island, district.wall); photo mode lifts it. */
  world = new DistrictWorld(scene, assets, district, {
    pack: cityPack, renderer,
    cityInstances: renderer.backend.isWebGPUBackend && !new URLSearchParams(location.search).has('legacyinstances') && installCityInstances(),
    day: DAY, catalogue, lite: Q.streamRadius < 2, radius: Q.streamRadius, only: RACE_MODE ? isRacewayArea : null,
    keep: district.wall ? (x, z) => district.wall.probe(x, z).d < 128 || !!rail?.nearLine(x, z, 140) : null,
    liftClip: () => !!photo?.on,
  });
  if (district.play) console.info(`map: COMPACT (${district.graph.nodes.length} of ${district.fullGraph.nodes.length} nodes, ${world.keptCells?.size ?? 0} chunk cells, ${district.places.length} places) · ?fullmap for the whole bay`);
  /* Retire the legacy 130 m grid HERE, at the swap, and not a page earlier.
     It used to be cleared before the catalogue pre-warm, whose awaits let the
     frame loop keep ticking world.update() on the City for a few seconds --
     and it rebuilt all 25 cells around the origin, which nothing removed
     again: 683 direct draws / 409k tris / 331k shadow-caster tris a frame in
     BOTH modes, 2.7 km from the car (census 2026-09-22). */
  for (const g of city.cells.values()) { scene.remove(g); releaseCell(g); }
  city.cells.clear();
  window._world = world;
  world.camera = camera;                  // chunk-level frustum culling for the render bundles
  /* Before the LightPool: it decides at construction whether to allocate hero
     lights at all (lighting.js reads world.heroLightsByChunk), and Landmarks is
     what fills that map; it also puts world.extraSolids in place before the
     first chunk builds its box list. */
  /* A landmark that lands mid-drive (the lazy props, 900 m out) compiles its
     pipelines before it joins the scene, off the frame: compileAsync culls like
     a render (the boot warm-up's lesson below), so it runs unculled, and it is
     capped at 3 s -- a slow one is only the old first-view compile. */
  const prepareLandmark = (obj) => {
    const unculled = [];
    obj.traverse((o) => { if (o.isMesh && o.frustumCulled) { unculled.push(o); o.frustumCulled = false; } });
    return Promise.race([(grade.warmActor?.(renderer, obj) ?? renderer.compileAsync(obj, camera, scene)), new Promise((r) => setTimeout(r, 3000))])
      .finally(() => { for (const o of unculled) o.frustumCulled = true; });
  };
  landmarks = RACE_MODE ? null : new Landmarks(scene, district, world, { bridgeOnly: HOSTED, prepare: prepareLandmark, skip: kit && pixels && kit.tooBig });   // Phase 6 skyline + gun shop, supermarket, street set (world/landmarks.js); the public edition gets the lift bridge alone; none on the race run
  /* The garage building, after Landmarks (it replaces world.extraSolids) and
     before the first chunk (which reads them). The sedans plus the vendor cars
     this machine may wear; the rest of the catalogue stays on B. */
  if (!RACE_MODE && !new URLSearchParams(location.search).has('noshowroom')) {
    const player = CATALOGUE.filter((c) => c.file in sedans);
    showroom = new Showroom(scene, district, world, player, { prepare: prepareLandmark });
  }
  if (!RACE_MODE && !new URLSearchParams(location.search).has('nobase')) window._base = base = new MilitaryBase(scene, district, world, { prepare: prepareLandmark, lite: quality.name === 'mobile' || quality.name === 'low' });   // the army base (world/militaryBase.js)
  if (!RACE_MODE && !new URLSearchParams(location.search).has('nostores')) {       // shops you can walk into, and rob (world/stores.js)
    stores = new Stores(scene, district, world);
    robbery = new Robbery(stores, {
      flash: (t) => hud.flash(t), wanted: () => traffic.wanted, cash: (n, why) => garage?.addCash(n, why),
      reach: (yaw, s) => { onFoot.character?.human?.reach(yaw, s); hands.begin(s); },
      stand: (x, z, yaw, s, view) => { hands.begin(s, { x, z, view }); onFoot.character?.human?.reach(yaw, s); },
      take: (block, n) => story?.onTake(block, n),
      letGo: () => { hands.end(); const h = onFoot.character?.human; if (h) h.busy = 0; },
      shot: (x, y, z) => {                                 // the clerk's pistol: worse with distance, worse if you keep moving or stay low
        const px = onFoot.x, pz = onFoot.z, py = onFoot.y || 0, gap = Math.hypot(px - x, pz - z);
        const sees = hasLineOfSight(x, y, z, px, py + (onFoot.crouch ? 0.8 : 1.3), pz, world.nearbyBuildings?.(px, pz) ?? []);
        const p = (0.62 - gap * 0.04) * (Math.hypot(onFoot.vx, onFoot.vz) > 2 ? 0.55 : 1) * (onFoot.crouch ? 0.7 : 1);
        onShot(gap, sees && Math.random() < p, 16, { x, z }, 'pistol');
      },
      work: (w) => { const h = onFoot.character?.human; if (h) h.job = w; }, fright: (n, x, z) => ears.fright(n, x, z),
      sound: (n, ...a) => audio[n]?.(...a), shatter: (x, y, z) => debris.shatter(x, y, z),
      alarm: (x, z) => { traffic.wanted = Math.max(traffic.wanted, 2.4); traffic.cool = traffic.coldFor = 0; traffic.seenX = x; traffic.seenZ = z; crowd?.panic(x, z, 22); chatter?.radio?.('Two-eleven in progress. Store robbery, suspect armed.'); },
    });
    window._robbery = robbery; hud.stores = stores.list;
  }
  if (district.railHoles) {                                                  // the flyover, its trains and the metro under it (world/tokyoRail.js)
    rail = new TokyoRail(scene, district, world, { flash: (t) => hud.flash(t), blackout: (fn) => hud.blackout(fn), prepare: prepareLandmark, sound: (n, ...a) => audio[n]?.(...a), eye: () => camera.position.y, hour: () => clock.hour, ...(TOUCH && { reach: () => 420 }) });
    rail.hooks.fright = (n, x, z) => ears.fright(n, x, z);
    window._rail = rail; hud.rail = rail;
    /* What its people and its own police may know and do (world/railPeople.js). */
    const you = {};
    rail.hooks.law = {
      you: () => { you.stars = traffic.wanted; you.cold = traffic.coldFor ?? 0; you.gun = onFoot.active && held === 'gun'; you.aiming = aiming || (onFoot.ads || 0) > 0.3 || performance.now() - lastFiredAt < 900; return you; },
      seen: () => { traffic.spotted = true; }, bust: () => onBust(), say: (t) => hud.flash(t), fireFrom: () => fireFromFor(DIFF, modes?.active),
      fire: (x, y, z) => { railShot = true; traffic.fireAt(x, y, z, { x: onFoot.x, y: onFoot.y, z: onFoot.z, onFoot: true, crouch, speed: Math.hypot(onFoot.vx, onFoot.vz) }, 'pistol', Math.floor(traffic.wanted)); railShot = false; },
    };
    traffic.witness = () => !!rail.people?.witnessed;
  }
  /* Always, not `if (!DAY)`. The pool was built only for a ?night boot, so a
     normal session -- which boots at 16.85 and runs a full day in 24 real
     minutes -- reached midnight with no pool: 2 lights alive, parked at the
     origin, against 2,077 registered lamp heads. A PointLight cannot be added
     to a live WebGPU scene without recompiling every pipeline (~2 s stall), so
     the slots have to exist from boot; clock.js fades them with nightFactor,
     the same curve that already staggers lamps, signs and windows. */
  {
    const n = +(new URLSearchParams(location.search).get('lights') ?? Q.lights ?? (isLite ? 4 : 6));   // ?lights > the preset (core/quality.js) > the tier
    lightPool = new LightPool(scene, world, { count: n });
  }
  farTraffic = RACE_MODE ? null : new FarTraffic(scene, district, { count: Q.farTraffic });   // preset: 60 / 120 / 220 (was isLite ? 120 : 220); buffers sized here, the ladder only lowers .n   // GTA's distant headlights: phantom cars on the far road graph, one draw, count 0 by day
  debris.catalogue = catalogue;
  if (!RACE_MODE && !new URLSearchParams(location.search).has('nobikes')) window._bikes = bikes = new Bikes({ scene, district, world, onFoot, audio, stores, solid: footSolid, lite: isLite, touch: !!kit,
    flash: (t) => hud.flash(t), hurt: hurtYou, dead: () => wastedAnim !== 0 || dying > 0, crime: (v) => traffic.reportCrime('person', v), rage: (p) => rage?.struck(p), stunt: (e) => { if (e.kind === 'stunt') focus.charge(e.pts); else if (e.kind === 'bank') garage?.addCash?.(e.cash, 'BICYCLE STUNTS'); }, wet: () => car.wet ?? 0 });
  window._bus = busRide = new BusRide({ onFoot, traffic, flash: (t) => hud.flash(t), solid: footSolid, ground: (x, z) => Math.max(district.elevationAt?.(x, z) ?? 0, groundHeightAt(x, z)), wanted: () => traffic.wanted,
    pay: (n) => !!garage?.spendCash(n), sound: (n) => (n === 'bell' ? audio.chime?.() : audio.doorShut?.()), goal: () => (story?.active && mission?.marker?.visible ? { x: mission.marker.position.x, z: mission.marker.position.z } : nextUp?.shown ? nextUp.spot : null) });
  if (bikes) lightPool.bike = bikes.lamp;
  world.onBreakables = (k, tracked, solids, pools, rails) => { debris.registerChunk(k, tracked, solids, pools); bikes?.park.arrive(k, tracked, solids, rails); };
  debris.onGone = (x, z) => world.things.gone(x, z);
  world.onSolids = (k, solids) => debris.solidsBack(k, solids);
  debris.standing = () => [car, ...(world.leftSolids ?? []), ...(dispatch?.dispatchedVehicles ?? []).map((v) => ({ x: v.x, z: v.z, offsets: [0], radius: v.type === 'tank' ? 3.5 : 1.5 }))];
  world.onBreakablesGone = (k) => { debris.dropChunk(k); bikes?.park.leave(k); };
  /* buildCar CLONES mats.paint so each car keeps its own colour, so dressing
     the shared library material would never reach the car you are driving.
     The hero's own instances have to be handed over by name. */
  if (catalogue) {
    const n = dressCarMaterials(catalogue, {
      ...assets.carMats,
      paint: hero.userData.paint,
      glass: hero.userData.glass?.material,
      shirt: hero.userData.driver?.material,
    });
    console.info(`car materials dressed: ${n}`);
  }
  world.onChunkBuilt = (ms) => stats.reportChunkBuild(ms);
  world.onChunkDone = (ms, worst) => stats.reportChunkTotal(ms, worst);
  water = buildWater(scene, district, DAY, { pave: assets.mat.walkDistrict?.map });   // city ground wears the pavement slab (water.js)
  if (!new URLSearchParams(location.search).has('nobirds') && Q.birds) birds = createBirds(scene, district, { count: Q.birds });   // one draw; the preset sizes the pool (core/quality.js), ?nobirds off
  buildSurrounds(scene, district.bounds, DAY);
  if (!COMPACT && !RACE_MODE) {
    district.passAt=passAt; district.passRoad=passRoad;
    district.hillside=hillside;
    world.pass=buildPass(scene,world.forest);
  }
  if (!RACE_MODE) buildPlaces(scene, district, DAY);
  const params = new URLSearchParams(location.search);
  /* The beach is ON (2026-09-14). It was behind `?beach`, so Halstead Sands --
     promenade, palm row, 120 m pier, lifeguard towers, a crowd -- existed in the
     build and in the photo presets but not in anybody's session; the `beach`
     preset framed empty water. Measured cost is +17 draws (docs/CLAUDE.md), which
     against a ~2,000 draw frame is noise. `?nobeach` turns it off.
     The CATALOGUE is passed now too: buildBeach has taken one as its fourth
     argument all along and never received it, so it could not place a single
     authored asset -- which is why the eight Riviera props had nowhere to go. */
  // not in the compact city: Halstead Sands is on the bay behind Harbour Point, past the wall (?beach brings it anyway)
  if (!params.has('nobeach') && !RACE_MODE && (!district.play || district.railEnd || params.has('beach'))) beach = buildBeach(scene, district, DAY, catalogue, world.things);
  /* The river's two banks: wall, coping, plane trees, lamps, benches. Until
     now water.js cut the river out of the ground plate and nothing put an edge
     on it, so THE EMBANKMENT -- 1,281 m of arterial following the river, and
     the spine of the scenic route -- ran through open field beside a blue
     strip. `?noriver` turns it off. */
  if (!params.has('noriver') && !RACE_MODE) buildRiverside(scene, district, DAY, catalogue, world.forest, world.things);
  /* The crowd is ON again (2026-09-23). It went opt-in (`?crowd`) when it was
     six draws of jointed skittles plus 16 Kenney characters with a mixer each;
     it is now one sculpted, GPU-posed person mesh in TWO draws (world/figure.js:
     48 near at 3.4k triangles, the rest at 0.9k). A city with empty pavements
     is not the brief. `?nocrowd` turns it off. The Kenney near-field layer
     (People: 72-triangle blocky characters) is now a downgrade on the near
     mesh, so it only runs when asked for with `?people=N`. */
  if (crowdWanted) {
    crowd = new Crowd(scene, district, Q.crowd);   // preset: 80 / 110 / 160 / 320; the fleet is sized at construction, so boot-time
    crowd.onFright = (n, x, z) => ears.fright(n, x, z);
    window._crowd = crowd;
    crowd.solids = (x, z) => { const b = world?.nearbyBuildings?.(x, z) ?? [], s = stores?.at(x, z, 8); return s ? [...b, s.whole] : b; };   // so nobody walks into a wall, or strolls through a shop
    crowd.things = world.things;
    crowd.onNear = () => { if (DIFF.pedVoices) chatter?.civilian?.('near'); };   // just drive: no spoken shouts (difficulty.js pedVoices)
    /* Real bodies, captured movement (game/streetPeople.js). They take over
       when they are in and compiled; the built figures stand in until then,
       and stay if the files never come. `?figures` keeps them. */
    startRage();                                             // from the first second: whoever you hit before the bodies are in answers all the same
    if (params.has('figures')) crowd.startCast();
    else {
      const bodies = new StreetPeople(scene, crowd.people.length, { shadows: true, half: TOUCH, officers: 18 + (rail ? 40 : 0) });   // eight police, three in a store, you; six of the story's (castPeople.js); and the railway's (world/railPeople.js)
      bodies.load(renderer).then(() => bodies.warm(prepareLandmark)).then(() => { 
          crowd.wear(bodies); bodies.fleet.eye = camera;            // drawn where the lens ends up: bodies.fleet.draw() before the render
          const cast = window._people = new HumanOfficers(scene, bodies), shop = storeBodies(cast);      // placePerson(window._people, 'mika', { x, y, z }): docs/LOOKS.md
          useHumanOfficers(cast);
          if (rail?.frame) rail.people = new RailPeople(rail, cast);
          robbery?.useBodies(shop.make, shop.free, (n) => { const more = rail?.people?.lend(Math.max(0, n - 2)) ?? 0; shop.grow(3 + more); return Math.min(n, 2 + more); });      // two customers of the shop's own, the others on bodies the railway has to spare
          bikes?.street(crowd);
          if (bikes && garage) {
            bikes.rush = new Rush({ district, bikes, crowd, traffic, scene, ground: (x, z) => Math.max(district.elevationAt?.(x, z) ?? 0, groundHeightAt(x, z)), tint: bikes.tint, flash: (t) => hud.flash(t), pay: (n, why) => garage.addCash(n, why), store: saves, how: () => (TOUCH ? 'KICK THEM OFF WITH KICK · TRICK LIFTS THE WHEEL · BOOST ON THE STRAIGHTS' : padSeen ? 'L3 KICKS · R1 WHEELIE · PASS CARS CLOSE FOR POINTS' : 'CLICK TO KICK · E WHEELIE · SHIFT BOOST · PASS CARS CLOSE FOR POINTS'),
              sound: (k, v) => (k === 'beep' ? audio.chime?.(v ? 880 : 440) ?? audio.hitmark?.() : k === 'end' ? (v ? audio.victoryFanfare?.() : audio.cash?.()) : k === 'kick' ? audio.thud?.(3 * v) : k === 'swing' ? audio.swing?.(v) : null) });
            if (hud) hud.rush = bikes.rush.start;
          }
          if (beach) bathers = new BeachPeople(crowd, beach.people, beach.hide);
          if (!params.has('oldhero')) onFoot.character.become(new Hero(cast, 0));
        })
        .catch((e) => { console.warn('street people', e.message); bodies.dispose(); crowd.startCast(); });
    }
    if (params.has('people')) people = new People(scene, +(params.get('people') || 16));
  }
  heli = RACE_MODE ? null : new Helicopter(scene, DAY);
  if (heli) {
    heli.district = district;
    heli.nearbyBuildings = (x, z) => (world.nearbyBuildings ? world.nearbyBuildings(x, z) : []);
    heli.onArrive = () => hud.flash('AIR SUPPORT INBOUND');
  }
  mission = new Mission(scene, district);
  mission.useHud(hud);
  mission.useAudio(audio);
  jobs = new Jobs(mission, traffic, hud, district, audio, navigation);
  garage = new Garage(jobs, assets, hero, damageModel, hud, car);
  garage.heat = () => traffic.wanted;
  if (showroom) {
    showroom.garage = garage; window._showroom = showroom;
    showroom.onBring = (x, z, yaw) => {
      car.x = x; car.z = z; car.yaw = yaw; resetCar(car); car.y = groundHeightAt(x, z) + 0.62;
    };   // picked on foot: it is waiting in the aisle
  }
  if (district.play) garage.chop = CHOP_SHOP_COMPACT;   // Steelgate is outside the compact city: the Harbour Point yard buys instead
  garage.onRepair = () => {   // Pay 'n' Spray: a respray below three stars loses the police; at three or more they know the driver, not the car
    if (traffic.wanted > 0 && traffic.wanted < 3) { traffic.standDown(); chatter?.radio?.('Suspect vehicle lost. Cancel the description.'); return true; }
    return false;
  };
  traffic.hud = hud;
  roadblock = new Roadblock(scene, assets, district, world, traffic, hero);
  if (params.has('metro')) metro = new Metro(scene, district, assets);
  if (!hero.userData.skin || garage.fitted !== initialBody) garage.restore();
  story = new StoryManager(mission, traffic, hud, garage, audio, navigation); story.robbery = robbery;
  if (rail?.frame && !RACE_MODE && !params.has('nofirst')) story.useFirst(firstTrain(firstPlaces(district)));      // the first job, for whoever has never done one
  if (district.play) story.useArea(district.play, district.graph.nodes);   // outside targets move to junctions inside (world/playArea.js remapMission)
  const baseSpots = base?.plan?.spots ?? null;   // without the base (?nobase) its jobs run on Harbour Point streets
  story.useCampaign(campaign({ base: baseSpots, rail: rail?.frame && !RACE_MODE ? firstPlaces(district) : null }));
  story.talk = new Dialogue({ show: createSubtitles(), voice: (l) => chatter?.story(l.text, CAST[l.who], lineSeconds(l.text)), hush: () => chatter?.storyHush() });
  if (!RACE_MODE && !params.has('noscenes')) {
    addMeetings(story.all);
    story.cast = storyCast = window._cast = new StoryCast({ crowd: () => crowd, district, talk: story.talk, blocked: (x, z) => inBuilding(district, x, z, 0.5) || (world.nearbyBuildings?.(x, z) ?? []).some((b) => !(b.baseY > 2) && inBox(b, x, z)),
      clear: (x, y, z, dx, dy, dz, r) => (world.nearbyBuildings ? firstBuildingHit(x, y, z, dx, dy, dz, world.nearbyBuildings(x, z), r) : Infinity) });
    storyCast.onHurt = (who) => { if (!story.talk.line && HURT[who]) story.talk.aside([who, HURT[who][0]], false); };
  }
  if (!RACE_MODE) { nextUp = new NextStory(story, storySpots(district)); storyRing = createStoryRing(scene, RING, (x, z) => district.elevationAt?.(x, z) ?? 0); window._nextUp = nextUp; }
  dispatch = new DispatchService(scene, world, garage, traffic, debris, hud, audio, navigation);
  window._dispatch = dispatch;
  if (params.has('debug')) window.addCash = (amount = 50000) => {
    garage.addCash(amount, 'TEST FUNDS');
  };
  if (params.has('rpg')) {
    reputation = new ReputationSystem(garage, audio, hud, scene);
    intelScanner = new IntelScanner(audio, hud);
  }
  window._reputation = reputation;
  window._intel = intelScanner;
  phone = new Phone(story, garage, hero, traffic, dispatch, car, reputation, intelScanner, navigation);
  phone.bikes = bikes; phone.bus = busRide;
  phone.onToggle = screenUp;
  vehicleVFX = new VehicleVFX(scene, hero);
  window.vehicleVFX = vehicleVFX;
  if (params.has('puddles')) puddles = new PuddleSystem(scene, district);

  if (!params.has('nobillboards')) billboards = new BillboardSystem(scene, district, CITY_CENTRE);
  if (!params.has('nostreetlife')) streetLife = new StreetLife(scene, district);
  if (!params.has('noairspace')) airspace = new Airspace(scene);
  /* The other half of the race handshake: say when YOU finish. Set here
     rather than on join, because the room can be joined before the district
     has loaded and there would be no mission to hang it on. */
  mission.addListener('finish', (t) => { if (net) net.race({ k: 'stop', t }); });
  /* The seeded checkpoint course, solo from the phone (CHECKPOINT RUN card). */
  window._mission = mission;
  window.__startRun = () => {
    if (mission.active) { mission.stop('RUN ABANDONED'); return false; }
    if (raceRefused(traffic, hud)) return false;
    if (jobs?.job) jobs.toggle(car);   // one route marker at a time
    mission.start(car);
    return true;
  };
  traffic.onShot = onShot;
  traffic.onBust = onBust;
  window.district = district;
  districtRef = district;

  const racewayGroup = buildRaceTrack(scene, district);
  raceCircuit = new RaceCircuit(scene, hud, traffic, audio, garage);
  raceCircuit.setTrackGroup(racewayGroup);
  hud.useCircuit(raceCircuit);
  window.raceCircuit = raceCircuit;
  // Race run: the car goes straight to the grid and the Tokyo spawn below is
  // skipped -- it used to run AFTER this and drag the car back to (2354, 1408)
  // at the far side of the map, where nothing in the raceway-only ring is built.
  if (RACE_MODE) {
    startCircuitRace();
    chase.snap(car);
  } else {
  // Put the car in Little Tokyo on the northbound lane of Tokyo Street (Road 168)
  // Perfectly aligned with the road heading north directly under the illuminated Grand Torii Arch
  const passStart=params.has('pass') && world.pass ? passRoad[12] : null;
  const spawnX = passStart?.x ?? 2354;
  const spawnZ = passStart?.z ?? 1408;
  const spawnYaw = passStart?.yaw ?? -Math.PI/2;
  resetCar(car);
  car.x = spawnX;
  car.z = spawnZ;
  car.yaw = spawnYaw;
  car.y = (world.district?.elevationAt?.(spawnX, spawnZ) ?? groundHeightAt(spawnX, spawnZ)) + 0.62;
  car.vx = 0; car.vz = 0; car.speed = 0; car.yawRate = 0;
  world.update(car.x, car.z);
  if (hero) {
    const gy = world.district?.elevationAt?.(spawnX, spawnZ) ?? groundHeightAt(spawnX, spawnZ);
    hero.position.set(spawnX, gy, spawnZ);
    hero.rotation.set(0, spawnYaw, 0);
  }
  spawnSnap = true;
  chase.snap(car);
  if (new URLSearchParams(location.search).has('wardrobe') && exitCarOnFoot()) {
    started = true;
    hud.dismiss();
    closet.show();
  } else if (new URLSearchParams(location.search).has('mapopen') && !hud.mapOpen) {
    started = true;
    hud.dismiss();
    hud.toggleMap();
  }
  }
  {
    /* Place the person on the pavement beside wherever the car ended up. This
       read spawnX/spawnZ/spawnYaw, which are block-scoped to the Tokyo spawn
       branch above since race mode split it: outside that block they do not
       exist, the ReferenceError landed in this promise's catch, and every
       boot fell back to the legacy grid ('district not loaded, staying on the
       grid: spawnX is not defined', 2026-09-23). The car is the spawn in both
       branches, so read it. */
    person?.place(car.x - 7.5, car.z, car.yaw + Math.PI / 2);   // ?person only
  }
  // now the car is on its spawn node, lay the film route from where it stands
  ROUTE = buildRoute(null, car.x, car.z);
  /* ?spawn=regent | quadrant | tokyo | downtown | track (game/commands.js
     LANDMARKS, the /tp list): start there instead of the Little Tokyo spawn.
     warpTo is defined further down this module, so it is reached through
     window.__warp once it exists. */
  {
    /* Say what happened (2026-09-26, owner: "none of the spawn places
       worked"). A spot outside the compact city used to be skipped in
       silence; it now reloads with ?fullmap added. An unknown name lists
       the good ones. Landing flashes the place name. */
    const want = (new URLSearchParams(location.search).get('spawn') || '').toLowerCase(), spot = LANDMARKS[want];
    const say = (t) => { const f = (n = 0) => { try { hud.flash(t); } catch { if (n < 100) setTimeout(() => f(n + 1), 200); } }; f(); };   // hud is a later const: TDZ until it exists
    if (want && !spot) say(`NO SPAWN "${want.toUpperCase()}" · TRY ${Object.keys(LANDMARKS).join(' · ').toUpperCase()}`);
    else if (spot && world.district?.wall && !world.district.wall.contains(spot.x, spot.z)) {
      const q = new URLSearchParams(location.search); q.set('fullmap', '');
      location.replace(`${location.pathname}?${q.toString().replace('fullmap=', 'fullmap')}`);
    } else if (spot) {
      const go = (n = 0) => (window.__warp ? (window.__warp(spot.x, spot.z, spot.yaw), say(spot.name.toUpperCase())) : n < 50 && setTimeout(() => go(n + 1), 100));
      go();
    }
  }
  console.info(`Halstead Bay loaded — spawn at Little Tokyo (${car.x}, ${car.z})`);
  /* spawn is the city. No toast. */
}).catch((e) => { districtFailed = true; console.warn('district not loaded, staying on the grid:', e.message); });

// ---- the car ----
const car = createCarState();
car.type = 'car';
/* Headlights are active by default from spawn (crisp modern LED low beam).
   H toggles High-Beam Rally Projectors. */
car.headlights = !DAY;
car.headlightMode = 'low';
car.lightsUser = false;
const hero = buildCar(assets.carMats, 0x5b636d);
scene.add(hero);
// the damage model marks the real bodywork, so it needs the real meshes
/* A saved choice wins (localStorage 'hb.body'); without one it is DEFAULT_BODY. */
await loadHeroSkin(assets, hero, initialBody).catch((e) => console.warn('hero skin:', e.message));
damageModel.attach(hero);
// Soft contact under the chassis even when the preset disables sun shadows.
// One transparent quad, with the falloff baked once at startup.
{
  const stamp = document.createElement('canvas');
  stamp.width = 192; stamp.height = 96;
  const ctx = stamp.getContext('2d');
  ctx.filter = 'blur(8px)';
  ctx.fillStyle = '#000';            // black: read as linear, #080912 was lighter than the tarmac, a blue glow round your car only (2026-12-23)
  ctx.fillRect(21, 18, 150, 60);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 3.1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(stamp), transparent: true,
      opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  contact.name = 'chassis contact';
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.032;
  hero.add(contact);
}
car.profile = getVehicleProfile(initialBody);
/* GTA handling by default (2026-09-23, vehicle/config.js HANDLING): a
   grip-limited lock, traction + stability control, brakes you can steer on,
   a handbrake that throws the tail out. ?sim (or localStorage hb.handling =
   'sim') is the raw tyre model. Set once on the one car state: resetCar,
   every respawn and the garage's body swaps only touch car.profile. */
const HANDLING_MODE = pickHandling(location.search, (() => { try { return saves.getItem(HANDLING_KEY); } catch { return null; } })());
car.assist = HANDLING[HANDLING_MODE];
console.info(`handling: ${HANDLING_MODE.toUpperCase()} (${car.assist ? 'grip-limited lock, traction + stability control, handbrake kick; ?sim for the raw tyre model' : 'raw tyre model, no assists; ?gta for the arcade handling'})`);
const carVehicle = new CarVehicle(car, stepVehicle, hero);
activeVehicle = carVehicle;
window._activeVehicle = activeVehicle;

// --- Modern High-Performance Headlight System ---
const NOSE_X = CG_X;

// 1. What the dipped lamps leave on the road (world/headBeam.js)
const headlightDecalTex = (() => {
  const canvas = document.createElement('canvas'), W = canvas.width = 128, H = canvas.height = 256, ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H); img.data.set(beamPixels(W, H)); ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();

// Lens flare glow sprite texture for dazzling headlights when viewed from front
const lensGlowTex = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  // steep, then a long faint skirt: the texture is added as linear light, where the old even ramp showed its rim as a disc
  grad.addColorStop(0.1, 'rgba(235, 246, 255, 0.55)');
  grad.addColorStop(0.25, 'rgba(210, 232, 255, 0.17)');
  grad.addColorStop(0.5, 'rgba(190, 220, 255, 0.035)');
  grad.addColorStop(0.75, 'rgba(190, 220, 255, 0.008)');
  grad.addColorStop(1, 'rgba(190, 220, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
})();

/* The two lamps ride on their own group, never on `hero` (2026-12-22). three
   keys every lit material's program on the list of VISIBLE lights, so hiding the
   car -- on foot, in a helicopter, in a tank -- took two lights off the list and
   recompiled everything on screen in one frame: the game froze as you got out,
   for longer the further you had driven. Turn a light off with intensity. */
const headlightRig = new THREE.Group();
headlightRig.name = 'headlights';
scene.add(headlightRig);
const headlightBeams = [];
const lensSprites = [];

for (const s of [-1, 1]) {
  // Physical SpotLight illuminating the 3D world (walls, cars, props)
  /* world/headBeam.js LAMP: weak, nearly level, and gone at 45 m. With the steep
     fall-off the tarmac under the nose went white, and the two cones' edges were
     the hard cloud in front of a parked car. */
  const spot = new THREE.SpotLight(0xf2f8ff, LAMP.dipped, LAMP.reach, LAMP.cone, 1, LAMP.decay);
  spot.position.set(NOSE_X - 0.25, 0.76, s * 0.22);   // closer than the lenses: as far apart as they are, the near edge of the light has a notch in it
  spot.target.position.set(NOSE_X + 45, -0.30, s * 0.7);   // nearly together: spread apart, the two rings showed as two
  headlightRig.add(spot, spot.target);
  headlightBeams.push(spot);

  // Front projector lens glare sprite
  const spriteMat = additive(new THREE.SpriteMaterial({
    map: lensGlowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(0.9, 0.9, 1);
  sprite.position.set(NOSE_X - 0.05, 0.74, s * 0.55);
  hero.add(sprite);
  lensSprites.push(sprite);
}

// Photorealistic asphalt road projection decal
const beamPool = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1),
  additive(new THREE.MeshBasicMaterial({
    map: headlightDecalTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.58,
    side: THREE.DoubleSide,
  }))
);
/* No mrtNode override here: on a quad (unlike the weather's point sprites) a
   zero normal reads as full occlusion to GTAO and the whole decal goes black. */
beamPool.material.opacity = 0.72;
/* A child of the hero group, so it rides the car's yaw and ground height for
   free. Euler XYZ applies Z first: spin the texture's long axis onto local +X
   (the car's nose), then lay the quad flat. Its foot is at the lamps. */
beamPool.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
beamPool.scale.set(BEAM.width, BEAM.length, 1);
beamPool.position.set(NOSE_X - 0.4 + BEAM.length / 2, 0.05, 0);
beamPool.renderOrder = 2;
hero.add(beamPool);

// ?cars=N overrides the fleet size (0 for a clear road: recording a lap, or a harness run that must not get T-boned)
/* NaN when ?cars= is absent. It used to default to (DAY ? 36 : 40) here, which made the
   Number.isFinite(CARS) fallback on the next line dead code -- the preset count could
   never be reached. ?cars=N still overrides everything. */
const CARS = +(new URLSearchParams(location.search).get('cars') ?? NaN);
const traffic = new Traffic(scene, assets, RACE_MODE ? 0 : (Number.isFinite(CARS) ? CARS : (DAY ? Q.traffic : (Q.trafficNight ?? Q.traffic))), !DAY);   // race mode: rivals only, no civilians; preset 14 / 26 / 36 (40 at night on high, the old DAY ? 36 : 40)
traffic.difficulty = DIFF;
officerPool(scene);   // start the rig fetch at boot: acquire() returns null while it is in flight, and the first squad of a session would otherwise be the old boxes   // Phase 5: denser, and lit at night
const chase = new ChaseCamera(camera);
chase.buildings = (x, z) => (world?.nearbyBuildings ? world.nearbyBuildings(x, z) : null);   // the lens pulls in rather than sit inside a facade
const weather = createWeather(scene, { hemi, dome: () => dome, onStrike: (delay) => audio.thunder?.(delay) });   // always built: rain comes in night spells (rainSpell) on the day cycle, and all night with ?night
const hud = new Hud();
let navigation = null;
/* speed 0.1 (2026-09-25): one game hour per ten real minutes. At 1.0 the
   16:51 start was dark by 19:30 -- three minutes of play -- so every session
   ended up driving at night. ?clockspeed=N for the old pace or a time-lapse. */
const clock = new GameClock({
  startHour: +(new URLSearchParams(location.search).get('time') ?? (DAY ? 16.85 : 19.5)),
  speed: +(new URLSearchParams(location.search).get('clockspeed') ?? 0.1),
});
hud.useClock(clock);
const stats = new Stats(renderer);
window.stats = stats;
window.renderer = renderer;
window.scene = scene;
photo = new Photo(camera, stats);
  photo.useClock?.(clock);   // a district preset sets the hour that flatters it (photo.js PRESETS)
window.photo = photo;

const audio = createAudio(), ears = new Ears(audio);
let dryAt = 0;
if (muted) audio.mute(true);   // restored from hb.muted
radio = new Radio(audio, hud);
window.hud = hud;   // phone.js cards flash through window.hud and route GPS through __setWaypoint
window.__setWaypoint = (x, z, label) => { navigation?.setWaypoint?.(x, z); if (label) hud.flash(`GPS · ${label}`); };

chat = new Chat();
hud.useChat(chat);
chatter = new ChatterEngine(audio, chat);
modes = new Modes(scene, hud, traffic);

traffic.modes = modes;   // a hold-out (title card or phone) fires from two stars even on easy (difficulty.js fireFromFor)
if (new URLSearchParams(location.search).has('range')) setTimeout(() => { if (onFoot.active) modes.startRange(onFoot.x, onFoot.z, onFoot.camYaw); else hud.flash('?range: press F to get out, then Range from the phone'); }, 8000);
window.__modes = modes;   // phone cards call startRange / startHoldout
/* The phone's gun counter. Cash is the garage's; the weapon is the player's. */
window.__buyGrenades = (price = 600) => {
  if ((garage?.cash ?? 0) < price) { hud.flash('NOT ENOUGH CASH'); return false; }
  garage.addCash(-price, 'GRENADES x3'); grenades.count += 3; hud.flash(`GRENADES · ${grenades.count}`); return true;
};
window.__buyArmour = (price = 800) => {
  if ((garage?.cash ?? 0) < price) { hud.flash('NOT ENOUGH CASH'); return false; }
  garage.addCash(-price, 'BODY ARMOUR'); armour = 1; hud.flash('BODY ARMOUR · 100%'); return true;
};
window.__buyWeapon = (kind, price) => {
  if (!ARSENAL[kind]) return false;
  if ((garage?.cash ?? 0) < price) { hud.flash('NOT ENOUGH CASH'); return false; }
  garage.addCash(-price, `BOUGHT ${ARSENAL[kind].name}`);
  held = 'gun';
  weapon.addMag(kind); weapon.addMag(kind); weapon.switchTo(kind); refreshHeldGun();   // two magazines with a purchase
  hud.flash(`${ARSENAL[kind].name} · ${weapon.ammo} / ${weapon.reserveNow}`);
  return true;
};
const warpTo = (x, z, yaw = 0) => {
  /* The compact city (world/playArea.js): a warp past the wall -- a phone card,
     a debug __warp, a tour recorded for the whole bay -- lands on the nearest
     junction inside and says why; the soft wall would only push it back from
     a spot with nothing built round it. The raceway island is inside
     district.wall; photo mode moves only its own camera. Before the district
     lands there is no wall to clamp against, and a harbour warp in the first
     seconds was then dragged, in one physics step, to the outline -- mid-river
     on the west side -- so a compact boot refuses until the city is in, as
     startHalsteadMile and startCircuitRace do. */
  if (COMPACT && !districtRef && !photo?.on) { hud.flash('CITY STILL LOADING'); return; }
  const wallA = districtRef?.wall;
  if (wallA && !photo?.on && !wallA.contains(x, z)) {
    let best = null, bd = Infinity;
    for (const n of districtRef.graph.nodes) {
      if (n.kind !== 'cross' && n.kind !== 'tee') continue;
      const d = Math.hypot(n.x - x, n.y - z);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) { x = best.x; z = best.y; hud.flash('OUTSIDE THE COMPACT CITY · ?fullmap'); }
  }
  resetCar(car);
  car.x = car.prevX = x;
  car.z = car.prevZ = z;
  car.yaw = car.prevYaw = yaw;
  car.y = (world.district?.elevationAt?.(x, z) ?? groundHeightAt(x, z)) + 0.62;
  if (hero) {
    const gy = world.district?.elevationAt?.(x, z) ?? groundHeightAt(x, z);
    hero.position.set(x, gy, z);
    hero.rotation.set(0, yaw, 0);
  }
  chase.snap(car);
  spawnSnap = true;
};
window.__warp = warpTo;
const video = new VideoMode({ car, chase, hero, hud, clock, warpTo });
chase.groundAt = (x, z, y) => Math.max(world.district?.elevationAt?.(x, z, y) ?? 0, groundHeightAt(x, z, y));
chase.hero = hero;   // the cockpit rig reads the worn body's driver's-eye from hero.userData.cockpit

commands = new CommandEngine({
  car,
  traffic,
  renderer,
  stats,
  get world() { return world; },
  get isLite() { return isLite; },
  gpuInfo,
  quality,
  setQuality: (mode) => {
    // low | medium | high are presets; lite | full are the GPU-tier override gpu.js reads from the same key
    try {
      if (mode === 'default' || mode === 'auto') {
        saves.removeItem(QUALITY_KEY);
      } else {
        saves.setItem(QUALITY_KEY, mode);
      }
    } catch (_) {}
    if (saves.keeps) location.reload(); else reloadQuality(mode);
  },
  get garage() { return garage; },
  clock,
  damageModel,
  grade,
  chat,
  hud,
  setWanted: (lvl) => {
    traffic.wanted = lvl;
    if (lvl === 0 && traffic.police) {
      traffic.police.forEach((p) => { p.hunt = false; });
    }
  },
  setHealth: (hp) => {
    health = hp;
    hud.setHealth(hp);
  },
  setTime: (h) => {
    clock.hour = h;
    hud.flash(`TIME · ${clock.formattedTime}`);
  },
  mile: () => startHalsteadMile(),
  startTrackRace: () => startCircuitRace(),
  teleport: (x, z, yaw = 0) => {
    car.x = x;
    car.z = z;
    car.vx = 0;
    car.vz = 0;
    car.yaw = yaw;
    if (!onFoot.active) world.update(x, z);
    spawnSnap = true;
  },
  switchCar: (carId) => {
    if (garage) {
      garage.wear(carId);
      return true;
    }
    return false;
  }
});

chat.onSend((line) => {
  if (commands.execute(line)) return;
  chat.post('PEER', line, 'YOU');
  if (net) net.sendChat(line);
});
let started = false;
/* Title-card quality toggle (index.html #hud .quality). Cycles Auto -> Low ->
   Medium -> High and persists to hb.quality; every knob is boot-time (the
   renderer, lights, post stack and ring are already built by the time the card
   is clickable), so a change that differs from what booted reloads on ENTER
   and the card says so. stopPropagation: the overlay click IS the start button. */
/* Offline play: core/offline.js (the loading page offers it too). Here: a
   drawer button on a phone and a small chip bottom-left on desktop that
   shows for 12 s after boot (a save in progress keeps it up) and goes once
   saved. */
const saveOffline = () => offline.save();
{
  let chip = null, faded = false;
  offline.on((o) => {
    const tb = document.querySelector('#touch .tb[data-id=offline]');
    if (o.state === 'off') { tb?.remove(); chip?.remove(); return; }
    if (o.state === 'checking') return;
    const t = o.state === 'saving' ? `${o.pct}%` : o.state === 'failed' ? `${o.failed} failed · retry` : `${o.mb} MB`;
    if (tb) tb.innerHTML = o.state === 'done' ? 'SAVED ✓' : `OFFLINE<small>${t}</small>`;
    if (TOUCH) return;
    if (!chip) {
      chip = document.createElement('div');
      chip.style.cssText = 'position:fixed;left:24px;bottom:250px;z-index:21;font:600 10px ui-monospace,Menlo,monospace;letter-spacing:.14em;color:#9fb0c6;background:rgba(8,11,18,.6);border:1px solid rgba(120,140,170,.3);border-radius:6px;padding:5px 9px;cursor:pointer;transition:opacity 1.2s';
      chip.addEventListener('click', (e) => { e.stopPropagation(); saveOffline(); });
      document.body.appendChild(chip);
      setTimeout(() => { faded = true; if (chip && offline.state !== 'saving') { chip.style.opacity = '0'; chip.style.pointerEvents = 'none'; } }, 12000);
    }
    chip.textContent = o.state === 'done' ? 'SAVED OFFLINE ✓' : `SAVE OFFLINE · ${t}`;
    if (o.state === 'saving') { chip.style.opacity = '1'; chip.style.pointerEvents = 'auto'; }
    else if (faded) { chip.style.opacity = '0'; chip.style.pointerEvents = 'none'; }
    if (o.state === 'done') { setTimeout(() => { chip?.remove(); chip = null; }, 4000); if (started) hud.flash?.('SAVED · PLAYS OFFLINE'); }
  });
}
const qualityLine = document.querySelector('#hud .quality');
let qualityChosen = quality.source === 'url' ? quality.name : (() => { try { const s = saves.getItem(QUALITY_KEY); return QUALITY_NAMES.includes(s) ? s : 'auto'; } catch { return 'auto'; } })();
// ?quality= in the URL outranks the toggle (dev flag), so picking AUTO under it is not pending: it would reload forever
const qualityPending = () => !TOUCH && (qualityChosen === 'auto' ? quality.source === 'saved' : qualityChosen !== quality.name);
const drawQualityLine = () => {
  if (!qualityLine) return;
  qualityLine.querySelector('b').textContent = qualityLabel(qualityChosen) + (qualityChosen === 'auto' ? ` (${quality.name})` : '');
  qualityLine.querySelector('small').textContent = qualityPending() ? 'applies when you start (reloads)' : 'click to change';
};
qualityLine?.addEventListener('click', (e) => { e.stopPropagation(); nextQuality(); });
function nextQuality() {
  qualityChosen = QUALITY_NAMES[(QUALITY_NAMES.indexOf(qualityChosen) + 1) % QUALITY_NAMES.length];
  try { if (qualityChosen === 'auto') saves.removeItem(QUALITY_KEY); else saves.setItem(QUALITY_KEY, qualityChosen); } catch { /* private mode */ }
  drawQualityLine();
}
function reloadQuality(name = qualityChosen) {   // the old URL override would keep winning over the new saved choice
  const url = new URL(location.href);
  url.searchParams.delete('quality');
  if (!saves.keeps) url.searchParams.set(...(name === 'lite' || name === 'full' ? [name, ''] : ['quality', name === 'default' ? 'auto' : name]));   // no storage: the address carries it
  location.replace(url.href);
}
drawQualityLine();
/* ULTRA 4K on a machine that cannot hold it: say so once and offer High. */
const slowWatch = ULTRA ? new SlowWatch() : null;
function offerHigh() {
  ultraOffer({ fps: slowWatch.rate, onHigh: () => { try { saves.setItem(QUALITY_KEY, 'high'); } catch { /* private mode */ } reloadQuality('high'); } });
}
// the ALL CONTROLS expander on the title card must not count as the first click (075e743 had this; the markup and it were lost in a merge)
for (const ev of ['click', 'pointerdown']) hud.overlay.querySelector('details')?.addEventListener(ev, (e) => e.stopPropagation());

/* Title-card mode cards (index.html .mode). A card only selects -- it stops
   its click, which would otherwise reach the overlay and start free roam --
   and ENTER, or any other click or key, starts; the chosen mode fires half a
   second in, once the HUD is up. Every mode already existed; none was findable. */
let menuMode = 'free', guideOn = false;       // guideOn: plain free roam, so the first job may come and find you (game/firstTrain.js)
const modeCards = document.querySelectorAll('#hud .mode');
for (const b of modeCards) b.addEventListener('click', (e) => {
  e.stopPropagation();
  menuMode = b.dataset.mode;
  for (const o of modeCards) o.classList.toggle('active', o === b);
});
const MENU_MODES = {
  climb: () => onInputAction('pass'),
  jobs: () => { cityLife(); jobs?.toggle(car); },
  story: () => { cityLife(); phone?.toggle(true); },   // the phone opens on HEISTS
  stickup: () => {                                      // on the pavement outside the nearest shop, pistol in hand
    cityLife();
    const at = stores?.nearest(car.x, car.z)?.store;
    if (!at) return;
    const d = doorstep(at);
    if (!onFoot.active) exitCarOnFoot(activeVehicle || car);
    onFoot.x = d.x; onFoot.z = d.z; onFoot.yaw = onFoot.camYaw = d.yaw; onFoot.camSnap = true; held = 'gun'; refreshHeldGun();
    const [cx, cz] = storeSpot(at, GETAWAY.x, GETAWAY.z); car.x = cx; car.z = cz; car.yaw = at.yaw(0); resetCar(car);      // the getaway car, at the kerb
    hud.flash(`${at.name} · GO IN AND AIM AT THE CLERK`);
  },
  range: () => { cityLife(); if (!onFoot.active) useVehicle(); if (onFoot.active) modes.startRange(onFoot.x, onFoot.z, onFoot.camYaw); },
  holdout: () => { cityLife(); modes.startHoldout(); },
};
/* Just drive is the one card that keeps the city quiet (easy = difficulty.js
   JUST DRIVE). The others are the game proper, so they bring its background
   back -- patrol calls, far sirens and gunfire, street voices -- without
   touching stars, damage or the fire-on-sight level. */
function cityLife() {
  DIFF = withCity(DIFF);
  traffic.difficulty = DIFF;
  console.info(`difficulty: ${DIFF.name.toUpperCase()} (city life on)`);
}

const start = () => {
  if (!started && qualityPending()) {
    reloadQuality();   // apply an explicit menu change once
    return;
  }
  if (!started) { if (!TOUCH) grabPointer(); started = true; hud.dismiss(); guideOn = menuMode === 'free'; if (MENU_MODES[menuMode]) setTimeout(MENU_MODES[menuMode], 500); }
  unlockSound();
};
hud.overlay.addEventListener('click', start);
if (TOUCH) hud.overlay.addEventListener('pointerdown', start);   // a tap fires click late or not at all when the finger moves
canvas.addEventListener('click', start);
if (boot) boot.addEventListener('click', start);
addEventListener('keydown', start, { once: true });
function unlockSound() {
  if (audio.context()) return;
  try {
    audio.resume()?.catch(e => console.warn('Audio resume:',e.message));
  } catch (e) { console.warn('Audio start:', e.message); }
}
// A browser may interrupt Web Audio on tab switches or output changes.
// Retry in the trusted gesture even when a map or menu consumes the event.
for (const event of ['keydown','pointerdown','touchend']) {
  addEventListener(event, e => {
    if (!e.repeat && !audio.muted) unlockSound();
  }, {capture:true, passive:true});
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && started && !audio.muted) unlockSound();
});

// ---- cinematic capture ----
let ROUTE = buildRoute([
  { go: 2, turn: 'R' }, { go: 2, turn: 'L' }, { go: 3, turn: 'L' },
  { go: 2, turn: 'R' }, { go: 3, turn: 'R' }, { go: 3, turn: null },
]);
let film = null;

async function startFilm({ record = true, bench = false } = {}) {
  if (film) return;
  const foot = boardForFilm(onFoot, rail);   // it films your car: for as long as it runs you are in it (game/player.js)
  resetCar(car);
  const start = ROUTE[0], next = ROUTE[Math.min(2, ROUTE.length - 1)];
  car.x = start[0]; car.z = start[1];
  car.yaw = Math.atan2(-(next[1] - start[1]), next[0] - start[0]);
  if (foot) rail?.update?.(0, car.x, car.z, onFoot);   // the tunnel's lid and the hall's lamps are not for up here
  if (foot && world.bring) world.bring(car.x, car.z); else world.update(car.x, car.z);

  const pilot = new Autopilot(ROUTE, { cruise: 26 });
  /* The benchmark rides the normal chase camera: the film's flyby stands
     11.5 m off the road (inside the buildings on a Tokyo street) and its
     33 s of shots ended the film -- and the drive -- before the 30 s
     measurement did (2026-09-25, "F9 is directed towards the buildings"). */
  const shots = bench ? null : new Cinematic();
  if (bench) spawnSnap = true;   // land the chase camera behind the car at its new spot
  const recorder = record && Recorder.supported() ? new Recorder(canvas, { fps: 30 }) : null;
  document.body.classList.add('filming');
  audio.mute(true);
  if (recorder) recorder.start();
  film = { pilot, shots, recorder, foot };
  return film;
}

async function stopFilm({ download = true } = {}) {
  if (!film) return null;
  const { recorder, foot } = film;
  film = null;
  if (backFromFilm(onFoot, foot, rail)) world.bring?.(onFoot.x, onFoot.z);      // and the city is yours again
  document.body.classList.remove('filming');
  audio.mute(false);
  camera.fov = 58; camera.updateProjectionMatrix();
  if (!recorder) return null;
  const blob = await recorder.stop();
  if (download && blob) Recorder.download(blob);
  return blob;
}

// ---- automated feature tour & video recorder ----
const featureTour = new FeatureTour({
  car,
  chase,
  get onFoot() { return onFoot; },
  get weapon() { return weapon; },
  get hud() { return hud; },
  get phone() { return phone; },
  get activeVehicle() { return activeVehicle; },
  get canvas() { return canvas; },
  warp: (x, z, yaw) => {
    if (onFoot.active) {
      onFoot.enter();
      if (hero) hero.visible = true;
    }
    if (activeVehicle && activeVehicle !== carVehicle) {
      activeVehicle.exit();
      activeVehicle = carVehicle;
      window._activeVehicle = activeVehicle;
      car.type = 'car';
    }
    window.__warp(x, z, yaw);
  },
  stepOutOfVehicle: () => {
    if (activeVehicle && activeVehicle !== carVehicle) {
      activeVehicle.exit();
      activeVehicle = carVehicle;
      window._activeVehicle = activeVehicle;
      car.type = 'car';
      if (hero) hero.visible = false;
      onFoot.exit({
        x: car.x,
        z: car.z,
        yaw: car.yaw || 0,
      }, (x, z) => Math.max(world.district?.elevationAt?.(x, z) ?? 0, groundHeightAt(x, z)), walkSolid);
      if (hero) hero.visible = true;
    } else if (!onFoot.active) {
      exitCarOnFoot();
      if (hero) hero.visible = true;
      car.throttle = 0; car.brake = 1; car.hand = 1;
    }
  },
  equipWeapon: (kind) => {
    held = 'gun';
    weapon.reserve[kind] = Math.max(weapon.reserve[kind] || 0, 120);
    weapon.mags[kind] = ARSENAL[kind]?.mag || 30;
    weapon.switchTo(kind);
    refreshHeldGun();
    if (heldGun) heldGun.visible = true;
  },
  fireWeapon: () => {
    held = 'gun';
    if (heldGun) heldGun.visible = true;
    weapon.ammo = Math.max(weapon.ammo, 1);
    pullTrigger();
  },
  throwGrenade: () => {
    held = 'grenade';
    grenades.count = Math.max(grenades.count, 5);
    pullTrigger();
  },
  spawnAndEnterTank: () => {
    if (onFoot.active) onFoot.enter();
    if (activeVehicle && activeVehicle !== carVehicle) activeVehicle.exit();
    const px = onFoot.active ? onFoot.x : car.x;
    const pz = onFoot.active ? onFoot.z : car.z;
    const tank = dispatch?.requestTank({ x: px, z: pz, yaw: car.yaw }, 0);
    if (tank) {
      tank.enter(hero);
      activeVehicle = tank;
      window._activeVehicle = activeVehicle;
      car.type = 'tank';
      if (hero) hero.visible = false;
      car.throttle = 0; car.brake = 1; car.hand = 1; car.vx = 0; car.vz = 0;
      chase.snap(tank);
    }
    return tank;
  },
});

window.featureTour = featureTour;
window.startFeatureTour = () => {
  if (!started) start();
  featureTour.start();
};

const tourParam = new URLSearchParams(location.search);
if (tourParam.has('tour') || tourParam.get('record') === 'tour') {
  setTimeout(() => {
    window.startFeatureTour();
  }, 2200);
}

function applyPerk(persona) {
  window._activePersona = persona;
  if (!persona) return;
  if (persona.id === 'valerie') {
    car.steerBoost = 1.15;
    car.ramForce = 1.1;
    car.cashMult = 1.15;
  } else if (persona.id === 'maya') {
    car.steerBoost = 1.25;
    car.ramForce = 1.0;
    car.cashMult = 1.1;
  } else if (persona.id === 'leo') {
    car.steerBoost = 1.35;
    car.ramForce = 1.0;
    car.cashMult = 1.0;
  } else if (persona.id === 'marcus') {
    car.steerBoost = 1.0;
    car.ramForce = 1.0;
    car.cashMult = 1.2;
  } else if (persona.id === 'jax') {
    car.steerBoost = 1.0;
    car.ramForce = 1.6;
    car.cashMult = 1.0;
  }
}
applyPerk(NAMED_CHARACTERS[0]);

const onInputAction = (action) => {
  idleT = 0;
  if (photo.on && !photoAllows(action)) return;
  if (action === 'menu') { openMenu(); return; }
  if (menu.open) return;
  if (storyCast?.on && !['mute', 'map', 'phone', 'chatClose'].includes(action)) { storyCast.skip(); return; }
  coach.action(action);
  if (action === 'use' && nextUp?.inRing) { startNext(); return; }
  // C: cycle the chase camera; on foot it is the crouch toggle. (The handler was lost in a headlight edit; the key still sent 'camera'.)
  if (action === 'camera') {
    if (onFoot.bus) onFoot.bus.camera();
    else if (onFoot.bike) onFoot.bike.camera();
    else if (onFoot.active) { crouch = !crouch; onFoot.crouch = crouch; hud.flash(crouch ? 'CROUCH' : 'STAND'); }
    else if (!activeVehicle?.customRig) {   // the helicopter (C is down there) and the tank bring their own
      chase.cycle();
      const inside = chase.inside(car); if (inside !== settings.first) { settings.set('first', inside); onFoot.setFirst(inside); }
      if (inside) hud.flash('COCKPIT');
    }
  }
  if (action === 'lights' && onFoot.bike) { onFoot.bike.lamps(); return; }
  if (action === 'horn' && bikes?.rush?.on && onFoot.bike) { bikes.kick(); return; }      // a thumb and a pad kick with the bell's button
  if (action === 'horn' && onFoot.bike) { onFoot.bike.bell(); crowd?.people.forEach((p) => { if (p.live && !p.down && !p.scene && Math.hypot(p.x - onFoot.x - Math.cos(onFoot.yaw) * 5, p.z - onFoot.z + Math.sin(onFoot.yaw) * 5) < 4) p.panic = Math.max(p.panic || 0, 0.7); }); return; }
  if (action === 'lights' && onFoot.active) {        // H on foot: the next small natural movement (game/habits.js); in the car it is the lamps
    const did = onFoot.character?.human?.habit?.();
    hud.flash(did ? did.replace(/_/g, ' ').toUpperCase() : 'STAND STILL WITH EMPTY HANDS');
    return;
  }
  if (action === 'lights') {
    car.lightsUser = true;
    if (!car.headlights) {
      car.headlights = true;
      car.headlightMode = 'low';
      hud.flash('HEADLIGHTS · ON');
    } else if (car.headlightMode === 'low') {
      car.headlightMode = 'high';
      hud.flash('HEADLIGHTS · HIGH');
    } else {
      car.headlights = false;
      car.headlightMode = 'low';
      hud.flash('HEADLIGHTS · OFF');
    }
  }
  if (action === 'photo') {
    if (!photo.on) { if (phone?.open) phone.toggle(false); if (hud.mapOpen) hud.toggleMap(); firing = aiming = false; }   // their keys are the camera's now
    photo.toggle();
  }
  // \ : cinematic HUD -- speed and objective only (style.css body.cinematic)
  if (action === 'cinematic' && started) hud.flash(hud.setCinematic() ? 'CINEMATIC HUD' : 'HUD RESTORED');
  if (action === 'tour' && DEBUG_KEYS) {   // O and T are dev tools: ?debug only
    if (featureTour.active) featureTour.stop();
    else window.startFeatureTour();
  }
  if (action === 'phone') phone?.toggle();
  if (action === 'intel') intelScanner?.toggle();
  if ((action === 'sedan' || action === 'pass') && garage && activeVehicle===carVehicle && !onFoot.active) {
    if(car.speed>1.5) { hud.flash('STOP THE CAR FIRST'); return; }
    if (action === 'sedan') { garage.nextSedan(); return; }
    if(!world.pass) {
      const url=new URL(location.href);
      url.searchParams.delete('compact');
      url.searchParams.set('fullmap','1');url.searchParams.set('pass','1');
      location.assign(url);return;
    }
    if(car.z<0) warpTo(2354,1408,-Math.PI/2);
    else {
      const p=passRoad[12];warpTo(p.x,p.z,p.yaw);
      hud.flash('KESAR PASS · 4 LOOPS · '+(summit.d/1000).toFixed(1)+' KM');
    }
    return;
  }
  if (action === 'garage') garage?.browse();
  if (action === 'buy') garage?.act();
  if (action === 'map') hud.toggleMap();
  if (action === 'radio') radio?.cycle();
  if (action === 'reset') {
    const h=world.pass && passAt(car.x,car.z);
    if(h) {
      const pt=passRoad[h.i]; warpTo(pt.x,pt.z,pt.yaw);
    } else respawnCar();
  }
  if (action === 'mile') startHalsteadMile();
  if (action === 'track') startCircuitRace();
  /* T: time of day, for everyone (2026-09-25, owner: "enable time to play
     day time too"). Steps through five set pieces instead of +3 h, so two
     presses from a night boot is morning, not 04:00. The choice persists
     (hb.clock, saved every 5 s and on pagehide). */
  if (action === 'time') {
    const SET = [[8.5, 'MORNING'], [12.5, 'MIDDAY'], [16.85, 'AFTERNOON'], [17.7, 'GOLDEN HOUR'], [19.3, 'SUNSET'], [22.5, 'NIGHT']];
    const i = SET.findIndex(([h]) => h > clock.hour + 0.05);
    const [h, name] = SET[i < 0 ? 0 : i];
    clock.hour = h;
    hud.flash(`${name} · ${clock.formattedTime} · T for the next`);
  }
  if (action === 'focus' && focusAllowed()) {
    const r = focus.toggle();
    if (r === 'empty') hud.flash(onFoot.active ? 'FOCUS EMPTY · hits fill it, headshots most' : 'FOCUS EMPTY · near misses and drifts fill it');
    else audio.hitmark?.();
  }
  if (action === 'horn' && !onFoot.active) {
    // your horn: heard, and answered -- pedestrians ahead break for the kerb, the car in front picks up for three seconds
    audio.horn?.(0, 0);
    const fx = Math.cos(car.yaw), fz = -Math.sin(car.yaw);
    crowd?.panic(car.x + fx * 7, car.z + fz * 7, 7);
    if (crowd && DIFF.pedVoices && Math.abs(car.fwdSpeed || 0) > 3 && crowd.people.some((p) => p.live && !p.down && Math.hypot(p.x - car.x - fx * 7, p.z - car.z - fz * 7) < 7)) chatter?.civilian?.('horn');   // somebody ahead answers
    for (const v of traffic.cars) {
      if (!v.live) continue;
      const dx = v.x - car.x, dz = v.z - car.z, along = dx * fx + dz * fz, side = Math.abs(-dx * fz + dz * fx);
      if (along > 2 && along < 16 && side < 3) { v.baseCruise ??= v.cruise; v.cruise = Math.max(v.cruise, v.baseCruise * 1.3); v.fleeT = 3; }
    }
  }
  if (action === 'weapon0') { held = 'fists'; hud.flash('FISTS'); if (heldGun) heldGun.visible = false; }
  else if (action === 'weapon5') { held = 'grenade'; hud.flash(`GRENADES · ${grenades.count}`); if (heldGun) heldGun.visible = false; }
  else if (action.startsWith('weapon')) {
    const idx = +action.slice(6) - 1;
    const kind = WEAPON_KINDS[idx === 5 ? 4 : idx];   // 1-4 the first four guns, 6 the sniper (5 is grenades)
    if (kind && !carries(weapon, kind)) { hud.flash(`NO ${ARSENAL[kind].name} · BUY ONE ON THE PHONE${TOUCH ? '' : ' (M)'}`); return; }
    held = 'gun';
    if (kind && weapon.switchTo(kind)) { refreshHeldGun(); audio.click?.(); hud.flash(`${ARSENAL[kind].name} · ${weapon.ammo}/${ARSENAL[kind].mag}`); }
  }
  if (action === 'nextgun' || action === 'prevgun') {
    // pad D-pad: step through the slots the digit keys pick, in the HUD's order
    const slots = ['weapon0', 'weapon1', 'weapon2', 'weapon3', 'weapon4', 'weapon6', 'weapon5'];
    const at = held === 'fists' ? 0 : held === 'grenade' ? 6 : 1 + WEAPON_KINDS.indexOf(weapon.kind);
    const step = action === 'nextgun' ? 1 : 6;
    let to = (at + step) % 7;
    while (to % 6 && !carries(weapon, WEAPON_KINDS[to - 1])) to = (to + step) % 7;      // past the guns you do not have; fists and grenades always answer
    onInputAction(slots[to]);
  }
  if (action === 'reload' && weapon.reload()) { hud.flash('RELOADING…'); audio.reload?.(weapon.spec.reload); }
  if (action === 'wardrobe') {
    if (!onFoot.active) hud.flash('F TO STEP OUT · K TO CUSTOMIZE · SHIFT + K FOR CAST');
    else if (!photo.on && !hud.mapOpen) closet.show();
  }
  if (action === 'avatar' && onFoot.character) {
    /* The build prunes /models/avatar (vite.config.js DIST_PRUNE: unlicensed
       dev fixtures), so in it the wardrobe personas would ask for a 404 --
       the first K press (Valerie) left you with no body at all. The shipped
       cast skips them; dev keeps all five. */
    const cast = shippedPersonas(NAMED_CHARACTERS, import.meta.env.PROD);
    window._charIdx = ((window._charIdx || 0) + 1) % cast.length;
    const persona = cast[window._charIdx];
    onFoot.character.swap(persona.index);
    applyPerk(persona);
    hud.flash(`${persona.name} (${persona.role}) · ${persona.perk}`);
  }
  if (action === 'mute') {
    muted = !muted; audio.mute(muted); if (!muted) unlockSound(); hud.flash(muted ? 'MUTED' : 'SOUND ON');
    try { saves.setItem('hb.muted', muted ? '1' : '0'); } catch { /* private mode */ }
  }
  if (action === 'skip') { if (story?.active?.guided) story.abandon(); else if (nextUp?.hide()) hud.flash('STORY HIDDEN UNTIL NEXT TIME · JOBS ARE ON YOUR PHONE (M)'); }
  if (action === 'offline') saveOffline();
  if (action === 'use' && onFoot.bus) { busRide.use(); return; }
  if (action === 'use' && bikes?.rush?.offer(onFoot.active ? onFoot : car) && (!onFoot.active || onFoot.bike || !bikes.prompt())) { startBikeRush(); return; }
  if (action === 'use' && !(onFoot.bike ? onFoot.bike.use() : onFoot.active && !onFoot.door && (rail?.use(onFoot) || robbery?.use(onFoot.x, onFoot.z) || bikes?.use() || (!carCloser() && busRide?.use())))) useVehicle();
  if (action === 'room') joinRoom(roomFromUrl());
  if (action === 'fire') pullTrigger();
  if (action === 'run') { const at = onFoot.active ? onFoot : activeVehicle ?? car; if (isRacewayArea(at.x, at.z)) { startCircuitRace(); return; } }      // where you are, not where you left the car
  if (action === 'run' && mission && !photo.on) {   // photo mode uses G to cycle grade filters (photo.js); the run toggle stays out of it
    if (!started) { started = true; hud.dismiss(); }
    if (net) {                                   // a room races; alone you work
      if (mission.active) mission.stop('RUN ABANDONED');
      else if (!raceRefused(traffic, hud)) { sitOut = false; mission.start(car); net.race({ k: 'start', seed: mission.seed }); }
    } else jobs?.toggle(car);
  }
  if (action === 'chat') {
    if (document.pointerLockElement) document.exitPointerLock();
    chat?.toggle();
  }
  if (action === 'chatClose') {
    chat?.close();
  }
  if (action === 'film') { if (film) stopFilm(); else { started = true; hud.dismiss(); startFilm(); } }
  // V: cinematic angles for recording while Arun drives. Not on foot, not from the helicopter/tank (they own customRig).
  if (action === 'view') setView(!settings.first, true);
  if (action === 'video') { if (!onFoot.active && (!activeVehicle || activeVehicle === carVehicle)) video.cycle(); }
};
/* Every way of turning the view, by the player's own settings. dy > 0 looks down. */
const settings = new Settings();
audio.volume(settings.volume);
/* First person or third, the same choice on foot, on a bicycle and in a car (whose first person is the cockpit rig). Remembered. */
function setView(first, say = false) {
  if (settings.first !== first) settings.set('first', first);
  onFoot.setFirst(first);
  if (!activeVehicle?.customRig && chase.inside(car) !== first) chase.sit(first);
  if (say) hud.flash(first ? 'FIRST PERSON' : 'THIRD PERSON');
}
const cameraFollows = () => { onFoot.follow = chase.follow = settings.follow; };
cameraFollows(); setView(settings.first);
/* What another tab changed before it was closed, into the game that is running (game/takenOver.js). */
saves.takes((keys) => takenOver(keys, {
  settings, settled() { audio.volume(settings.volume); cameraFollows(); setView(settings.first); }, coach, story, garage, character: onFoot.character, buzz: kit?.buzz,
  arsenal(d) { restoreArsenal(d); lastArsenalJson = ''; if (held === 'gun') refreshHeldGun(); }, mute(on) { muted = on; audio.mute(on); }, quality(name) { qualityChosen = QUALITY_NAMES.includes(name) ? name : 'auto'; drawQualityLine(); },
}), saveArsenal);
addEventListener('mousedown', (e) => { if (e.button !== 1 || menu.open || photo.on) return; e.preventDefault(); if (onFoot.active) onFoot.recentre(); else chase.home(); });
function look(dx, dy) {
  if (menu.open) return;
  const [x, y] = settings.turn(dx, dy);
  if (photo.on) photo.look(x, y); else if (onFoot.active) onFoot.look(x, y); else chase.look(x, y);
}
const input = createInput(onInputAction, { chatAllowed: () => !photo.on }); keysHere(window, TOUCH);
/* Touch controls (game/touch.js): read each frame and merged over keyboard+pad
   the way the pad merges over the keyboard; look drags feed the same look()
   the pointer-lock mouse does. */
const touch = kit?.createTouch(onInputAction, {
  onLook: (dx, dy) => { idleT = 0; aimTurned = performance.now(); const k = kit.aim.drag(aimAt); look(dx * k, dy * k); },
  onFire: (down) => { if (down && !firing) aimSince = performance.now(); firing = down; },
  onAim: (on) => { if (on) { aimSince = performance.now(); raiseGun(); } aiming = on; },
  onInput: () => { idleT = 0; start(); },
  onTick: () => kit.buzz.play('tick'),
}) ?? null;
/* What the thumb's buttons should say right now (game/touch.js layoutFor). */
let offer = null, offerIn = 0;
function touchLayout(dt) {
  const v = activeVehicle && activeVehicle !== carVehicle ? activeVehicle : null, foot = onFoot.active;
  if ((offerIn -= dt) <= 0) { offerIn = 0.2; offer = foot ? useOffer() : null; }
  const fit = garage?.browsing ? garage.offer() : null, speed = Math.abs((v ?? car).fwdSpeed || 0);
  touch.set({
    mode: onFoot.bike ? 'bike' : foot ? 'foot' : v?.type === 'helicopter' ? 'heli' : v?.type === 'tank' ? 'tank' : 'drive',
    rush: !!bikes?.rush?.on, moto: onFoot.bike?.kind === 'moto', held, gun: weapon.spec.name, ammo: weapon.ammo, reserve: weapon.reserveNow, reloading: weapon.reloading, grenades: grenades.count, crouch,
    use: offer, buy: fit, canExit: onFoot.bike ? true : v ? v.type !== 'helicopter' || v.landed || v.altitudeAboveGround <= 3.5 : speed <= 4, stopped: speed < 1 && !touch.state.gas,
    nos: !!onFoot.bike || !!garage?.hasNos, focus: !focusAllowed() ? null : focus.on ? 'on' : focus.meter >= FOCUS.minStart ? 'ready' : null, skip: !!story?.active?.guided || !!nextUp?.shown,
  });
}
/** A car you could get into is nearer than the bus's doors: F is for the car. */
function carCloser() {
  if (!onFoot.active || onFoot.bus) return false;
  const by = (v) => Math.hypot(v.x - onFoot.x, v.z - onFoot.z);
  return by(car) < 4.2 || !!garage?.left?.near(onFoot.x, onFoot.z, 4.2, onFoot.y) || traffic.cars.some((v) => v.live && v.style !== 'bus' && by(v) < 4.2) || traffic.police.some((v) => v.live && by(v) < 4.2);
}
/** The verb for USE on foot, or null: the railway's and the shops' own line, else a car you can reach (useVehicle's distances). */
function useOffer() {
  if (onFoot.door || onFoot.script || onFoot.vault || onFoot.swimming || onFoot.climb) return null;
  const said = useVerb(nextUp?.line(true)) ?? useVerb(rail?.prompt(onFoot)) ?? useVerb(robbery?.prompt());
  if (said || rail?.at) return said;
  if (onFoot.bus) return busRide.offer() ? 'RING THE BELL' : null;
  if (bikes?.prompt()) return 'RIDE';
  if (!carCloser()) { const b = busRide?.offer(); if (b) return b === 'on' ? 'GET ON THE BUS' : 'WAVE THE BUS DOWN'; }
  if (bikes?.rush?.offer(onFoot)) return 'RACE';
  const by = (x, z) => Math.hypot(x - onFoot.x, z - onFoot.z);
  if (dispatch?.dispatchedVehicles?.some((v) => by(v.x, v.z) < (v.type === 'helicopter' ? 8.5 : 5.5)) || (heli?.landed && by(heli.pos.x, heli.pos.z) < 9)) return 'GET IN';
  const other = Math.min(...[...traffic.cars, ...traffic.police].map((v) => (v.live ? by(v.x, v.z) : Infinity)), 4.2);
  if (by(car.x, car.z) < other || garage?.left?.near(onFoot.x, onFoot.z, other, onFoot.y)) return 'GET IN';
  if (other < 4.2) return 'TAKE CAR';
  return world.nearbyParked?.(onFoot.x, onFoot.z).some((p) => p.tag === 'parked' && p.index !== undefined && by(p.x, p.z) < 4.2) ? 'BREAK IN' : null;
}
/* The cast in the street (game/storyCast.js): who should be there now, and whether it is a moment to stand and talk. */
let storyCast = null;
const _you = {}, _wants = []; let opening = null;
function sceneYou() { const f = onFoot.active, q = f ? onFoot : activeVehicle ?? car; return Object.assign(_you, { x: q.x, z: q.z, yaw: q.yaw, onFoot: f, speed: f ? onFoot.speed || 0 : Math.hypot(q.vx || 0, q.vz || 0) }); }
function sceneCalm() { return started && !titleOn && _facts.free && !_facts.hot && !(traffic.wanted > 0) && !_facts.at && !_facts.inside && !onFoot.bike && !onFoot.bus && !flying && !menu.open && !photo.on && !film && !featureTour?.active && !phone?.open && !hud.mapOpen && !closet.open && !scripted(); }
function storyWants() {
  _wants.length = 0; const s = story?.active?.steps[story.stepIdx];
  if (story?.firstDue && !story.active && _facts.free) _wants.push({ who: 'mika', at: opening ??= { x: sceneYou().x, z: sceneYou().z } });      // the first job is brought to you, by somebody
  else if (s?.meet) _wants.push({ who: s.meet, at: s.target });
  else if (!story?.active && nextUp?.shown && !nextUp.def.guided) { const who = giverOf(nextUp.def); if (who) _wants.push({ who, at: nextUp.spot }); }
  return _wants;
}
addEventListener('pointerdown', () => { if (storyCast?.on) storyCast.skip(); });
addEventListener('keydown', (e) => { if (storyCast?.on && !e.repeat && e.code === 'Space') storyCast.skip(); });      // a tap between two frames is a tap
/** The next story begins: F in its ring, or stopping there. */
function startNext() { story.startMission(nextUp.begin(), onFoot.active ? onFoot : activeVehicle ?? car); }
/** The keys at the bottom of the screen (game/coach.js). A thumb's buttons say it themselves. */
const _doing = {};
let verb = null, verbIn = 0;
function coachLine(dt, c) {
  const foot = onFoot.active, f = _doing, v = activeVehicle ?? car;
  if ((verbIn -= dt) <= 0) {
    verbIn = 0.15;
    const own = /F · (.+)$/.exec((nextUp?.inRing ? nextUp.line(foot) : null) ?? (foot ? rail?.prompt(onFoot) ?? robbery?.prompt() : null) ?? '');
    verb = onFoot.bike ? 'GET OFF' : own ? own[1] : foot ? useOffer() : Math.abs(v.fwdSpeed || 0) < 1 && !(flying && !flying.landed) ? 'GET OUT' : null;
  }
  f.quiet = !started || titleOn || photo.on || !!film || !!phone?.open || hud.mapOpen || menu.open || closet.open || dying > 0 || wastedAnim !== 0 || bustFlash > 0;
  f.foot = foot && !onFoot.bike; f.wet = foot && !!onFoot.motion.swim; f.verb = verb; f.speed = onFoot.speed || 0; f.moving = !hands.busy && !!(c.throttle || c.brake || c.steer); f.run = !!c.hold; f.armed = held === 'gun'; f.busy = traffic.wanted > 0 || aiming || hands.busy || !!robbery?.inside;
  hud.setPrompt(coach.update(dt, f));
}
/* Aim help for a thumb (phone/aim.js): who is under the sights, and the view leaning to them. */
let aimAt = null, aimSince = -1e9, aimTurned = -1e9;
const _aimList = [], _aimDir = new THREE.Vector3();
function aimHelp(dt) {
  aimAt = null;
  if (!onFoot.active || held !== 'gun' || !(aiming || firing) || photo.on) return;
  _aimList.length = 0;
  for (const v of traffic.police) if (v.live && v.deployed && !v.down && v.officer?.visible) _aimList.push({ x: v.officer.position.x, y: v.officer.position.y + (v.pose === 'crouch' ? 0.75 : 1.15), z: v.officer.position.z, kind: 'officer' });
  modes?.targets(_aimList); roadblock?.targets?.(_aimList); robbery?.targets(_aimList); traffic.markTargets?.(_aimList);
  const off = onFoot.shoulder ?? 0, ox = onFoot.x + Math.sin(onFoot.camYaw) * off, oz = onFoot.z + Math.cos(onFoot.camYaw) * off, oy = (onFoot.y || 0) + 1.35, now = performance.now();   // where pullTrigger shoots from
  camera.getWorldDirection(_aimDir);
  const t = kit.aim.nearest(_aimList, ox, oy, oz, _aimDir);
  if (!t) return;
  const yaw = Math.atan2(-_aimDir.z, _aimDir.x) + t.yaw, up = Math.asin(_aimDir.y) + t.up, c = Math.cos(up);
  if (!rail?.at && world.nearbyBuildings && firstBuildingHit(ox, oy, oz, Math.cos(yaw) * c, Math.sin(up), -Math.sin(yaw) * c, world.nearbyBuildings(ox, oz), t.d) < t.d - 0.5) return;   // not through a wall
  aimAt = t;
  const [dy, dp] = kit.aim.pull(t, (now - aimSince) / 1000, now - aimTurned < 90, dt);
  onFoot.camYaw += dy; onFoot.camPitch -= dp;            // positive camPitch looks down
}
window.__touch = touch;   // the harness reads touch.state (a phone has no console)

/* The pause menu (ui/menu.js). Alone, everything stops: no frame is simulated or
   drawn, performance.now() stands still (core/stopClock.js) and the sound is
   held. In a room the others drive on, so only your hands leave the controls. */
const clockwork = stopClock();
let buzzed = 0;
let menuLock = false, lockLostAt = -1e9, pauseDraw = false;
const menu = createMenu(settings, {
  rush: () => startBikeRush(),
  onOpen() {
    menuLock = document.pointerLockElement === canvas;
    if (menuLock) document.exitPointerLock();
    letGo(); story?.talk?.hold(true);
    if (!net) { pauseDraw = true; clockwork.stop(); audio.hold(true); }
  },
  onClose() {
    clockwork.start(); audio.hold(false); letGo(); story?.talk?.hold(false);
    lastTime = performance.now(); idleT = 0; pixels?.reset();
    if (!TOUCH && menuLock) grabPointer();
  },
  changed: (name) => { if (name === 'volume') audio.volume(settings.volume); if (name === 'follow') cameraFollows(); },
  live: () => !!net,
  phone: kit,
  quality: { label: () => qualityLabel(qualityChosen) + (qualityChosen === 'auto' ? ` (${quality.name})` : ''), next: nextQuality,
    pending: () => (qualityChosen === 'auto' ? quality.source === 'saved' || quality.source === 'url' : qualityChosen !== quality.name), apply: reloadQuality },
});
const letGo = () => { input.release(); touch?.release(); firing = clicked = aiming = false; photo.keys = {}; };
/* The browser may refuse the pointer (too soon after Escape, a headless run): a click on the picture asks again. */
function grabPointer() {
  if (document.pointerLockElement !== canvas) { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* no pointer to lock */ } }
}
/* The map and the phone are for clicking: with the pointer locked there was no
   cursor to click with. Let go of it while one is up, take it back after. */
let freed = false, letLoose = false;
function screenUp(open) {
  if (TOUCH) return;
  firing = clicked = aiming = false;
  if (open) { if (document.pointerLockElement === canvas) { freed = letLoose = true; document.exitPointerLock(); } }
  else if (freed && !hud.mapOpen && !phone?.open && !menu.open && !choosing) { freed = false; grabPointer(); }
}
hud.onMap = letMouse = screenUp;
/* A button let go outside the window is never heard of: without this you came back still aiming, and walked. */
addEventListener('blur', () => letGo());
const scripted = () => !!(dying || wastedAnim || performance.now() < controlsLockedUntil);
const screenNow = () => ({ menu: menu.open, started: started && !titleOn && !boot, dialog: closet.open, chat: !!chat?.isOpen, film: !!film || !!featureTour?.active, bench: !!document.getElementById('bench'), map: hud.mapOpen, phone: !!phone?.open, photo: photo.on, scripted: scripted() });
function openMenu() {
  const s = screenNow();
  if (!s.started || s.menu || s.dialog || s.film || s.bench || s.scripted) return;
  menu.show(flying ? 'HELICOPTER' : TOUCH ? 'TOUCH' : padSeen ? 'GAMEPAD' : onFoot.bike ? (onFoot.bike.kind === 'moto' ? 'MOTORBIKE' : 'BICYCLE') : onFoot.active ? 'ON FOOT' : 'CAR');
}
if (kit) {
  kit.dressHud(hud);
  /* Another app, a call, the lock button, or held upright: hands off, the menu up, silence. */
  kit.keepAwakeAndTidy({
    playing: () => started && !titleOn && !boot,
    leave() { letGo(); openMenu(); audio.hold(true); },
    back() { lastTime = performance.now(); pixels?.reset(); if (!menu.open || net) { audio.hold(false); if (started && !audio.muted) unlockSound(); } },
  });
}
let padSeen = false;
addEventListener('gamepadconnected', () => { padSeen = true; });
/* First in line (capture): an open menu keeps every key to itself, and Escape
   closes the topmost thing before it asks for the menu. */
addEventListener('keydown', (e) => {
  if (!menu.open && e.code !== 'Escape') return;
  const to = e.code === 'Escape' && !e.repeat ? escapeTo(screenNow()) : null;
  if (menu.open) e.stopImmediatePropagation();
  if (!to) return;
  e.preventDefault();
  if (to === 'resume') { if (e.timeStamp - lockLostAt > 300) menu.close(); }   // the Escape that freed the pointer opened the menu; it does not also close it
  else if (to === 'map') hud.toggleMap();
  else if (to === 'phone') phone.toggle(false);
  else if (to === 'photo') onInputAction('photo');
  else openMenu();
}, true);
/* With the pointer locked the browser keeps Escape for itself: losing the lock
   with nothing else open IS the Escape. */
document.addEventListener('pointerlockchange', (e) => {
  if (document.pointerLockElement) { if (hud.mapOpen || phone?.open || menu.open || closet.open || choosing) { if (choosing) freed = true; letLoose = true; document.exitPointerLock(); } return; }
  const ours = letLoose; letLoose = false;
  if (ours || menu.open || escapeTo(screenNow()) !== 'menu') return;
  lockLostAt = e.timeStamp;
  openMenu();
  menuLock = true;
});

/* The pad on the clickables (ui/padnav.js), topmost layer first. The map's
   clicks are positions, so it gets a crosshair; the touchpad that opened it
   closes it. The phone is not modal: you can still drive with it up. */
const padNav = createPadNav(() =>
  menu.open ? { root: menu.el, modal: true, toggle: 9, back: () => menu.close() }
  : !hud.overlay.classList.contains('gone') ? { root: hud.overlay, modal: true }
  : hud.mapOpen ? { root: hud.mapEl, modal: true, cursor: true, toggle: 17, back: () => hud.toggleMap() }
  : phone?.open ? { root: phone.el, back: () => phone.toggle(false) }
  : null);
// a pad shows itself on its first button press: swap the title card's key legend for its own
addEventListener('gamepadconnected', () => {
  document.querySelector('#hud .keys:not(.pad)')?.setAttribute('hidden', '');
  document.querySelector('#hud details')?.setAttribute('hidden', '');   // ALL CONTROLS lists keyboard keys: the pad legend replaces both
  document.querySelector('#hud .keys.pad')?.removeAttribute('hidden');
});

/* Mouse look. Pointer lock so the view keeps turning past the screen edge;
   click to grab, Escape to let go, and the rig recentres when you drive on. */
canvas.addEventListener('click', () => {
  if (TOUCH) return;   // touch looks by dragging (game/touch.js); a phone has no pointer to lock
  grabPointer();
});
addEventListener('mousedown', (e) => {
  /* A fist needs no pointer: the browser may have refused it, and the click that asks for it back used to be a punch nobody threw. */
  if ((document.pointerLockElement !== canvas && !(e.target === canvas && !TOUCH && held === 'fists' && onFoot.active)) || e.button !== 0 || photo.on) return;
  if (onFoot.bus) return;
  if (onFoot.bike) { bikes?.kick(); return; }
  firing = clicked = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; if (e.button === 2) aiming = false; });
addEventListener('mousedown', (e) => {
  if (document.pointerLockElement === canvas && e.button === 2 && !photo.on) {
    aiming = true;
    raiseGun();
  }
});
/** Raising a gun clears the pavement around you, GTA-style. */
function raiseGun() {
  if (onFoot.active && held === 'gun') { crowd?.panic(onFoot.x, onFoot.z, 9); if (crowd?.people.some((p) => p.live && !p.down && Math.hypot(p.x - onFoot.x, p.z - onFoot.z) < 9)) chatter?.civilian?.('gun'); }
}
addEventListener('contextmenu', (e) => { if (document.pointerLockElement === canvas) e.preventDefault(); });

addEventListener('mousemove', () => { idleT = 0; });   // ANY mouse movement is input to the idle camera, locked pointer or not
addEventListener('keydown', () => { idleT = 0; });
addEventListener('mousedown', () => { idleT = 0; });
addEventListener('mousemove', (e) => {
  /* Not caught (a pad or a key started it, or the browser said no): the mouse still looks round while nothing is open. It used to do nothing until a second click, and nothing said so. */
  if (document.pointerLockElement !== canvas && (TOUCH || escapeTo(screenNow()) !== 'menu')) return;
  look(e.movementX, e.movementY);
});

addEventListener('orientationchange', () => setTimeout(() => dispatchEvent(new Event('resize')), 60));   // iOS reports the old size on the event itself
window.visualViewport?.addEventListener('resize', () => dispatchEvent(new Event('resize')));
addEventListener('resize', () => {
  if (renderer.domElement.width===Math.floor(innerWidth*drawScale()) &&
      renderer.domElement.height===Math.floor(innerHeight*drawScale()) && camera.aspect===innerWidth/innerHeight) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(drawScale());
  renderer.setSize(innerWidth, innerHeight, false);
  grade.resize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
  pauseDraw = true;
  pixels?.reset();
});

// the physics step asks for solid things near the car each tick
/* Pedestrians are deliberately NOT in here. Making a person a solid obstacle
   means a 1480kg car bounces off them like a bollard, which is exactly what it
   felt like -- they are knocked down by the crowd system instead. */
car.obstacles = getObstacles;
car.buildings = (x, z) => (world.nearbyBuildings ? world.nearbyBuildings(x, z) : null);

resetCar(car);
/* No top-level city.update() here any more (2026-09-22). It built the retired
   130 m legacy grid -- 25 cells at the ORIGIN, 683 direct draws, 409k tris,
   331k of them shadow casters, frustumCulled=false -- and because this module
   has top-level awaits above, it ran AFTER the district loader had already
   cleared those cells (main.js ~1262), so nothing ever removed them again.
   Measured live: 49% of free roam's direct draws and 73% of race mode's, for
   a grid 2.7 km from the car. The frame loop's world.update() streams the
   legacy grid on its own if the district ever fails to load. */
traffic.cars.forEach((t) => traffic.spawn(t, car, true));

// THREE.Clock is deprecated in 0.185 and this needs two lines, not a class
let lastTime = performance.now();
let worldTime = 0;      // shared by the signals and the cars that obey them
const STEP = 1 / 120;
let physicsAccumulator = 0;
const _pose = {};   // carPose: the ground under your car, the body above it
let frames = 0, elapsed = 0;

let leaving = false, gpuNotice;
const gate = frameGate(renderer.backend?.device, status => {
  if (leaving) return;
  gpuNotice?.remove();
  if (!status) return;
  /* A phone took the graphics device away: start again by itself with the fewest pixels, once (phone/pixels.js lighten). */
  if (status === 'lost' && pixels?.lighten?.()) { leaving = true; location.reload(); return; }
  gpuNotice = document.createElement('button');
  gpuNotice.style.cssText = 'position:fixed;top:20%;left:50%;transform:translateX(-50%);z-index:2147483647;background:#152232;color:white;padding:18px;border:1px solid #87ccff;border-radius:12px;cursor:pointer';
  gpuNotice.textContent = status === 'lost' ? 'Graphics device disconnected · Reload game' : 'Waiting for graphics · Click to reload';
  gpuNotice.onclick = () => location.reload();
  document.body.appendChild(gpuNotice);
}, renderTick);
addEventListener('pagehide', e => {
  if (e.persisted) return; // preserve a page kept for back/forward navigation
  leaving = true;
  audio.close();
  renderer.dispose();
});

function frame() {
  if (leaving) return;
  requestAnimationFrame(frame);
  renderTick();
}

// A GPU completion can service a missed tick without waiting another
// refresh interval. Only frame() owns the animation-frame subscription.
function renderTick() {
  if (leaving) return;
  if (clockwork.held) {                       // paused: the pad still works the menu, and a resized window gets one picture
    padNav.update(1 / 60);
    if (pauseDraw && clockwork.held && !gate.blocked(performance.now())) { pauseDraw = false; grade.render(renderer, performance.now() / 1000); gate.submitted(); }
    return;
  }
  if (document.hidden) {
    lastTime = performance.now();
    return;
  }
  // A skipped GPU submission is still driving time. Keep the timestamp
  // of the last simulated frame so the next one catches up in fixed steps.
  if (gate.blocked(performance.now())) return;
  // The district callback waits for moduleDone() below. Drawing here before
  // it runs builds the fallback grid and compiles its shaders behind the loader.
  if (!districtRef && !districtFailed) {
    lastTime = performance.now();
    return;
  }
  try { frameBody(); } catch (e) {
    if (!frame.failed) {
      frame.failed = true;
      console.error('frame error (game continues):', e);
      // a stuck loading screen used to be the only symptom: say what broke, then let the game in
      if (bootMsg) bootMsg.textContent = 'frame error: ' + String(e && e.message || e).slice(0, 120);
      setTimeout(() => { dropBoot(); }, 2500);
      try { hud?.flash?.('FRAME ERROR · ' + String(e && e.message || e).slice(0, 60)); } catch { /* the HUD may be what broke */ }
      /* ...and it STAYS on screen (2026-09-24): a phone has no console, and a
         throw before the physics step leaves every button working while the
         car never moves -- the flash was gone before anyone could read it. */
      try {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:99;max-width:92vw;padding:4px 10px;border-radius:6px;background:rgba(160,20,30,.85);color:#fff;font:600 10px ui-monospace,Menlo,monospace;pointer-events:none';
        d.textContent = 'ERROR: ' + String(e && e.message || e).slice(0, 140) + ' @ ' + String(e?.stack || '').split('\n').slice(1, 3).join(' ').replace(/https?:\/\/[^/]+/g, '').slice(0, 160);
        document.body.appendChild(d);
      } catch { /* nothing left to report with */ }
    }
    /* The render sits at the END of frameBody, so a throw anywhere before it
       used to mean no render at all: a black screen every frame while the
       counters kept counting. Draw the last good state anyway; the game is
       hurt, not gone. Six of today's bugs presented as 'the screen is black'. */
    try { grade.render(renderer, performance.now() / 1000); gate.submitted(); } catch { /* the renderer itself is what broke */ }
  }
}

function frameBody() {
  if (PERF_MARKS) performance.clearMarks();
  mark('frame-start');
  const now = performance.now();
  const rawDt = (now - lastTime) / 1000;
  if (bench) benchTick(rawDt);
  if (pixels && started && !titleOn && pixels.frame(rawDt * 1000)) { dispatchEvent(new Event('resize')); console.info(`pixels: ${(renderer.domElement.width * renderer.domElement.height / 1e6).toFixed(1)} MP now`); }   // frames are late: one rung fewer pixels
  if (slowWatch?.frame(rawDt)) offerHigh();
  let dt = Math.min(rawDt, 8 * STEP);
  /* Hit-stop (2026-09-25): a big crash holds the world at a quarter speed
     for ~0.1 s, then eases back over 0.2 s -- the beat that makes an impact
     read as heavy instead of as a bump. Real time drives it, so it cannot
     stretch itself. Off in multiplayer, where clocks must agree. */
  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - Math.min(rawDt, 0.05));
    if (!net) dt *= hitStop > 0.2 ? 0.25 : 0.25 + (1 - hitStop / 0.2) * 0.75;
  }
  /* Focus (game/focus.js): the same lever as hit-stop, held by the player.
     Real time drives the bar; the scaled dt drives the world. */
  focusScale = focus.update(Math.min(rawDt, 0.05), focusAllowed());
  dt *= focusScale;
  car.focusBoost = 1 / focusScale;   // dynamics.js steer rate: the road wheel keeps its REAL-time speed while the world slows
  lastTime = now;
  if (wastedAnim === 1) dt *= 0.35;   // wasted: the fall plays at a third speed, GTA's beat

  /* The compact city's soft wall (world/playArea.js holdInside), whatever you
     are in: pushed back to the inset, the outward speed taken off, no damage,
     no shake, no star. district.wall is the city plus the raceway island and
     null under ?fullmap. It stays ON through a circuit race: every point of
     the track surface is >= 27 m inside the island's outline (tested). Frame
     scope: the on-foot, tank and helicopter branches below and the car's
     physics steps read it. */
  const wall = districtRef?.wall ?? null;

  // ---- controls ----
  let steeringKey = null;
  let c = null;   // this frame's input snapshot; null in film mode (the camera block below reads it)
  if (film) {
    film.pilot.update(car, dt);
    car.holdGear = false;
  } else {
  c = input.read(onFoot.active && !onFoot.bike, padNav.update(dt));
  if (touch) {
    touchLayout(dt);
    const t = touch.read();
    if (t.active) c = mergeDrive(c, t);   // a finger down wins over keys, like a live pad
    aimHelp(dt);
  }
  if (storyCast?.on) {                                                     // they are talking to you: you listen, or press anything
    if (c.handbrake || c.fire) storyCast.skip();
    firing = clicked = aiming = false;
    c = { throttle: 0, brake: 0, steer: 0, handbrake: onFoot.active ? 0 : 1, hold: false };
  }
  if (closet.open || menu.open) c = { throttle: 0, brake: 0, steer: 0, handbrake: false, hold: false };
  if (pullUp) {
    if (c.throttle < 0.1) pullUp = 2;
    if (onFoot.active || (activeVehicle && activeVehicle !== carVehicle) || scripted() || (pullUp === 2 && c.throttle > 0.1)) pullUp = 0;
    else if (Math.abs(car.fwdSpeed) < 1.5) { pullUp = 0; useVehicle(); }
    else c = { ...c, throttle: 0, brake: car.fwdSpeed > 0 ? 1 : 0, handbrake: car.fwdSpeed < 0 ? 1 : 0 };
  }
  if (c.lookX || c.lookY) {   // right stick: the mouse-look path at a rate, slower with sights up
    idleT = 0;
    const k = dt / focusScale * (ads > 0.5 ? 0.45 : 1), dx = c.lookX * k, dy = c.lookY * k;
    look(dx, dy);
  }
  if (photo.on) c = { throttle: 0, brake: 0, steer: 0, handbrake: 0, hold: false };   // the keys fly the camera: nobody walks, drives or shoots
  if (featureTour?.active) {
    featureTour.applyInput(c, dt);
  }
  if (c && (c.throttle || c.brake || c.steer || c.handbrake || c.lookBack || c.hold || c.fire || c.aim)) idleT = 0; else idleT += dt;
  idleCam = false;   // the car and on-foot branches set it; anything else (heli, tank, film) is never idle-cam
  if (document.pointerLockElement !== canvas) idleT = Math.min(idleT, 0);   // no pointer lock means you are not playing: never orbit, never look 'locked'
  if (garage) {
    garage.setNos(c.nos);
    garage.update(dt, car);
  }
  if (vehicleVFX) vehicleVFX.update(dt, car, garage);
  if (puddles) puddles.update(dt, car, weather ? (weather.amount ?? 1) : 0);   // dry day: only the puddles themselves spray
  if (billboards) billboards.update(worldTime);
  if (streetLife) streetLife.update(dt, car);
  if (airspace) airspace.update(dt, worldTime);
  if (!started && (c.throttle > 0.08 || c.brake > 0.25 || Math.abs(c.steer) > 0.3)) start();
  if (rail) { const q = onFoot.active ? onFoot : activeVehicle ?? car; rail.update(dt, q.x, q.z, onFoot); }   // before you move: aboard, the train carries you
  if (activeVehicle && activeVehicle.type === 'helicopter') {
    activeVehicle.update(c, dt, { keys: photo.on ? {} : input.keys });
    /* the helicopter may range up to 150 m past the wall (over the river) up high, and is back
       inside by the time it is low enough to step out of -- so every exit lands inside (heliInset) */
    if (wall && holdInside(activeVehicle, wall, heliInset(activeVehicle.altitudeAboveGround), dt)) hud.roadClosed('RESTRICTED AIRSPACE · THE STORY IS IN THE CITY');
    car.throttle = 0; car.brake = 1; car.steerTarget = 0; car.vx = 0; car.vz = 0;
  } else if (activeVehicle && activeVehicle.type === 'tank') {
    activeVehicle.update(c, dt, { firing: firing || c.fire, chase });
    if (wall && holdInside(activeVehicle, wall, 4, dt)) {   // 4 m: the tank's own solid() is a 3.5 m circle; dt: the scrub is per second
      const tk = activeVehicle;
      tk.fwdSpeed = tk.vx * Math.cos(tk.yaw) - tk.vz * Math.sin(tk.yaw);   // back onto the tracks, as tank.js does after a building
      hud.roadClosed();
    }
    car.throttle = 0; car.brake = 1; car.steerTarget = 0; car.vx = 0; car.vz = 0;
  } else if (onFoot.active) {
    const below = rail?.at ?? null;                                          // on a platform or a train: the railway answers for floor, walls and lens
    onFoot.indoors = below ? rail.indoors : stores?.at(onFoot.x, onFoot.z) ?? null; onFoot.armed = held === 'gun'; onFoot.raise = performance.now() - lastFiredAt < 1100;
    if (crouch && c.hold && !aiming && (c.throttle || c.brake || c.steer)) crouch = onFoot.crouch = false;                 // Shift always runs: C, the camera key in a car, had left you crouched at half speed
    if (hands.broken(dt, c, aiming)) { robbery.cancel(); hands.end(); const h = onFoot.character?.human; if (h) h.busy = 0; }     // you can always break off
    throwHands(dt, aiming || !!c.aim);
    onFoot.update(hands.busy ? {} : c, dt, photo.on ? null : camera, below ? (x, z, r) => rail.solid(x, z, r) : footSolid,
      (x,z,y) => rail?.floor(x, z) ?? Math.max(world.district?.elevationAt?.(x,z,y) ?? 0,groundHeightAt(x,z,y),world.things?.top(x,z,y) ?? -Infinity),   // y: under the expressway you stay under it
      (x,z) => !below && !!world.district?.inWater?.(x,z),
      (x, y, z, dx, dy, dz, r) => {
        if (below) return rail.clear(x, y, z, dx, dy, dz, r);
        const s = onFoot.indoors, t = world.nearbyBuildings ? firstBuildingHit(x, y - (onFoot.y || 0), z, dx, dy, dz, world.nearbyBuildings(x, z), r) : Infinity;
        return s && dy > 0 ? Math.min(t, (s.y + 3.3 - y) / dy) : t;          // and the ceiling
      });
    if (wall && !rail?.at && holdInside(onFoot, wall, 0.5, dt)) hud.roadClosed();
    car.throttle = 0; car.brake = 1; car.steerTarget = 0;
    // on foot too: stand still for twenty seconds and the camera circles you; any input, aiming or firing ends it
    idleCam = idleT > 20 && !rail?.at && !onFoot.indoors && (onFoot.speed || 0) < 0.2 && !photo.on && !aiming && !firing;
    if (idleCam) {
      const a = (performance.now() / 1000) * 0.11, r = 4.5 + Math.sin(a * 0.7) * 1.0, gy = onFoot.y || 0;
      camera.position.set(onFoot.x + Math.cos(a) * r, gy + 1.7 + Math.sin(a * 0.5) * 0.3, onFoot.z + Math.sin(a) * r);
      camera.lookAt(onFoot.x, gy + 1.1, onFoot.z);
    }
  } else {
  car.holdGear = c.hold;
  /* While a carjack beat is playing the pedals are dead: you are not in the
     seat yet, so the car cannot answer the throttle. Steering stays live so
     the wheel can be seen turning through the open door. */
  const busy = performance.now() < controlsLockedUntil || photo.on;   // WASD flies the camera in photo mode
  const fwdKey = started && !busy ? c.throttle : 0;
  const revKey = started && !busy ? c.brake : 0;
  // The gearbox needs the raw intent, not the pedal, to know when to leave R.
  car.wantsForward = fwdKey > 0.18;
  car.wantsReverse = revKey > 0.18;
  // In reverse the pedals swap: S drives, W slows you. Without this you can
  // select R and then sit there, because S is only ever wired to the brake.
  const inReverse = car.gear === 0;
  const tuneMult = 1 + ((garage?.stage || 1) - 1) * 0.15;
  const throttleIn = (inReverse ? revKey : fwdKey) * tuneMult;
  const brakeIn = inReverse ? fwdKey : revKey;
  const lag = c.analogue ? 16 : 11;
  car.throttle += (throttleIn - car.throttle) * Math.min(1, dt * lag);
  car.brake += (brakeIn - car.brake) * Math.min(1, dt * (c.analogue ? 20 : 15));
  car.hand += ((started ? c.handbrake : 0) - car.hand) * Math.min(1, dt * 18);
  if (c.steerAnalogue) car.steerTarget = c.steer;
  else steeringKey = c.steer;
  }
  }

  dispatch?.update(dt, activeVehicle, chase);
  flying = activeVehicle?.type === 'helicopter' ? activeVehicle : null;
  featureTour?.update(dt);

  /* Breakables go BEFORE the physics step: a lamp post the car is about to
     fell must lose its collision solid before the tyre model resolves against
     it, or the car eats a dead stop on the frame it breaks through. */
  debris.update(car, dt, traffic.cars, traffic.police);

  // fixed-step physics keeps the tyre model stable; clamp accumulator to prevent death spirals on dt spikes
  mark('physics-start');
  const tPhys0 = performance.now();
  if (rawDt > 0.25) physicsAccumulator = 0;   // Spike or tab-out: clear backlog to prevent death spiral
  physicsAccumulator += dt;
  let guard = 0;
  if (!activeVehicle || activeVehicle === carVehicle) {
    /* guard 8, not 4. Four steps of 1/120 is 33.3 ms of simulated time, so at
       any frame slower than 30 fps the simulation could not keep up with the
       clock: it fell behind by the difference every frame and the car crawled
       in slow motion while the world did not -- "frame by frame rather than
       racing". Eight covers down to 15 fps. The guard is there to stop a
       death spiral, and stepVehicle costs 1.8 us (measured, 120k steps), so
       eight of them is 14 us a frame -- the spiral it was guarding against
       does not exist. */
    let walled = false;
    while (physicsAccumulator >= STEP && guard++ < 8) {
      if (steeringKey !== null) {
        car.steerTarget = driveSteer(car.steerTarget,steeringKey,car.speed,STEP/focusScale);
      }
      stepVehicle(car, STEP);
      /* Every step, not every frame: at 80 m/s a frame is 1.3 m. Inset 2.6 m:
         the hull's nose probe sits at +2.25 m (collision.js), so the bumper
         stops ~0.35 m short of the line and ~1 m short of the barriers. */
      if (wall && holdInside(car, wall, 2.6, STEP)) walled = true;
      physicsAccumulator -= STEP;
    }
    if (walled && !onFoot.active) hud.roadClosed();   // a parked car at the line is not news to you on a train
    car.odo = (car.odo || 0) + Math.abs(car.fwdSpeed ?? car.speed ?? 0) * dt;   // trip odometer (metres) for the HUD
  } else {
    physicsAccumulator = 0;
  }
  const physMs = performance.now() - tPhys0;
  mark('physics-end');

  // Sub-step physics visual interpolation (ensures rock-solid 60Hz/120Hz consistency and eliminates judder)
  const alpha = Math.min(1, Math.max(0, physicsAccumulator / STEP));
  const prevX = car.prevX ?? car.x;
  const prevZ = car.prevZ ?? car.z;
  const prevYaw = car.prevYaw ?? car.yaw;
  const renderX = prevX + (car.x - prevX) * alpha;
  const renderZ = prevZ + (car.z - prevZ) * alpha;
  let dYaw = (car.yaw - prevYaw) % (Math.PI * 2);
  if (dYaw > Math.PI) dYaw -= Math.PI * 2;
  if (dYaw < -Math.PI) dYaw += Math.PI * 2;
  const renderYaw = prevYaw + dYaw * alpha;
  const renderRoll = (car.prevRoll ?? car.roll) + (car.roll - (car.prevRoll ?? car.roll)) * alpha;
  const renderPitch = (car.prevPitch ?? car.pitch) + (car.pitch - (car.prevPitch ?? car.pitch)) * alpha;
  const renderHeave = (car.prevHeave ?? car.heave) + (car.heave - (car.prevHeave ?? car.heave)) * alpha;

  car.renderX = renderX;
  car.renderZ = renderZ;
  car.renderYaw = renderYaw;
  car.renderRoll = renderRoll;
  car.renderPitch = renderPitch;
  car.renderHeave = renderHeave;

  // ---- pose ----
  // group carries x/y/z and yaw; the body carries the sprung motion; the wheels ride the road
  if (!activeVehicle || activeVehicle === carVehicle) {
    hero.visible = true;                     // on foot too: it stands where you left it
    hero.userData.driver?.layers.set(onFoot.active ? 31 : 0);   // nobody at the wheel: a layer no camera draws, for skins and seatView own `visible`
    hero.position.set(renderX, carPose(car, renderX, renderZ, alpha, STEP, _pose).ground, renderZ);   // the ground the physics drives on: kerb and deck too
    hero.rotation.set(0, renderYaw, 0);
  } else {
    hero.visible = false;
  }
  headlightRig.position.copy(hero.position); headlightRig.quaternion.copy(hero.quaternion);
  const body = hero.userData.body;
  /* A flat tyre drops the CAR, not just the wheel. Lowering the hub alone
     pushed the tyre through the tarmac and left the shell at full ride
     height, so the sag has to land on the sprung mass too. */
  let sag = 0;
  for (const w of hero.userData.wheels) sag += (w.flat || 0);
  body.position.y = (_pose.lift ?? renderHeave) - (sag / 4) * WHEEL_R * 0.3;
  // local x is forward and local z is lateral, so roll goes on x and pitch on z
  body.rotation.set(renderRoll, 0, renderPitch);
  // doors ease toward their target; a slam is a fast ease, not a snap
  for (const d of Object.values(hero.userData.doors || {})) {
    d.pivot.rotation.y += (d.target - d.pivot.rotation.y) * Math.min(1, dt * d.speed);
  }
  /* Steering ratio ~2.6: a real car turns the wheel about 2.5 times more
     than the road wheels turn, and the interior is visible through the
     glass every second of play. Sign follows the road wheels so a left
     steer is a left hand-over. */
  if (hero.userData.steering) hero.userData.steering.rotation.z = -car.steer * 2.6;
  for (const w of hero.userData.wheels) {
    if (w.front) w.steer.rotation.y = car.steer;
    const idx = (w.front ? 0 : 2) + (w.side > 0 ? 1 : 0);   // FL FR RL RR, the physics' wheel order (this line was lost in a rewrite: every frame threw, the camera froze)
    if (car.flat) car.flat[idx] = w.flat || 0;
    const localWheelY = (car.wheelGround ? car.wheelGround[idx] - hero.position.y : 0);   // hero.position.y is the ground under the car, from carPose
    w.steer.position.y = localWheelY + WHEEL_R * (1 - (w.flat || 0) * 0.3);
    w.spin.rotation.z += car.wheelW[idx] * dt;
  }

  hero.userData.driveRig?.update(car, dt, hero.position.y);
  hero.userData.tailMat.emissiveIntensity =
    0.5 + car.brake * 3.0 + (car.hand > 0.3 ? 1.2 : 0);
  // gear 0 is reverse (the HUD prints it as R)
  if (hero.userData.reverseMat) hero.userData.reverseMat.emissiveIntensity = car.gear === 0 ? 2.4 : 0;
  if (!car.lightsUser) {
    const night = clock.hour >= 18.2 || clock.hour < 6.4;
    car.headlights = night;
    if (night && car.headlightMode !== 'high') car.headlightMode = 'low';
  }
  const isHighBeam = car.headlights && car.headlightMode === 'high';
  const headMat = hero.userData.headMat;
  if (headMat) {
    headMat.emissiveIntensity = car.headlights ? (isHighBeam ? 8.8 : 4.8) : 0;
    headMat.emissive.setHex(car.headlights ? (isHighBeam ? 0xffffff : 0xeef6ff) : 0x000000);
  }
  for (const b of headlightBeams) {
    b.intensity = car.headlights && hero.visible ? (isHighBeam ? LAMP.high : LAMP.dipped) * (onFoot.active ? LAMP.parked : 1) : 0;      // left standing, it is turned down: at full it bleached you white in front of your own car
    b.target.position.y = isHighBeam ? -0.30 : LAMP.dip;   // dipped: 15 degrees down, the near edge under the bumper, so a bridge or a sign overhead keeps its own colour
    b.distance = isHighBeam ? LAMP.highReach : LAMP.reach;
  }
  const at = lampsOf(hero);
  for (const [i, sp] of lensSprites.entries()) {
    sp.position.set(at.x, at.y, (i ? 1 : -1) * at.z);
    sp.visible = car.headlights;
    const scl = (isHighBeam ? 1.0 : 0.62) * (onFoot.active ? 0.7 : 1);   // a lamp's own dazzle: at 0.95 m two white balls hung in front of the car
    sp.scale.set(scl, scl, 1);
  }

  beamPool.visible = car.headlights;
  if (car.headlights) {
    // main beam throws the same fan further; a car left standing lights its own patch, no more
    const far = isHighBeam ? 1.5 : 1;
    beamPool.scale.set(BEAM.width, BEAM.length * far, 1); beamPool.position.x = NOSE_X - 0.4 + BEAM.length * far / 2;
    beamPool.material.opacity = (isHighBeam ? 0.42 : 0.3) * (onFoot.active ? 0.3 : 1);
  }

  worldTime += dt;
  /* Who the police are actually after.
     traffic.update always got the car, so on foot they surrounded and
     arrested an empty parked vehicle while you walked away -- and the
     on-foot control path pins car.brake = 1, which satisfied the "has
     stopped" precondition for the arrest every single frame. */
  const currentVehicle = (activeVehicle && activeVehicle !== carVehicle) ? activeVehicle : car;
  const quarry = onFoot.active
    ? { x: onFoot.x, y: onFoot.y, z: onFoot.z, vx: onFoot.vx, vz: onFoot.vz,
        speed: Math.hypot(onFoot.vx, onFoot.vz), onFoot: true, crouch, firedAt: lastFiredAt }
    : currentVehicle;
  traffic.entry ??= new Entries(stores && new StoreEntry(stores, (t) => hud.flash(t)), rail?.frame ? new RailEntry(rail, (t) => hud.flash(t)) : null);
  if (traffic.entry.rail) traffic.entry.rail.time = worldTime;
  traffic.world = world; traffic.chatter = chatter; traffic.decals = decals; traffic.tracers = tracers; traffic.flashLight = weapon.light; traffic.puffs = puffs; traffic.blood = bloodDecals; traffic.brass = (x, y, z, dx, dz) => weapon.eject?.(x, y, z, dx, dz);
traffic.honk = (x, z) => {   // a stuck driver's horn, panned and faded from wherever you are
  const px = onFoot.active ? onFoot.x : car.x, pz = onFoot.active ? onFoot.z : car.z, d = Math.hypot(x - px, z - pz);
  if (d > 90) return;
  const look = onFoot.active ? onFoot.camYaw : car.yaw;
  audio.horn?.(-Math.sin(Math.atan2(-(z - pz), x - px) - look), d / 90);
}; traffic.crowd = crowd; traffic.heli = heli; traffic.grenadeLook = grenades;
  if (!onFoot.active) quarry.firedAt = lastFiredAt;   // the car object is the quarry in a car; officers read this for 'quiet'   // buildings for line of sight, the radio, the marks their misses leave, the street that scatters
  const rolling = rail?.at === 'car' && rail.ride.now.at < 0;
  traffic.blind = !!rail?.hidden || rolling;            // down in the metro, or in a train under way, no officer can see, shoot or arrest you
  if (rail?.frame) {
    const said = rideTrail.update(dt, { rolling, wanted: traffic.wanted, cold: traffic.coldFor ?? 0 }); traffic.trail = rideTrail.hold;
    if (said) hud.flash(said === 'seen' ? 'THEY SAW YOU GET ON · KEEP YOUR HEAD DOWN' : 'NOBODY SAW YOU GET ON');
    if (said === 'seen') chatter?.radio?.('Suspect has boarded a train. All stations, watch the platforms.');
  }
  traffic.update(quarry, dt, worldTime); busRide?.update(dt);
  if (chatter) chatter.updateWanted(traffic.wanted, onFoot.active ? 'foot' : Math.abs(car.fwdSpeed || 0) < 3 ? 'still' : 'car');
  if (world.updateSignals) world.updateSignals(worldTime);
  if (heli && !flying) { heli.update(quarry, traffic, dt); traffic.eyesOn = heli.eyesOn && !traffic.blind; }
  const playerTarget = onFoot.active ? quarry : currentVehicle;
  if (mission) mission.update(playerTarget, dt);
  /* Your place in the field, while a race is on. It goes in the mission
     drawer rather than the district line at the top, which is already saying
     where you are. Ordinal not raw distance: see traffic.raceStandings. */
  if (traffic.racePath) {
    const st = traffic.racePlace?.(car);
    if (st) {
      const ord = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][st.place] ?? `${st.place}th`;
      hud.setJob(`THE HALSTEAD MILE · ${ord} of ${st.of}`);
      if (mission && !mission.active) { traffic.endRace(); hud.setJob(''); }
    }
  }
  if (raceCircuit) {
    raceCircuit.update(dt, car, playerTarget);
  }
  if (jobs) jobs.update(playerTarget, dt);
  if (story) {
    const w = firstFacts(playerTarget); story.update(playerTarget, dt, w);
    if (nextUp?.update(dt, w, settings.story)) startNext();
    storyBag();
    storyRing?.show(nextUp?.shown ? nextUp.spot : null, dt); hud.storyAt = nextUp?.shown ? nextUp.spot : null;
  }
  if (!TOUCH) coachLine(dt, c ?? {});
  if (crowd && !onFoot.active && onPavementAtSpeed(car)) crowd.panic(car.x, car.z, 14);
  if (net) net.update(car, dt);
  if (weapon.reloading && !wasReloading) audio.reload?.(weapon.spec.reload);   // catches the automatic reload on an empty magazine
  wasReloading = weapon.reloading;
  weapon.update(dt);
  grenades.update(dt, groundHeightAt);
  tracers.update(dt);
  puffs.update(dt);
  if (onFoot.active && onFoot.motion.swim) swimWater.wake(dt, onFoot.x, onFoot.z, onFoot.yaw, onFoot.speed); swimWater.update(dt, 1 - 0.8 * (clock.nightK ?? 0));
  /* Vigilante: a patrol chase starting within 150 m of you is an offer. Stop
     the fleeing car -- shoot its engine out or pin it until it stops -- before
     the patrol does and the city pays $400. GTA's vigilante missions, sized to
     the chase the patrol already runs (traffic.js c.chase). */
  {
    const chaser = traffic.police.find((c) => c.live && c.chase);
    const f = chaser?.chase ?? null;
    const px = onFoot.active ? onFoot.x : car.x, pz = onFoot.active ? onFoot.z : car.z;
    if (DIFF.vigilante && f && !vigilante && !f.vigOffered && f.fleeT > 0 && traffic.wanted < 1 && Math.hypot(f.x - px, f.z - pz) < 150) { f.vigOffered = true; vigilante = { f, t: 30 }; hud.flash('VIGILANTE · STOP THE FLEEING CAR · $400'); hud.setJob?.('VIGILANTE · stop the fleeing car'); }
    if (vigilante) {
      vigilante.t -= dt;
      const v = vigilante.f, near = Math.hypot(v.x - px, v.z - pz) < 16;
      const stopped = v.vhp === 0 || (near && (v.speed || 0) < 1 && v.fleeT > 0);
      if (stopped && near && v.stoppedBy === 'player') { garage?.addCash(400, 'VIGILANTE'); audio.cash?.(); hud.flash('SUSPECT STOPPED · +$400'); vigilante = null; hud.setJob?.(null); }
      else if (vigilante.t <= 0 || !v.live || v.fleeT <= 0 || traffic.wanted >= 1) { vigilante = null; hud.setJob?.(null); }
    }
  }
  // distant gunfire: somewhere across the city, every 35-110 s at night, faint and dull -- the city has other trouble
  if (DIFF.farGunfire && (!DAY || (clock.hour >= 21 || clock.hour < 5))) {   // just drive: off (difficulty.js farGunfire)
    farShotT -= dt;
    if (farShotT <= 0) { farShotT = 35 + Math.random() * 75; const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) setTimeout(() => audio.gunshot(0.10 + Math.random() * 0.06, Math.random() < 0.5 ? 'pistol' : 'smg'), i * (120 + Math.random() * 160)); }
  }
  // a siren somewhere across the city every 60-180 s, when none is actually after you
  farSirenT -= DIFF.farSirens ? dt : 0; if (farSirenT <= 0) { farSirenT = 60 + Math.random() * 120; if (traffic.wanted < 1) audio.farSiren?.(Math.random() < 0.5 ? -0.8 : 0.8); }   // just drive: the clock stands still (difficulty.js farSirens)
  // exhaust: a small grey wisp off the tailpipe every 0.22 s while the engine idles or crawls (it thins out with speed)
  if (!onFoot.active && hero.visible) {
    exhaustT -= dt;
    const sp = Math.abs(car.fwdSpeed || 0);
    if (exhaustT <= 0 && sp < 12) {
      exhaustT = 0.22;
      const fx = Math.cos(car.yaw), fz = -Math.sin(car.yaw), sx = Math.sin(car.yaw), sz = Math.cos(car.yaw);
      const ex = car.x - fx * 2.2 + sx * 0.55, ez = car.z - fz * 2.2 + sz * 0.55;
      puffs.puff(ex, hero.position.y + 0.3, ez, { r: 0.03, g: 0.03, b: 0.034, life: 0.7 + (1 - sp / 12) * 0.5, vy: 0.35, vx: -fx * 0.8, vz: -fz * 0.8 });
    }
  }
  // tyre smoke: a sliding rear axle puts up pale puffs behind each wheel (car.slip is the dynamics' slip measure)
  if (!onFoot.active && (car.slip || 0) > 0.3 && Math.abs(car.fwdSpeed || 0) > 4) {
    skidT -= dt;
    if (skidT <= 0) {
      skidT = 0.07;
      const fx = Math.cos(car.yaw), fz = -Math.sin(car.yaw), sx = Math.sin(car.yaw), sz = Math.cos(car.yaw);
      for (const side of [-1, 1]) { const wx = car.x - fx * 1.3 + sx * side * 0.8, wz = car.z - fz * 1.3 + sz * side * 0.8; puffs.puff(wx, groundHeightAt(wx, wz) + 0.15, wz, { r: 0.30, g: 0.30, b: 0.31, life: 0.9, vy: 0.5, vx: -fx * 1.5, vz: -fz * 1.5 }); }
    }
  }
  arsenalSaveT += dt; if (arsenalSaveT > 5) { arsenalSaveT = 0; saveArsenal(); try { saves.setItem('hb.clock', (titleClock ?? clock.hour).toFixed(3)); } catch { /* private mode */ } }
  /* The time of day persists (GTA does not reset to noon when you come back).
     Restored once, on the first frame, unless the URL pins a time (?night,
     ?dusk) -- those are for looking at something in particular. */
  if (!clockRestored) {
    clockRestored = true;
    try {
      const q = new URLSearchParams(location.search);
      const h = saves.getItem('hb.clock');
      if (h !== null && !q.has('night') && !q.has('dusk') && !q.has('hour') && !q.has('time')) {
        const val = ((+h) % 24 + 24) % 24;
        // Upgrade previous flat noon hours (10.5 - 15.5) to golden hour (16.85)
        /* Boot in daylight (2026-09-25): a session that was left at night
           used to come back at night, dark and raining. Night is one T away. */
        clock.hour = (val >= 7 && val <= 19) ? ((val >= 10.5 && val <= 15.5) ? 16.85 : val) : 16.85;
      }
    } catch { /* private mode */ }
  }
  /* Hospitals heal: stand within 6 m of one on foot and health climbs at 15%/s. Free, like GTA's. */
  healTick += dt;
  if (healTick > 0.5) {
    healTick = 0;
    if (onFoot.active && health < 1 && districtRef?.places) {
      for (const p of districtRef.places) { if (p.type === 'hosp' && Math.hypot(p.x - onFoot.x, p.y - onFoot.z) < 6) { health = Math.min(1, health + 0.075); hud.setHealth(health); if (health >= 1) hud.flash('PATCHED UP'); break; } }
    }
  }
  /* GTA V's rule: health creeps back to half on its own once you have not been
     hit for six seconds. Above half you need a doctor (the garage repair, or a
     respawn). It turns a lost firefight into a retreat instead of a reload. */
  if (health < 0.5 && performance.now() - lastHurtAt > 6000) { health = Math.min(0.5, health + dt * 0.03); hud.setHealth(health); }
  modes?.update(dt);
  // walk over a downed officer's weapon and it is yours, magazine full
  if (onFoot.active) { const k = traffic.pickupAt?.(onFoot.x, onFoot.z); if (k === 'grenade') { grenades.count++; hud.flash(`PICKED UP GRENADE · ${grenades.count}`); } else if (k === 'armour') { armour = Math.min(1, armour + 0.5); hud.flash(`BODY ARMOUR · ${Math.round(armour * 100)}%`); } else if (k) { held = 'gun'; weapon.addMag(k); weapon.switchTo(k); refreshHeldGun(); hud.flash(`PICKED UP ${ARSENAL[k].name} · +${ARSENAL[k].mag}`); } }
  if (modes?.active && !jobs?.job) hud.setJob?.(modes.line());
  const adsTarget = (aiming || c?.aim) && onFoot.active && !onFoot.bike && !onFoot.bus ? 1 : 0;   // right mouse, or L2
  ads += (adsTarget - ads) * Math.min(1, dt / ADS_BLEND_S);
  if (Math.abs(ads - adsTarget) < 0.01) ads = adsTarget;
  sinceShot += dt; if (sinceShot > 0.4) burst = 0;
  const adsCfg = held === 'fists' ? GUARD_VIEW : ADS[weapon.kind] ?? ADS.pistol;
  onFoot.ads = ads; onFoot.adsFov = adsCfg.fov; onFoot.adsBack = adsCfg.back; onFoot.adsSpeed = adsCfg.speed;
  /* GTA's rule: in a car the gun HUD is not there until you use it. A
     crosshair over the bonnet and PISTOL 12 / 48 in the corner while you drive
     read as clutter in the 2026-09-23 recording. Aim or fire and both come up;
     they go 2.5 s after the last shot. On foot they stay, as before. */
  const gunHud = !closet.open && !onFoot.bike && !onFoot.bus && (onFoot.active || aiming || firing || !!c?.fire || !!c?.aim || sinceShot < 2.5);
  crosshair.show(started && !flying && !photo.on && gunHud);
  if (!onFoot.active) crosshair.update(spreadToPixels(spreadFor(weapon.kind, weapon.heat) * 1.3, camera.fov ?? 60, innerHeight), weapon.reloading ? 1 - weapon.reloadT / weapon.spec.reload : -1, dt);
  if (onFoot.active) {
    const cone = spreadFor(weapon.kind, weapon.heat) * (1 - ads * (1 - adsCfg.spread));
    crosshair.update(spreadToPixels(cone, camera.fov ?? 60, innerHeight), weapon.reloading ? 1 - weapon.reloadT / weapon.spec.reload : -1, dt);
    swayPhase += swayPhaseStep(onFoot.speed ?? 0, dt);
  }
  placeHeldGun();
  if (held === 'fists') hud.setAmmo('FISTS', '', '', false, armour, 12, gunHud); else if (held === 'grenade') hud.setAmmo('GRENADE', grenades.count, '-', false, armour, 12, gunHud); else hud.setAmmo(weapon.spec.name, weapon.ammo, weapon.reserveNow, weapon.reloading, armour, weapon.magSize, gunHud);
  const arsKey = onFoot.active ? `${held}|${weapon.kind}|${weapon.ammo}|${weapon.reserveNow}|${grenades.count}` : 'car';
  if (arsKey !== lastArsKey && onFoot.active) hud.setArsenal?.([
    { key: 0, name: 'FISTS', mag: '', reserve: '', current: held === 'fists' },
    ...WEAPON_KINDS.map((k, i) => ({ k, key: i === 4 ? 6 : i + 1, name: ARSENAL[k].name, mag: k === weapon.kind ? weapon.ammo : weapon.mags[k], reserve: weapon.reserve[k], current: held === 'gun' && k === weapon.kind })).filter((row) => row.current || carries(weapon, row.k)),
    { key: 5, name: 'NADE', mag: grenades.count, reserve: '', current: held === 'grenade' },
  ]);
  else if (arsKey !== lastArsKey && hud.arsEl) { hud.arsEl.innerHTML = ''; hud._arsKey = ''; }
  lastArsKey = arsKey;
  skids.update(car, car.wheelGround ? car.wheelGround[2] : 0);
  if (nadePress.frame(firing || clicked || !!c?.fire)) pullTrigger();   // left mouse, or R2 on foot / R1 in the car
  clicked = false;
  if (crowd) crowd.signalTime = worldTime;   // pedestrians wait for the same lights the cars obey
  /* On foot the crowd lives round YOU, not round the car you left (it spawned,
     despawned and picked its detailed faces 50 m away by the parked car); the
     detailed-mesh set follows the camera, which is what a LOD is for. */
  if (crowd) crowd.focus = camera.position;
  updateRage(dt);
  if (bikes) { const w = onFoot.active, o = _bikeCar; o.x = car.x; o.z = car.z; o.y = car.y - 0.62; o.yaw = car.yaw; o.speed = car.fwdSpeed || 0; bikes.update(dt, w ? onFoot : activeVehicle ?? car, w ? onFoot.camYaw : car.yaw, [traffic.cars, traffic.police], o, worldTime, !!rail?.at); }
  if (bathers && beach.group.visible) bathers.update(dt, onFoot.active ? onFoot : car);
  if (storyCast) {
    const you = sceneYou(), was = storyCast.on;
    storyCast.update(dt, you, storyWants(), sceneCalm());
    if (was !== storyCast.on) { document.body.classList.toggle('scene', storyCast.on); if (was) { onFoot.camSnap = true; if (!onFoot.active && !activeVehicle?.camera) spawnSnap = true; } }
  }
  if (crowd) crowd.update(onFoot.active ? quarry : car, dt, (speed, p) => {
    traffic.reportCrime('person', speed); storyHits++;
    if (p && speed > 3) {   // a pedestrian under the car: blood where they fell, a scuff of dust, and it hurts to watch
      const gy = groundHeightAt(p.x, p.z);
      bloodDecals.stamp(p.x, gy + 0.01, p.z, 0, 1, 0, 0.7 + Math.min(1, speed / 25));
      weapon.bloodAt?.(p.x, gy + 0.9, p.z, Math.cos(car.yaw), -Math.sin(car.yaw));
      puffs.puff(p.x, gy + 0.3, p.z, { r: 0.22, g: 0.20, b: 0.18, life: 0.9, vy: 0.7 });
    }
  });
  people?.update(dt, crowd, car, (x, z) => districtRef?.elevationAt?.(x, z) ?? 0, camera);
  /* Traffic reacts: a car you cut within 6 m of at speed blows its horn,
     panned to where it is, no more than once a second and a half. */
  roadblock?.update(dt, car);
  metro?.update(dt, camera?.position || car);
  hornCooldown -= dt;
  if (hornCooldown <= 0 && Math.abs(car.fwdSpeed) > 7) {
    for (const t of traffic.cars) {
      if (!t.live || !t.mesh.visible) continue;
      const dx = t.x - car.x, dz = t.z - car.z, d = Math.hypot(dx, dz);
      if (d > 6.5) continue;
      const side = -Math.sin(car.yaw) * dx - Math.cos(car.yaw) * dz;   // left/right of the hero's heading
      audio.horn(Math.max(-1, Math.min(1, side / 6)), 0);
      hornCooldown = 1.5;
      if (chatter && DIFF.pedVoices) chatter.triggerPedReaction();   // the horn stays; the spoken line is city life
      break;
    }
  }
  /* Street skill (game/skill.js): near misses and drifts chain into a
     multiplier and bank as cash; a crash loses the chain. Car only. */
  if (!onFoot.active && (!activeVehicle || activeVehicle === carVehicle) && started && !photo.on) {
    for (const e of skill.update(car, traffic.cars.filter((t) => t.live && t.mesh.visible), dt)) {
      skillHud.event(e);
      if (e.kind === 'near' || e.kind === 'drift') focus.charge(e.pts);   // tricks fill the Focus bar
      if (e.kind === 'bank') { garage?.addCash?.(e.cash, 'STREET SKILL'); audio.hitmark?.(); }
      else if (e.kind === 'near') audio.whiz?.(-e.side);   // the car you threaded, heard going past on its own side (the bullet near-miss voice; the panner's -1 is left, skill's +1 is the car's left)
    }
  }
  skillHud.update(skill.live(), dt);
  if (focusAllowed() && !onFoot.active) focus.cruise(Math.hypot(car.vx || 0, car.vz || 0) * 3.6, dt);
  focusHud.update(focus.state, focusAllowed(), FOCUS.minStart);
  grade.setFocus?.(focus.state.k);
  if (beach) { if (districtRef?.railEnd) { const q = onFoot.active ? onFoot : car, [ex, ez] = districtRef.railEnd[0]; beach.group.visible = Math.hypot(q.x - ex, q.z - ez) < 1000 && !rail?.hidden; } if (beach.group.visible) beach.update(dt, camera); }
  if (water) water.update(dt);
  if (birds) birds.update(dt, onFoot.active ? onFoot.x : car.x, onFoot.active ? onFoot.z : car.z, onFoot.active ? (onFoot.speed || 0) : Math.abs(car.speed || 0));

  const you = film ? car : playerNow(onFoot, currentVehicle, rail);      // the sky, the rain and the city go with you, not with the car you left
  dome.position.set(you.x, 0, you.z);

  const seated = !storyCast?.on && !onFoot.active && !photo.on && !film?.shots && !idleCamShown && !titleOn && (!activeVehicle || activeVehicle === carVehicle) && chase.inside(car);
  atWheel ??= new AtTheWheel(onFoot); atWheel.update(dt, garage?.fitted, hero, car, !seated && !flying && !onFoot.active && hero.visible && (!activeVehicle || activeVehicle === carVehicle));
  seatView(hero, seated, car);   // the cabin instead of the driver, the glass and the old trim, only while the lens is in there
  if (film && !film.shots && film.pilot.done) stopFilm();
  if (film?.shots) {
    film.shots.update(car, camera, dt);
    if (film.shots.finished || film.pilot.done) stopFilm();
  } else if (photo.on) {
    photo.update(dt);          // the chase camera is frozen while photo mode owns the view
  } else {
    if (!onFoot.active) {
      const targetVehicle = currentVehicle;
      /* The free look eases home inside ChaseCamera.update (1 s after the last
         input, only while moving, never on a holdLook rig). This block ran a
         second ease on top of it that also fought live mouse input. */
      chase.glanceTo = c?.glance || 0;
      chase.setLookBack(!!c?.lookBack && !(flying && input.keys.KeyQ));   // Q slides the helicopter left
      if ((targetVehicle.impact || 0) > 6.0) rumble(Math.min(1.0, targetVehicle.impact / 18.0), 120);
      if (kit) { const v = targetVehicle.impact || 0; if (v > buzzed + 1) kit.buzz.impact(v); buzzed = v; }   // once a knock, not every frame it fades
      if (spawnSnap) { spawnSnap = false; chase.snap(targetVehicle); }
      targetVehicle.camera ? targetVehicle.camera(chase, dt) : chase.update(targetVehicle, dt);
      /* Parked and idle for twenty seconds: the camera drifts into a slow orbit
         of the car, GTA's idle cinematic. Any input ends it and the chase
         camera picks up from wherever the orbit left it. */
      idleCam = !targetVehicle.camera && !photo.on && idleT > 20 && Math.abs(targetVehicle.fwdSpeed || 0) < 0.5;
      if (idleCam) {
        const a = (performance.now() / 1000) * 0.11, r = 7.5 + Math.sin(a * 0.7) * 1.5, gy = hero.position.y;
        camera.position.set(targetVehicle.x + Math.cos(a) * r, gy + 1.9 + Math.sin(a * 0.5) * 0.5, targetVehicle.z + Math.sin(a) * r);
        camera.lookAt(targetVehicle.x, gy + 0.9, targetVehicle.z);
      }
      titleCamera(dt, targetVehicle);
    } else if (titleOn) titleCamera(dt, currentVehicle);
    storyCast?.frame(camera, sceneYou());                                  // while one of the cast talks to you, the lens is theirs
  }
  // the HUD fades out with an idle orbit (car or foot) and back in with the first input: one injected rule, a body class
  if (idleCam !== idleCamShown) {
    idleCamShown = idleCam;
    if (!document.getElementById('idlecam-style')) { const st = document.createElement('style'); st.id = 'idlecam-style'; st.textContent = '#hud,#cluster,#minimap,#dials,#readout,#wanted,#crosshair,#stats,#gameplay-prompt-bar{transition:opacity .6s}.idlecam #hud,.idlecam #cluster,.idlecam #minimap,.idlecam #dials,.idlecam #readout,.idlecam #wanted,.idlecam #crosshair,.idlecam #stats,.idlecam #gameplay-prompt-bar{opacity:0 !important}'; document.head.appendChild(st); }
    document.body.classList.toggle('idlecam', idleCam);
  }
  clock.update(dt, { sun, hemi, scene, grade, lightPool, heroLights: beamPool, weatherSystem: weather, assets, player: you, dome, stars, sunSprite, sunRaySprite });
  haze?.update(sun, hemi, 1 - (clock.nightK ?? 0));
  /* The night environment (sky.js): swapped with hysteresis so dusk does not
     flicker it, and once it is the night map the glow may be seen -- clock.js
     choked the intensity to 0.05 only because the map was the noon sky. */
  {
    const k = clock.nightK ?? 0;
    carStreet.at(clock.hour);
    const on = setEnvNight?.(k > 0.6 ? true : k < 0.4 ? false : frame.envNight ?? false);
    frame.envNight = on;
  }
  updateStores(dt);
  showroom?.update(onFoot.active ? onFoot.x : currentVehicle.x, onFoot.active ? onFoot.z : currentVehicle.z, onFoot.active);
  base?.update(onFoot.active ? onFoot.x : currentVehicle.x, onFoot.active ? onFoot.z : currentVehicle.z, dt);
  // the rain audio follows the weather's breathing, and rain is grip: the physics reads car.wet
  // crossing into a district: the area name, GTA-style, and dispatch tracks you if you are wanted
  distT -= dt;
  if (districtRef?.districtAt && distT <= 0) {
    distT = 0.5;
    landmarks?.update(camera.position.x, camera.position.z);   // the Sketchfab props load inside 900 m and hide past 1200 m (world/landmarks.js); the camera, so photo presets see what they frame
    const here = placeAt(districtRef, rail, onFoot.active ? onFoot.x : car.x, onFoot.active ? onFoot.z : car.z);
    // the first star: dispatch puts out the description -- on foot or in a vehicle, and where
    if (traffic.wanted >= 1 && wantedWas < 1) chatter?.radio?.(`All units: suspect ${onFoot.active ? 'on foot' : ['in a', paintName(), 'vehicle'].filter(Boolean).join(' ')}${here ? ', ' + spoken(here) : ''}. Respond.`);
    // three stars makes the news: the station you are listening to breaks in
    if (traffic.wanted >= 3 && wantedWas < 3) radio?.news?.(`Police are pursuing an armed suspect${here ? ' through ' + spoken(here) : ' across the city'}. Residents are asked to stay indoors.`);
    wantedWas = traffic.wanted;
    if (here && here !== lastDistrict) {
      if (lastDistrict !== null) { hud.flash(here); if (traffic.wanted >= 1) chatter?.radio?.(`Suspect heading into ${spoken(here)}. Units in the area respond.`); }
      lastDistrict = here;
    }
  }
  // Little Tokyo's sound follows you in and out of the district
  if (audio.tokyo && districtRef?.districtAt) {
    tokyoAmbT = (tokyoAmbT ?? 0) - dt;
    if (tokyoAmbT <= 0) {
      tokyoAmbT = 0.5;
      const px = onFoot.active ? onFoot.x : car.x, pz = onFoot.active ? onFoot.z : car.z;
      const inTokyo = districtRef.districtAt(px, pz) === 'LITTLE TOKYO';
      /* The crossing chime follows the nearest Tokyo junction's lights: it plays
         every 2.5 s while either axis is green (its pedestrians' man is green),
         and stops on the all-red -- the melody you hear at Shibuya, in time. */
      let chime = false;
      if (inTokyo) {
        tokyoNodes ??= (districtRef.graph?.nodes ?? []).filter((n) => (n.kind === 'cross' || n.kind === 'tee') && districtRef.districtAt(n.x, n.y) === 'LITTLE TOKYO');
        let best = null, bd = 45;
        for (const n of tokyoNodes) { const d = Math.hypot(n.x - px, n.y - pz); if (d < bd) { bd = d; best = n; } }
        const green = best && (signalState(best.id, 0, 0, worldTime) === 'green' || signalState(best.id, 0, 1, worldTime) === 'green');
        chimeT -= 0.5;
        if (green && chimeT <= 0) { chimeT = 2.5; chime = true; }
        if (!green) chimeT = 0.4;
      }
      audio.tokyo(inTokyo, chime);
    }
  }
  // Little Tokyo's windows, neon and kanban come up with the night (tokyo.js emissive attribute)
  { const hr = clock.hour; const nk = hr >= 20.5 || hr < 5.2 ? 1 : hr >= 18 ? (hr - 18) / 2.5 : hr < 7.2 ? (7.2 - hr) / 2 : 0; setTokyoNight(nk); setGlareNight(nk); setStreakNight(nk); bikes?.night(nk); setWindowNight(nk); setSignNight(nk); if (heli) heli.night = nk; farTraffic?.update(dt, you.x, you.z, (world.radius + 0.5) * 256, nk); }
  if (weather) {
    // rain only at night (the clock's thresholds), in spells on the normal cycle, all night with ?night
    const nightNow = clock.hour >= 20.5 || clock.hour < 5.2;
    /* Rain is OFF unless asked for (2026-09-25, owner: "remove rain, it's
       bad"). ?rain brings the night spells back; __rain() still forces it. */
    weather.setEnabled(!rail?.hidden && (rainForce ?? (RAIN_ON && nightNow && (!DAY || rainSpell(now / 1000)))));
    weather.roofs = rail?.roofs(camera.position.x, camera.position.z) ?? null;      // dry under the stations' roofs and in the trains, wet beyond them
    weather.update(camera, you, dt); car.wet = weather.amount ?? 1; traffic.wet = car.wet; if (crowd) crowd.rain = car.wet; if (crowd?.bodies) { const e = crowd.bodies.env, me = onFoot.character?.human; e.cold = clock.hour < 6.5 || clock.hour > 21; if (me) me.env = e; } grade.setWet?.(car.wet);   // ?ssr: wet-street reflections follow the rain
    if (Math.abs((weather.amount ?? 1) - (rainHeard ?? -1)) > 0.05) { rainHeard = weather.amount; audio.setRain(rainHeard); }
    // the road LOOKS wet: uniforms only, no recompile. Dry must stay the day
    // contract (matte, bump 0.28) — writing a half-wet gloss at wet=0 is what
    // turned the asphalt grain into cobbles at noon.
    const tm = assets?.mat?.tarmac;
    if (tm) {
      const nk = (clock.hour >= 20.5 || clock.hour < 5.2) ? 1 : clock.hour >= 18 ? (clock.hour - 18) / 2.5 : clock.hour < 7.2 ? (7.2 - clock.hour) / 2 : 0;
      /* Little Tokyo's street is wet after dark whether or not it is raining --
         the reference still is a wet canyon, and the neon only reaches the road
         as a reflection. Asked of the district, not of a hand-typed rectangle:
         `lastDistrict` is already polled twice a second a few lines above, so
         this costs nothing. Photo mode flies the CAMERA out of the car, so it
         asks for the camera's own district instead. */
      const tokyoHere = photo?.on
        ? districtRef?.districtAt?.(camera.position.x, camera.position.z) === 'LITTLE TOKYO'
        : lastDistrict === 'LITTLE TOKYO';
      const look = wetTarmacLook(Math.max(car.wet, nk > 0.65 && tokyoHere ? 0.7 : 0), nk);
      /* After dark a road is lit by every shop and lamp along it; only six of those are lights here. So the stone itself comes up, a little warm. */
      tm.color.setRGB(0.27 + 0.45 * nk, 0.287 + 0.36 * nk, 0.314 + 0.29 * nk);
      tm.roughness = look.roughness;
      tm.envMapIntensity = look.envMapIntensity;
      tm.normalScale.setScalar(look.normalScale);
      grade.setWet?.(Math.max(car.wet, nk > 0.65 && tokyoHere ? 0.7 : 0));   // ?ssr: Tokyo's street is wet after dark, so it mirrors the signs too, not only in rain
    }
    if (stars && car.wet > 0.05) stars.visible = false;   // no stars through cloud (the clock re-decides every frame)
  }
  { const at = photo?.on ? camera.position : onFoot.active ? onFoot : currentVehicle; lightPool?.update(dt, at.x, at.z, traffic); }      // on foot too: the lamps used to stay lit round the car you had left
  storyCast?.light(lightPool?.spots.at(-1), clock.nightK ?? 0);
  (streaks ??= new HeadlightStreaks(scene)).update(camera, traffic, car);   // GTA anamorphic streaks on oncoming headlights (world/streaks.js)
  reputation?.update(dt, playerTarget.x, playerTarget.z, traffic, car, damageModel);
  intelScanner?.update(dt, camera, playerTarget, traffic, reputation?.safehouses);
  grade.setDrops(DAY ? 0 : chase.mode >= 2 ? 1.2 : 0.68);
  const speedRatio = Math.min(1, (Math.abs(car.fwdSpeed || 0) / 42)) * (car.nosActive ? 1.35 : 0.85);
  grade.setSpeed?.(speedRatio);
  const streamX = photo?.on ? camera.position.x : you.x;
  const streamZ = photo?.on ? camera.position.z : you.z;
  const streamVx = photo?.on ? 0 : (you.vx || 0);
  const streamVz = photo?.on ? 0 : (you.vz || 0);
  closet.preview(camera);
  mark('stream-start');
  world.update(streamX, streamZ, streamVx, streamVz);
  if (world.pass && car.z < -18) {
    const hit=passAt(car.x,car.z);
    const bend=hit && bends.findIndex(i=>hit.i>=i-18&&hit.i<=i+12);
    const stage=hit && hit.i>=passRoad.length-18 ? 8 : bend;
    if (Number.isInteger(stage) && stage>=0 && stage!==frame.bend) hud.flash(stage===8 ? 'KESAR · HILL STATION' : 'HAIRPIN '+(stage+1)+' / 8 · RIGHT');
    frame.bend=stage;
  }
  mark('stream-end');

  /* One render: the pipeline owns the frame (scene MRT pass, GTAO, bloom,
     tone map, grade — core/grade.js). renderer.info accumulates across a
     frame's internal passes and resets once per rAF by the renderer's own
     animation pump, so sampling after the pipeline reads the whole frame —
     scene + shadow passes + ~15 fullscreen post quads. */
  mark('render-start');
  const tRender0 = performance.now();
  hurtPulse = Math.max(0, hurtPulse - dt * 2.2);
  if (onFoot.active) audio.heartbeat?.(health, dt);   // under 25% you hear your own heart, quickening toward the end
  grade.setHurt?.(Math.max(hurtPulse, onFoot.active && health < 0.4 ? (0.4 - health) * 1.6 : 0));   // a hit flashes it; under 40% it stays
  /* Aboard and beside a train, seats and doors are an arm's length off: the lens may not cut them away. */
  const nearest = onFoot.active && onFoot.first && !photo.on && !idleCam && !storyCast?.on ? FPP_NEAR : seated ? 0.12 : rail?.at ? 0.18 : 0.5;
  if (camera.near !== nearest) { camera.near = nearest; camera.updateProjectionMatrix(); }
  /* In a metro hall or its tunnel the street above is out of sight: its blocks
     sit this one picture out, and are as they were straight after it. */
  const above = rail?.sealed && world.chunks ? [...world.chunks.values(), world.far].filter((g) => g?.visible) : null;
  if (above) for (const g of above) g.visible = false;
  camera.updateMatrixWorld();
  bikes?.draw(camera); crowd?.bodies?.fleet.draw();                 // who is in the picture, now that everybody has moved and the lens has settled
  if (!firstLook.done) firstLook.before(scene);
  try { grade.render(renderer, now / 1000); } finally { firstLook.after(performance.now() - tRender0); }
  if (above) for (const g of above) g.visible = true;
  gate.submitted();
  const renderMs = performance.now() - tRender0;
  mark('render-end');
  if (districtRef && !frame.warmedActor && onFoot.character.ready && grade.warmActor) {
    frame.warmedActor = true;
    if (!onFoot.active) grade.warmActor(renderer,onFoot.character.root)
      .catch(e => console.warn('Actor precompile:',e.message));
  }
  mark('frame-end');
  // the first real frame is on screen: drop the boot overlay
  /* The loading screen comes down only once the first ring of chunks is
     built AND every pipeline is compiled -- including the hidden collision
     effects -- so the first thing you see is a frame that already runs at
     speed, not one that stalls on its first crash. */
  /* Hold the boot screen until the DISTRICT has landed too. `world` starts as
     the legacy grid (no `primed`, so the gate read true) and the district
     arrives later: the player saw the car at the grid origin, then it jumped
     to Kingsway when the district resolved. Wait for districtRef unless the
     district load failed, in which case the grid is all there is. */
  /* NOT gated on the overlay (2026-09-23): it was `boot && ...`, and the
     stuck-boot guard (12 s without a reported phase) and the frame-error path
     both null `boot` -- so a slow boot skipped the warm-up for the whole
     session and every pipeline compiled mid-game, one hitch at a time. Once
     the world is ready it warms, overlay or not. */
  if (boot && !warming && districtRef && world.chunks) {   // the loader's last phase: the first ring of city blocks, counted
    const ring = (2 * (Q.streamRadius ?? 1) + 1) ** 2, n = Math.min(ring, world.chunks.size);
    if (n !== frame.bootChunks) { frame.bootChunks = n; setBootProgress(70 + Math.round((n / ring) * 25), `Building city blocks… ${n}/${ring}`); }
  }
  const looking = boot && !firstLook.done && firstLook.waiting > 0;
  if (looking && !warming && (world.primed ?? true)) setBootProgress(95, `Painting the city… ${firstLook.seen.size}/${firstLook.seen.size + firstLook.waiting}`);
  if (!warming && !looking && (world.primed ?? true) && (districtRef || districtFailed)) {
    warming = true; firstLook.done = true;
    // The visible scene has already rendered. On lighter presets, skip the
    // extra compile of hidden effects and vehicles. First use may hitch.
    const precompile = Q.precompile || new URLSearchParams(location.search).has('precompile');
    if (TOUCH || !precompile) {
      setBootProgress(100, 'Ready!');
      dropBoot();
    } else {
    setBootProgress(95, 'Warming shaders…');
    const dummyGroup = new THREE.Group();
    const testBox = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const compileMats = new Set();
    if (assets?.mat) {
      for (const m of Object.values(assets.mat)) if (m?.isMaterial) compileMats.add(m);
    }
    if (assets?.facades) {
      for (const g of Object.values(assets.facades)) {
        if (Array.isArray(g)) for (const m of g) if (m?.isMaterial) compileMats.add(m);
      }
    }
    if (world?.catalogue?.materials) {
      for (const m of world.catalogue.materials.values()) if (m?.isMaterial) compileMats.add(m);
    }
    if (assets?.kitBuildings) {
      for (const kb of Object.values(assets.kitBuildings)) if (kb?.mat?.isMaterial) compileMats.add(kb.mat);
    }
    /* The shooting layer's materials too. A firefight is exactly when materials
       first meet the lights -- officer, weapon, muzzle flash, tracer, sparks --
       and each first meeting is a 30-80 ms pipeline compile. Meet them here. */
    compileMats.add(officerMaterial());
    compileMats.add(weaponMaterial());
    if (weapon?.flash?.material) { if (!weapon.flash.material.mrtNode) glow(weapon.flash.material, 2.5); compileMats.add(weapon.flash.material); }   // glow it NOW, or the glowed variant compiles on the first shot
    if (weapon?.tracer?.material) compileMats.add(weapon.tracer.material);
    compileMats.add(tracers.material);
    if (weapon?.sparks?.material) compileMats.add(weapon.sparks.material);
    if (weapon?.blood?.material) compileMats.add(weapon.blood.material);
    if (weapon?.casings?.material) compileMats.add(weapon.casings.material);
    compileMats.add(puffs.mesh.material);
    compileMats.add(decals.mesh.material);
    compileMats.add(bloodDecals.mesh.material);
    compileMats.add(grenades.ball.material); compileMats.add(grenades.mat);
    for (const m of policeMaterials()) compileMats.add(m);
    compileMats.add(tokyoMaterial());
    /* The Tokyo buildings' own material reads `surf`, `emit`, `flick` and the
       colour attribute: warmed on the test box it would compile a variant the
       chunk mesh never draws (the road-wear trap below), so it gets a painted
       box that carries all of them. */
    const tokyoWarm = new THREE.Mesh(tokyoWarmGeometry(), tokyoFacadeMaterial());
    tokyoWarm.position.set(0, -50, 0); dummyGroup.add(tokyoWarm);
    /* Road wear (world/decals.js) is warmed by hand below, not through
       compileMats: its colorNode reads aTile/aFade and getAttributes SKIPS an
       attribute the geometry lacks, so warming it on the test box compiles a
       variant the chunk mesh never uses. Calling it here also paints the
       1024^2 atlas at boot instead of inside the first chunk build. */
    wearDecalMaterial();
    /* The pipeline is keyed on the material AND the object kind: a
       PointsMaterial warmed on a Mesh compiles the wrong program, and an
       InstancedMesh's vertex stage differs from a Mesh's. Warm each on what
       will draw it. */
    const pointsGeo = new THREE.BufferGeometry(); pointsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -50, 0, 1, -50, 0]), 3));
    pointsGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(6), 3));
    const instanced = new Set([weapon?.casings?.material, decals.mesh.material, bloodDecals.mesh.material]);
    const paintBox = testBox.clone();
    paintBox.setAttribute('color', new THREE.BufferAttribute(new Float32Array(paintBox.attributes.position.count * 3).fill(1), 3));
    for (const mat of compileMats) {
      if (mat.isPointsMaterial) dummyGroup.add(new THREE.Points(pointsGeo, mat));
      else if (mat.isLineBasicMaterial) dummyGroup.add(new THREE.LineSegments(pointsGeo, mat));
      else if (instanced.has(mat)) { const im = new THREE.InstancedMesh(testBox, mat, 1); im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, -50, 0)); dummyGroup.add(im); }
      else dummyGroup.add(new THREE.Mesh(mat.vertexColors ? paintBox : testBox, mat));
    }
    {
      const dg = wearDecalGeometry();
      dg.setAttribute('aTile', new THREE.InstancedBufferAttribute(new Float32Array(2), 2));
      dg.setAttribute('aFade', new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
      const dwm = new THREE.InstancedMesh(dg, wearDecalMaterial(), 1);
      dwm.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, -50, 0));
      dummyGroup.add(dwm);
    }
    /* Painted street furniture draws with vertexColors clones of the library
       materials; warmed on a box WITH a colour attribute, or it compiles the
       white-fallback variant no chunk uses. */
    for (const m of world?.catalogue?.paintedMaterials?.() ?? []) dummyGroup.add(new THREE.Mesh(paintBox, m));
    // Little Tokyo's boards, the same way: an InstancedMesh carrying aCell. Also paints their atlas now, not in the first Tokyo chunk.
    dummyGroup.add(tokyoBoardMesh([{ m: new THREE.Matrix4().makeTranslation(0, -50, 0), cell: [0, 0, 0.25, 0.0625] }]));
    /* The machines that arrive mid-game (2026-09-23): a dispatched tank and a
       delivered helicopter share their materials with every later one, so one
       model of each here is the whole cost of their pipelines. */
    const warmHeli = buildHeliModel({ livery: 'civil' });
    dummyGroup.add(buildTankModel().group, warmHeli.group);
    scene.add(dummyGroup);

    /* compileAsync runs the RENDER's visibility pass: an invisible group skips
       its whole subtree and every mesh is frustum-tested against the boot
       camera. The dummies sat at the world origin, 2.7 km behind the spawn
       camera, so the list above was culled before it compiled -- every first
       spark, decal, flash and effect was a pipeline compile mid-game. For the
       warm-up nothing is culled: dummies and un-hidden meshes compile with
       frustumCulled off (and get it back), and the police helicopter's hidden
       group is shown, since it only appears at three stars, mid-pursuit. */
    const unculled = [];
    const uncull = (o) => { if (o.frustumCulled) { unculled.push(o); o.frustumCulled = false; } };
    dummyGroup.traverse(uncull);
    const hidden = [];
    scene.traverse((o) => { if ((o.isPoints || o.isMesh) && !o.visible && !o.isInstancedMesh && !o.userData?.shell) { hidden.push(o); o.visible = true; uncull(o); } });
    const hiddenGroups = [heli?.group].filter((g) => g && !g.visible);
    for (const g of hiddenGroups) { g.visible = true; g.traverse(uncull); }
    // never let the warm-up hold the game hostage: 1.5 s, then in you go regardless
    const drop = () => {
      setBootProgress(100, 'Ready!');
      for (const o of hidden) o.visible = false;
      for (const g of hiddenGroups) g.visible = false;
      for (const o of unculled) o.frustumCulled = true;
      for (const m of [warmHeli.disc, warmHeli.beacon, warmHeli.tailStrobe]) { m.geometry.dispose(); m.material.dispose(); }   // its own parts; the rest is the shared kit
      scene.remove(dummyGroup);
      testBox.dispose(); paintBox.dispose();
      tokyoWarm.geometry.dispose();
      dropBoot();
      if (window._startBackgroundAssetStream) window._startBackgroundAssetStream();
    };
    Promise.race([(grade.warmActor?.(renderer, scene) ?? renderer.compileAsync(scene, camera)), new Promise((r) => setTimeout(r, 1500))])
      .catch((e) => console.warn('warm-up:', e.message)).then(drop);
    }
  }
  stats.sample(renderer);
  /* drawCalls, not calls: `render.calls` counts render-pass INVOCATIONS since
     load and is never reset, so the banner's old "907 DRAWS" was a lifetime
     pass counter that happened to look plausible. `drawCalls` is the real
     per-frame number and matches the F3 overlay. */
  stats.update(dt, world, renderer, { physics: physMs, render: renderMs }, {
    pendingLoads: catalogueRef?.pendingLoads ?? 0,
    texturesLoading: !!catalogueRef?.texturesLoading,
    bootPhase: boot ? bootPhaseName : null,
  });
  const { draws, tris } = stats.snapshot;   // the whole frame, replayed chunks included (ui/stats.js sample)

  const missionTarget = (story && story.active && story.active.steps[story.stepIdx]?.target)
    ? { x: story.active.steps[story.stepIdx].target.x, z: story.active.steps[story.stepIdx].target.z }
    : (jobs && jobs.job)
      ? {
          x: jobs.job.pickedUp ? jobs.job.b.x : jobs.job.a.x,
          z: jobs.job.pickedUp ? (jobs.job.b.z !== undefined ? jobs.job.b.z : jobs.job.b.y) : (jobs.job.a.z !== undefined ? jobs.job.a.z : jobs.job.a.y),
        }
      : (mission && mission.active && mission.points && mission.points[mission.index])
        ? {
            x: mission.points[mission.index].x,
            z: mission.points[mission.index].z !== undefined ? mission.points[mission.index].z : mission.points[mission.index].y,
          }
        : null;
  hud.you = onFoot.active ? { x: onFoot.x, y: onFoot.y || 0, z: onFoot.z, yaw: onFoot.camYaw } : null;
  if (rail?.at && navigation) { navigation.routePoints = []; navigation.turnInfo = null; navigation.lastTarget = null; }       // no streets to follow on a platform or a train
  else navigation?.update(hud.you ?? currentVehicle, missionTarget);

  if (frame.showFootHud !== onFoot.active) {
    frame.showFootHud = onFoot.active;
    document.body.classList.toggle('on-foot', onFoot.active);
  }
  hud.update(currentVehicle, traffic, mission, net, heli);
  if (bustFlash > 0) {
    bustFlash -= dt;
    hud.setBusted(bustFlash);
    if (bustFlash <= 0) hud.setDead(false);
  }
  audio.update(currentVehicle, !onFoot.active);
  const earX = onFoot.active ? onFoot.x : currentVehicle.x, earZ = onFoot.active ? onFoot.z : currentVehicle.z;      // you hear from where you are, not from the car you left
  ears.update(dt, { x: earX, z: earZ, look: onFoot.active ? onFoot.camYaw : currentVehicle.yaw, foot: onFoot.active && !onFoot.bike, speed: onFoot.speed, grounded: onFoot.isGrounded && !onFoot.vault && !onFoot.climb, land: onFoot.land, sat: !!onFoot.sit, crouch, surface: rail?.at === 'car' ? 'metal' : !onFoot.indoors && beach && !rail?.at && nearBay(earX, earZ, 60) ? 'sand' : lastDistrict === 'GREENFELL PARK' ? 'grass' : 'pavement' });
  radio?.updatePass(!!(started && world.pass && car.z < -18 && !onFoot.active && currentVehicle === car));
  /* Where you are, as a mix. The beach, the promenade, the riverside and the
     harbour were all built this week and every one of them is silent; this is
     the bed under them. Cross-faded inside sfx.place(), never switched, or the
     bed pops as you cross a boundary. `elevated` uses the deck height the
     physics already knows, so a bridge gets its own wind without a new test. */
  {
    const vx = earX, vz = earZ, under = rail?.hidden;                       // nothing of the street in the metro
    const deck = districtRef?.elevationAt?.(vx, vz) ?? 0;
    audio.place?.(lastDistrict, {
      onBeach: !under && !!beach && nearBay(vx, vz),
      onWater: (districtRef?.data?.water?.river && nearRiver(vx, vz)) || false,
      elevated: !under && deck > 3.5,
      crowd: crowd ? 0.6 : 0,
      dt,
    });
  }
  /* The nearest live cruiser's siren: louder as it closes, panned to its
     side, gone when the stars are. traffic._nearest is this frame's distance. */
  if (audio.siren) {
    let sx = 0, sz = 0, sd = Infinity;
    // hunting cruisers, or a patrol answering a call
    for (const c of traffic.police) { if (!c.live || !(traffic.wanted > 0 || c.respondT > 0)) continue; const d = Math.hypot(c.x - earX, c.z - earZ); if (d < sd) { sd = d; sx = c.x; sz = c.z; } }
    if (sd < 260 && !rail?.hidden) { const [pan, far] = ears.place(sx, sz, 260); audio.siren(pan, far); }
    else audio.siren(0, 1);
  }
  /* Halstead Bay is a harbour city and the car's ground plane is y=0
     everywhere, so without this you simply drive out to sea. Sink, then put
     the car back on the nearest quay -- the map already tags 79 of them. */
  if (districtRef && !drowning && !onFoot.active && !dying && districtRef.inWater(car.x, car.z)) drowning = 0.001;
  if (drowning) {
    drowning += dt;
    car.throttle = 0; car.brake = 0;
    car.vx *= Math.exp(-dt * 2.2); car.vz *= Math.exp(-dt * 2.2);
    hero.position.y = -Math.min(3.4, drowning * 1.7);
    if (drowning > 2.4 && !dying) {
      /* The sea is a death like any other (2026-09-11): the same blackout,
         hospital fee, lost job and kept stars as a fireball. It used to hand
         the car back on the nearest quay and forgive a star, which made the
         harbour the safest place in the city to be wanted in. */
      hero.position.y = 0;
      dying = 0.01;        // next frame the dying block runs hud.blackout(onDeath)
    }
  }

  if (car.hitTag) {
    /* Impact BANDS, not one thud scaled (2026-09-15). A glancing scrape and a
       head-on are different events, not the same one played louder: the scrape
       is long and bright, the heavy hit is short and low. audio.thud still
       covers the middle; these are its ends. Thresholds match the ones damage
       already uses -- 4.5 is "hurt the other car", 9 is "hurt it badly". */
    {
      const f = car.hitForce || 0;
      if (f > 9) audio.crunch?.(1);
      else if (f > 4.5) audio.crunch?.(0.45);
      else if (f > 1.2) audio.scrape?.(Math.min(1, f / 4.5));
      if (f > 9) audio.glass?.();
    }
    traffic.reportCrime(car.hitTag, car.hitForce || 0, { crash: true });   // crash: on easy only a cruiser reports a bumped civilian car (traffic.js); shots, blasts and carjacks share the tag but not this flag
    damageModel.hit(car.hitForce || 0, car.hitAt, DIFF.crashScale);
    // ramming a car or a cruiser hurts ITS engine too: a hard hit is one or two of its eight points (PIT them back)
    if (car.hitRef && car.hitTag === 'traffic' && !net && !traffic.racePath && !onFoot.active) rage?.bump(car.hitRef, car.hitForce || 0, car.hitAt);
    if (car.hitRef && (car.hitForce || 0) > 4.5) damageVehicle(car.hitRef, (car.hitForce || 0) > 9 ? 2 : 1, car.hitTag === 'police');
    car.hitTag = null; car.hitForce = 0; car.hitRef = null;
  }
  if (car.hitAt && car.impact > 2.4) damageModel.hit(car.impact, car.hitAt, DIFF.crashScale);   // once per contact event: collision.js sets hitAt only on a new-max hit this frame and it is cleared below -- un-gated, a 54 km/h wall wrote the car off over ~14 frames and every police round was charged twice
  if (car.impact > 3.2 && car.hitAt && !onFoot.active) {
    // the crash you see: sparks off the contact point and a burst of dust, scaled by the hit
    const k = Math.min(1, (car.impact - 3) / 12), hx = car.hitAt.x, hz = car.hitAt.z, gy = groundHeightAt(hx, hz);
    const ddx = (hx - car.x), ddz = (hz - car.z), dl = Math.hypot(ddx, ddz) || 1;
    weapon.sparksAt?.(hx, gy + 0.45, hz, ddx / dl, ddz / dl);
    /* Weight: a hard hit (over ~30 km/h into it) gets the hit-stop and the
       pad's rumble, both scaled; a scrape gets neither. */
    if (car.impact > 8 && performance.now() - lastHitStopAt > 900) {   // one beat per crash: grinding along a wall must not hold the world in slow motion
      lastHitStopAt = performance.now();
      hitStop = Math.max(hitStop, 0.2 + Math.min(0.12, (car.impact - 8) * 0.01));
      try {
        for (const pad of navigator.getGamepads?.() || []) pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 180 + k * 220, strongMagnitude: 0.5 + k * 0.5, weakMagnitude: 0.8 });
      } catch { /* no rumble on this pad */ }
    }
    for (let i = 0, n = 2 + Math.round(k * 5); i < n; i++) puffs.puff(hx + (Math.random() - 0.5) * 1.2, gy + 0.3 + Math.random() * 0.6, hz + (Math.random() - 0.5) * 1.2, { r: 0.24, g: 0.22, b: 0.19, life: 1.0 + k, vy: 0.8 + k, vx: -ddx / dl * 1.5, vz: -ddz / dl * 1.5 });
  }
  car.hitAt = null;

  /* Burning, then gone.
     The car warns you and starts a clock. Get out and you live; the wreck
     still goes up. Stay in and it takes you with it. */
  const wasBurning = damageModel.burning;
  const blew = damageModel.update(car, hero.userData.paint, dt);
  if (damageModel.burning && !wasBurning) hud.flash('ENGINE ON FIRE — F TO GET OUT');
  if (damageModel.burning && !onFoot.active && !flying) {
    const left = damageModel.secondsLeft;
    if (left < 5) hud.flash(`GET OUT — ${left.toFixed(1)}s`);
  }
  if (blew) {
    damageModel.explode(car.x, car.z);
    audio.thud ? audio.thud(9) : audio.gunshot();
    // anything close gets shoved
    for (const v of traffic.cars.concat(traffic.police)) {
      if (!v.live) continue;
      const d = Math.hypot(v.x - car.x, v.z - car.z);
      if (d < 14) { v.speed *= 0.3; v.x += (v.x - car.x) / d * 3; v.z += (v.z - car.z) / d * 3; }
    }
    if (crowd) for (const p of crowd.people) {
      if (p.live && Math.hypot(p.x - car.x, p.z - car.z) < 12) p.down = 0.001;
    }
    if (onFoot.active || flying) {
      // you got out in time
      hud.flash('THE CAR IS GONE');
      chase.shake = 0.9;
      respawnCar(car.x + 30, car.z + 30);
    } else {
      /* You do not blink and reappear downtown. The blast plays, you watch the
         car you were sitting in come apart, and only then does the screen go
         black. Cutting on the same frame as the explosion hid the one piece of
         feedback that explains why you died. */
      dying = 1.15;
      chase.shake = 1.4;
      hero.visible = false;
    }
  }

  if (dying > 0) {
    dying -= dt;
    car.throttle = 0; car.brake = 1;
    if (dying <= 0) { dying = 0; hud.blackout(onDeath); }
  }
  car.impact *= Math.exp(-dt * 8);

  frames++; elapsed += dt;
  if (elapsed > 0.5) {
    const fps = Math.round(frames / elapsed);
    frames = 0; elapsed = 0;
    hud.setStats(
      `${fps} FPS · ${draws} DRAWS · ` +
      `${(tris / 1000).toFixed(0)}K TRIS` +
      (padConnected() ? ' · PAD' : ''),
    );
  }
}
frame();

// handy for poking at the sim from the console
Object.assign(window, {
  THREE, scene, renderer, camera, car, city, traffic, chase, start,
  startFilm, stopFilm, Recorder, grade, audio, weather, signalState, onFoot,
  weapon, pullTrigger, skids, damageModel, useVehicle, debris, photo,
});
// defineProperty, not Object.assign: assign copies a getter's VALUE once, so
// window.film would be frozen at null for the life of the page
Object.defineProperty(window, 'film', { get: () => film, configurable: true });
Object.defineProperty(window, 'worldTime', { get: () => worldTime, configurable: true });
// same reason: these are all assigned long after this module finishes
// ROUTE is reassigned once the district loads, so it needs a getter too --
// Object.assign would freeze the pre-district lattice route on window forever
for (const k of ['heli', 'crowd', 'beach', 'water', 'world', 'mission', 'net', 'flying', 'ROUTE', 'stats', 'jobs']) {
  Object.defineProperty(window, k, {
    get: () => ({ heli, crowd, beach, water, world, mission, net, flying, ROUTE, stats, jobs })[k],
    configurable: true,
  });
}

/* Not on 'load': this is a deferred module, so by the time it evaluates the
   load event has usually already fired and the listener never runs. */
if (roomFromUrl()) joinRoom(roomFromUrl());

if (new URLSearchParams(location.search).has('film')) {
  addEventListener('load', () => { started = true; hud.dismiss(); startFilm(); });
}

/* No menu (2026-09-24, Arun): the game is the first screen. The opening shot and
   the name sit over it (2026-12-22) and the first key, tap or button takes them
   away; that same key already drives. */
addEventListener('keydown', (e) => { if (titleUp() && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) start(); });
moduleDone();   // everything above is declared: the district callback may run (see moduleReady)
