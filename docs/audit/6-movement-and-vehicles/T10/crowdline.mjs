/* How much of the crowd's pavement line (crowd.js:148-170) lies over water. node crowdline.mjs <branch> */
import path from 'node:path';const T=path.resolve(process.argv[2])+'/';const { buildCity }=await import(T+'tools/sim/city.mjs');
for(const full of [true,false]){const c=await buildCity({full,hosted:true,near:()=>false}),D=c.district,m={inWater:0,inOpenWater:0,afloat:0,total:0},cell={};
for(const e of D.graph.edges){for(let i=0;i+1<e.points.length;i++){const[ax,az]=e.points[i],[bx,bz]=e.points[i+1],L=Math.hypot(bx-ax,bz-az);if(!L)continue;const ux=(bx-ax)/L,uz=(bz-az)/L,g=Math.min(L*.4,e.width/2+8);if(L<g*2+6)continue;
for(let t=g+.5;t<L-g;t++)for(const s of[1,-1]){const o=(e.width/2+2.4)*s,x=ax+ux*t-uz*o,z=az+uz*t+ux*o;if(D.roadDepth(x,z)<.8)continue;m.total++;if(D.inWater(x,z))m.inWater++;if(D.inOpenWater(x,z))m.inOpenWater++;if(D.afloat(x,z)){m.afloat++;const k=`${Math.round(x/200)*200},${Math.round(z/200)*200}`;cell[k]=(cell[k]??0)+1;}}}}
console.log(full?'whole bay':'compact',JSON.stringify(m),'afloat by place',Object.entries(cell).sort((a,b)=>b[1]-a[1]).slice(0,14).map(q=>q.join(': ')).join(' | '));
if(full)for(const[x,z]of[[1528,1120],[3300,3015],[3300,2985],[1950,2500],[2898,2900]])console.log(x,z,'inWater',D.inWater(x,z),'open',D.inOpenWater(x,z),'afloat',D.afloat(x,z));}
process.exit(0);
