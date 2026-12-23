import { FLIGHT_KEYS, FLIGHT_TOUCH } from '../game/flight.js';
import { LIMITS } from '../game/settings.js';

/**
 * The pause menu: Escape, a phone's II button, or Options held on a pad.
 *
 * It draws and it asks; what a pause means (the frame loop, the clock, the
 * sound, the pointer) is main.js's, through onOpen and onClose. Everything on it
 * is a real <button>, so Tab, a thumb and the pad's focus ring (ui/padnav.js)
 * all work it.
 */
export const CONTROLS = {
  CAR: [['W / S', 'Go / brake, reverse'], ['A / D', 'Steer'], ['SPACE', 'Handbrake'], ['SHIFT', 'Hold gear, nitrous'], ['MOUSE', 'Look round: it stays where you put it'], ['V', 'First / third person'], ['MIDDLE BUTTON', 'Look ahead again'], [', / .', 'Glance left / right'], ['Q', 'Look back'], ['C', 'Camera'], ['F', 'Get out'], ['R', 'Respawn'], ['H / I', 'Lights / horn'], ['L', 'Radio'], ['Y', 'Focus: slow motion'], ['E', 'Fire'], ['TAB', 'Map'], ['M', 'Phone: jobs, heists'], ['G', 'Take or drop a job'], ['B / N', 'Browse bodies / buy'], ['P', 'Photo mode'], ['T / U', 'Time of day / mute'], ['ENTER', 'Chat']],
  'ON FOOT': [['W A S D', 'Walk'], ['SHIFT', 'Run'], ['SPACE', 'Jump, vault'], ['MOUSE', 'Look, and turn'], ['V', 'First / third person'], ['MIDDLE BUTTON', 'Camera behind you'], [', / .', 'Glance left / right as you walk'], ['LEFT / RIGHT BUTTON', 'Fire / aim'], ['C', 'Crouch'], ['F', 'Get in, doors, trains'], ['1-6, 0', 'Weapons, fists'], ['X', 'Reload'], ['K', 'Clothes'], ['Z', 'Scanner'], ['M', 'Phone']],
  BICYCLE: [['W / S', 'Pedal / brake, walk it back'], ['A / D', 'Lean into the turn'], ['SHIFT', 'Sprint, while your legs last'], ['SPACE', 'Hop; hold it to jump higher'], ['S IN THE AIR', 'Backflip: let go to land'], ['W IN THE AIR', 'Frontflip'], ['A / D IN THE AIR', 'Spin'], ['E', 'Wheelie; hands off in the air'], ['V', 'First / third person'], ['F', 'Get on beside one; get off'], ['I', 'Bell'], ['H', 'Lamps'], ['C / Q', 'Camera / look back']],
  SWIMMING: [['WALK IN', 'Any deep water: the river, the bay'], ['W A S D', 'Swim'], ['SHIFT', 'Swim faster'], ['MOUSE', 'Turn'], ['V', 'First / third person'], ['THE BANK', 'Swim up to it: you climb out by yourself']],
  HELICOPTER: FLIGHT_KEYS,
  GAMEPAD: [['R2 / L2', 'Go / brake · fire / aim'], ['L STICK', 'Steer · walk'], ['R STICK', 'Look'], ['✕', 'Handbrake · run'], ['□', 'Lights · jump'], ['△', 'Get out / in'], ['○', 'Camera · reload'], ['L1 / R1', 'Hold gear, nitrous / fire'], ['L3 / R3', 'Horn · crouch / look back'], ['D-PAD', 'Phone, Focus, radio · weapon'], ['TOUCHPAD', 'Map'], ['OPTIONS', 'Tap: job. Hold: this menu']],
  TOUCH: [['LEFT THUMB', 'Steer: up is gas, down is brake. On foot: walk, push past the ring to run'], ['RIGHT SIDE', 'Drag to look round'], ['GAS, BRAKE, DRIFT', 'Slide from one to the other'], ['FIRE, AIM', 'Keep the finger down and drag to turn'], ['WEAPON, AMMO', 'Tap: the next one, reload'], ['SMALL MAP', 'Tap: the big map, tap that for GPS'], ['☰', 'Radio, lights, cars, clothes, back to the road, skip a job'], ...FLIGHT_TOUCH.map(([k, t]) => [k, `Helicopter: ${t.toLowerCase()}`])],
};

/** What Escape means right now: the topmost open thing closes first, and only a clear screen brings the menu. */
export function escapeTo(s) {
  if (s.menu) return 'resume';
  if (!s.started || s.dialog || s.chat || s.film || s.bench) return null;      // each has its own way out
  if (s.map) return 'map';
  if (s.phone) return 'phone';
  if (s.photo) return 'photo';
  return s.scripted ? null : 'menu';                                           // busted, wasted: let the scene finish
}

const CSS = `
#menu{position:fixed;inset:0;z-index:110;overflow:auto;color:#dbe6f5;-webkit-user-select:none;user-select:none;touch-action:manipulation;
  background:linear-gradient(90deg,rgba(5,6,13,.95) 0%,rgba(5,6,13,.88) 60%,rgba(5,6,13,.78) 100%);
  padding:clamp(14px,5vh,52px) max(4.5vw,20px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(4.5vw,20px,env(safe-area-inset-left))}
#menu[hidden],#menu .row[hidden]{display:none}
#menu .in{display:grid;grid-template-columns:minmax(290px,430px) minmax(260px,560px);gap:20px clamp(24px,5vw,80px);align-items:start}
#menu .eyebrow{font-size:12px;font-weight:600;letter-spacing:.34em;color:#ffb27a}
#menu h2{font:italic 800 clamp(38px,min(6vw,12vh),84px)/.9 "Barlow Condensed",sans-serif;text-transform:uppercase;color:#fff;margin:6px 0 clamp(8px,2.4vh,22px)}
#menu button{appearance:none;font:600 13px/1.2 inherit;font-family:inherit;letter-spacing:.06em;color:#dbe6f5;background:rgba(150,170,200,.1);border:1px solid rgba(150,170,200,.22);border-radius:8px;min-height:40px;padding:0 14px;cursor:pointer}
#menu button:hover{background:rgba(150,170,200,.2);color:#fff}
#menu button:focus-visible,#menu input:focus-visible{outline:2px solid #39ffb0;outline-offset:2px}
#menu .go{display:block;width:100%;min-height:48px;margin:0 0 10px;border:0;color:#14080c;font-size:16px;font-weight:700;background:linear-gradient(90deg,#ff5f9e,#ffb27a)}
#menu .go:hover{color:#000;background:linear-gradient(90deg,#ff7db0,#ffc598)}
#menu .row{display:flex;align-items:center;gap:8px;min-height:48px;border-bottom:1px solid rgba(150,170,200,.13)}
#menu .row span{flex:1;font-size:13px;letter-spacing:.04em}
#menu .row small{display:block;font-size:11px;color:#8fa0b8;margin-top:2px}
#menu .row b{min-width:44px;text-align:right;color:#ffb27a;font-weight:600;font-size:13px;font-variant-numeric:tabular-nums}
#menu .row .sq{min-width:40px;padding:0;font-size:18px}
#menu input[type=range]{width:clamp(70px,10vw,130px);accent-color:#ffb27a;height:30px;margin:0}
#menu .wide{min-width:104px}
#menu .try{padding:12px 0;border-bottom:1px solid rgba(150,170,200,.13)}#menu .try b{font-size:12px;letter-spacing:.2em;color:#ffb27a}#menu .try small{display:block;font-size:11px;color:#8fa0b8;margin:2px 0 8px}#menu .try div{display:flex;flex-wrap:wrap;gap:8px}#menu .try button{border-color:#ffb27a;color:#fff}
#menu .on{border-color:#ffb27a;color:#ffb27a}
#menu .note{font-size:12px;color:#ffb27a;margin-top:10px;line-height:1.5}
#menu .tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
#menu .tabs button{font-size:11px;letter-spacing:.1em;min-height:36px;padding:0 10px}
#menu dl{margin:0;columns:2;column-gap:28px}
#menu dl div{break-inside:avoid;display:flex;flex-direction:column;gap:1px;padding:5px 0}
#menu dt{font-size:11px;font-weight:700;letter-spacing:.1em;color:#fff}
#menu dd{margin:0;font-size:12px;color:#a9b3c4}
@media (max-width:760px){#menu .in{grid-template-columns:1fr}}
@media (max-height:430px){#menu .row{min-height:42px}#menu .go{min-height:42px}#menu h2{font-size:32px;margin:2px 0 6px}}
`;

/**
 * @param settings  game/settings.js
 * @param o.onOpen, o.onClose   main.js stops and starts the game
 * @param o.changed(name)       a setting moved: apply it
 * @param o.quality             { label(), next(), pending(), apply() }
 * @param o.phone               on a touch screen only: { buzz } (src/phone/buzz.js); its own page of controls, no quality row
 * @param o.live()              true in a room with others: the city cannot stop for one
 */
export function createMenu(settings, o) {
  let el = null, tab = null;
  const $ = (s) => el.querySelector(s);
  function build() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'menu'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Paused');
    const slider = (id, label) => `<div class="row"><span>${label}</span><button type="button" class="sq" data-step="${id}" data-by="-1" aria-label="${label}: less">−</button><input type="range" data-range="${id}" min="${LIMITS[id][0]}" max="${LIMITS[id][1]}" step="${LIMITS[id][2]}" aria-label="${label}"><button type="button" class="sq" data-step="${id}" data-by="1" aria-label="${label}: more">+</button><b data-out="${id}"></b></div>`;
    el.innerHTML = `<div class="in"><div>
      <div class="eyebrow">HALSTEAD BAY</div><h2 data-title>Paused</h2>
      <button type="button" class="go" data-do="resume" data-pad-default>Resume</button>
      <div class="row"><span>View<small>V while you play</small></span><button type="button" class="wide" data-do="view"></button></div>
      ${o.tries ? `<div class="try"><b>TRY IT NOW</b><small>Takes you there and tells you the keys</small><div>${o.tries.map(([id, words]) => `<button type="button" data-try="${id}">${words}</button>`).join('')}</div></div>` : ''}
      <div class="row"><span>Invert vertical look</span><button type="button" class="wide" data-do="invert"></button></div>
      <div class="row"><span>Camera follows you</span><button type="button" class="wide" data-do="follow"></button></div>
      ${slider('sens', 'Look sensitivity')}${slider('volume', 'Master volume')}
      <div class="row"><span>Story marker</span><button type="button" class="wide" data-do="story"></button></div>
      ${o.phone?.buzz.has ? '<div class="row"><span>Vibration</span><button type="button" class="wide" data-do="buzz"></button></div>' : ''}
      <div class="row"${o.phone ? ' hidden' : ''}><span>Quality<small data-qnote></small></span><button type="button" class="wide" data-do="quality"></button><button type="button" data-do="apply" hidden>Reload</button></div>
      <p class="note" data-note hidden>Others are in this room, so the city keeps moving.</p>
    </div><div><div class="tabs">${Object.keys(CONTROLS).filter((k) => !o.phone || k === 'TOUCH').map((k) => `<button type="button" data-tab="${k}">${k}</button>`).join('')}</div><dl></dl></div></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest?.('button'); if (!b) return;
      const d = b.dataset;
      if (d.do === 'resume') return api.close();
      if (d.try) { api.close(); return o.onTry(d.try); }
      if (d.do === 'view') o.view?.();
      if (d.do === 'invert') change('invert', !settings.invert);
      if (d.do === 'follow') change('follow', !settings.follow);
      if (d.do === 'story') change('story', !settings.story);
      if (d.do === 'buzz') { o.phone.buzz.on = !o.phone.buzz.on; o.phone.buzz.play('bump'); }
      if (d.do === 'quality') o.quality.next();
      if (d.do === 'apply') return o.quality.apply();
      if (d.step) change(d.step, settings[d.step] + LIMITS[d.step][2] * +d.by);
      if (d.tab) tab = d.tab;
      draw();
    });
    el.addEventListener('input', (e) => { const n = e.target.dataset?.range; if (n) { change(n, +e.target.value); draw(); } });
    for (const ev of ['pointerdown', 'mousedown', 'wheel', 'contextmenu', 'touchend']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }
  const change = (name, v) => { settings.set(name, v); o.changed?.(name); };
  function draw() {
    const live = !!o.live?.();
    $('[data-title]').textContent = live ? 'Menu' : 'Paused';
    $('[data-note]').hidden = !live;
    const inv = $('[data-do=invert]'); inv.textContent = settings.invert ? 'ON' : 'OFF'; inv.classList.toggle('on', settings.invert); inv.setAttribute('aria-pressed', settings.invert);
    $('[data-do=view]').textContent = settings.first ? 'FIRST PERSON' : 'THIRD PERSON';
    const st = $('[data-do=story]'); st.textContent = settings.story ? 'ON' : 'OFF'; st.classList.toggle('on', settings.story); st.setAttribute('aria-pressed', settings.story);
    const fo = $('[data-do=follow]'); fo.textContent = settings.follow ? 'ON' : 'OFF'; fo.classList.toggle('on', settings.follow); fo.setAttribute('aria-pressed', settings.follow);
    for (const n of ['sens', 'volume']) $(`[data-range=${n}]`).value = settings[n];
    $('[data-out=sens]').textContent = settings.sens.toFixed(1) + '×';
    $('[data-out=volume]').textContent = Math.round(settings.volume * 100) + '%';
    const bz = $('[data-do=buzz]'); if (bz) { bz.textContent = o.phone.buzz.on ? 'ON' : 'OFF'; bz.classList.toggle('on', o.phone.buzz.on); bz.setAttribute('aria-pressed', o.phone.buzz.on); }
    const wait = o.quality.pending();
    $('[data-do=quality]').textContent = o.quality.label();
    $('[data-qnote]').textContent = wait ? 'Needs a reload' : '';
    $('[data-do=apply]').hidden = !wait;
    for (const b of el.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    $('dl').innerHTML = CONTROLS[tab].map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('');
  }
  const api = {
    get open() { return !!el && !el.hidden; },
    get el() { return el; },
    show(first = 'CAR') {
      if (api.open) return;
      if (!el) build();
      tab = o.phone ? 'TOUCH' : first; draw(); el.hidden = false; el.scrollTop = 0;
      $('.go').focus({ preventScroll: true });
      o.onOpen?.();
    },
    close() {
      if (!api.open) return;
      if (el.contains(document.activeElement)) document.activeElement.blur();
      el.hidden = true;
      o.onClose?.();
    },
  };
  return api;
}
