// Who is on the water? The game's own Traffic (police) and Crowd round a car driven along the roads, whole bay, no picture.
// From the root of the code under test: node <this file> [seconds a run] [runs a place] [easy|hard]. Counted; a seed repeats.
const R=process.cwd()+'/',{Chase,street}=await import(R+'tools/sim/police.mjs'),{Crowd}=await import(R+'src/game/crowd.js'),{groundHeightAt}=await import(R+'src/world/metrics.js'),THREE=await import('three'),{Rng}=await import(R+'src/core/rng.js').then(m=>({Rng:m}));
const secs=+(process.argv[2]??120),runs=+(process.argv[3]??2),hard=process.argv[4]==='hard',city=street(),D=city.district,G=D.graph,N=new Map(G.nodes.map(n=>[n.id,n]));
let s=1;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
const over=(x,z,pad)=>D.inOpenWater(x,z)&&!D.onCarriageway(x,z,pad)&&groundHeightAt(x,z)<0.6,wet=(x,z)=>over(x,z,1.5),wetFoot=(x,z)=>over(x,z,0.6);   // nothing but water is drawn there: outside the parapet, which stands at the kerb, and not up on a deck
const river=D.data.water.river.points,bay=D.data.water.bay,near=(x,z)=>{let r=1e9,b=1e9;const seg=(p,q)=>{const vx=q[0]-p[0],vz=q[1]-p[1],t=Math.max(0,Math.min(1,((x-p[0])*vx+(z-p[1])*vz)/(vx*vx+vz*vz||1)));return Math.hypot(x-p[0]-vx*t,z-p[1]-vz*t)};for(let i=1;i<river.length;i++)r=Math.min(r,seg(river[i-1],river[i])-55);for(let i=0;i<bay.length;i++)b=Math.min(b,seg(bay[i],bay[(i+1)%bay.length]));return[r,b]};
const adj=new Map();for(const e of G.edges)for(const[a,b]of[[e.a,e.b],[e.b,e.a]])(adj.get(a)??adj.set(a,[]).get(a)).push([b,e]);
const L=D.liftSystem,lm=L&&[(L.a[0]+L.b[0])/2,(L.a[1]+L.b[1])/2];
const at=n=>near(n.x,n.y),pick=f=>{const l=G.nodes.filter(n=>(adj.get(n.id)?.length??0)>1&&f(n));return()=>l[rnd()*l.length|0]};
const dl=n=>Math.hypot(n.x-lm[0],n.y-lm[1]);
const places={'lift bridge':[pick(n=>dl(n)<300),n=>dl(n)<420],'river, elsewhere':[pick(n=>at(n)[0]<70&&dl(n)>500),n=>at(n)[0]<130],'bay and harbour':[pick(n=>at(n)[1]<90&&n.x<3500),n=>at(n)[1]<170],'the Sands and the sea':[pick(n=>n.x>3500),n=>n.x>3400],'spawn, first 600 m':[pick(n=>Math.hypot(n.x-2341,n.y-1400)<150),n=>Math.hypot(n.x-2341,n.y-1400)<600],'anywhere':[pick(()=>true),()=>true]};
if(process.argv[5])for(const k of Object.keys(places))if(!k.startsWith(process.argv[5]))delete places[k];
const drive=(start,stay,speed)=>{let a=start,b=null,k=0,len=1,pts,prev=null;const next=()=>{const l=adj.get(a.id).filter(([i])=>i!==prev),m=l.filter(([i])=>stay(N.get(i))),q=(m.length?m:l.length?l:adj.get(a.id));const [i]=q[rnd()*q.length|0];prev=a.id;b=N.get(i);k=0;len=Math.hypot(b.x-a.x,b.y-a.y)||1};next();return(me,dt)=>{k+=speed*dt/len;if(k>=1){a=b;next();}const ux=(b.x-a.x)/len,uz=(b.y-a.y)/len;me.x=a.x+(b.x-a.x)*k-uz*3;me.z=a.y+(b.y-a.y)*k+ux*3;me.y=groundHeightAt(me.x,me.z);me.yaw=Math.atan2(-uz,ux);}};
{ // how much of the pavement line lies over water
 let all=0,w=0,roads=new Set(),best=[1e9];const by={river:0,'bay and harbour':0,sea:0};for(const e of G.edges){const a=N.get(e.a),b=N.get(e.b),l=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/l,uz=(b.y-a.y)/l;for(let t=2.5;t<l;t+=5)for(const s of[-1,1]){const o=(e.width/2+2.4)*s,x=a.x+ux*t-uz*o,z=a.y+uz*t+ux*o;if(D.roadDepth(x,z)<0.8)continue;all+=5;if(wetFoot(x,z)){w+=5;roads.add(e);const[r]=near(x,z);by[x>D.bounds.w?'sea':r<1?'river':'bay and harbour']+=5;const d=Math.hypot(x-2341,z-1400);if(d<best[0])best=[d|0,x|0,z|0];}}}
 console.log('pavement line',(all/1000).toFixed(1),'km, over water',(w/1000).toFixed(2),'km on',roads.size,'roads',JSON.stringify(by),'nearest to the start: '+best[0]+' m at '+best.slice(1));}
console.log((hard?'hard':'easy')+', '+secs+' s a run, car at 58 km/h; cars, officers and people within 120 m of you. "time": share of the time with at least one on the water');
const rows={};
for(const[name,[from,stay]]of Object.entries(places))for(const stars of [2,3,4]){const o={runs:0,'runs with a cruiser on water':0,'cruiser time %':0,'officer time %':0,'people time %':0,'people on water, mean':0,'people near, mean':0};let ex=null,ep=null;
 for(let r=0;r<runs;r++){const n=from(),go=drive(n,stay,16),c=new Chase(city,{hard,x:n.x,z:n.y,cars:8,wanted:stars});c.me.onFoot=false;const crowd=new Crowd(new THREE.Scene(),D,110);crowd.solids=()=>[];c.traffic.crowd=crowd;let f=0,w=0,of=0,pt=0,pm=0,pn=0;
  c.run(secs,(c,dt)=>{go(c.me,dt);c.traffic.wanted=stars;crowd.update(c.me,dt,()=>{});f++;const T=c.traffic,cl=(x,z)=>Math.hypot(x-c.me.x,z-c.me.z)<120;let a=0,b=0,p=0;
   for(const q of T.police){if(!q.live)continue;if(cl(q.x,q.z)&&wet(q.x,q.z)){a++;ex??=[name,q.x|0,q.z|0,q.mode];}if(q.deployed&&!q.down&&cl(q.coverX,q.coverZ)&&wetFoot(q.coverX,q.coverZ))b++;}
   for(const q of crowd.people){if(!q.live||!cl(q.x,q.z))continue;pn++;if(wetFoot(q.x,q.z)){p++;ep??=[q.x|0,q.z|0];}}
   w+=a>0;of+=b>0;pt+=p>0;pm+=p;});
  o.runs++;o['runs with a cruiser on water']+=w>30;o['cruiser time %']+=100*w/f/runs;o['officer time %']+=100*of/f/runs;o['people time %']+=100*pt/f/runs;o['people on water, mean']+=pm/f/runs;o['people near, mean']+=pn/f/runs;}
 for(const k in o)o[k]=+o[k].toFixed(2);o.car=ex?.slice(1).join(' ');o.person=ep?.join(' ');rows[name+' '+stars+'*']=o;}
console.table(rows);process.exit(0);
