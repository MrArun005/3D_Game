/**
 * The game's lines name keys. A phone has none, so before a line is shown there
 * it goes through touchText(). Pure; the lines themselves stay as they are, and
 * a keyboard never comes through here. useVerb() reads the same lines for the
 * word on the USE button.
 */
const RULES = [
  [/F BY A CAR · GET IN AND/, 'WALK TO A CAR, GET IN AND'],
  [/\nBACKSPACE · NOT NOW, JUST DRIVE/, '\nNOT NOW? ☰ · SKIP THIS JOB'],
  [/(AIM AT THE CLERK, OR )F · GRAB FROM THE TILL/, '$1USE THE TILL'],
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

/** 'F · TAKE THE BAG · $1,200' -> 'TAKE THE BAG'; null when the line offers nothing to do. */
export function useVerb(line) {
  const m = /(?:^|\n|· |OR )F · ([^·\n]+)/.exec(line ?? '');
  if (!m) return null;
  const v = m[1].trim();
  return v.startsWith('BOARD FOR') ? 'BOARD' : v.startsWith('GET OFF') ? 'GET OFF' : v === 'STAIRS TO THE STREET' ? 'STAIRS' : v === 'GRAB FROM THE TILL' ? 'GRAB IT' : v;
}
