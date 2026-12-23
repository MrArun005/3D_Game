import * as THREE from 'three';
import { seatEye } from '../vehicle/cabin.js';
import { roadDepth, WALK_W } from '../world/metrics.js';

/**
 * How much rain the LENS carries, 0..1.
 *
 * It used to be `DAY ? 0 : mode >= 2 ? 1.2 : 0.68` in main.js -- every night,
 * rain or not, and just as heavy sitting dry inside a hard-top. Drops belong
 * on glass you are looking through or on a lens out in the weather:
 *   - nothing when it is not raining,
 *   - the interior rigs (2, 3) look through the windscreen, so they keep the
 *     heavier sheet, unless the vehicle says it is open-topped. (ponytail: no
 *     vehicle sets `roof` yet, so today this branch is always the roofed one;
 *     it is the one-word hook for when a convertible lands.)
 *   - the chase rigs are a camera out in it: lighter.
 * Pure, so it is checkable without a browser.
 */
export function lensDrops({ wet = 0, mode = 0, onFoot = false, roof = true } = {}) {
  const w = Math.max(0, Math.min(1, wet));
  if (w < 0.05) return 0;
  if (onFoot) return 0.55 * w;
  const inside = mode >= 2 && roof;
  return (inside ? 1.15 : 0.62) * w;
}

/* Chase distances. The default sat at 7.6 m with a 60 deg lens, which framed
   a lot of road and a small car; 6.5 m at 58 deg fills more of the frame with
   the car without losing the corner you are turning into, and the aim point
   comes in with it so the horizon does not ride up. The close rig follows by
   the same proportion. */
export const RIGS = [
  /* Default rig. Measured against the reference frame at 1440x860: stopped, the
     car's wheels were clipped off the bottom edge (aim 7.2 m ahead at 0.95 m up
     tilts the lens down past the bumper); at 86 km/h it was HALF its stopped
     pixel width -- a toy in the middle of the road. Closer, a touch lower, aim
     nearer so the car rides at ~2/3 frame height with the bumper clear. */
  /* With the lead above, these are the numbers you see at EVERY speed. By
     geometry at 56 deg vertical FOV (half 28): camera (-6.4, 2.15) aiming at
     (6.2, 1.35) pitches -3.6 deg; the rear wheels at (-2.3, 0) then sit 24 deg
     below the axis -- inside the frame with margin -- and the car spans ~64-93%
     of frame height. aimUp 1.35 (was the shared 0.95) is what lifts it clear. */
  /* Default rig, from Arun's shot brief: "camera just above the rear boot and
     spoiler, slightly elevated, looking forward-downward, ample asphalt visible
     behind and below the car; the car occupies 30% of the frame in the
     lower-middle". Solved as geometry at 48 deg vertical (half 24; horizontal
     half 36.7 at 16:9):
       width   30% of frame = 22 deg of a 1.9 m car -> its rear sits 4.9 m from
               the lens -> back 7.2 from the car's centre.
       height  car at 45-75% of the frame with road under it needs a LOW lens:
               up 1.5 is spoiler height; from there the roof is 2.5 deg above
               the axis and the wheels 12 deg below, leaving the bottom quarter
               of the frame as the asphalt trailing behind the car.
       pitch   -4.8 deg (horizon at ~40% from the top, as in the reference), so
               the aim point 6.2 m ahead sits 0.37 m off the ground: aimUp -0.25.
     A higher camera or a steeper pitch cannot hit all three numbers at once --
     30% width, lower-middle placement and a visible horizon -- only a low one
     can, which is why the brief says "just above the spoiler". */
  /* yawLag (the two chase rigs only): the camera's own HEADING follows the
     car's at this rate (1/s) instead of being welded to it. Welded, the lens
     only swung out by the position follower's lag -- 4.7 deg off the car's
     centreline in a 40 km/h corner, 1.7 at 120 -- so the car looked bolted
     to the view. 3.5 puts it 12.7 / 7.0 / 5.1 deg out at 40 / 80 / 120 km/h
     (full keyboard lock, default car): you see the flank, and the view is
     back within 1 deg ~1 s after the key comes up (0.5-0.7 s welded). 3.0
     gives ~14 deg at 40, 4.5 ~11: it is the one knob. Every other rig
     (bonnet, bumper, cockpit, tank, heli, the video angles that do not copy
     these) keeps the welded heading.
     2026-09-25: 3.5 -> 6.0 on the default rig, 4.5 -> 7.0 on the high one.
     Owner, on the keyboard: turning left or right still lags. At 3.5 the
     view takes ~0.3 s to start following a turn; 6.0 halves the trail
     (roughly 7-8 deg of flank at 40 km/h) and is back on the centreline in
     ~0.5 s. */
  { back: 5.9, up: 1.5, aim: 6.2, aimUp: -0.25, fov: 48, lag: 3.4, tilt: 1, yawLag: 6.0 },   // 7.2 measured 24% wide on the GT3 R; 30% is 7.2 * 24/30
  { back: 4.7, up: 1.92, aim: 8.2, fov: 63, lag: 6.0, tilt: 1, yawLag: 7.0 },
  { back: -1.3, up: 1.28, aim: 14.0, fov: 62, lag: 22.0, tilt: 0 },
  { back: -0.55, up: 1.3, aim: 16.0, fov: 55, lag: 26.0, tilt: 0 },
  /* COCKPIT. Every number here was found by putting the camera there and
     LOOKING, not by reading model.js -- the interior's local coordinates
     (dash at x 1.88, headrest 2.70) do not sit in the frame this rig works in,
     and reasoning from them put the eye on the bonnet. Swept: back 0.4 is on
     the nose, 1.2 straddles the windscreen, 2.0 sits on the roof; at back 1.9,
     up 0.40 climbs back onto the bodywork and 0.30 is inside the cabin. Side
     0.72 buries the eye in the door, -0.36 throws the wheel to the far left.
     Three things this rig needs that no chase rig does:
       rigid  the camera is BOLTED to the shell. Any follow lag and the dash and
              wheel, which are children of that shell, swim against their own
              car -- the one place the follower is wrong rather than soft.
       near   the default near plane is 0.5 m (main.js) and the dash is closer
              than that, so it would be sliced open. 0.15 costs some far-field
              depth precision, and only while you sit here.
       fov    70: an interior camera has to hold the dash, the mirrors and the
              road. 55 through a windscreen is a letterbox.
     `side` is the first lateral offset any rig has asked for. */
  /* aimUp -0.3 pitches the lens ~2 deg down (reference: horizon at ~46% of the
     frame, wheel and cluster filling the lower half); 72 deg holds both pillars
     and the mirror like the reference's wide interior lens. */
  { back: 1.9, up: 0.30, side: 0.36, aim: 18.0, aimUp: -0.3, fov: 72, lag: 26.0, tilt: 1, rigid: 1, near: 0.15, cockpit: 1 },
];

/**
 * Is (x, z) inside any collision box, grown by `pad`? The boxes are
 * districtWorld's { x, z, hw, hd, angle } footprints; a box's +X is
 * (cos a, sin a) as in vehicle/collision.js:resolveBoxes. With the lens's own
 * height `y`, a bridge parapet (`baseY`) over or under it is not in its way.
 * Pure, tested.
 */
export function insideBoxes(x, z, boxes, pad = 0.6, y = undefined) {
  if (!boxes) return false;
  for (const b of boxes) {
    if (y !== undefined && b.baseY !== undefined && (y < b.baseY - 0.5 || y > b.baseY + (b.height ?? 1) + 0.3)) continue;
    const dx = x - b.x, dz = z - b.z;
    const r = b.hw + b.hd + pad;
    if (Math.abs(dx) > r || Math.abs(dz) > r) continue;   // broad phase before trig
    const ca = Math.cos(b.angle || 0), sa = Math.sin(b.angle || 0);
    const lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca;
    if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true;
  }
  return false;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));   // an angle onto (-pi, pi]

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = 0;
    this.pos = new THREE.Vector3(0, 4, -10);
    this.aim = new THREE.Vector3();
    this.shake = 0;
    this.lastImpact = 0;   // impact seen last frame: shake is kicked by the RISE, not the standing value
    /* Suspension follower. car.heave is the body's displacement from nominal
       ride height (dynamics.js), integrated from the springs -- the camera
       rides a critically-damped copy of it, so a kerb pushes the camera and
       lets it settle instead of welding it to the axles. */
    this.heaveSm = 0;
    this.heaveV = 0;
    this.vibT = 0;         // vibration phase in seconds: sines of TIME, so the shake is the same at 60 and 120 Hz
    this.drops = 0;        // 0..1 rain on the lens, read by main.js -> grade.setDrops
    /* Free look. Without it the camera is welded behind the car, which is why
       a helicopter orbiting 60m overhead was invisible: there was no way to
       point the view at anything the car was not driving towards. */
    this.lookYaw = 0; this.follow = false; this.homing = false;
    this.lookPitch = 0;
    this.looking = false;
    this.lookBehind = false;
    this.mouseIdle = 0;
    /* The eased look-ahead. It was `this.look`, which after the first update()
       replaced the look() METHOD below with a number: every mousemove in the
       car threw, and the pad's right stick threw inside the frame, so the game
       froze on the last good frame for as long as the stick was deflected
       (and the tank turret, which aims from lookYaw, could not be aimed). */
    this.lookAhead = 0;
    this.camYaw = null;      // the lagged heading of a yawLag rig (null: take the car's on the next update)
    this.yawRateSm = 0;      // yawRate and lastAy, smoothed for the roll, bank and look-ahead terms
    this.aySm = 0;
    this.aimDSm = null;      // eased aim distance (drive 6-7 m ahead, free look 2 m)
    this.wasBehind = false;  // look-back last frame: its change is a cut
  }

  /** Mouse delta, in pixels, as the browser gives it: +x right, +y DOWN. A
      positive lookPitch lifts the lens over the car and looks down, so mouse up
      (dy < 0) lowers it. Pad and touch arrive with the same sign. */
  look(dx, dy) {
    this.lookYaw += dx * 0.0032;   // the rig orbits to yaw - lookYaw: mouse right looks right, as on foot
    this.lookPitch = Math.max(-0.5, Math.min(1.15, this.lookPitch + dy * 0.0026));
    this.looking = true; this.homing = false;
    this.mouseIdle = 0;
  }
  /** Back behind the car, quickly (the middle mouse button, or letting go of the look-back key). */
  home() { this.homing = this.looking; }

  setLookBack(active) {
    if (this.lookBehind && !active) this.home();
    this.lookBehind = !!active;
  }

  recentre() { this.lookYaw = 0; this.lookPitch = 0; this.looking = this.homing = false; this.mouseIdle = 0; }

  /** Into the driver's seat, or back to the outside view you had. */
  sit(first) { const at = RIGS.findIndex((r) => r.cockpit); if (first) { if (this.mode !== at) this.outside = this.mode; this.mode = at; } else if (this.mode === at) this.mode = this.outside ?? 0; }
  cycle() { this.mode = (this.mode + 1) % RIGS.length; }
  /** Is the lens inside `car`'s cabin? main.js shows the cabin and the near plane comes in. */
  inside(car) { return !!(car?.customRig ?? RIGS[this.mode]).cockpit; }
  /** Put the camera where it would settle, now. For spawns and respawns: the
      follow lag is what sends it flying across the city after a 2 km jump. */
  snap(car) { this.update(car, 60); }

  update(car, dt) {
    const base = car.customRig ?? RIGS[this.mode];
    /* A worn vendor body carries its own driver's-eye position (vendorCars.js
       fetchKit -> hero.userData.cockpit); the cockpit rig sits there instead of
       at the loft's seat. `this.hero` is set once by main. */
    const seat = base.cockpit ? seatEye(this.hero) : null;       // the cabin made for this body (vehicle/cabin.js)
    const eye = seat ? { back: -seat.x, up: seat.y - 0.62, side: seat.z } : base.cockpit ? this.hero?.userData?.cockpit : null;
    const rig = eye ? { ...base, ...eye } : base;
    const snapping = !(dt <= 0.25);   // snap() passes 60; a missing dt snaps rather than poisoning every follower with NaN
    const carYaw = car.renderYaw ?? car.yaw;
    /* The camera's heading. A yawLag rig follows the car's heading at its own
       rate (see RIGS), so a corner shows the car's flank; wrapped both ways,
       so a yaw that has wound up to +20 pi or crosses +-pi is no jump. */
    if (rig.yawLag && !rig.rigid) {
      if (snapping || this.camYaw === null) this.camYaw = wrap(carYaw);
      else this.camYaw = wrap(this.camYaw + wrap(carYaw - this.camYaw) * (1 - Math.exp(-rig.yawLag * dt)));
    } else this.camYaw = wrap(carYaw);
    const yaw = this.camYaw;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const rx = sy, rz = cy;
    const carX = car.renderX ?? car.x;
    const carZ = car.renderZ ?? car.z;
    const speedK = Math.min(1, (car.speed || 0) / 42);
    /* yawRate and lastAy swing on alternate 1/120 physics steps in a steady
       corner (0.54 <-> 0.72 g, 0.26 <-> 0.31 rad/s at 80 km/h; dynamics.js).
       At an even 60 fps every frame samples the same phase; at 144 Hz, or with
       real frame-time jitter, the phase walks and the lens roll read it raw:
       0.21 deg/frame of roll second difference at 144 Hz (0.48 worst). Eased
       at 8/s (the bank lands ~0.12 s later), 0.007 (0.02 worst). */
    const sk = snapping ? 1 : 1 - Math.exp(-8 * dt);
    this.yawRateSm += ((car.yawRate || 0) - this.yawRateSm) * sk;
    this.aySm += ((car.lastAy || 0) - this.aySm) * sk;
    /* Speed used to pull the camera back 18%, widen the lens 12 degrees AND push
       the aim 55% further ahead, all at once -- three zoom-outs compounding, and
       the car shrank to half its width by 86 km/h ("everything is small"). GTA V
       does almost none of this: the camera stays glued and the world streams
       past. Keep a whisper of each for feel, nothing that changes the car's size. */
    let back = rig.back * (1 + speedK * 0.05);

    /* Suspension. The follow lag below smooths car.y, but it smooths the BODY
       and the springs equally: over a kerb the camera copied the axles. Take
       the spring travel out of the target and add back a damped copy of it --
       the part the follower has not caught up with is the bob, capped at
       0.45 m so a ramp jump still tracks the car. w=9 rad/s, zeta=1. */
    const heave = car.renderHeave ?? car.heave ?? 0;
    if (snapping) { this.heaveSm = heave; this.heaveV = 0; }   // snap(): a 2 km teleport must not spring
    else {
      const h = Math.min(dt, 1 / 30), w = 9;
      this.heaveV += (-(this.heaveSm - heave) * w * w - this.heaveV * 2 * w) * h;
      this.heaveSm += this.heaveV * h;
    }
    const bob = Math.max(-0.45, Math.min(0.45, heave - this.heaveSm));
    const targetY = (car.y ?? 0) - bob;

    // Don't let a chase camera reverse into a building. Walk it in until the
    // point it wants to occupy is over tarmac or pavement. Only apply near ground (< 5m).
    if (rig.back > 0 && targetY < 5) {
      /* Three steps, not six. Six let `back` fall to 23% of the rig -- parked
         by a kerb the camera sat 1.3 m off the bumper and the car's wheels were
         clipped off the bottom of the frame ("I don't see the car fully"). 0.47
         of the rig is as close as it goes; past that the camera clips through
         the wall for a moment rather than making the car unreadable. */
      /* Buildings too (2026-09-22): the road test alone let the lens sit inside
         a facade wherever a building stands on the pavement line or a corner
         cuts across the view. `this.buildings` is world.nearbyBuildings, set
         by main; one lookup per frame, reused by the three steps. */
      const boxes = this.buildings?.(carX, carZ);
      for (let i = 0; i < 3; i++) {
        const tx = carX - cy * back, tz = carZ + sy * back;
        /* The road test stands in for buildings where there is no list of them
           (the old grid). With the list it only did harm (2026-12-22): on open
           ground, a park or a plaza every place behind you is "off the road",
           so the lens sat 2.8 m back and the car was wider than the frame. */
        if (boxes ? !insideBoxes(tx, tz, boxes, 0.6, targetY + rig.up) : roadDepth(tx, tz) < WALK_W - 0.5) break;
        back *= 0.78;
      }
    }

    /* Free look stays where you put it unless `follow` (the menu) or home() says otherwise (2026-12-23).
       With follow it comes home GTA's way, and only here. It used to SNAP to 0
       after 2 s idle (a 30.7 deg one-frame jump parked, 5.2 at 60 km/h) while
       main.js ran a second ease on top that also fought live mouse input.
       Now: a 1 s hold after the last input, then an ease home at 2.5/s --
       only while moving, so parked the view stays where you put it, and never
       on a holdLook rig (the tank's turret aims from lookYaw). lookYaw is
       wrapped first: a mouse spun three turns must come home the short way
       and still reach the recentre threshold. A snap (spawn, respawn,
       teleport) lands behind the car, as snap()'s 60 s step always did. */
    if (this.looking && snapping) this.recentre();
    else if (this.looking) {
      this.mouseIdle += dt;
      const moving = Math.abs(car.fwdSpeed ?? car.speed ?? 0) > 2;
      if ((this.follow || this.homing) && this.mouseIdle > (this.homing ? 0 : 1) && (moving || this.homing) && !rig.holdLook) {
        const d = 1 - Math.exp(-(this.homing ? 9 : 2.5) * dt);
        this.lookYaw = wrap(this.lookYaw);
        this.lookYaw -= this.lookYaw * d;
        this.lookPitch -= this.lookPitch * d;
        if (Math.abs(this.lookYaw) < 0.005 && Math.abs(this.lookPitch) < 0.005) this.recentre();
      }
    }

    /* The look offset orbits the rig around the car rather than just turning
       the camera, so you can see the flank of your own car, the road behind,
       and the sky above it. */
    this.glance = (this.glance ?? 0) + ((this.glanceTo ?? 0) * 1.5 - (this.glance ?? 0)) * (1 - Math.exp(-dt * 7));   // , and .: a look out of the side, held
    let ly = this.lookYaw - (rig.holdLook ? 0 : this.glance);
    const behind = !!(this.lookBehind || rig.lookBack);   // the look-back key, or a rig that is a reverse shot by design (video.js HERO REVERSE)
    if (behind) ly += Math.PI;
    /* Looking back is a CUT, as in GTA. Eased, the lens swung through the car
       to get there: 1.52 m from the car's centre (through the roof) at
       60 km/h, 132 deg of view rotation in one frame. */
    const cut = behind !== this.wasBehind;
    this.wasBehind = behind;
    const lift = Math.sin(this.lookPitch);
    const flat = Math.cos(this.lookPitch);
    const ox = Math.cos(ly) * (-cy) - Math.sin(ly) * (sy);
    const oz = Math.sin(ly) * (-cy) + Math.cos(ly) * (sy);
    const side = rig.side ?? 0, onboard = rig.back < 0 || !!rig.rigid;
    /* Where the AIM point sits laterally. Defaults to the camera's own offset so
       the cockpit sights down its own lane; a side-tracking shot sets aimSide 0
       to look AT the car instead of running parallel to it (video.js). */
    const aimSide = rig.aimSide ?? side;
    /* Velocity feed-forward. The follower below is a first-order lag with rate
       lambda = -ln(0.0016) * lag / 3.4 per second (6.4/s on the default rig), so
       at a steady 24 m/s it trails its target by v / lambda = 3.7 m. That is
       why the car was one size stopped and half that size at 90 km/h: at speed
       you were 4 m further back without anyone asking for it, and every rig
       had been tuned against the moving frame -- so at rest it clipped the
       wheels off the bottom. Lead the target by 90% of the trail: transients
       stay soft and steady-state distance stays what the rig says. It was
       70%, and the 30% left over was not "a touch" of hang-back: +1.5 m at
       120 km/h (7.43 m behind the car's centre, the car at 80% of its parked
       width). At 90%: 5.91 / 6.15 / 6.38 / 6.55 m at 0 / 60 / 120 / 180 km/h
       (8.10 m at 180 before), 93% of the width at 120; the sense of speed is
       the +4 deg FOV below.
       Not for rigid rigs -- they have no lag to compensate. */
    const lambda = 6.44 * (rig.lag / 3.4);
    const lead = rig.rigid ? 0 : 0.9 / lambda;
    const face = behind && !rig.rigid ? -1 : 1;
    const mx = onboard ? -cy * face : ox * flat, mz = onboard ? sy * face : oz * flat;   // from the car to the lens
    const tx = carX + mx * back + rx * side + (car.vx || 0) * lead;
    const tz = carZ + mz * back + rz * side + (car.vz || 0) * lead;
    const ty = targetY + rig.up + (onboard ? 0 : lift * back * 1.15);
    if (!rig.rigid && (snapping || cut)) {
      /* A snap or a cut lands where the follower SETTLES -- the target less
         the steady trail v / lambda. Landing on the lead-shifted target itself
         put a snap at 60 km/h 4.20 m behind the car, then drifted back to
         6.68; now 6.28 at the snap, 6.15 settled. */
      this.pos.set(tx - (car.vx || 0) / lambda, ty, tz - (car.vz || 0) / lambda);
    } else if (eye && this.hero.userData.body) {
      /* Bolted to the body as it is drawn, springs and all: a cabin half a metre
         away swims against any follower. The head stays level, as yours does. */
      this.pos.set(-rig.back, rig.up + 0.62, side);
      this.hero.userData.body.localToWorld(this.pos);
    } else {
      const k = rig.rigid ? 1 : 1 - Math.pow(0.0016, dt * (rig.lag / 3.4));
      this.pos.x += (tx - this.pos.x) * k;
      this.pos.y += (ty - this.pos.y) * k;
      this.pos.z += (tz - this.pos.z) * k;
    }

    /* Shake is kicked once per impact EVENT and capped. It used to add
       impact * 0.022 every FRAME while main.js let impact decay over half a
       second: ~3.5x the kick, frame-rate dependent (twice as hard at 120 Hz),
       and a 20 m/s wall threw the camera 2 m a frame. Then 0.07 per m/s of
       rise capped at 1.6, re-randomised every frame: a 60 km/h wall still
       threw the lens up to 0.62 m off its follower point, a landed pistol
       round 0.14 m. 0.03 and a 0.6 ceiling: 0.30 m for the wall, 0.07 for
       the round. main.js's direct `chase.shake = ...` writes (blasts, the
       tank cannon) are capped here on the next frame. */
    const impact = car.impact || 0;
    const rise = Math.max(0, impact - this.lastImpact);
    this.lastImpact = impact;
    this.shake = Math.min(0.6, (snapping ? 0 : this.shake * Math.exp(-dt * 6)) + rise * 0.03);
    /* Speed vibration. The old `(Math.random()-0.5) * speedK * 0.008` per
       FRAME buzzed twice as often at 120 Hz as at 60 -- same amplitude, a
       different texture. Two incommensurate sines of accumulated TIME give
       the same motion at any frame rate. Quadratic in speed so town driving
       is still. 6 mm at 150 km/h, 22 mm over a kerb. */
    if (!snapping) this.vibT = (this.vibT + dt) % 3600;
    const vib = speedK * speedK * (car.kerb ? 0.022 : 0.006);
    const t = this.vibT;
    const vx = (Math.sin(t * 61.3) + Math.sin(t * 43.1) * 0.6) * vib;
    const vy = (Math.sin(t * 52.7 + 1.7) + Math.sin(t * 37.9) * 0.6) * vib * 0.7;
    const vz = (Math.sin(t * 47.3 + 3.1) + Math.sin(t * 68.2) * 0.6) * vib;
    /* The impact jolt is three faster sines of the same clock (11-13 Hz),
       not a fresh Math.random() per frame: the same motion at 60 and 144 Hz,
       and no unseeded randomness. +-0.5 x shake per axis, as before. */
    const j = this.shake * (rig.cockpit ? 0.08 : 0.5);   // 0.3 m of jolt puts your head through the dash
    /* Looking up drops the lens behind the car: it stops above the road
       (`groundAt`, set by main), and the aim below rises with it. */
    const floor = this.lookPitch < 0 && !onboard ? (this.groundAt?.(this.pos.x, this.pos.z, targetY) ?? targetY - 0.62) + 0.4 : -Infinity;
    const raise = Math.max(0, floor - this.pos.y);
    this.camera.position.set(
      this.pos.x + Math.sin(t * 71.0 + 0.3) * j + vx,
      this.pos.y + raise + Math.sin(t * 83.0 + 2.1) * j * 0.55 + vy,
      this.pos.z + Math.sin(t * 59.0 + 4.2) * j + vz,
    );

    // rain on the lens, for main.js -> grade.setDrops (see lensDrops above)
    this.drops = lensDrops({ wet: car.wet || 0, mode: this.mode, roof: car.roof !== false });

    /* Look-ahead follows what the car DOES, not what the hands do. It used to
       be car.steer * speedK * 6.0 -- the aim point shoved up to 3.6 m sideways
       by the steering-wheel angle, the instant a key went down and before the
       car had turned at all: 'the whole screen moves left/right rather than
       the car turning'. That was tolerable only while the old physics turned
       the car as fast as the wheel; with tyres doing the work (13da2de) the
       view led the car by a whole corner. Path curvature (yaw rate x speed)
       is the thing a racing camera actually anticipates; 0.28 of it, capped
       at 1.6 m, eased at 6/s so a tap does not twitch the frame. Still earned
       by speed: at a standstill the car cannot move, so neither should the
       view. */
    const lookTarget = Math.max(-1.6, Math.min(1.6, this.yawRateSm * (car.speed || 0) * 0.28)) * speedK;
    // update() is also called without dt (the boot snap); a single NaN here poisoned the look-ahead for the whole session
    const lookK = snapping ? 1 : Math.min(1, dt * 6);
    this.lookAhead = Number.isFinite(this.lookAhead) ? this.lookAhead + (lookTarget - this.lookAhead) * lookK : lookTarget;
    const look = this.lookAhead;
    /* Look FURTHER ahead the faster you go. At a standstill you are looking at
       your own car; at speed you need the corner. Same principle every racing
       camera uses, and the reason GTA players complain they cannot see through
       a turn. */
    const aimAhead = 1 + speedK * 0.20;
    /* When free-looking or looking behind, aim through the car rather than
       down the road. Eased at 6/s: stepped, the first pixel of mouse moved
       the aim from 6.2 m to 2 m in one frame -- a 4.4 deg jump and a pitch pop
       from -8.2 to -12.5 deg. A snap, a look-back cut and the rigid cockpit
       still set it outright. */
    const glancing = Math.abs(this.glance) > 0.05;
    const aimWant = (this.looking || this.lookBehind || glancing) ? 2.0 : rig.aim * aimAhead;
    if (snapping || cut || rig.rigid || this.aimDSm === null) this.aimDSm = aimWant;
    else this.aimDSm += (aimWant - this.aimDSm) * (1 - Math.exp(-6 * dt));
    const aimD = this.aimDSm;
    /* Sliding: the car POINTS one way and TRAVELS another, and a camera locked
       to the heading leaves you staring at your own flank through a drift --
       the single loudest complaint about GTA IV's chase view. Lean the aim a
       third of the way toward the travel direction, capped, so a drift shows
       the corner you are sliding into. Heading, never velocity, stays the
       anchor: following velocity outright makes the camera jump the moment
       you leave the ground. */
    let slipX = 0, slipZ = 0;
    if (!this.looking && !this.lookBehind && !glancing) {
      const vx2 = car.vx || 0, vz2 = car.vz || 0, sp = Math.hypot(vx2, vz2);
      if (sp > 4) {
        const fx = Math.cos(carYaw), fz = -Math.sin(carYaw);   // the CAR's own forward, not the lagged camera heading
        const cross = fx * (vz2 / sp) - fz * (vx2 / sp);
        const slip = Math.max(-0.45, Math.min(0.45, cross)) * speedK;
        slipX = rx * slip * 5.5; slipZ = rz * slip * 5.5;
      }
    }
    this.aim.set(
      carX - ox * aimD * flat + rx * (look + aimSide) + slipX,
      targetY + (rig.aimUp ?? 0.95) - lift * aimD * 0.4 + raise,
      carZ - oz * aimD * flat + rz * (look + aimSide) + slipZ,
    );
    /* A lens ON the car (bonnet, bumper, cockpit) turns its head where it sits.
       Orbited like a chase camera it swung round the car's middle, and looking
       up pointed it at its own bonnet. */
    if (onboard && (this.looking || behind || glancing)) {
      const a = yaw - ly, p = Math.atan2((rig.aimUp ?? 0.95) - rig.up, rig.aim + rig.back) - this.lookPitch * 0.75, d = 10 * Math.cos(p);
      this.aim.set(this.camera.position.x + Math.cos(a) * d, this.camera.position.y + 10 * Math.sin(p), this.camera.position.z - Math.sin(a) * d);
    }
    this.camera.lookAt(this.aim);
    if (rig.tilt) {
      // Keep the horizon steady through a fast change of direction.
      const bank = -(this.aySm / 9.81) * .012 * speedK;
      const tilt = (car.renderRoll ?? car.roll ?? 0) * .18 - this.yawRateSm * .006 + bank;
      this.camera.rotation.z += Math.max(-.018, Math.min(.018, tilt));
    }

    const nosBoost = car.nosActive ? 11 : 0;
    /* The rig's OWN lens. This read a hard-coded 62 and threw away every value
       in RIGS -- the bonnet rig asks for 55 and got 62, which is why the
       cockpit views felt wide and far. Widening with speed is the one thing
       every driving game agrees on (art of rally: "we expand the FOV when
       you're going faster"): +12 deg by ~150 km/h, and the nitrous kick on top. */
    const fov = (rig.fov ?? 62) + speedK * 4 + nosBoost;   // was 12: the speed zoom-out is the car shrinking, not the sensation of speed
    const near = rig.near ?? 0.5;
    let reproject = false;
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov += (fov - this.camera.fov) * (snapping ? 1 : Math.min(1, dt * 5.5)); reproject = true; }
    // stepped, not eased: the near plane is not a look, and easing it would crawl the whole far field
    if (this.camera.near !== near) { this.camera.near = near; reproject = true; }
    if (reproject) this.camera.updateProjectionMatrix();
  }
}
