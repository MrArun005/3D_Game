import { DataTexture, FloatType, RGBAFormat } from 'three';
import { dot, floor, fract, ivec2, mix, textureLoad, vec3 } from 'three/tsl';

// The two asphalt fields sample MaterialX Perlin at constant Z. Every
// lattice corner is therefore a linear function of (dx,dy,1). Cache its
// coefficients once instead of evaluating 16 gradient hashes per pixel.
// Same lattice and quintic weights as three's mx_noise.js (MaterialX).
const rot = (x,k) => (x<<k) | (x>>>(32-k));
function corner(x,y,z) {
  const seed=0xdeadbeef+25;
  let a=seed+x, b=seed+y, c=seed+z;
  c=(c^b)-rot(b,14);
  a=(a^c)-rot(c,11);
  b=(b^a)-rot(a,25);
  c=(c^b)-rot(b,16);
  a=(a^c)-rot(c,4);
  b=(b^a)-rot(a,14);
  return ((c^b)-rot(b,24))&15;
}
export function coefficients(z,width,height) {
  const data=new Float32Array(width*height*4);
  const iz=Math.floor(z), f=z-iz, w=f*f*f*(f*(6*f-15)+10);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const o=(y*width+x)*4;
    for(let k=0;k<2;k++) {
      const h=corner(x-8,y-8,iz+k);
      const weight=.982*(k?w:1-w);
      data[o+(h<8?0:1)]+=(h&1)?-weight:weight;
      const axis=h<4?1:(h===12||h===14)?0:2;
      data[o+axis]+=((h&2)?-weight:weight)*(axis===2?f-k:1);
    }
  }
  return data;
}

const fields=new Map();
export function roadNoise(p,z,width,height) {
  const key=[z,width,height].join('/');
  if(!fields.has(key)) {
    const tex=new DataTexture(coefficients(Math.fround(z),width,height),width,height,RGBAFormat,FloatType);
    tex.needsUpdate=true;
    fields.set(key,tex);
  }
  const cell=ivec2(floor(p)).add(ivec2(8));
  const f=fract(p), w=f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10));
  const sample=(x,y)=>dot(textureLoad(fields.get(key),cell.add(ivec2(x,y))).xyz,vec3(f.x.sub(x),f.y.sub(y),1));
  return mix(mix(sample(0,0),sample(1,0),w.x),mix(sample(0,1),sample(1,1),w.x),w.y);
}
