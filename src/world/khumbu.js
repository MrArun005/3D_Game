import * as T from 'three';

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
  root.add(mesh);
}
