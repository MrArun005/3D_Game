import * as T from 'three';

/** Metres a point of the far range may stand off its true height, per metre of distance. */
export const RANGE_SLACK=.002;

/**
 * The same relief with triangles only where the ground needs them: right-angled
 * triangles halved until no grid point lies more than `most` metres off (RTIN,
 * Evans et al. 1998). `h` is (2^k + 1) rows of a grid whose width is a whole
 * number of such squares; `most` may be a function of the row; both squares of a seam are measured level by level
 * together, so their edges split alike and nothing cracks. -> index array.
 */
export function thinRelief(h,W,H,most) {
  const S=H-1, tiles=(W-1)/S, err=new Float32Array(W*H), small=S*S*2-2, parents=small-S*S;
  const at=(x,y)=>y*W+x, tri=new Int32Array(4), allow=typeof most==='function'?most:()=>most||1e-9;
  const corners=(i)=>{ let id=i+2,ax=0,ay=0,bx=0,by=0,cx=0,cy=0; if(id&1){bx=by=cx=S}else{ax=ay=cy=S} while((id>>=1)>1){const mx=(ax+bx)>>1,my=(ay+by)>>1; if(id&1){bx=ax;by=ay;ax=cx;ay=cy}else{ax=bx;ay=by;bx=cx;by=cy} cx=mx;cy=my} tri[0]=ax;tri[1]=ay;tri[2]=bx;tri[3]=by; };
  for(let i=small-1;i>=0;i--){
    corners(i); const [ax,ay,bx,by]=tri, mx=(ax+bx)>>1,my=(ay+by)>>1,cx=mx+my-ay,cy=my+ax-mx;
    for(let t=0;t<tiles;t++){
      const o=t*S,m=at(o+mx,my); let e=Math.abs((h[at(o+ax,ay)]+h[at(o+bx,by)])/2-h[m])/allow(my);
      if(i<parents) e=Math.max(e,err[at(o+((ax+cx)>>1),(ay+cy)>>1)],err[at(o+((bx+cx)>>1),(by+cy)>>1)]);
      if(e>err[m]) err[m]=e;
    }
  }
  const out=[], cut=(o,ax,ay,bx,by,cx,cy)=>{ const mx=(ax+bx)>>1,my=(ay+by)>>1;
    if(Math.abs(ax-cx)+Math.abs(ay-cy)>1 && err[at(o+mx,my)]>1){cut(o,cx,cy,ax,ay,mx,my);cut(o,bx,by,cx,cy,mx,my)}
    else out.push(at(o+ax,ay),at(o+bx,by),at(o+cx,cy)); };
  for(let t=0;t<tiles;t++){cut(t*S,0,0,S,S,S,0);cut(t*S,S,S,0,0,0,S)}
  return out;
}

// Elevation and baked slope lighting share a grid. Bend the outer foothills
// around the pass while leaving the central summit and road unchanged.
export async function addRange(root) {
  const [heights,map]=await Promise.all([
    fetch('/terrain/khumbu.bin').then(r=>r.arrayBuffer()),
    new T.TextureLoader().loadAsync('/terrain/khumbu.webp')
  ]);
  const W=513,H=257, data=new Float32Array(heights);
  if(data.length!==W*H) throw Error('Missing Kesar relief');
  const g=new T.PlaneGeometry(8192,4096,W-1,H-1);
  g.rotateX(-Math.PI/2);
  const {position,uv}=g.attributes;
  for(let i=0;i<data.length;i++){
    const x=position.getX(i), t=1-uv.getY(i);
    const bend=T.MathUtils.smoothstep(Math.abs(x),500,1750);
    position.setXYZ(i,1985+x,data[i]-270*T.MathUtils.smoothstep(t,.88,1),-4920+t*4096+bend*1700);
    uv.setY(i,t);
  }
  map.colorSpace=T.SRGBColorSpace;
  map.flipY=false;
  map.anisotropy=4;
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshLambertMaterial({map,side:T.DoubleSide}));
  mesh.name='Khumbu · Mapzen Terrain Tiles · /terrain/NOTICE.md';
  // From the city (south of z 620) every point of the range is 1.4 km off or
  // more: the thinned mesh there, out by a tenth of a degree at the very most.
  // Four strips of it, each with bounds of its own: looking out to sea draws none.
  const y=new Float32Array(data.length);for(let i=0;i<y.length;i++)y[i]=position.getY(i);
  const strips=[[],[],[],[]], thin=thinRelief(y,W,H,(row)=>RANGE_SLACK*(620+4920-row*16)), v=new T.Vector3();
  for(let i=0;i<thin.length;i+=3) strips[Math.min(3,Math.floor((thin[i]%W+thin[i+1]%W+thin[i+2]%W)/3/(W-1)*4))].push(thin[i],thin[i+1],thin[i+2]);
  const far=new T.Group();far.name='range-far';
  for(const strip of strips){
    const f=new T.BufferGeometry(), box=new T.Box3();
    for(const k of ['position','normal','uv'])f.setAttribute(k,g.attributes[k]);
    f.setIndex(strip);for(const i of strip)box.expandByPoint(v.fromBufferAttribute(position,i));
    f.boundingBox=box;f.boundingSphere=box.getBoundingSphere(new T.Sphere());
    const m=new T.Mesh(f,mesh.material);m.name=mesh.name;far.add(m);
  }
  root.userData.range={near:mesh,far};
  root.add(far);
  root.add(mesh);
}
