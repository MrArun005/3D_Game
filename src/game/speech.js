import { mulberry32 } from '../core/rng.js';

/**
 * Talking, as seen (2026-12-23; Arun: "fix mika's stiff arms and make lips move
 * when talking"). Which way a mouth is shaped at a moment of a line, out of its
 * letters, and what the hands do meanwhile. Pure: no clock, no DOM.
 * streetPeople.js runs one Speaker a body; humans.js setMouth draws it.
 *
 * mouthAt() -> [open 0..1, round -1 (ee) .. 1 (oo)]. English is not spelt as it is
 * said, but nobody reads lips that well: what is seen is that a mouth shuts on
 * m, b and p, opens on a vowel, purses on an o, and is still between sentences.
 */
const VOWEL = { a: [0.95, -0.1], e: [0.55, -0.55], i: [0.45, -0.75], o: [0.8, 0.7], u: [0.45, 0.9], y: [0.35, -0.6] };
const PAIR = { oo: [0.4, 1], ee: [0.35, -1], ea: [0.45, -0.8], ou: [0.75, 0.6], ow: [0.75, 0.7], ai: [0.7, -0.5], ay: [0.7, -0.6], th: [0.2, -0.1], sh: [0.2, 0.6], ch: [0.2, 0.5], ph: [0.07, 0], wh: [0.18, 0.9] };
const SHUT = new Set(['m', 'b', 'p']), LIP = { f: [0.07, -0.1], v: [0.07, -0.1], w: [0.18, 0.9], r: [0.25, 0.35], l: [0.32, -0.1] };
const UNIT = 0.078;                       // seconds a letter, about 13 a second: how fast people say these lines
const TRACKS = new Map();

/** [end, open, round, end, open, round, ...] in units, for a line. */
export function track(text) {
  let k = TRACKS.get(text); if (k) return k;
  const s = String(text).toLowerCase(), v = []; let t = 0, was = '';
  const put = (n, [o, r]) => { t += n; v.push(t, o, r); };
  for (let i = 0; i < s.length; i++) {
    const c = s[i], two = PAIR[s.slice(i, i + 2)];
    if (two) { put(two[0] > 0.3 ? 2.1 : 1.3, two); i++; was = s[i]; continue; }
    if (/[.!?;:\u2014]/.test(c)) { if (!/[.!?]/.test(was)) put(3.6, [0, 0]); }
    else if (c === ',') put(2.2, [0.03, 0]);
    else if (/\s/.test(c)) put(0.35, [0.14, 0]);
    else if (VOWEL[c]) { if (!(c === 'e' && VOWEL[was] === undefined && !/[a-z]/.test(s[i + 1] ?? ' ') && i > 2)) put(1.35, VOWEL[c]); }      // a last e is not said
    else if (SHUT.has(c)) { if (was !== c) put(1.05, [0, 0]); }
    else if (/[0-9]/.test(c)) put(3, [0.6, (c.charCodeAt(0) % 3) - 1]);
    else if (/[a-z]/.test(c)) put(0.8, LIP[c] ?? [0.2, -0.2]);
    was = c;
  }
  if (TRACKS.size > 400) TRACKS.clear();
  TRACKS.set(text, k = { v, units: t });
  return k;
}
/** How long the lips go on for a line that is up for `seconds`: never slower than speech, done a little before it goes. */
export const speakingFor = (text, seconds) => Math.max(0.2, Math.min(track(text).units * UNIT, seconds - 0.25));

/** The track at `u`: from the middle of one letter to the middle of the next. */
const at = (v, u, k) => {
  let c0 = 0, o0 = 0, start = 0;
  for (let i = 0; i < v.length; i += 3) { const c = (start + v[i]) / 2; if (u < c) return o0 + (v[i + k] - o0) * Math.max(0, (u - c0) / (c - c0)); c0 = c; o0 = v[i + k]; start = v[i]; }
  return 0;
};
/** The mouth `t` seconds into `text`. A jaw has weight: the letters run into each other, but lips still meet. */
export function mouthAt(text, t, seconds, out = [0, 0]) {
  const { v, units } = track(text), T = speakingFor(text, seconds); out[0] = out[1] = 0;
  if (t <= 0 || t >= T || !v.length) return out;
  const k = units / T, u = t * k;
  for (const [d, w] of [[-0.06, 0.2], [-0.02, 0.3], [0.02, 0.3], [0.06, 0.2]]) { out[0] += at(v, u + d * k, 1) * w; out[1] += at(v, u + d * k, 2) * w; }
  const ends = Math.min(1, t / 0.08, (T - t) / 0.1);
  out[0] *= Math.min(1, at(v, u, 1) / 0.12) * ends; out[1] *= ends;
  return out;
}

/** What the hands do with what is said (habits.js, the `say_` ones). */
const SAID = [
  [/\b(i|i'm|i'll|i've|me|my|mine|we|our)\b/i, 'say_self', 0.35],
  [/\?/, 'say_open', 0.5], [/\b(no idea|don't know|maybe|who knows|whatever)\b/i, 'say_both', 0.7],
  [/\b(there|over|out|down|up|north|south|east|west|behind|street|road|bay|bridge)\b/i, 'say_out', 0.45],
  [/!|\b(now|never|always|listen|must|every|not|don't)\b/i, 'say_beat', 0.5],
];
export const SAY = ['say_open', 'say_both', 'say_beat', 'say_low', 'say_weigh', 'say_out', 'say_self'];

/* Two people chatting on a pavement: nobody hears it, their mouths need something to say. */
const CHAT = ['So I told them, no, absolutely not, and you know what they did?', 'Honestly the food was fine. The bill was not.', 'We moved in March, and the boxes are still in the hall.', 'Maybe. Maybe not. Ask me on Friday.', 'He came over for one coffee and stayed until Sunday!', 'I would buy it, but where would I even put it?', 'Every morning the same dog, the same corner, the same look.', 'My sister works over there, by the bridge. She hates it.'];

export class Speaker {
  constructor(seed = 1) { this.rand = mulberry32((seed * 6151 + 29) | 0); this.text = null; this.t = this.T = this.wait = 0; this.last = null; this.mouth = [0, 0]; this.quiet = 0; }
  get talking() { return this.text !== null; }
  /** Say this, for so long. */
  say(text, seconds) { this.text = text; this.t = 0; this.T = seconds; this.wait = 0.05 + this.rand() * 0.35; }
  hush() { this.text = null; this.quiet = 0.4 + this.rand(); }
  /** Once a frame. `chat`: talking to somebody, about nothing in particular. */
  update(dt, chat = false) {
    if (this.text === null && chat && (this.quiet -= dt) <= 0) { const c = CHAT[Math.floor(this.rand() * CHAT.length)]; this.say(c, track(c).units * UNIT + 0.4); }
    if (this.text === null) { this.mouth[0] = this.mouth[1] = 0; return this.mouth; }
    this.t += dt; mouthAt(this.text, this.t, this.T, this.mouth);
    if (this.t >= this.T) this.hush();
    return this.mouth;
  }
  /** A movement to begin now, or null. `busy`: the last one is not over. */
  hands(dt, busy) {
    if (this.text === null || busy) return null;
    const left = speakingFor(this.text, this.T) - this.t;
    if ((this.wait -= dt) > 0 || left < 0.9) return null;
    this.wait = 0.25 + this.rand() * 0.9;                                         // hands rest too
    let n = null; for (const [re, name, p] of SAID) if (!n && name !== this.last && re.test(this.text) && this.rand() < p) n = name;
    if (!n) { const list = SAY.filter((s) => s !== this.last && s !== 'say_self'); n = list[Math.floor(this.rand() * list.length)]; }
    return this.last = n;
  }
}
