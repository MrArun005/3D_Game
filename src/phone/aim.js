/**
 * Help with aiming for a thumb on glass (2026-12-22). A mouse needs none and
 * gets none. Three gentle things, all pure:
 *   nearest()  who is in front of the sights: officers, boards, the clerk. Never a bystander.
 *   pull()     the view leans to him while you aim or fire: quickly in the first
 *              moment after AIM, then just enough to stay on somebody who walks
 *   drag()     your own turning gets finer as the sights pass over him
 */
export const AIM = {
  cone: 0.16,        // rad: who counts at all in the first moment
  hold: 0.085,       // rad: ...and after it
  snapS: 0.35,       // s: how long that moment is
  snapRate: 9, holdRate: 2.6,       // 1/s
  slow: 0.55, slowIn: 0.05,         // turning speed on a target; from this angle in
  reach: 90,         // m
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Officers, range boards and the clerk at the till. Never somebody on the street, on a train or shopping (robbery.js tags shoppers 'clerk' too), nor a car. */
const NEVER = new Set(['person', 'rail', 'car', 'police']);
export const fair = (t) => !t.head && !NEVER.has(t.kind) && !(t.kind === 'clerk' && t.ref && t.ref.role !== 'clerk');

/** The target nearest to the line of sight, as { yaw, up, off, d } in radians still to turn, or null. */
export function nearest(targets, ox, oy, oz, dir, maxOff = AIM.cone, reach = AIM.reach) {
  const yaw0 = Math.atan2(-dir.z, dir.x), up0 = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  let best = null;
  for (const t of targets) {
    if (!fair(t)) continue;
    const dx = t.x - ox, dy = (t.y ?? 0.9) - oy, dz = t.z - oz, d = Math.hypot(dx, dy, dz);
    if (d < 1 || d > reach) continue;
    const yaw = wrap(Math.atan2(-dz, dx) - yaw0), up = Math.asin(dy / d) - up0, off = Math.hypot(yaw, up);
    if (off < maxOff && (!best || off < best.off)) best = { yaw, up, off, d };
  }
  return best;
}

/** What to add to the view this frame, [yaw, up]. `since`: s since AIM or FIRE went down; `turning`: the thumb is moving the view. */
export function pull(t, since, turning, dt) {
  if (!t) return [0, 0];
  const first = since < AIM.snapS;
  if (!first && t.off > AIM.hold) return [0, 0];
  const k = 1 - Math.exp(-dt * (first ? AIM.snapRate : AIM.holdRate) * (turning ? 0.25 : 1));
  return [t.yaw * k, t.up * k];
}

/** 1 away from anybody, down to AIM.slow with the sights on one. */
export const drag = (t) => (t ? AIM.slow + (1 - AIM.slow) * Math.min(1, t.off / AIM.slowIn) : 1);
