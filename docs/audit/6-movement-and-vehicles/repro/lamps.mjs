// How many of the eight raceway lamps reach the shader? The real packLights (src/core/localLights.js), camera turned in 5 degree steps.
const R=new URL('../../../../',import.meta.url).pathname;
import fs from 'node:fs'; import * as T from 'three';
const {packLights}=await import(R+'src/core/localLights.js');
const src=fs.readFileSync(R+'src/world/raceTrack.js','utf8'),at=src.indexOf('towerPositions = ['),list=[...src.slice(at,src.indexOf('];',at)).matchAll(/x: (\d+), z: (\d+)/g)].map(m=>[+m[1],+m[2]]);
const L=list.map(([x,z])=>{const s=new T.SpotLight(0xfff5e6,40,180,Math.PI/4,.5,1.2);s.position.set(x,26,z);s.target.position.set(x,2,z+(z<2600?30:-30));s.updateMatrixWorld();s.target.updateMatrixWorld();return s;});
const rows=Array.from({length:1+4*L.length},()=>new T.Vector4());
for(const [n,x,z] of [['Little Tokyo spawn',2355,1408],['raceway',3660,2700]]){const c=new T.PerspectiveCamera(60,1440/860,.15,14000);c.position.set(x,2,z);const k={};
  for(let a=0;a<360;a+=5){c.rotation.set(0,a*Math.PI/180,0);c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();packLights(rows,L,c.matrixWorldInverse,c);k[rows[0].x]=(k[rows[0].x]??0)+1;}
  console.log(n,list.length,'lamps; nearest',Math.min(...list.map(p=>Math.hypot(p[0]-x,p[1]-z))).toFixed(0),'m; lamps kept -> number of 72 directions',JSON.stringify(k));}
