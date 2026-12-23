import { Eyes, lookAlong, jointsOf, PITCH } from './eyes.js';
import { vaultPath, advanceVault } from './traversal.js';
import { WATER_Y } from '../world/spans.js';
import { STREET_START, readStyle } from './streetStyle.js';
import * as THREE from 'three';
import { personGeometry } from '../world/beach.js';
import { Character, CHARACTERS } from '../game/character.js';

/**
 * The player, out of the car.
 *
 * This is the gate everything else in the game design sits behind: you cannot
 * steal a car you cannot walk up to, and a gun is only worth building once
 * there is someone holding it. So it stays deliberately small -- walk, look,
 * and be solid against the same world the car collides with. No animation
 * system, no ragdoll, no inventory.
 *
 * Movement is camera-relative because that is what every third-person game
 * trains people to expect: push forward, go where you are looking.
 */

const WALK = 3.2;
const RUN = 6.0;        // 21.6 km/h: still a clear sprint, and the run clip plays at ~1.15x instead of 1.35x (character.js)
const ACCEL = 32;
const RADIUS = 0.42;
const LEDGE = 1.6;                     // the highest thing you walk up without climbing
export const SHOULDER = 0.5;
const GRAVITY = 18.0;
const JUMP_VELOCITY = 5.6;

export class OnFoot {
  constructor(scene) {
    this.x = 0; this.y = 0; this.z = 0;
    this.yaw = 0;
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.groundY = 0;
    this.isGrounded = true;
    this.jumpCooldown = 0;
    this.motion = {};
    this.resetMotion();
    this.active = false;
    this.bob = 0;
    this.camYaw = 0;
    this.first = false; this.eyes = new Eyes();   // first person (V)
    this.follow = false;  // the lens turns only when you turn it (the menu's "Camera follows you", game/settings.js)
    this.lookT = 99;      // seconds since the last mouse look; the camera only follows once you stop steering it
    this.camPitch = 0.08;
    this.camPos = new THREE.Vector3();
    /* The camera eases toward its over-the-shoulder target with a 0.002^dt
       lag, which is right while you walk and wrong the moment you step out:
       camPos was never reset, so the first frames on foot flew in from the
       origin (or from wherever you last got out) -- at low frame rates the
       whole street swooped past and the hero was nowhere in frame. exit()
       arms this and the next update() lands the camera on its target. */
    this.camSnap = true;
    /* Set by main.js each frame from the shooting layer. ads is 0..1 (the
       sights coming up over ADS_BLEND_S), crouch is a toggle. Both only change
       the camera and the feet; the gun reads them separately. */
    this.ads = 0; this.adsFov = 42; this.adsBack = 2.2; this.adsSpeed = 0.5;
    this.crouch = false; this.speed = 0; this.lean = 0;

    const body = new THREE.Mesh(
      personGeometry(),
      new THREE.MeshStandardMaterial({ color: 0x232c3c, roughness: 0.7 }),
    );
    const head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.135, 1),
      new THREE.MeshStandardMaterial({ color: 0xe0b48c, roughness: 0.8 }),
    );
    head.position.y = 1.53;
    const g = new THREE.Group();
    g.add(body, head);
    g.castShadow = true;
    body.castShadow = true;
    g.visible = false;
    scene.add(g);
    this.group = g;

    /* The blocks above stay as the fallback. If the rigged model loads they
       are hidden and never used again; if it fails you still have a body. */
    const want = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('me') : null;
    const defaultIdx = STREET_START + readStyle().body;
    const charIdx = want !== null && Number.isInteger(+want) && CHARACTERS[+want] ? +want : defaultIdx;
    this.character = new Character(scene, CHARACTERS[charIdx], true);
    this.character.onReady = () => { this.group.visible = false; this.character.show(this.active); };
    /* A model that fails to load (a 404: the build prunes /models/avatar, and
       K used to cycle straight to one) hands you the block figure above.
       Nobody assigned onFail, and swap() had already disposed the old body, so
       you walked about invisible. */
    this.character.onFail = () => { this.group.visible = this.active; };
  }

  /**
   * Step out without materialising inside a wall or another car. A blocked
   * driver's door falls back to the passenger side, then behind the vehicle.
   */
  exit(car, elevationAt = null, resolvePosition = null, canStandAt = null) {
    const yaw = car.yaw || 0;
    const side = yaw + Math.PI / 2; // driver's side (the hero uses doorFL)
    const feet = car.y !== undefined ? car.y - 0.62 : undefined;            // which layer: on the expressway or under it
    const candidates = [
      { x: car.x + Math.cos(side) * 1.85, z: car.z - Math.sin(side) * 1.85 },
      { x: car.x - Math.cos(side) * 1.85, z: car.z + Math.sin(side) * 1.85 },
      { x: car.x - Math.cos(yaw) * 2.55, z: car.z + Math.sin(yaw) * 2.55 },
      { x: car.x + Math.cos(yaw) * 2.9, z: car.z - Math.sin(yaw) * 2.9 },       // walled in on three sides: over the bonnet
    ];
    /* A shop wall is 0.3 m thick, so a spot 1.85 m out can be free and on the
       far side of it. The way there has to be free as well. */
    const walled = (x, z) => {
      const dx = x - car.x, dz = z - car.z, L = Math.hypot(dx, dz), n = Math.ceil(L / 0.12);
      for (let i = Math.floor(n * 0.45); i <= n; i++) {
        const px = car.x + (dx * i) / n, pz = car.z + (dz * i) / n, [qx, qz] = resolvePosition(px, pz, 0.03, null, feet);
        if (Math.hypot(qx - px, qz - pz) > 0.005) return true;
      }
      return false;
    };
    let chosen = null;
    let fallback = null;
    for (const candidate of candidates) {
      if (canStandAt && !canStandAt(candidate.x, candidate.z)) continue;
      const resolved = resolvePosition ? resolvePosition(candidate.x, candidate.z, RADIUS, null, feet) : [candidate.x, candidate.z];
      const x = resolved[0], z = resolved[1];
      const correction = Math.hypot(x - candidate.x, z - candidate.z) + (resolvePosition && walled(x, z) ? 10 : 0);
      if (!fallback || correction < fallback.correction) fallback = { x, z, correction };
      // Kerbs may require a tiny correction; a larger correction means this
      // lane is occupied, so try the next exit position.
      if (correction <= 0.18) { chosen = { x, z }; break; }
    }
    // A vehicle in water may have no valid dismount point at all. Leave the
    // player in it rather than spawning them into water.
    if (!chosen && !fallback && canStandAt) return false;
    chosen ||= fallback || candidates[0];
    this.resetMotion();
    this.x = chosen.x;
    this.z = chosen.z;
    this.groundY = elevationAt ? elevationAt(this.x, this.z, feet) : (car.y !== undefined ? car.y - 0.62 : 0);
    this.y = this.groundY;
    this.vy = 0;
    this.isGrounded = true;
    this.yaw = yaw;
    this.camYaw = yaw;
    this.camPitch = 0.08;
    this.vx = 0; this.vz = 0;
    this.active = true;
    this.camSnap = true;
    if (this.character.ready) this.character.show(true);
    else this.group.visible = true;
    return true;
  }

  /** Mouse delta, in pixels, as the browser gives it: +x right, +y DOWN. A
      positive camPitch looks down (the lens rises behind you), so mouse up
      (dy < 0) lowers it. Pad and touch arrive with the same sign. */
  look(dx, dy) {
    if (dx || dy) this.lookT = 0;        // the player is steering the camera: auto-follow stands down
    this.camYaw -= dx * 0.0032;
    this.camPitch = Math.max(this.first ? -PITCH : -0.6, Math.min(this.first ? PITCH : 0.9, this.camPitch + dy * 0.0026));
  }

  /** Through your own eyes, or from behind you. */
  setFirst(on) { this.first = !!on; this.eyes.reset(); this.camSnap = true; if (!on) this.camPitch = Math.max(-0.6, Math.min(0.9, this.camPitch)); }
  /** Put down somewhere else, looking that way. */
  place(x, y, z, yaw, falls = false) { Object.assign(this, { x, y, z, yaw, camYaw: yaw, camPitch: 0.12, vx: 0, vz: 0, vy: 0, camSnap: true, isGrounded: !falls }); if (!falls) this.groundY = y; this.eyes.reset(); }
  /** Behind you, now (the middle mouse button). */
  recentre() { this.camYaw = this.yaw; this.camPitch = 0.1; this.lookT = 0; }
  /** Recoil, a hit, a blast: the view jumps UP by `rad`. */
  kick(rad) { this.camPitch = Math.max(-0.6, this.camPitch - rad); }

  resetMotion() {
    const s = this.script; this.script = null; s?.return?.();   // arrested, dead or carried off half way into a car: let go of it
    this.bike?.drop();
    this.swimming = this.jumpHeld = false;
    this.vault = this.door = this.climb = this.sit = null;
    this.land = this.stroke = this.jumpBuffer = 0;
  }

  // The collision position remains at the checked dismount point. Only the
  // rig moves between the seat and that position during the door sequence.
  doorMotion(car, entering) {
    this.door = {x: car.x, z: car.z, yaw: car.yaw, entering, time:0};
  }

  enter() {
    this.resetMotion();
    this.active = false;
    this.vy = 0;
    this.group.visible = false;
    this.character.show(false);
  }

  /**
   * `c` is the shared control read:
   * W/S drive forward/backward along camera look.
   * A/D strafe left/right perpendicular to camera look.
   * Space triggers jump.
   * Shift sprints.
   */
  update(c, dt, camera, solid, elevationAt = null, wet = null, clear = null) {
    if (!this.active) return;
    if (this.bike) { this.bike.clear = clear; this.bike.step(c, dt, camera, solid, elevationAt, wet); return; }      // on a bicycle (game/cycling.js)

    if (this.script) { c = {}; if (this.script.next(dt).done) this.script = null; if (!this.active) return; }   // getting into a car (game/takeCar.js)
    if (this.door) {
      this.door.time += dt;
      if (this.door.time >= (this.door.dur ?? .66) && !this.door.wait) {
        if (this.door.entering) { this.enter(); return; }
        this.door = null;
      }
      c = {};
    }
    if (this.sit) {                                                          // on a train seat (world/tokyoRail.js keeps you there): a step, a jump or the sights get you up
      if (Math.abs(c.throttle || 0) + Math.abs(c.brake || 0) + Math.abs(c.steer || 0) > 0.3 || c.handbrake || this.ads > 0.05) { this.sit = null; this.jumpHeld = true; }
      else c = {};
    }
    this.land = Math.max(0,this.land - dt*4.6);
    this.jumpBuffer = c.handbrake && !this.jumpHeld ? .14 : Math.max(0,this.jumpBuffer-dt);
    this.jumpHeld = !!c.handbrake;
    // Movement intent:
    // W/S drive forward/backward along camera look
    // A/D strafe left/right perpendicular to camera look
    const fwd = (c.throttle || 0) - (c.brake || 0);
    const strafe = -(c.steer || 0); // A has c.steer = +1 -> strafe left (-1); D has c.steer = -1 -> strafe right (+1)

    // Camera look vectors in the XZ plane
    const camFwdX = Math.cos(this.camYaw);
    const camFwdZ = -Math.sin(this.camYaw);
    const camRightX = Math.sin(this.camYaw);
    const camRightZ = Math.cos(this.camYaw);

    const inputMag = Math.hypot(fwd, strafe);
    let wantX = 0, wantZ = 0;
    if (inputMag > 0.05) {
      const invMag = 1 / inputMag;
      // sights up or crouched: slower feet, so aiming is a decision
      const gait = (1 - this.ads * (1 - this.adsSpeed)) * (this.crouch ? 0.55 : 1);
      const speedTarget = (this.swimming ? (c.hold ? 2.6 : 1.45) : c.hold ? RUN : WALK) * Math.min(1, inputMag) * gait;
      wantX = (camFwdX * fwd + camRightX * strafe) * invMag * speedTarget;
      wantZ = (camFwdZ * fwd + camRightZ * strafe) * invMag * speedTarget;
    }

    const accelRate = this.isGrounded ? ACCEL : (ACCEL * 0.45);
    this.vx += (wantX - this.vx) * Math.min(1, dt * accelRate);
    this.vz += (wantZ - this.vz) * Math.min(1, dt * accelRate);
    const push = this.push; this.push = null;                                 // stepping into a punch (game/fists.js), for this frame: past the smoothing, which would eat it
    if (push && (push.vx || push.vz)) { this.vx = push.vx; this.vz = push.vz; }

    let vault = 0;
    if (this.jumpBuffer && this.isGrounded && !this.door && !this.vault) {
      this.vault = vaultPath(this,wantX,wantZ,solid,elevationAt,wet);
      if (this.vault) this.jumpBuffer = 0;
    }
    if (this.vault) {
      vault = advanceVault(this,dt);
    } else if (this.climb) {
      const v = this.climb, t = Math.min(1,(v.time+=dt)/.88);
      const rise = t*t*(3-2*t);
      this.x = v.x+(v.ex-v.x)*rise;
      this.z = v.z+(v.ez-v.z)*rise;
      this.y = v.y+(v.ey-v.y)*rise;
      this.vx = this.vz = this.vy = 0;
      vault = Math.sin(Math.PI*t);
      if (t===1) { this.climb = null; this.isGrounded = true; this.land = .85; }
    } else {
      const nx = this.x + this.vx * dt;
      const nz = this.z + this.vz * dt;
      let [px, pz] = solid ? solid(nx, nz, RADIUS, null, this.y) : [nx, nz];
      /* The side of a ramp or a deck is a wall to someone at its foot: more
         than LEDGE up is not a step (2026-12-22; it used to put you on top).
         Along it if you can; and never a trap, for you only refuse to go up. */
      if (elevationAt && !this.swimming) {
        const up = (x, z) => elevationAt(x, z, this.y) - this.y > LEDGE;
        if (up(px, pz) && !up(this.x, this.z)) {
          if (!up(px, this.z)) pz = this.z; else if (!up(this.x, pz)) px = this.x; else { px = this.x; pz = this.z; }
        }
      }
      const water = !!wet?.(px,pz);
      if (!water && this.swimming) {
        // Plant the hands on the bank, raise the torso, then bring the feet up.
        /* ...on the far side of a quay's parapet (world/waterEdge.js), which
           stands at the very edge: feet put down inside it were pushed back
           into the water, every time. */
        let ex = px, ez = pz, ey = elevationAt?.(px,pz,this.y)??0;
        const v = Math.hypot(this.vx,this.vz);
        if (solid && v > 0.05) for (let d = 0; d <= 3; d += 0.2) {
          const x = px + (this.vx/v)*d, z = pz + (this.vz/v)*d;
          if (wet?.(x,z)) continue;
          const y = elevationAt?.(x,z,this.y)??0, [qx,qz] = solid(x,z,RADIUS,null,y);
          if (Math.hypot(qx-x,qz-z) < 0.02) { ex = x; ez = z; ey = y; break; }
        }
        this.climb = {x:this.x,z:this.z,y:this.y,ex,ez,ey,time:0};
      } else {
        this.x = px; this.z = pz;
      }
      if (water || this.climb) {
        this.swimming = !this.climb;
        this.stroke += dt*(c.hold ? 5.7 : 3.6);
        const surface = WATER_Y - .46 + .02*Math.sin(this.stroke*.6);
        /* Falling until the water has you; then it slows you, a metre down off a bridge, and carries you up again. */
        const over = this.y;
        if (this.y > surface) this.vy = Math.max(-14, this.vy-18*dt); else this.vy += ((surface-this.y)*16 - this.vy*5.5)*dt;
        this.y = Math.max(surface - 1.4, this.y + this.vy*dt);
        if (over > surface && this.y <= surface && this.vy < -0.8) this.onSplash?.(this.x, this.z, -this.vy);
        else if (Math.abs(this.y-surface) < 0.03 && Math.abs(this.vy) < 0.25) { this.y = surface; this.vy = 0; }
        this.isGrounded = false;
        this.jumpBuffer = 0;
      } else {

        // Elevation & ground tracking
        this.groundY = elevationAt ? elevationAt(this.x, this.z, this.y) : 0;
        /* Fell through: more than 2.5 m under the ground the sampler reports
           (a hill edge, a quay lip, an elevation seam) and gravity would only
           take you further. Put you back on it. */
        if (this.y < this.groundY - 2.5) { this.y = this.groundY; this.vy = 0; this.isGrounded = true; }

        // Jump trigger
        this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
        if (this.jumpBuffer > 0 && this.isGrounded && this.jumpCooldown <= 0) {
          this.jumpBuffer = 0;
          this.vy = JUMP_VELOCITY;
          this.isGrounded = false;
          this.jumpCooldown = 0.35;
        }

        // Vertical airborne dynamics & gravity
        if (!this.isGrounded) {
          this.vy -= GRAVITY * dt;
          this.y += this.vy * dt;
          if (this.y <= this.groundY) {
            this.land = Math.min(1,Math.abs(this.vy)/7);
            this.y = this.groundY;
            this.vy = 0;
            this.isGrounded = true;
          }
        } else {
          if (this.y > this.groundY + 0.22) {
            this.isGrounded = false;
            this.vy = 0;
          } else {
            this.y += (this.groundY - this.y) * Math.min(1, dt * 24);
          }
        }
      }
    }

    const speed = Math.hypot(this.vx, this.vz);
    this.speed = speed;                       // read by the weapon sway in main.js
    /* Backing up: face the CAMERA, not the travel. Turning to face velocity is
       right when you run somewhere, but on `S` it spun you 180 and ran you at
       the lens -- you watched your own face and could not see where you were
       going. Auto-rotating the camera instead is a trap: movement is
       camera-relative, so the camera chasing your heading makes `back` become
       `forward` and you spiral (test 3 catches exactly that). So we hold the
       facing and let the character play its walk backwards. */
    this.backing = false;
    let turnRate = 0;
    if (speed > 0.2) {
      const camFX = Math.cos(this.camYaw), camFZ = -Math.sin(this.camYaw);
      const along = (this.vx * camFX + this.vz * camFZ) / speed;
      this.backing = along < -0.35 && this.ads < 0.05 && !this.swimming;      // nobody swims a crawl backwards
      const targetYaw = this.backing || this.ads > 0.05 || this.first ? this.camYaw : Math.atan2(-this.vz, this.vx);
      let diff = targetYaw - this.yaw;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      turnRate = diff;
      this.yaw += diff * Math.min(1, dt * (this.swimming ? 4 : this.first ? 40 : 14));
    }
    if ((this.ads > 0.05 || (this.first && !this.sit)) && speed <= 0.2) this.yaw = this.camYaw;
    /* Only if the player asks for it: since 2026-12-23 the camera is his ("camera followup is bad manual adjust").
       The camera comes round behind you as you walk off to a side, once the
       mouse has been still a second (Arun, 2026-12-22: "pov should be as he
       moves"). Slowly: movement is camera-relative, so its turn bends your path
       (a 7 m circle at a run). Never while you back up, the trap above, nor
       with a gun or your fists up, when a sidestep has to stay one. */
    this.lookT += dt;
    if (this.follow && !this.first && this.lookT > 1 && fwd > -0.05 && speed > 0.8 && !this.backing && this.ads < 0.05 && !this.armed && !this.holding && !this.motion.fists && !push) {
      const d = Math.atan2(-this.vz, this.vx) - this.camYaw, ease = Math.min(1, this.lookT - 1);
      this.camYaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 0.55 * ease));
    }
    if (push) { this.yaw = push.yaw; this.backing = false; }
    this.bob += dt * speed * 2.1;

    // Locomotion bank roll: tilt torso smoothly into rapid direction cuts
    /* Clamped (2026-09-25): turnRate is the heading still to turn, not a rate,
       so a 180-degree cut at a sprint asked for 0.28 x pi = 0.88 rad -- the
       whole body tipped ~50 degrees sideways about its feet, one of the reasons
       the running read as weird. Seven degrees is a lean into the turn. */
    const rollTarget = Math.max(-0.12, Math.min(0.12, -turnRate * Math.min(1, speed / RUN) * 0.28));
    this.rollLean = (this.rollLean || 0) + (rollTarget - (this.rollLean || 0)) * Math.min(1, dt * 12);
    // Forward lean proportional to acceleration
    this.pitchLean = (this.pitchLean || 0) + ((speed / RUN) * 0.12 - (this.pitchLean || 0)) * Math.min(1, dt * 8);

    if (this.character.ready) {
      let x=this.x,z=this.z,yaw=this.yaw,seat=0;
      if (this.door) {
        const d=this.door, t=Math.min(1,d.time/(d.dur ?? .66));
        seat=d.entering?t:1-t;
        seat=seat*seat*(3-2*seat);
        const k=d.seat?seat:seat*.76;              // `seat`: x, z is the seat itself, not the middle of the car
        x+=(d.x-x)*k;
        z+=(d.z-z)*k;
        yaw+=Math.atan2(Math.sin(d.yaw-yaw),Math.cos(d.yaw-yaw))*seat;
      }
      const swim = this.swimming && this.y < WATER_Y+.2;
      this.motion.surface = Math.min(.48, WATER_Y - this.y); this.motion.turn = swim ? turnRate : 0; this.motion.stroke = this.onStroke;
      Object.assign(this.motion,{seat,sit:!!this.sit,vault,swim,fast:c.hold,land:this.land,
        aim:this.first&&this.armed&&!(c.hold&&speed>4) ? Math.max(this.ads,0.85) : this.ads,pitch:this.camPitch,look:this.camYaw,travel:Math.atan2(-this.vz,this.vx),armed:this.armed,raise:this.raise,crouch:this.crouch && this.isGrounded});
      this.character.update(dt,x,this.y,z,yaw,this.backing ? -speed : speed,this.isGrounded,this.rollLean,this.pitchLean,this.motion);
    } else {
      this.group.visible = true;   // no rigged body right now (still loading after a K swap, or failed): the block figure stands in, never nothing
      this.group.position.set(this.x, this.y + Math.abs(Math.sin(this.bob)) * 0.055, this.z);
      this.group.rotation.y = this.yaw + Math.PI / 2;
      this.group.rotation.z = this.rollLean;
    }

    // Camera: over the shoulder, smoothly tracking position and elevation
    if (camera) {
      /* A glance to the side (, and .): only the lens goes round, you walk on. */
      this.glance = (this.glance ?? 0) + ((this.ads > 0.05 ? 0 : (c.glance || 0) * 1.7) - (this.glance ?? 0)) * (1 - Math.exp(-dt * 7));
      const view = this.camYaw + this.glance;
      // Q leans you out to the right: camera and aim origin slide half a metre,
      // which is what lets you fire round a corner without stepping into the road
      this.lean += (((c.lookBack ? 1 : 0) - this.lean)) * Math.min(1, dt * 10);
      const hipBack = this.indoors ? 2.7 : c.hold ? 4.5 : 3.7;
      const up = ((this.indoors ? 1.85 : 1.98) - (this.sit ? 0.35 : this.crouch ? 0.45 : 0) - (this.swimming ? 0.35 : 0)) - 0.35 * this.ads;
      const flat = Math.cos(this.camPitch);
      /* Over the right shoulder, and what the lens looks at slides with it, so
         the crosshair is clear of your own head (main.js fires from here too). */
      /* Holding someone up (main.js sets `holding`): in close and further out to
         the side, so you see their hands at the till and not your own back. */
      this.near = Math.max(0, Math.min(1, (this.near ?? 0) + (this.holding ? dt : -dt) * 1.6));
      const near = this.near * this.near * (3 - 2 * this.near);
      this.spar = Math.max(0, Math.min(1, (this.spar ?? 0) + (this.motion.fists ? dt : -dt) * 1.8));       // fists up: further out, or you stand in front of whoever you are fighting
      const side = this.shoulder = this.first ? 0.45 * this.lean : SHOULDER + 0.15 * this.ads + 0.45 * this.lean + 0.42 * near + 0.5 * this.spar;
      const back = (hipBack + (this.adsBack - hipBack) * this.ads) * (1 - 0.42 * near);   // over the shoulder when aiming
      const lx = Math.sin(view) * side, lz = Math.cos(view) * side;
      const tx = this.x - Math.cos(view) * back * flat + lx;
      const tz = this.z + Math.sin(view) * back * flat + lz;
      const ty = this.y + up + Math.sin(this.camPitch) * back;
      if (this.camSnap) { this.camPos.set(tx, ty, tz); this.camSnap = false; }
      const k = 1 - Math.pow(0.002, dt);
      this.camPos.x += (tx - this.camPos.x) * k;
      this.camPos.y += (ty - this.camPos.y) * k;
      this.camPos.z += (tz - this.camPos.z) * k;
      camera.position.copy(this.camPos);
      /* A wall between you and the lens brings the lens in front of the wall. */
      if (clear) {
        const hx = this.x, hy = this.y + 1.55, hz = this.z;
        const vx = camera.position.x - hx, vy = camera.position.y - hy, vz = camera.position.z - hz, L = Math.hypot(vx, vy, vz);
        const free = Math.min(L, Math.max(0.55, clear(hx, hy, hz, vx / L, vy / L, vz / L, L + 0.3) - 0.3));
        this.boom = Math.min(free, (this.boom ?? L) + dt * 6);         // in at once, out gently
        camera.position.set(hx + (vx / L) * this.boom, hy + (vy / L) * this.boom, hz + (vz / L) * this.boom);
      }
      /* Looking up puts the lens low behind you: it stops above the ground, and
         what it looks at rises with it, so the view still goes on up. */
      const lift = Math.max(0, (this.swimming ? Math.max(this.y, WATER_Y) : this.y) + 0.3 - camera.position.y);
      camera.position.y += lift;
      camera.lookAt(
        this.x + lx + Math.cos(view) * 6 * flat,
        this.y + 1.35 - Math.sin(this.camPitch) * 3 + lift,
        this.z + lz - Math.sin(view) * 6 * flat,
      );
      { const h = this.character?.human; if (h?.pool?.fleet) h.pool.fleet.self = h.id; }
      if (this.first) {
        const e = this.eyes.at(this, jointsOf(this.character), dt), lean = 0.45 * this.lean;
        if (this.swimming) e[1] = Math.max(e[1], WATER_Y + 0.16);                          // eyes stay above the water
        if (!this.eyes.low) { camera.position.set(e[0] + Math.sin(view) * lean, e[1], e[2] + Math.cos(view) * lean); lookAlong(camera, view, this.camPitch); }
      }
      /* Your hands at work are in front of you, so the lens goes round to see them (main.js sets `watch`: { from, at }). */
      const w = this.watch; this.watching = Math.max(0, Math.min(1, (this.watching ?? 0) + (w ? dt : -dt) * 2.2));
      if (w) this.seen = w;
      if (this.watching > 0 && this.seen) {
        const k = this.watching * this.watching * (3 - 2 * this.watching), q = camera.quaternion.clone();
        camera.position.lerp(camera.position.clone().fromArray(this.seen.from), k);
        camera.lookAt(...this.seen.at); camera.quaternion.slerp(q, 1 - k);
      }
      const hipFov = c.hold && speed > 4.8 ? 66 : 60;
      const targetFov = (hipFov + (this.first ? 8 : 0) + (this.adsFov - hipFov) * this.ads) * (1 - 0.2 * near);
      if (camera.fov !== undefined && Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * (this.ads > 0 ? 14 : 8));
        camera.updateProjectionMatrix();
      }
    }
  }
}

/**
 * Push a point out of anything solid. Shares the car's own collision sources,
 * so a wall that stops the car stops you -- there is no second notion of what
 * the world is made of.
 */
/** Someone with their feet at `y` goes under a deck's parapet, and over the railway's bank on the expressway. */
const passes = (b, y, tall) => (b.baseY !== undefined && y + tall < b.baseY) || (!!b.rail && y > b.height);
export function makeSolver(getBoxes, getBodies) {
  const solve = (x, z, r, skip = null, y = undefined) => {
    let px = x, pz = z;
    const boxes = getBoxes(px, pz) || [];
    for (const b of boxes) {
      if (y !== undefined && (passes(b, y, 1.7) || y > b.top - 0.12)) continue;
      const ca = Math.cos(b.angle), sa = Math.sin(b.angle);
      const hw = b.hw + r, hd = b.hd + r;
      const dx = px - b.x, dz = pz - b.z;
      const lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hd) continue;
      const ox = hw - Math.abs(lx), oz = hd - Math.abs(lz);
      let nlx = 0, nlz = 0, pen;
      if (ox < oz) { nlx = lx < 0 ? -1 : 1; pen = ox; } else { nlz = lz < 0 ? -1 : 1; pen = oz; }
      px += (nlx * ca - nlz * sa) * pen;
      pz += (nlx * sa + nlz * ca) * pen;
    }
    for (const o of getBodies(px, pz) || []) {
      if (o === skip || o.foot === false) continue;
      const ofx = Math.cos(o.yaw), ofz = -Math.sin(o.yaw);
      for (const oo of o.offsets) {
        const ox = o.x + ofx * oo, oz = o.z + ofz * oo;
        const dx = px - ox, dz = pz - oz;
        const d = Math.hypot(dx, dz);
        const min = r + o.radius;
        if (d >= min || d < 1e-4) continue;
        px += (dx / d) * (min - d);
        pz += (dz / d) * (min - d);
      }
    }
    return [px, pz];
  };
  solve.obstacles = getBodies;
  return solve;
}
