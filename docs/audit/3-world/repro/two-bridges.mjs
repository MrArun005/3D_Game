import { registerHooks } from 'node:module'; import { readFileSync } from 'node:fs';
import '../../../../tools/inspect-world.mjs';
const R = new URL('../../../../', import.meta.url).pathname;
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const o=await bootWorld({landmarks:true}); const scene=o.landmarks.scene; const b=new THREE.Box3();
const tri=g=>((g.index?.count??g.attributes.position.count)/3)|0;
for(const c of scene.children){ if(/lift/i.test(c.name)){ c.updateMatrixWorld(true); b.setFromObject(c); let t=0,n=0,cast=0; c.traverse(m=>{if(m.isMesh){n++;t+=tri(m.geometry)*(m.count??1);if(m.castShadow)cast++}}); console.log(c.name,'meshes',n,'tris',t,'cast',cast,'box',b.min.toArray().map(v=>v.toFixed(1)).join(),b.max.toArray().map(v=>v.toFixed(1)).join()); } }
// old bridge: what lies within 0.3..6 m above the real deck surface over the carriageway?
const D=o.district, g=scene.children.find(c=>c.name==='HalsteadLiftBridge'); 
if(g){ g.updateMatrixWorld(true); const v=new THREE.Vector3(); g.traverse(m=>{ if(!m.isMesh)return; const p=m.geometry.attributes.position; let inR=0,low=0; const N=m.count??1, M=new THREE.Matrix4(); for(let k=0;k<N;k++){ if(m.isInstancedMesh)m.getMatrixAt(k,M); else M.identity(); for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyMatrix4(M).applyMatrix4(m.matrixWorld); if(D.tarmacDepth(v.x,v.z)<-0.3){inR++; const e=D.elevationAt(v.x,v.z,20); if(v.y>e+0.3&&v.y<e+5)low++;}} } console.log(' old part',m.name||m.material.color.getHexString(),'verts',p.count*N,'over tarmac',inR,'0.3-5 m above the road surface',low); }); }
process.exit(0);
