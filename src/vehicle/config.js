export const WHEELBASE = 2.72;
export const AXLE_F = 0.98;
export const AXLE_R = AXLE_F + WHEELBASE;
export const TRACK = 1.58;
export const WHEEL_R = 0.345;
/**
 * The hull is modelled from the nose (x=0) backward, but the simulation's
 * origin is the centre of gravity. Everything visual is shifted by this so the
 * mesh and the physics agree; without it the car renders 2.2m ahead of itself.
 */
export const CG_X = AXLE_F + WHEELBASE * 0.46;

/**
 * Which quads of the loft are glazing.
 * Geometric rather than index-based, so the section resolution can change
 * without rewriting this. `hf` is height above the beltline (0 at the shoulder,
 * 1 at the roof); `wf` is |z| as a fraction of the section's widest half-width.
 */
export function hullClassify(xm, hf, wf, yc = 0, zc = 0) {
  /* Doors first, so they win over the generic 'body' bucket.
     A door is the SIDE skin (wf > 0.56) between two shutlines, above the sill
     (0.30m) and below the glass line. Front doors hinge on the A-pillar
     shutline, rear doors on the B-pillar. Sides are named by hull-local z;
     model.js decides which is the driver's. Glass rules below still win for
     the window area because they return before this is reached... except
     they do not -- so the door band is capped at the beltline hf where the
     side-glass rule begins. */
  const side = zc > 0 ? 'L' : 'R';
  if (wf > 0.56 && yc > 0.30 && !(hf > 0.14 && xm > 1.66 + hf * 0.52 && xm < 3.60 - hf * 0.40 && hf < 0.92 && !(xm > 2.50 && xm < 2.76))) {
    if (xm > SHUTLINES[0] && xm < SHUTLINES[1]) return 'doorF' + side;
    if (xm > SHUTLINES[1] && xm < SHUTLINES[2]) return 'doorR' + side;
  }
  if (hf < 0.14) return 'body';                    // everything below the beltline

  // The A- and C-pillars are raked: the glass boundary walks backward as it
  // rises, which is what gives the cabin its shape rather than a slab of glass.
  const aPillar = 1.66 + hf * 0.52;
  const cPillar = 3.60 - hf * 0.40;
  const bPillar = xm > 2.50 && xm < 2.76;

  if (wf > 0.56 && !bPillar && xm > aPillar && xm < cPillar && hf < 0.92) {
    // side glass inside a door band swings WITH the door
    if (xm > SHUTLINES[0] && xm < SHUTLINES[1]) return 'doorF' + side + 'g';
    if (xm > SHUTLINES[1] && xm < SHUTLINES[2]) return 'doorR' + side + 'g';
    return 'glass';
  }
  if (wf < 0.66 && hf > 0.32 && xm > 1.58 && xm < 2.42) return 'glass';   // windscreen
  if (wf < 0.66 && hf > 0.32 && xm > 3.18 && xm < 3.76) return 'glass';   // backlight
  return 'body';
}

/**
 * The same idea as hullClassify, but proportional.
 *
 * hullClassify measures pillars in absolute metres off the hero's 4.6m body.
 * The traffic fleet runs from a hatch to a van, so its glass has to be found
 * as a fraction of the car's own length -- which is why every one of them was
 * lofted with everything classified as 'body' and came out a solid lump with
 * no windows at all.
 */
export function stuntClassify(spec) {
  return (xm, hf, wf) => {
    if (hf < 0.17) return 'body';
    const u = xm / spec.L;
    const a = 0.355 + hf * 0.10;
    const c = 0.790 - hf * 0.085;
    const bPillar = u > 0.552 && u < 0.598;
    if (wf > 0.56 && !bPillar && u > a && u < c && hf < 0.90) return 'glass';
    if (wf < 0.66 && hf > 0.34 && u > 0.335 && u < 0.525) return 'glass';   // windscreen
    if (wf < 0.66 && hf > 0.34 && u > 0.700 && u < 0.825) return 'glass';   // backlight
    return 'body';
  };
}

/** Vertical panel shutlines: front wing / door / rear quarter / boot. */
export const SHUTLINES = [1.50, 2.62, 3.28, 3.98];

/**
 * Parametric station generator.
 * Hand-tuning a station table per body style does not scale, so a body is
 * described by its landmarks — roofline, ride height, axles, width — and the
 * stations fall out. Wheel arches come from the axle positions automatically.
 */
export function buildStations(p) {
  const {
    L, axleF, axleR, wheelR, ride, top, wMax, tumble = 0.66,
    bonnetY, roofY, beltY, detail = 1,
  } = p;

  const topAt = (x) => {
    for (let i = 0; i < top.length - 1; i++) {
      if (x <= top[i + 1][0]) {
        const t = (x - top[i][0]) / Math.max(1e-4, top[i + 1][0] - top[i][0]);
        return top[i][1] + (top[i + 1][1] - top[i][1]) * Math.max(0, Math.min(1, t));
      }
    }
    return top[top.length - 1][1];
  };
  const archR = wheelR + 0.07;
  const bottomAt = (x) => {
    let y = ride;
    for (const ax of [axleF, axleR]) {
      const d = Math.abs(x - ax);
      if (d < archR) y = Math.max(y, wheelR * 0.30 + Math.sqrt(archR * archR - d * d) * 0.86);
    }
    return y;
  };
  const widthAt = (x) => {
    const nose = Math.min(1, x / (L * 0.15));
    const tail = Math.min(1, (L - x) / (L * 0.13));
    return 0.60 + 0.40 * Math.pow(Math.min(nose, tail), 0.5);
  };

  const xs = new Set([0, L]);
  for (const [x] of top) xs.add(Math.max(0, Math.min(L, x)));
  const archSamples = detail > 0.6
    ? [-1, -0.72, -0.42, 0, 0.42, 0.72, 1]
    : [-1, -0.55, 0, 0.55, 1];
  for (const ax of [axleF, axleR]) {
    for (const k of archSamples) xs.add(Math.max(0, Math.min(L, ax + k * archR)));
  }
  const fill = detail > 0.6 ? 10 : 5;
  for (let i = 0; i <= fill; i++) xs.add((L * i) / fill);

  return [...xs].sort((a, b) => a - b).map((x) => {
    const yb = bottomAt(x);
    const yt = Math.max(topAt(x), yb + 0.22);
    const f = widthAt(x);
    const wm = wMax * f;
    // tumblehome only where the body is actually cabin, not over the bonnet
    const cabin = Math.max(0, Math.min(1, (yt - bonnetY) / Math.max(0.1, roofY - bonnetY)));
    const wTop = wm * (0.88 + (tumble - 0.88) * cabin);
    const sy = Math.min(yt - 0.04, Math.max(yb + 0.10, beltY));
    return [x, yb, yt, wm * 0.90, wm, wTop, sy];
  });
}

/**
 * Parked and moving traffic. Six silhouettes, so a street is not one car
 * repeated forty times.
 */
export const BODY_TYPES = {
  sedan: {
    L: 4.62, axleF: 1.00, axleR: 3.66, wheelR: 0.33, ride: 0.26, wMax: 0.88,
    bonnetY: 0.90, roofY: 1.45, beltY: 0.62, tumble: 0.64, detail: 0.4,
    mass: 1480, torqueMult: 1.0, gripMult: 1.0,
    top: [[0, 0.74], [0.28, 0.86], [1.45, 0.92], [1.60, 1.00], [2.45, 1.45],
          [3.10, 1.47], [3.35, 1.36], [3.85, 1.04], [4.30, 0.95], [4.62, 0.80]],
  },
  hatch: {
    L: 3.98, axleF: 0.86, axleR: 3.14, wheelR: 0.31, ride: 0.26, wMax: 0.85,
    bonnetY: 0.88, roofY: 1.48, beltY: 0.62, tumble: 0.66, detail: 0.4,
    mass: 1220, torqueMult: 0.88, gripMult: 0.95,
    top: [[0, 0.72], [0.24, 0.84], [1.10, 0.90], [1.28, 1.00], [2.05, 1.47],
          [2.95, 1.49], [3.35, 1.36], [3.72, 1.04], [3.98, 0.86]],
  },
  wagon: {
    L: 4.78, axleF: 1.00, axleR: 3.72, wheelR: 0.33, ride: 0.26, wMax: 0.88,
    bonnetY: 0.90, roofY: 1.52, beltY: 0.63, tumble: 0.68, detail: 0.4,
    mass: 1620, torqueMult: 1.05, gripMult: 0.98,
    top: [[0, 0.74], [0.28, 0.86], [1.45, 0.92], [1.62, 1.02], [2.45, 1.50],
          [4.10, 1.52], [4.42, 1.40], [4.78, 0.94]],
  },
  suv: {
    L: 4.70, axleF: 1.02, axleR: 3.72, wheelR: 0.39, ride: 0.42, wMax: 0.93,
    bonnetY: 1.10, roofY: 1.82, beltY: 0.86, tumble: 0.74, detail: 0.4,
    mass: 2050, torqueMult: 1.25, gripMult: 1.02,
    top: [[0, 0.94], [0.30, 1.06], [1.42, 1.12], [1.62, 1.26], [2.30, 1.80],
          [3.90, 1.82], [4.28, 1.66], [4.70, 1.12]],
  },
  van: {
    L: 4.95, axleF: 1.02, axleR: 3.92, wheelR: 0.35, ride: 0.36, wMax: 0.95,
    bonnetY: 1.10, roofY: 2.10, beltY: 0.94, tumble: 0.86, detail: 0.4,
    mass: 2300, torqueMult: 1.15, gripMult: 0.90,
    top: [[0, 0.96], [0.26, 1.10], [0.90, 1.14], [1.05, 1.40], [1.70, 2.06],
          [4.55, 2.10], [4.80, 1.90], [4.95, 1.30]],
  },
  pickup: {
    L: 5.10, axleF: 1.06, axleR: 4.02, wheelR: 0.38, ride: 0.42, wMax: 0.92,
    bonnetY: 1.08, roofY: 1.78, beltY: 0.86, tumble: 0.76, detail: 0.4,
    mass: 2150, torqueMult: 1.30, gripMult: 0.95,
    top: [[0, 0.92], [0.30, 1.04], [1.30, 1.10], [1.50, 1.28], [2.10, 1.76],
          [3.05, 1.78], [3.22, 1.24], [3.35, 1.16], [4.90, 1.16], [5.10, 1.02]],
  },
};
export const BODY_KEYS = Object.keys(BODY_TYPES);

/** Muted only. No showroom reds, no primary blues. */
export const HERO_SPEC = {
  L: 4.64, axleF: AXLE_F, axleR: AXLE_R, wheelR: WHEEL_R, ride: 0.245, wMax: 0.90,
  bonnetY: 0.90, roofY: 1.46, beltY: 0.62, tumble: 0.62, detail: 1,
  top: [[0, 0.74], [0.26, 0.845], [1.34, 0.905], [1.55, 0.94], [2.15, 1.32],
        [2.45, 1.43], [2.80, 1.46], [3.15, 1.44], [3.55, 1.26], [3.95, 1.03],
        [4.30, 0.94], [4.64, 0.78]],
};

export const PAINT_COLOURS = [
  0x1b1e23, 0x2f343a, 0x6f7479, 0xa9acae,
  0x27333f, 0x422a2a, 0x30392c, 0x55504a,
];

/** Chassis, driveline and tyre constants. */
export const V = {
  mass: 1480, inertia: 2100,
  cgH: 0.52,
  a: WHEELBASE * 0.46, b: WHEELBASE * 0.54,
  track: TRACK,
  wheelI: 1.35,
  engI: 0.21,                 // engine + flywheel, reflected through ratio^2
  muPeak: 1.42,
  Cf: 12.5, Cr: 14.0, Cx: 16.0,
  dragC: 0.62, rollC: 12.0, downF: 0.45,
  /* The handbrake has to actually lock the rears. At 3400Nm through the 0.5
     scaling in the brake loop it only slowed them to within 10% of rolling,
     so the tail never stepped out and the car left almost no rubber. */
  /* Measured from 110km/h: 68.8m and 5.67s at 5200 -- 0.53g, torque-limited,
     with the tyres good for 1.42g. A road car stops from 110 in ~45m at ~1g,
     and a GTA car stops harder than that. 10500 lands at ~1.05g, still under
     the grip cap so ABS-free braking does not just lock the fronts. */
  brakeMax: 10500, handbrake: 9000,
  // converter flare above idle at full throttle from rest (see dynamics.js)
  launchRpm: 1900,

  /* Suspension. Four rays instead of a weight-transfer formula: the spring
     compression at each corner IS the tyre's normal load, so weight transfer,
     dive, squat and roll all fall out of one model instead of being three
     separate fudges. */
  restLength: 0.34,          // ride height at rest, hub to spring seat
  maxTravel: 0.17,
  springK: 46000,            // N/m, ~0.085m static sag at the front
  damperC: 3400,             // N/(m/s) compression
  damperR: 4600,             // rebound is stiffer, as on a real damper
  antiRollF: 12000,          // N/m of left-right compression difference
  antiRollR: 8000,
  Ipitch: 2100, Iroll: 620,
  sprungMass: 1240,
  steerMax: 0.6,
  gears: [-3.3, 0, 3.62, 2.19, 1.54, 1.18, 0.96, 0.78],   // [R, N, 1..6]
  final: 3.55,
  idle: 850, redline: 6800, shiftUp: 6200, shiftDown: 2400,
};

/* The body mesh is authored at its laden ride height, so heave has to be
   measured from there rather than from the free spring length — otherwise the
   car renders sitting 7cm into its own arches. */
V.staticSag = (V.sprungMass * 9.81) / (4 * V.springK);
V.rideHeight = WHEEL_R + V.restLength - V.staticSag;

/**
 * Performance profiles tailored for different car classes.
 * gt3_race: Lightweight, track-tuned, extreme downforce, racing slicks, high-rev engine, flat suspension.
 * supercar: High top speed, strong grip, responsive handling.
 * muscle: High torque, tail-happy drift character.
 * street: Balanced civilian ride.
 */
export const VEHICLE_PROFILES = {
  gt3_race: {
    name: 'GT3 RACE SPEC',
    mass: 1240,
    sprungMass: 1060,
    inertia: 1650,
    Ipitch: 1650,
    Iroll: 480,
    torqueMult: 1.55,
    gripMult: 1.28,        // ~1.82 muPeak on tarmac
    downF: 1.85,           // Aerodynamic downforce (wings + splitter)
    steerRateMult: 1.40,   // Rapid steering response
    steerMax: 0.64,
    brakeMax: 16500,       // Carbon-ceramic track brakes
    redline: 8600,
    shiftUp: 8100,
    shiftDown: 3800,
    launchRpm: 3400,
    springK: 68000,
    damperC: 5200,
    damperR: 6800,
    antiRollF: 24000,      // Razor-flat cornering
    antiRollR: 18000,
    final: 3.85,
    gears: [-3.3, 0, 3.40, 2.35, 1.76, 1.38, 1.14, 0.94],
  },
  supercar: {
    name: 'SUPERCAR SPEC',
    mass: 1380,
    sprungMass: 1180,
    inertia: 1900,
    Ipitch: 1900,
    Iroll: 540,
    torqueMult: 1.35,
    gripMult: 1.18,
    downF: 1.10,
    steerRateMult: 1.22,
    steerMax: 0.62,
    brakeMax: 13500,
    redline: 7800,
    shiftUp: 7300,
    shiftDown: 3000,
    launchRpm: 2600,
    springK: 54000,
    damperC: 4200,
    damperR: 5400,
    antiRollF: 17000,
    antiRollR: 12000,
    final: 3.65,
    gears: [-3.3, 0, 3.50, 2.25, 1.62, 1.24, 1.02, 0.84],
  },
  muscle: {
    name: 'V8 MUSCLE SPEC',
    mass: 1520,
    sprungMass: 1280,
    inertia: 2200,
    Ipitch: 2200,
    Iroll: 640,
    torqueMult: 1.25,
    gripMult: 1.02,
    downF: 0.35,
    steerRateMult: 1.05,
    steerMax: 0.60,
    brakeMax: 11000,
    redline: 6500,
    shiftUp: 6000,
    shiftDown: 2200,
    launchRpm: 2200,
    springK: 44000,
    damperC: 3200,
    damperR: 4400,
    antiRollF: 11000,
    antiRollR: 8000,
    final: 3.55,
    gears: [-3.3, 0, 3.62, 2.19, 1.54, 1.18, 0.96, 0.78],
  },
  street: {
    name: 'STREET SPEC',
    mass: 1480,
    sprungMass: 1240,
    inertia: 2100,
    Ipitch: 2100,
    Iroll: 620,
    torqueMult: 1.0,
    gripMult: 1.0,
    downF: 0.45,
    steerRateMult: 1.0,
    steerMax: 0.60,
    brakeMax: 10500,
    redline: 6800,
    shiftUp: 6200,
    shiftDown: 2400,
    launchRpm: 1900,
    springK: 46000,
    damperC: 3400,
    damperR: 4600,
    antiRollF: 12000,
    antiRollR: 8000,
    final: 3.55,
    gears: [-3.3, 0, 3.62, 2.19, 1.54, 1.18, 0.96, 0.78],
  },
};

const touring = {
  'riva-6': {...VEHICLE_PROFILES.street,name:'RIVA · SIX',torqueMult:1.44,steerRateMult:1.26,gripMult:1.14,brakeMax:13400},
  'kestrel-r': {...VEHICLE_PROFILES.supercar,name:'KESTREL · V8',torqueMult:1.57,steerRateMult:1.33,gripMult:1.21,brakeMax:14500},
  'lumen-t': {...VEHICLE_PROFILES.street,name:'LUMEN · GT',mass:1420,sprungMass:1180,torqueMult:1.24,steerRateMult:1.16,gripMult:1.09},
  'alpine-rs': {...VEHICLE_PROFILES.street,name:'RS · SIX',torqueMult:1.36,steerRateMult:1.27,gripMult:1.12,brakeMax:12800},
  'alpine-s': {...VEHICLE_PROFILES.muscle,name:'S8 · V8',torqueMult:1.49,gripMult:1.09,brakeMax:13700},
  'vela-gt': {...VEHICLE_PROFILES.street,name:'GT · TURBO',mass:1310,sprungMass:1070,inertia:1730,steerRateMult:1.1,final:3.85},
  /* Three with a feel of their own (2026-12-22). Springs keep the stock ratio
     to the weight they carry, so each still sits at the height it is drawn at.
     cgH, rearGrip and betaMax: see stepVehicle. Bands: test/newCars.test.js. */
  // grippy, short-geared, tall: leans about twice as far as anything else
  'bracken': {...VEHICLE_PROFILES.street,name:'BRACKEN · 4X4',mass:1720,sprungMass:1420,inertia:2300,Ipitch:2300,Iroll:760,
    springK:52700,damperC:3000,damperR:4000,antiRollF:1500,antiRollR:1000,cgH:1.15,torqueMult:1.12,gripMult:1.12,rearGrip:1.05,downF:.2,
    steerRateMult:1.05,steerMax:.64,brakeMax:12800,final:4.9,redline:5400,shiftUp:4900,shiftDown:2100},
  // heavy: slow to turn in and to stop, and the empty bed goes light when you lift
  'drayman': {...VEHICLE_PROFILES.muscle,name:'DRAYMAN · PICKUP',mass:2180,sprungMass:1820,inertia:3700,Ipitch:3700,Iroll:950,
    springK:67500,damperC:4600,damperR:6000,antiRollF:13000,antiRollR:6000,cgH:.8,torqueMult:1.4,gripMult:.98,rearGrip:.82,betaMax:.2,downF:.2,
    steerRateMult:.85,brakeMax:14500,final:4.3,redline:5800,shiftUp:5300,shiftDown:2100},
  // all engine: the tail steps out on lock or a lift, and is let go twice as far before it is caught
  'morrow-v8': {...VEHICLE_PROFILES.muscle,name:'MORROW · V8',mass:1590,sprungMass:1340,
    springK:49700,torqueMult:1.75,gripMult:1.08,rearGrip:.8,betaMax:.36,steerRateMult:1.18,brakeMax:12500,launchRpm:2600}
};

/* The cars of the street (2026-12-23, Arun: "should work like real cars"): what
   each really is, a family car up to a panel van. `wb` metres between the axles,
   `kg` with a driver. Springs keep the stock ratio to the weight they carry, so
   each sits at the height it is drawn at. Three keys of dynamics.js nobody else
   has: `a`/`b`, `dragC` (half rho Cd A) and `drive: 'front'`. `voice` is audio.js:
   pitch, loudness and whistle of the engine. Bands: test/streetCars.test.js. */
const everyday = (name, kg, wb, o) => { const up = Math.round(kg * 0.837), k = kg / 1480; return { ...VEHICLE_PROFILES.street, name, mass: kg, sprungMass: up,
  inertia: Math.round(2100 * k * (wb / 2.72) ** 2), Ipitch: Math.round(2100 * k * (wb / 2.72) ** 2), Iroll: Math.round(620 * k), springK: Math.round(up * 37.1), damperC: Math.round(3000 * k), damperR: Math.round(4100 * k),
  antiRollF: Math.round(3600 * k), antiRollR: Math.round(1800 * k), a: wb * 0.46, b: wb * 0.54, downF: 0.1, ...o }; };
Object.assign(touring, {
  'h-saloon': everyday('HALE · SALOON', 1480, 2.72, { torqueMult: 0.74, gripMult: 0.8, brakeMax: 10200, dragC: 0.3, voice: { pitch: 0.96, gain: 0.8, turbo: 0.6 } }),
  'h-hatch': everyday('PIP · HATCH', 1160, 2.52, { drive: 'front', torqueMult: 0.55, gripMult: 0.8, rearGrip: 1.05, brakeMax: 8000, dragC: 0.29, steerRateMult: 1.12, voice: { pitch: 1.2, gain: 0.72, turbo: 0.2 } }),
  'h-estate': everyday('HALE · ESTATE', 1600, 2.78, { torqueMult: 0.76, gripMult: 0.79, brakeMax: 10600, dragC: 0.32, steerRateMult: 0.95, voice: { pitch: 0.92, gain: 0.8, turbo: 0.8 } }),
  'h-suv': everyday('TARN · SUV', 1900, 2.8, { torqueMult: 0.86, gripMult: 0.74, cgH: 0.72, brakeMax: 12200, dragC: 0.44, steerRateMult: 0.88, voice: { pitch: 0.84, gain: 0.9, turbo: 0.9 } }),
  'h-van': everyday('PORTER · VAN', 1980, 3.0, { drive: 'front', torqueMult: 0.66, gripMult: 0.66, cgH: 0.85, rearGrip: 0.98, brakeMax: 11400, dragC: 0.72, steerRateMult: 0.78, redline: 5200, shiftUp: 4700, shiftDown: 1900, voice: { pitch: 0.74, gain: 1, turbo: 1.4 } }),
  'h-taxi': everyday('HALE · TAXI', 1560, 2.72, { torqueMult: 0.6, gripMult: 0.77, brakeMax: 10200, dragC: 0.34, steerRateMult: 0.95, voice: { pitch: 0.86, gain: 0.85, turbo: 1 } }),
  'h-police': everyday('HALE · CRUISER', 1640, 2.72, { torqueMult: 1.0, gripMult: 0.93, brakeMax: 13000, dragC: 0.36, steerRateMult: 1.15, antiRollF: 9000, antiRollR: 5200, voice: { pitch: 0.9, gain: 1.05, turbo: 0.8 } }),
  'l-cab': everyday('BLACK CAB', 1980, 2.89, { torqueMult: 0.57, gripMult: 0.7, cgH: 0.72, brakeMax: 11600, dragC: 0.8, steerRateMult: 1.1, steerMax: 0.78, redline: 5000, shiftUp: 4500, shiftDown: 1800, voice: { pitch: 0.7, gain: 0.95, turbo: 0.7 } }),
});

/** Get the matching vehicle performance profile for a body style */
export function getVehicleProfile(bodyFile) {
  if (Object.hasOwn(touring,bodyFile)) return touring[bodyFile];
  if (!bodyFile) return VEHICLE_PROFILES.street;
  if (['s-porsche-gt3r', 's-corvette-c6r', 's-f40-comp'].includes(bodyFile)) {
    return VEHICLE_PROFILES.gt3_race;
  }
  if (['s-corvette-zr1', 's-monza', 'q-sports2'].includes(bodyFile)) {
    return VEHICLE_PROFILES.supercar;
  }
  if (['s-camaro-350', 's-camaro-jewel', 's-camaro-patrol'].includes(bodyFile)) {
    return VEHICLE_PROFILES.muscle;
  }
  return VEHICLE_PROFILES.street;
}

/**
 * Handling profiles layered on the tyre model (2026-09-23, owner: "can drive
 * like GTA"). `car.assist` holds one; stepVehicle gates every assist on it.
 *
 * `sim` (null) is the raw physics the 2026-09-09 harness pins
 * (test/handling.test.js): on open tarmac it ploughs at 0.6 g on full lock,
 * because the lock runs the fronts 27-33 deg past their 4.6 deg peak, and the
 * handbrake barely turns it (4 deg at 60 km/h).
 * `gta` is the game default: a grip-limited steering lock (steerLimit), traction
 * control at the tyre's peak slip, a yaw-rate / body-slip stability controller,
 * the four wheels stepped implicitly TOGETHER with the body (dynamics.js: no
 * step-rate chatter, and a stopped car stays stopped) with Coulomb brakes and
 * sliding-tyre lateral loss, brake and drive torque capped at what the tyre can
 * give while it corners (brake and steer at once; no inside-wheel burnout), and
 * a handbrake that owns the rear axle and throws the tail out. Pinned by
 * test/handling-gta.test.js on the default body (muscle), open tarmac.
 *
 * `?sim` / `?gta` in the address, else localStorage `hb.handling`, else gta:
 * pickHandling() below, applied once in main.js (resetCar and garage body swaps
 * leave car.assist alone).
 */
export const HANDLING_KEY = 'hb.handling';
export const HANDLING = {
  sim: null,
  gta: {
    name: 'gta',
    /* 2026-09-26, owner: "this car doesn't turn, only very slow turn, in a
       race it's so difficult". A keyboard 90 deg turn took 2.61 s at 60 km/h
       and 3.82 s at 100 (muscle; GT3 2.35 / 3.04) -- grip-bound at ~1.2 g, so
       more lock alone made it plough. gripBoost 1.1 on the tyre's mu (the
       drive cap stays on the real tyre, dynamics.js), escG 1.1 -> 1.6,
       steerG 1.0 -> 1.2: 2.33 / 3.49 s (GT3 2.08 / 2.71), body slip <= 4 deg.
       1.2+ broke the pinned launch, burnout and wall-scrape bands and set the
       car pumping at 160 km/h; the handbrake is the tight-corner tool. */
    gripBoost: 1.1,
    gripHi: 0.4,      // + up to this much more grip from vHiLo to vHiFull m/s (arcade downforce)
    vHiLo: 20, vHiFull: 40,     // x the tyre's peak mu under this profile; the drive cap keeps the real tyre (sim keeps it all)
    steerG: 1.2,      // full lock asks for this lateral g at any speed...
    slipK: 0.6,       // ...plus 0.6x the front's peak slip angle (1/Cf): at the peak, not past it (1.2 overshot a step steer by 25%)
    minLock: 0.06,    // rad, the floor at very high speed
    yawDamp: 0.4,     // /s at a crawl, replaces the flat 1.6/s that made low-speed turns plough...
    yawDampHi: 3.0,   // ...+ this x (speed/38 m/s)^2 (was 2.0; 3.0 holds gripHi's extra grip steady -- 2.0 pumped 22% at 160 km/h)
    tcSlip: 0.07,     // driven-wheel slip ratio where torque starts to be cut (tyre peak = 1/Cx = 0.0625)
    tcWidth: 0.12,    // ...fully cut this much slip above it...
    tcFloor: 0.35,    // ...but never below 35%
    driveCap: 0.9,    // and per driven wheel never more drive than 0.9x what the tyre can react while cornering
    betaCut: 0.2,     // rad: lever off, throttle fades over this much body slip past betaMax...
    betaCutFloor: 0.25, // ...to this share, so a power slide cannot wind itself into a spin
    esc: 8,           // /s, how hard yaw rate beyond the steer's reference is pulled back
    escG: 1.6,        // g, the grip the reference yaw rate is capped to (was 1.1)
    betaMax: 0.14,    // rad (8 deg) of body slip before the car straightens itself
    straighten: 6,    // /s, yaw added per rad of excess slip, toward the velocity
    scrub: 1.5,       // lateral speed shed per rad of excess slip, x speed
    brakeCap: 0.95,   // foot-brake torque cap, x what the tyre can react while cornering (sim: 0.95 x muFz, cornering or not); 1.0 sat on the peak and locked the fronts at a crawl
    hbKick: 5,        // rad/s^2 of yaw the handbrake adds toward the steer, x hand
    hbBeta: 0.3,      // rad (17 deg): the kick fades to nothing at this body slip
    hbRmax: 1.6,      // rad/s: and never above this yaw rate
    hbCap: 0.48,      // rad (28 deg): with the lever held, slip past this is pulled back (42-53 deg at most while moving; from 40 km/h a ~95-110 deg U-turn to a stop)...
    hbStraighten: 14, // ...at this rate (/s per rad of excess)
  },
};

/** `?sim` / `?gta` in the address  >  the stored choice  >  gta. Returns the
    HANDLING key; HANDLING[key] is what goes on car.assist (null for sim). */
export function pickHandling(search = '', stored = null) {
  const q = new URLSearchParams(search);
  if (q.has('sim')) return 'sim';
  if (q.has('gta')) return 'gta';
  return stored && Object.hasOwn(HANDLING, stored) ? stored : 'gta';
}
