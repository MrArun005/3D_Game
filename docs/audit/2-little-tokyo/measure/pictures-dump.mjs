// Step 1 of pictures.mjs: writes the built Tokyo and Regent meshes (about 140 MB) to a temporary folder.
import { tmpdir } from 'node:os'; import { mkdirSync } from 'node:fs'; const DIR = `${tmpdir()}/tokyo-pictures`; mkdirSync(DIR, { recursive: true });
import { registerHooks } from 'node:module';import fs from 'node:fs';globalThis.BD=[];
registerHooks({load(u,c,n){const r=n(u,c);if(u.endsWith('/src/world/districtWorld.js'))r.source=String(r.source).replace('if (tokyoBoards.length) faces.add(','if (tokyoBoards.length) globalThis.BD.push(...tokyoBoards);if (tokyoBoards.length) faces.add(');return r;}});
const I=await import('../../../../tools/inspect-world.mjs');const {DistrictWorld}=await import('../../../../src/world/districtWorld.js');
const G=new Map(),up=DistrictWorld.prototype.update;DistrictWorld.prototype.update=function(...a){const r=up.apply(this,a);for(const [k,g] of this.chunks){g.traverse(o=>{if(o.name==='tokyo'&&!G.has('t'+k))G.set('t'+k,o.geometry.clone());});const q=this.regentMeshes.get(k);if(q&&!G.has('r'+k))G.set('r'+k,q.mesh.geometry.clone());}return r;};
await I.bootWorld({});const man=[];
for(const [k,g] of G){const e={k,attrs:{}};const bufs=[];let off=0;const put=(a)=>{const f=new Float32Array(a);bufs.push(Buffer.from(f.buffer));const o=off;off+=f.byteLength;return o;};
for(const [n,a] of Object.entries(g.attributes)){const f=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)f[i*a.itemSize+j]=a.getComponent(i,j);e.attrs[n]={o:put(f),n:f.length,s:a.itemSize};}
if(g.index){const u=new Uint32Array(g.index.array);bufs.push(Buffer.from(u.buffer));e.index={o:off,n:u.length};off+=u.byteLength;}e.f=k.replace(',','_')+'.bin';fs.writeFileSync(DIR+'/'+e.f,Buffer.concat(bufs));man.push(e);}
fs.writeFileSync(DIR+'/man.json',JSON.stringify({man,boards:BD}));console.log(man.length,BD.length,Object.keys(man[0].attrs));process.exit(0);
