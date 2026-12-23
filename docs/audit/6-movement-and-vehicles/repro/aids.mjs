// Is it the driving aid that keeps the cars from sliding (6-09)? Slide in degrees: full lock and power from 30 km/h / lift-off at 100 / handbrake at 60.
const R=new URL('../../../../',import.meta.url).pathname;
const {CAR,openField,handbrake,powerLock,liftOff,launch,steadyLock}=await import(R+'tools/sim/handling.mjs');
const {HANDLING,getVehicleProfile}=await import(R+'src/vehicle/config.js');
openField(); const G=HANDLING.gta, OFF=99;
const ids=['riva-6','kestrel-r','lumen-t','alpine-rs','alpine-s','vela-gt','bracken','drayman','morrow-v8','h-saloon','h-hatch','h-estate','h-suv','h-van','h-taxi','h-police','l-cab'];
const aids={shipped:G,'no aid at all':null,'no slip control':{...G,betaMax:OFF,esc:0,straighten:0},'also no traction cut':{...G,betaMax:OFF,esc:0,straighten:0,tcFloor:1,driveCap:OFF}};
const run=()=>[powerLock(30).maxBetaDeg,liftOff(100).maxBetaDeg,handbrake(1,60).sideDeg].map(v=>v.toFixed(0)).join('/');
const P=(id,o={})=>({...getVehicleProfile(id),...o});
console.log('car | '+Object.keys(aids).join(' | '));
for(const id of ids){const out=[];for(const [k,a] of Object.entries(aids)){CAR.assist=a;const strip=k==='shipped'||!a?{}:{betaMax:undefined};CAR.profile=P(id,strip);out.push(run());}console.log(id,'|',out.join(' | '));}
console.log('\nRIVA SIX with its profile changed: shipped aid | aid with betaMax .36 | no aid; then 0-100 s and g at 80 with the shipped aid');
const T=getVehicleProfile('riva-6').torqueMult;
for(const [n,o] of Object.entries({'as it is':{},'rearGrip .9':{rearGrip:.9},'rearGrip .8':{rearGrip:.8},'rearGrip .7':{rearGrip:.7},'torque x1.5':{torqueMult:T*1.5},'rearGrip .8 torque x1.5':{rearGrip:.8,torqueMult:T*1.5},'rearGrip .7 torque x1.5':{rearGrip:.7,torqueMult:T*1.5},'wheelbase 2.3':{a:2.3*.46,b:2.3*.54},'wheelbase 3.2':{a:3.2*.46,b:3.2*.54},'weight forward, a .40':{a:2.72*.4,b:2.72*.6},'weight back, a .54':{a:2.72*.54,b:2.72*.46}})){
  const r=[];for(const [a,b] of [[G,undefined],[G,.36],[null,undefined]]){CAR.assist=a;CAR.profile=P('riva-6',{...o,...(b?{betaMax:b}:{})});r.push(run());}
  CAR.assist=G;CAR.profile=P('riva-6',o);console.log(n,'|',r.join(' | '),'|',launch().t100?.toFixed(2),steadyLock(80).latG.toFixed(2));}
console.log('\nWhat does make RIVA SIX slide on power? Everything off but the steering lock and the handbrake (slip control and traction cut off):');
for(const [n,o] of Object.entries({'as it is':{},'torque x1.5':{torqueMult:T*1.5},'rearGrip .8':{rearGrip:.8},'rearGrip .8 torque x1.5':{rearGrip:.8,torqueMult:T*1.5},'rearGrip .7 torque x1.5':{rearGrip:.7,torqueMult:T*1.5}})){
  const r=[];for(const a of [aids['also no traction cut'],{...G,tcFloor:1,driveCap:OFF},{...G,betaMax:.36}]){CAR.assist=a;CAR.profile=P('riva-6',o);r.push(run());}
  console.log(n,'| both off',r[0],'| only traction cut off',r[1],'| both on, betaMax .36',r[2]);}
