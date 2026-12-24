/**
 * Where the player is, and how fast they are going: one answer a frame.
 *
 * The city was streamed round `car`, also when you had left it: walk, cycle or
 * take the train past the blocks round the parked car and there was only the
 * far stand-in city, with no walls (audit 1-03, 2026-12-24). Whatever has to be
 * where YOU are asks this: the blocks, the sky dome, the sun's shadow, the
 * rain, the far traffic.
 *
 * In a car, a tank or a helicopter the answer IS that vehicle, the same object,
 * so nothing about driving changes. On foot it is your feet, and on a bicycle
 * they carry its speed already; aboard a train the train's own is added, since
 * the railway moves you without your feet knowing. Pure; tested.
 */
const me = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, slip: 0, onFoot: true };

export function playerNow(onFoot, vehicle, rail = null) {
  if (!onFoot.active) return vehicle;
  me.x = onFoot.x; me.y = onFoot.y || 0; me.z = onFoot.z; me.yaw = onFoot.yaw || 0;
  me.vx = onFoot.vx || 0; me.vz = onFoot.vz || 0;
  if (rail?.at === 'car') {
    const q = rail.ride.poses[rail.car], v = rail.ride.now.v;      // signed along the line, as the pose's own x axis is
    me.vx += q.c * v; me.vz += q.s * v;
  }
  me.speed = Math.hypot(me.vx, me.vz);
  return me;
}

/**
 * A film or the F9 benchmark started on foot. Both drive your car, so for as long
 * as they run you are in it: the city, the traffic, the lamps, the sky and the
 * chase camera are then the ones of a film started at the wheel, and F9 measures
 * the same thing either way (audit T8 check, 2026-12-24: it filmed streets that
 * were not there). A bicycle, a seat or a train is kept for you; the railway
 * stands still meanwhile, as it always did in a film. Null when you were driving.
 */
export function boardForFilm(onFoot, rail = null) {
  if (!onFoot.active) return null;
  const was = { at: rail?.at ?? null, sit: onFoot.sit ?? null };
  onFoot.active = false; onFoot.character.show(false); onFoot.group.visible = false;
  if (rail) rail.at = null;
  return was;
}
/** The film is over: you stand where you stood. Not if something put you on your feet meanwhile (the hospital). */
export function backFromFilm(onFoot, was, rail = null) {
  if (!was || onFoot.active) return false;
  onFoot.active = true; onFoot.sit = was.sit; onFoot.camSnap = true;
  if (onFoot.character.ready) onFoot.character.show(true); else onFoot.group.visible = true;
  if (rail) rail.at = was.at;
  return true;
}
