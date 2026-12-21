import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PointLight,SpotLight,PerspectiveCamera,Vector4 } from 'three';
import { packLights } from '../src/core/localLights.js';
import { treeGrille } from '../src/world/boulevard.js';
import { dressChunk } from '../src/world/dressing.js';

test('local light buffer preserves view coordinates, targets and attenuation while dropping exact zeroes',()=>{
  const camera=new PerspectiveCamera(65,1,.1,50);
  camera.position.set(21,0,0);
  camera.updateMatrixWorld();
  const dark=new PointLight(0xffffff,0), far=new PointLight(0xffffff,2,1);
  far.position.set(21,0,8);
  const a=new PointLight(0xff0000,3,5,1.4);
  a.position.set(21,1,-8);
  const b=new SpotLight(0xffffff,2,18,.4,.25,2);
  b.position.set(21,1,-4);
  b.target.position.set(21,1,-7);
  const lights=[dark,far,a,b];
  for(const obj of [...lights,b.target])obj.updateMatrixWorld();
  const rows=Array.from({length:17},()=>new Vector4());
  packLights(rows,lights,camera.matrixWorldInverse,camera);
  assert.equal(rows[0].x,2);
  assert.deepEqual(rows[1].toArray(),[0,1,-8,5]);
  assert.deepEqual(rows[2].toArray(),[3,0,0,1.4]);
  assert.equal(rows[3].w,-2);
  assert.equal(rows[7].z,1);
  assert.equal(rows[7].w,Math.cos(.4));
  assert.equal(rows[8].x,Math.cos(.4*.75));
  far.distance=0; // unlimited
  dark.intensity=2;
  packLights(rows,lights,camera.matrixWorldInverse,camera);
  assert.equal(rows[0].x,4);
});

test('sidewalk seating and trees stay off roads and split exactly with road fittings',()=>{
  const road={ax:0,az:0,bx:450,bz:0,half:10,cls:'street'};
  const district={elevationAt:()=>0,tarmacDepth:(x,z,exclude)=>exclude?60:Math.abs(z)-10};
  function run(segments){
    const out=[];
    const batch={add:(name,m)=>out.push([name,m.elements[12],m.elements[14]])};
    dressChunk(batch,{district,segments,blocks:[],solids:[],boxes:[],plant:(x,y,z)=>out.push(['tree',x,z])});
    return out.sort();
  }
  const all=run([road]);
  const split=run([[[0,180]],[[180,450]]].map(pieces=>Object.assign(Object.create(road),{pieces})));
  assert.deepEqual(all,split);
  for(const key of ['tree','bench','drain_grate','manhole'])assert.ok(all.some(([n])=>n.includes(key)),key);
  for(const [n,,z] of all){
    if(n==='tree'||n.includes('bench'))assert.ok(Math.abs(z)>11);
    if(n.includes('grate')||n.includes('manhole'))assert.ok(Math.abs(z)>8 && Math.abs(z)<10);
  }
  const grille=treeGrille();
  assert.ok(grille.attributes.normal.getY(0)>.99);
});
