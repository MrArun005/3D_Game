/** Bike Rush on the screen: the place you are in, the road as a bar with everybody on it, points and their chain, and the result. The DOM is written only when a word changes. */
const CSS = `#rush{position:fixed;inset:0;z-index:42;pointer-events:none;color:#fff;font-family:"Barlow Condensed",sans-serif;opacity:0;transition:opacity .25s;text-shadow:0 2px 8px rgba(0,0,0,.6)}#rush.on{opacity:1}
#rush .pos{position:absolute;left:50%;top:max(16px,env(safe-area-inset-top));transform:translateX(-50%);text-align:center}#rush .pos b{font:italic 800 58px/.9 "Barlow Condensed",sans-serif}#rush .pos i{margin-left:12px;font:italic 700 26px/1 "Barlow Condensed",sans-serif;color:#ff5c8d}
#rush .bar{position:relative;width:min(420px,58vw);height:6px;border-radius:3px;background:rgba(10,14,22,.6);margin:8px auto 0}#rush .bar u{position:absolute;top:-4px;width:14px;height:14px;margin-left:-7px;border-radius:7px;background:#fff;box-shadow:0 0 0 2px #0b0e16}#rush .bar u.me{background:#ff2f6d;z-index:2;top:-6px;width:18px;height:18px;margin-left:-9px;border-radius:9px}
#rush .num{display:flex;gap:22px;justify-content:center;margin-top:9px;font-size:18px;font-weight:700;letter-spacing:.06em;font-variant-numeric:tabular-nums}#rush .num em{font-style:normal;color:#ffd24a}
#rush .big{position:absolute;left:0;right:0;top:34%;text-align:center;font:italic 800 120px/1 "Barlow Condensed",sans-serif;opacity:0;transition:opacity .3s}#rush .big.on{opacity:1;animation:rushbig .35s ease-out}@keyframes rushbig{from{transform:scale(1.5)}}
#rush .pop{position:absolute;left:0;right:0;top:27%;text-align:center;font:italic 800 34px/1.05 "Barlow Condensed",sans-serif;opacity:0;transition:opacity .25s}#rush .pop.on{opacity:1;animation:rushbig .22s ease-out}#rush .pop small{display:block;font-size:20px;color:#ffd24a;letter-spacing:.06em}
#rush .end{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(430px,88vw);padding:22px 26px;border-radius:6px;background:rgba(9,11,18,.9);border-left:5px solid #ff2f6d;display:none}#rush .end.on{display:block}#rush .end h2{margin:0 0 10px;font:italic 800 46px/1 "Barlow Condensed",sans-serif}
#rush .end p{display:flex;justify-content:space-between;margin:0;padding:4px 0;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums;border-top:1px solid rgba(255,255,255,.1)}#rush .end p.you{color:#ffd24a}#rush .end p.sum{color:#aeb9ca;font-size:16px}#rush .end p.cash{font-size:26px;font-weight:800;color:#59d98c}
body.filming #rush,body.photo #rush{opacity:0}body.touch #rush .pos{top:52px}body.touch #rush .pos b{font-size:38px}body.touch #rush .big{font-size:80px}body.touch #rush .pop{font-size:24px;top:30%}@media(max-height:460px){#rush .end{padding:10px 18px}#rush .end h2{font-size:30px;margin:0 0 4px}#rush .end p{font-size:15px;padding:2px 0}}`;
export const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const TH = ['', 'st', 'nd', 'rd', 'th'];
export class RushHud {
  #make() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const e = this.el = document.createElement('div'); e.id = 'rush'; e.innerHTML = '<div class="pos"><b></b><i></i><div class="bar"><u></u><u></u><u></u><u class="me"></u></div><div class="num"><span></span><span></span><em></em></div></div><div class="big"></div><div class="pop"></div><div class="end"></div>'; document.body.append(e);
    const q = (c) => e.querySelector(c); [this.b, this.i, this.bigE, this.popE, this.endE] = ['.pos b', '.pos i', '.big', '.pop', '.end'].map(q); this.dots = [...e.querySelectorAll('.bar u')]; [this.t, this.p, this.m] = q('.num').children; this.old = {};
  }
  #put(el, k, v) { if (this.old[k] !== v) { this.old[k] = v; el.textContent = v; } }
  show(on) { if (on && !this.el) this.#make(); if (!this.el) return; this.el.classList.toggle('on', on); this.endE.classList.remove('on'); this.popE.classList.remove('on'); if (!on) this.bigE.classList.remove('on'); }
  #flash(el, ms, k) { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(this[k]); if (ms) this[k] = setTimeout(() => el.classList.remove('on'), ms); }
  big(t, short = false) { this.bigE.textContent = t; this.#flash(this.bigE, short ? 700 : 2600, '_big'); }
  pop(name, pts, mult) { this.popE.textContent = name; if (pts) { const s = document.createElement('small'); s.textContent = `+${pts}${mult > 1 ? `  ×${mult}` : ''}`; this.popE.append(s); } this.#flash(this.popE, 1300, '_pop'); }
  set(o) {
    this.#put(this.b, 'b', String(o.place)); this.#put(this.i, 'i', `${TH[o.place].toUpperCase()} OF ${o.of}`); this.#put(this.t, 't', clock(o.time)); this.#put(this.p, 'p', `${o.points.toLocaleString('en-US')} PTS`); this.#put(this.m, 'm', o.mult > 1 ? `×${o.mult}` : '');
    [...o.others, o.at].forEach((a, i) => { const x = `${(Math.min(1, Math.max(0, a)) * 100).toFixed(1)}%`, d = this.dots[i]; if (d && this.old[`d${i}`] !== x) d.style.left = this.old[`d${i}`] = x; });
  }
  result(r) {
    const row = (a, b, c = '') => { const p = document.createElement('p'); p.className = c; for (const t of [a, b]) { const s = document.createElement('span'); s.textContent = t; p.append(s); } return p; }, h = document.createElement('h2'); h.textContent = r.place === 1 ? 'YOU WON' : `${r.place}${TH[r.place].toUpperCase()} PLACE`;
    this.endE.replaceChildren(h, ...r.rows.map((q, i) => row(`${i + 1}  ${q.name}`, clock(q.time), q.you ? 'you' : '')), row(`Close passes ${r.close} · Kicked off ${r.kicks} · Falls ${r.falls}`, `${Math.round(r.top * 3.6)} km/h`, 'sum'), row(r.first ? 'Your best lap' : `Your best ${clock(r.best)}`, `${r.points.toLocaleString('en-US')} pts`, 'sum'), row('Paid', `$${r.cash.toLocaleString('en-US')}`, 'cash')); this.endE.classList.add('on'); this.popE.classList.remove('on');
  }
}
