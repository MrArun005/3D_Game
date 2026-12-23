// Share of building area by surface kind (2-08). Run after census.mjs.
import {registerHooks} from 'node:module';import fs from 'node:fs';
registerHooks({resolve:(i,c,n)=>n(i==='three'?'three/webgpu':i,c)});globalThis.self=globalThis;
const {buildTokyoLot}=await import('../../../../src/world/tokyoTypes.js');
// share of upright area per surf kind over the street's own plots (m2)
const b=JSON.parse(fs.readFileSync((await import('node:os')).tmpdir()+'/tokyo-buildings.json')).filter(x=>x.type!=='lane'&&!x.hero);const A={};let tot=0;
for(const q of b.slice(0,200)){const r=buildTokyoLot(q.seed,q.d/2,q.w/2,q.h,{force:q.type});const g=r.geo,p=g.attributes.position,s=g.attributes.surf,I=g.index;for(let i=0;i<I.count;i+=3){const a=[0,1,2].map(j=>I.getX(i+j)),v=a.map(k=>[p.getX(k),p.getY(k),p.getZ(k)]);const u=[0,1,2].map(k=>v[1][k]-v[0][k]),w=[0,1,2].map(k=>v[2][k]-v[0][k]);const ar=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;const k=s?Math.floor(s.getX(a[0])):-1;A[k]=(A[k]??0)+ar;tot+=ar;}}
console.log(Object.entries(A).map(([k,v])=>`surf ${k}: ${(100*v/tot).toFixed(1)}%`).join('  '));
