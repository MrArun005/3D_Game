/**
 * Touch controls -- the phone's keyboard and mouse.
 *
 * Pure parts (test/touch.test.js) and one DOM overlay:
 *   mapTouches(state, geometry, dt, ramp)   fingers -> the controls input.js returns
 *   lookGain, dragStick, runLatch           how a thumb's travel is read
 *   layoutFor(ctx)                          which buttons there are at this moment, and what they say
 *   createTouch(onAction, opts)             the overlay; src/phone/phone.css places it
 *
 * `read()` returns the SAME shape `createInput(...).read()` does plus `active`,
 * so main.js merges it with `mergeDrive(keyboardAndPad, touch)`.
 *
 * Layout v3 (2026-12-22), landscape. LEFT THUMB: the lower left is a stick, its
 * middle is wherever the thumb lands and it follows a thumb that goes too far,
 * so turning back answers at once. In the car it steers (up gas, down brake);
 * on foot it walks, and past its rim it runs. RIGHT THUMB: the buttons for this
 * moment and nothing else; all the free right side turns the view, in the car
 * too, and a finger holding FIRE or AIM turns it as well. TOP LEFT: pause, phone
 * and the drawer; the minimap opens the map. TOP RIGHT: what is used now and then.
 *
 * Every finger is tracked by pointerId, so a pedal never steals the steering
 * finger, and `touch-action: none` + passive:false keep the browser from
 * scrolling, zooming or long-press-selecting the overlay.
 *
 * Signs mirror input.js: keyboard A is steer +1, so a thumb to the RIGHT is
 * steer -1; onfoot.js reads strafe = -steer, so the same sign walks right.
 */

export const GEOMETRY = {
  stickR: 60,       // px, full deflection: about 1 cm on a phone
  stickDead: 9,     // px, on foot: no movement
  steerDead: 5,     // px sideways before the wheel moves
  steerCurve: 1.45, // half the travel is 36% of the lock, so a small correction stays small
  pedalDead: 22,    // px up or down before the stick is a pedal...
  pedalSlant: 0.35, // ...and this much more per px of steering: a thumb swings in an arc
  runOn: 1.3,       // x stickR: past here on foot you run...
  runOff: 1.05,     // ...until you come back inside here
  footLeash: 1.6,   // x stickR: how far the thumb may leave the middle before the stick follows
  rampUp: 4,        // pedal 0 -> 1 in 0.25 s
  rampDown: 9,      // pedal 1 -> 0 in 0.11 s
  lookSlow: 1.5,    // touch px -> mouse px for a thumb that creeps...
  lookFast: 3.4,    // ...and for one that flicks (it was 2.2 for both)
  lookFrom: 120, lookTo: 1100,   // px/s: where the first ends and the second is reached
  aimLook: 0.5,     // the view turns at half speed with the sights up
};

export function emptyState() {
  return {
    mode: 'drive',                              // 'drive' | 'foot' | 'heli' | 'tank' | 'bike'
    stick: { active: false, dx: 0, dy: 0 },     // thumb from the stick's middle, px
    gas: false, brake: false, handbrake: false, // held
    down: false, nos: false,                    // helicopter DOWN, nitrous
    run: false,                                 // the thumb is past the rim
    aim: false,
    fire: false,                                // FIRE held; the overlay's onFire is how a gun hears of it, a bicycle's TRICK reads this
  };
}

const clamp1 = (v) => Math.max(-1, Math.min(1, v));

/** Move `v` toward `target` at `rate` per second; ramps are what a 0/1 pedal lacks. */
export function ramp(v, target, dt, up, down) {
  const rate = target > v ? up : down;
  const step = rate * Math.max(0, dt);
  if (Math.abs(target - v) <= step) return target;
  return v + Math.sign(target - v) * step;
}

/** Sideways travel in px -> steer in [-1, 1]: dead zone, curve, right is negative. */
export function steerFromStick(dx, g = GEOMETRY) {
  if (!Number.isFinite(dx)) return 0;
  const a = Math.abs(dx);
  if (a <= g.steerDead) return 0;
  return -Math.sign(dx) * Math.pow(Math.min(1, (a - g.steerDead) / (g.stickR - g.steerDead)), g.steerCurve);
}

/** The driving stick up and down -> { gas, brake }, 0..1. Steering hard makes it less touchy. */
export function pedalsFromStick(dx, dy, g = GEOMETRY) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { gas: 0, brake: 0 };
  const dead = Math.min(g.stickR - 10, g.pedalDead + Math.abs(dx) * g.pedalSlant), a = Math.abs(dy);
  const v = a <= dead ? 0 : Math.min(1, (a - dead) / (g.stickR - dead));
  return dy < 0 ? { gas: v, brake: 0 } : { gas: 0, brake: v };
}

/** Stick drag in px -> unit-disc vector {x, y, mag} with a circular dead zone. */
export function stickVector(dx, dy, g = GEOMETRY) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { x: 0, y: 0, mag: 0 };
  const d = Math.hypot(dx, dy);
  if (d <= g.stickDead) return { x: 0, y: 0, mag: 0 };
  const mag = Math.min(1, (d - g.stickDead) / (g.stickR - g.stickDead));
  return { x: dx / d * mag, y: dy / d * mag, mag };
}

/**
 * Where the stick's middle goes when the thumb is at (x, y): it stays, until the
 * thumb is further off than the leash. In a car each axis is on its own, or
 * holding the wheel over would drag the gas along with it.
 */
export function dragStick(cx, cy, x, y, foot, g = GEOMETRY) {
  if (foot) {
    const d = Math.hypot(x - cx, y - cy), max = g.stickR * g.footLeash;
    return d <= max ? [cx, cy] : [x - (x - cx) / d * max, y - (y - cy) / d * max];
  }
  const R = g.stickR, pull = (c, v) => (v - c > R ? v - R : c - v > R ? v + R : c);
  return [pull(cx, x), pull(cy, y)];
}

/** Running, on foot: on past the rim, off again only well inside it. */
export function runLatch(on, dx, dy, g = GEOMETRY) {
  return Math.hypot(dx, dy) > g.stickR * (on ? g.runOff : g.runOn);
}

/** Touch px -> mouse px for one move of the look finger: slow is fine, fast goes far. */
export function lookGain(dx, dy, ms, aiming = false, g = GEOMETRY) {
  const v = Math.hypot(dx, dy) / Math.max(4, ms) * 1000;
  const k = Math.max(0, Math.min(1, (v - g.lookFrom) / (g.lookTo - g.lookFrom)));
  return (g.lookSlow + (g.lookFast - g.lookSlow) * k) * (aiming ? g.aimLook : 1);
}

/**
 * The whole mapping, pure. `prev` carries the pedal ramps between frames and
 * the returned `ramp` is what the caller keeps for the next call.
 */
export function mapTouches(state, g = GEOMETRY, dt = 1 / 60, prev = { throttle: 0, brake: 0 }) {
  let throttle = 0, brake = 0, steer = 0, analogue = false;
  const rampOut = { throttle: 0, brake: 0 }, { active, dx, dy } = state.stick;

  if (state.mode === 'foot') {
    const v = active ? stickVector(dx, dy, g) : { x: 0, y: 0, mag: 0 };
    // screen y grows downward: thumb up is forward
    throttle = Math.max(0, -v.y);
    brake = Math.max(0, v.y);
    steer = clamp1(-v.x);
    analogue = v.mag > 0;
  } else {
    /* The car's left thumb is a JOYSTICK (2026-09-24, Arun: "add a joy stick
       kind of"): sideways steers, up is gas, down is brake/reverse. With a
       finger on a pedal the stick only steers. */
    if (active) steer = steerFromStick(dx, g);
    rampOut.throttle = ramp(prev.throttle, state.gas ? 1 : 0, dt, g.rampUp, g.rampDown);
    rampOut.brake = ramp(prev.brake, state.brake ? 1 : 0, dt, g.rampUp, g.rampDown);
    const s = active && !state.gas && !state.brake ? pedalsFromStick(dx, dy, g) : { gas: 0, brake: 0 };
    throttle = Math.max(rampOut.throttle, s.gas);
    brake = Math.max(rampOut.brake, s.brake);
    analogue = throttle > 0.02 || brake > 0.02 || Math.abs(steer) > 0.02;
  }

  const hold = state.mode === 'foot' ? state.run : state.mode === 'heli' && state.down;
  const live = analogue || active || state.handbrake || hold || state.nos || (state.mode === 'bike' && state.fire) || state.gas || state.brake;
  return {
    controls: {
      throttle, brake, steer, handbrake: state.handbrake ? 1 : 0,
      hold: !!hold,             // on foot: run. In the helicopter: down (flight.js)
      nos: !!state.nos,
      fire: state.mode === 'bike' && !!state.fire,
      lookBack: false,
      analogue,
      active: !!live,
    },
    ramp: rampOut,
  };
}

/**
 * The buttons of this moment: { id: label }. A button that would do nothing is
 * not there. The driving ids are input.js's action names.
 * @param {object} c
 *   mode, held ('fists'|'gun'|'grenade'), gun (its name), ammo, mag, reloading,
 *   grenades, use and buy (their words, or null), canExit, stopped, nos, focus (null|'ready'|'on'), crouch, skip
 */
export function layoutFor(c) {
  const b = { menu: '&#10074;&#10074;', phone: 'PHONE', more: '&#9776;', map: 'MAP', radio: 'RADIO', time: 'TIME OF DAY', mute: 'SOUND', offline: 'SAVE OFFLINE' };
  if (c.mode !== 'heli' && c.mode !== 'tank') b.view = 'EYES / BEHIND';
  if (c.skip) b.skip = 'SKIP THIS JOB';
  if (c.focus) b.focus = 'FOCUS';
  if (c.mode === 'foot') {
    b.fire = c.held === 'gun' ? 'FIRE' : c.held === 'grenade' ? 'THROW' : 'PUNCH';
    b.jump = 'JUMP'; b.crouch = c.crouch ? 'STAND' : 'CROUCH'; b.wardrobe = 'CLOTHES';
    b.nextgun = c.held === 'gun' ? c.gun : c.held === 'grenade' ? `GRENADES<b>${c.grenades}</b>` : 'FISTS';
    if (c.held === 'gun') { b.aim = 'AIM'; b.reload = c.reloading ? 'LOADING' : `<b>${c.ammo}</b><i>${c.reserve ?? ''}</i>`; }
    if (c.held === 'fists') b.aim = 'BLOCK';                      // the same held button: a guard with bare hands (game/fists.js)
    if (c.use) b.use = c.use;
    if (c.buy) b.buy = c.buy;
    return b;
  }
  if (c.buy) b.buy = c.buy;
  if (c.canExit) b.use = 'EXIT';
  if (c.mode === 'bike') return Object.assign(b, { gas: c.moto ? 'GAS' : 'PEDAL', brake: 'BRAKE', nos: c.moto ? 'BOOST' : 'SPRINT', handbrake: c.moto ? 'SLIDE' : 'HOP', fire: 'TRICK', camera: 'CAM', horn: c.rush ? 'KICK' : 'BELL', lights: 'LAMPS' });
  if (c.mode === 'heli') return Object.assign(b, { handbrake: 'UP', down: 'DOWN' });
  b.gas = 'GAS'; b.brake = c.stopped ? 'REVERSE' : 'BRAKE';
  if (c.mode === 'tank') { b.fire = 'FIRE'; return b; }
  Object.assign(b, { handbrake: 'DRIFT', camera: 'CAM', horn: 'HORN', lights: 'LIGHTS', sedan: 'NEXT CAR', pass: 'KESAR PASS', reset: 'BACK TO THE ROAD' });
  if (c.held === 'gun') b.fire = 'FIRE';
  if (c.nos) b.nos = 'NITRO';
  return b;
}

/* ------------------------------------------------------------------------ */
/* DOM overlay                                                                */
/* ------------------------------------------------------------------------ */

const BTN = (id, cls = '') => `<button class="tb ${cls}" data-id="${id}" type="button" hidden></button>`;
const all = (ids, cls) => ids.split(' ').map((id) => BTN(id, cls)).join('');

const MARKUP = `
  <div class="t-stick" data-zone="stick"><div class="t-stick-base"><div class="t-stick-knob"></div></div></div>
  <div class="t-look" data-zone="look"></div>
  <div class="t-top t-top-l">${all('menu phone more')}</div>
  <div class="t-top t-top-r">${all('horn camera nextgun reload')}</div>
  <div class="t-offer">${all('buy use')}</div>
  ${BTN('map')}
  <div class="t-pads">${all('focus nos fire handbrake brake gas aim jump crouch down')}</div>
  <div class="t-drawer" hidden>${all('view radio lights sedan pass reset wardrobe time mute offline skip')}</div>
`;
const HELD = { gas: 'gas', brake: 'brake', handbrake: 'handbrake', jump: 'handbrake', down: 'down', nos: 'nos' };   // button -> state; onfoot.js jumps on c.handbrake
const PEDALS = new Set(['gas', 'brake', 'handbrake']);                 // one finger slides between these (heel and toe by thumb)

/**
 * @param {(action: string) => void} onAction   same action names input.js sends
 * @param {object} opts
 *   onLook(dx, dy)      look delta in mouse px (lookGain is in it)
 *   onFire(down)        FIRE held / released (auto-fire while held)
 *   onAim(on)           AIM toggle
 *   onInput()           any touch at all
 *   onTick()            something was pressed: a short buzz
 *   root                element to append #touch to (document.body)
 */
export function createTouch(onAction, opts = {}) {
  const state = emptyState();
  let rampState = { throttle: 0, brake: 0 };
  let lastT = performance.now();
  const g = { ...GEOMETRY, ...(opts.geometry || {}) };

  const el = document.createElement('div');
  el.id = 'touch';
  el.innerHTML = MARKUP;
  (opts.root || document.body).appendChild(el);
  const $ = (s) => el.querySelector(s);
  const stickZone = $('[data-zone=stick]'), stickBase = $('.t-stick-base'), stickKnob = $('.t-stick-knob'), drawer = $('.t-drawer');
  const buttons = Object.fromEntries([...el.querySelectorAll('.tb')].map((b) => [b.dataset.id, b]));

  // pointerId -> { kind: 'stick'|'look'|'button', cx, cy, lx, ly, t, btn, pedals }
  const fingers = new Map();
  const prevent = (e) => { if (e.cancelable) e.preventDefault(); };
  const openDrawer = (on) => { drawer.hidden = !on; el.classList.toggle('drawn', on); buttons.more.classList.toggle('on', on); };
  function setAim(on) {
    if (state.aim === on) return;
    state.aim = on; buttons.aim.classList.toggle('on', on); opts.onAim?.(on);
  }

  function buttonDown(btn) {
    const id = btn.dataset.id;
    opts.onTick?.();
    if (id === 'more') { openDrawer(drawer.hidden); return; }
    if (id === 'aim') { setAim(!state.aim); return; }
    btn.classList.add('on');
    if (HELD[id]) state[HELD[id]] = true;
    else if (id === 'fire') { state.fire = true; opts.onFire?.(true); onAction('fire'); }
    else onAction(id === 'crouch' ? 'camera' : id);                    // main.js: 'camera' on foot is the crouch toggle
  }
  function buttonUp(btn) {
    const id = btn.dataset.id;
    if (id === 'more' || id === 'aim') return;                          // these keep their own light
    btn.classList.remove('on');
    if (HELD[id]) state[HELD[id]] = false;
    else if (id === 'fire') { state.fire = false; opts.onFire?.(false); }
    if (drawer.contains(btn)) openDrawer(false);
  }

  function placeStick(f) {
    const r = stickZone.getBoundingClientRect(), v = stickVector(state.stick.dx, state.stick.dy, { ...g, stickDead: 0 });
    stickBase.style.left = `${f.cx - r.left}px`; stickBase.style.top = `${f.cy - r.top}px`;
    stickKnob.style.transform = `translate(${v.x * g.stickR}px, ${v.y * g.stickR}px)`;
  }
  function restStick() {
    state.stick.active = state.run = false; state.stick.dx = state.stick.dy = 0;
    stickKnob.style.transform = stickBase.style.left = stickBase.style.top = '';
    stickZone.classList.remove('on', 'run');
  }

  el.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest?.('.tb'), kind = btn ? 'button' : e.target.closest?.('[data-zone]')?.dataset.zone;
    if (!kind) return;
    prevent(e);
    if (!drawer.hidden && !drawer.contains(e.target) && btn !== buttons.more) openDrawer(false);   // a tap beside the drawer puts it away
    if (kind === 'stick' && state.stick.active) return;
    const f = { kind, btn, cx: e.clientX, cy: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp };
    fingers.set(e.pointerId, f);
    try { el.setPointerCapture(e.pointerId); } catch { /* not all browsers */ }
    if (kind === 'button') {
      if (PEDALS.has(btn.dataset.id)) f.pedals = [...PEDALS].map((id) => buttons[id]).filter((b) => !b.hidden).map((b) => [b, b.getBoundingClientRect()]);
      buttonDown(btn);
    } else if (kind === 'stick') { state.stick.active = true; stickZone.classList.add('on'); placeStick(f); }   // the whole zone is the stick: its base jumps under the thumb
    opts.onInput?.();
  }, { passive: false });

  el.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    prevent(e);
    const x = e.clientX, y = e.clientY, foot = state.mode === 'foot';
    if (f.kind === 'stick') {
      [f.cx, f.cy] = dragStick(f.cx, f.cy, x, y, foot, g);
      state.stick.dx = x - f.cx; state.stick.dy = y - f.cy;
      const run = foot && runLatch(state.run, state.stick.dx, state.stick.dy, g);
      if (run !== state.run) { state.run = run; stickZone.classList.toggle('run', run); if (run) opts.onTick?.(); }
      placeStick(f);
    } else if (f.kind === 'look' || f.btn?.dataset.id === 'fire' || f.btn?.dataset.id === 'aim') {
      const dx = x - f.lx, dy = y - f.ly, k = lookGain(dx, dy, e.timeStamp - f.t, state.aim, g);
      if (dx || dy) opts.onLook?.(dx * k, dy * k);
    } else if (f.pedals) {
      const over = f.pedals.find(([, r]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)?.[0];
      if (over && over !== f.btn) { buttonUp(f.btn); f.btn = over; buttonDown(over); }
    }
    f.lx = x; f.ly = y; f.t = e.timeStamp;
    opts.onInput?.();
  }, { passive: false });

  const release = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    prevent(e);
    fingers.delete(e.pointerId);
    if (f.kind === 'stick') restStick();
    else if (f.kind === 'button') buttonUp(f.btn);
  };
  el.addEventListener('pointerup', release, { passive: false });
  el.addEventListener('pointercancel', release, { passive: false });
  /* Only OUR capture ending counts. A touch is implicitly captured by the
     button it lands on; setPointerCapture(el) above moves it to the overlay,
     which fires lostpointercapture on the BUTTON -- it bubbles here, and it
     used to release GAS/BRAKE the instant they were pressed (iOS Safari).
     Taps (horn, fire, phone) act on pointerdown, so only held pedals died. */
  el.addEventListener('lostpointercapture', (e) => { if (e.target === el) release(e); });
  el.addEventListener('contextmenu', prevent);

  /* Drop everything held: another mode, a menu, the phone locked, a call. */
  function letGo() {
    for (const [id, f] of fingers) { if (f.kind === 'button') buttonUp(f.btn); fingers.delete(id); }
    state.gas = state.brake = state.handbrake = state.down = state.nos = state.fire = false;
    restStick(); setAim(false); openDrawer(false);
    rampState = { throttle: 0, brake: 0 };
    opts.onFire?.(false);
  }

  let shown = '';
  return {
    el, state, release: letGo,
    /** What is going on (layoutFor's ctx), every frame: the DOM is touched only when a button changes. */
    set(c) {
      if (c.mode !== state.mode) { letGo(); state.mode = c.mode; }     // a pedal must not stay down when you step out
      const b = layoutFor(c), key = JSON.stringify(b);
      if (key === shown) return;
      shown = key;
      el.className = `mode-${c.mode === 'bike' ? 'drive' : c.mode}`;
      if (!b.aim) setAim(false);
      for (const [id, btn] of Object.entries(buttons)) {
        const label = b[id];
        if (!label && !btn.hidden) for (const [p, f] of fingers) if (f.btn === btn) { buttonUp(btn); fingers.delete(p); }   // it went from under the finger
        btn.hidden = !label;
        if (label && btn.dataset.label !== label) { btn.dataset.label = label; if (id !== 'offline' || !btn.textContent) btn.innerHTML = label; }   // main.js writes the saving into that one
      }
      buttons.focus.classList.toggle('lit', c.focus === 'on');
    },
    setVisible(v) { el.hidden = !v; },
    read() {
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0, (now - lastT) / 1000));
      lastT = now;
      const r = mapTouches(state, g, dt, rampState);
      rampState = r.ramp;
      return r.controls;
    },
  };
}
