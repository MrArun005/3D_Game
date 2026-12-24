import { FLIGHT_KEYS, FLIGHT_TOUCH } from '../game/flight.js';
import { RACEWAY_POLY } from '../world/playArea.js';
import { placeAt } from '../world/placeNames.js';
import { V } from '../vehicle/config.js';
import { searchRadius, policeAfter, NO_RACE } from '../game/policeAi.js';
import { CELL } from '../world/metrics.js';
import { carTag } from '../game/garage.js';

/* flash() timing. An identical line inside DEDUP_MS is dropped outright; a
   different one queues behind whatever is on screen instead of erasing it. */
const FLASH_MS = 3200;        // a message on its own
const FLASH_QUEUED_MS = 1600; // one with others waiting behind it
const FLASH_DEDUP_MS = 2500;

/* Two messages that differ only in their numbers are the SAME message with a
   new value ("GET OUT - 4.2s", "GRENADES . 3"). Those must update in place, or
   a per-frame countdown fills the queue and the screen runs seconds behind. */
const flashKey = (t) => t.replace(/[\d.,]+/g, '#');

/**
 * The big map's one transform, world metres -> canvas pixels: px = ox + x * sc,
 * pz = oz + z * sc, the box `b` ({x0, z0, x1, z1}) fitted under the title bar.
 * The whole bay is b = (0, 0, w, h) -- the old transform exactly; the compact
 * city (world/playArea.js) passes its own box and the map zooms ~2x onto it.
 * Pure, so the click-to-waypoint inverse can be tested against it.
 * `left`: a phone keeps the legend in a column there (the title bar is too short).
 */
export function mapTransform(elW, elH, b, left = 0) {
  const PAD_X = 26, PAD_TOP = 54, PAD_BOT = 26;      // room for the title bar
  const bw = b.x1 - b.x0, bh = b.z1 - b.z0;
  const sc = Math.min((elW - left - PAD_X * 2) / bw, (elH - PAD_TOP - PAD_BOT) / bh);
  return {
    sc,
    ox: left + (elW - left - bw * sc) / 2 - b.x0 * sc,
    oz: PAD_TOP + (elH - PAD_TOP - PAD_BOT - bh * sc) / 2 - b.z0 * sc,
  };
}
/**
 * The big map's legend, in as few rows as fit between `left` (the end of the
 * title bar's text) and `right`, spread evenly over the bar: `widths` are the
 * entries' text widths, the answer is { x (of the mark), y } for each. Pure.
 */
export function legendRows(widths, left, right, bar = 54) {
  const MARK = 14, GAP = 24, HEAD = 6, need = widths.map((w) => w + MARK + GAP), room = right - left - HEAD + GAP, fill = (max) => { const rows = [[]]; let x = 0; need.forEach((w, i) => { if (x + w > max && rows.at(-1).length) { rows.push([]); x = 0; } rows.at(-1).push(i); x += w; }); return rows; };
  let rows = fill(room); for (let max = need.reduce((a, b) => a + b, 0) / rows.length; max < room; max += 8) { const r = fill(max); if (r.length === rows.length) { rows = r; break; } }      // even lengths, not one long and one short
  const step = Math.min(21, (bar - 12) / rows.length), at = [];
  rows.forEach((row, j) => { let x = right; for (const i of row.slice().reverse()) { x -= widths[i] + MARK; at[i] = { x, y: bar / 2 + 1 + (j - (rows.length - 1) / 2) * step }; x -= GAP; } });
  return at;
}
/** Marks on the map ({ px, pz }) moved apart, each half of the way, until none is within `d` of another. Changes them; pure otherwise. */
export function moveApart(marks, d = 16) {
  for (let n = 0, hit = true; hit && n < 40; n++) {
    hit = false;
    for (let i = 0; i < marks.length; i++) for (let j = i + 1; j < marks.length; j++) {
      const a = marks[i], b = marks[j]; let dx = b.px - a.px, dz = b.pz - a.pz, D = Math.hypot(dx, dz); if (D >= d - 1e-6) continue;
      if (D < 1e-6) { dx = 1; dz = 0; D = 1; a.px -= 0.01; } hit = true; const k = (d - Math.hypot(b.px - a.px, b.pz - a.pz)) / 2 + 0.01; a.px -= (dx / D) * k; a.pz -= (dz / D) * k; b.px += (dx / D) * k; b.pz += (dz / D) * k;
    }
  }
  return marks;
}
/**
 * Where the minimap's N stands, for a map of `S` pixels turned by `rot`: on the
 * rim, but never under the clock at the top or the place name at the bottom.
 * It slides along their edge, so it does not jump. Pure.
 */
export function northMark(rot, S) {
  const C = S / 2, R = C - 6;
  return [C - Math.sin(rot) * R, Math.max(27, Math.min(S - 26, C - Math.cos(rot) * R))];
}
/* The compact city's box on the big map: its outline's own box plus 60 m, so
   the wall and the bridges it cuts read as an edge, not as the canvas border. */
const PLAY_MARGIN = 60;

/**
 * The mission line under the job line, or null. A count and a clock only for a
 * run against the clock: a story step is one place with all the time you want,
 * so it says what to do, and a job's own line already has its countdown.
 */
export function missionLine(mission, st = mission?.status?.()) {
  if (!mission?.active || !st || st.time === null) return null;
  if (mission.isStory) return mission.messageFor > 0 && mission.message === mission.label ? null : mission.label || null;
  const count = `CHECKPOINT ${st.line}`;
  if (mission.isJob) return mission.points.length > 2 ? count : null;
  return `${count}   ${st.time.toFixed(1)}s${st.best ? `   BEST ${st.best.toFixed(1)}s` : ''}`;
}

export class Hud {
  /* Set by src/phone/kit.js on a touch screen only: { say(text), map() }. Null keeps every line and pixel here as it was. */
  phone = null;

  constructor() {
    this.dials = document.getElementById('dials').getContext('2d');
    this.map = document.getElementById('minimap').getContext('2d');
    this.kph = document.getElementById('kph');
    this.trip = document.getElementById('trip');   // trip odometer, car.odo (main.js)
    this.gear = document.getElementById('gear');
    this.stats = document.getElementById('stats');
    this.overlay = document.getElementById('hud');
    this.district = null;

    // Dedicated flight controls banner
    this.flightBanner = document.getElementById('flight-banner');
    if (!this.flightBanner && typeof document !== 'undefined') {
      const b = document.createElement('div');
      b.id = 'flight-banner';
      b.style.cssText = 'position:fixed;bottom:26px;left:50%;transform:translateX(-50%);z-index:60;'
        + 'background:rgba(12,18,28,0.88);backdrop-filter:blur(10px);border:1px solid rgba(57,255,176,0.45);'
        + 'border-radius:24px;padding:8px 20px;color:#cfe0f5;font:600 12px/1.4 system-ui,-apple-system,sans-serif;'
        + 'letter-spacing:.06em;box-shadow:0 8px 32px rgba(0,0,0,0.65),0 0 16px rgba(57,255,176,0.22);'
        + 'display:none;align-items:center;gap:12px;pointer-events:none;';
      const keys = document.body.classList.contains('touch') ? FLIGHT_TOUCH : FLIGHT_KEYS;
      b.innerHTML = '<span style="color:#39ffb0;font-size:15px">🚁</span> ' + keys.map(([k, t]) =>
        `<span style="white-space:nowrap"><b style="color:#fff;background:rgba(255,255,255,0.18);padding:2px 7px;border-radius:4px">${k}</b> ${t}</span>`).join(' · ');
      document.body.appendChild(b);
      this.flightBanner = b;
    }

    // Purposeful gameplay guidance prompt bar
    this.promptBar = document.getElementById('gameplay-prompt-bar');
    if (!this.promptBar && typeof document !== 'undefined') {
      const p = document.createElement('div');
      p.id = 'gameplay-prompt-bar';
      p.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:50;'
        + 'background:rgba(10,14,24,0.88);backdrop-filter:blur(10px);border:1px solid rgba(130,160,210,0.3);'
        + 'border-radius:20px;padding:6px 18px;color:#cfe0f5;font:600 11px/1.4 system-ui,-apple-system,sans-serif;'
        + 'letter-spacing:.04em;box-shadow:0 6px 24px rgba(0,0,0,0.65);display:flex;align-items:center;gap:12px;pointer-events:none;white-space:nowrap;';
      document.body.appendChild(p);
      this.promptBar = p; p.style.display = 'none';
    }
  }

  /** Once Halstead Bay is loaded the minimap draws real streets. */
  useDistrict(d) { this.district = d; }

  useCircuit(circuit) { this.circuit = circuit; }

  useNavigation(nav) { this.navigation = nav; }

  useClock(clock) { this.clock = clock; }

  useChat(chat) { this.chat = chat; }

  dismiss() { this.overlay.classList.add('gone'); }

  update(car, traffic, mission, net, heli) {
    this.heli = heli;
    const activeV = (typeof window !== 'undefined') ? window._activeVehicle : null;
    const vehicleType = car.type || activeV?.type || 'car';
    const altAboveGround = car.altitudeAboveGround !== undefined ? car.altitudeAboveGround : (activeV?.altitudeAboveGround ?? 0);
    const isLanded = car.landed !== undefined ? car.landed : (activeV?.landed ?? false);
    const reloadTimer = car.reloadTime !== undefined ? car.reloadTime : (activeV?.reloadTime ?? 0);

    if (this.flightBanner) {
      this.flightBanner.style.display = vehicleType === 'helicopter' ? 'flex' : 'none';
    }
    this.#drawWanted(traffic);
    this.#drawMission(mission);
    this.#drawCircuitRace(car, traffic);
    this.net = net;
    const fwd = car.fwdSpeed !== undefined ? car.fwdSpeed : (car.speed || 0);
    const kphVal = Math.round(Math.abs(fwd) * 3.6);
    if (kphVal !== this._lastKph) {
      this._lastKph = kphVal;
      this.kph.innerHTML = `${kphVal}<small>KM/H</small>`;
    }
    const tripKm = Math.round((car.odo || 0) / 100) / 10;   // one DOM write per 100 m
    if (this.trip && tripKm !== this._lastTrip) { this._lastTrip = tripKm; this.trip.innerHTML = `TRIP <b>${tripKm.toFixed(1)}</b> KM`; }
    let gearStr = '';
    if (vehicleType === 'helicopter') {
      const alt = Math.round(altAboveGround || 0);
      gearStr = `ALT <b>${alt}m</b> · ${isLanded ? 'LANDED' : 'AIRBORNE'}`;
    } else if (vehicleType === 'tank') {
      const ready = reloadTimer <= 0;
      gearStr = `CANNON <b>${ready ? 'READY' : reloadTimer.toFixed(1) + 's'}</b>`;
    } else {
      const name = car.gear === 0 ? 'R' : car.gear === 1 ? 'N' : String((car.gear || 2) - 1);
      gearStr = `GEAR <b>${name}</b>${car.holdGear ? ' · HOLD' : ''}`;
    }
    if (gearStr !== this._lastGearStr) {
      this._lastGearStr = gearStr;
      this.gear.innerHTML = gearStr;
    }
    if (!this.vehicleTag) this.vehicleTag = document.getElementById('vehicle-tag');
    if (this.vehicleTag) {
      let tag = this.garage ? carTag(this.garage.fitted) : '';   // garage.js sets itself here; it knows what is on, bought or stolen
      if (vehicleType === 'helicopter') tag = 'HELICOPTER · ROTOR';
      else if (vehicleType === 'tank') tag = 'BATTLE TANK · 120MM';
      if (this._lastVehicleTag !== tag) {
        this._lastVehicleTag = tag;
        this.vehicleTag.textContent = tag;
      }
    }
    this.#drawDials(car);
    this.#tickWedges(1 / 60);
    this.#drawMap(car, traffic);
    this.#drawMapOverlay(car, traffic, mission);
    this.#drawBigMap(car, mission, traffic);
  }

  setStats(text) {
    if (!this.stats) return;
    const show = typeof location !== 'undefined' && new URLSearchParams(location.search).has('perf');
    this.stats.style.display = show ? 'block' : 'none';
    if (show) this.stats.textContent = text;
  }

  /** Tab: the whole city on one canvas -- roads, you, the job markers. Click sets waypoint. */
  toggleMap() {
    if (!this.mapEl) {
      const el = document.createElement('canvas');
      /* Backing store bigger than the drawn size: the map is scaled up by CSS
         to fill the screen, and at 1120x800 every road came out soft. */
      el.width = 1680; el.height = 1200;
      el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:70;display:none;'
        + 'width:min(94vw,1680px,131vh);height:auto;max-height:92vh;background:#0a0d13;border:1px solid rgba(120,140,170,.28);'
        + 'border-radius:12px;box-shadow:0 24px 80px rgba(0,0,0,.6);cursor:crosshair';
      el.addEventListener('click', (e) => {
        if (!this.district) return;
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) * ((this.mapView?.w ?? el.width) / rect.width);
        const py = (e.clientY - rect.top) * ((this.mapView?.h ?? el.height) / rect.height);
        if (this.mapView && (px < this.mapView.left || py < 54)) return;     // a thumb on the legend or the title is not a place
        const { sc, ox, oz } = this.#mapTransform();
        const wx = (px - ox) / sc;
        const wz = (py - oz) / sc;
        if (this.navigation) {
          this.navigation.setWaypoint(wx, wz);
          this.flash('MARKER SET · FOLLOW THE LINE');
        }
      });
      document.body.appendChild(el);
      this.mapEl = el;
      /* A way out that is always on top (2026-09-24): on a phone the open map
         covered the touch MAP button, and there was no key to press. */
      const x = document.createElement('button');
      x.type = 'button'; x.textContent = 'CLOSE MAP ✕';
      x.style.cssText = 'position:fixed;z-index:71;top:calc(10px + env(safe-area-inset-top,0px));right:calc(10px + env(safe-area-inset-right,0px));display:none;'
        + 'min-width:110px;height:44px;border-radius:12px;border:1px solid rgba(230,196,137,.7);background:rgba(8,11,18,.85);color:#f3dcae;font:700 12px inherit;letter-spacing:.1em';
      const close = (e) => { e.preventDefault(); e.stopPropagation(); if (this.mapOpen) this.toggleMap(); };
      x.addEventListener('pointerdown', close); x.addEventListener('click', close);
      document.body.appendChild(x);
      this.mapClose = x;
    }
    this.mapOpen = !this.mapOpen;
    if (this.phone && this.mapOpen) {                                     // drawn at the size it is shown, so a 13 px word is 13 px
      const v = this.mapView = this.phone.map(), el = this.mapEl;
      if (el.width !== v.w * v.k || el.height !== v.h * v.k) { el.width = v.w * v.k; el.height = v.h * v.k; this._mapBase = null; }
    }
    this.mapEl.style.display = this.mapOpen ? 'block' : 'none';
    if (this.mapClose) this.mapClose.style.display = this.mapOpen ? 'block' : 'none';
    this.onMap?.(this.mapOpen);                                          // main.js: the mouse needs a cursor to mark a place
  }

  /* On top of the rotating minimap: the job marker (and the next one), live
     police as red dots, a north tick, and the district you are in. Drawn in
     screen space with the rotation applied by hand, so nothing here depends on
     the core drawer's save/restore. */
  #drawMapOverlay(car, traffic, mission) {
    car = this.you ?? car;                                                // on foot the maps follow you, not the car you left (main.js sets it)
    const g = this.map, S = g.canvas.width, C = S / 2, SC = S / 1150, rot = car.yaw - Math.PI / 2;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const toMap = (x, z) => { const dx = (x - car.x) * SC, dz = (z - car.z) * SC; return [C + dx * cs - dz * sn, C + dx * sn + dz * cs]; };
    const clampR = (p, r) => { const dx = p[0] - C, dz = p[1] - C, d = Math.hypot(dx, dz); return d > r ? [C + dx / d * r, C + dz / d * r] : p; };

    // --- Task 1.1: GPS route line ---
    if (this.navigation?.routePoints?.length > 1) {
      g.save();
      g.strokeStyle = '#ff00aa';
      g.lineWidth = 3.5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i < this.navigation.routePoints.length; i++) {
        const pt = this.navigation.routePoints[i];
        const p = clampR(toMap(pt[0], pt[1]), C - 2);
        if (i === 0) g.moveTo(p[0], p[1]);
        else g.lineTo(p[0], p[1]);
      }
      g.stroke();
      g.restore();
    }

    // --- Task 1.2: Waypoint marker on minimap ---
    if (this.navigation?.waypoint) {
      const wp = this.navigation.waypoint;
      const wpP = clampR(toMap(wp.x, wp.z), C - 6);
      const dWp = Math.round(Math.hypot(car.x - wp.x, car.z - wp.z));
      g.fillStyle = '#b026ff';
      g.beginPath(); g.arc(wpP[0], wpP[1], 5.5, 0, 7); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#ffffff'; g.font = '700 9px ui-monospace,monospace';
      g.textAlign = 'center';
      g.fillText(`${dWp}m`, wpP[0], wpP[1] - 8);
    }

    if (mission?.active) {
      mission.points.forEach((pt, i) => {
        if (i < mission.index || i > mission.index + 1) return;
        const pz = pt.z !== undefined ? pt.z : pt.y;
        const p = clampR(toMap(pt.x, pz), C - 8);
        g.fillStyle = i === mission.index ? '#ffc23c' : 'rgba(74,163,255,0.85)';
        g.beginPath(); g.arc(p[0], p[1], i === mission.index ? 5.5 : 3.5, 0, 7); g.fill();
      });
    }
    if (this.storyAt) this.#letterS(g, ...clampR(toMap(this.storyAt.x, this.storyAt.z), C - 11), 9);
    // they lost you: a search ring where they last had you, growing as it goes cold (policeAi.searchRadius)
    if (traffic?.wanted > 0 && traffic.coldFor > 3 && traffic.seenX !== undefined) {
      const r = searchRadius(traffic.coldFor) * SC, p = toMap(traffic.seenX, traffic.seenZ);
      g.save();
      g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fill();
      g.setLineDash([6, 5]); g.lineDashOffset = -(performance.now() / 60) % 11;
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.5; g.stroke();
      g.restore();
    }
    if (traffic?.police) for (const c of traffic.police) {
      if (!c.live) continue;
      const p = clampR(toMap(c.x, c.z), C - 6);
      g.fillStyle = '#ff4a4a'; g.beginPath(); g.arc(p[0], p[1], 3, 0, 7); g.fill();
    }
    // north tick on the rim
    const n = northMark(rot, S);
    g.fillStyle = 'rgba(220,230,245,0.9)'; g.font = '700 10px ui-sans-serif,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', n[0], n[1]);
    // the district under your wheels
    if (this.district) {
      const t = performance.now();
      if (!this._distAt || t - this._distAt > 500) {
        this._distAt = t;
        this._dist = car.z < -18 && this.district.passRoad ? 'KESAR · '+Math.round(car.y)+' M' : placeAt(this.district, this.rail, car.x, car.z);
      }
      if (this._dist && !this.phone) {                                    // on a phone the map is half as big, and the line at the top says both
        g.fillStyle = 'rgba(8,11,16,0.55)'; g.fillRect(C - 60, S - 18, 120, 15);
        g.fillStyle = 'rgba(232,238,247,0.95)'; g.font = '600 10px ui-monospace,Menlo,monospace';
        g.fillText(this._dist, C, S - 10.5);
      }
    }

    // --- Task 2.1: Game Clock Time on Minimap ---
    if (this.clock && !this.phone) {
      g.fillStyle = 'rgba(8,11,16,0.65)'; g.fillRect(C - 28, 5, 56, 15);
      g.fillStyle = '#ffd98a'; g.font = '700 11px ui-monospace,Menlo,monospace';
      g.textAlign = 'center';
      g.fillText(this.clock.formattedTime, C, 16.5);
    }
    g.textAlign = 'start'; g.textBaseline = 'alphabetic';
  }

  /** One transform for the whole map, so a click maps back to the same metres. */
  #mapTransform() {
    const el = this.mapEl, pb = this.district.playBounds, b = this.district.bounds;
    const box = pb
      ? { x0: pb.x0 - PLAY_MARGIN, z0: pb.z0 - PLAY_MARGIN, x1: pb.x1 + PLAY_MARGIN, z1: pb.z1 + PLAY_MARGIN }
      : { x0: 0, z0: this.district.passRoad ? -970 : 0, x1: b.w, z1: b.h };
    const v = this.mapView;
    return v ? mapTransform(v.w, v.h, box, v.left) : mapTransform(el.width, el.height, box);
  }

  /** The static half of the map: ground, blocks, roads, labels, places, legend.
      Built once into an offscreen canvas -- it never changes, and redrawing
      506 blocks and 2,900 road segments every frame is wasted work. */
  #mapBaseLayer() {
    const el = this.mapEl;
    if (this._mapBase && this._mapBaseW === el.width) return this._mapBase;
    const c = document.createElement('canvas');
    c.width = el.width; c.height = el.height;
    const g = c.getContext('2d');
    const v = this.mapView, W = v?.w ?? c.width, H = v?.h ?? c.height;
    if (v) g.scale(v.k, v.k);
    const { sc, ox, oz } = this.#mapTransform();
    const X = (x) => ox + x * sc, Z = (z) => oz + z * sc;

    // ground
    g.fillStyle = '#0a0d13'; g.fillRect(0, 0, W, H);

    // Use the driving world's water geometry so bridges, docks and the
    // raceway causeway read as distinct routes. Cache this with the streets.
    const water = this.district.data?.water;
    if (water?.river && water.bay) {
      g.save();
      g.beginPath(); g.rect(0, 54, W, H - 54); g.clip();
      const trace = points => {
        g.beginPath();
        points.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)));
      };
      g.strokeStyle = g.fillStyle = '#123747';
      g.lineWidth = water.river.width * sc;
      trace(water.river.points); g.stroke();
      trace(water.bay); g.fill();
      g.fillStyle = '#18232e';
      trace(RACEWAY_POLY); g.fill();
      g.restore();
    }

    /* Land. Without filled blocks the city is a wire mesh with nothing between
       the lines; with them the streets become the gaps and the map reads as a
       plan. Parks are the one hue that is allowed to differ. */
    const BLOCK = { park: '#14251b', vacant: '#101319', row: '#161b24', mid: '#181e28', tower: '#1c2331', yard: '#151920', lot: '#131720' };
    for (const b of this.district.blocks) {
      g.save();
      g.translate(X(b.x), Z(b.y));
      g.rotate(b.angle || 0);
      g.fillStyle = BLOCK[b.type] || '#161b24';
      g.fillRect(-b.w * sc / 2, -b.h * sc / 2, b.w * sc, b.h * sc);
      if (b.district === 'LITTLE TOKYO') {   // the neon district reads on the plan: a magenta wash and a hairline
        g.fillStyle = 'rgba(255,64,180,0.16)'; g.fillRect(-b.w * sc / 2, -b.h * sc / 2, b.w * sc, b.h * sc);
        g.strokeStyle = 'rgba(255,96,200,0.55)'; g.lineWidth = 1; g.strokeRect(-b.w * sc / 2, -b.h * sc / 2, b.w * sc, b.h * sc);
      }
      g.restore();
    }

    /* Roads. A city map reads because its roads do NOT all look alike: the eye
       follows the wide bright ones and treats the rest as texture. Each class is
       one path per pass -- casing first, then fill -- so segments join instead of
       beading at every end, and the colours are opaque so overlaps do not stack
       into white mush. Width comes from the road's own half-width in metres. */
    const STYLE = {
      boundary: { w: 0.55, casing: '#0a0d13', fill: '#242b36' },
      street:   { w: 0.85, casing: '#0c1018', fill: '#414b5a' },
      arterial: { w: 1.00, casing: '#0c1018', fill: '#7a8798' },
      ramp:     { w: 0.85, casing: '#141108', fill: '#8b7647' },
      freeway:  { w: 1.05, casing: '#141108', fill: '#c9a961' },
    };
    if (this.district.passRoad) {
      g.beginPath();
      for (const p of this.district.passRoad) g.lineTo(X(p.x),Z(p.z));
      g.strokeStyle='#ffbe59';g.lineWidth=2.5;g.stroke();
      g.fillStyle='#ffda98';g.font='bold 14px system-ui';g.textAlign='center';
      g.fillText('KESAR PASS',X(1985),Z(-820));
    }
    const byClass = new Map();
    for (const seg of this.district.segments) {
      let l = byClass.get(seg.cls); if (!l) byClass.set(seg.cls, (l = []));
      l.push(seg);
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (this.district.lanes?.length) {   // Little Tokyo's back lanes (world/tokyoPlan.js): thin, under the streets
      g.beginPath();
      for (const l of this.district.lanes) { g.moveTo(X(l.ax), Z(l.az)); g.lineTo(X(l.bx), Z(l.bz)); }
      g.strokeStyle = 'rgba(190,205,225,0.42)'; g.lineWidth = 1.2; g.stroke();
    }
    for (const pass of ['casing', 'fill']) {
      for (const cls of ['boundary', 'street', 'arterial', 'ramp', 'freeway']) {
        const list = byClass.get(cls), st = STYLE[cls];
        if (!list || !list.length || !st) continue;
        const half = list.reduce((a, sg) => a + sg.half, 0) / list.length;
        const base = Math.max(1.2, half * 2 * sc * st.w);
        g.strokeStyle = st[pass];
        g.lineWidth = pass === 'casing' ? base + 1.8 : base;
        g.beginPath();
        for (const sg of list) { g.moveTo(X(sg.ax), Z(sg.az)); g.lineTo(X(sg.bx), Z(sg.bz)); }
        g.stroke();
      }
    }

    // places: only the two you navigate by, so the map stays quiet
    if (this.district.places) {
      for (const p of this.district.places) {
        if (p.type !== 'hosp' && p.type !== 'police') continue;
        const px = X(p.x), pz = Z(p.z ?? p.y ?? 0);
        const hosp = p.type === 'hosp';
        g.fillStyle = hosp ? '#2fbf6a' : '#3f7dff';
        g.beginPath(); g.arc(px, pz, 7, 0, 7); g.fill();
        g.fillStyle = '#eaf1fb'; g.font = '700 10px ui-monospace,Menlo,monospace';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(hosp ? '+' : 'P', px, pz + 0.5);
      }
    }
    if (this.rail?.frame) {                            // the railway over Little Tokyo, and the metro stations (world/tokyoRail.js)
      for (const [k, c, dash] of [['metro', 'rgba(64,132,255,0.8)', [3, 5]], ['rail', 'rgba(94,214,140,0.9)', [7, 4]]]) { g.strokeStyle = c; g.lineWidth = 3; g.setLineDash(dash); g.beginPath(); this.rail.lines[k].forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke(); }
      g.setLineDash([]);
    }
    if (this.rush) { const px = X(this.rush.x), pz = Z(this.rush.z); g.fillStyle = '#ff2f6d'; g.beginPath(); g.arc(px, pz, 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 11px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', px, pz + 0.5); }
    /* Stations, and the shops you can walk into: side by side where they share a corner. */
    const marks = [...(this.rail?.frame ? this.rail.marks.map((s) => ({ ...s, t: s.m ? 'M' : 'T', c: s.m ? '#1268d8' : '#1d8a5a', ink: '#ffffff', size: 10 })) : []), ...(this.stores ?? []).map((s) => ({ x: s.x, z: s.z, t: '$', c: '#e0a526', ink: '#17130a', size: 11 }))];
    for (const s of moveApart(marks.map((s) => ({ ...s, px: X(s.x), pz: Z(s.z) })))) {
      g.fillStyle = s.c; g.beginPath(); g.arc(s.px, s.pz, 7, 0, 7); g.fill();
      g.fillStyle = s.ink; g.font = `800 ${s.size}px ui-monospace,Menlo,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.t, s.px, s.pz + 0.5);
    }

    /* The compact city (world/playArea.js): everything past its wall is dimmed
       and the wall itself is a dashed amber line -- the barriers and hoarding
       the car stops at. Even-odd: the canvas rectangle minus the polygon. */
    const play = this.district.play;
    if (play) {
      g.save();
      g.beginPath();
      g.rect(0, 0, W, H);
      for (const ring of play.rings) { ring.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); }
      g.fillStyle = 'rgba(10,13,19,0.7)';
      g.fill('evenodd');
      g.beginPath();
      for (const ring of play.rings) { ring.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); }
      g.setLineDash([10, 7]); g.strokeStyle = 'rgba(255,176,32,0.9)'; g.lineWidth = 2; g.stroke();
      g.restore();
    }

    // district names, letterspaced, over a soft plate so they read on any block
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [name, c] of Object.entries(this.districtCentres())) {
      const px = X(c[0]), pz = Z(c[1]) - (name === 'LITTLE TOKYO' ? 48 : 0);
      const label = name.split('').join(' ');
      g.font = '600 13px ui-sans-serif,system-ui,sans-serif';
      const wpx = g.measureText(label).width;
      g.fillStyle = 'rgba(10,13,19,0.72)';
      g.fillRect(px - wpx / 2 - 8, pz - 10, wpx + 16, 20);
      g.fillStyle = 'rgba(196,210,230,0.92)';
      g.fillText(label, px, pz);
    }

    if (!play && this.district.isRacewayLand) {
      g.fillStyle = '#f0d49a'; g.font = '650 15px system-ui,sans-serif';
      g.fillText('HALSTEAD RACEWAY', X(3830), Z(2710));
    }

    // title bar and scale
    if (v) { g.fillStyle = '#0a0d13'; g.fillRect(0, 0, W, 54); }
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#f0d49a'; g.font = '750 25px system-ui,sans-serif';
    const title = play ? 'Kingsway   /   Little Tokyo' : 'Halstead Bay';
    const tx = 26 + (v?.inset ?? 0);
    g.fillText(title, tx, 28);
    const titleW = g.measureText(title).width;
    g.fillStyle = '#aab9cd'; g.font = '500 16px system-ui,sans-serif';
    const hint = v ? 'Tap for GPS' : 'Click for GPS   ·   Tab to close', hintX = Math.max(v ? 0 : 250, tx + titleW + 24);
    g.fillText(hint, hintX, 29);
    const barEnd = hintX + g.measureText(hint).width + 28;
    const barM = 500, barPx = barM * sc;
    const bx = 32 + (v?.left ?? 0), by = H - 30;
    g.strokeStyle = 'rgba(190,205,225,0.8)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + barPx, by); g.moveTo(bx, by - 5); g.lineTo(bx, by + 5);
    g.moveTo(bx + barPx, by - 5); g.lineTo(bx + barPx, by + 5); g.stroke();
    g.fillStyle = 'rgba(190,205,225,0.8)'; g.textAlign = 'center';
    g.fillText('500 m', bx + barPx / 2, by - 12);

    this.#drawMapLegend(g, W, barEnd);
    this._mapBase = c; this._mapBaseW = el.width;
    return c;
  }

  #drawBigMap(car, mission, traffic = null) {
    car = this.you ?? car;
    if (!this.mapOpen || !this.district) return;
    const v = this.mapView, g = this.mapEl.getContext('2d'), W = v?.w ?? this.mapEl.width, H = v?.h ?? this.mapEl.height;
    if (v) g.setTransform(v.k, 0, 0, v.k, 0, 0);
    const { sc, ox, oz } = this.#mapTransform();
    const X = (x) => ox + x * sc, Z = (z) => oz + z * sc;

    g.clearRect(0, 0, W, H);
    g.drawImage(this.#mapBaseLayer(), 0, 0, W, H);

    // route: a dark casing under the magenta so it reads over pale arterials too
    const rp = this.navigation?.routePoints;
    if (rp?.length > 1) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [col, w] of [['rgba(6,8,12,0.85)', 7], ['#ff2d95', 3.5]]) {
        g.strokeStyle = col; g.lineWidth = w;
        g.beginPath();
        for (let i = 0; i < rp.length; i++) { const p = rp[i]; i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])); }
        g.stroke();
      }
    }

    if (this.navigation?.waypoint) {
      const wp = this.navigation.waypoint, px = X(wp.x), pz = Z(wp.z);
      g.fillStyle = '#b026ff'; g.beginPath(); g.arc(px, pz, 7, 0, 7); g.fill();
      g.strokeStyle = '#f2e8ff'; g.lineWidth = 2; g.stroke();
      const d = Math.round(Math.hypot(car.x - wp.x, car.z - wp.z));
      g.fillStyle = '#f2e8ff'; g.font = '700 11px ui-monospace,Menlo,monospace';
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillText(`${d} m`, px, pz - 12);
    }

    if (mission?.active) mission.points.forEach((p, i) => {
      const pz = p.z !== undefined ? p.z : p.y;
      g.fillStyle = i === mission.index ? '#ffc23c' : 'rgba(74,163,255,0.8)';
      g.beginPath(); g.arc(X(p.x), Z(pz), i === mission.index ? 7 : 4, 0, 7); g.fill();
    });

    if (this.storyAt) this.#letterS(g, X(this.storyAt.x), Z(this.storyAt.z), 13);

    // the police, as on the minimap: red dots, and the search ring where they last had you
    if (traffic?.police) {
      const scale = X(1) - X(0);
      if (traffic.wanted > 0 && traffic.coldFor > 3 && traffic.seenX !== undefined) {
        g.save();
        g.beginPath(); g.arc(X(traffic.seenX), Z(traffic.seenZ), searchRadius(traffic.coldFor) * scale, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255,255,255,0.08)'; g.fill();
        g.setLineDash([6, 5]); g.lineDashOffset = -(performance.now() / 60) % 11; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5; g.stroke();
        g.restore();
      }
      for (const c of traffic.police) {
        if (!c.live) continue;
        const lit = (traffic.wanted >= 1 && c.hunt) || c.respondT > 0;
        g.fillStyle = lit ? (Math.floor(performance.now() / 250) % 2 ? '#ff3b30' : '#3b82ff') : '#ff6b6b';
        g.beginPath(); g.arc(X(c.x), Z(c.z), lit ? 4.5 : 3.5, 0, 7); g.fill();
      }
    }

    // you: a heading triangle, which is what the legend has always promised
    const px = X(car.x), pz = Z(car.z);
    g.save();
    g.translate(px, pz);
    g.fillStyle = 'rgba(255,210,129,0.22)';
    g.beginPath(); g.arc(0, 0, 23, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = '#ffd389'; g.lineWidth = 2; g.stroke();
    g.scale(1.45, 1.45);
    g.rotate(-car.yaw + Math.PI / 2);
    g.beginPath(); g.moveTo(0, -10); g.lineTo(6.5, 8); g.lineTo(0, 4.5); g.lineTo(-6.5, 8); g.closePath();
    g.fillStyle = '#ffffff'; g.fill();
    g.strokeStyle = 'rgba(6,8,12,0.9)'; g.lineWidth = 1.5; g.stroke();
    g.restore();


  }

  #drawMapLegend(g, W, left) {
    const items = [
      ['#ffffff', 'tri', 'You'],
      ['#b026ff', 'dot', 'GPS waypoint'],
      ['#ff2d95', 'line', 'Route'],
      ['#ffc23c', 'dot', 'Objective, S: next story'],
      ['#2fbf6a', 'dot', 'Hospital'],
      ['#3f7dff', 'dot', 'Police station'],
      ['#ff6b6b', 'dot', 'Police cruiser'],
      ['#e0a526', 'dot', 'Store'],
      ['rgba(255,255,255,0.7)', 'line', 'Police search area'],
      ['rgba(255,64,180,0.6)', 'dot', 'Little Tokyo'],
    ];
    if (this.rail?.frame) items.push(['#1268d8', 'dot', 'Metro'], ['rgba(64,132,255,0.8)', 'line', 'Metro line'], ['rgba(94,214,140,0.9)', 'line', 'Railway']);
    if (this.district?.play) items.push(['rgba(255,176,32,0.9)', 'line', 'City boundary']);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '500 15px system-ui,sans-serif';
    const v = this.mapView;
    if (v) { g.fillStyle = '#0a0d13'; g.fillRect(0, 44, v.left, v.h); g.font = '500 13px system-ui,sans-serif'; }
    const at = v ? items.map((_, i) => ({ x: v.inset + 32, y: 64 + i * Math.min(22, (v.h - 84) / items.length) }))
      : legendRows(items.map(([, , text]) => g.measureText(text).width), left, W - 26);
    for (const [i, [col, kind, text]] of items.entries()) {
      const { x: ix, y: iy } = at[i];
      g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 3; g.lineCap = 'round';
      if (kind === 'dot') { g.beginPath(); g.arc(ix, iy, 5, 0, 7); g.fill(); }
      else if (kind === 'line') { g.beginPath(); g.moveTo(ix - 6, iy); g.lineTo(ix + 6, iy); g.stroke(); }
      else { g.beginPath(); g.moveTo(ix, iy - 6); g.lineTo(ix + 4.5, iy + 5); g.lineTo(ix, iy + 2.5); g.lineTo(ix - 4.5, iy + 5); g.closePath(); g.fill(); }
      g.fillStyle = 'rgba(200,214,234,0.9)';
      g.fillText(text, ix + 14, iy);
    }
  }

  districtCentres() {
    if (this._centres) return this._centres;
    const acc = {};
    for (const b of this.district.blocks) { const c = acc[b.district] || (acc[b.district] = [0, 0, 0]); c[0] += b.x; c[1] += b.y; c[2]++; }
    this._centres = Object.fromEntries(Object.entries(acc).map(([k, c]) => [k, [c[0] / c[2], c[1] / c[2]]]));
    return this._centres;
  }

  /** Player condition, shown only once you have actually been hurt. */
  /**
   * Ammunition, bottom-right above the tacho. Only appears once you are armed
   * and holding something, and the magazine count goes amber at a third and
   * red when it is empty -- you should be able to read "reload now" without
   * reading the number.
   */
  /** Four weapon slots with their rounds; the one in hand is lit. Redrawn only when the summary string changes. */
  setArsenal(rows) {
    if (!this.arsEl) {
      const el = document.createElement('div');
      el.id = 'arsenal';
      el.style.cssText = 'position:fixed;right:26px;bottom:262px;z-index:40;display:flex;gap:6px;pointer-events:none;transition:opacity .5s';
      document.body.appendChild(el);
      this.arsEl = el;
    }
    const key = rows.map((r) => `${r.key}${r.current ? '*' : ''}${r.mag}/${r.reserve}`).join('|');
    if (key === this._arsKey) return;
    this._arsKey = key;
    this.arsEl.innerHTML = rows.map((r) => `<div style="min-width:52px;padding:5px 7px;border-radius:6px;text-align:center;font:700 10px ui-monospace,Menlo,monospace;letter-spacing:.05em;`
      + `background:${r.current ? 'rgba(234,241,251,.92)' : 'rgba(9,12,18,.72)'};color:${r.current ? '#0b0e14' : '#c8d2e2'};border:1px solid rgba(120,140,170,.35)">`
      + `<div>${r.key}</div><div style="font-size:12px">${r.name}</div><div style="opacity:.75">${r.reserve === '' ? (r.mag === '' ? '&nbsp;' : r.mag) : `${r.mag}/${r.reserve}`}</div></div>`).join('');
    /* GTA's HUD (2026-09-25): the whole arsenal shows when it CHANGES -- a
       switch, a shot, a reload, a pickup -- and fades after 3 s; the current
       weapon and its ammo stay in the readout above the tacho. It stood as a
       permanent row of seven cards across the middle-right of the screen. */
    this.arsEl.style.opacity = '1';
    clearTimeout(this._arsHide);
    this._arsHide = setTimeout(() => { if (this.arsEl) this.arsEl.style.opacity = '0'; }, 3000);
  }

  /** `visible` false hides it (in a car, until you use the gun). Rebuilt only when the text changes: this runs every frame. */
  setAmmo(name, ammo, reserve, reloading, armour = 0, magSize = 12, visible = true) {
    const mag = reserve;   // the second number is now the reserve, not the magazine size
    this.phone?.armour(armour);
    if (!this.ammoEl) {
      const el = document.createElement('div');
      el.id = 'hud-ammo';
      el.style.cssText = 'position:fixed;right:26px;bottom:190px;z-index:40;text-align:right;'
        + 'font:700 13px ui-monospace,Menlo,monospace;letter-spacing:.08em;color:#dbe4f2;'
        + 'text-shadow:0 2px 8px rgba(0,0,0,.75);pointer-events:none;display:none';
      document.body.appendChild(el);
      this.ammoEl = el;
    }
    const el = this.ammoEl;
    const display = visible ? 'block' : 'none';
    if (el.style.display !== display) el.style.display = display;
    if (!visible) return;
    const low = ammo === 0 ? '#ff5f5f' : ammo <= Math.ceil(magSize / 3) ? '#ffc23c' : '#eaf1fb';
    const arm = armour > 0 ? `<br><span style="font-size:11px;color:#6fb1ff">ARMOUR ${Math.round(armour * 100)}%</span>` : '';
    const html = (ammo === '' || ammo === null) ? `<span style="font-size:20px">${name}</span>` + arm
      : (reloading
        ? `<span style="opacity:.65">${name}</span><br><span style="font-size:20px;color:#ffc23c">RELOADING</span>`
        : `<span style="opacity:.65">${name}</span><br>`
          + `<span style="font-size:24px;color:${low}">${ammo}</span>`
          + `<span style="opacity:.5"> / ${mag}</span>`) + arm;
    if (html !== this._ammoHtml) { el.innerHTML = html; this._ammoHtml = html; }
  }

  setHealth(v) {
    if (!this.healthEl) {
      const el = document.createElement('div');
      el.id = 'hud-health';
      el.style.cssText = 'position:fixed;left:24px;bottom:172px;width:180px;height:7px;'
        + 'background:rgba(10,14,20,.7);border-radius:4px;overflow:hidden;pointer-events:none';
      const bar = document.createElement('div');
      bar.style.cssText = 'height:100%;width:100%;background:#e0503c;transition:width .18s';
      el.appendChild(bar);
      document.body.appendChild(el);
      this.healthEl = el; this.healthBar = bar;
    }
    this.healthEl.style.display = v >= 1 ? 'none' : 'block';
    this.healthBar.style.width = `${Math.max(0, v) * 100}%`;
  }

  /**
   * A transient line under the mission text, unified with the multi-line chat feed.
   *
   * De-duplicated and queued (2026-09-12). Callers fire from per-frame code,
   * and the old flash() both overwrote whatever was on screen and posted
   * another copy to chat -- the recorded tour caught nine identical VIGILANTE
   * toasts in a row. Now:
   *   - the same text again inside 2.5 s is dropped, screen AND chat;
   *   - the same text with a different NUMBER updates in place (countdowns,
   *     ammo and grenade counts), and does not re-post to chat;
   *   - anything else queues and shows in turn, newest four kept.
   */
  flash(text, channel = null) {
    if (!text) { this.flashText = ''; this.flashUntil = 0; this.flashQ = []; return; }
    const now = performance.now();
    const seen = (this.flashSeen ??= new Map());
    if (now - (seen.get(text) ?? -Infinity) < FLASH_DEDUP_MS) return;
    seen.set(text, now);
    if (seen.size > 64) for (const [k, t] of seen) if (now - t > FLASH_DEDUP_MS) seen.delete(k);

    const key = flashKey(text);
    this.flashQ ??= [];
    if (this.flashUntil > now && flashKey(this.flashText || '') === key) {
      this.flashText = text;                                     // same line, new number
      this.flashUntil = Math.max(this.flashUntil, now + FLASH_QUEUED_MS);
      return;
    }
    const q = this.flashQ.findIndex((t) => flashKey(t) === key);
    if (q >= 0) { this.flashQ[q] = text; return; }                // ditto, but still waiting

    this.flashQ.push(text);
    if (this.flashQ.length > 4) this.flashQ.splice(0, this.flashQ.length - 4);
    this.#pumpFlash(now);
    if (this.chat && text) {
      let ch = channel;
      if (!ch) {
        if (text.includes('📻')) ch = 'RADIO';
        else if (/POLICE|WANTED|HEAT|10-/.test(text)) ch = 'DISPATCH';
      }
      if (ch && ch !== 'SYSTEM') this.chat.post(ch, text.replace(/^📻\s*/, ''));
    }
  }

  /** Promote the next queued message once the one on screen has had its time. */
  #pumpFlash(now = performance.now()) {
    if (this.flashUntil > now || !this.flashQ?.length) return;
    this.flashText = this.flashQ.shift();
    this.flashUntil = now + (this.flashQ.length ? FLASH_QUEUED_MS : FLASH_MS);
  }

  /**
   * Cinematic HUD: everything goes but the speed and the objective, with
   * 2.35:1 bars. The CSS lives in style.css next to the idlecam rule it
   * follows; this only owns the class.
   */
  setCinematic(on) {
    this.cinematic = on === undefined ? !this.cinematic : !!on;
    document.body.classList.toggle('cinematic', this.cinematic);
    return this.cinematic;
  }
  /** The keys that do something now: [[key, words], ...] from game/coach.js. The DOM is written only when they change. */
  setPrompt(list) {
    if (list === this._prompt || !this.promptBar) return;
    this._prompt = list;
    this.promptBar.replaceChildren(...list.map(([key, words]) => {
      const s = document.createElement('span'), k = document.createElement('kbd'), main = key === 'F';
      k.textContent = key; s.append(k, ` ${words}`);
      s.style.cssText = main ? 'font-size:15px;font-weight:700;color:#fff' : 'color:#b8c6da'; if (main) k.style.cssText = 'font-size:15px;font-weight:800;color:#14080c;background:#ffc23c;border-color:#ffc23c';
      return s;
    }));
    this.promptBar.style.display = list.length ? 'flex' : 'none';
  }
  /** The S of the next story (game/nextStory.js): a letter on a gold disc. */
  #letterS(g, x, z, r) {
    g.fillStyle = '#ffc23c'; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(6,8,12,.9)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#14080c'; g.font = `800 ${Math.round(r * 1.55)}px ui-sans-serif,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', x, z + 0.5);
  }
  /** Cash and the current job, first line of the mission drawer (jobs.js). */
  setJob(text) { this.jobLine = text; }

  /**
   * The compact city's soft wall answering (main.js, world/playArea.js
   * holdInside): one line, at most every 4 s however long you lean on it --
   * flash()'s own 2.5 s de-dup would re-post it every few seconds of a slide
   * along the barrier.
   */
  roadClosed(text = 'ROAD CLOSED · THE STORY IS IN THE CITY') {
    const now = performance.now();
    if (now - (this._roadClosedAt ?? -Infinity) < 4000) return;
    this._roadClosedAt = now;
    this.flash(text);
  }

  /** The place line: "OLD QUARTER · 15:30 · AFTERNOON", top centre, always on (2026-09-10). */
  setPlace(text) {
    if (!this.placeEl) {
      const el = document.createElement('div');
      el.id = 'place';
      el.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);'
        + 'font:600 11px/1.4 ui-monospace,Consolas,monospace;letter-spacing:.26em;'
        + 'color:#c9d4e3;text-shadow:0 1px 6px rgba(0,0,0,.85);pointer-events:none;opacity:.88';
      document.body.appendChild(el);
      this.placeEl = el;
    }
    if (text !== this._place) { this._place = text; this.placeEl.textContent = text; }
  }

  /**
   * Damage direction: a red wedge on the screen edge toward where the round
   * came from, in the player's look frame (0 = ahead), fading over 0.7 s.
   * Four wedges are pooled so a burst from two sides shows both.
   */
  hitFrom(bearing) {
    if (!this.wedges) {
      this.wedges = [];
      for (let i = 0; i < 4; i++) {
        const w = document.createElement('div');
        w.style.cssText = 'position:fixed;left:50%;top:50%;width:0;height:0;z-index:44;pointer-events:none;opacity:0;'
          + 'border-left:70px solid transparent;border-right:70px solid transparent;border-top:180px solid rgba(255,60,60,.55);'
          + 'transform-origin:50% 0;margin-left:-70px;filter:blur(6px)';
        document.body.appendChild(w);
        this.wedges.push({ el: w, t: 0 });
      }
    }
    const slot = this.wedges.reduce((a, b) => (a.t <= b.t ? a : b));
    slot.t = 0.7;
    // bearing: 0 ahead, +left; screen: rotate the wedge so its tip points from centre toward the source
    const deg = -bearing * 180 / Math.PI + 180;
    slot.el.style.transform = `rotate(${deg}deg) translateY(120px)`;
    slot.el.style.opacity = '1';
  }

  #tickWedges(dt) {
    if (!this.wedges) return;
    for (const w of this.wedges) {
      if (w.t <= 0) continue;
      w.t -= dt;
      w.el.style.opacity = String(Math.max(0, w.t / 0.7));
    }
  }

  /** The invite link, sitting where it can be selected and copied. */
  setRoom(url) {
    if (!this.roomEl) {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;top:14px;right:18px;max-width:44vw;'
        + 'font:600 12px/1.5 ui-monospace,monospace;color:#cfe0f5;'
        + 'background:rgba(10,14,20,.72);padding:8px 12px;border-radius:8px;'
        + 'user-select:all;cursor:text;word-break:break-all';
      document.body.appendChild(el);
      this.roomEl = el;
    }
    this.roomEl.textContent = url;
  }

  /**
   * Black screen either side of a respawn.
   *
   * `at` runs at full black, which is the whole point: the player never sees
   * the world jump. Built here rather than in CSS because the HUD already owns
   * every other overlay and there is no stylesheet to add a class to.
   */
  blackout(at, hold = 420) {
    if (!this.fadeEl) {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;'
        + 'pointer-events:none;z-index:60;transition:opacity .34s linear';
      document.body.appendChild(el);
      this.fadeEl = el;
    }
    const el = this.fadeEl;
    el.style.opacity = '1';
    setTimeout(() => {
      at();
      setTimeout(() => { el.style.opacity = '0'; }, hold);
    }, 360);
  }

  /** Switch the big banner between BUSTED and WASTED. */
  setDead(on) { this.deadMode = on; if (this.bustEl) this.bustEl.textContent = on ? 'WASTED' : 'BUSTED'; }

  /** BUSTED, for as long as `t` seconds remain on it. */
  setBusted(t) {
    if (!this.bustEl) {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;'
        + 'justify-content:center;font:800 76px/1 ui-sans-serif,system-ui,sans-serif;'
        + 'letter-spacing:14px;color:#ff5a4a;pointer-events:none;'
        + 'text-shadow:0 6px 40px rgba(0,0,0,.9);transition:opacity .2s';
      el.style.color = '#ff5a4a';
      el.textContent = this.deadMode ? 'WASTED' : 'BUSTED';
      document.body.appendChild(el);
      this.bustEl = el;
    }
    this.bustEl.style.opacity = t > 0 ? String(Math.min(1, t / 1.2)) : '0';
  }

  /** A job begins: its name and what it is about, for a few seconds. */
  showChapter(title, about = '') {
    const el = this.chapterEl ??= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'chapter', innerHTML: '<b></b><p></p>' }));
    el.firstChild.textContent = title; el.lastChild.textContent = about; el.classList.add('show');
    clearTimeout(this._chapter); this._chapter = setTimeout(() => el.classList.remove('show'), 7000);
  }

  /** GTA-style celebration banner for mission / job / challenge completions. */
  showVictoryBanner(title, subtitle, cash = 0) {
    if (!this.victoryEl) {
      const el = document.createElement('div');
      el.id = 'victory-banner';
      el.style.cssText = 'position:fixed;top:20%;left:50%;transform:translate(-50%,-20%) scale(0.85);opacity:0;'
        + 'z-index:120;display:flex;flex-direction:column;align-items:center;justify-content:center;'
        + 'padding:22px 48px;min-width:340px;background:linear-gradient(135deg,rgba(14,18,28,0.96) 0%,rgba(24,32,48,0.94) 100%);'
        + 'border:2px solid #f1c40f;border-radius:20px;box-shadow:0 0 50px rgba(241,196,15,0.45),inset 0 0 20px rgba(241,196,15,0.15);'
        + 'backdrop-filter:blur(14px);pointer-events:none;transition:all .4s cubic-bezier(0.18,0.9,0.3,1.25);'
        + 'text-align:center;user-select:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      document.body.appendChild(el);
      this.victoryEl = el;
    }
    const el = this.victoryEl;
    el.innerHTML = `
      <div style="font-size:12px;font-weight:800;letter-spacing:6px;color:#f39c12;margin-bottom:6px;text-transform:uppercase;">
        ★ CHALLENGE COMPLETED ★
      </div>
      <div style="font-size:28px;font-weight:900;letter-spacing:1px;color:#ffffff;text-shadow:0 2px 14px rgba(0,0,0,0.9);margin-bottom:4px;">
        ${title}
      </div>
      <div style="font-size:13px;font-weight:600;color:#bdc3c7;letter-spacing:1px;margin-bottom:${cash ? '10px' : '0'};">
        ${subtitle}
      </div>
      ${cash ? `
        <div style="font-size:32px;font-weight:900;color:#2ecc71;text-shadow:0 0 20px rgba(46,204,113,0.5);letter-spacing:2px;">
          +$${Number(cash).toLocaleString()}
        </div>
      ` : ''}
    `;

    this.#burstConfetti();

    clearTimeout(this._vicTimer);
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translate(-50%,-20%) scale(1)';
    });

    this._vicTimer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translate(-50%,-20%) scale(0.85)';
    }, 4500);
  }

  #burstConfetti() {
    for (let i = 0; i < 35; i++) {
      const p = document.createElement('div');
      const size = 5 + Math.random() * 5;
      const colors = ['#f1c40f', '#2ecc71', '#e74c3c', '#3498db', '#ffffff', '#e67e22'];
      const col = colors[(Math.random() * colors.length) | 0];
      p.style.cssText = `position:fixed;left:50%;top:26%;width:${size}px;height:${size * (Math.random() > 0.5 ? 1 : 2.2)}px;`
        + `background:${col};border-radius:2px;pointer-events:none;z-index:121;opacity:1;`
        + `transform:translate(-50%,-50%);transition:transform 1.8s cubic-bezier(0.2,0.8,0.4,1),opacity 1.8s ease-out`;
      document.body.appendChild(p);
      const angle = Math.random() * Math.PI * 2;
      const dist = 70 + Math.random() * 240;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist + 70;
      requestAnimationFrame(() => {
        p.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 720}deg)`;
        p.style.opacity = '0';
      });
      setTimeout(() => p.remove(), 1900);
    }
  }


  /** The run: checkpoint count, clock, best, and any transient message. */
  #drawMission(mission) {
    if (!this.missionEl) {
      const el = document.createElement('div');
      el.id = 'mission';
      el.style.cssText = 'position:fixed;top:22px;left:50%;transform:translateX(-50%);'
        + 'font:700 15px/1.5 ui-sans-serif,system-ui,sans-serif;letter-spacing:2px;'
        + 'color:#ffd98a;text-align:center;text-shadow:0 2px 10px rgba(0,0,0,.85);'
        + 'pointer-events:none;white-space:pre-line';
      document.body.appendChild(el);
      this.missionEl = el;
    }
    this.#pumpFlash();
    const st = mission?.status?.();
    const lines = [];
    if (this.jobLine) lines.push(this.jobLine);
    if (this.flashUntil > performance.now() && this.flashText) lines.push(this.flashText);
    if (mission?.messageFor > 0 && mission.message) lines.push(mission.message);
    if (this.navigation?.turnInfo) {
      lines.unshift(`${this.navigation.turnInfo.arrow} ${this.navigation.turnInfo.dir}  ${this.navigation.turnInfo.dist}m`);
    }
    const line = missionLine(mission, st);
    if (line) lines.push(line);
    this.missionEl.textContent = this.phone ? this.phone.say(lines.join('\n')) : lines.join('\n');
    this.missionEl.style.fontSize = '13px';
    this.missionEl.style.letterSpacing = '1px';
    this.missionEl.style.color = '#e8eef4';
  }

  /** Wanted level, styled as a modern motorsport pursuit heat badge. */
  #drawWanted(traffic) {
    const w = traffic ? traffic.wanted : 0;
    if (!this.wantedEl) {
      const el = document.createElement('div');
      el.id = 'wanted';
      el.style.cssText = 'position:fixed;left:22px;bottom:240px;display:none;align-items:center;gap:8px;'
        + 'background:rgba(10,14,22,0.88);backdrop-filter:blur(10px);border:1px solid rgba(255,70,50,0.4);'
        + 'border-radius:20px;padding:6px 14px;box-shadow:0 6px 24px rgba(0,0,0,0.65);pointer-events:none;transition:all 0.3s ease;';
      document.body.appendChild(el);
      this.wantedEl = el;
    }
    const n = Math.ceil(w - 0.001);
    if (n <= 0) {
      this.wantedEl.style.display = 'none';
      return;
    }
    this.wantedEl.style.display = 'flex';
    // when an officer has a line on you the badge pulses red; no line, evading
    if (traffic?.hot) {
      this.wantedEl.style.borderColor = 'rgba(255,70,50,0.85)';
      this.wantedEl.style.boxShadow = '0 0 16px rgba(255,70,50,0.5), 0 6px 24px rgba(0,0,0,0.65)';
      this.wantedEl.style.opacity = '1';
      this._coldFor = 0;
    } else {
      this._coldFor = (this._coldFor ?? 0) + 1 / 60;
      const evading = this._coldFor > 3;
      this.wantedEl.style.borderColor = evading ? 'rgba(120,150,190,0.3)' : 'rgba(255,180,50,0.6)';
      this.wantedEl.style.boxShadow = '0 6px 24px rgba(0,0,0,0.65)';
      this.wantedEl.style.opacity = evading ? '0.65' : '1';
    }
    if (n !== this.lastWanted) {
      if (this.lastWanted !== undefined && n > this.lastWanted && n >= 2) this.flash?.(`HEAT LEVEL ${n}`);
      this.lastWanted = n;
    }
    const stars = '★'.repeat(n) + '☆'.repeat(5 - n);
    const hotText = traffic?.hot ? 'POLICE PURSUIT' : 'EVADING';
    this.wantedEl.innerHTML = `<span style="font:800 11px/1 ui-sans-serif,sans-serif;letter-spacing:0.14em;color:#ff5232;text-transform:uppercase">${hotText} · HEAT ${n}</span><span style="color:#ffb020;font-size:16px;letter-spacing:2px">${stars}</span>`;
  }

  /** Race HUD widget: position, lap, lap time, and best lap on Halstead International Raceway */
  #drawCircuitRace(car, traffic = null) {
    if (!this.circuit) return;
    const st = this.circuit.getStatus(car);

    if (!this.raceHudEl && typeof document !== 'undefined') {
      const el = document.createElement('div');
      el.id = 'circuit-race-hud';
      el.style.cssText = 'position:fixed;top:48px;right:28px;z-index:65;display:none;flex-direction:column;gap:6px;'
        + 'background:rgba(12,16,25,0.92);backdrop-filter:blur(12px);border:1px solid rgba(255,190,40,0.45);'
        + 'border-radius:14px;padding:12px 18px;color:#fff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;'
        + 'box-shadow:0 8px 32px rgba(0,0,0,0.7),0 0 16px rgba(255,190,40,0.18);min-width:180px;pointer-events:none;';
      document.body.appendChild(el);
      this.raceHudEl = el;
    }

    if (!this.raceHudEl) return;

    if (st.state === 'racing' || st.state === 'countdown' || st.state === 'finished') {
      this.raceHudEl.style.display = 'flex';
      const pCol = st.place === 1 ? '#ffd700' : st.place === 2 ? '#c0c0c0' : st.place === 3 ? '#cd7f32' : '#ffffff';
      const m = Math.floor(st.currentLapTime / 60), s = Math.floor(st.currentLapTime % 60), cs = Math.floor((st.currentLapTime * 100) % 100);
      const curStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
      const bestStr = st.bestLapTime ? `${Math.floor(st.bestLapTime / 60)}:${String(Math.floor(st.bestLapTime % 60)).padStart(2, '0')}.${String(Math.floor((st.bestLapTime * 100) % 100)).padStart(2, '0')}` : '--:--.--';

      this.raceHudEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.12);padding-bottom:6px">
          <span style="font-weight:800;font-size:18px;color:${pCol};letter-spacing:1px">P ${st.place} <span style="font-size:12px;color:#888">/ ${st.fieldCount}</span></span>
          <span style="font-weight:700;font-size:13px;color:#39ffb0;background:rgba(57,255,176,0.12);padding:2px 6px;border-radius:4px">LAP ${Math.min(st.totalLaps, st.lap)}/${st.totalLaps}</span>
        </div>
        <div style="font-size:11px;color:#8899aa;display:flex;justify-content:space-between;margin-top:2px">
          <span>LAP TIME</span><b style="color:#fff;font-size:13px">${curStr}</b>
        </div>
        <div style="font-size:10px;color:#8899aa;display:flex;justify-content:space-between">
          <span>BEST LAP</span><b style="color:#ffd700">${bestStr}</b>
        </div>
        ${st.state === 'countdown' ? `<div style="color:#ffcc00;font-weight:800;font-size:14px;text-align:center;margin-top:4px">START IN ${st.countdown}…</div>` : ''}
      `;
    } else if (st.inRaceway && !this.rail?.at) {
      this.raceHudEl.style.display = 'flex';
      this.raceHudEl.innerHTML = `
        <div style="font-weight:800;font-size:12px;color:#ffd700;letter-spacing:1px">HALSTEAD RACEWAY</div>
        <div style="font-size:11px;color:#8899aa;margin-top:2px">3-Lap Circuit Race</div>
        <div style="font-size:11px;color:${policeAfter(traffic) ? '#ff8a75' : '#39ffb0'};margin-top:4px">${policeAfter(traffic) ? NO_RACE.join('<br>') : this.phone ? 'PHONE · START RACE' : 'Press <b>[G]</b> or <b>/track</b> to Race'}</div>
      `;
    } else {
      this.raceHudEl.style.display = 'none';
    }
  }

  #getDialPlate() {
    if (this.dialPlate) return this.dialPlate;
    const c = document.createElement('canvas');
    c.width = 230; c.height = 230;
    const g = c.getContext('2d'), W = 230, C = W / 2, R = 96;
    g.translate(C, C);

    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    g.lineWidth = 12;
    g.strokeStyle = 'rgba(140,158,182,0.13)';
    g.beginPath(); g.arc(0, 0, R, a0, a1); g.stroke();

    const redline = a0 + (a1 - a0) * (V.shiftUp / V.redline);
    g.strokeStyle = 'rgba(200,58,50,0.5)';
    g.beginPath(); g.arc(0, 0, R, redline, a1); g.stroke();

    g.strokeStyle = 'rgba(180,196,216,0.55)';
    g.lineWidth = 2;
    g.font = '600 11px ui-sans-serif,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i <= 7; i++) {
      const a = a0 + (a1 - a0) * (i / 7);
      g.beginPath();
      g.moveTo(Math.cos(a) * (R - 20), Math.sin(a) * (R - 20));
      g.lineTo(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10));
      g.stroke();
      g.fillStyle = 'rgba(160,176,196,0.72)';
      g.fillText(String(i), Math.cos(a) * (R - 33), Math.sin(a) * (R - 33));
    }
    g.fillStyle = 'rgba(150,166,186,0.62)';
    g.font = '500 10px ui-sans-serif,sans-serif';
    g.fillText('x1000 RPM', 0, 42);
    this.dialPlate = c;
    return c;
  }

  #drawDials(car) {
    const g = this.dials, W = 230, C = W / 2, R = 96;
    g.clearRect(0, 0, W, W);
    g.drawImage(this.#getDialPlate(), 0, 0);

    g.save();
    g.translate(C, C);

    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    const activeV = (typeof window !== 'undefined') ? window._activeVehicle : null;
    const vType = car.type || activeV?.type || 'car';
    const rotorRpm = car.rotorRpm !== undefined ? car.rotorRpm : (activeV?.rotorRpm ?? 0);
    const rpm = car.rpm ?? (vType === 'helicopter' ? rotorRpm * 4500 : (car.speed ? car.speed * 120 : 0));
    const p = Math.max(0, Math.min(1, rpm / V.redline));

    if (!this._dialGrad) {
      this._dialGrad = g.createLinearGradient(-R, 0, R, 0);
      this._dialGrad.addColorStop(0, '#6f9ccc');
      this._dialGrad.addColorStop(0.7, '#d8bd84');
      this._dialGrad.addColorStop(1, '#d85f54');
    }
    g.lineWidth = 12;
    g.strokeStyle = this._dialGrad;
    g.beginPath(); g.arc(0, 0, R, a0, a0 + (a1 - a0) * p); g.stroke();

    const na = a0 + (a1 - a0) * p;
    g.strokeStyle = '#e0685a';
    g.lineWidth = 3.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(Math.cos(na) * 14, Math.sin(na) * 14);
    g.lineTo(Math.cos(na) * (R - 16), Math.sin(na) * (R - 16));
    g.stroke();

    g.fillStyle = '#1b2028';
    g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
    g.restore();
  }

  #drawMap(car, traffic) {
    car = this.you ?? car;
    const g = this.map, S = g.canvas.width, C = S / 2, SC = S / 1150;   // ~210 px shows ~180 m across
    g.clearRect(0, 0, S, S);
    g.save();
    g.translate(C, C);
    g.rotate(car.yaw - Math.PI / 2);
    if (this.district) {
      /* Real streets batched into a single stroke pass */
      const segs = this.district.segmentsNear(car.x, car.z, S / SC / 2);
      g.strokeStyle = 'rgba(150,172,200,0.34)';
      g.lineCap = 'round';
      g.lineWidth = 2.4;
      g.beginPath();
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        g.moveTo((seg.ax - car.x) * SC, (seg.az - car.z) * SC);
        g.lineTo((seg.bx - car.x) * SC, (seg.bz - car.z) * SC);
      }
      g.stroke();
      if (this.district.lanes?.length) {
        const R = S / SC / 2 + 70;
        g.lineWidth = 1.1; g.beginPath();
        for (const l of this.district.lanes) if (Math.abs((l.ax + l.bx) / 2 - car.x) < R && Math.abs((l.az + l.bz) / 2 - car.z) < R) { g.moveTo((l.ax - car.x) * SC, (l.az - car.z) * SC); g.lineTo((l.bx - car.x) * SC, (l.bz - car.z) * SC); }
        g.stroke();
      }
      if (car.z<580 && this.district.passRoad) {
        g.strokeStyle='#ffbd57';g.beginPath();
        for(let i=0;i<this.district.passRoad.length;i+=3){
          const p=this.district.passRoad[i];g.lineTo((p.x-car.x)*SC,(p.z-car.z)*SC);
        }
        g.stroke();
      }
      /* The compact city's wall (world/playArea.js), dashed amber as on the
         big map: five segments, so no culling -- the canvas clips the rest. */
      const play = this.district.play;
      if (play) {
        g.save();
        g.setLineDash([7, 5]); g.strokeStyle = 'rgba(255,176,32,0.85)'; g.lineWidth = 2;
        g.beginPath();
        for (const ring of play.rings) {
          ring.forEach(([x, z], i) => (i ? g.lineTo((x - car.x) * SC, (z - car.z) * SC) : g.moveTo((x - car.x) * SC, (z - car.z) * SC)));
          g.closePath();
        }
        g.stroke();
        g.restore();
      }
    } else {
      g.strokeStyle = 'rgba(140,162,190,0.28)';
      g.lineWidth = CELL * SC * 0.2;
      const ci = Math.round(car.x / CELL), cj = Math.round(car.z / CELL);
      for (let i = ci - 3; i <= ci + 3; i++) {
        const X = (i * CELL - car.x) * SC;
        g.beginPath(); g.moveTo(X, -S); g.lineTo(X, S); g.stroke();
      }
      for (let j = cj - 3; j <= cj + 3; j++) {
        const Z = (j * CELL - car.z) * SC;
        g.beginPath(); g.moveTo(-S, Z); g.lineTo(S, Z); g.stroke();
      }
    }
    if (traffic) {
      g.fillStyle = 'rgba(190, 205, 220, 0.7)';
      for (const t of traffic.cars) {
        if (!t.live) continue;
        const dx = (t.x - car.x) * SC, dz = (t.z - car.z) * SC;
        if (dx * dx + dz * dz > 80 * 80) continue;
        g.fillRect(dx - 1.4, dz - 2.4, 2.8, 4.8);
      }
      for (const o of (this.net ? this.net.others() : [])) {
        const dx = (o.x - car.x) * SC, dz = (o.z - car.z) * SC;
        g.fillStyle = '#5ce06a';
        g.fillRect(dx - 2, dz - 3, 4, 6);
      }
      if (this.heli && this.heli.live) {
        const dx = (this.heli.pos.x - car.x) * SC, dz = (this.heli.pos.z - car.z) * SC;
        g.fillStyle = '#7fe3ff';
        g.beginPath();
        g.moveTo(dx, dz - 4); g.lineTo(dx + 4, dz + 3); g.lineTo(dx - 4, dz + 3);
        g.closePath(); g.fill();
      }
      // pursuit is the one thing on this map you need to find instantly
      for (const t of traffic.police || []) {
        if (!t.live) continue;
        const dx = (t.x - car.x) * SC, dz = (t.z - car.z) * SC;
        g.fillStyle = Math.floor(Date.now() / 160) % 2 ? '#ff3b2c' : '#3f7dff';
        g.fillRect(dx - 2, dz - 3, 4, 6);
      }

      // Safehouse refuges on minimap
      const rep = (typeof window !== 'undefined') ? window._reputation : null;
      if (rep && rep.safehouses) {
        for (let i = 0; i < rep.safehouses.length; i++) {
          const sh = rep.safehouses[i];
          const dx = (sh.x - car.x) * SC, dz = (sh.z - car.z) * SC;
          if (dx * dx + dz * dz > 95 * 95) continue;
          const isOwned = rep.isOwned(sh.id);
          g.fillStyle = isOwned ? '#2ecc71' : '#9b59b6';
          g.beginPath();
          g.arc(dx, dz, 4.5, 0, 7);
          g.fill();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 1.2;
          g.stroke();
        }
      }

      // Active Navigation Waypoint indicator on radar rim
      if (this.navigation && this.navigation.waypoint) {
        const wp = this.navigation.waypoint;
        const dx = (wp.x - car.x) * SC, dz = (wp.z - car.z) * SC;
        const d = Math.hypot(dx, dz);
        const maxR = C - 10;
        if (d <= maxR) {
          g.fillStyle = '#b026ff';
          g.beginPath();
          g.arc(dx, dz, 5.5, 0, 7);
          g.fill();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 1.5;
          g.stroke();
        } else {
          const nx = dx / d, nz = dz / d;
          const px = nx * maxR, pz = nz * maxR;
          g.save();
          g.translate(px, pz);
          g.rotate(Math.atan2(nz, nx) + Math.PI / 2);
          g.fillStyle = '#b026ff';
          g.beginPath();
          g.moveTo(0, -6);
          g.lineTo(4.5, 5);
          g.lineTo(-4.5, 5);
          g.closePath();
          g.fill();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 1.2;
          g.stroke();
          g.restore();
        }
      }
    }
    g.restore();
    g.fillStyle = '#e8c489';
    g.beginPath();
    g.moveTo(C, C - 7); g.lineTo(C - 4.5, C + 5); g.lineTo(C + 4.5, C + 5);
    g.closePath(); g.fill();

    // Subtle glass radar boundary ring
    g.strokeStyle = 'rgba(120, 160, 210, 0.25)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(C, C, C - 1.5, 0, 7);
    g.stroke();
  }
}
