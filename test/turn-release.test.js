import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR,H,openField,settled } from '../tools/sim/handling.mjs';
import { HANDLING,VEHICLE_PROFILES,getVehicleProfile } from '../src/vehicle/config.js';
import { stepVehicle } from '../src/vehicle/dynamics.js';
import { driveSteer } from '../src/game/input.js';

openField();
CAR.assist=HANDLING.gta;
for(const id of ['alpine-rs','alpine-s','vela-gt','muscle']){
  test(id+' unwinds on release and changes direction promptly',()=>{
    CAR.profile=VEHICLE_PROFILES[id]??getVehicleProfile(id);
    const c=settled();
    c.throttle=1;c.wantsForward=true;
    for(let i=0;i<1500&&c.speed<16.67;i++)stepVehicle(c,H);
    assert.ok(c.speed>=16.67);
    c.throttle=.2;
    function drive(key,n){
      for(let i=0;i<n;i++){
        c.steerTarget=driveSteer(c.steerTarget,key,c.speed,H);
        stepVehicle(c,H);
      }
    }
    drive(1,72);
    const lock=c.steer, start=c.yaw;
    drive(0,18);
    assert.ok((c.yaw-start)*180/Math.PI<4);
    assert.ok(lock>.1 && c.steer<lock*.09);
    drive(-1,72);
    drive(1,18);
    assert.ok(c.steer>0);
  });
}
