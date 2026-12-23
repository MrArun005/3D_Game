// How many meshes recorded in the chunk bundles already refresh every frame (NodeMaterialObserver.hasNode), velocity or not.
import { bootWorld } from '../../../../tools/inspect-world.mjs';
const { InstanceBatch } = await import('../../../../src/world/catalogue.js'); const { Forest } = await import('../../../../src/world/forest.js');
InstanceBatch.prototype.emit = async () => null; Forest.prototype.add = () => {};
const o = await bootWorld({ full: process.argv.includes('--hosted'), landmarks: false }), w = o.world; w.radius = 1; w.primed = false; w.update(-99999, -99999, 0, 0); w.primed = false; w.update(2354, 1408, 0, 0);
let node = 0, plain = 0, inst = 0; const names = {};
for (const c of w.chunks.values()) c.traverse((m) => { if (!m.isMesh && !m.isSprite) return; if (m.isInstancedMesh) inst++; const has = [].concat(m.material).some((x) => Object.keys(x).some((k) => x[k]?.isNode)); has ? node++ : plain++; });
console.log('chunks', w.chunks.size); console.log('meshes in the 9 chunks (props stubbed out):', node + plain, '| node material:', node, '| plain:', plain, '| instanced:', inst); process.exit(0);
