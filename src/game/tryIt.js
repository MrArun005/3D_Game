/**
 * "Try it now" (2026-12-24; Arun: "still fpp tpp idk stunts idk swimming idk"). The things were in the
 * game and nobody could have found them: the ramps are 300 m from the start and the river 660. The
 * pause menu puts you there, and this says one key at a time until you have done it. Pure: main.js
 * moves the player and says what is going on, hud.js draws the line.
 */
export const RUN_UP = 26;                                  // metres to the kicker
export const RIVER = { x: 1716, z: 1576, y: 3, yaw: Math.PI / 2 };
export const TRIES = [['stunts', 'Bicycle backflip'], ['swim', 'Swim in the river'], ['car', 'Back to my car']];
const L = (...list) => Object.assign(list, { big: true });
export const SAY = {
  geton: L(['F', 'GET ON THE BICYCLE']), ride: L(['SHIFT + W', 'HOLD BOTH, STRAIGHT AT THE RAMP']), flip: L(['S', 'NOW: LET GO OF THE REST AND HOLD S']),
  landed: L(['SPACE', 'HOLD, LET GO: JUMP ANYWHERE'], ['E', 'WHEELIE'], ['ESC', 'DO IT AGAIN']), crash: L(['ESC', 'TRY AGAIN: HOLD S UNTIL YOU LAND']), flat: L(['ESC', 'TRY AGAIN: HOLD S AS YOU LEAVE THE RAMP']),
  swim: L(['W', 'SWIM'], ['MOUSE', 'TURN']), fast: L(['SHIFT', 'HOLD IT: SWIM FASTER']), out: L(['W', 'SWIM TO THE BANK, YOU CLIMB OUT BY YOURSELF']),
};
/** The same for a thumb. */
export const THUMB = {
  geton: 'TAP RIDE TO GET ON', ride: 'PUSH THE STICK ALL THE WAY UP, STRAIGHT AT THE RAMP', flip: 'NOW: PULL THE STICK DOWN AND HOLD IT', landed: 'BACKFLIP! HOLD HOP TO JUMP ANYWHERE', crash: 'AGAIN FROM THE MENU: HOLD IT UNTIL YOU LAND', flat: 'AGAIN FROM THE MENU: PULL DOWN AS YOU LEAVE THE RAMP',
  swim: 'STICK UP TO SWIM, DRAG THE RIGHT SIDE TO TURN', fast: 'PUSH THE STICK ALL THE WAY: FASTER', out: 'SWIM TO THE BANK, YOU CLIMB OUT BY YOURSELF',
};

/** Where to stand so that the bicycle put down at your right hand looks up the kicker `r`. */
export function besideRunUp(r, back = RUN_UP) {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw), a = back + 0.3;
  return { x: r.x - c * a - s * 0.95, z: r.z + s * a - c * 0.95, yaw: r.yaw };
}

export class TryIt {
  constructor() { this.kind = null; this.step = null; this.t = 0; this.turn = 0; }
  start(kind) { this.kind = kind; this.step = kind === 'stunts' ? 'geton' : 'drop'; this.t = this.turn = 0; }
  stop() { this.kind = this.step = null; }
  #to(step) { this.step = step; this.t = 0; }
  /**
   * `f`: { foot, riding, ramp (a wheel is on it), air, flip, crashed, wet, speed, fast, gone (metres from where it began) }.
   * Returns the name of what to say, or null.
   */
  update(dt, f) {
    if (!this.kind) return null; this.t += dt;
    if (!f.foot || f.gone > 160) { this.stop(); return null; }
    switch (this.step) {
      case 'geton': if (f.riding) this.#to('ride'); break;
      case 'ride': if (f.crashed) this.#to('crash'); else if (!f.riding && this.t > 1) this.#to('geton'); else if (f.air || f.ramp) { this.turn = 0; this.#to('flip'); } break;
      case 'flip':
        this.turn = Math.max(this.turn, Math.abs(f.flip)); this.flew = this.t < 0.02 ? f.air : this.flew || f.air;
        if (f.crashed) this.#to('crash'); else if (this.flew && !f.air) this.#to(this.turn > 4.6 ? 'landed' : 'flat'); else if (!this.flew && this.t > 2) this.#to('ride'); break;
      case 'drop': if (f.wet) this.#to('swim'); else if (this.t > 6) this.stop(); break;
      case 'swim': this.turn += f.wet && f.speed > 1 ? dt : 0; if (this.turn > 2.5) { this.turn = 0; this.#to('fast'); } break;
      case 'fast': this.turn += f.fast && f.speed > 2 ? dt : 0; if (this.turn > 2) this.#to('out'); break;
      case 'out': if (this.t > 14) this.stop(); break;
      default: if (this.t > 9) this.stop();
    }
    if (this.kind === 'swim' && this.step && this.step !== 'drop' && !f.wet && this.t > 0.5) this.stop();
    return this.step === 'drop' ? null : this.step;
  }
}
