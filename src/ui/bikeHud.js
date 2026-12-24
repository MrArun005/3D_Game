/** Speed and what is left in your legs, bottom right, while you ride. No gears, no rev counter. The DOM is written only when a figure changes. */
const CSS = `#bikehud{position:fixed;z-index:41;right:max(28px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));width:168px;color:#fff;text-align:right;pointer-events:none;opacity:0;transition:opacity .2s;text-shadow:0 1px 6px rgba(0,0,0,.65)}
#bikehud.on{opacity:1}#bikehud b{font:italic 800 62px/.9 "Barlow Condensed",sans-serif;font-variant-numeric:tabular-nums}#bikehud small{margin-left:6px;font-size:12px;font-weight:600;letter-spacing:.14em;color:#c9d4e4}
#bikehud i{display:block;height:5px;margin-top:8px;border-radius:3px;background:rgba(10,14,22,.55);overflow:hidden}#bikehud u{display:block;height:100%;width:100%;transform-origin:100% 0;background:#ffd24a}#bikehud.spent u{background:#ff6b5a}
#bikehud em{display:block;margin-top:5px;font:600 10px/1 inherit;font-style:normal;letter-spacing:.2em;color:#a9b6c8}
body.filming #bikehud,body.photo #bikehud,body.idlecam #bikehud{opacity:0}body.touch #bikehud{right:50%;transform:translateX(50%);bottom:auto;top:max(8px,env(safe-area-inset-top));width:120px;text-align:center}body.touch #bikehud b{font-size:34px}`;
const STUNTS = `#bikestunt{position:fixed;z-index:41;left:50%;top:21%;transform:translateX(-50%);text-align:center;color:#fff;pointer-events:none;opacity:0;transition:opacity .25s;text-shadow:0 2px 10px rgba(0,0,0,.7);font:italic 800 34px/1 "Barlow Condensed",sans-serif;letter-spacing:.02em;white-space:nowrap}
#bikestunt.on{opacity:1}#bikestunt.kick b{animation:bikekick .28s ease-out}#bikestunt b{display:block}#bikestunt small{display:block;margin-top:6px;font:600 16px/1 "Barlow Condensed",sans-serif;letter-spacing:.12em;color:#ffd24a;font-variant-numeric:tabular-nums}
#bikestunt.bank b{color:#ffd24a}#bikestunt.lost b,#bikestunt.lost small{color:#ff6b5a}@keyframes bikekick{from{transform:scale(1.35)}}
body.filming #bikestunt,body.photo #bikestunt{opacity:0}body.touch #bikestunt{top:96px;font-size:24px}`;
export class BikeHud {
  show(on, engine = this.engine) {
    if (this.engine !== engine) { this.engine = engine; this.ct = null; this.gear = undefined; }
    if (on && !this.el) { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); this.el = document.createElement('div'); this.el.id = 'bikehud'; this.el.innerHTML = '<b>0</b><small>KM/H</small><i><u></u></i><em>LEGS</em>'; document.body.append(this.el); this.b = this.el.querySelector('b'); this.c = this.el.querySelector('em'); this.u = this.el.querySelector('u'); }
    if (this.on !== on) { this.on = on; this.el?.classList.toggle('on', on); }
  }
  /** What a stunt was called and what it brought (game/stunts.js): { kind: 'stunt'|'bank'|'lost', name, pts, mult, cash, clean }. */
  stunt(e) {
    if (!this.st) { const s = document.createElement('style'); s.textContent = STUNTS; document.head.append(s); this.st = document.createElement('div'); this.st.id = 'bikestunt'; this.st.innerHTML = '<b></b><small></small>'; document.body.append(this.st); }
    const [a, b] = this.st.children; a.textContent = e.kind === 'stunt' ? e.name : e.kind === 'bank' ? `STUNTS +$${e.cash.toLocaleString()}` : 'CHAIN LOST'; b.textContent = e.kind === 'stunt' ? `${e.clean ? 'CLEAN  ' : ''}+${e.pts}   ×${e.mult}` : e.kind === 'bank' ? `${e.pts.toLocaleString()} × ${e.mult}` : `${e.pts.toLocaleString()} PTS`;
    this.st.className = 'on'; void this.st.offsetWidth; this.st.className = `on kick ${e.kind}`; clearTimeout(this.gone); this.gone = setTimeout(() => { this.st.className = ''; }, e.kind === 'stunt' ? 2900 : 2400);
  }
  /** The chain that is not in the bank yet, under the legs. */
  chain(pts, mult) { const t = pts ? `CHAIN ${pts.toLocaleString()} ×${mult}` : this.engine ? `BOOST · GEAR ${this.gear || 1}` : 'LEGS'; if (this.c && t !== this.ct) this.c.textContent = this.ct = t; }
  set(v, legs, spent, gear = 0) {
    if (gear && gear !== this.gear) { this.gear = gear; this.ct = null; }
    const k = Math.round(Math.abs(v) * 3.6), l = Math.round(legs * 100); if (k !== this.k) this.b.textContent = this.k = k;
    if (l !== this.l) { this.l = l; this.u.style.transform = `scaleX(${l / 100})`; } if (spent !== this.s) { this.s = spent; this.el.classList.toggle('spent', spent); }
  }
}
