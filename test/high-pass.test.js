import test from 'node:test';
import assert from 'node:assert/strict';
import {road,passAt,bends,summit} from '../src/world/highPass.js';
import {getVehicleProfile} from '../src/vehicle/config.js';
import {sedans,builtKit} from '../src/vehicle/sedans.js';
import * as T from 'three';

test('every hairpin reverses course, both tyre tracks agree with the road surface',()=>{
  assert.equal(bends.length,8);
  for(const i of bends)assert.ok(Math.cos(road[i].yaw-road[i+48].yaw)<-.99);
  assert.ok(summit.d>4000 && summit.y>250);
  for (const p of road.slice(1)) {
    for (const d of [-1,1]){
      const h=passAt(p.x+d*Math.sin(p.yaw),p.z+d*Math.cos(p.yaw));
      assert.ok(h.depth<0 && Math.abs(h.y-p.y)<.02);
    }
  }
  assert.equal(passAt(2354,1408),null);
});

test('all sedan profiles have a driveable rig and valid mesh positions',async ()=>{
  const m=new T.MeshStandardMaterial();
  for (const id of Object.keys(sedans)) {
    const kit=await builtKit(id,{tailMat:m,headMat:m,reverseMat:m});
    assert.ok(kit.standardWheels || kit.driveRig.wheels.length === 4);
    assert.ok(getVehicleProfile(id).mass>1200);
    kit.group.traverse(o=>{
      if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    });
  }
});
