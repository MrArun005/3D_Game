import {Vector3, Quaternion} from 'three';

// A short-lived position-based ragdoll for nearby pedestrians. The crowd
// supplies horizontal travel and pavement height, the joints move relative
// to that origin. Keep the original skeleton and all skin weights.
const links = [
  ['Body','Abdomen'],['Abdomen','Torso'],['Torso','Neck'],['Neck','Head'],
  ...['L','R'].flatMap(s=>[
    ['Torso','UpperArm'+s,false],['UpperArm'+s,'LowerArm'+s],['LowerArm'+s,'Palm'+s],
    ['Body','UpperLeg'+s,false],['UpperLeg'+s,'LowerLeg'+s],['LowerLeg'+s,'Foot'+s],
  ]),
  ['UpperArmL','UpperArmR',false],['UpperLegL','UpperLegR',false],
  ['Body','Neck',false],['UpperArmL','UpperLegL',false],['UpperArmR','UpperLegR',false],
];
const delta=new Vector3(), velocity=new Vector3(), target=new Vector3(), inv=new Quaternion(), rotation=new Quaternion();
export class Fall {
  constructor(actor,vx,vz) {
    this.root=actor.root;
    this.points=new Map();
    this.edges=[];
    this.age=0;
    this.rest=0;
    const joint=name=>{
      if (this.points.has(name)) return this.points.get(name);
      const bone=actor.bone(name);
      if (!bone) return null;
      const p=bone.getWorldPosition(new Vector3()).sub(this.root.position);
      const previous=p.clone();
      const speed=Math.hypot(vx,vz);
      const impulse=(p.y-.85)*Math.min(4,1.8+speed*.15)/60;
      previous.x-=impulse*(speed?vx/speed:Math.cos(this.root.rotation.y));
      previous.z-=impulse*(speed?vz/speed:-Math.sin(this.root.rotation.y));
      previous.y-=Math.min(2,speed*.12)/60;
      const node={bone,p,previous,q:bone.quaternion.clone(),floor:/Head|Torso|Body/.test(name)?.16:.085};
      this.points.set(name,node);
      return node;
    };
    for(const [a,b,rotate=true] of links){
      const u=joint(a),v=joint(b);
      if(u&&v) this.edges.push({u,v,rotate,length:u.p.distanceTo(v.p)});
    }
  }
  restore() {
    for(const {bone,q} of this.points.values()) bone.quaternion.copy(q);
  }
  update(dt,x,y,z) {
    this.rest+=Math.min(dt,.1);
    while(this.rest>=1/60 && this.age<2.5){
      this.rest-=1/60;
      this.age+=1/60;
      for(const {p,previous,floor} of this.points.values()){
        velocity.subVectors(p,previous).multiplyScalar(p.y<=floor+.001?.77:.994);
        previous.copy(p);
        p.add(velocity);
        p.y-=9.81/3600;
      }
      for(let i=0;i<6;i++){
        for(const {u,v,length} of this.edges){
          delta.subVectors(v.p,u.p);
          delta.multiplyScalar(.5*(1-length/Math.max(.00001,delta.length())));
          u.p.add(delta);v.p.sub(delta);
        }
        for(const {p,floor} of this.points.values()) p.y=Math.max(floor,p.y);
      }
    }
    this.restore();
    const hip=this.points.get('Body');
    if(!hip) return;
    this.root.position.set(x,y,z);
    delta.copy(this.root.position).add(hip.p).sub(hip.bone.getWorldPosition(target));
    this.root.position.add(delta);
    for(const {u,v,rotate} of this.edges){
      if(!rotate) continue;
      delta.copy(v.bone.getWorldPosition(target)).sub(u.bone.getWorldPosition(target)).normalize();
      target.subVectors(v.p,u.p).normalize();
      u.bone.parent.getWorldQuaternion(inv).invert();
      rotation.setFromUnitVectors(delta.applyQuaternion(inv),target.applyQuaternion(inv));
      u.bone.quaternion.premultiply(rotation);
    }
  }
}
