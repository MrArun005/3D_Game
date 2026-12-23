/**
 * What a stunt on a bicycle is called and what it is worth (2026-12-23). Pure: vehicle/bicycle.js
 * says what came off (`did`), this names it, chains it and pays it out, at the rate of the car's
 * street skill (game/skill.js): each stunt in a chain is worth one step more, the same one again
 * half as much, and a fall loses whatever is not in the bank.
 */
export const STUNT = { bankAfter: 3, maxMult: 6, cashPerPoint: 0.1, clean: 1.4 };
const POSE = { nohander: ['NO-HANDER', 120], superman: ['SUPERMAN', 220], tabletop: ['TABLETOP', 140] };

/** One thing bicycle.js reported -> { name, pts }. */
export function nameOf(d) {
  if (d.kind === 'land') {
    const parts = [], turns = Math.abs(d.halves), flips = Math.abs(d.flips); let pts = 0;
    if (turns) { parts.push(`${turns * 180}`); pts += 130 * turns; }
    if (flips) { parts.push(`${flips > 1 ? (flips === 2 ? 'DOUBLE ' : `${flips}X `) : ''}${d.flips > 0 ? 'BACKFLIP' : 'FRONTFLIP'}`); pts += 340 * flips; }
    for (const p of d.poses) { parts.push(POSE[p][0]); pts += POSE[p][1]; }
    if (!parts.length) { parts.push('BIG AIR'); pts = 40 + 60 * d.air; } else if (parts.length > 1) pts *= 1.25;
    if (turns % 2) parts.push('FAKIE');
    return { name: parts.join(' '), pts: Math.round(pts * (d.clean ? STUNT.clean : 1)), clean: d.clean };
  }
  if (d.kind === 'skid') return { name: d.deg > 140 ? 'SKID 180' : 'SKID TURN', pts: Math.round(25 + d.deg * 0.45) };
  if (d.kind === 'stoppie') return { name: 'STOPPIE', pts: Math.round(70 * d.t + 12 * d.far) };
  return { name: d.kind === 'manual' ? 'MANUAL' : 'WHEELIE', pts: Math.round(40 * d.t + 5 * d.far) };
}

export class Stunts {
  constructor() { this.clear(); }
  clear() { this.chain = 0; this.mult = 0; this.calm = 0; this.names = []; this.busy = false; }
  /** `did`: bicycle.js's list, emptied here; `busy`: something is still going on. -> events { kind: 'stunt'|'bank', name, pts, mult, cash } */
  update(did, busy, dt) {
    const ev = this.ev ??= []; ev.length = 0;
    for (const d of did) {
      const n = nameOf(d), again = this.names.filter((x) => x === n.name).length, pts = Math.round(n.pts / 2 ** again); if (pts < 1) continue;
      this.chain += pts; this.mult = Math.min(STUNT.maxMult, this.mult + (again ? 0 : 1)); this.calm = 0; this.names.push(n.name); ev.push({ kind: 'stunt', name: n.name, pts, mult: this.mult, clean: !!n.clean });
    }
    did.length = 0;
    if (this.chain && !busy && (this.calm += dt) >= STUNT.bankAfter) ev.push(this.#bank());
    return ev;
  }
  #bank() { const total = this.chain * this.mult, e = { kind: 'bank', pts: this.chain, mult: this.mult, cash: Math.max(1, Math.round(total * STUNT.cashPerPoint)) }; this.clear(); return e; }
  /** You get off: what is in the chain is yours. */
  end() { const e = this.chain ? this.#bank() : null; this.clear(); return e; }
  /** You fell off: it is not. */
  lose() { const e = this.chain ? { kind: 'lost', pts: this.chain } : null; this.clear(); return e; }
}
