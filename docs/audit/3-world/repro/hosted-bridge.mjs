const R = new URL('../../../../', import.meta.url).pathname;
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const { InstanceBatch } = await import((R+'src/world/catalogue.js'));
for (const lm of [false,true]) {
 const o=await bootWorld({full:true,landmarks:lm}); const D=o.district,s=D.liftSystem;
 const L=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]),ux=(s.b[0]-s.a[0])/L,uz=(s.b[1]-s.a[1])/L;
 let edge=0,open=0,wet=0; const near=(x,z)=>o.solids.some(b=>{const dx=x-b.x,dz=z-b.z,c=Math.cos(b.angle??0),q=Math.sin(b.angle??0);return Math.abs(dx*c+dz*q)<b.hw+0.8&&Math.abs(-dx*q+dz*c)<b.hd+0.8});
 for(let t=5;t<L-5;t+=5)for(const side of[-1,1]){ let hit=false,x,z; for(let w=s.width/2-14;w<s.width/2+3;w+=0.5){x=s.a[0]+ux*t-uz*side*w;z=s.a[1]+uz*t+ux*side*w;if(near(x,z)){hit=true;break}} edge++; if(!hit){open++; const X=s.a[0]+ux*t-uz*side*(s.width/2+6),Z=s.a[1]+uz*t+ux*side*(s.width/2+6); if(D.inWater?.(X,Z)||D.inOpenWater?.(X,Z))wet++; } }
 let v=0; for(const c of o.world.scene.children) if(/lift/i.test(c.name))v++;
 console.log('landmarks',lm,'bridge objects in scene',v,'edge samples',edge,'without any wall',open,'of those with water beyond',wet);
}
process.exit(0);
