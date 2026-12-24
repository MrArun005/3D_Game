/**
 * Everything only a touch screen needs, in one chunk main.js imports when there
 * is one (`TOUCH ? await import(...)`): the overlay, the phone's stylesheet, its
 * words, vibration, aim help, how many pixels to draw, and what happens when the
 * app is left. A desktop downloads none of it. What it shares with the game is
 * handed in, not imported: a shared module would become one more file for all.
 */
import './phone.css';
import { createBuzz } from './buzz.js';
import { touchText } from './words.js';
import { phoneScale, PixelLadder } from './pixels.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export { createTouch } from '../game/touch.js';
export { useVerb } from './words.js';
export * as aim from './aim.js';

export const buzz = createBuzz();

/** One compressed copy of each street texture instead of that and a PNG (core/pbrTexture.js). */
export function shareTextures(renderer, shareCompressed) {
  if (new URLSearchParams(location.search).has('noktx')) return;
  try { shareCompressed(new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer)); } catch (e) { console.warn('ktx2:', e.message); }
}
/** 8.8 MB for one shop in the Old Quarter; the public edition has never had it. */
export const tooBig = (lm) => lm.file === 'gun-shop';

/** hud.js asks these instead of assuming a keyboard and a desk. */
export function dressHud(hud) {
  const bar = document.createElement('div'); bar.id = 'hud-armour'; bar.hidden = true; bar.innerHTML = '<i></i>';
  document.body.appendChild(bar);
  let armour = 0;
  hud.phone = {
    say: touchText,
    armour(v) { if (v === armour) return; armour = v; bar.hidden = !(v > 0); bar.firstChild.style.width = `${Math.round(Math.min(1, v) * 100)}%`; },
    /** The big map fills the screen and is drawn in css pixels, twice as fine. Its legend is a column at the left. */
    map() {
      const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;padding-left:env(safe-area-inset-left,0px)'; document.body.appendChild(probe);
      const inset = parseFloat(getComputedStyle(probe).paddingLeft) || 0; probe.remove();
      return { w: innerWidth, h: innerHeight, k: Math.min(2, devicePixelRatio || 1), inset, left: inset + 160 };
    },
  };
  const toggle = hud.toggleMap;
  hud.toggleMap = function () {
    toggle.call(this);
    this.mapEl.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:70;background:#0a0d13;touch-action:none;display:${this.mapOpen ? 'block' : 'none'}`;
    document.body.classList.toggle('mapup', this.mapOpen);
  };
  addEventListener('resize', () => { if (hud.mapOpen) { hud.toggleMap(); hud.toggleMap(); } });      // turned round, or the address bar came: draw it again at the new size
}

/**
 * How many pixels to draw, for a handheld on the mobile preset; null for the
 * rest (a laptop with a touch screen draws what it always did).
 * scale(w, h): the pixel ratio now. frame(ms): true when it changed.
 */
export function createPixels(preset, handheld) {
  if (preset !== 'mobile' || !handheld) return null;
  const q = new URLSearchParams(location.search), fixed = parseFloat(q.get('px')) * 1e6;   // ?px=1.3: this many megapixels, no steps
  const ladder = new PixelLadder(); let played = 0;
  if (!fixed) { ladder.brace(); addEventListener('pagehide', () => ladder.survived()); }
  return {
    ladder,
    get budget() { return fixed || ladder.budget; },
    scale(w, h) { return phoneScale(w, h, devicePixelRatio, this.budget); },
    frame(ms) { if (played < 30000 && ms > 0 && (played += Math.min(ms, 1000)) >= 30000) ladder.survived(); return !fixed && ladder.frame(ms); },
    reset() { ladder.reset(); },
    lighten() { return !fixed && ladder.lighten(); },
  };
}

/**
 * Leaving and coming back: another app, a call, the lock button. Browsers do not
 * always send the touchend for a finger that was down, stop drawing, and may keep
 * the sound; so: let go, pause, hold the sound. And the screen must not go dark
 * while you only steer, nor the page zoom under two thumbs.
 * @param o  leave(), back(), playing()
 */
export function keepAwakeAndTidy(o) {
  let lock = null, asked = false;
  const wake = async () => {
    if (lock || document.hidden || !o.playing()) return;
    try { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); } catch { lock = null; /* low battery, or not allowed */ }
  };
  const away = () => { if (o.playing()) o.leave(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else { o.back(); wake(); } });
  addEventListener('pagehide', away);
  matchMedia('(orientation:portrait)').addEventListener?.('change', (e) => { if (e.matches) away(); });      // held upright the game is covered: it must not run on behind that
  addEventListener('touchend', () => {                                  // needs a finger: full screen and landscape where the browser has them (Android)
    wake();
    if (asked || !o.playing()) return;
    asked = true;
    const root = document.documentElement;
    if (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches) screen.orientation?.lock?.('landscape').catch?.(() => {});
    else root.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }, { passive: true });
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, stop, { passive: false });   // iOS ignores user-scalable=no
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !e.target.closest?.('#gta-phone,#menu,#wardrobe,.t-drawer,#hud')) stop(e); }, { passive: false });
}
