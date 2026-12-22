import { sedans } from '../vehicle/sedans.js';
import { street } from '../vehicle/bodySpecs.js';
import { HOSTED, loadHeroSkin, DEFAULT_BODY, bodyNeedsDownload, tooHeavy, modern, OLD_FLEET } from '../world/vendorCars.js';
import { getVehicleProfile } from '../vehicle/config.js';
import { COMPACT_CHOP } from '../world/playArea.js';

/* The chop shop (2026-09-09). Drive a car you do not OWN -- a carjack or a
   break-in fits the victim's body without buying it -- to the Steelgate
   warehouse and press N inside 60 m: it pays 35% of the showroom price (a
   fifth more with the Chop Shop perk, reputation <= -80), costs 40
   reputation, and puts you back in the last body you actually owned. It is
   the heist_2 weapons stash, so the map's one criminal address stays one
   address. The AR scanner (intel.js) quotes the same number over traffic. */
export const CHOP_SHOP = { x: 3662, z: 1221, r: 60, name: 'STEELGATE CHOP SHOP' };
/* Steelgate is outside the compact city (world/playArea.js), so there the
   chop shop is a Harbour Point yard on the south edge -- a pavement spot, its
   totem in COMPACT_PLACES, and still the heist_2 stash (the story remap sends
   that step here too). main sets `garage.chop` to this when the city is compact. */
export const CHOP_SHOP_COMPACT = { x: COMPACT_CHOP.x, z: COMPACT_CHOP.z, r: 60, name: 'HARBOUR CHOP SHOP' };
export function chopValue(file, outlaw = false) {
  const c = CATALOGUE.find((k) => k.file === file);
  const base = Math.max(200, Math.round((c?.price ?? 600) * 0.35));
  return outlaw ? Math.round(base * 1.2) : base;
}

export const CATALOGUE = [
  ...Object.entries(sedans).map(([file,s])=>({file,name:s.name,price:0})),
  // Premier High-Poly PBR Hero Sports Cars
  { file: 's-corvette-zr1',  name: 'CORVETTE C8 ZR1',   price: 0 },
  { file: 's-monza',         name: 'MONZA SP1',         price: 4500 },
  { file: 's-corvette-c6r',  name: 'C6.R GT2',          price: 5000 },
  { file: 's-camaro-jewel',  name: "'67 CAMARO SS",     price: 3500 },
  { file: 's-camaro-350',    name: "'67 CAMARO 350",    price: 4000 },
  { file: 's-camaro-patrol', name: 'CAMARO PATROL',     price: 6000 },
  { file: 's-porsche-gt3r',  name: '992 GT3 R',         price: 7500 },
  { file: 's-f40-comp',      name: 'F40 COMPETIZIONE',  price: 9000 },
  // Standard & Street Fleet
  ...(OLD_FLEET ? [
    { file: 'q-sports',     name: 'SPORTS COUPE',  price: 0 },
    { file: 'q-normal1',    name: 'SALOON',        price: 500 },
    { file: 'q-normal2',    name: 'COMPACT',       price: 700 },
    { file: 'k-hatch',      name: 'HOT HATCH',     price: 900 },
    { file: 'q-taxi',       name: 'TAXI',          price: 1000 },
    { file: 'k-van',        name: 'VAN',           price: 1200 },
    { file: 'k-truck',      name: 'PICKUP',        price: 1500 },
    { file: 'q-suv',        name: 'SUV',           price: 1800 },
    { file: 'k-suv-luxury', name: 'LUXURY SUV',    price: 2600 },
    { file: 'q-sports2',    name: 'SUPERCAR',      price: 3800 },
    { file: 'q-cop',        name: 'CRUISER',       price: 4000 },
  ] : []),
  // what the traffic drives (vehicle/bodySpecs.js): take one off the street, or buy it
  ...Object.entries({ 'h-saloon': 600, 'h-hatch': 800, 'h-estate': 1100, 'h-taxi': 1000, 'h-van': 1300, 'h-suv': 2200, 'h-police': 4200 }).map(([file, price]) => ({ file, name: street[file].name, price })),
].filter(c => !HOSTED || !c.file.startsWith('s-'));

/* The public edition has none of the `s-` bodies (vendorCars.js HOSTED), so
   nothing may offer, name or lend one there. Everything that names a car asks
   here: `inGarage` is the one list of cars this edition really has. */
export const inGarage = (file) => CATALOGUE.some((c) => c.file === file);
export const carName = (file) => CATALOGUE.find((c) => c.file === file)?.name ?? (file === 'l-cab' ? 'BLACK CAB' : 'CAR');
const TAGS = {
  'riva-6': 'RIVA SIX · RWD', 'kestrel-r': 'KESTREL R · V8', 'lumen-t': 'LUMEN · GT',
  'alpine-rs': 'AERON RS · SIX', 'alpine-s': 'AERON S8 · V8', 'vela-gt': 'VELA GT · TURBO',
  'bracken': 'BRACKEN · 4X4', 'drayman': 'DRAYMAN · PICKUP', 'morrow-v8': 'MORROW · V8',
  'q-sports': 'SPORTS COUPE · RWD', 'q-cop': 'CRUISER · POLICE',
  ...(HOSTED ? {} : {
    's-camaro-350': 'CAMARO 350 · V8', 's-corvette-zr1': 'CORVETTE C8 ZR1 · RWD', 's-monza': 'FERRARI MONZA SP1 · RWD',
    's-corvette-c6r': 'CORVETTE C6.R · GT2', 's-camaro-jewel': "'67 CAMARO SS · V8", 's-camaro-patrol': 'CAMARO PATROL · POLICE',
    's-porsche-gt3r': 'PORSCHE 992 GT3 R · GT3', 's-f40-comp': 'FERRARI F40 COMPETIZIONE · V8T',
  }),
};
/** The line over the speedometer: what you are driving, stolen or not. */
export const carTag = (file) => TAGS[file] ?? carName(file);
/** The cars that may start at the raceway, and the one lent to anybody who comes in something else. */
export const RACE_CLASS = HOSTED ? ['kestrel-r'] : ['s-porsche-gt3r', 's-corvette-c6r', 's-f40-comp', 's-corvette-zr1', 's-monza'];
export const RACE_CAR = RACE_CLASS[0];
export const RACE_NAME = HOSTED ? carName(RACE_CAR) : 'PORSCHE 992 GT3 R';
/** What the phone delivers: { id, name, cost }. */
export const PHONE_CARS = HOSTED
  ? ['kestrel-r', 'alpine-rs', 'lumen-t', 'morrow-v8', 'bracken', 'drayman', 'h-suv', 'h-estate', 'h-police'].map((id) => ({ id, name: carName(id), cost: CATALOGUE.find((c) => c.file === id).price }))
  : [
    { id: 's-corvette-zr1', name: 'Corvette ZR1 Supercar', cost: 25000 },
    { id: 's-camaro-patrol', name: 'Camaro ZL1 Interceptor', cost: 18000 },
    { id: 's-corvette-c6r', name: 'Corvette C6.R GT2 Race Car', cost: 35000 },
    ...['morrow-v8', 'bracken', 'drayman'].map((id) => ({ id, name: carName(id), cost: 0 })),
  ];
/* The public edition's phone once sold these two and brought a plain coupe. */
const REFUND = { 's-corvette-zr1': 25000, 's-camaro-patrol': 18000 };
export const REPAIR = 150;   // the minimum (a scuffed wing); the real price is repairCost below
/* Repair is priced by the damage on the car, plus a respray when you are hot:
   a scuffed wing is $100, a wreck at 100% is $700, and the police pay-off is
   $200 on top. A flat $150 (2026-09-08 and before) made crashing free. */
export const repairCost = (damage, hot) => Math.round(100 + 600 * Math.min(1, damage)) + (hot ? 200 : 0);

export class Garage {
  constructor(jobs, assets, hero, damage, hud, car = null) {
    this.jobs = jobs;
    this.assets = assets;
    this.hero = hero;
    this.damage = damage;
    this.hud = hud;
    this.car = car;

    /* The default body and premier race cars are owned by default for instant track readiness.
       Parsed under a guard: a corrupt hb.garage threw inside the district init and the city never loaded. */
    let owned = HOSTED ? [DEFAULT_BODY] : [DEFAULT_BODY, 's-porsche-gt3r', 's-corvette-c6r'];
    try { const v = JSON.parse(localStorage.getItem('hb.garage') || 'null'); if (Array.isArray(v)) owned = v.map(modern); } catch { /* corrupt or private mode */ }
    const gone = HOSTED ? owned.filter((id) => !inGarage(id)) : [];   // an old save's: the driver gets a real car (DEFAULT_BODY below)
    this.owned = new Set([...owned.filter((id) => !gone.includes(id)),...Object.keys(sedans)]);
    this.fitted = modern(localStorage.getItem('hb.body')) || DEFAULT_BODY;   // ONE default: vendorCars.DEFAULT_BODY
    if (!inGarage(this.fitted) || tooHeavy(this.fitted)) this.fitted = DEFAULT_BODY;
    if (gone.length) {                                                 // and their money back, once: the save is rewritten first
      this.#save();
      const back = gone.reduce((n, id) => n + (REFUND[id] ?? 0), 0);
      if (back) this.addCash(back, 'CARS WE COULD NOT DELIVER');
    }
    if (hud) hud.garage = this;                                        // the HUD names what is fitted
    this.cursor = CATALOGUE.findIndex((c) => c.file === this.fitted);
    this.browsing = false;
    this.lastOwned = this.owned.has(this.fitted) ? this.fitted : DEFAULT_BODY;   // what the chop shop hands you back

    if (this.car) {
      this.car.profile = getVehicleProfile(this.fitted);
    }

    // Performance & NOS Tuning
    this.stage = Number(localStorage.getItem('hb.tune_stage') || 1);
    this.hasNos = localStorage.getItem('hb.has_nos') === 'true';
    this.nosGauge = 1.0;
    this.nosActive = false;
  }

  get ownedCars() {
    return Array.from(this.owned);
  }

  async buyCar(carId, hero = null, cost = 0) {
    carId = modern(carId);
    if (!inGarage(carId)) { this.hud?.flash?.('NOT FOR SALE HERE'); return false; }   // before any money moves
    const name = carName(carId);
    if (this.owned.has(carId)) {
      if (await this.#fit(carId)) this.hud?.flash?.(`${name} DELIVERED`);
      return true;
    }
    if (!this.spendCash(cost)) {
      this.hud?.flash?.(`NEED $${cost.toLocaleString()} TO BUY`);
      return false;
    }
    this.owned.add(carId); this.#save();                               // paid for: yours even if the delivery fails
    if (await this.#fit(carId)) this.hud?.flash?.(`${name} BOUGHT · -$${cost.toLocaleString()}`);
    return true;
  }

  get cash() {
    return this.jobs?.cash ?? 0;
  }

  set cash(val) {
    if (this.jobs) {
      this.jobs.cash = val;
      this.jobs.persist();
    }
  }

  addCash(amount, reason = '') {
    if (this.jobs) {
      this.jobs.cash += amount;
      this.jobs.persist();
      if (this.hud?.flash) {
        this.hud.flash(`${amount < 0 ? '-' : '+'}$${Math.abs(amount).toLocaleString()}${reason ? ' · ' + reason : ''}`);
      }
    }
  }

  spendCash(amount) {
    if (!this.jobs || this.jobs.cash < amount) return false;
    this.jobs.cash -= amount;
    this.jobs.persist();
    return true;
  }

  /** Fit the persisted body at start-up (the default is already on). */
  async restore() {
    await this.#fit(this.fitted);
  }

  async nextSedan() {
    const ids=Object.keys(sedans);
    const file=ids[(ids.indexOf(this.fitted)+1)%ids.length];
    if(await this.#fit(file)) {
      this.cursor=CATALOGUE.findIndex(c=>c.file===file);
      this.hud.flash(sedans[file].name+' · READY');
    }
  }

  browse() {
    this.cursor = (this.cursor + 1) % CATALOGUE.length;
    this.browsing = true;
    const c = CATALOGUE[this.cursor];
    const tag = c.file === this.fitted ? 'FITTED' : this.owned.has(c.file) ? 'OWNED · N TO FIT' : `$${c.price} · N TO BUY`;
    this.hud.flash(`GARAGE · ${c.name} · ${tag}   (B next)`);
  }

  /** What N would do with the car under the cursor, for a button (a phone's). */
  offer() {
    const c = CATALOGUE[this.cursor];
    return !this.browsing || c.file === this.fitted ? null : this.owned.has(c.file) ? 'DRIVE IT' : `BUY · $${c.price.toLocaleString('en-US')}`;
  }

  /** Standing at a car in the showroom (world/showroom.js): N now means this one. null walks away. */
  point(file) {
    const i = CATALOGUE.findIndex((c) => c.file === file);
    this.browsing = i >= 0 && file !== this.fitted;
    if (!this.browsing) { this.cursor = CATALOGUE.findIndex((c) => c.file === this.fitted); return; }
    this.cursor = i;
    const c = CATALOGUE[i];
    this.hud.flash(`${c.name} · ${this.owned.has(file) ? 'N TO DRIVE' : `$${c.price.toLocaleString('en-US')} · N TO BUY`}`);
  }

  async act() {
    const c = CATALOGUE[this.cursor];
    if (!this.browsing || c.file === this.fitted) {
      // a stolen body: the only thing N does with it is sell it, and only at the chop shop
      if (!this.owned.has(this.fitted)) {
        /* Measured from the car being sold. `where` was never assigned anywhere
           (22c1c0c), so `at` was always undefined, d Infinity, and no chop shop
           ever bought a car: "... AT STEELGATE CHOP SHOP (Infinity m)". `where`
           stays an override; the default is the hero car the garage fits. */
        const at = this.where?.() ?? this.car;
        const chop = this.chop ?? CHOP_SHOP;   // the compact city's own, when main set one
        const d = at ? Math.hypot(at.x - chop.x, at.z - chop.z) : Infinity;
        const rep = (typeof window !== 'undefined') ? window._reputation : null;
        const pay = chopValue(this.fitted, (rep?.score ?? 0) <= -80);
        const name = CATALOGUE.find((k) => k.file === this.fitted)?.name ?? this.fitted.toUpperCase();
        if (d > chop.r) { this.hud.flash(`STOLEN ${name} · CHOP $${pay} AT ${chop.name} (${Math.round(d)} m)`); return; }
        this.addCash(pay, `CHOP SHOP · ${name}`);
        rep?.adjust(-40, 'CHOP SHOP SALE');
        await this.wear(this.lastOwned);
        return;
      }
      // repair -- and a respray: below three stars the garage also loses the police (GTA's Pay 'n' Spray; main wires onRepair)
      const heat = this.heat?.() ?? 0;
      if (this.damage?.value <= 0.02 && heat <= 0) { this.hud.flash('NOTHING TO REPAIR'); return; }
      const REPAIR = repairCost(this.damage?.value ?? 0, heat > 0);
      if (!this.spendCash(REPAIR)) { this.hud.flash(`REPAIR $${REPAIR} · NOT ENOUGH CASH`); return; }
      this.damage?.repair();
      const cleared = this.onRepair?.();
      this.hud.flash(cleared ? `RESPRAYED · HEAT GONE · -$${REPAIR}` : `REPAIRED · -$${REPAIR}`);
      return;
    }
    if (!this.owned.has(c.file)) {
      if (!this.spendCash(c.price)) { this.hud.flash(`${c.name} · $${c.price} · NOT ENOUGH CASH`); return; }
      this.owned.add(c.file);
    }
    if (await this.#fit(c.file)) this.hud.flash(`${c.name} FITTED`);   // not after a failed or superseded fit: with bodies downloading on demand, "FITTED" wrote over "GARAGE CLOSED"
  }

  /** Drive what you stole: fit a body without buying it. */
  async wear(file) {
    file = modern(file);
    if (!file || file === this.fitted || (HOSTED && file.startsWith('s-'))) return;
    if (this.owned.has(this.fitted)) this.lastOwned = this.fitted;   // remember what to come back to
    await this.#fit(file);
  }

  async #fit(file, { quiet = false } = {}) {
    /* The old body stays ON while the new one loads. This removed the skin
       before the await, which was harmless while the boot pre-cached every
       body; now a Sketchfab body downloads on its first fit (1.7-11.7 MB,
       vendorCars.loadVendorCars), and with the loft already hidden under the
       old skin the car went invisible for the whole download. loadHeroSkin
       removes the stale skin itself AFTER its await, behind the skinGen
       counter, so a later fit still wins over an earlier one. Only a body
       that is really a download is worth a word (vendorCars.bodyNeedsDownload:
       a Sketchfab body not fetched yet; the CC0 bodies a carjack fits are in
       memory), and `quiet` fits (the race grid's equipRaceCar, which flashes
       its own line) never say it. A fit a later one superseded (null) says
       nothing either: the later fit reports. Resolves true once it is on. */
    if (!quiet && bodyNeedsDownload(file)) this.hud?.flash?.('GARAGE · DELIVERING…');
    const ok = await loadHeroSkin(this.assets, this.hero, file);
    if (ok === null) return false;
    if (!ok) { if (!quiet) this.hud.flash('GARAGE CLOSED'); return false; }
    this.fitted = file;
    if (this.car) {
      this.car.profile = getVehicleProfile(file);
    }
    this.damage?.attach(this.hero);
    this.#save();
    this.browsing = false;
    return true;
  }

  #save() {
    try {
      localStorage.setItem('hb.body', this.fitted);
      localStorage.setItem('hb.garage', JSON.stringify([...this.owned]));
    } catch { /* private mode */ }
  }

  /** Immediately equip and fit a dedicated race car */
  async equipRaceCar(file = RACE_CAR) {
    if (!inGarage(file)) file = RACE_CAR;
    this.owned.add(file);
    await this.#fit(file, { quiet: true });   // raceCircuit flashes RACEDAY itself; no garage lines on the grid
    return true;
  }

  /** Hold Shift to trigger nitrous boost */
  setNos(active) {
    if (!this.hasNos) return false;
    this.nosActive = active && this.nosGauge > 0.05;
    return this.nosActive;
  }

  /** Update NOS recharge and speed boost */
  update(dt, car) {
    if (this.nosActive && this.nosGauge > 0) {
      this.nosGauge = Math.max(0, this.nosGauge - dt * 0.28);
      if (Math.abs(car.fwdSpeed) > 2) {
        car.vx += Math.cos(car.yaw) * 26 * dt;
        car.vz -= Math.sin(car.yaw) * 26 * dt;
      }
      if (this.nosGauge <= 0) this.nosActive = false;
    } else {
      this.nosGauge = Math.min(1.0, this.nosGauge + dt * 0.08);
    }
  }

  /** Pay 'n' Spray from the phone: the same price and the same three-star gate as the garage repair (main wires onRepair), plus a new coat. */
  payAndSpray() {
    const heat = this.heat?.() ?? 0;
    if (heat >= 3) { this.hud.flash('PAY \'N\' SPRAY · THEY KNOW THE DRIVER · LOSE A STAR FIRST'); return false; }
    if (this.damage?.value <= 0.02 && heat <= 0) { this.hud.flash('NOTHING TO REPAIR'); return false; }
    const price = repairCost(this.damage?.value ?? 0, heat > 0);   // the same price the garage counter charges (act)
    if (!this.spendCash(price)) { this.hud.flash(`SPRAY SHOP · $${price} · NOT ENOUGH CASH`); return false; }
    this.damage?.repair();
    const cleared = this.onRepair?.();
    const colors = [0x991111, 0x113399, 0x111111, 0xd0c020, 0x157733, 0xee5500, 0x882288];
    const newColor = colors[Math.floor(Math.random() * colors.length)];
    if (this.hero?.userData?.hull?.material) {
      (this.hero.userData.finish ?? this.hero.userData.hull.material).color.setHex(newColor);
    }
    this.hud.flash(cleared ? `RESPRAYED · HEAT GONE · -$${price}` : `RESPRAYED · -$${price}`);
    return true;
  }

  /** Buy NOS */
  installNos() {
    if (this.hasNos) return false;
    if (!this.spendCash(3000)) {
      this.hud.flash('NEED $3,000 FOR NITROUS OXIDE');
      return false;
    }
    this.hasNos = true;
    this.nosGauge = 1.0;
    localStorage.setItem('hb.has_nos', 'true');
    this.hud.flash('NITROUS OXIDE INSTALLED! HOLD SHIFT TO BOOST');
    return true;
  }

  /** Upgrade Engine */
  tuneEngine() {
    if (this.stage >= 3) {
      this.hud.flash('ENGINE AT MAX TUNE (STAGE 3)');
      return false;
    }
    const cost = this.stage === 1 ? 4000 : 8000;
    if (!this.spendCash(cost)) {
      this.hud.flash(`NEED $${cost.toLocaleString()} FOR STAGE ${this.stage + 1} TUNE`);
      return false;
    }
    this.stage++;
    localStorage.setItem('hb.tune_stage', String(this.stage));
    this.hud.flash(`STAGE ${this.stage} TURBO TUNE INSTALLED!`);
    return true;
  }
}
