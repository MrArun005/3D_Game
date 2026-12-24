import { playerKit } from './bodies.js';
import { coupes, coupeProfile, dressCoupe } from './coupes.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft } from '../core/geometry.js';
import { sedanFit } from './cabin.js';
import { doorLining } from './carRig.js';
import { classics, drawn } from './bodySpecs.js';

const first = {
  ...coupes,
  'alpine-rs': {name:'AERON RS',color:0x126eda,trim:0x2b3d58,roof:1.39,width:.948,plate:'RS  630',rear:3.92},
  'alpine-s': {name:'AERON S8',color:0x49706b,trim:0x8a6f52,roof:1.47,width:.965,plate:'S8  850',rear:4.04},
  'vela-gt': {name:'VELA GT',color:0xe42726,trim:0x5a2022,roof:1.46,width:.905,plate:'GT  160',rear:3.81}
};
export const sedans = {...first, ...classics};
/** Is this body built here, in code, wheels and doors and all? */
export const isBuilt = (id) => Object.hasOwn(sedans,id)||Object.hasOwn(drawn,id);
/** Any built car by id. Those in bodySpecs.js are built by a file of their own, fetched when first needed. */
export async function builtKit(id,u) {
  return Object.hasOwn(drawn,id)?playerKit(id,u):sedanKit(id,u);
}
export function sedanKit(id,u) {
  const spec=first[id], gt=id==='vela-gt', sport=id==='alpine-rs';
  const {width:w,roof:h,rear:r}=spec;
  const group=new T.Group(), buckets=new Map();
  const finish=new T.MeshPhysicalMaterial({color:spec.color,roughness:.19,metalness:.62,envMapIntensity:1.35,clearcoat:1,clearcoatRoughness:.13});
  const black=new T.MeshStandardMaterial({color:0x101419,roughness:.34,metalness:.28});
  const inside=black.clone();   // floor, seats and shelf: seen through the glass, put away when you sit in there (cabin.js)
  const silver=new T.MeshStandardMaterial({color:0xadb9c4,roughness:.22,metalness:.83});
  const glass=new T.MeshStandardMaterial({color:0x182933,metalness:.43,roughness:.075,envMapIntensity:1.8,side:T.DoubleSide,transparent:true,opacity:.95});
  const riders=new Map();   // mirrors, handles and trim that swing with a door
  let ride=null;
  const add=(g,m)=>{if(ride){(riders.get(ride)??riders.set(ride,[]).get(ride)).push([g,m]);return}const a=buckets.get(m)??[];a.push(g);buckets.set(m,a)};
  function box(m,x,y,z,l,a,b,rad=.012,roll=0,yaw=0){
    const g=new RoundedBoxGeometry(l,a,b,1,rad);
    g.rotateZ(roll);g.rotateY(yaw);g.translate(x,y,z);
    ride=Math.abs(z)>w*.84&&y>.7&&x-l/2>1.6&&l<.3?doorAt(x,z):null;add(g,m);ride=null;
  }
  // Longitudinal sections in metres from front bumper. Cut the wheel arches
  // around the same axle centres used by the suspension.
  const coupe=Object.hasOwn(coupes,id);
  // Doors as [front edge, rear edge]: the shut lines the body already draws.
  const DOORS=coupe?{F:[1.523,3.1]}:{F:[1.475,2.7],R:[2.7,3.288]}, SILL=.235;
  const doorAt=(x,z)=>{for(const k in DOORS)if(x>DOORS[k][0]&&x<DOORS[k][1])return 'door'+k+(z>0?'L':'R');return null};
  const top=coupe?coupeProfile(id,h,r):[[0,.735],[.09,.8],[.42,.855],[1.27,.917],[1.53,.936],[1.61,.97],[2.12,h-.08],[2.28,h-.025],[2.49,h],[2.66,h],[2.76,h],[3.06,h-.012],[3.23,h-.044],[r-.1,1.04],[r,.994],[4.42,.972],[4.59,.947],[4.64,.89]];
  // Use fixed belt and sill heights so raising the wheel cutout never
  // stretches the doors. The shoulder flares only above each tyre.
  const curve=new T.SplineCurve(top.map(([x,y])=>new T.Vector2(x,y)));
  const samples=curve.getPoints(180);
  const xs=top.map(a=>a[0]);
  for(let i=1;i<116;i++)xs.push(i*.04);
  for(const axle of [.98,3.7])for(let i=0;i<=24;i++)xs.push(axle+.383*Math.cos(i*Math.PI/24));
  for(const d of Object.values(DOORS))xs.push(...d);
  const stations=[...new Set(xs.map(x=>+x.toFixed(5)))].sort((a,b)=>a-b).map(x=>{
    const j=Math.max(1,samples.findIndex(p=>p.x>=x)),a=samples[j-1],b=samples[j];
    const y=T.MathUtils.lerp(a.y,b.y,(x-a.x)/(b.x-a.x));
    const d=Math.min(Math.abs(x-.98),Math.abs(x-3.7));
    const arch=d<=.38301?.345+Math.sqrt(Math.max(0,.383**2-d*d)):.158;
    const end=Math.max(0,1-Math.min(x,4.64-x)/.54);
    const width=w-.14*end**2+.022*Math.exp(-6*d*d)-(coupe?.053*(1-Math.exp(-5*d*d)):0);
    return [x,arch,y,width*.94,width,width*.92-Math.max(0,y-.93)*.42,Math.min(y-.048,.867+.011*x)];
  });
  function section([x,b,t,l,m,r,s]){
    const h=t-s, k=Math.min(.06,(s-b)*.23);
    const side=[[0,b],[l*.72,b],[l,b],[m*.992,b+k*.48],[m,b+k],
      [m*.989,b+(s-b)*.38],[m*.995,b+(s-b)*.69],[m,s-k],
      [m*.999,s-k*.4],[m*.979,s],[m*.948,s+.074*h],
      [r+.009,t-.16*h],[r,t-.09*h],[r*.94,t-.045*h],
      [r*.79,t-.021*h],[r*.49,t-.006*h],[0,t]];
    return side.concat(side.slice(1,-1).reverse().map(([z,y])=>[-z,y]));
  }
  const skin=(x,f,b,y)=>{
    if(y<(coupe?.914:.939)||x<1.62||x>r-.09)return 'body';
    if(coupe && f>.09 && f<.87 && x>1.87 && x<r-.53)return 'glass';
    if(!coupe && f>.07&&f<.877&&b>.69&&Math.abs(x-2.685)>.047&&x<r-.35&&x>1.88)return 'glass';
    if(f>.88&&b<.76&&(x<2.22||x>3.23))return 'glass';
    return 'body';
  };
  const belt=coupe?.914:.939;
  const panels=loft(stations,(x,f,b,y,z)=>{
    const kind=skin(x,f,b,y), d=b>.6?doorAt(x,z):null;
    if(!d)return kind;
    if(kind==='glass')return d+'g';
    return y>SILL&&y<belt?d:kind;
  },44,section);
  const hull=new T.Mesh(panels.body,finish);
  hull.castShadow=hull.receiveShadow=true;
  const hides=[new T.Mesh(panels.glass,glass)];
  group.add(hull,hides[0]);
  const doors={};
  const doorMesh=(pivot,g,m)=>{const o=new T.Mesh(g,m);if(m===glass)hides.push(o);o.receiveShadow=true;pivot.add(o);return o};
  const hinge=key=>{
    const x=DOORS[key[4]][0], s=key[5]==='L'?1:-1, p=new T.Vector3(x+.012,0,s*(w-.07));
    const pivot=new T.Group();pivot.position.copy(p);group.add(pivot);
    const outer=panels[key].translate(-p.x,0,-p.z), inner=doorLining(outer,s);
    doorMesh(pivot,outer,finish).castShadow=true;doorMesh(pivot,inner,black);
    if(panels[key+'g'])doorMesh(pivot,panels[key+'g'].translate(-p.x,0,-p.z),glass);
    doors[key]={pivot,target:0,open:-s*1.08,speed:5.5};
    return p;
  };
  const hinges={};
  for(const k in DOORS)for(const s of 'LR')hinges['door'+k+s]=hinge('door'+k+s);
  box(inside,2.4,.235,0,1.86,.05,w*1.87);   // floor pan: an open door showed the road through the car
  if(coupe) dressCoupe(id,w,{box,add,black,inside,silver,finish,u,T});
  else {
  box(inside,2.4,.42,0,3.85,.35,1.25);
  box(inside,2.15,.89,0,.52,.105,1.38);
  for(const s of [-1,1]){
    const side=s*w;
    box(inside,2.52,.87,.35*s,.2,.57,.4,.08);
    box(inside,2.54,1.191,.35*s,.16,.19,.27,.055);
    box(black,2.34,.177,side*.974,1.92,.084,.068);
    box(black,1.85,1.002,side,.168,.1,.245,.04);
    box(finish,1.84,1.037,side,.175,.054,.245,.025);
    for(const x of [2.49,3.24])box(gt?finish:silver,x,.807,side,.158,.027,.032);
    for(const x of [1.475,2.7,3.288])box(black,x,.562,side*.989,.008,.56,.014,.003);
    box(silver,2.695,.931,side*.922,1.63,.014,.016,.005,.014);
    box(finish,.042,.456,s*.43,.133,.126,.84,.061,0,s*.105);
    box(finish,.082,.208,s*.655,.22,.093,.393,.044,0,s*.21);
    box(black,.007,.631,s*.569,.079,.149,.469,.035,0,s*.14);
    for(const z of [.459,.656]) {
      box(u.headMat,-.034,.614,s*z,.024,.024,.155,.008,0,s*.14);
      box(u.headMat,-.032,.652,s*(z+.068),.025,.074,.019,.008,.06,s*.14);
    }
    box(black,.016,.32,s*.642,.08,.202,.25,.034);
    for(let i=0;i<3;i++)box(silver,-.027,.267+i*.051,s*.642,.02,.009,.193);
    // Split vertical grille on the two larger saloons, a single red belt on the GT.
    box(black,-.018,gt?.626:.556,s*.157,.055,gt?.15:sport?.351:.263,.302,.04);
    for(let j=1;j<7;j++) box(silver,-.05,gt?.626:.56,s*j*.044,.012,gt?.102:sport?.289:.207,.009);
    box(finish,4.588,.46,s*.51,.166,.127,.66,.061,0,-s*.125);
    box(black,4.629,.759,s*.553,.064,.143,.564,.035,0,-s*.08);
    for(let j=0;j<(gt?1:2);j++)box(u.tailMat,4.664,.797-j*.059,s*.548,.027,.024,.477,.008,0,-s*.08);
    box(u.tailMat,4.649,.755,s*.779,.031,.096,.033);
    box(u.reverseMat,4.68,.73,s*.355,.013,.015,.087);
    box(black,4.518,.734,side*.933,.216,.084,.031,.012,0,s*.37);
    box(u.tailMat,4.518,.754,side*.949,.216,.021,.021,.008,0,s*.37);
    box(u.tailMat,4.645,.406,s*.688,.024,.018,.18);
    for(let j=0;j<(gt?1:2);j++)for(const [m,rad,x] of [[silver,.058,4.626],[black,.046,4.635]]){
      const pipe=new T.CylinderGeometry(rad,rad,.16,20);
      pipe.rotateZ(Math.PI/2);pipe.translate(x,.266,s*(.645-.129*j));add(pipe.toNonIndexed(),m);
    }
  }
  box(black,.014,.305,0,.11,.184,.928);
  box(black,.03,.172,0,.19,.045,1.65);
  if(gt)box(finish,-.054,.708,0,.014,.016,1.48);
  box(silver,-.05,.761,0,.018,.043,.076);
  for(let i=0;i<4;i++)box(black,-.048,.254+.033*i,0,.018,.015,.89);
  box(finish,4.586,.596,0,.118,.56,1.639,.056);
  box(black,4.615,.26,0,.118,.185,1.57,.045);
  for(let i=-3;i<=3;i++)box(black,4.623,.197,.112*i,.166,.141,.022);
  box(black,4.58,.963,0,.139,sport?.061:.034,1.59,.015,.13);
  if(!sport) box(u.tailMat,4.663,.797,0,.022,.016,.63);
  box(silver,4.655,.692,0,.018,.048,.092);
  box(black,4.643,.549,0,.045,.159,.54);
  }
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle='#e5e6db';ctx.fillRect(0,0,512,128);
    ctx.fillStyle='#154ea3';ctx.fillRect(0,0,44,128);ctx.fillStyle='#101822';ctx.font='bold 103px monospace';ctx.textAlign='center';ctx.fillText(spec.plate,270,101);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const plate=new T.Mesh(new T.PlaneGeometry(.485,.12),new T.MeshStandardMaterial({map}));
    plate.rotation.y=Math.PI/2;plate.position.set(coupe?4.751:4.668,coupe?.494:.55,0);group.add(plate);
  }
  for(const [key,list] of riders){
    const by=new Map(),p=hinges[key];
    for(const [g,m] of list)(by.get(m)??by.set(m,[]).get(m)).push(g.translate(-p.x,0,-p.z));
    for(const [m,gs] of by)doorMesh(doors[key].pivot,mergeGeometries(gs),m);
  }
  for(const [mat,parts] of buckets){
    const mesh=new T.Mesh(mergeGeometries(parts),mat);
    mesh.receiveShadow=true;group.add(mesh);if(mat===inside)hides.push(mesh);
  }
  group.rotation.y=Math.PI;group.position.x=2.32;
  const wrap=new T.Group();wrap.add(group);
  return {group:wrap,finish,hull,doors,standardWheels:true,hides,fit:shift=>sedanFit(spec,shift+2.32),trim:spec.trim};
}
