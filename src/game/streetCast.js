import { Fall } from './fall.js';
import { Character, CHARACTERS } from './character.js';
import { STREET_START, dress, DEFAULT_STYLE } from './streetStyle.js';
import { umbrellaOpen } from '../world/umbrellas.js';
import { Color } from 'three';

// Fixed pool. The original instanced figure stays visible until its replacement
// has loaded, and handles downed bodies and umbrella poses.
export class StreetCast {
  constructor(scene) {
    this.scene = scene;
    this.slots = [];
    this.next = 0;
  }

  update(fleet, dt, people) {
    if (!fleet.focus) return;
    // Stagger rig decoding instead of paying for six glTFs in one frame.
    if (this.slots.length < 6 && performance.now() >= this.next) {
      const actor = new Character(this.scene, CHARACTERS[STREET_START + this.slots.length]);
      actor.root.userData.streetActor = true;
      this.slots.push({ actor, index: -1 });
      this.next = performance.now() + 550;
    }
    const used = new Set();
    const { root, anim, col, focus } = fleet;
    const distance = (i, retain = false) => {
      if (i < 0 || anim[i*4+2] <= 0 || (anim[i*4+1] === 3 ? !retain || !people?.[i]?.down : umbrellaOpen(i, fleet.rain))) return Infinity;
      return (root[i*4] - focus.x) ** 2 + (root[i*4+2] - focus.z) ** 2;
    };
    for (const slot of this.slots) {
      if (!slot.actor.ready || distance(slot.index,true) > 21 ** 2) {
        slot.index = -1;
        slot.fall?.restore();
        slot.fall = null;
      }
      if (slot.index >= 0) used.add(slot.index);
    }
    for (const slot of this.slots) {
      const actor = slot.actor;
      if (!actor.ready) continue;
      if (slot.index < 0) {
        let best = 17 ** 2;
        for (let i = 0; i < fleet.count; i++) {
          if (used.has(i)) continue;
          const d = distance(i);
          if (d < best) { slot.index = i; best = d; }
        }
        if (slot.index < 0) { actor.show(false); continue; }
        used.add(slot.index);
        slot.yaw = root[slot.index*4+3];
        const c = offset => new Color().fromArray(col, slot.index * 12 + offset);
        dress(actor.root, { ...DEFAULT_STYLE, jacket: c(0), pants: c(3), skin: c(6), hair: c(9) });
      }
      const i = slot.index, o = i * 4;
      actor.root.scale.setScalar(anim[o+2]);
      if (anim[o+1] === 3) {
        const person = people[i];
        slot.fall ??= new Fall(actor, person.vx || 0, person.vz || 0);
        slot.fall.update(dt,root[o],root[o+1],root[o+2]);
      } else {
        slot.fall?.restore();
        slot.fall = null;
        const turn = root[o+3]-slot.yaw;
        slot.yaw += Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-12*dt));
        const speed = anim[o+1] === 0 ? 0 : people?.[i]?.speed || (anim[o+1] === 1 ? 1.45 : 3.6);
        actor.update(dt,root[o],root[o+1],root[o+2],slot.yaw,speed);
      }
      actor.show(true);
      fleet.hide(i);
    }
  }
}
