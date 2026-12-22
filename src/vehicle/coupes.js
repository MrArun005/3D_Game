// Original coupe bodywork. Coordinates run from front to rear in metres.
export const coupes={
  'riva-6':{name:'RIVA SIX',color:0xd31c12,trim:0x8c5a3a,roof:1.27,width:.974,plate:'RV  620',rear:4.12},
  'kestrel-r':{name:'KESTREL R',color:0xffaa16,trim:0x33363d,roof:1.18,width:.998,plate:'KR  810',rear:3.64},
  'lumen-t':{name:'LUMEN TOURING',color:0xb9dddb,trim:0x6d7f83,roof:1.35,width:.944,plate:'LT  420',rear:4.23}
};
export function coupeProfile(id,h,r){
  const track=id==='kestrel-r', tour=id==='lumen-t';
  return [[0,track?.563:.638],[.12,.714],[.44,.797],[.93,.858],[1.32,.87],
    [1.51,.895],[1.64,.948],[2.13,h-.066],[2.35,h-.013],[2.52,h],
    [2.77,h-.008],[3.03,h-.038],[r-.17,tour?1.01:.975],[r,.947],
    [4.32,tour?.912:.953],[4.55,.929],[4.64,.865]];
}
export function dressCoupe(id,w,{box,add,black,inside,silver,finish,u,T}){
  const track=id==='kestrel-r', tour=id==='lumen-t';
  const riva=id==='riva-6';
  function disc(m,x,y,z,r,inner=0){
    const g=inner?new T.TorusGeometry(r,inner,7,36):new T.CylinderGeometry(r,r,.042,36);
    if(inner)g.rotateY(Math.PI/2);else g.rotateZ(Math.PI/2);
    g.translate(x,y,z);add(g.toNonIndexed(),m);
  }
  box(inside,2.34,.415,0,3.99,.34,1.22);
  box(inside,2.32,.865,0,.61,.108,1.36);
  box(finish,.059,.352,0,.171,.371,1.648,.084);
  box(black,-.021,.329,0,.087,.211,1.01,.043);
  for(let i=0;i<4;i++)box(silver,-.067,.266+i*.043,0,.009,.008,.852);
  box(finish,-.016,.199,0,.124,.059,1.589,.028);
  box(black,-.025,.531,0,.059,.071,.611,.028);
  box(silver,-.059,.532,0,.012,.04,.083);
  box(finish,4.547,.487,0,.16,.304,1.638,.07);
  box(black,.036,.158,0,.226,.045,1.66,.02);
  // Horizontal sections taper into the quarter panels. The inset lamp
  // panel, painted bumper and diffuser share the same curvature.
  function band(material,x,y,z0,z1,height,depth,sweep,rise=0){
    const positions=[],uv=[];
    for(let i=0;i<=32;i++){
      const f=i/32,z=z0+(z1-z0)*f;
      const px=x-sweep*z*z,py=y+rise*z*z;
      for(const [dx,dy] of [[-depth,-height/2],[0,-height/2+.009],[.007,0],[0,height/2-.009],[-depth,height/2]]){
        positions.push(px+dx,py+dy,z);uv.push(f,dy/height+.5);
      }
    }
    const idx=[];
    for(let j=0;j<32;j++)for(let k=0;k<4;k++){
      const a=j*5+k;idx.push(a,a+1,a+5,a+5,a+1,a+6);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();add(g.toNonIndexed(),material);
  }
  band(finish,4.723,.487,-.823,.823,.289,.128,.114,.038);
  band(black,4.726,.73,-.821,.821,.177,.085,.113,.032);
  band(finish,4.708,.859,-.812,.812,.079,.094,.104,.012);
  band(black,4.728,.266,-.818,.818,.196,.17,.144,.049);
  band(black,4.741,.174,-.816,.816,.044,.16,.139,.042);
  box(black,4.727,.494,0,.042,.163,.583,.019);
  box(silver,4.751,.585,0,.022,.009,.467);
  for(const s of [-1,1])box(silver,4.747,.737,.037*s,.012,.016,.089,.004,0,0);
  for(let i=-2;i<=2;i++)box(black,4.679,.211,i*.135,.208,.123,.015,.006,.17);
  box(u.tailMat,4.656,.925,0,.021,.02,.47);
  for(const s of [-1,1]){
    const side=s*w;
    box(inside,2.46,.864,s*.345,.175,.556,.385,.082);
    box(black,2.32,.162,side*.988,1.89,.106,.074,.031);
    box(black,1.855,.981,side*.916,.114,.051,.285,.022,-.13);
    box(finish,1.852,1.027,side*1.033,.184,.101,.227,.05);
    box(silver,1.944,1.023,side*1.036,.012,.067,.159,.005);
    box(tour?silver:black,2.96,.801,side,.165,.025,.018);
    box(black,1.523,.551,side*.966,.008,.523,.013);
    box(black,3.115,.58,side*.968,.007,.493,.019,.003,.158);
    box(black,.017,.339,s*.679,.137,.179,.224,.054,0,s*.19);
    for(let i=0;i<3;i++)box(silver,-.055,.289+i*.049,s*.679,.014,.012,.162,.004,0,s*.19);
    if(tour){
      disc(black,-.009,.546,.61*s,.117);
      disc(u.headMat,-.037,.546,.61*s,.087,.014);
      disc(silver,-.035,.546,.61*s,.041);
    }else{
      box(black,-.005,.539,s*.58,.105,.099,.428,.044,0,s*.11);
      for(let k=0;k<3;k++)box(u.headMat,-.076+k*.012,.539,s*(.47+k*.108),.024,.022,.093,.01,0,s*.11);
    }
    if(track){
      box(black,3.096,.473,side*.958,.245,.221,.038,.018,.28,-s*.11);
      for(let k=0;k<3;k++)box(silver,3.096,.424+k*.048,side*.981,.19,.01,.012,.004,.28,-s*.11);
      box(black,4.291,1.064,s*.488,.118,.287,.046,.014,-.29);
      box(black,4.388,1.21,s*.923,.325,.156,.026,.012);
    }
    // Recessed twin-ring lamps give the Riva its own silhouette at night.
    // All pieces feed the existing material batches and brake-light circuit.
    if(riva){
      for(const offset of [.52,.72]){
        const z=s*offset, x=4.75-.113*z*z;
        disc(black,x,.744,z,.088);
        disc(silver,x+.023,.744,z,.078,.004);
        disc(u.tailMat,x+.029,.744,z,.063,.009);
        disc(u.tailMat,x+.03,.744,z,.035,.004);
      }
      // A slim sill blade follows the lower edge of the door.
      box(silver,2.42,.193,side*1.02,1.63,.012,.014,.004);
    }
    const start=tour?.355:.16;
    for(let i=0;i<(riva?0:track?3:2);i++){
      const z0=i===0?start:.343;
      band(u.tailMat,4.741,.764-i*.043,s<0?-.802:z0,s<0?-z0:.802,.027,.021,.122,.032);
    }
    box(u.tailMat,4.675,.761,s*.797,.03,.076,.029,.009,0,s*.19);
    box(u.reverseMat,4.736,.689,s*.26,.016,.024,.114,.007,0,s*.06);
    box(black,4.557,.755,s*(w-.129),.192,.104,.03,.011,0,s*.352);
    box(u.tailMat,4.558,.784,s*(w-.112),.201,.026,.017,.008,0,s*.352);
    box(u.tailMat,4.647,.451,s*.676,.032,.019,.195,.008,0,s*.19);
    for(let i=0;i<(tour?1:2);i++){
      const z=s*(.617-.134*i);
      disc(black,4.733,.281,z,.067);
      disc(silver,4.759,.281,z,.057,.006);
      disc(black,4.739,.281,z,.046);
    }
  }
  if(track)box(black,4.39,1.209,0,.269,.05,1.85,.022,.09);
  else if(riva){
    band(finish,4.69,.959,-.81,.81,.065,.185,.17,.047);
    band(black,4.697,.939,-.805,.805,.023,.084,.17,.047);
  }
  else box(finish,4.551,.944,0,.144,.048,1.58,.023,.11);
  if(track)for(let k=0;k<4;k++)box(black,4.146+k*.086,.958,0,.044,.019,1.036);
}
