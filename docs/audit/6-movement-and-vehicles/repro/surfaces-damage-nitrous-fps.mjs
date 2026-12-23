const R=new URL('../../../../',import.meta.url).pathname;
const h=await import(R+'tools/sim/handling.mjs');const {CAR,settled,launch,brake100,steadyLock,handbrake}=h;
const {HANDLING,getVehicleProfile}=await import(R+'src/vehicle/config.js');
const {stepVehicle}=await import(R+'src/vehicle/dynamics.js');
const {useDistrict}=await import(R+'src/world/metrics.js');
const {driveSteer,keyboardSteer}=await import(R+'src/game/input.js');
CAR.assist=HANDLING.gta;const H=1/120;const f=(x,n=2)=>x==null?'-':x.toFixed(n);
const field=(d,t)=>({roadDepth:()=>d,elevationAt:()=>0,blockTypeAt:()=>t});
console.log('SURFACE riva-6: name|0-60km/h s|60-0 m|g@50');
for(const [n,d,t] of [['road',-50,null],['pavement',2,null],['park',30,'park'],['yard',30,'yard'],['lot',30,'lot'],['rough',30,null],['road wet',-50,null]]){
 useDistrict(field(d,t));CAR.profile=getVehicleProfile('riva-6');
 const wet=n.includes('wet')?1:0;
 let c=settled();c.buildings=()=>[];c.wet=wet;c.wantsForward=true;c.throttle=1;let i=0;while(c.fwdSpeed*3.6<60&&i++<6000)stepVehicle(c,H);const t60=i/120;
 c.throttle=0;c.wantsForward=false;c.brake=1;const x=c.x;let j=0;while(c.fwdSpeed>.3&&j++<6000)stepVehicle(c,H);const br=c.x-x;
 c=settled();c.buildings=()=>[];c.wet=wet;c.wantsForward=true;c.throttle=1;i=0;while(c.fwdSpeed*3.6<50&&i++<6000)stepVehicle(c,H);c.steerTarget=1;let g=0,m=0;for(let k=0;k<480;k++){c.throttle=Math.max(0,Math.min(1,.3+(50/3.6-c.fwdSpeed)*.5));stepVehicle(c,H);if(k>240){g+=Math.abs(c.yawRate*Math.hypot(c.vx,c.vz))/9.81;m++}}
 console.log(n,f(t60),f(br,1),f(g/m));}
useDistrict(field(-50,null));
console.log('DAMAGE torqueScale / flats');
for(const [n,ts,fl] of [['new',1,[0,0,0,0]],['wreck engine .88',.88,[0,0,0,0]],['FL flat',.92,[1,0,0,0]],['all flat (d=1)',.88,[1,1,1,1]]]){
 for(const id of ['riva-6']){CAR.profile=getVehicleProfile(id);let c=settled();c.damageTorqueScale=ts;c.flat=fl.slice();c.wantsForward=true;c.throttle=1;let i=0,t=null;while(i++<120*40){stepVehicle(c,H);if(t==null&&c.fwdSpeed*3.6>=100)t=i/120}
 const vm=c.fwdSpeed*3.6, dz=c.z, yaw=c.yaw;
 c=settled();c.damageTorqueScale=ts;c.flat=fl.slice();c.wantsForward=true;c.throttle=1;i=0;while(c.fwdSpeed*3.6<80&&i++<9000)stepVehicle(c,H);c.steerTarget=1;let g=0,m=0;for(let k=0;k<480;k++){c.throttle=Math.max(0,Math.min(1,.3+(80/3.6-c.fwdSpeed)*.5));stepVehicle(c,H);if(k>240){g+=Math.abs(c.yawRate*Math.hypot(c.vx,c.vz))/9.81;m++}}
 console.log(n,'0-100',f(t),'v40s',f(vm,0),'drift z',f(dz,1),'yaw',f(yaw,2),'g80',f(g/m));}}
console.log('NOS');
for(const id of ['h-van','riva-6','kestrel-r']){CAR.profile=getVehicleProfile(id);const run=nos=>{let c=settled();c.wantsForward=true;c.throttle=1;let i=0;while(c.fwdSpeed*3.6<100&&i++<9000)stepVehicle(c,H);let v0=c.fwdSpeed*3.6;let g=1;for(let k=0;k<120*3.5;k++){if(nos&&k%2==0){c.vx+=Math.cos(c.yaw)*26/60;c.vz-=Math.sin(c.yaw)*26/60}stepVehicle(c,H)}return c.fwdSpeed*3.6};console.log(id,'3.5 s from 100: no nos',f(run(0),0),'nos',f(run(1),0));}
console.log('FPS same');
for(const fps of [20,30,60,120,144]){CAR.profile=getVehicleProfile('riva-6');const c=settled();let acc=0,st=0;const dt=1/fps;c.wantsForward=true;
 const N=Math.round(9*fps);for(let n=0;n<N;n++){const t=n*dt;const th=t<5?1:0,br=t>7?1:0,k=(t>3&&t<3.6)?1:(t>4&&t<4.5)?-1:0;c.throttle+=(th-c.throttle)*Math.min(1,dt*11);c.brake+=(br-c.brake)*Math.min(1,dt*15);acc+=dt;let g=0;while(acc>=H-1e-9&&g++<8){c.steerTarget=driveSteer(c.steerTarget,k,c.speed,H);stepVehicle(c,H);acc-=H}
 }console.log(fps,'x',f(c.x,1),'z',f(c.z,1),'yaw',f(c.yaw,3),'v',f(c.fwdSpeed*3.6,1));}
