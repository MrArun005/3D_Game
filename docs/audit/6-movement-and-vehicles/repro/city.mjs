const R=new URL('../../../../',import.meta.url).pathname;
const {buildCity}=await import(R+'tools/sim/city.mjs');
const c=await buildCity({});const {district,world,THREE,groundHeightAt}=c;
const {OnFoot,makeSolver}=await import(R+'src/game/onfoot.js');const {vaultPath}=await import(R+'src/game/traversal.js');
const {TankVehicle}=await import(R+'src/game/tank.js');const {HelicopterVehicle}=await import(R+'src/game/flight.js');
const {roadDepth}=await import(R+'src/world/metrics.js');const {startYaw,HALSTEAD_MILE:M}=await import(R+'src/game/scenicRoute.js');
const f=(x,n=2)=>x.toFixed(n);
// pavement height
let n=0,off=0,mx=0,far=0,ex=null;for(let x=1200;x<3000;x+=7.3)for(let z=900;z<2500;z+=7.3){const d=roadDepth(x,z);if(d<.4||d>3.5)continue;n++;const e=district.elevationAt(x,z),g=groundHeightAt(x,z,e);const k=g-e;if(Math.abs(k-.15)<.01)off++;mx=Math.max(mx,k);}
console.log('pavement pts',n,'where drawn body is 0.15 m lower than physics',off,'max',f(mx));
// deck ambiguity: on tarmac, following graph edges with y continuity
let amb=0,tot=0;const exs=[];for(const s of district.segments??[]){const L=Math.hypot(s.bx-s.ax,s.bz-s.az);for(let t=2;t<L;t+=4){const x=s.ax+(s.bx-s.ax)*t/L,z=s.az+(s.bz-s.az)*t/L;const no=district.elevationAt(x,z);for(const y of [0,9.4]){const hy=district.elevationAt(x,z,y);tot++;if(Math.abs(hy-no)>1&&Math.abs(hy-y)<1.5){amb++;if(exs.length<6)exs.push([f(x,0),f(z,0),'car at '+f(hy,1)+' drawn at '+f(no,1)])}}}}
console.log('layer ambiguity',amb,'of',tot,JSON.stringify(exs));
// vault
const obs=(x,z)=>{const o=[];world.nearbyParked(x,z,o);return o};const solid=makeSolver((x,z)=>{const b=world.nearbyBuildings(x,z);return b&&world.things?world.things.near(x,z,3,b.slice()):b},obs);
let parked=[];for(const l of world.parkedByChunk.values())parked.push(...l);const by={};let ok=0,try_=0;const okBy={};
for(const p of parked){by[p.body??p.tag]=(by[p.body??p.tag]||0)+1;let good=false;for(const s of [-1,1]){const fx=Math.cos(p.yaw),fz=-Math.sin(p.yaw);const sx=-fz*s,sz=fx*s;const x=p.x+sx*1.75,z=p.z+sz*1.75,y=groundHeightAt(x,z,district.elevationAt(x,z));if(vaultPath({x,z,y},-sx,-sz,solid,groundHeightAt,(a,b)=>district.inWater?.(a,b)))good=true}
 if(good){ok++;okBy[p.body]=(okBy[p.body]||0)+1}}
console.log('parked',parked.length,JSON.stringify(by),'vaultable',ok,JSON.stringify(okBy));
const a=M[0],b=M[1],want=Math.atan2(-(b.z-a.z),b.x-a.x);console.log('startYaw',f(startYaw()*57.3,0),'should be',f(want*57.3,0),'deg');
// jump at fps
for(const fps of [20,30,60,120]){const m=new OnFoot({add(){}});m.character={ready:false,show(){},update(){}};m.active=true;m.x=0;m.z=0;m.y=0;m.groundY=0;m.isGrounded=true;let top=0,air=0,x0=0;const dt=1/fps;const fl=()=>0,so=(x,z)=>[x,z];
 for(let i=0;i<fps*1.5;i++)m.update({throttle:1,hold:true},dt,null,so,fl);const v=Math.hypot(m.vx,m.vz);x0=Math.hypot(m.x,m.z);m.update({throttle:1,hold:true,handbrake:1},dt,null,so,fl);let g=0;while(!m.isGrounded&&g++<fps*3){top=Math.max(top,m.y);air+=dt;m.update({throttle:1,hold:true},dt,null,so,fl)}console.log('foot fps',fps,'run',f(v),'jump h',f(top,3),'air s',f(air,3),'1.5 s dist',f(x0))}
// fall from 9 m
{const m=new OnFoot({add(){}});m.character={ready:false,show(){},update(){}};m.active=true;m.y=30;m.x=m.z=0;m.groundY=0;m.isGrounded=false;for(let i=0;i<300;i++)m.update({},1/60,null,(x,z)=>[x,z],()=>0);console.log('fall 30 m: y',m.y,'health fields',Object.keys(m).filter(k=>/health|hurt|dmg/i.test(k)).join())}
// tank vs traffic and parked
{const car={live:true,x:8,z:0,yaw:0,speed:8,vhp:undefined,mesh:new THREE.Group()};const w={nearbyBuildings:()=>[],nearbyParked:(x,z,o)=>o.push({x:20,z:0,yaw:0,offsets:[-1.45,0,1.45],radius:.98,reach:2.9,tag:'parked'}),district:{elevationAt:()=>0}};const t=new TankVehicle(new THREE.Scene(),w,{cars:[car]},null,{x:0,z:0,yaw:0});t.driver={};t.enter?.({});for(let i=0;i<360;i++)t.update({throttle:1},1/60,{});console.log('tank after 6 s x',f(t.x),'(parked at 20) traffic car x',car.x,'speed',car.speed,'vhp',car.vhp,'health',car.health,'scale.y',f(car.mesh.scale.y))}
for(const fps of [30,60,120]){const t=new TankVehicle(new THREE.Scene(),{nearbyBuildings:()=>[],district:{elevationAt:()=>0}},{cars:[]},null,{x:0,z:0,yaw:0});t.enter?.({});t.driver={};for(let i=0;i<fps*5;i++)t.update({throttle:1,steer:i>fps*2?.5:0},1/fps,{});
 const h=new HelicopterVehicle(new THREE.Scene(),null,{x:0,y:40,z:0,yaw:0,running:true});h.enter?.({});h.driver={};for(let i=0;i<fps*8;i++)h.update({throttle:1,brake:0,steer:i>fps*4?.5:0},1/fps,{});console.log(fps,'tank',f(t.x),f(t.z),f(t.yaw),'heli',f(h.x,1),f(h.y,1),f(h.z,1),f(h.yaw))}
// heli vs rotated wall
{const w={nearbyBuildings:()=>[{x:60,z:0,hw:2,hd:200,angle:Math.PI/4,height:80}],district:{elevationAt:()=>0},groundHeightAt:()=>0};const h=new HelicopterVehicle(new THREE.Scene(),w,{x:0,y:20,z:0,yaw:0,running:true});h.enter?.({});h.driver={};let pv=0;for(let i=0;i<60*12;i++){const b=[h.vx,h.vz];h.update({throttle:1},1/60,{});if(h.impact>=.9&&!pv){pv=1;console.log('heli wall 45deg before v',b.map(v=>f(v)).join(),'after',f(h.vx),f(h.vz),'health',h.health)}}}
// bikes ramps solid list
process.exit(0)
