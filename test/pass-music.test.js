import test from 'node:test';
import assert from 'node:assert/strict';
import {Radio} from '../src/game/radio.js';

test('pass score follows the driving area and respects radio off',()=>{
  let count=0;
  const param={setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const node=()=>({gain:{...param},delayTime:{},frequency:{...param},connect(){},disconnect(){},start(){count++},stop(){}});
  const ctx={currentTime:0,state:'running',createGain:node,createDelay:node,createOscillator:node};
  const radio=new Radio({context:()=>ctx,bus:node},{flash(){}});
  try {
    radio.updatePass(false); assert.equal(count,0);
    radio.updatePass(true); const n=count; assert.ok(n>0);
    radio.updatePass(true); assert.equal(count,n);
    radio.updatePass(false); assert.equal(radio.stopScore,null);
    radio.updatePass(true); assert.ok(count>n);
    radio.cycle(); radio.updatePass(true);
    assert.equal(radio.stopScore,null);
  } finally {radio.updatePass(false)}
});
