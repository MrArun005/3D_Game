import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {frameGate} from '../src/core/frameGate.js';
import {rigWheels,rigDoors} from '../src/vehicle/carRig.js';

test('GPU backlog pauses simulation and recovers on progress, device loss stays paused',async ()=>{
  const jobs=[], states=[];
  let lose;
  const gate=frameGate({lost:new Promise(r=>lose=r),queue:{
    onSubmittedWorkDone:()=>new Promise(r=>jobs.push(r))
  }},s=>states.push(s));
  gate.submitted();
  assert.equal(gate.blocked(performance.now()),false);
  gate.submitted();
  assert.equal(gate.blocked(performance.now()+4000),true);
  jobs.shift()();
  await Promise.resolve();
  assert.equal(gate.blocked(performance.now()),false);
  lose();
  await Promise.resolve();
  assert.equal(gate.blocked(performance.now()),true);
  assert.deepEqual(states,['waiting',null,'lost']);
});

test('front hubs steer, wheels spin with physics and calipers stay fixed',()=>{
  const group=new T.Group(), wrap=new T.Group();wrap.scale.setScalar(2);wrap.add(group);
  for (const [h,x,z] of [['FL',1,-1],['FR',1,1],['RL',-1,-1],['RR',-1,1]]) for (const part of ['Wheel_','Caliper_']) {
    const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
    mesh.name=part+h;
    mesh.position.set(x,.16,z);
    group.add(mesh);
  }
  for (const [h,z] of [['FL',-1],['FR',1]]) { const d=new T.Group();d.name='Door_'+h;d.position.set(.5,0,z);group.add(d); }
  const rig=rigWheels(group), doors=rigDoors(wrap,group);
  assert.equal(group.children.length,0);
  rig.update({steer:.3,wheelW:[1,2,3,4],wheelGround:[1,1,1,1]},.1,1);
  for(const [i,w] of rig.wheels.entries()){
    assert.equal(w.steer.rotation.y,i<2?.3:0);
    assert.ok(w.spin.rotation.z<0);
    assert.equal(w.radius,.32);
    assert.equal(w.spin.children[0].name.slice(0,6),'Wheel_');
    assert.ok(w.steer.children.some(o=>o.name.startsWith('Caliper_')));
  }
  assert.equal(rig.wheels[0].steer.position.z,-2);
  // both doors swing away from the car
  for (const [k,side] of [['doorFL',-1],['doorFR',1]]) {
    const {pivot,open}=doors[k];pivot.rotation.y=open;wrap.updateMatrixWorld(true);
    assert.ok((pivot.localToWorld(new T.Vector3(-1,0,0)).z-2*side)*side>1,k);
  }
});

test('a busy GPU wakes exactly one missed tick without creating its own frame loop', async () => {
  const jobs = [];
  let wakes = 0;
  const gate = frameGate({queue: {
    onSubmittedWorkDone: () => new Promise(resolve => jobs.push(resolve))
  }}, assert.fail, () => { wakes++; });
  gate.submitted();
  jobs.shift()();
  await Promise.resolve();
  assert.equal(wakes, 0);
  gate.submitted();
  gate.submitted();
  for (let i = 0; i < 4; i++) assert.equal(gate.blocked(performance.now()), true);
  jobs.shift()();
  await Promise.resolve();
  assert.equal(wakes, 1);
  assert.equal(gate.blocked(performance.now()), false);
  jobs.shift()();
  await Promise.resolve();
  assert.equal(wakes, 1);
});

test('a fresh queue fence recovers missing callbacks and ignores late ones', async () => {
  const jobs = [];
  const gate = frameGate({queue: {
    onSubmittedWorkDone: () => new Promise(resolve => jobs.push(resolve))
  }}, assert.fail);
  gate.submitted();
  gate.submitted();
  for (let i = 0; i < 5; i++) assert.equal(gate.blocked(performance.now()+500), true);
  assert.equal(jobs.length, 3);
  jobs[2]();
  await Promise.resolve();
  assert.equal(gate.blocked(performance.now()), false);
  gate.submitted();
  gate.submitted();
  jobs[0]();
  jobs[1]();
  await Promise.resolve();
  assert.equal(gate.blocked(performance.now()), true);
});
