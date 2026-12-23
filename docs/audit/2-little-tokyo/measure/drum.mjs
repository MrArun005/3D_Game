// The drum building: how far its wing is shifted from its shop panes (2-14).
import fs from 'node:fs';import { registerHooks } from 'node:module';registerHooks({resolve:(id,c,n)=>n(id==='three'?'three/webgpu':id,c)});
const {District}=await import('../../../../src/world/district.js');const {COMPACT_POLY}=await import('../../../../src/world/playArea.js');
const D=new District(JSON.parse(fs.readFileSync('public/halstead-bay.district.json')),{play:COMPACT_POLY});const nd=D.shibuya.node;const b=JSON.parse(fs.readFileSync((await import('node:os')).tmpdir()+'/tokyo-buildings.json')).find(b=>b.type==='drum');
const vx=nd.x-b.x,vz=nd.y-b.z,l=Math.hypot(vx,vz),c=Math.cos(b.ang),s=Math.sin(b.ang),f=[(vx*c+vz*s)/l,(-vx*s+vz*c)/l];const R=Math.min(10.5,2*Math.min(b.w,b.d)/2-.6)/2;
console.log('drum',b.x.toFixed(0),b.z.toFixed(0),'w',b.w,'d',b.d,'toward',f.map(x=>x.toFixed(2)),'R',R,'wing shift x,z',(-f[0]*R*.3).toFixed(2),(-f[1]*R*.3).toFixed(2));
// back of wing vs neighbours / road
for(const [n,lx,lz] of [['front',b.d/2-f[0]*R*.3,0],['back',-b.d/2-f[0]*R*.3,0],['+z',0,b.w/2-f[1]*R*.3],['-z',0,-b.w/2-f[1]*R*.3]])console.log(n,'tarmac depth',D.tarmacDepth(b.x+c*lx-s*lz,b.z+s*lx+c*lz).toFixed(2));
const p=D.data.blocks.filter(b=>b.district==='LITTLE TOKYO');console.log('LT blocks',p.length,'by type',JSON.stringify(p.reduce((a,b)=>(a[b.type]=(a[b.type]??0)+1,a),{})));
