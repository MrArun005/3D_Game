const R=new URL('../../../../',import.meta.url).pathname;
const {CAR,settled}=await import(R+'tools/sim/handling.mjs');
const {HANDLING,getVehicleProfile}=await import(R+'src/vehicle/config.js');
const {stepVehicle}=await import(R+'src/vehicle/dynamics.js');
const {useDistrict}=await import(R+'src/world/metrics.js');
useDistrict({roadDepth:()=>-50,elevationAt:()=>0,blockTypeAt:()=>null});CAR.assist=HANDLING.gta;CAR.profile=getVehicleProfile('riva-6');const H=1/120;
const run=(box,obs,kmh,yaw=0)=>{const c=settled();const v=kmh/3.6;c.yaw=yaw;c.vx=v*Math.cos(yaw);c.vz=-v*Math.sin(yaw);c.buildings=()=>box;if(obs)c.obstacles=()=>obs;c.wheelW?.fill?.(v/.345);let best=-99;for(let i=0;i<240;i++){c.throttle=1;c.wantsForward=true;stepVehicle(c,H);best=Math.max(best,c.x)}return {x:c.x,best,v:c.speed*3.6}};
for(const t of [.1,.3,.6,1]){for(const k of [60,150,224,260,400]){const r=run([{x:30,z:0,hw:t/2,hd:20,angle:0,height:3}],null,k);console.log('wall thick',t,'m',k,'km/h ->',r.best>31?'THROUGH':'stopped nose gap '+(30-t/2-r.best-2.23).toFixed(2))}}
for(const k of [60,150,224,300,400]){const r=run([],[{x:30,z:0,yaw:Math.PI/2,offsets:[-1.45,0,1.45],radius:.98,reach:2.9,tag:'parked'}],k);console.log('parked car side on',k,r.best>32?'THROUGH':'stopped x '+r.best.toFixed(2),'v after',r.v.toFixed(0))}
for(const k of [30,60,150]){for(const z of [0,.6]){const r=run([{x:30,z,hw:.1,hd:.1,angle:0,height:3}],null,k);console.log('post 0.2 m at z',z,k,r.best>32?'PASSES':'stopped '+r.best.toFixed(2))}}
for(const [z] of [[1.0],[1.25],[1.4]]){const r=run([{x:30,z,hw:.1,hd:.1,angle:0,height:3}],null,60);console.log('post side',z,r.best.toFixed(1))}
