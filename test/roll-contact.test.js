import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR,H,openField,settled} from '../tools/sim/handling.mjs';
import {getVehicleProfile,VEHICLE_PROFILES,HANDLING} from '../src/vehicle/config.js';
import {stepVehicle} from '../src/vehicle/dynamics.js';
import {driveSteer} from '../src/game/input.js';

openField();
CAR.assist=HANDLING.gta;
for(const id of ['riva-6','kestrel-r','lumen-t','alpine-rs','alpine-s','vela-gt','muscle']){
  test(id+' keeps contact during hard turns and braking on level tarmac',()=>{
    CAR.profile=VEHICLE_PROFILES[id]??getVehicleProfile(id);
    for(const km of [60,110,160])for(const braking of [false,true]){
      const c=settled();
      c.wantsForward=true;c.throttle=1;
      for(let i=0;i<4000&&c.speed*3.6<km;i++)stepVehicle(c,H);
      assert.ok(c.speed*3.6>=km);
      for(let i=0;i<480;i++){
        c.steerTarget=driveSteer(c.steerTarget,i<240?1:-1,c.speed,H);
        c.throttle=braking?0:.65;
        c.brake=braking&&i>60&&i<144?1:0;
        stepVehicle(c,H);
        assert.ok(Math.abs(c.roll)<.055 && Math.abs(c.heave)<.06);
        assert.ok(c.suspension.every(d=>d>0));
        assert.ok(c.tyreLoads.every(n=>n>0),km+' km/h, step '+i+' loads '+c.tyreLoads);
      }
    }
  });
}
