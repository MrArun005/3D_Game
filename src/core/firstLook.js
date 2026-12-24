/**
 * The first pictures, a few materials at a time (2026-12-24, Arun on a phone:
 * "after it loads 90 percent screen freezes phone gets hot").
 *
 * Every material meets the graphics driver the first time it is drawn, and the
 * page stands still while the driver translates it. The first picture of the
 * city met about two hundred of them at once: one frame of many seconds, no
 * touch answered. While the loading card is up, this lets only a few NEW kinds
 * of thing into each picture and holds the rest back, so
 * the card keeps moving and the phone can breathe in between. Same materials,
 * same picture at the end; nothing is left out.
 *
 * Held back = on no layer for the length of one render, and put back at once:
 * nobody else reads or writes `layers` in between.
 *
 * A city block is a recorded bundle and goes in WHOLE, one to a picture: with
 * something missing it would have to be recorded again and again.
 */
const GOAL = 100;      // ms a picture may take: how many new kinds go into the next is reckoned from the last

/** What the driver has to translate once: a material on a kind of object and geometry. */
export function lookKey(o) {
  const m = Array.isArray(o.material) ? o.material.map((x) => x?.uuid).join('+') : o.material?.uuid, g = o.geometry;
  return `${m}|${o.isInstancedMesh ? 'i' : ''}${o.isSkinnedMesh ? 's' : ''}${o.isPoints ? 'p' : ''}${o.isLine ? 'l' : ''}${o.isSprite ? 'q' : ''}${o.instanceColor ? 'c' : ''}|${g ? Object.keys(g.attributes).sort().join() : ''}|${g?.morphAttributes?.position?.length ?? 0}`;
}

export class FirstLook {
  constructor() { this.seen = new Set(); this.held = []; this.blocks = []; this.waiting = 0; this.fresh = 0; this.room = 2; this.done = false; }

  /** Right before the render: only the new kinds are drawn (the card hides the picture), until nothing is new. */
  before(scene) {
    if (this.done) return;
    const list = [], blocks = [], fresh = new Set(), wait = new Set(); let whole = false;
    const visit = (o) => {
      if (!o.visible) return;
      if (o.isBundleGroup) {
        const k = o.uuid; let show = false;
        if (!this.seen.has(k)) { if (!fresh.size) { this.seen.add(k); fresh.add(k); show = whole = true; } else wait.add(k); }
        if (!show) blocks.push(o);
        return;
      }
      if (o.material && o.layers.mask) {
        const k = lookKey(o); let show = false;
        if (fresh.has(k)) show = true; else if (!this.seen.has(k)) { if (!whole && fresh.size < this.room) { this.seen.add(k); fresh.add(k); show = true; } else wait.add(k); }      // all of a kind: the first of them may stand behind the camera
        if (!show) list.push(o);
      }
      for (const c of o.children) visit(c);
    };
    visit(scene); this.fresh = fresh.size; this.waiting = wait.size + fresh.size;
    if (!this.waiting) return;                          // all of it has been met: this one is the whole picture
    for (const o of list) { this.held.push(o, o.layers.mask); o.layers.mask = 0; }
    for (const b of blocks) { b.visible = false; this.blocks.push(b); }
  }

  /** Right after it, whatever happened: everything back, and how many fit into the next. */
  after(ms) {
    if (this.done) return;
    for (let i = 0; i < this.held.length; i += 2) this.held[i].layers.mask = this.held[i + 1];
    this.held.length = 0;
    for (const b of this.blocks) b.visible = true;
    this.blocks.length = 0;
    if (this.fresh) this.room = Math.max(1, Math.min(2, this.room + 1, Math.floor(GOAL / (ms / this.fresh))));
  }
}
