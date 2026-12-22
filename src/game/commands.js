import { HOSTED } from '../world/vendorCars.js';
import { RACE_CAR, RACE_NAME, carName, inGarage } from './garage.js';

/**
 * In-game slash command and sandbox cheat engine.
 *
 * All state mutations are handled via explicit system context setters passed
 * from main.js, honoring the 'Money comes from work only' design rule by gating
 * economy cheats behind ?debug.
 */

export const LANDMARKS = {
  downtown: { x: 2350, z: 1350, yaw: 0, name: 'Downtown Kingsway' },
  harbour:  { x: 1879.5, z: 2106.9, yaw: -0.121, name: 'Harbour Point' },
  bridge:   { x: 2600, z: 800, yaw: -Math.PI / 4, name: 'Halstead Suspension Bridge' },
  airport:  { x: 1181.7, z: 1120.6, yaw: 1.744, name: 'Airport District' },
  north:    { x: 2350, z: 450, yaw: Math.PI, name: 'North Bay Overlook' },
  marrow:   { x: 499, z: 1391, yaw: 0, name: 'Marrow Hill' },              // the suburb: gable roofs (photo preset marrow-hill)
  steelgate: { x: 3662, z: 1221, yaw: 0, name: 'Steelgate Chop Shop' },
  tokyo:    { x: 2160, z: 1564, yaw: -0.03, name: 'Little Tokyo Neon Boulevard' },
  track:    { x: 3560, z: 2457, yaw: 0, name: 'Halstead International Raceway' },
  garage:   { x: 2505, z: 1597.5, yaw: -0.03, name: 'Halstead Garage' },            // on the apron, facing down the aisle (world/showroom.js)
  base:     { x: 2621.4, z: 2038.6, yaw: -1.991, name: 'Fort Halstead' },              // on the apron, facing the gate (world/militaryBase.js)
  // London (2026-09-24): in the kerb lane (traffic keeps right: +Z heading east, -Z heading west)
  regent:   { x: 2300, z: 1770.5, yaw: 0, name: 'Regent Street' },                 // heading east down its 973 m
  quadrant: { x: 2150, z: 1762.5, yaw: Math.PI, name: 'Regent Street · The Quadrant' }, // heading west into the curve
  // Bridges (2026-09-26): on each span's end junction, facing across it. The
  // first two are in the compact city; lift and expressway need ?fullmap.
  broadway:   { x: 1760, z: 1620, yaw: -2.45, name: 'Broadway Bridge' },
  steelmile:  { x: 1676, z: 1289, yaw: 3.06, name: 'Steel Mile Bridge' },
  lift:       { x: 1930, z: 2318, yaw: -1.51, name: 'Halstead Lift Bridge (?fullmap)' },
  expressway: { x: 3088, z: 761, yaw: -1.397, name: 'The Expressway (?fullmap)' },
};

/* What /car and /racecar answer to. The public edition has its own cars only. */
const CARS = HOSTED
  ? { race: RACE_CAR, riva: 'riva-6', kestrel: 'kestrel-r', lumen: 'lumen-t', aeron: 'alpine-rs', s8: 'alpine-s', vela: 'vela-gt', bracken: 'bracken', drayman: 'drayman', morrow: 'morrow-v8', supercar: 'kestrel-r', suv: 'h-suv', taxi: 'h-taxi', patrol: 'h-police' }
  : { race: RACE_CAR, gt3: 's-porsche-gt3r', porsche: 's-porsche-gt3r', 992: 's-porsche-gt3r', c6r: 's-corvette-c6r', f40: 's-f40-comp', zr1: 's-corvette-zr1', corvette: 's-corvette-zr1', monza: 's-monza', patrol: 's-camaro-patrol', camaro: 's-camaro-350', bracken: 'bracken', drayman: 'drayman', morrow: 'morrow-v8' };
const CAR_LIST = HOSTED ? 'riva|kestrel|lumen|aeron|s8|vela|bracken|drayman|morrow|supercar|suv|taxi|patrol' : 'gt3|c6r|f40|zr1|monza|patrol|bracken|drayman|morrow';

/** 13 -> "13:00", 13.5 -> "13:30". */
export const clockText = (hour) => { const m = Math.round(hour * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export class CommandEngine {
  constructor(ctx) {
    this.ctx = ctx; // { car, traffic, garage, clock, damageModel, grade, chat, hud, teleport }
  }

  /**
   * Execute a command line.
   * Returns true if handled as a command, false if plain chat.
   */
  execute(line) {
    if (!line.startsWith('/')) return false;

    const parts = line.slice(1).trim().split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    const { chat } = this.ctx;

    switch (cmd) {
      case 'help':
      case 'commands': {
        chat.post('SYSTEM', 'Available Commands:');
        chat.post('SYSTEM', '· /track — HALSTEAD RACEWAY dedicated circuit (also Shift+T)');
        chat.post('SYSTEM', `· /racecar — Equip the ${RACE_NAME} race car`);
        chat.post('SYSTEM', '· /mile — THE HALSTEAD MILE scenic route (also Shift+R)');
        chat.post('SYSTEM', '· /wanted <0-5> or /clearheat — Police pursuit level');
        chat.post('SYSTEM', '· /nos — Equip & refill Nitrous Oxide');
        chat.post('SYSTEM', '· /repair — Fix all bodywork & damage');
        chat.post('SYSTEM', '· /tp <downtown|tokyo|regent|quadrant|track|base> — Teleport');
        chat.post('SYSTEM', '· /time <0-23|day|night|dusk> — Set city clock');
        chat.post('SYSTEM', '· /weather <clear|rain> — Set road precipitation');
        chat.post('SYSTEM', `· /car <${CAR_LIST}> — Spawn vehicle`);
        chat.post('SYSTEM', '· /grade <preset|list|cycle> — Cinematic color grade');
        chat.post('SYSTEM', '· /quality <low|medium|high|ultra|auto> — Quality preset (reloads); lite|full force the GPU tier');
        chat.post('SYSTEM', '· /perf — Live frame time & GPU performance stats');
        chat.post('SYSTEM', '· /cash <amount> — (Gated behind ?debug)');
        break;
      }

      case 'wanted': {
        const lvl = parseInt(args[0], 10);
        if (isNaN(lvl) || lvl < 0 || lvl > 5) {
          chat.post('SYSTEM', 'Usage: /wanted <0-5>');
        } else {
          this.ctx.setWanted(lvl);
          chat.post('SYSTEM', `Wanted level set to ${lvl} star${lvl === 1 ? '' : 's'}.`);
        }
        break;
      }

      case 'clearheat':
      case 'clear': {
        this.ctx.setWanted(0);
        chat.post('SYSTEM', 'Wanted heat cleared. All patrol units standing down.');
        break;
      }

      case 'nos':
      case 'boost': {
        if (this.ctx.garage) {
          // installNos() would charge $3,000 and refuse when broke; mirror
          // its state writes instead so the cheat also survives a reload.
          this.ctx.garage.hasNos = true;
          this.ctx.garage.nosGauge = 1.0;
          try { localStorage.setItem('hb.has_nos', 'true'); } catch { /* private mode */ }
          chat.post('SYSTEM', '🚀 Nitrous Oxide (NOS) installed. Hold SHIFT to boost.');
        }
        break;
      }

      case 'repair':
      case 'fix': {
        if (this.ctx.damageModel) {
          this.ctx.damageModel.repair();
        }
        this.ctx.car.impact = 0;
        this.ctx.setHealth(1.0);
        chat.post('SYSTEM', '🔧 Vehicle fully repaired. Chassis & bodywork restored.');
        break;
      }

      case 'track':
      case 'circuit':
      case 'raceway': {
        // Halstead International Raceway -- also Shift+T.
        this.ctx.startTrackRace?.();
        chat.post('SYSTEM', '🏎️ HALSTEAD INTERNATIONAL RACEWAY: 2.34 km circuit. Staging 3-lap race…');
        break;
      }

      case 'mile':
      case 'route':
      case 'scenic': {
        // THE HALSTEAD MILE -- also Shift+R. See game/scenicRoute.js.
        this.ctx.mile?.();
        chat.post('SYSTEM', 'THE HALSTEAD MILE: 5.7 km, 8 marks. Old Quarter, the river, the lift bridge at golden hour, the bay.');
        break;
      }

      case 'tp':
      case 'teleport': {
        const targetKey = (args[0] || '').toLowerCase();
        const spot = LANDMARKS[targetKey];
        /* The compact city (world/playArea.js): harbour, bridge, airport, north,
           marrow and steelgate all stand outside its wall, and a teleport there
           would only be pushed straight back. `wall` is the city plus the
           raceway island, so downtown, tokyo and track still go. */
        const wall = this.ctx.world?.district?.wall;
        /* Before the district lands (world is still the legacy City, which has
           no district) there is no wall to check against: a /tp harbour in the
           first seconds was dragged to the outline -- mid-river in the west --
           the moment the wall arrived. Refused in either map, as the Mile and
           the raceway already are. */
        if (spot && !this.ctx.world?.district) {
          chat.post('SYSTEM', 'The city is still loading. Try again in a moment.');
          this.ctx.hud?.flash?.('CITY STILL LOADING');
        } else if (spot && wall && !wall.contains(spot.x, spot.z)) {
          chat.post('SYSTEM', `${spot.name} is outside the compact city. Reload with ?fullmap for the whole bay.`);
          this.ctx.hud?.flash?.('OUTSIDE THE COMPACT CITY · ?fullmap');
        } else if (spot) {
          this.ctx.teleport(spot.x, spot.z, spot.yaw);
          chat.post('SYSTEM', `Teleported to ${spot.name}.`);
        } else {
          chat.post('SYSTEM', `Unknown landmark. Options: ${Object.keys(LANDMARKS).join(', ')}`);
        }
        break;
      }

      case 'time': {
        const val = (args[0] || '').toLowerCase();
        let hour = 0;
        if (val === 'day' || val === 'noon') hour = 12;
        else if (val === 'night' || val === 'midnight') hour = 0;
        else if (val === 'dusk' || val === 'sunset') hour = 19;
        else if (val === 'dawn' || val === 'sunrise') hour = 6;
        else hour = parseFloat(val);

        if (!isNaN(hour) && hour >= 0 && hour <= 24) {
          this.ctx.setTime(hour);
          chat.post('SYSTEM', `City clock set to ${clockText(hour)}.`);
        } else {
          chat.post('SYSTEM', 'Usage: /time <0-24 | day | night | dusk | dawn>');
        }
        break;
      }

      case 'weather': {
        const w = (args[0] || '').toLowerCase();
        if (w === 'rain' || w === 'storm') {
          if (this.ctx.grade) this.ctx.grade.setDrops(0.85);
          chat.post('SYSTEM', 'Weather updated: Heavy precipitation active.');
        } else if (w === 'clear' || w === 'dry') {
          if (this.ctx.grade) this.ctx.grade.setDrops(0.0);
          chat.post('SYSTEM', 'Weather updated: Clear skies.');
        } else {
          chat.post('SYSTEM', 'Usage: /weather <clear|rain>');
        }
        break;
      }

      case 'cash': {
        const isDebug = typeof location !== 'undefined' && location.search.includes('debug');
        if (!isDebug) {
          chat.post('SYSTEM', '🔒 /cash is locked. Money comes from work only. Add ?debug to URL to enable.');
          break;
        }
        const amt = parseInt(args[0], 10);
        if (isNaN(amt) || amt <= 0) {
          chat.post('SYSTEM', 'Usage: /cash <amount>');
        } else {
          if (this.ctx.garage) {
            // cash is a getter over jobs.cash -- assigning it throws. addCash
            // is the real setter and persists + flashes for us.
            this.ctx.garage.addCash(amt, 'DEBUG');
            chat.post('SYSTEM', `Debug: Added ${amt.toLocaleString()} to account.`);
          }
        }
        break;
      }

      case 'racecar':
      case 'gt3':
      case 'car':
      case 'spawn': {
        const direct = cmd === 'gt3' || cmd === 'racecar';
        const model = (args[0] || (direct ? 'race' : '')).toLowerCase();
        const carId = CARS[model] ?? (inGarage(model) ? model : null);   // a car this edition has, or no car at all
        if (carId && this.ctx.switchCar?.(carId)) {
          chat.post('SYSTEM', `🏎️ Spawned vehicle: ${carId === RACE_CAR ? RACE_NAME : carName(carId)}`);
        } else {
          chat.post('SYSTEM', `Available: ${CAR_LIST.replaceAll('|', ', ')}`);
        }
        break;
      }

      case 'grade':
      case 'lut': {
        const { grade } = this.ctx;
        if (!grade) {
          chat.post('SYSTEM', 'Color grade system is unavailable.');
          break;
        }
        const sub = (args[0] || '').toUpperCase();
        if (!sub || sub === 'LIST') {
          const list = Object.keys(grade.presets || {}).join(', ');
          chat.post('SYSTEM', `Current grade: ${grade.currentPreset}. Available: ${list}`);
          chat.post('SYSTEM', 'Usage: /grade <preset_name> or /grade cycle');
        } else if (sub === 'CYCLE' || sub === 'NEXT') {
          const next = grade.cyclePreset(1);
          chat.post('SYSTEM', `Color grade swapped to: ${grade.presetDetails?.name || next}`);
        } else if (grade.presets && grade.presets[sub]) {
          grade.setPreset(sub);
          chat.post('SYSTEM', `Color grade set to: ${grade.presetDetails?.name || sub}`);
        } else if (sub === 'DEFAULT' || sub === 'RESET') {
          grade.setPreset('DEFAULT');
          chat.post('SYSTEM', 'Color grade restored to Dynamic Timecycle.');
        } else {
          chat.post('SYSTEM', `Unknown grade preset '${args[0]}'. Use '/grade list'.`);
        }
        break;
      }

      case 'quality': {
        const mode = (args[0] || '').toLowerCase();
        // low|medium|high: core/quality.js presets; lite|full: the GPU tier override gpu.js reads from the same key. Both are boot-time, so both reload.
        if (mode === 'low' || mode === 'medium' || mode === 'high' || mode === 'ultra' || mode === 'lite' || mode === 'full') {
          chat.post('SYSTEM', `Setting quality to ${mode.toUpperCase()}... (reloading engine)`);
          this.ctx.setQuality?.(mode);
        } else if (mode === 'auto' || mode === 'default' || mode === 'reset') {
          chat.post('SYSTEM', 'Resetting quality to auto hardware detection... (reloading engine)');
          this.ctx.setQuality?.('auto');
        } else {
          const current = this.ctx.isLite ? 'LITE' : 'FULL';
          const gpu = this.ctx.gpuInfo?.gpuDesc || 'unknown';
          const q = this.ctx.quality;
          chat.post('SYSTEM', `Current quality: ${current} tier${q ? `, preset ${q.name.toUpperCase()} (${q.source})` : ''} (GPU: ${gpu})`);
          chat.post('SYSTEM', 'Usage: /quality low | medium | high | ultra | auto  (lite | full force the tier)');
        }
        break;
      }

      case 'perf':
      case 'fps': {
        const stats = this.ctx.stats;
        const renderer = this.ctx.renderer;
        if (!stats) {
          chat.post('SYSTEM', 'Performance monitor unavailable.');
          break;
        }
        const sorted = [...stats.samples].sort((a, b) => a.ms - b.ms);
        const n = sorted.length;
        const median = n ? (sorted[n >> 1]?.ms || 0).toFixed(1) : '-';
        const p95 = n ? (sorted[Math.min(n - 1, Math.floor(n * 0.95))]?.ms || 0).toFixed(1) : '-';
        const worst = n ? (sorted[n - 1]?.ms || 0).toFixed(1) : '-';
        const draws = (stats.snapshot.draws || 0) + (stats.snapshot.bundledDraws || 0);
        const mTris = (((stats.snapshot.tris || 0) + (stats.snapshot.bundledTris || 0)) / 1e6).toFixed(2);
        const liveChunks = this.ctx.world?.chunks?.size ?? '-';
        const pxRatio = renderer?.getPixelRatio ? renderer.getPixelRatio().toFixed(2) : '-';
        const quality = (this.ctx.isLite ? 'LITE' : 'FULL') + (this.ctx.quality ? `/${this.ctx.quality.name.toUpperCase()}` : '');

        chat.post('SYSTEM', `[PERF] Mode: ${quality} | Frame Med: ${median}ms | 95th: ${p95}ms | Worst: ${worst}ms`);
        chat.post('SYSTEM', `[PERF] Draws: ${draws} | Tris: ${mTris}M | Chunks: ${liveChunks} | DPR: ${pxRatio}`);
        break;
      }

      default:
        chat.post('SYSTEM', `Unknown command: /${cmd}. Type /help for list.`);
        break;
    }

    return true;
  }
}
