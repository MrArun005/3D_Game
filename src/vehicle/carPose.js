import { groundHeightAt } from '../world/metrics.js';
import { V } from './config.js';

/**
 * Where the car is drawn, up and down (audit 6-02 and 6-28).
 *
 * `ground`: the surface under the car, asked for exactly as dynamics.js asks: with
 * the kerb, and with the car's own height, which says whether it is the deck or the
 * street below. The group stands there, and with it the shadow and the lamps.
 * `lift`: how far the body is above its place on that surface.
 *
 * The two always add up to the height the physics gives the body, `alpha` of the way
 * from the last step to this one. So the body cannot jump where the ground does (a
 * kerb, the edge of a deck); only the split between the two changes. car.heave is
 * not used for that: it is measured from the ground of its own step, and half of an
 * old one on top of a new ground is a body metres off for a frame.
 */
export function carPose(car, x, z, alpha = 1, step = 1 / 120, out = {}) {
  const y = car.y - (car.vy || 0) * step * (1 - alpha);
  out.ground = groundHeightAt(x, z, y - 0.6);
  out.lift = y - V.rideHeight - out.ground;
  return out;
}
