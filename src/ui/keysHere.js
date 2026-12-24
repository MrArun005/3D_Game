/**
 * The game inside another page (2026-12-24): its keys go to that page until the
 * game is clicked, and nothing said so: "M does not work". It asks for the keys
 * as soon as the pointer is over it, and while it has not got them it says what to do.
 * In a page of its own, and on a phone, it does nothing.
 */
export function keysHere(win = window, touch = false) {
  if (touch || win.self === win.top) return null;
  const doc = win.document, el = doc.createElement('div'); el.id = 'keys-here'; el.textContent = 'CLICK THE GAME TO USE THE KEYS';
  el.style.cssText = 'position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:99999;pointer-events:none;padding:12px 20px;border-radius:10px;background:rgba(10,12,20,.86);color:#fff;font:700 16px system-ui,sans-serif;letter-spacing:.06em;white-space:nowrap'; doc.body.appendChild(el);
  const show = () => { el.style.display = doc.hasFocus() ? 'none' : 'block'; }, ask = () => { if (!doc.hasFocus()) { win.focus(); show(); } };
  for (const e of ['focus', 'blur']) win.addEventListener(e, show); for (const e of ['pointerenter', 'pointerover', 'pointerdown']) doc.addEventListener(e, ask, true);
  win.setInterval(show, 1000); ask(); show(); return { el, show };
}
