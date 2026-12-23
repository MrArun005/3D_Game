import { buildCity } from '../../../tools/sim/city.mjs';
const R=new URL('../../../src/',import.meta.url).pathname;
const part=process.argv[2];
const { createCarState, resetCar, stepVehicle }=await import(R+'vehicle/dynamics.js');
const cfg=await import(R+'vehicle/config.js');const { getVehicleProfile, HANDLING, WHEEL_R, V }=cfg;
const { useDistrict, groundHeightAt }=await import(R+'world/metrics.js');
const FIELD={roadDepth:()=>-50,elevationAt:()=>0,blockTypeAt:()=>null},H=1/120,K=3.6,D=180/Math.PI;
const mk=(id,x=0,z=0)=>{const c=createCarState();resetCar(c);c.x=x;c.z=z;c.yaw=0;c.assist=process.env.AID==='off'?null:process.env.AID==='slip'?{...HANDLING.gta,betaMax:9,betaCut:9,esc:0}:process.env.AID==='tc'?{...HANDLING.gta,tcFloor:1,driveCap:99,betaMax:9,betaCut:9,esc:0}:HANDLING.gta;c.profile=getVehicleProfile(id);c.buildings=()=>[];for(let i=0;i<360;i++)stepVehicle(c,H);return c;};
const beta=c=>Math.abs(Math.atan2(c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),c.fwdSpeed))*D;
const upto=(c,v)=>{c.wantsForward=true;c.throttle=1;let n=0;while(c.fwdSpeed*K<v&&n++<7200)stepVehicle(c,H);return n*H;};
if(part==='car'){useDistrict(FIELD);
 const {Garage}=await import(R+'game/garage.js');
 for(const id of['h-van','riva-6','kestrel-r'])for(const nos of[0,1]){const c=mk(id);upto(c,100);const g=Object.create(Garage.prototype);Object.assign(g,{dressed:true,hasNos:true,nosGauge:1,nosActive:!!nos});let t=0;for(;t<3.5;t+=1/60){if(nos)g.setNos(true);g.update(1/60,c);stepVehicle(c,H);stepVehicle(c,H);}console.log('nitrous',nos?'on ':'off',id,(c.fwdSpeed*K).toFixed(0),'km/h after 3.5 s, gauge',g.nosGauge.toFixed(2));}
 for(const [n,s,f] of[['fresh',1,[0,0,0,0]],['wreck torque',.88,[0,0,0,0]],['front left flat',1,[1,0,0,0]],['four flat',1,[1,1,1,1]]]){const c=mk('riva-6');c.damageTorqueScale=s;c.flat=f;const t=upto(c,100);for(let i=0;i<120*25;i++)stepVehicle(c,H);const vm=c.fwdSpeed*K,z=c.z;for(let i=0;i<120*10;i++)stepVehicle(c,H);console.log('damage',n,'0-100',t.toFixed(2),'vmax',vm.toFixed(0),'side drift in last 10 s',Math.abs(c.z-z).toFixed(1));}
 for(const v of[20,60,150,300]){const c=mk('riva-6');upto(c,v>200?200:v);const vx=v/K;c.vx=vx;c.vz=0;const o={x:c.x+12,z:c.z,yaw:Math.PI/2,offsets:[-1.5,0,1.5],radius:.95,reach:2.6},b={...o};c.obstacles=()=>[o];c.throttle=0;let m=0;for(let i=0;i<240;i++){stepVehicle(c,H);m=Math.max(m,c.impact||0);}console.log('hit parked at',v,'-> speed',(c.speed*K).toFixed(1),'impact',m.toFixed(1),'other moved',Math.hypot(o.x-b.x,o.z-b.z));}
 const ids=['morrow-v8','bracken-4x4','drayman-hd','riva-6','kestrel-r','lumen-t','alpine-rs','alpine-s','vela-gt','h-saloon','h-hatch','h-estate','h-suv','h-van','h-taxi','h-police','l-cab',...Object.keys(await import(R+'vehicle/bodySpecs.js').then(m=>m.BODY_SPECS??m.SPECS??{})).filter(k=>!/^(h-|riva)/.test(k))];
 for(const id of ids){const run=(v,f,s=3)=>{const c=mk(id);upto(c,v);c.steerTarget=1;f(c);let b=0;for(let i=0;i<120*s;i++){stepVehicle(c,H);if(c.speed>3)b=Math.max(b,beta(c));}return b.toFixed(0);};console.log(id.padEnd(12),'power',run(30,c=>{c.throttle=1}),'power at 60',run(60,c=>{c.throttle=1}),'lift',run(100,c=>{c.throttle=0}),'handbrake',run(60,c=>{c.throttle=0;c.hand=1},1.5),'0-100',upto(mk(id),100).toFixed(1));}
}else{const c=await buildCity({full:true});const {district}=c;const segs=[];
 for(const e of district.fullGraph.edges){const a=district.fullGraph.nodes[e.a??e.from],b=district.fullGraph.nodes[e.b??e.to];if(a&&b)segs.push([a,b,e]);}
 console.log('edges',segs.length,JSON.stringify(Object.keys(segs[0]?.[2]??{})),JSON.stringify([...new Set(segs.map(s=>s[2].kind??s[2].cls??s[2].type))]));
 // street edges that go beneath a freeway span: walk the edge with its own height as the hint
 let len=0,n=0;const hit=new Set();for(const [a,b,e] of segs){const L=Math.hypot(b.x-a.x,b.z-a.z);let y=0.62;for(let t=0;t<L;t+=2){const x=a.x+(b.x-a.x)*t/L,z=a.z+(b.z-a.z)*t/L;const g=groundHeightAt(x,z,y-0.6);if(Math.abs(g-(y-.62))<1.5)y=g+.62;const d=district.elevationAt(x,z);if(d-g>2){len+=2;hit.add(e);if(n++<3)console.log('at',x.toFixed(0),z.toFixed(0),'street',g.toFixed(2),'drawn on',d.toFixed(2));}}}
 console.log('metres of road graph where a car on the street is drawn on the deck above:',len,'edges',hit.size,'of',segs.length);
}process.exit(0);