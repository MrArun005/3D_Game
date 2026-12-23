// Where is the car drawn when it drives under a deck? main.js:3462 asks elevationAt without a height; the physics asks with one. The real physics is driven, not a walk along the graph.
const R=new URL('../../../../',import.meta.url).pathname;
import fs from 'node:fs';
const {District}=await import(R+'src/world/district.js'),{COMPACT_POLY}=await import(R+'src/world/playArea.js'),{useDistrict,groundHeightAt}=await import(R+'src/world/metrics.js');
const {createCarState,resetCar,stepVehicle}=await import(R+'src/vehicle/dynamics.js'),{HANDLING,getVehicleProfile,V}=await import(R+'src/vehicle/config.js');
const {inBuilding}=await import(R+'src/world/frontage.js');
const raw=fs.readFileSync(R+'public/halstead-bay.district.json');
for(const [name,opt] of [['compact',{play:COMPACT_POLY}],['full bay',{}]]){
  const d=new District(JSON.parse(raw),opt);useDistrict(d);const G=d.graph;let n=0;const runs=[];
  for(const e of G.edges)for(const P of [e.points,[...e.points].reverse()]){ // both ways; graph walk, height carried along: finds the places
    let y=d.elevationAt(...P[0]),cur=null;
    for(let i=0;i+1<P.length;i++){const [a,b]=P[i],[p,q]=P[i+1],L=Math.hypot(p-a,q-b);
      for(let t=0;t<L;t+=1){const x=a+(p-a)*t/L,z=b+(q-b)*t/L;y=d.elevationAt(x,z,y);n++;const top=d.elevationAt(x,z);
        if(top-y>1){if(!cur){cur={x,z,yaw:Math.atan2(-(q-b),p-a),len:0,cls:e.class,id:e.id,up:0};runs.push(cur);}cur.len++;cur.up=Math.max(cur.up,top-y);}else cur=null;}}}
  console.log(`${name}: ${n} m of road, ${new Set(runs.map(r=>r.id)).size} places where the drawn height is a deck over the driving height`);
  const seen=new Set();for(const r of runs){if(seen.has(r.id))continue;seen.add(r.id);const c=createCarState();resetCar(c);const cs=Math.cos(r.yaw),sn=-Math.sin(r.yaw),v=12;c.assist=HANDLING.gta;c.profile=getVehicleProfile('riva-6');c.buildings=()=>[];
    c.x=r.x-cs*15;c.z=r.z-sn*15;c.yaw=r.yaw;c.vx=v*cs;c.vz=v*sn;c.y=d.elevationAt(c.x,c.z,0)+V.rideHeight;c.gear??=1;
    let bad=0,max=0,s=0;for(let i=0;i<120*((r.len+30)/v);i++){c.throttle=c.speed<v?.4:0;stepVehicle(c,1/120);s++;const up=d.elevationAt(c.x,c.z)-groundHeightAt(c.x,c.z,c.y-.6);if(up>1){bad++;max=Math.max(max,up);}}
    console.log(`  ${r.x.toFixed(0)},${r.z.toFixed(0)} ${r.cls} ${r.id}: ${r.len} m on the graph; driven at 43 km/h: body ${max.toFixed(1)} m too high for ${(bad/120).toFixed(2)} s`);}
  let under=0,off=0;const ex=[]; // a car on the ground under a deck: every 4 m, no building, no water
  for(let x=0;x<4200;x+=4)for(let z=0;z<3000;z+=4){const g=d.elevationAt(x,z,0);if(g>.5||d.elevationAt(x,z)-g<1||d.inWater?.(x,z)||inBuilding(d,x,z)||(d.play&&!d.play.contains(x,z)))continue;under++;if(d.tarmacDepth(x,z)>0){off++;if(ex.length<400)ex.push([x,z]);}}
  console.log(`  ground under a deck where a standing car is drawn on the deck: ${under} points of 16 m2 (${off} beside the tarmac), e.g. ${JSON.stringify(ex.filter((_,i)=>i%80===0))}`);
}
