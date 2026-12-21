import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {frameGate} from '../src/core/frameGate.js';
import {rigCamaro} from '../src/vehicle/camaro.js';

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
  const group=new T.Group();
  for (const x of [1,-1]) for (const z of [-1,1]) for (const name of ['tire','misc']) {
    const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
    mesh.material.name=name;
    mesh.position.set(x,.32,z);
    group.add(mesh);
  }
  group.updateMatrixWorld(true);
  const rig=rigCamaro(group);
  assert.equal(group.children.length,0);
  rig.update({steer:.3,wheelW:[1,2,3,4],wheelGround:[1,1,1,1]},.1,1);
  for(const [i,w] of rig.wheels.entries()){
    assert.equal(w.steer.rotation.y,i<2?.3:0);
    assert.ok(w.spin.rotation.z<0);
    assert.equal(w.spin.children.length,1);
    assert.equal(w.steer.children[1].material.name,'misc');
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
