/* The Focus bar (game/focus.js): a thin gold bar under the minimap, GTA V's
   special-ability meter. DOM only; the width is a transform, written when the
   bar has moved by half a percent -- no per-frame layout. */
export function createFocusHud(root = document.body) {
  const el = document.createElement('div');
  el.id = 'focus';
  el.innerHTML = '<i></i><span>FOCUS · Y</span>';
  root.appendChild(el);
  const fill = el.firstChild;
  let lastW = -1, lastOn = null, lastReady = null, lastShow = null;
  return {
    /** @param {{meter:number,on:boolean}} s  @param {boolean} show  @param {number} minStart */
    update(s, show, minStart) {
      if (show !== lastShow) { lastShow = show; el.classList.toggle('show', show); }
      if (!show) return;
      const w = Math.round(s.meter * 200) / 200;
      if (w !== lastW) { lastW = w; fill.style.transform = `scaleX(${w})`; }
      if (s.on !== lastOn) { lastOn = s.on; el.classList.toggle('on', s.on); }
      const ready = s.meter >= minStart;
      if (ready !== lastReady) { lastReady = ready; el.classList.toggle('ready', ready); }
    },
  };
}
