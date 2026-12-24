// Spoils copies of a finished build and asks tools/build-check.mjs (review/01-release 813a3ed). node build-attacks.mjs <checkout with dist>
import {tmpdir} from 'node:os';import {resolve} from 'node:path';
import {mkdtempSync,cpSync,rmSync,readFileSync,writeFileSync,readdirSync,appendFileSync,mkdirSync} from 'node:fs';import {join} from 'node:path';
const R=resolve(process.argv[2])+'/',S=mkdtempSync(join(tmpdir(),'bc-'))+'/';const {buildProblems:B}=await import(R+'tools/build-check.mjs');
console.log('sound',B([R+'dist']).length);
const js=readdirSync(R+'dist/assets'),k=js.find(f=>f.startsWith('kit-')),w=js.find(f=>f.endsWith('.wasm')),g=js.find(f=>f.startsWith('geometryWorker'));
const T={['no '+k]:d=>rmSync(d+'assets/'+k),['no '+w]:d=>rmSync(d+'assets/'+w),['no '+g]:d=>rmSync(d+'assets/'+g),'worker emptied':d=>writeFileSync(d+'assets/'+g,''),
'one byte changed in a script, same length':d=>{const b=readFileSync(d+'assets/'+k);b[100]^=1;writeFileSync(d+'assets/'+k,b)},'one byte changed in a wasm':d=>{const b=readFileSync(d+'assets/'+w);b[100]^=1;writeFileSync(d+'assets/'+w,b)},
'index.html with an extra line':d=>appendFileSync(d+'index.html','<!-- x -->'),'index.html empty':d=>writeFileSync(d+'index.html',''),'no sw.js':d=>rmSync(d+'sw.js'),'no lod':d=>rmSync(d+'models/props/park_bench.lod1.glb'),'no ultra':d=>rmSync(d+'textures/ultra',{recursive:true}),'no garage':d=>rmSync(d+'models/garage',{recursive:true}),
'one byte in a model':d=>{const f=d+'models/humans/humans.glb',b=readFileSync(f);b[5000]^=1;writeFileSync(f,b)},'train back':d=>{mkdirSync(d+'models/metro',{recursive:true});writeFileSync(d+'models/metro/train_ride.glb','x')},'extra file':d=>writeFileSync(d+'x.txt','x'),'no .nojekyll':d=>rmSync(d+'.nojekyll')};
for(const [n,f] of Object.entries(T)){rmSync(S+'bd',{recursive:true,force:true});cpSync(R+'dist',S+'bd',{recursive:true});f(S+'bd/');const p=B([S+'bd']);console.log(p.length?'closed':'OPEN  ',n,'|',(p[0]??'').slice(0,90))}
