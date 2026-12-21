// Production-only lossless packs. The development server uses live generators.
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {District} from '../src/world/district.js';
import {regentPlan,regentGeometry} from '../src/world/regent.js';
import {packCell} from '../src/world/cityPack.js';

const district = new District(JSON.parse(readFileSync('public/halstead-bay.district.json')));
const index = {};
mkdirSync('dist/city',{recursive:true});
let total = 0;
for (const [key,buildings] of regentPlan(district).byChunk) {
  const [x,z] = key.split(',').map(Number);
  const data = gzipSync(packCell(regentGeometry(buildings,x*256,z*256),key),{level:4});
  const file = createHash('sha256').update(data).digest('hex').slice(0,20)+'.bin';
  writeFileSync('dist/city/'+file,data);
  index[key] = file;
  total += data.length;
}
writeFileSync('dist/city/index.json', JSON.stringify(index));
console.log('Kingsway:',Object.keys(index).length,'cells,',Math.round(total/1024),'KiB on demand');
