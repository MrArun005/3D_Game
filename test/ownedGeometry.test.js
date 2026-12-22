/* A geometry's clone() shares userData with the original. Marking the copy as
   owned in place marked the city's one box too, every block then wrote its
   matrices into it, and WebGPU refused the frame: a black screen (2026-12-22). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s,c,next) { return next(s === 'three' ? 'three/webgpu' : s,c); }"), import.meta.url);
const THREE = await import('three');
const { installCityInstances, useCityAttributes } = await import('../src/core/cityInstances.js');

test('two instanced meshes never share a matrix buffer, even on one owned geometry', () => {
  assert.ok(installCityInstances());
  const box = new THREE.BoxGeometry(); box.userData.owned = true;
  const make = (n) => { const m = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(), n); useCityAttributes(m); return m; };
  const a = make(14), b = make(1);
  assert.equal(a.geometry.attributes.cityBasis0.data.array.length, 14 * 16);
  assert.equal(b.geometry.attributes.cityBasis0.data.array.length, 16);
  assert.equal(box.attributes.cityBasis0, undefined);
});

test('a cloned geometry is marked as owned on its own userData', () => {
  for (const dir of ['world', 'vehicle', 'game', 'core']) for (const f of readdirSync(new URL(`../src/${dir}/`, import.meta.url)).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(new URL(`../src/${dir}/${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/(?:const|let) (\w+) = [^;\n]*\.clone\(\)[^;\n]*;/g)) assert.ok(!new RegExp(`^[^\\n]*\\b${m[1]}\\.userData\\.owned = true`, 'm').test(src.slice(m.index, m.index + 400)), `${dir}/${f}: ${m[1]}.userData.owned after clone()`);
  }
});
