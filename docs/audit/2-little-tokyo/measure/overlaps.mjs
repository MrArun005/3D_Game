// Overlapping visible faces within 1.5 mm in up to 12 buildings a type, and place signs in the road (findings 2-05, 2-18).
import { registerHooks } from 'node:module'; import fs from 'node:fs';
globalThis.KEEP=1;globalThis.LOG={b:[],art:[],form:[]};
registerHooks({ load(u,c,n){ const r=n(u,c); if(u.endsWith('/src/world/districtWorld.js')){ let s=String(r.source);
 const rep=(a,b)=>{ if(!s.includes(a)) throw Error('no '+a); s=s.replace(a,b); };
 rep("tokyoParts.push(b.geo);\n          const _p","globalThis.LOG.b.push({type:g.plan==='lane'?'lane':b.type,plan:g.plan??null,hero:hero??null,near,x:sx,z:sz,w:2*fhd,d:2*fhw,h:b.height,ang:bl.angle-rot,tris:(b.geo.index?b.geo.index.count:b.geo.attributes.position.count)/3,boards:b.boards.length,block:bl.id,k,geo:globalThis.KEEP?b.geo.clone():null,M:M.clone(),seed});\n tokyoParts.push(b.geo);\n          const _p");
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
console.log('=== coplanar');
const V=()=>new THREE.Vector3(); const tot={};
function tris(g){const p=g.attributes.position,c=g.attributes.color,s=g.attributes.surf,n=g.index?g.index.count:p.count,o=[];for(let i=0;i<n;i+=3){const ix=[0,1,2].map(j=>g.index?g.index.getX(i+j):i+j);const v=ix.map(q=>V().fromBufferAttribute(p,q));const N=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));const A=N.length()/2;if(A<1e-4)continue;N.normalize();o.push({v,N,A,c:[c.getX(ix[0]),c.getY(ix[0]),c.getZ(ix[0])].map(x=>x.toFixed(2)).join(),s:s?Math.round(s.getX(ix[0])):0,i:i/3});}return o;}
const inT=(p,t,m)=>{for(let i=0;i<3;i++){const a=t.v[i],b=t.v[(i+1)%3];const e=b.clone().sub(a),L=e.length();if(e.cross(p.clone().sub(a)).dot(t.N)/L<m)return false;}return true;};
const ray=new THREE.Ray(),h=V();
let seen={}; for(const b of LOG.b){ const q=seen[b.type]=(seen[b.type]??0)+1; if(q>12)continue; const T=tris(b.geo),B=new Map();for(const t of T){const k=t.N.toArray().map(x=>Math.round(x*50)).join()+'|';const d=t.N.dot(t.v[0]);t.d=d;for(const e of [Math.floor(d/.01),Math.floor(d/.01)+1])(B.get(k+e)??B.set(k+e,[]).get(k+e)).push(t);}
 let area=0,ex=null;const done=new Set();for(const t of T){if(done.has(t))continue;const k=t.N.toArray().map(x=>Math.round(x*50)).join()+'|'+Math.floor(t.d/.01);const c=V().add(t.v[0]).add(t.v[1]).add(t.v[2]).divideScalar(3);for(const o of B.get(k)??[]){if(o===t||Math.abs(o.d-t.d)>.0015||(o.c===t.c&&o.s===t.s))continue;if(!inT(c,o,.03))continue;ray.origin.copy(c).addScaledVector(t.N,.004);ray.direction.copy(t.N);let hid=false;for(const w of T)if(w!==t&&w!==o&&ray.intersectTriangle(w.v[0],w.v[1],w.v[2],false,h)&&h.distanceTo(ray.origin)<.6){hid=true;break;}if(hid)continue;done.add(t);area+=Math.min(t.A,o.A);ex??=[c.toArray().map(x=>+x.toFixed(2)),t.N.toArray().map(x=>+x.toFixed(1)),t.c+'/'+t.s,o.c+'/'+o.s,(t.d-o.d).toFixed(4),'A',Math.min(t.A,o.A).toFixed(2)];break;}}
 const r=tot[b.type]??={n:0,hit:0,area:0,ex:[]};r.n++;if(area>.05){r.hit++;r.area+=area;if(r.ex.length<4)r.ex.push(ex.join(' ')+' seed '+b.seed+' '+b.w.toFixed(1)+'x'+b.d.toFixed(1)+'x'+b.h.toFixed(0));}}
for(const [k,v] of Object.entries(tot)){console.log(k,v.n,'with visible coplanar',v.hit,'area',v.area.toFixed(1));v.ex.forEach(e=>console.log('   ',e));}
const {inBuilding}=await import('../../../../src/world/frontage.js');let ib=0,ir=0;const D=W.district,bad=[];for(const p of D.places){const b=inBuilding(D,p.x,p.y,0),r=D.tarmacDepth(p.x,p.y)<0;if(b)ib++;if(r)ir++;if(b||r)bad.push((p.name??p.type)+(b?' in building':' in road'));}console.log('totems',D.places.length,'in building',ib,'in road',ir,bad.slice(0,20));
process.exit(0);
