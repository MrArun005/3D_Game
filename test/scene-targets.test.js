import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, PerspectiveCamera } from 'three/webgpu';
import { sceneTargets } from '../src/core/grade.js';

for (const ao of [false, true]) for (const ssr of [false, true]) for (const bloom of [false, true]) {
  test(`scene attachments for ao=${ao}, ssr=${ssr}, bloom=${bloom}`, () => {
    const msaa = bloom;
    const { scenePass, depthTex } = sceneTargets(new Scene(), new PerspectiveCamera(), { msaa, ao, ssr, bloom });
    const names = ['output'];
    if (ao || ssr) names.push('normal');
    if (bloom) names.push('emissive');
    assert.deepEqual(scenePass.renderTarget.textures.map(t => t.name), names);
    assert.deepEqual(Object.keys(scenePass.getMRT().outputNodes), names);
    assert.equal(Boolean(depthTex), ao || ssr);
    assert.equal(scenePass.options.samples, msaa ? 4 : 0);
  });
}
