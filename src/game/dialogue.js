/**
 * Who is talking, and for how long (2026-12-22). A queue of lines, one voice at
 * a time. Pure: no DOM, no clock of its own. storyMissions.js fills it and
 * ticks it with the frame, so a paused game (no frames) is a silent one;
 * ui/subtitles.js draws `line` and game/chatter.js may say it aloud.
 *
 * A line is { who, text, wait, tag, phone }: `wait` is the quiet before it,
 * counted from the end of the line in front, `tag` is what it belongs to, so a
 * step that is over takes its unsaid lines with it.
 */
export const GAP = 0.35;            // seconds between two lines of one conversation
/** Seconds a line stays up: a moment to find it, then reading speed. */
export const lineSeconds = (text) => Math.min(7, Math.max(1.8, 1.1 + text.length * 0.058));

export class Dialogue {
  constructor({ show = () => {}, voice = () => {}, hush = () => {} } = {}) {
    this.show = show; this.voice = voice; this.hush = hush;
    this.queue = []; this.line = null; this.left = 0; this.quiet = 0; this.held = false;
  }
  get busy() { return !!this.line || this.queue.length > 0; }

  /** Put [who, text] lines at the end. `first` is the quiet before the first, `gap` before each of the others. */
  say(lines, { tag = 'step', first = GAP, gap = GAP, phone = false } = {}) {
    for (const [i, [who, text]] of (lines ?? []).entries()) this.queue.push({ who, text, tag, phone, wait: i ? gap : first });
  }
  /** Something that cannot wait: whatever was being said, or about to be, is not. */
  interrupt(lines, o) { this.stop(); this.say(lines, o); }
  /** The unsaid lines of these tags go. The one being said is finished. */
  drop(...tags) { this.queue = this.queue.filter((l) => !tags.includes(l.tag)); this.quiet = 0; }
  /** The rest of these goes, and so does what is being said, if it is one of them. */
  skip(...tags) { this.drop(...tags); if (this.line && tags.includes(this.line.tag)) { this.hush(); this.#end(); } }
  /** A remark, now, in front of whatever comes later. Whoever calls this has seen that nobody is talking. */
  aside([who, text], phone = true) { this.queue.unshift({ who, text, tag: 'quip', phone, wait: 0 }); }
  /** Is somebody talking, or about to say something that matters? What is said on a drive to pass the time can wait. */
  get matters() { return !!this.line || (this.queue.length > 0 && this.queue[0].tag !== 'drive'); }
  stop() { this.queue = []; this.quiet = 0; if (this.line) { this.hush(); this.#end(); } }

  /** The pause menu: nothing on screen, nothing aloud; the line comes back whole. */
  hold(on) {
    if (on === this.held) return; this.held = on;
    if (!this.line) return;
    if (on) { this.hush(); this.show(null); } else { this.left = lineSeconds(this.line.text); this.show(this.line); this.voice(this.line); }
  }
  update(dt) {
    if (this.held) return;
    if (this.line) { if ((this.left -= dt) > 0) return; this.#end(); }
    const next = this.queue[0]; if (!next) { this.quiet = 0; return; }
    if ((this.quiet += dt) < next.wait) return;
    this.queue.shift(); this.quiet = 0; this.line = next; this.left = lineSeconds(next.text); this.show(next); this.voice(next);
  }
  #end() { this.line = null; this.left = 0; this.show(null); }
}
