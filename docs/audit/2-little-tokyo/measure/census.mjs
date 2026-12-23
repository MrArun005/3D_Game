// node docs/audit/2-little-tokyo/measure/census.mjs [--full] : builds the city in node and counts building types, triangles a chunk, neighbours, rooftop signs, lamp glows and props. Run it first: the others read its list.
import { registerHooks } from 'node:module'; import fs from 'node:fs';
globalThis.LOG={b:[],art:[],form:[]};
registerHooks({ load(u,c,n){ const r=n(u,c); if(u.endsWith('/src/world/districtWorld.js')){ let s=String(r.source);
 const rep=(a,b)=>{ if(!s.includes(a)) throw Error('no '+a); s=s.replace(a,b); };
 rep("tokyoParts.push(b.geo);\n          const _p","globalThis.LOG.b.push({type:g.plan==='lane'?'lane':b.type,plan:g.plan??null,hero:hero??null,near,x:sx,z:sz,w:2*fhd,d:2*fhw,h:b.height,ang:bl.angle-rot,tris:(b.geo.index?b.geo.index.count:b.geo.attributes.position.count)/3,boards:b.boards.length,fl:b.floors,screens:b.boards.filter(q=>q.kind==='s').length,block:bl.id,k,geo:globalThis.KEEP?b.geo.clone():null,M:M.clone(),seed});\n tokyoParts.push(b.geo);\n          const _p");
 rep("const b = buildArt(style,","globalThis.LOG.art.push({style,d:bl.district,x:wx,z:wz});const b = buildArt(style,");
 r.source=s;} return r; } });
process.argv.push();
const I=await import('../../../../tools/inspect-world.mjs'); const THREE=I.THREE;
const { DistrictWorld }=await import('../../../../src/world/districtWorld.js');
const cost=new Map(); const up=DistrictWorld.prototype.update;
DistrictWorld.prototype.update=function(...a){ const r=up.apply(this,a);
 for(const [k,g] of this.chunks){ if(cost.has(k)) continue; const c={tokyo:0,regent:0,other:{},draws:0,names:[]}; g.traverse(o=>{ if(!(o.isMesh||o.isLine))return; c.draws++; const G=o.geometry; const t=(G.index?G.index.count:G.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:1); if(o.name==='tokyo')c.tokyo=t; const nm=o.name||o.material?.name||'?'; c.other[nm]=(c.other[nm]??0)+t;}); const rg=this.regentMeshes.get(k); if(rg){c.regent=rg.mesh.geometry.index?rg.mesh.geometry.index.count/3:rg.mesh.geometry.attributes.position.count/3;c.draws++;} cost.set(k,c);} return r; };
const W=await I.bootWorld({full:process.argv.includes('--full')});
const by={}; for(const b of LOG.b) (by[b.type]??=[]).push(b);
console.log('tokyo buildings',LOG.b.length,'unplanned',LOG.b.filter(b=>!b.plan).length,'hero',LOG.b.filter(b=>b.hero).map(b=>b.type+'@'+b.block));
for(const [t,l] of Object.entries(by)) console.log(t,l.length,'tris mean',Math.round(l.reduce((a,b)=>a+b.tris,0)/l.length),'max',Math.max(...l.map(b=>b.tris)),'h',Math.min(...l.map(b=>b.h)).toFixed(0)+'-'+Math.max(...l.map(b=>b.h)).toFixed(0));
const ac={}; for(const a of LOG.art){const q=a.d+'/'+a.style;ac[q]=(ac[q]??0)+1;} console.log('art',ac);
const L=[...cost].map(([k,c])=>({k,...c})).filter(c=>c.tokyo||c.regent).sort((a,b)=>b.tokyo+b.regent-a.tokyo-a.regent);
for(const c of L) console.log(c.k,'tokyo',Math.round(c.tokyo),'regent',Math.round(c.regent),'draws',c.draws);
console.log('sum tokyo',L.reduce((a,c)=>a+c.tokyo,0),'regent',L.reduce((a,c)=>a+c.regent,0));
let ring=0,rk; for(const c of L){const [i,j]=c.k.split(',').map(Number);let s=0;for(const d of L){const [p,q]=d.k.split(',').map(Number);if(Math.abs(p-i)<=1&&Math.abs(q-j)<=1)s+=d.tokyo+d.regent;}if(s>ring){ring=s;rk=c.k;}} console.log('worst 3x3',rk,ring);
/* distinct neighbours */
let same=0,n=0;for(const b of LOG.b.filter(b=>b.plan!=='lane')){let bd=1e9,bn;for(const o of LOG.b){if(o===b||o.plan==='lane'||o.block!==b.block||Math.abs(Math.sin(o.ang-b.ang))>.1||Math.cos(o.ang-b.ang)<0)continue;const d=Math.hypot(o.x-b.x,o.z-b.z);if(d<bd){bd=d;bn=o}}if(bn&&bd<25){n++;if(bn.type===b.type)same++;}}console.log('street neighbours same type',same,'/',n);
/* billboards */
const {roofsNear}=await import('../../../../src/world/districtWorld.js'); const all=W.solids;
for(const [i,r] of roofsNear(W.district,2350,1350,350,9).entries()){ const real=all.filter(b=>{const dx=r.x-b.x,dz=r.z-b.z,c=Math.cos(b.angle),s=Math.sin(b.angle);return Math.abs(dx*c+dz*s)<b.hw&&Math.abs(dz*c-dx*s)<b.hd;}).map(b=>`${b.height.toFixed(1)} (off ${Math.hypot(b.x-r.x,b.z-r.z).toFixed(1)})`);
 const w=Math.min(22,r.w*.8); const nx=-Math.sin(r.angle),nz=Math.cos(r.angle); const ex=r.x+nx*(r.d/2+.3),ez=r.z+nz*(r.d/2+.3); const inside=[];for(const u of [-1,-.5,0,.5,1]){const px=ex+Math.cos(r.angle)*u*w/2,pz=ez-Math.sin(r.angle)*u*w/2;inside.push(all.some(b=>{const dx=px-b.x,dz=pz-b.z,c=Math.cos(b.angle),s=Math.sin(b.angle);return Math.abs(dx*c+dz*s)<b.hw&&Math.abs(dz*c-dx*s)<b.hd&&b.height>r.h-w/4})?'in':'out');}
 console.log(i<3?'neon':'screen','assumed h',r.h.toFixed(1),'real',real.join('|')||'none','angle',(r.angle*180/Math.PI).toFixed(0),'facing error deg',(2*r.angle*180/Math.PI).toFixed(0),'plot',r.w.toFixed(0)+'x'+r.d.toFixed(0),i<3?'':inside.join(','),r.x.toFixed(0),r.z.toFixed(0)); }
/* far lamps */
const {farLampHeads}=await import('../../../../src/world/dressing.js'); const heads=farLampHeads(W.district); const lamps=W.props.filter(p=>/lamp|lantern/.test(p.name)).map(p=>[p.m.elements[12],p.m.elements[14]]); const g=new Map();for(const l of lamps){const q=(l[0]>>3)+','+(l[1]>>3);(g.get(q)??g.set(q,[]).get(q)).push(l);} let miss=0,inC=0;const kept=W.world.keptCells; for(const h of heads){const k=Math.floor(h.x/256)+','+Math.floor(h.z/256);if(kept&&!kept.has(k))continue;inC++;let ok=false;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const l of g.get(((h.x>>3)+i)+','+((h.z>>3)+j))??[])if(Math.hypot(l[0]-h.x,l[1]-h.z)<3.5)ok=true;if(!ok)miss++;} console.log('far heads',heads.length,'in built cells',inC,'no lamp within 3.5m',miss,'lamps',lamps.length);
const pc={};for(const p of W.props)if(W.district.districtAt(p.m.elements[12],p.m.elements[14])==='LITTLE TOKYO')pc[p.name]=(pc[p.name]??0)+1;console.log('kit props in LT',pc);
console.log('places',W.district.places.length,'in LT/inside play',W.district.places.filter(p=>!W.district.play||W.district.play.inside?.(p.x,p.y)||W.district.play.probe(p.x,p.y).d<0).length);
fs.writeFileSync((await import('node:os')).tmpdir()+'/tokyo-buildings.json',JSON.stringify(LOG.b.map(({M,geo,...b})=>b))); process.exit(0);
