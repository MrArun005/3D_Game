import {Quaternion, Vector3} from 'three';

const axis = new Vector3(), parent = new Quaternion(), delta = new Quaternion();
const clamp = x => Math.max(0, Math.min(1,x));

// Apply rotations in the actor's frame. The left and right bones in the
// imported rigs have different rest axes. Convert through each parent so
// both knees flex forward and the hands reach in the direction of travel.
export class Pose {
  constructor() {
    this.base = new Map();
    this.crouch = this.aim = this.phase = this.swim = 0;
    this.active = [];
  }
  restore() {
    for (const bone of this.active) bone.quaternion.copy(this.base.get(bone));
    this.active.length = 0;
  }
  apply(actor,dt,p) {
    const root = actor.root;
    const ease = 1-Math.exp(-dt*13);
    const duck = clamp(Math.max(p.crouch ? 1 : 0,p.land || 0,p.seat || 0,p.vault || 0));
    this.crouch += (duck-this.crouch)*ease;
    this.swim += (Number(!!p.swim)-this.swim)*ease;
    this.aim += ((p.aim || 0)-this.aim)*ease;
    this.phase += dt*(p.fast ? 5.7 : 3.6);
    const c=this.crouch, a=this.aim, s=this.swim;
    const turn = (name,angle,side=0) => {
      if (Math.abs(angle)+Math.abs(side)<.001) return;
      const bone=actor.bone(name);
      if (!bone) return;
      if (!this.base.has(bone)) this.base.set(bone,new Quaternion());
      this.base.get(bone).copy(bone.quaternion);
      this.active.push(bone);
      bone.parent.getWorldQuaternion(parent).invert();
      axis.set(angle,0,side);
      const amount=axis.length();
      axis.normalize().applyQuaternion(root.quaternion).applyQuaternion(parent);
      bone.quaternion.premultiply(delta.setFromAxisAngle(axis,amount));
    };
    root.position.y -= .212*c;
    root.rotateX(s*1.13);
    const breath=.012*Math.sin(this.phase*.48);
    turn('Abdomen',.35*c+breath+.12*(p.vault || 0));
    turn('Neck',-.24*c-.55*s-breath);
    turn('Head',-.28*s-.2*a*(p.pitch || 0));
    for (const side of ['L','R']) {
      const sign=side==='R'?1:-1;
      const wave=sign*Math.sin(this.phase), reach=sign*Math.cos(this.phase);
      turn('UpperLeg'+side,-.77*c+s*.29*wave);
      turn('LowerLeg'+side,1.54*c+s*.36*(1-reach));
      turn('UpperArm'+side,-a*(1.2-(p.pitch || 0))-.52*c+s*(-1.5+1.55*wave),-sign*(.13*c+.46*s+.16*a));
      turn('LowerArm'+side,-a*(sign===1?.37:.72)-1.22*c*(1-a)-s*(.52+.44*reach));
    }
  }
}
