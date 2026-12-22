/** Speed and what is left in your legs, bottom right, while you ride. No gears, no rev counter. The DOM is written only when a figure changes. */
const CSS = `#bikehud{position:fixed;z-index:41;right:max(28px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));width:168px;color:#fff;text-align:right;pointer-events:none;opacity:0;transition:opacity .2s;text-shadow:0 1px 6px rgba(0,0,0,.65)}
#bikehud.on{opacity:1}#bikehud b{font:italic 800 62px/.9 "Barlow Condensed",sans-serif;font-variant-numeric:tabular-nums}#bikehud small{margin-left:6px;font-size:12px;font-weight:600;letter-spacing:.14em;color:#c9d4e4}
#bikehud i{display:block;height:5px;margin-top:8px;border-radius:3px;background:rgba(10,14,22,.55);overflow:hidden}#bikehud u{display:block;height:100%;width:100%;transform-origin:100% 0;background:#ffd24a}#bikehud.spent u{background:#ff6b5a}
#bikehud em{display:block;margin-top:5px;font:600 10px/1 inherit;font-style:normal;letter-spacing:.2em;color:#a9b6c8}
body.filming #bikehud,body.photo #bikehud,body.idlecam #bikehud{opacity:0}body.touch #bikehud{right:50%;transform:translateX(50%);bottom:auto;top:max(8px,env(safe-area-inset-top));width:120px;text-align:center}body.touch #bikehud b{font-size:34px}`;
export class BikeHud {
  show(on) {
    if (on && !this.el) { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); this.el = document.createElement('div'); this.el.id = 'bikehud'; this.el.innerHTML = '<b>0</b><small>KM/H</small><i><u></u></i><em>LEGS</em>'; document.body.append(this.el); this.b = this.el.querySelector('b'); this.u = this.el.querySelector('u'); }
    if (this.on !== on) { this.on = on; this.el?.classList.toggle('on', on); }
  }
  set(v, legs, spent) {
    const k = Math.round(Math.abs(v) * 3.6), l = Math.round(legs * 100); if (k !== this.k) this.b.textContent = this.k = k;
    if (l !== this.l) { this.l = l; this.u.style.transform = `scaleX(${l / 100})`; } if (spent !== this.s) { this.s = spent; this.el.classList.toggle('spent', spent); }
  }
}
