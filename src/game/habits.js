import { Quaternion, Vector3, Matrix4 } from 'three';
import { mulberry32 } from '../core/rng.js';
import { BODY_MARKS } from './bodyMarks.js';

/**
 * What people do with themselves (2026-12-22): scratch, yawn, hitch up their
 * trousers, look at a watch. Each habit is DATA, laid over whatever motion
 * capture somebody is in, through HumanFleet's hook. No clip, no download.
 *
 * A habit, written for the right hand (+Z is right, +X ahead, metres, radians):
 *   s       [shortest, longest] seconds
 *   R, L    what a hand does: one stage, or several [{ till: 0..1, ... }]
 *             at    a mark on the real skin (bodyMarks.js), or [joint, x, y, z] in the air
 *             o     moves that point; f: where the fingers point; p: where the palm faces
 *             pole  where the elbow points; rub: [x, y, z, hz] the scratching; curl: fingers, 0..1.6
 *   body    keys [u, value] over 0..1: lean (+ forwards), side (+ right), look (+ left),
 *           nod (+ up), tilt (+ right), shrug, dip (knees, metres)
 *   fit     a point in the air is for a 0.52 m arm: nearer for a shorter one
 *   clear   how far the elbow swings out on the way (radians); slow: longer getting there
 *   w       how often; walk: also done on the move; when: 'rain' | 'cold' only
 * Left-handed people do the mirror image. A `both` habit has its L made from R.
 *
 * Whether a hand really lands, goes through a chest, or bends a wrist too far
 * is measured, not looked at: node tools/sense/motion.mjs (test/habits.test.js).
 */
const IN = [-1, 0, 0];                                         // the palm towards your own front
export const HABITS = {
  scratch_crotch: { s: [2.6, 4], w: 5, clear: 0.25, R: { at: 'crotch', o: [0.022, 0.024, 0], f: [-0.35, -1, -0.3], p: IN, pole: [-0.5, -0.2, 1], rub: [0, 0.014, 0.004, 3.1], curl: 1.05 },
    body: { lean: [[0.15, 0.06], [0.85, 0.05]], dip: [[0.2, 0.025], [0.7, 0.03]], nod: [[0.15, -0.3], [0.35, -0.05]], look: [[0.35, 0], [0.5, 0.55], [0.62, 0.5], [0.76, -0.5]] } },
  hitch_trousers: { s: [2, 2.6], w: 4, clear: 0.15, both: true, R: [{ till: 0.35, at: 'waist', o: [0, -0.02, 0.02], f: [-0.3, -1, -0.3], p: IN, pole: [-0.7, -0.1, 1], curl: 1.2 }, { till: 1, at: 'waist', o: [0, 0.03, 0.02], f: [-0.25, -1, -0.35], p: IN, pole: [-0.7, 0, 1], curl: 1.3 }],
    body: { dip: [[0.3, 0.04], [0.55, 0.01], [0.7, 0.03]], nod: [[0.2, -0.3], [0.7, -0.2]], shrug: [[0.35, 0], [0.55, 0.12]], side: [[0.4, 0.05], [0.65, -0.05]] } },
  scratch_bum: { s: [2.2, 3.4], w: 4, clear: 0.55, R: { at: 'bum', f: [0.35, -1, -0.1], p: [1, 0, 0], pole: [-1, 0.1, 0.7], rub: [0, 0.018, 0.004, 3.3], curl: 1.05 },
    body: { side: [[0.2, -0.05], [0.8, -0.04]], look: [[0.3, -0.45], [0.55, 0.3]], dip: [[0.3, 0.02], [0.7, 0.02]] } },
  scratch_belly: { s: [2.2, 3.6], w: 5, R: { at: 'belly', o: [-0.012, 0, 0], f: [-0.35, -0.3, -1], p: IN, pole: [-0.3, -0.6, 1], rub: [0, 0.026, 0.014, 2.3], curl: 1.05 },
    body: { lean: [[0.2, -0.05], [0.8, -0.04]], nod: [[0.3, -0.12]] } },
  scratch_chest: { s: [1.8, 3], w: 4, clear: 0.12, walk: true, R: { at: 'chest', f: [-0.35, 0.2, -1], p: IN, pole: [-0.1, -1, 0.8], rub: [0, 0.02, 0.01, 3.4], curl: 1.1 }, body: { nod: [[0.3, 0.08]] } },
  scratch_ribs: { s: [2, 3], w: 3, slow: 1.2, R: { at: 'ribs', other: true, o: [0.066, -0.03, 0.01], f: [-0.62, 0.1, -0.8], p: [-0.8, 0, 0.62], pole: [0.2, -1, 0.7], rub: [0.012, 0.014, 0, 3.2], curl: 1 },
    body: { look: [[0.3, 0.3], [0.75, 0.2]], nod: [[0.3, -0.25], [0.75, -0.2]], side: [[0.3, -0.07], [0.8, -0.05]] } },
  sore_back: { s: [2.6, 4], w: 3, clear: 0.6, slow: 1.15, both: true, R: { at: 'loin', o: [0.014, 0, 0], f: [0.35, -0.75, -0.5], p: [1, 0, 0], pole: [-1, 0.1, 0.9], rub: [0, 0.01, 0.004, 1.3], curl: 0.9 },
    body: { lean: [[0.3, -0.2], [0.7, -0.22]], nod: [[0.35, 0.25], [0.7, 0.2]], shrug: [[0.3, 0.06], [0.7, 0.04]] } },
  rub_nape: { s: [2.2, 3.6], w: 6, slow: 1.18, walk: true, R: { at: 'nape', f: [-0.15, 0.1, -1], p: [1, 0, -0.3], pole: [0.75, 0.05, 1], rub: [0, 0.018, 0.012, 1.7], curl: 0.8 },
    body: { nod: [[0.25, -0.3], [0.75, -0.24]], tilt: [[0.3, -0.12], [0.55, 0.1]], shrug: [[0.3, 0.08], [0.8, 0.06]] } },
  scratch_head: { s: [1.8, 3.2], w: 7, slow: 1.3, walk: true, R: { at: 'crown', f: [-0.35, -0.15, -1], p: [0, -1, 0], pole: [0.5, 0.05, 1], rub: [0.016, 0, 0.014, 3.8], curl: 1.15 },
    body: { tilt: [[0.25, 0.14], [0.75, 0.1]], nod: [[0.3, -0.14], [0.8, -0.1]], look: [[0.4, 0.15], [0.7, -0.12]] } },
  scratch_back_of_head: { s: [1.8, 3], w: 5, slow: 1.18, walk: true, R: { at: 'backhead', f: [-0.1, 0.35, -0.9], p: [1, 0.1, -0.2], pole: [0.7, 0.1, 1], rub: [0, 0.02, 0.008, 3.7], curl: 1.1 }, body: { nod: [[0.25, -0.2], [0.75, -0.16]], look: [[0.5, 0.2]] } },
  scratch_ear: { s: [1.3, 2.3], w: 5, walk: true, R: { at: 'ear', f: [-0.5, 0.6, -0.6], p: [0, 0.1, -1], pole: [0.1, -0.7, 1], rub: [0.007, 0.01, 0, 4.4], curl: 0.9 }, body: { tilt: [[0.3, 0.2], [0.75, 0.17]], nod: [[0.4, -0.06]] } },
  smooth_hair: { s: [2.6, 3.2], w: 4, slow: 1.18, walk: true, R: [{ till: 0.38, at: 'brow', o: [-0.02, 0.05, 0.01], f: [-0.3, 0.8, -0.6], p: [-0.9, -0.5, 0], pole: [0.5, -0.4, 1], curl: 0.5 }, { till: 0.6, at: 'crown', f: [-0.8, 0.3, -0.5], p: [0, -1, 0], pole: [0.6, 0, 1], curl: 0.6 }, { till: 1, at: 'backhead', o: [0, 0.02, 0], f: [-0.4, 0.2, -0.9], p: [1, -0.2, -0.2], pole: [0.7, 0.1, 1], curl: 0.8 }],
    body: { nod: [[0.3, -0.1], [0.6, 0.14]] } },
  wipe_brow: { s: [2.2, 2.8], w: 4, slow: 1.18, walk: true, R: [{ till: 0.42, at: 'brow', o: [0, 0, -0.05], f: [-0.25, 0.2, -1], p: IN, pole: [0.2, -0.5, 1], curl: 0.6 }, { till: 1, at: 'brow', o: [-0.012, 0, 0.035], f: [-0.25, 0.3, -1], p: [-1, 0, -0.25], pole: [0.2, -0.4, 1], curl: 0.6 }], body: { nod: [[0.3, -0.14], [0.7, 0]] } },
  rub_eyes: { s: [2, 3.2], w: 4, both: true, R: { at: 'eye', f: [-0.4, 0.8, -0.35], p: [-1, -0.35, 0], pole: [0.1, -1, 0.7], rub: [0, 0.007, 0.009, 2.6], curl: 0.7 }, body: { nod: [[0.25, -0.26], [0.8, -0.2]], lean: [[0.3, 0.05]] } },
  scratch_nose: { s: [1.1, 1.9], w: 7, walk: true, R: { at: 'nose', f: [-0.5, 0.75, -0.45], p: [-0.85, -0.5, 0], pole: [0, -1, 0.6], rub: [0, 0.006, 0.009, 4.2], curl: 0.4 }, body: { nod: [[0.4, -0.1]] } },
  stroke_chin: { s: [2.6, 4.6], w: 5, R: { at: 'chin', f: [-0.6, 0.6, -0.4], p: [-0.85, -0.45, 0.1], pole: [0.1, -1, 0.35], rub: [0.004, 0.014, 0, 1.1], curl: 0.9 }, body: { nod: [[0.25, 0.08], [0.8, 0.06]], tilt: [[0.3, 0.09], [0.7, -0.05]], look: [[0.35, 0.22], [0.75, 0.1]] } },
  cough: { s: [2.4, 3], w: 4, walk: true, R: { at: 'mouth', o: [0.002, -0.01, 0], f: [-0.35, 0.55, -0.75], p: [-0.9, -0.2, 0], pole: [0.1, -1, 0.7], curl: 1.4 },
    body: { lean: [[0.3, 0.02], [0.4, 0.1], [0.48, 0.05], [0.58, 0.12], [0.66, 0.05], [0.74, 0.08], [0.86, 0.02]], nod: [[0.3, 0], [0.4, -0.16], [0.48, -0.06], [0.58, -0.17], [0.66, -0.06], [0.74, -0.1]], shrug: [[0.4, 0.08], [0.48, 0.03], [0.58, 0.09], [0.74, 0.05]] } },
  sneeze: { s: [2, 2.6], w: 2, slow: 1.18, walk: true, R: { at: [3, 0.2, 0.17, -0.17], f: [0.1, 0.35, -1], p: IN, pole: [1, 0.25, 0.25], curl: 0.7 },
    body: { nod: [[0.2, 0.3], [0.38, 0.38], [0.48, -0.45], [0.68, -0.3]], lean: [[0.38, -0.12], [0.48, 0.3], [0.68, 0.14]], shrug: [[0.38, 0.12], [0.48, 0.05]], dip: [[0.38, 0], [0.48, 0.04]], look: [[0.38, 0], [0.48, 0.25], [0.7, 0.15]] } },
  yawn: { s: [3.2, 4.6], w: 6, walk: true, R: { at: 'mouth', o: [0.006, 0, 0], f: [-0.2, 0.45, -0.9], p: IN, pole: [0.1, -0.9, 0.8], curl: 0.25 },
    body: { nod: [[0.3, 0.2], [0.6, 0.3], [0.82, 0.02]], lean: [[0.35, -0.08], [0.65, -0.1]], shrug: [[0.35, 0.14], [0.6, 0.17], [0.8, -0.03]] } },
  stretch: { s: [3.8, 5], w: 4, clear: 0.8, slow: 1.45, both: true, R: { at: [5, -0.02, 0.62, 0.07], f: [0, 1, -0.2], p: [0.9, 0, -0.5], pole: [0, 0.1, 1], curl: 0.8 },
    body: { lean: [[0.3, -0.1], [0.7, -0.14]], nod: [[0.35, 0.3], [0.7, 0.26]], shrug: [[0.3, 0.2], [0.7, 0.24]], side: [[0.35, 0], [0.5, 0.12], [0.7, -0.12]] } },
  crack_neck: { s: [2, 2.8], w: 5, walk: true, body: { tilt: [[0.22, 0.42], [0.34, 0.5], [0.62, -0.42], [0.74, -0.5]], shrug: [[0.2, -0.05], [0.7, -0.05]], nod: [[0.45, -0.18]] } },
  roll_shoulders: { s: [2, 2.8], w: 5, body: { shrug: [[0.2, 0.2], [0.4, -0.05], [0.58, 0.2], [0.8, -0.05]], lean: [[0.2, 0.05], [0.4, -0.07], [0.58, 0.05], [0.8, -0.05]] } },
  check_watch: { s: [1.5, 2.3], w: 6, walk: true, L: { at: [3, 0.36, -0.02, 0.03], f: [0.1, 0.05, 1], p: [0.35, -1, 0], pole: [-0.1, -0.6, -1], curl: 0.5 }, body: { nod: [[0.28, -0.42], [0.72, -0.42]], look: [[0.3, 0.1], [0.72, 0.1]] } },
  rub_hands: { s: [2, 3.4], w: 3, both: true, when: 'cold', R: { at: [3, 0.41, 0.0, 0.012], f: [0.85, 0.45, -0.1], p: [0, 0, -1], pole: [-0.5, -1, 0.9], rub: [0.028, 0.012, 0, 2.6], curl: 0.1 }, body: { shrug: [[0.25, 0.13], [0.8, 0.12]], lean: [[0.3, 0.05], [0.8, 0.04]] } },
  shrug: { s: [1.3, 1.8], w: 3, both: true, R: { at: [3, 0.34, -0.02, 0.4], f: [0.75, 0.1, 0.65], p: [0, 1, 0], pole: [-0.7, -1, 0.3], curl: 0.3 }, body: { shrug: [[0.35, 0.25], [0.65, 0.25]], tilt: [[0.4, 0.13], [0.65, 0.12]] } },
  facepalm: { s: [2, 3.2], w: 2, R: { at: 'brow', o: [0.004, 0, 0], f: [-0.35, 1, -0.35], p: IN, pole: [0.2, -1, 0.6], curl: 0.5 }, body: { nod: [[0.25, -0.34], [0.8, -0.32]], lean: [[0.3, 0.06]], look: [[0.4, 0.1], [0.52, -0.1], [0.64, 0.08]] } },
  scratch_thigh: { s: [1.8, 2.8], w: 3, clear: 0.2, R: { at: 'thigh', o: [0, 0.06, 0.02], f: [-0.2, -1, -0.1], p: IN, pole: [-1, 0, 0.6], rub: [0, 0.022, 0.004, 3.2], curl: 1.05 }, body: { side: [[0.25, 0.09], [0.8, 0.08]], lean: [[0.25, 0.09], [0.8, 0.08]], nod: [[0.3, -0.2]] } },
  smell_armpit: { s: [1.8, 2.4], w: 1, slow: 1.35, R: { at: [5, 0, 0.3, 0.3], f: [-0.2, 1, -0.3], p: [1, 0, -0.2], pole: [0.3, 0.2, 1], curl: 0.6 }, body: { look: [[0.3, -0.75], [0.65, -0.75]], nod: [[0.3, -0.35], [0.6, -0.4], [0.72, 0.1]], side: [[0.3, 0.05], [0.6, 0.06]] } },
  hands_on_hips: { s: [5, 9], w: 4, clear: 0.3, both: true, R: { at: 'hipside', o: [0.03, 0, -0.01], f: [0.5, -0.7, -0.45], p: [0, -0.1, -1], pole: [-0.4, 0.05, 1], curl: 1 }, body: { lean: [[0.2, -0.04], [0.9, -0.04]], look: [[0.25, 0], [0.4, 0.4], [0.7, -0.35]] } },
  look_up: { s: [2.4, 4], w: 3, when: 'rain', body: { nod: [[0.25, 0.5], [0.75, 0.46]], look: [[0.4, 0.25], [0.7, -0.2]] } },
  /* Said with the hands (game/roadRage.js). Weight 0: nobody does these for no reason. */
  point_at_you: { s: [1.7, 2.2], w: 0, walk: true, R: { at: [3, 0.52, 0.12, 0.1], f: [1, 0.06, -0.12], p: [0, -0.6, -1], pole: [-0.3, -1, 0.6], rub: [0.045, 0.012, 0, 2.3], curl: 0.35 }, body: { lean: [[0.3, 0.12], [0.75, 0.1]], nod: [[0.3, -0.06]] } },
  arms_wide: { s: [1.7, 2.3], w: 0, walk: true, both: true, R: { at: [3, 0.34, 0.02, 0.5], f: [0.7, 0.25, 0.7], p: [-0.2, 1, 0], pole: [-0.6, -1, 0.5], curl: 0.2 }, body: { shrug: [[0.35, 0.16], [0.7, 0.14]], nod: [[0.35, 0.12], [0.7, 0.08]], lean: [[0.35, -0.06], [0.7, -0.03]] } },
  point_down: { s: [1.8, 2.4], w: 0, R: { at: [3, 0.42, -0.22, 0.26], f: [0.75, -0.65, 0.05], p: [-0.3, -0.5, -0.8], pole: [-0.6, -0.4, 1], rub: [0.03, -0.03, 0, 1.9], curl: 0.35 }, body: { nod: [[0.25, -0.35], [0.7, -0.3]], lean: [[0.3, 0.12], [0.75, 0.1]] } },
  shake_fist: { s: [1.7, 2.3], w: 0, slow: 1.1, walk: true, R: { at: [3, 0.34, 0.3, 0.26], f: [0.1, 1, -0.1], p: [-0.5, 0, -0.9], pole: [-0.1, -1, 0.7], rub: [0.05, 0.02, 0, 2.5], curl: 1.5 }, body: { lean: [[0.3, 0.1], [0.75, 0.08]] } },
  are_you_mad: { s: [1.9, 2.5], w: 0, slow: 1.1, R: { at: [5, 0.06, 0.1, 0.17], f: [-0.45, 0.7, -0.5], p: [-0.1, 0, -1], pole: [0.1, -0.8, 1], rub: [0.018, 0.018, 0, 1.7], curl: 0.8 }, body: { nod: [[0.3, 0.08]], lean: [[0.3, 0.07], [0.75, 0.06]], tilt: [[0.35, 0.1]] } },
  calm_down: { s: [2, 2.8], w: 0, walk: true, both: true, R: { at: [3, 0.42, -0.1, 0.2], f: [0.95, 0.3, 0], p: [0.25, -1, 0], pole: [-0.5, -1, 0.7], rub: [0, 0.03, 0, 1.2], curl: 0.15 }, body: { nod: [[0.3, -0.08], [0.6, 0.02]] } },
  wave_off: { s: [1.3, 1.7], w: 0, walk: true, R: { at: [3, 0.4, 0.12, 0.34], f: [0.6, 0.4, 0.6], p: [0.4, -1, 0], pole: [-0.4, -1, 0.7], rub: [0.05, 0.03, 0.05, 1.8], curl: 0.3 }, body: { look: [[0.5, 0.35]], nod: [[0.4, -0.1]] } },
  /* The street's small scenes (game/streetActs.js). */
  handshake: { fit: true, s: [2, 2.5], w: 0, R: { at: [3, 0.42, -0.14, 0.02], f: [1, 0, -0.1], p: [0, 0, -1], pole: [-0.6, -1, 0.4], rub: [0, 0.022, 0, 1.6], curl: 0.6 }, body: { nod: [[0.3, -0.1], [0.45, 0.02], [0.6, -0.08]], lean: [[0.3, 0.1], [0.75, 0.08]] } },
  hug: { fit: true, s: [2.4, 3], w: 0, both: true, R: { at: [3, 0.36, 0.06, 0.15], f: [0.75, 0.2, -0.6], p: [-0.5, 0, -0.85], pole: [-0.2, -0.5, 1], curl: 0.4 }, body: { lean: [[0.35, 0.14], [0.75, 0.12]], look: [[0.35, 0.35], [0.75, 0.3]], tilt: [[0.35, 0.08], [0.75, 0.08]] } },
  take_photo: { fit: true, s: [3, 4.2], w: 0, slow: 1.1, both: true, R: { at: [3, 0.32, 0.24, 0.07], f: [0.15, 1, -0.25], p: [0, 0, -1], pole: [-0.2, -1, 0.6], curl: 0.9 }, body: { nod: [[0.3, 0.06], [0.75, 0.04]], lean: [[0.3, -0.05], [0.75, -0.05]] } },
  /* Hands that go with words (game/speech.js picks): low, elbows by the ribs, wrists straight, palms half up, and the two never in step. */
  say_open: { fit: true, s: [2.4, 3.3], w: 0, walk: true, R: [{ till: 0.5, at: [3, 0.295, -0.1, 0.21], f: [0.9, 0.2, -0.25], p: [0, 0.75, -0.65], pole: [-0.8, -1, 0.45], rub: [0.01, 0.014, 0, 1.2], curl: 0.45 }, { till: 1, at: [3, 0.325, -0.07, 0.3], f: [0.9, 0.15, 0.2], p: [-0.1, 0.95, -0.3], pole: [-0.8, -1, 0.45], rub: [0.01, 0.012, 0, 1.1], curl: 0.3 }], body: { tilt: [[0.35, 0.06], [0.75, 0.04]], nod: [[0.4, 0.05], [0.6, -0.04]] } },
  say_both: { fit: true, s: [2.7, 3.4], w: 0, walk: true, R: [{ till: 0.55, at: [3, 0.285, -0.11, 0.21], f: [0.9, 0.2, -0.1], p: [0, 0.75, -0.65], pole: [-0.8, -1, 0.5], rub: [0.008, 0.014, 0, 1.3], curl: 0.45 }, { till: 1, at: [3, 0.305, -0.08, 0.31], f: [0.85, 0.15, 0.3], p: [-0.1, 0.95, -0.2], pole: [-0.8, -1, 0.5], curl: 0.3 }],
    L: [{ till: 0.45, flip: true, at: [3, 0.255, -0.14, 0.2], f: [0.9, 0.15, -0.15], p: [0, 0.7, -0.7], pole: [-0.8, -1, 0.5], rub: [0.008, 0.01, 0, 1.1], curl: 0.5 }, { till: 1, flip: true, at: [3, 0.275, -0.11, 0.29], f: [0.85, 0.1, 0.25], p: [-0.1, 0.95, -0.3], pole: [-0.8, -1, 0.5], curl: 0.35 }], body: { shrug: [[0.4, 0], [0.62, 0.07], [0.8, 0.04]], tilt: [[0.6, 0.06]] } },
  say_beat: { fit: true, s: [2, 2.9], w: 0, walk: true, R: { at: [3, 0.315, -0.06, 0.18], f: [0.95, 0.25, -0.1], p: [0, 0.15, -1], pole: [-0.8, -1, 0.5], rub: [0.012, 0.028, 0, 1.7], curl: 0.55 }, body: { nod: [[0.3, -0.06], [0.45, 0.02], [0.6, -0.07], [0.75, 0]], lean: [[0.35, 0.04], [0.7, 0.03]] } },
  say_low: { fit: true, s: [1.7, 2.4], w: 0, walk: true, R: { at: [3, 0.215, -0.21, 0.28], f: [0.8, -0.3, 0.15], p: [0.1, 0.6, -0.8], pole: [-0.9, -0.7, 0.5], rub: [0.006, 0.012, 0.006, 1], curl: 0.45 }, body: { look: [[0.35, 0.09], [0.7, -0.05]] } },
  say_weigh: { fit: true, s: [3.1, 3.7], w: 0, R: [{ till: 0.5, at: [3, 0.285, -0.06, 0.23], f: [0.9, 0.2, -0.1], p: [0, 0.95, -0.35], pole: [-0.8, -1, 0.5], curl: 0.4 }, { till: 1, at: [3, 0.275, -0.16, 0.24], f: [0.9, 0.05, -0.1], p: [0, 0.95, -0.35], pole: [-0.8, -1, 0.5], curl: 0.45 }],
    L: [{ till: 0.48, flip: true, at: [3, 0.265, -0.16, 0.23], f: [0.9, 0.05, -0.1], p: [0, 0.95, -0.35], pole: [-0.8, -1, 0.5], curl: 0.45 }, { till: 1, flip: true, at: [3, 0.285, -0.06, 0.24], f: [0.9, 0.2, -0.1], p: [0, 0.95, -0.35], pole: [-0.8, -1, 0.5], curl: 0.4 }], body: { tilt: [[0.35, 0.08], [0.7, -0.08]], side: [[0.35, 0.02], [0.7, -0.02]] } },
  say_out: { fit: true, s: [1.9, 2.7], w: 0, walk: true, R: { at: [3, 0.305, -0.02, 0.41], f: [0.8, 0.15, 0.6], p: [-0.3, 0.7, -0.6], pole: [-0.8, -1, 0.4], rub: [0.012, 0.01, 0.012, 1], curl: 0.3 }, body: { look: [[0.3, -0.22], [0.55, -0.18], [0.75, 0]], nod: [[0.35, 0.05]] } },
  say_self: { fit: true, slow: 1.25, s: [3, 3.6], w: 0, walk: true, R: [{ till: 0.55, at: 'chest', o: [0.014, -0.02, -0.01], f: [-0.3, 0.3, -1], p: IN, pole: [-0.3, -1, 0.8], curl: 0.45 }, { till: 1, at: [3, 0.285, -0.08, 0.25], f: [0.9, 0.15, 0], p: [-0.1, 0.9, -0.4], pole: [-0.8, -1, 0.5], curl: 0.35 }], body: { nod: [[0.3, -0.05], [0.6, 0.04]], tilt: [[0.35, -0.05]] } },
};
export const HABIT_NAMES = Object.keys(HABITS);
/** A phone at the ear or folded arms: the clip needs its hands. */
export const handsFree = (clip) => !/phone|folded/.test(clip);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Starts and ends with no speed and no jolt, the way an arm does. */
const ease = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** An arm up, an arm down, seconds: longer to the head than to the belt. */
export const RISE = 0.66, FALL = 0.66, HIGH = 1.35;
const ARM_M = 0.52;                                             // the arm `fit` movements were written for: shoulder to wrist, metres
const LIFT = 0.09;                                              // how far off the skin a hand comes in and leaves, metres
const high = (g) => { g = Array.isArray(g) ? g[0] : g; return !!g && (typeof g.at === 'string' ? BODY_MARKS.marcus[g.at][0] >= 4 : g.at[0] >= 4 || g.at[2] > 0.1); };

/** A body channel at `u`: from 0 through its keys back to 0. */
export function channel(keys, u) {
  if (!keys) return 0;
  let a = 0, v = 0;
  for (const [b, w] of keys) { if (u < b) return v + (w - v) * ease((u - a) / (b - a)); a = b; v = w; }
  return v * (1 - ease((u - a) / (1 - a)));
}

/** a towards b by w, the way round b's sign says (three's slerp always takes the shorter). */
function turn(a, b, w) {
  const d = clamp(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w, -0.9999, 0.9999), o = Math.acos(d), n = Math.sin(o);
  const p = Math.abs(d) > 0.999 && d > 0 ? 1 - w : Math.sin((1 - w) * o) / n, r = Math.abs(d) > 0.999 && d > 0 ? w : Math.sin(w * o) / n;
  return a.set(a.x * p + b.x * r, a.y * p + b.y * r, a.z * p + b.z * r, a.w * p + b.w * r).normalize();
}

const mirrored = (g) => (Array.isArray(g) ? g.map(mirrored) : { ...g, flip: !g.flip });
/** The two hands of a habit as lists of stages, for a right- or left-handed person. [left, right] */
const PLANS = new Map();
function plan(name, lefty) {
  const key = name + lefty; let p = PLANS.get(key);
  if (p) return p;
  const H = HABITS[name], list = (g) => (g ? (Array.isArray(g) ? g : [g]) : null);
  let L = H.both ? mirrored(H.R) : H.L ?? null, R = H.R ?? null;
  if (lefty) [L, R] = [R && mirrored(R), L && mirrored(L)];
  PLANS.set(key, p = [list(L), list(R)]);
  return p;
}

const q0 = new Quaternion(), q1 = new Quaternion(), q2 = new Quaternion(), M = new Matrix4();
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const G = Array.from({ length: 6 }, () => new Quaternion()), P = Array.from({ length: 6 }, () => new Vector3()), GT = new Quaternion(), PT = new Vector3();
const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), pole = new Vector3(), pole2 = new Vector3(), goal = new Vector3(), goal2 = new Vector3(), palm = new Quaternion(), palm2 = new Quaternion();
const sh = new Vector3(), elbow = new Vector3(), up = new Vector3(), fore = new Vector3(), out = new Vector3(), Gs = new Quaternion(), Ga = new Quaternion(), Gf = new Quaternion(), tip = new Vector3();

export class Habits {
  /** `who`: a fleet variant (name, offsets). Same seed, same nerves. */
  constructor(who, seed = 1) {
    this.who = who; this.marks = BODY_MARKS[who.name] ?? BODY_MARKS.marcus;
    this.rand = mulberry32((seed * 7841 + 13) | 0);
    this.lefty = this.rand() < 0.11;
    this.name = null; this.last = null; this.t = 0; this.T = 1; this.k = 0; this.over = false;
    this.wait = 1 + this.rand() * 8;
    this.twist = 0; this.rise = RISE; this.fall = FALL; this.seen = 0;
    this.way = Array.from({ length: 6 }, () => new Quaternion());      // the turn each arm joint was on its way to, last frame
    this.touch = [new Vector3(), new Vector3()];               // where each hand is meant to land, body frame: for tools and tests
    this.hook = (q, h) => this.apply(q, h);
  }

  get busy() { return this.name !== null; }

  start(name) {
    const H = HABITS[name]; if (!H) return 0;
    this.name = this.last = name; this.t = 0; this.k = 1; this.over = false;
    const far = (high(H.R ?? H.L) ? HIGH : 1) * (H.slow ?? 1); this.rise = RISE * far; this.fall = FALL * far; this.seen = 0; this.face = high(H.R ?? H.L) && name !== 'stretch' ? 0.8 : 0;
    this.T = Math.max(H.s[0] + (H.s[1] - H.s[0]) * this.rand(), H.R || H.L ? this.rise + this.fall + 0.55 : 0); this.pace = 0.9 + this.rand() * 0.2; this.off = this.rand();
    return this.T;
  }
  /** Something else came up: the hand comes away from wherever it is. */
  stop() { this.over = true; }
  /** At once, for a teleport or somebody new in this body. */
  clear() { this.name = null; this.wait = 1 + this.rand() * 8; }

  /**
   * Once a frame. `can`: nothing else has the arms; `moving`: walking; `env` { rain, cold }.
   * True while there is something for the hook to add.
   */
  update(dt, can, moving = false, env = null) {
    if (this.name) {
      this.t += dt;
      if (!can || (moving && !HABITS[this.name].walk)) this.over = true;
      if (this.over) this.k -= dt / 0.28;
      if (this.t >= this.T || this.k <= 0) { this.name = null; this.wait = moving ? 9 + this.rand() * 24 : 3 + this.rand() * 7; }
      return this.name !== null;
    }
    if (can && (this.wait -= dt) <= 0) this.start(this.pick(moving, env));
    return this.name !== null;
  }

  /** What to do next: by weight, what fits, never the same twice running. */
  pick(moving = false, env = null) {
    const fits = (n) => { const H = HABITS[n]; return n !== this.last && (!moving || H.walk) && (!H.when || !!env?.[H.when]); };
    let sum = 0; for (const n of HABIT_NAMES) if (fits(n)) sum += HABITS[n].w;
    let r = this.rand() * sum; for (const n of HABIT_NAMES) if (fits(n) && (r -= HABITS[n].w) <= 0) return n;
    return 'scratch_head';
  }

  /** The fleet's hook: 24 local quaternions and the hips in metres, after the clips, before skinning. */
  apply(q, h) {
    if (!this.name) return;
    const H = HABITS[this.name], B = H.body ?? {}, u = clamp(this.t / this.T, 0, 1), m = this.lefty ? -1 : 1, k = ease(this.k), off = this.who.offsets;
    const ch = (c) => channel(B[c], u) * k;
    const at = (j, o) => o.fromArray(q, j * 4), put = (j, o) => o.normalize().toArray(q, j * 4);
    const lean = ch('lean'), side = ch('side') * m, look = ch('look') * m, nod = ch('nod'), tilt = ch('tilt') * m, shrug = ch('shrug'), dip = ch('dip');

    /* the body first: the hands find it where it has gone */
    if (dip > 1e-4) {                                          // both knees give, the feet stay where they are
      const H0 = at(0, G[0]);
      for (const j of [14, 18]) {
        const Gt = G[1].copy(H0).multiply(at(j, q0)), Gk = G[2].copy(Gt).multiply(at(j + 1, q0)), Gt2 = G[3].copy(Gk).multiply(at(j + 2, q0));
        const thigh = P[1].fromArray(off[j + 1]).applyQuaternion(Gt), foot = P[2].fromArray(off[j + 2]).applyQuaternion(Gk).add(thigh), want = P[3].copy(foot); want.y += dip;   // from the hip, which goes down
        const a = thigh.length(), b = P[4].subVectors(foot, thigh).length(), D0 = foot.length(), D1 = want.length(), bend = (D) => Math.acos(clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1));
        const more = bend(D0) - bend(D1);                      // how much further the knee closes
        const axis = v0.set(0, 0, 1).applyQuaternion(Gt);
        const shin = P[4].applyQuaternion(q1.setFromAxisAngle(axis, -more)), now = P[5].copy(thigh).add(shin);
        q2.setFromUnitVectors(now.normalize(), want.normalize());
        const Kw = G[4].copy(q2).multiply(q1).multiply(Gk), Tw = G[5].copy(q2).multiply(Gt);
        put(j, q0.copy(H0).invert().multiply(Tw)); put(j + 1, q0.copy(Tw).invert().multiply(Kw)); put(j + 2, q0.copy(Kw).invert().multiply(Gt2));
      }
      h[1] -= dip;
    }
    if (lean || side) for (const j of [1, 2, 3]) put(j, at(j, q0).premultiply(q1.setFromAxisAngle(Z, -lean / 3)).premultiply(q1.setFromAxisAngle(X, side / 3)));
    const square = this.face * ease(this.t / this.rise) * ease((this.T - this.t) / this.fall) * k;      // a hand going to the face: the face comes round to it
    if (square > 0.001) for (const j of [4, 5]) put(j, at(j, q0).slerp(q1.identity(), square));
    if (look || nod || tilt) for (const [j, w] of [[4, 0.4], [5, 0.6]]) put(j, at(j, q0).multiply(q1.setFromAxisAngle(Y, look * w)).multiply(q1.setFromAxisAngle(Z, nod * w)).multiply(q1.setFromAxisAngle(X, tilt * w)));
    if (shrug) { put(6, at(6, q0).premultiply(q1.setFromAxisAngle(X, shrug))); put(10, at(10, q0).premultiply(q1.setFromAxisAngle(X, -shrug))); }

    const [L, R] = plan(this.name, this.lefty);
    if (!L && !R) return;
    G[0].copy(at(0, q0)); P[0].fromArray(h);
    for (let j = 1; j < 6; j++) { P[j].fromArray(off[j]).applyQuaternion(G[j - 1]).add(P[j - 1]); G[j].copy(G[j - 1]).multiply(at(j, q0)); }
    if (L) this.#hand(q, L, -1, u, k); if (R) this.#hand(q, R, 1, u, k);
  }

  /** Where stage `g` wants the finger pads (`goal`), the hand (`palm`) and the elbow (`pole`), body frame. */
  #aim(g, q, s, goal, palm, pole, curl) {
    const f = g.flip ? -1 : 1, mark = typeof g.at === 'string' ? this.marks[g.at] : g.at, j = mark[0];
    let GJ, PJ;
    if (j < 6) { GJ = G[j]; PJ = P[j]; } else {                // a thigh, on this hand's own side
      const t = s > 0 ? 18 : 14; PJ = PT.fromArray(this.who.offsets[t]).applyQuaternion(G[0]).add(P[0]); GJ = GT.copy(G[0]).multiply(q0.fromArray(q, t * 4));
    }
    const z = typeof g.at === 'string' ? (g.other ? -s : s) : f;       // a mark is on this hand's side, or the other
    const fit = HABITS[this.name].fit ? (Math.abs(this.who.offsets[8][2]) + Math.abs(this.who.offsets[9][2])) / ARM_M : 1;      // a short arm reaches less far, not straighter
    goal.set(mark[1] * fit, mark[2], mark[3] * z);
    if (g.o) goal.add(v0.set(g.o[0], g.o[1], g.o[2] * f));
    if (mark.length > 4) goal.add(v0.set(mark[4], mark[5], mark[6] * z).multiplyScalar(0.004));
    goal.applyQuaternion(GJ).add(PJ);
    /* the hand: fingers along f, palm to p, square to each other */
    const F = v0.set(g.f[0], g.f[1], g.f[2] * f).normalize(), N = v1.set(g.p[0], g.p[1], g.p[2] * f);
    N.addScaledVector(F, -N.dot(F)).normalize().negate();
    const Zs = v2.copy(F).multiplyScalar(s);
    palm.setFromRotationMatrix(M.makeBasis(out.crossVectors(N, Zs), N, Zs)); palm.premultiply(GJ);
    pole.set(g.pole[0], g.pole[1], g.pole[2] * f).applyQuaternion(G[3]);
    return g.curl ?? curl;
  }

  #hand(q, stages, s, u, k) {
    const J = s > 0 ? 10 : 6, off = this.who.offsets, T = this.T, t = this.t;
    /* the shoulder goes first, the hand last, up and down */
    const w = (lag) => ease((t - lag) / this.rise) * ease((T - t - (0.1 - lag)) / this.fall) * k, wa = w(0), wf = w(0.05), wh = w(0.09);
    if (wa <= 0 && wh <= 0) return;
    let i = 0; while (i < stages.length - 1 && u > stages[i].till) i++;
    const g = stages[i];
    let curl = this.#aim(g, q, s, goal, palm, pole, 0.4);
    if (i > 0) {                                               // over from the stage before
      const x = ease((u - stages[i - 1].till) * T / Math.min(0.45, ((i < stages.length - 1 ? g.till : 1) - stages[i - 1].till) * T));
      if (x < 1) { const c = this.#aim(stages[i - 1], q, s, goal2, palm2, pole2, 0.4); goal.lerpVectors(goal2, goal, x); palm.copy(palm2.slerp(palm, x)); pole.lerpVectors(pole2, pole, x); curl = c + (curl - c) * x; }
    }
    this.touch[s > 0 ? 1 : 0].copy(goal);
    if (g.rub) {                                               // in bursts, a little uneven, only once it has landed
      const a = (t * this.pace + this.off) * g.rub[3] * Math.PI * 2 + (g.flip ? Math.PI : 0), on = ease((t - this.rise) / 0.25) * ease((T - t - this.fall) / 0.25) * (0.62 + 0.38 * Math.sin(t * 2.9 + this.off * 6)), r = Math.sin(a) * on;
      goal.add(v0.set(g.rub[0] * r, g.rub[1] * r, g.rub[2] * Math.cos(a) * on * (g.flip ? -1 : 1)).applyQuaternion(G[3]));
      curl += 0.22 * Math.sin(a + 0.6) * on;
    }
    /* it comes down onto the skin and lifts off it: never slides in from the side */
    const down = ease((t - 0.35 * this.rise) / (0.65 * this.rise)) * ease((T - t - 0.1 - 0.5 * this.fall) / (0.5 * this.fall));
    goal.addScaledVector(v0.set(0, 1, 0).applyQuaternion(palm), LIFT * (1 - down));
    /* the wrist: back from the finger pads along the hand, fingers curled as they are */
    const c = curl * 0.62, pad = this.marks.pad, n = clamp(curl / 0.4, 0, 3.999), i0 = Math.floor(n) * 3, fr = n - Math.floor(n), of = (o) => pad[i0 + o] + (pad[i0 + 3 + o] - pad[i0 + o]) * fr;
    tip.set(of(0), of(1), of(2) * s).applyQuaternion(palm);
    goal.sub(tip);
    const at = (j, o) => o.fromArray(q, j * 4);
    Gs.copy(G[3]).multiply(at(J, q0));
    sh.fromArray(off[J]).applyQuaternion(G[3]).add(P[3]).add(v0.fromArray(off[J + 1]).applyQuaternion(Gs));
    const a = Math.abs(off[J + 2][2]), b = Math.abs(off[J + 3][2]);
    up.subVectors(goal, sh); const D = clamp(up.length(), Math.abs(a - b) + 0.02, (a + b) * 0.996); up.normalize();
    out.copy(pole).addScaledVector(up, -pole.dot(up)).normalize();       // the way the elbow sticks out
    const x = (a * a - b * b + D * D) / (2 * D), hgt = Math.sqrt(Math.max(0, a * a - x * x));
    elbow.copy(sh).addScaledVector(up, x).addScaledVector(out, hgt);
    goal.copy(sh).addScaledVector(up, D);
    up.subVectors(elbow, sh).normalize(); fore.subVectors(goal, elbow).normalize();
    /* an elbow is a hinge: both bones share its axis (rest: Y, closing towards +X) */
    const hinge = v1.crossVectors(up, fore).normalize().multiplyScalar(s);
    const bone = (dir, o) => { const zz = v2.copy(dir).multiplyScalar(s); return o.setFromRotationMatrix(M.makeBasis(v0.crossVectors(hinge, zz), hinge, zz)); };
    bone(up, Ga); bone(fore, Gf);
    /* turning the palm over is the forearm's work: it takes under half here, humanSkeleton.js spreads the rest */
    q0.copy(Gf).invert().multiply(palm);
    const mid = 1.1, tw = 2 * Math.atan2(q0.z, q0.w) - mid;            // an arm turns about 20 deg one way from palm-down and 150 the other: cut the circle opposite the middle of that (the same sign on both arms: a mirror leaves turns about Z alone)
    this.twist = mid + tw - Math.PI * 2 * Math.round(tw / (Math.PI * 2));
    Gf.multiply(q1.setFromAxisAngle(Z, this.twist * 0.42));
    const bit = s > 0 ? 2 : 1, clear = HABITS[this.name].clear ?? 0;
    /* From the clip's arm to this one, always round the same side: an arm going
       right up is half a turn from hanging, and "the shorter way" flipped mid-air. */
    const lay = (parent, world, i, w) => {
      const was = this.way[i + (s > 0 ? 3 : 0)], j = J + 1 + i;
      q2.copy(parent).invert().multiply(world); at(j, q0);
      /* Hanging to overhead is half a turn: both ways round are as short, and one of
         them goes up behind the back. Take the one that passes the side. */
      const far = i === 0 && !(this.seen & bit) && Math.abs(q0.dot(q2)) < 0.4;
      if (far) { const via = (k) => { turn(q1.copy(q0), k < 0 ? palm2.set(-q2.x, -q2.y, -q2.z, -q2.w) : q2, 0.5); v0.set(0, 0, s).applyQuaternion(q1); return v0.z * s + v0.x * 0.5; }; if (via(-1) > via(1)) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); }
      else if ((this.seen & bit ? was : q0).dot(q2) < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
      was.copy(q2); turn(q0, q2, w);
      if (i === 0 && clear) q0.premultiply(q2.setFromAxisAngle(X, -s * clear * 4 * w * (1 - w)));      // out from the hip on its way past it
      q0.toArray(q, j * 4);
    };
    lay(Gs, Ga, 0, wa); lay(Ga, Gf, 1, wf); lay(Gf, palm, 2, wh); this.seen |= bit;
    const o = (s > 0 ? 23 : 22) * 4, now = 2 * Math.atan2(q[o] * s, q[o + 3]), ang = (now + (c - now) * wh) / 2;
    q[o] = Math.sin(ang) * s; q[o + 1] = q[o + 2] = 0; q[o + 3] = Math.cos(ang);
  }
}
