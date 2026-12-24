// Session 5's docs/audit/5-city-and-story/repro/traffic-rules.mjs (1cfd3b9), unchanged but for two additions at the end: the rule `noend` (nobody turns into a dead end) and a door into #extendGraph for probe-folds.mjs.
/**
 * Trial rules for finding 5-01, laid over src/game/traffic.js while it loads. The file itself is not changed.
 *   RULES=fold+turn node --import ./docs/audit/5-city-and-story/repro/traffic-rules.mjs <script> ...
 *   fold  A  a path starts where the turn ended, never at a bend point behind it
 *   own   B  a car that is not going my way holds me only if it stands on my own path
 *   turn  C  cars that wait for one another in a ring: after 6 s the lowest number goes first, at 3 m/s
 *   room  E  a car is put down only where there is room, as a bus already is
 *   box   D  nobody enters a junction while somebody crossing is in it, or without room behind it (tried, makes it worse)
 * With RULES empty the game runs as it is; only notes are kept (v._by: which car holds me, v._how, v._lead, v._red).
 */
import { registerHooks } from 'node:module';
globalThis.RULE = new Set((process.env.RULES ?? '').split('+').filter(Boolean)); globalThis.trafficEdits = 0; globalThis.knots = 0; globalThis.trafficLines = [];
const sub = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('traffic.js has changed, not found once: ' + a.slice(0, 70)); globalThis.trafficEdits++; return s.split(a).join(b); };
/* the point of `path` at s, and is (x, z) within r of it between s0 and s1? */
const onPath=(P,x,z,s0,s1,r)=>{for(let k=1;k<P.length;k++){const a=P[k-1],b=P[k];if(b[2]<s0)continue;if(a[2]>s1)break;const vx=b[0]-a[0],vz=b[1]-a[1],l=vx*vx+vz*vz||1,L=Math.sqrt(l),lo=Math.max(0,(s0-a[2])/L),hi=Math.min(1,(s1-a[2])/L),u=Math.max(lo,Math.min(hi,((x-a[0])*vx+(z-a[1])*vz)/l)),dx=a[0]+vx*u-x,dz=a[1]+vz*u-z;if(dx*dx+dz*dz<r*r)return true}return false};
const samples=(P,s0,s1)=>{const out=[];let k=1;for(let s=s0;s<=s1;s+=2){while(k<P.length-1&&P[k][2]<s)k++;const a=P[k-1],b=P[k],u=Math.max(0,Math.min(1,(s-a[2])/((b[2]-a[2])||1)));out.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])}return out};
/* rule `own`: a car that does not go my way holds me only if it stands on my own path */
if(RULE.has('own')) globalThis.skipStraight=(car,o,along,side,T)=>{const c=Math.cos(car.yaw-o.yaw);return c<0.5&&!onPath(car.path,o.x,o.z,car.s,car.s+along+6,2.2)};
/* rule `turn`: cars that wait for one another in a ring for 6 s: the one with the lowest number goes first, past the others */
if(RULE.has('turn')) globalThis.knot=(T,car,lead,step)=>{ if(car._pass>0){if(!car._red)car._pass-=step;return true} if(lead>=.5||car.speed>.3){car._kn=0;return false} car._kn=(car._kn??0)+step; if(car._kn<6||car._red)return false; let q=car._by,n=0,me=T.cars.indexOf(car);while(q&&q!=='player'&&q!==car&&n++<40){if((q._lead??9)>=.5||T.cars.indexOf(q)<me)return false;q=q._by} if(q===car){car._pass=5;car._kn=0;knots++;return true}return false}; globalThis.knots=0;
/* rule `box`: nobody enters a junction while somebody whose way through crosses mine is in it, or while there is no room behind it */
if(RULE.has('box')) globalThis.extra=(T,car,gate,t,step,lead)=>{ if(car._zone&&(car.s>car._zone[1]+car.spec.L/2||car._zone[2]!==car.path))car._zone=null; if(!gate||gate.end===undefined||car.hunt)return null; const gs=gate.s-(car.spec.stopBack||0),gap=gs-car.s; if(gap<-0.1||gap>car.speed*car.speed/9+4||car._zone?.[0]===gate.s)return null; if(car._red)return null;
  const s0=gate.s,s1=gate.end; const mine=samples(car.path,s0,s1);
  for(const o of T.cars){if(o===car||!o.live||Math.hypot(o.x-car.x,o.z-car.z)>90)continue;
    if(o.speed<1.5&&onPath(car.path,o.x,o.z,s0+2,s1+car.spec.L/2+8+(o.spec.L/2),2.0))return{hold:gs,limit:Math.sqrt(Math.max(0,gap)*9)};
    if(o._zone&&o._zone[2]===o.path){const from=Math.max(o.s-o.spec.L/2,o._zone[0]);if(o._zone[4]===gate.edge)continue;const his=samples(o.path,Math.max(0,from),o._zone[1]);if(mine.some(a=>his.some(b=>(a[0]-b[0])**2+(a[1]-b[1])**2<2.6*2.6)))return{hold:gs,limit:Math.sqrt(Math.max(0,gap)*9)}}}
  car._zone=[gate.s,s1,car.path,0,gate.edge];return null}; registerHooks({ load(url, ctx, next) { const r=next(url,ctx); if(!url.endsWith('/game/traffic.js')) return r; let s=String(r.source);
  s = sub(s,"if (side < 2.2) { nearest = along;","if (side < 2.2 && !globalThis.skipStraight?.(car, other, along, side, this)) { car._by = other; car._how = 'straight'; nearest = along;");
  s = sub(s,"{ nearest = ps; leaderSpeed","{ car._by = other; car._how = 'path'; nearest = ps; leaderSpeed");
  s = sub(s,"side < 2.2 && along < nearest) { nearest = along;","side < 2.2 && along < nearest) { car._by = 'player'; nearest = along;");
  s = sub(s,"    const minGap = 8.0;","    car._by = null; const minGap = 8.0;");
  s = sub(s,"      const lead = this.#leaderLimit(car, player);","      let lead = this.#leaderLimit(car, player); car._red = hold !== null; car._lead = lead; if (globalThis.knot?.(this, car, lead, step)) lead = Math.max(lead, 3); { const y = globalThis.extra?.(this, car, gate, t, step, lead); if (y) { lead = y.lead ?? lead; if (y.hold !== undefined) hold = hold === null ? y.hold : Math.min(hold, y.hold); if (y.limit !== undefined) limit = Math.min(limit, y.limit); } }");
  s = sub(s,"    const gated = cut > 3;","    const from = RULE.has('fold') && car.path.length > 1 ? (car.entryD ?? 0) : 0; const gated = cut > from + 3;");
  s = sub(s,"      run = total;\n      this.#push(car, line[i]);","      run = total;\n      if (from === 0 || total > from + 0.5 || i === line.length - 1 && !gated && total > from) this.#push(car, line[i]);");
  s = sub(s,"    const entry = this.#advance(nline, Math.min(ne.width / 2 + 1.2, (ne.length || 20) * 0.35));","    car.entryD = Math.min(ne.width / 2 + 1.2, (ne.length || 20) * 0.35, this.#edgeLen(nline)); const entry = this.#advance(nline, Math.min(ne.width / 2 + 1.2, (ne.length || 20) * 0.35));");
  s = sub(s,"      car.gates.push({ s: car.pathLen, node: [far, 0],","      car.gates.push({ edge: car.edge * 2 + (e.a === car.node ? 1 : 0), s: car.pathLen, node: [far, 0],");
  s = sub(s,"    car.node = far;\n    car.edge = next;","    if (car.gates.length) { const g = car.gates[car.gates.length - 1]; if (g.end === undefined || !gated) g.end = car.pathLen; }\n    car.node = far;\n    car.edge = next;");
  s = sub(s,"|| !(car.spec.long || o.spec?.long)) continue;","|| !(RULE.has('room') || car.spec.long || o.spec?.long)) continue;");
  s = sub(s,"filter((id) => id !== car.edge);","filter((id) => id !== car.edge).filter((id, i, all) => { if (!RULE.has('noend')) return true; const dead = (q) => { const g = this.E[q]; return (this.adj.get(g.a === far ? g.b : g.a) ?? []).length < 2; }; return !dead(id) || all.every(dead); });");
  s = s.replace("  #extendGraph(car) {","  __ext(car) { this.#extendGraph(car); }\n  __pick = null;\n  #extendGraph(car) {").replace("const next = cand.length ?","const next = this.__pick !== null && this.__pick !== undefined ? this.__pick : cand.length ?"); 
  return { ...r, source: s }; } });
