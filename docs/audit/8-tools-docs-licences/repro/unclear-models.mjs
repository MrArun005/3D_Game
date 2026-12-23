// How often the city places the models without a proven source. Run in the repository root: node docs/audit/8-tools-docs-licences/repro/unclear-models.mjs [--full --hosted]
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
globalThis.USE={}; globalThis.hit=(n)=>{USE[n]=(USE[n]??0)+1;return n;};
registerHooks({load(u,c,n){const r=n(u,c);if(r.source&&u.includes('/src/world/')){let s=String(r.source);const o=s;
 if(u.endsWith('tokyoTowers.js'))s=s.replace('return { geo, height: best.t.h * sy, name: best.t.name };','hit(best.t.name); return { geo, height: best.t.h * sy, name: best.t.name };');
 if(u.endsWith('terraceModels.js'))s=s.replace('fits.push({ t, sx','fits.push({ n, t, sx').replace('const { t, sx, sy, sz } = pick;','const { t, sx, sy, sz } = pick; hit(pick.n);');
 if(u.endsWith('industrialYard.js'))s=s.replace('return parts.length ? { parts, height: 12 } : null;','if(parts.length){hit("yard plots");for(const p of place)hit(p.name);} return parts.length ? { parts, height: 12 } : null;');
 if(s!==o)r.source=s;}return r;}});
const {bootWorld}=await import(pathToFileURL(process.cwd()+'/tools/inspect-world.mjs'));
const w=await bootWorld({full:process.argv.includes('--full'),landmarks:!process.argv.includes('--hosted')});
const {buildBeach}=await import(pathToFileURL(process.cwd()+'/src/world/beach.js'));const {InstanceBatch}=await import(pathToFileURL(process.cwd()+'/src/world/catalogue.js'));const {manifest,THREE}=await import(pathToFileURL(process.cwd()+'/tools/inspect-world.mjs'));InstanceBatch.prototype.add=function(n){hit('beach:'+n)};InstanceBatch.prototype.emit=async()=>null;try{buildBeach(new THREE.Scene(),w.district,true,{assets:new Map(Object.entries(manifest).map(([k,def])=>[k,{def}])),materials:new Map(),fetchLevel:async()=>[]},w.world.things)}catch(e){console.log('beach stopped:',e.message)}
for(const p of w.props) if(/double_lantern|cafe_terrace|balustrade|yacht|luxury|neon|shrub_blockout/.test(p.name))hit(p.name);
console.log(process.argv.slice(2).join(' ')||'compact',JSON.stringify(USE),'props',w.props.length,'solids',w.solids.length);process.exit(0);
