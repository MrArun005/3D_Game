const R=new URL('../../../../',import.meta.url).pathname;
import fs from 'node:fs';
const {District}=await import(R+'src/world/district.js');const {COMPACT_POLY}=await import(R+'src/world/playArea.js');const {useDistrict,groundHeightAt}=await import(R+'src/world/metrics.js');const {isRacewayArea}=await import(R+'src/world/raceTrack.js').catch(()=>({}));
const d=new District(JSON.parse(fs.readFileSync(R+'public/halstead-bay.district.json')),{play:COMPACT_POLY});useDistrict(d);
const G=d.graph;console.log(Object.keys(G),G.nodes.length,G.edges.length,JSON.stringify(G.edges[0]).slice(0,200));
let bad=0,tot=0;const ex=[];
for(const e of G.edges)for(const pts of [e.points,[...e.points].reverse()]){let y=null,run=0;for(let i=0;i+1<pts.length;i++){const [px,pz]=pts[i],[qx,qz]=pts[i+1],L=Math.hypot(qx-px,qz-pz);for(let t=0;t<L;t+=.5){const x=px+(qx-px)*t/L,z=pz+(qz-pz)*t/L;const n=d.elevationAt(x,z);if(y===null){y=n;}y=d.elevationAt(x,z,y);tot++;if(Math.abs(n-y)>.5){bad++;run++;if(run==1&&ex.length<14)ex.push([x|0,z|0,+y.toFixed(1),+n.toFixed(1)])}else run=0}}}
console.log('samples',tot,'draw height != drive height',bad,JSON.stringify(ex));
