/* Every lamp column on or beside the lift deck, whose it is, who it stops, and who stands close: node lamps3.mjs <branch> */
import path from 'node:path';const T=path.resolve(process.argv[2])+'/';const { buildCity }=await import(T+'tools/sim/city.mjs');
const { InstanceBatch }=await import(T+'src/world/catalogue.js');const placed=[],add=InstanceBatch.prototype.add;InstanceBatch.prototype.add=function(n,m,...r){if(/lamp/.test(n))placed.push([n,[...m.elements]]);return add.call(this,n,m,...r);};
const V=[];const c=await buildCity({full:true,hosted:true,near:(x,z)=>x>1650&&x<2250&&z>2050&&z<2950,onChunk:(k,g)=>{g.updateMatrixWorld(true);g.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!/art_metal/.test(o.material?.name||o.name||''))return;const p=o.geometry.attributes.position,e=o.matrixWorld.elements;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);V.push([e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]]);}});}});
const D=c.district,S=D.liftSystem,L=Math.hypot(S.b[0]-S.a[0],S.b[1]-S.a[1]),ux=(S.b[0]-S.a[0])/L,uz=(S.b[1]-S.a[1])/L,half=S.width/2,TO=(x,z)=>[(x-S.a[0])*ux+(z-S.a[1])*uz,-(x-S.a[0])*uz+(z-S.a[1])*ux];
const C=[];for(const[n,e]of placed){const q=TO(e[12],e[14]);if(q[0]>-5&&q[0]<L+5&&Math.abs(q[1])<half+5)C.push({who:'street',t:q[0],o:q[1],x:e[12],z:e[14]});}
for(const[t,s]of[[24,1],[68,-1],[112,1],[244,-1],[288,1],[332,-1]])C.push({who:'bridge',t,o:s*(half-.19),x:S.a[0]+ux*t-uz*s*(half-.19),z:S.a[1]+uz*t+ux*s*(half-.19)});
// span columns: tall art_metal corners, grouped by place
const G=[];for(const[x,y,z]of V){const[t,o]=TO(x,z);if(t<-5||t>L+5||Math.abs(o)>half+5)continue;if(y-S.deckAt(Math.max(0,Math.min(L,t)))<3.5)continue;let g=G.find(g=>Math.hypot(g.t-t,g.o-o)<3.4);if(!g)G.push(g={t,o,x,z,n:0,far:0,y:0});g.n++;g.y=Math.max(g.y,y-S.deckAt(Math.max(0,Math.min(L,t))));if(Math.abs(o)>Math.abs(g.far)){g.far=o;g.x=x;g.z=z;g.tt=t;}}
for(const g of G)C.push({who:'span',t:g.tt,o:g.far,x:g.x,z:g.z,h:g.y});
C.sort((a,b)=>a.t-b.t);const cars=(k)=>c.world.nearbyParked(k.x,k.z).some(b=>Math.hypot(b.x-k.x,b.z-k.z)<0.6),wall=(k)=>c.world.nearbyBuildings(k.x,k.z).some(b=>{const dx=k.x-b.x,dz=k.z-b.z,s=Math.sin(b.angle),q=Math.cos(b.angle);return Math.abs(dx*q+dz*s)<b.hw+.05&&Math.abs(-dx*s+dz*q)<b.hd+.05;});
for(const k of C)console.log(k.who.padEnd(7),`t ${k.t.toFixed(1)} o ${k.o.toFixed(1)}`.padEnd(20),'own body',cars(k),'in a wall',wall(k),k.h?'top '+k.h.toFixed(1):'');
console.log('closer than 7 m on the same side:');for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const a=C[i],b=C[j],d=Math.hypot(a.x-b.x,a.z-b.z);if(d<7)console.log(' ',a.who,a.t.toFixed(0),'+',b.who,b.t.toFixed(0),d.toFixed(1)+' m',a.o>0?'west':'east');}
process.exit(0);
