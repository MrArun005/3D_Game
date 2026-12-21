import { PointLight, SpotLight, REVISION, Frustum, Sphere, Vector3, Vector4 } from 'three';
import { If, Loop, int, dot, directPointLight, uniformArray, positionView, float, smoothstep } from 'three/tsl';

const frustum = new Frustum(), bounds = new Sphere();
const pos = new Vector3(), axis = new Vector3();
// Header plus four vec4s per active light. Use the same camera space,
// intensity, cone cosines and attenuation law as r185's analytic lights.
export function packLights(rows, lights, view, camera) {
  if (camera) frustum.setFromProjectionMatrix(camera.projectionMatrix,camera.coordinateSystem,camera.reversedDepth);
  let n=0;
  for (const l of lights) {
    if (l.intensity === 0) continue;
    pos.setFromMatrixPosition(l.matrixWorld).applyMatrix4(view);
    if (camera && l.distance > 0 && !frustum.intersectsSphere(bounds.set(pos,l.distance))) continue;
    const i=1+4*n++;
    if (l.isSpotLight) {
      axis.setFromMatrixPosition(l.target.matrixWorld).applyMatrix4(view).sub(pos).negate().normalize();
      rows[i+2].set(axis.x,axis.y,axis.z,Math.cos(l.angle));
      rows[i+3].x=Math.cos(l.angle*(1-l.penumbra));
    } else rows[i+2].set(0,0,0,-2);
    rows[i].set(pos.x,pos.y,pos.z,l.distance);
    rows[i+1].set(l.color.r*l.intensity,l.color.g*l.intensity,l.color.b*l.intensity,l.decay);
  }
  rows[0].x=n;
}

function table(lights) {
  const rows=Array.from({length:1+4*lights.length},()=>new Vector4(0,0,0,0));
  const data=uniformArray(rows,'vec4');
  const upload=data.update;
  data.update=function(frame) {
    if (frame?.camera) packLights(rows,lights,frame.camera.matrixWorldInverse,frame.camera);
    upload.call(this,frame);
  };
  return data;
}

// One dynamically bounded loop instead of a full copy of every material's
// lighting model for every lamp, even inactive strobes and muzzle flashes.
// The shader only skips work whose attenuation would be exactly zero.
export function gateLocalLights(renderer) {
  const lib=renderer.library;
  if (REVISION!=='185' || !lib?.lightNodes) return;
  const tables=new WeakMap();
  for (const type of [PointLight,SpotLight]) {
    const Base=lib.getLightNodeClass(type);
    if (!Base || Base.pooled) continue;
    lib.lightNodes.set(type,class LocalLight extends Base {
      static pooled=true;
      get poolable() {
        const l=this.light;
        return !l.castShadow && !l.map && !l.colorNode;
      }
      setup(builder) {
        if (!this.poolable) return super.setup(builder);
        const group=builder.lightsNode;
        const nodes=group.getLightNodes(builder).filter(node=>node.poolable);
        if (nodes[0]!==this) return;
        let entry=tables.get(group);
        if (!entry || entry.lights.length!==nodes.length || nodes.some((n,i)=>n.light!==entry.lights[i])) {
          const lights=nodes.map(n=>n.light);
          entry={lights,data:table(lights)};
          tables.set(group,entry);
        }
        const data=entry.data;
        const point=builder.context.positionView || positionView;
        Loop({start:int(0),end:int(data.element(0).x),type:'int'},({i})=>{
          const k=i.mul(4).add(1);
          const p=data.element(k), v=p.xyz.sub(point);
          If(p.w.lessThanEqual(0).or(dot(v,v).lessThan(p.w.mul(p.w))),()=>{
            const color=data.element(k.add(1));
            const cone=data.element(k.add(2));
            const cos=dot(v.normalize(),cone.xyz);
            If(cos.greaterThanEqual(cone.w),()=>{
              const weight=cone.w.lessThan(-1).select(float(1),smoothstep(cone.w,data.element(k.add(3)).x,cos));
              group.setupDirectLight(builder,this,directPointLight({
                color:color.xyz.mul(weight),lightVector:v,cutoffDistance:p.w,decayExponent:color.w
              }));
            });
          });
        });
      }
    });
  }
}
