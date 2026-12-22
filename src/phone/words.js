/**
 * The game's lines name keys. A phone has none, so before a line is shown there
 * it goes through touchText(). Pure; the lines themselves stay as they are, and
 * a keyboard never comes through here. useVerb() reads the same lines for the
 * word on the USE button.
 */
const RULES = [
  [/F BY A CAR · GET IN AND/, 'WALK TO A CAR, GET IN AND'],
  [/\nBACKSPACE · NOT NOW, JUST DRIVE/, '\nNOT NOW? ☰ · SKIP THIS JOB'],
  [/OR 1 · PISTOL, AND AIM/, 'OR DRAW A GUN AND AIM'],
  [/FOLLOW THE S ON THE MAP · BACKSPACE · NOT NOW/, 'FOLLOW THE S ON THE MAP'],
  [/F · GET OUT, THEN/, 'EXIT, THEN'],
  [/F · LEAVE THE CAR, THEN/, 'EXIT THE CAR, THEN'],
  [/\s*PRESS F TO ENTER/, ' WALK UP TO IT'],
  [/F TO STEP OUT · K TO CUSTOMIZE.*/, 'GET OUT OF THE CAR FIRST'],
  [/(^|\n|· )F · /g, '$1'],
  [/N TO BUY/, 'TAP BUY'], [/N TO (DRIVE|FIT)/, 'TAP DRIVE'], [/\s*\(B next\)/, ''],
  [/ · T for the next/, ''], [/\s*\((?:M|Z|N|G)\)/g, ''],
  [/HOLD SHIFT TO BOOST/i, 'HOLD NITRO TO BOOST'],
  [/DESCEND WITH SHIFT OR S/, 'HOLD DOWN'],
  [/— W\/S drive, A\/D pivot steer, MOUSE AIM cannon/, '· DRAG THE RIGHT SIDE TO AIM THE CANNON'],
  [/^🚁 SPACE up.*/, '🚁 UP AND DOWN ON THE RIGHT · STICK FLIES AND TURNS'],
  [/ · (?:NEEDS )?\?fullmap.*$/, ''],
];
export function touchText(t) {
  if (!t) return t;
  for (const [from, to] of RULES) t = t.replace(from, to);
  return t;
}

export { useVerb } from '../game/coach.js';
