import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial} from 'three';
import {road} from '../src/world/highPass.js';
import {survey} from '../src/world/passSurface.js';
import {coupes} from '../src/vehicle/coupes.js';
import {sedanKit} from '../src/vehicle/sedans.js';
import {getVehicleProfile} from '../src/vehicle/config.js';

test('road markings follow the physics path at metre intervals',()=>{
  const rows=survey(road);
  assert.equal(rows.at(-1),road.at(-1));
  for(let i=1;i<rows.length;i++){
    const d=rows[i].d-rows[i-1].d;
    assert.ok(d>0 && d<=1.00001);
  }
  const knots=new Map(rows.map(q=>[q.d,q]));
  for(const p of road){
    const q=knots.get(p.d);
    assert.equal(q.x,p.x);assert.equal(q.z,p.z);assert.equal(q.y,p.y);
  }
});
for(const id of Object.keys(coupes))test(id+' has finite body, lamps, glass and a driving profile',()=>{
  const m=new MeshStandardMaterial();
  const kit=sedanKit(id,{headMat:m,tailMat:m,reverseMat:m});
  assert.ok(kit.standardWheels && getVehicleProfile(id).torqueMult>1);
  kit.group.traverse(o=>{
    if(o.isMesh)assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite));
  });
});

test('both bumper caps face outwards when backface culling is enabled',()=>{
  const m=new MeshStandardMaterial();
  const {hull}=sedanKit('kestrel-r',{headMat:m,tailMat:m,reverseMat:m});
  const p=hull.geometry.attributes.position;
  for(const end of [0,4.64]){
    let count=0;
    for(let i=0;i<p.count;i+=3){
      if([0,1,2].some(k=>Math.abs(p.getX(i+k)-end)>1e-5))continue;
      const cross=(p.getY(i+1)-p.getY(i))*(p.getZ(i+2)-p.getZ(i))-
        (p.getZ(i+1)-p.getZ(i))*(p.getY(i+2)-p.getY(i));
      assert.ok(end?cross>0:cross<0);
      count++;
    }
    assert.ok(count>0);
  }
});
