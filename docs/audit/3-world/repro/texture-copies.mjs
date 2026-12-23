import '../../../../tools/inspect-world.mjs'; import fs from 'node:fs';
const R = new URL('../../../../', import.meta.url).pathname;
const { usedMaterials } = await import((R+'src/world/catalogue.js')); const { ULTRA_SETS }=await import((R+'src/world/ultraTextures.js'));
const m=JSON.parse(fs.readFileSync((R+'public/models/manifest.json'))); const lib=JSON.parse(fs.readFileSync((R+'public/textures/library.json'))).materials;
const used=usedMaterials(m); const direct=['asphalt','pavement_slab','kerb_stone','metal_galv','brick_red','concrete_precast','plaster_worn','metal_painted','timber_bare','bark'];
const set=n=>/textures\/(.*)_albedo/.exec(lib[n]?.albedo??'')?.[1];
const cat=[...used].map(set).filter(Boolean); const both=direct.filter(d=>cat.includes(d)); let mb=0,all=0; const by=s=>ULTRA_SETS[s].size.reduce((t,a)=>t+a*a*4/3,0)/1048576;
for(const b of both)mb+=by(b); for(const s in ULTRA_SETS)all+=by(s); console.log('catalogue sets',cat.length,'also loaded directly',both.join(),'| ultra: one copy of every set MiB',all.toFixed(0),'second copies MiB',mb.toFixed(0),'| ordinary: second copies MiB rgba8',(both.length*4).toFixed(0));
process.exit(0)
