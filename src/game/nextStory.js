import { inBuilding } from '../world/frontage.js';
import { PLACES } from './campaign.js';

/**
 * The next story, out in the street (2026-12-22; Arun: "i dont see stories").
 * Until now a job was found by itself only by a player who had never done one;
 * everybody else had to know the phone. Now there is always one: a letter S on
 * both maps, a ring on the road, and a line saying what it is and how far.
 * Stop in the ring, or press F in it, and it starts.
 *
 * Pure: what it draws is world/storyRing.js, what it says goes through main.js.
 * `w` is main.js firstFacts: { x, z, speed, onFoot, wanted, free, at, hot, aloft }.
 */
export const RING = 5.5, NEAR = 25, CALM_S = 3, STOP_S = 0.8, HINT_S = 25;

/** The job to offer: not done, not locked, in story order. A first job turned down comes after the rest. Null when all is done. */
export function nextStory(story) {
  const rank = (m) => (m.guided ? (story.place?.off ? 2 : 0) : m.campaign || m.id.startsWith('crew_') ? 1 : 3);
  let best = null;
  for (const m of story.all) if (!story.done.has(m.id) && !story.lockedBy(m) && story.playable(m) && (!best || rank(m) < rank(best))) best = m;
  return best;
}

/** Where a ring may lie: the kerb lane beside each of the story's own places, on the ground and in the open. */
export function storySpots(district) {
  const out = [], ok = (x, z) => { const t = district.tarmacDepth(x, z); return t < -2.6 && t > -4.5 && (district.elevationAt?.(x, z) ?? 0) < 0.4 && !district.inWater?.(x, z) && !inBuilding(district, x, z) && (!district.play || district.play.contains(x, z)); };
  for (const p of Object.values(PLACES)) {
    let best = null, d = 20;
    for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) { const r = Math.hypot(x, z); if (r < d && ok(p.x + x, p.z + z)) { d = r; best = { x: p.x + x, z: p.z + z }; } }
    if (best) out.push(best);
  }
  return out;
}

/** The nearest spot that you are not already on and that is not where the job itself goes first. */
export function spotFor(def, spots, x, z) {
  const t = def.steps[0]?.target, clear = (s) => !t || Math.hypot(s.x - t.x, s.z - t.z) > 30;
  const by = (list) => list.reduce((b, s) => { const d = Math.hypot(s.x - x, s.z - z); return d >= NEAR && (!b || d < b.d) ? { s, d } : b; }, null)?.s ?? null;
  return by(spots.filter(clear)) ?? by(spots);
}

export class NextStory {
  constructor(story, spots) { this.story = story; this.spots = spots; this.def = this.spot = null; this.shown = this.away = false; this.calm = this.still = this.seen = 0; this.d = Infinity; }
  /** BACKSPACE: not in this session. The menu's switch is the one that lasts. */
  hide() { if (!this.shown) return false; this.hidden = true; this.shown = false; return true; }
  /** It starts: its id. Whatever comes of it, the next offer is made afresh from where it ends. */
  begin() { const id = this.def.id; this.def = null; this.shown = false; this.calm = 0; return id; }
  get inRing() { return this.shown && !this.aloft && this.d < RING; }

  /** Once a frame. True on the frame the player has stopped in the ring: start `def`. */
  update(dt, w, on = true) {
    const S = this.story;
    /* Out of the way of anything else you are doing, and of the first job, which walks up to a new player by itself. */
    const quiet = on && !this.hidden && !S.active && w.free && !(w.wanted > 0) && !w.hot && !S.firstDue;
    this.calm = quiet ? this.calm + dt : 0;
    if (S.active) this.def = null;                                         // the next one is chosen where this one leaves you
    if (this.calm < CALM_S) { this.shown = false; this.still = 0; return false; }
    if (!this.def || S.done.size !== this.size) {
      this.size = S.done.size; this.def = nextStory(S); this.spot = this.def && spotFor(this.def, this.spots, w.x, w.z); this.seen = 0; this.away = false;
    }
    this.shown = !!this.spot && !w.at;                                     // nothing to drive to from a platform or a train
    if (!this.shown) return false;
    this.d = Math.hypot(w.x - this.spot.x, w.z - this.spot.z); this.seen += dt; this.aloft = !!w.aloft;
    if (!this.inRing) { this.away = true; this.still = 0; return false; }
    this.still = this.away && w.speed < (w.onFoot ? 0.3 : 1) ? this.still + dt : 0;
    return this.still > STOP_S;
  }

  /** The HUD's line; null when there is nothing to offer. */
  line(onFoot) {
    if (!this.shown) return null;
    const t = this.def.title;
    if (this.inRing) return `F · START ${t}`;
    if (this.d < 30) return `STORY · ${t}\n${onFoot ? 'WALK INTO' : 'STOP IN'} THE GOLD RING TO START`;
    return `STORY · ${t} · ${Math.round(this.d / 5) * 5} m${this.seen < HINT_S ? '\nFOLLOW THE S ON THE MAP · BACKSPACE · NOT NOW' : ''}`;
  }
}
