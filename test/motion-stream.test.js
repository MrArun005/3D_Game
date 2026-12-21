import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {packCell,unpackCell} from '../src/world/cityPack.js';
import {OnFoot,makeSolver} from '../src/game/onfoot.js';
import {Fall} from '../src/game/fall.js';
import {Pose} from '../src/game/pose.js';
import {STYLES} from '../src/game/streetStyle.js';

test('packed city preserves every byte, bounds and gameplay records',()=>{
  const geo=new T.BoxGeometry();
  geo.computeBoundingSphere();
  const input={geo,boxes:[{height:5}],lamps:[{x:1,z:7}],tris:12,count:1};
  const bytes=packCell(input,'9,5');
  const copy=unpackCell(bytes.buffer,'9,5');
  for(const [key,attr] of Object.entries(geo.attributes)) assert.deepEqual(copy.geo.attributes[key].array,attr.array);
  assert.deepEqual(copy.geo.index.array,geo.index.array);
  assert.deepEqual(copy.geo.boundingSphere,geo.boundingSphere);
  assert.deepEqual(copy.boxes,input.boxes);
  assert.deepEqual(copy.lamps,input.lamps);
  assert.throws(()=>unpackCell(bytes.buffer,'8,4'));
});
const foot=()=>{const f=new OnFoot(new T.Scene());f.active=true;return f;};
test('vault clears a parked car, refuses an obstructed landing and never crosses a tall prop',()=>{
  const car={tag:'parked',body:'sedan',x:1.6,z:0,yaw:Math.PI/2,radius:.98,offsets:[-1.45,0,1.45]};
  for(const kind of ['clear','blocked','prop']){
    const player=foot();
    const solid=makeSolver(()=>kind==='blocked'?[{x:3.3,z:0,angle:0,hw:.3,hd:2}]:[],()=>[kind==='prop'?{...car,tag:'prop'}:car]);
    player.update({throttle:1,handbrake:1},1/60,null,solid);
    assert.equal(!!player.vault,kind==='clear');
    for(let i=0;i<70;i++) player.update({},1/60,null,solid);
    assert.ok(player.isGrounded);
    assert.equal(player.x>3,kind==='clear');
  }
});
test('swim at the water surface and climb back onto dry land',()=>{
  const f=foot();
  const step=wet=>f.update({throttle:1},1/60,null,null,()=>0,()=>wet);
  for(let i=0;i<90;i++)step(true);
  assert.ok(f.swimming && f.y<-3 && f.y>-3.2);
  step(false);assert.ok(f.climb);
  for(let i=0;i<60;i++)step(false);
  assert.ok(!f.swimming&&!f.climb&&f.isGrounded);
  assert.equal(f.y,0);
});
test('vehicle transition locks movement and completes in simulation time',()=>{
  const f=foot(),car={x:1,z:1,yaw:0};
  f.doorMotion(car,true);
  for(let i=0;i<38;i++) f.update({throttle:1},1/60,null,null);
  assert.equal(f.x,0);assert.ok(f.active);
  f.update({},.05,null,null);assert.ok(!f.active);
});
test('pose and fall layers respect all six rigs, preserve bone lengths and recover',async()=>{
  for(const name of STYLES){
    const b=await readFile('public/models/characters/street/'+name+'.glb');
    const {scene,animations}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
    const mixer=new T.AnimationMixer(scene);
    mixer.clipAction(animations.find(c=>c.name.endsWith('Idle'))).play();mixer.update(.1);
    const root=new T.Group();root.add(scene);scene.scale.setScalar(.37);
    const actor={root,bone:n=>scene.getObjectByName(n)};
    const leg=actor.bone('UpperLegR'),q=leg.quaternion.clone();
    const pose=new Pose();
    for(let i=0;i<50;i++){pose.restore();root.position.set(0,0,0);pose.apply(actor,.016,{crouch:true});}
    assert.ok(leg.quaternion.angleTo(q)>.4);
    pose.restore();assert.ok(leg.quaternion.equals(q));
    const fall=new Fall(actor,4,3);
    for(let i=0;i<140;i++)fall.update(1/60,1,0,2);
    const head=fall.points.get('Head');
    assert.ok(head.p.y<.7&&head.p.y>=head.floor,name);
    for(const {u,v,length} of fall.edges) assert.ok(Math.abs(u.p.distanceTo(v.p)-length)<.06);
    fall.restore();assert.ok(leg.quaternion.equals(q));
  }
});
