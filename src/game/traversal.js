// Only allow a planted vault across the short axis of a stationary car.
// Sample the full route with the target temporarily excluded from collision.
export function vaultPath(actor,dx,dz,solid,elevation,wet) {
  const length = Math.hypot(dx,dz);
  if (!solid?.obstacles || length < .1) return null;
  dx/=length; dz/=length;
  const {x,z,y}=actor;
  for (const car of solid.obstacles(x,z) || []) {
    if (car.tag!=='parked' || !['hatch','sedan','sports','sports2','coupe','saloon2','hatch3','wagon','taxi','cab'].includes(car.body)) continue;
    const fx=Math.cos(car.yaw),fz=-Math.sin(car.yaw);
    const cross=dx*fz-dz*fx;
    if (Math.abs(cross)<.86) continue;
    const t=((car.x-x)*fz-(car.z-z)*fx)/cross;
    if (t<1.2 || t>2.25 || Math.abs((x+t*dx-car.x)*fx+(z+t*dz-car.z)*fz)>1.85) continue;
    const distance=t+1.6/Math.abs(cross);
    let end;
    for(let i=1;i<=14;i++){
      const px=x+dx*distance*i/14, pz=z+dz*distance*i/14;
      const [sx,sz]=solid(px,pz,.42,i===14?null:car);
      if(Math.hypot(sx-px,sz-pz)>.04 || wet?.(px,pz)) return null;
      end={x:px,z:pz,y:elevation?.(px,pz,y)??y};
      if(Math.abs(end.y-y)>.25) return null;
    }
    return {x,z,y,end,time:0,duration:.92};
  }
  return null;
}

export function advanceVault(actor,dt) {
  const v=actor.vault;
  const t=Math.min(1,(v.time+=dt)/v.duration);
  const lift=Math.sin(Math.PI*t);
  actor.x=v.x+(v.end.x-v.x)*t;
  actor.z=v.z+(v.end.z-v.z)*t;
  actor.y=v.y+(v.end.y-v.y)*t+1.79*lift;
  actor.yaw=Math.atan2(v.z-v.end.z,v.end.x-v.x);
  actor.vx=actor.vz=actor.vy=0;
  actor.isGrounded=t>=1;
  if(t>=1){ actor.vault=null; actor.land=1; }
  return lift;
}
