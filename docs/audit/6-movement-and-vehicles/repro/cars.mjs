const R=new URL('../../../../',import.meta.url).pathname;
const {CAR,openField,launch,brake100,steadyLock,handbrake,powerLock,liftOff,settled,H,keyStep,coastToRest,parkedBrake,lockWobble,beta}=await import(R+'tools/sim/handling.mjs');
const {HANDLING,getVehicleProfile,V}=await import(R+'src/vehicle/config.js');
const {stepVehicle}=await import(R+'src/vehicle/dynamics.js');
const ids=['riva-6','kestrel-r','lumen-t','alpine-rs','alpine-s','vela-gt','bracken','drayman','morrow-v8','h-saloon','h-hatch','h-estate','h-suv','h-van','h-taxi','h-police','l-cab'];
openField(); CAR.assist=HANDLING.gta;
const rows=[];
for(const id of ids){CAR.profile=getVehicleProfile(id);const l=launch(),b=brake100(),s=[50,80,120].map(k=>steadyLock(k)),h=handbrake(1,60),h1=handbrake(1,100),p=powerLock(30),lo=liftOff(100),k=keyStep(80);
 // max roll in steady turn
 const c=settled();c.wantsForward=true;c.throttle=1;while(c.fwdSpeed<80/3.6)stepVehicle(c,H);c.steerTarget=1;let roll=0;for(let i=0;i<360;i++){c.throttle=Math.max(0,Math.min(1,.3+(80/3.6-c.fwdSpeed)*.5));stepVehicle(c,H);roll=Math.max(roll,Math.abs(c.roll))}
 rows.push([id,l.t100?.toFixed(2),l.vmax.toFixed(0),b.dist.toFixed(1),(b.frontLockedFrac*100).toFixed(0),...s.map(x=>x.latG.toFixed(2)),s[1].radius.toFixed(0),(roll*57.3).toFixed(1),h.sideDeg.toFixed(0),h.recoverS?.toFixed(2),h1.sideDeg.toFixed(0),h1.recoverS?.toFixed(2),p.maxBetaDeg.toFixed(0),lo.maxBetaDeg.toFixed(0),k.r01.toFixed(2),k.r05.toFixed(2)]);}
console.log('id|0-100|vmax|100-0m|lock%|g50|g80|g120|R80|roll|hb60|rec|hb100|rec|pwr30|lift100|key.1|key.5');for(const r of rows)console.log(r.join('|'));
