import * as THREE from 'three';

// Each cell is a UTF-8 header padded to 4 bytes, followed by the original
// typed arrays. A decoded buffer becomes the geometry without copying it.
export function packCell({geo, lamps, boxes, tris, count}, key) {
  const attrs = [...Object.entries(geo.attributes), ['index', geo.index]];
  const fields = attrs.map(([name,a]) => [name,a.itemSize,a.array.constructor.name,a.array.length]);
  const sphere = [...geo.boundingSphere.center.toArray(), geo.boundingSphere.radius];
  const json = new TextEncoder().encode(JSON.stringify({key,fields,sphere,lamps,boxes,tris,count}));
  let offset = 4 + Math.ceil(json.length / 4) * 4;
  const bytes = new Uint8Array(offset + attrs.reduce((n,[,a])=>n+a.array.byteLength,0));
  new DataView(bytes.buffer).setUint32(0,json.length,true);
  bytes.set(json,4);
  for (const [,a] of attrs) {
    bytes.set(new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength),offset);
    offset += a.array.byteLength;
  }
  return bytes;
}

export function unpackCell(buffer, key) {
  const n = new DataView(buffer).getUint32(0,true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
  if (info.key !== key) throw new Error('Wrong city cell');
  const geo = new THREE.BufferGeometry();
  let offset = 4 + Math.ceil(n/4)*4;
  for (const [name,size,type,length] of info.fields) {
    const ArrayType = {Float32Array,Uint16Array,Uint32Array}[type];
    const array = new ArrayType(buffer,offset,length);
    const attr = new THREE.BufferAttribute(array,size);
    if (name === 'index') geo.setIndex(attr);
    else geo.setAttribute(name,attr);
    offset += array.byteLength;
  }
  if (offset !== buffer.byteLength || geo.index?.count !== info.tris*3) throw new Error('Invalid city cell');
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3().fromArray(info.sphere),info.sphere[3]);
  const {lamps,boxes,tris,count} = info;
  return {geo,lamps,boxes,tris,count};
}

export class CityPack {
  constructor() {
    this.jobs = new Map();
    this.hits = 0;
    this.index = null;
    this.focus = null;
  }
  async load() {
    try {
      const res = await fetch('/city/index.json',{cache:'no-cache'});
      if (res.ok) this.index = await res.json();
      if (this.focus) this.prepare(...this.focus);
    } catch { /* the generator is always available */ }
  }
  prepare(cx,cz,radius) {
    this.focus = [cx,cz,radius];
    if (!this.index) return;
    const near = Object.keys(this.index).filter(k => {
      const [x,z] = k.split(',').map(Number);
      return Math.max(Math.abs(x-cx),Math.abs(z-cz)) <= radius+1;
    });
    for (const [key,job] of this.jobs) {
      if (!near.includes(key)) { job.controller.abort(); this.jobs.delete(key); }
    }
    const distance = k => { const [x,z] = k.split(',').map(Number); return (x-cx)**2+(z-cz)**2; };
    for (const key of near.sort((a,b)=>distance(a)-distance(b))) {
      if (this.jobs.has(key)) continue;
      const job = {controller:new AbortController()};
      this.jobs.set(key,job);
      this.read(key,job).catch(()=>{ job.failed = true; });
    }
  }
  async read(key,job) {
    const response = await fetch('/city/'+this.index[key],{signal:job.controller.signal,priority:'low'});
    if (!response.ok) throw new Error('Cell unavailable');
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes = await new Response(stream).arrayBuffer();
    if (this.jobs.get(key) === job) job.cell = unpackCell(bytes,key);
  }
  take(key) {
    const job = this.jobs.get(key);
    if (!job?.cell) return null;
    this.hits++;
    const cell = job.cell;
    job.cell = null;
    return cell;
  }
}
