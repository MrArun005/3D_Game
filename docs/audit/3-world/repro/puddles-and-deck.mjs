import { registerHooks } from 'node:module'; import { readFileSync } from 'node:fs';
const R = new URL('../../../../', import.meta.url).pathname;
registerHooks({ resolve:(id,c,n)=>n(id==='three'?'three/webgpu':id,c) });
globalThis.self??=globalThis;

const { District } = await import(R+'src/world/district.js'); const { COMPACT_POLY } = await import(R+'src/world/playArea.js');
const D=new District(JSON.parse(readFileSync(R+'public/halstead-bay.district.json')),{play:COMPACT_POLY});
const inside=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c};
console.log('lift',D.liftSystem&&{a:D.liftSystem.a,b:D.liftSystem.b,deckY:D.liftSystem.deckY,width:D.liftSystem.width,offset:D.liftSystem.offset});
const L=D.segments.map(s=>Math.hypot(s.bx-s.ax,s.bz-s.az)).sort((a,b)=>b-a); console.log('segments',L.length,'longest',L.slice(0,8).map(Math.round));
// puddles
let n=0,inC=0,deck=0;for(let i=0;i<D.segments.length&&n<120;i+=3){const s=D.segments[i];n++;const x=(s.ax+s.bx)/2,z=(s.az+s.bz)/2;if(inside(x,z,COMPACT_POLY))inC++;if(D.elevationAt(x,z,0)>0.1)deck++}
console.log('puddle candidates',n,'inside compact',inC,'on raised deck',deck);
// heights on lift bridge
if(D.liftSystem){const s=D.liftSystem;for(const t of [0,.25,.5,.75,1])console.log('sys t',t,(s.a[0]+(s.b[0]-s.a[0])*t).toFixed(0),(s.a[1]+(s.b[1]-s.a[1])*t).toFixed(0),'elev',D.elevationAt(s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t,20).toFixed(2));}
// owned segment range: near point vs owner cell distance
const C=256;const bad={};let worst=null;
for(const s of D.segments){const l=Math.hypot(s.bx-s.ax,s.bz-s.az);const ox=Math.floor((s.ax+s.bx)/2/C),oz=Math.floor((s.az+s.bz)/2/C);
 for(let t=0;t<=l;t+=20){const x=s.ax+(s.bx-s.ax)*t/l,z=s.az+(s.bz-s.az)*t/l;if(!inside(x,z,COMPACT_POLY))continue;const d=Math.max(Math.abs(Math.floor(x/C)-ox),Math.abs(Math.floor(z/C)-oz));bad[d]=(bad[d]??0)+1;if(d>1&&(!worst||d>worst.d))worst={d,x,z,l,id:s.name??s.id};}}
console.log('ring distance from a road point to its owner chunk (20 m samples):',bad,worst);
