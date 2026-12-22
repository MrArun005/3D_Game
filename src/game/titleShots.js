/**
 * The camera behind the title card: four slow moves round your car on its
 * street, each fading through black into the next. Pure maths, tested; main.js
 * applies it while the card is up and hands over to the chase camera behind the
 * same fade when you press ENTER.
 *
 * Offsets are the car's: ahead, right, up. Every low shot stays over the
 * carriageway, so the lens cannot end up inside a shopfront. The card's text is
 * on the LEFT, so each shot aims left of its subject and the car sits right.
 */
export const TITLE_SHOTS = [
  { s: 11, fov: 42, from: [5.2, -5.4, 0.8], to: [4.2, -6.2, 1.05], at: [1.9, 0.6, 1.15] },      // the front corner, low, clear of the headlamp beams
  { s: 11, fov: 46, from: [-9.5, 1.6, 1.5], to: [-7.6, 0.4, 1.15], at: [14, -3.4, 3.2] },         // behind it, the avenue and its signs ahead
  { s: 10, fov: 42, from: [-4.6, -6.6, 0.8], to: [-2.6, -7.2, 0.95], at: [2.4, 0, 1.2] },         // the rear corner and along the flank
  { s: 12, fov: 50, from: [-18, 2.2, 9], to: [-14, 1.2, 6], at: [12, -4, 1.6] },               // down out of the air over the street
];
/** The hour the card is seen at: neon on, colour still in the sky. */
export const TITLE_HOUR = 19.15;
const FADE = 0.7, ease = (u) => u * u * (3 - 2 * u), mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

/** { x, y, z, ax, ay, az, fov, black } at `t` seconds, for a car at x, z, yaw on ground `y`. */
export function titleShot(t, { x, z, yaw }, y = 0) {
  let left = t % TITLE_SHOTS.reduce((a, s) => a + s.s, 0), i = 0;
  while (left >= TITLE_SHOTS[i].s) left -= TITLE_SHOTS[i++].s;
  const shot = TITLE_SHOTS[i], c = Math.cos(yaw), s = Math.sin(yaw);
  const place = ([f, r, u]) => [x + c * f + s * r, y + u, z - s * f + c * r];
  const p = place(mix(shot.from, shot.to, ease(left / shot.s))), a = place(shot.at);
  const edge = Math.min(left, shot.s - left);
  return { x: p[0], y: p[1], z: p[2], ax: a[0], ay: a[1], az: a[2], fov: shot.fov, black: t < FADE ? 0 : Math.max(0, 1 - edge / FADE) };
}
