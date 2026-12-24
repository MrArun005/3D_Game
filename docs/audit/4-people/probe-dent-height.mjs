// Does a crash leave a dent at road level, on the raceway (1.2 m) and on a deck (7 m)? node <this file>, from the root of the code under test. A plain box stands in for the car body.
const c2=new Proxy({},{get:(_,k)=>k==='createRadialGradient'?()=>({addColorStop(){}}):()=>0,set:()=>true});globalThis.document={createElement:()=>({getContext:()=>c2})};
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';const THREE=await import(pathToFileURL(createRequire(process.cwd()+'/x.js').resolve('three')).href.replace('three.cjs','three.module.js'));
const R=process.cwd();const {Damage}=await import(R+'/src/game/damage.js');
const g=new THREE.BoxGeometry(4.5,1,1.8,24,6,10);g.translate(0,.8,0);
for(const y of [0,1.2,7]){const hull=new THREE.Mesh(g.clone(),new THREE.MeshStandardMaterial());const group=new THREE.Group();group.position.set(100,y,50);group.add(hull);group.updateMatrixWorld(true);
const d=new Damage(new THREE.Scene());d.t=1;d.attach({userData:{hull}});d.hit(12,{x:102.25,z:50});console.log('road at',y,'m: dents',d.dentCount,'damage',d.value.toFixed(2));}
