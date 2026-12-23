import * as THREE from 'three';
import { loadTextureAsync } from '../core/pbrTexture.js';
import { normalViewGeometry, attribute, texture, vec3, vec4, smoothstep, mix, uv, sin, varying, clamp } from 'three/tsl';
import { ultraTexture } from './ultraTextures.js';

const atlas = {
  oak: ['plane','autumn_oak','magnolia'],
  aspen: ['sakura','red_maple','poplar'],
  ash: ['ginkgo','willow'],
  pine: ['pine','cypress']
};

/** Two fields of -1 to 1 as one of 0 to 1, the large lumps leading. */
const clumps=(lump,fine)=>lump.mul(2.4).add(fine.mul(.8)).mul(.5).add(.5).clamp();

export async function forestMaterials() {
  const result = {};
  const [bark,normal,...maps] = await Promise.all([
    '/textures/bark_albedo.png','/textures/bark_normal.png',
    ...Object.keys(atlas).map(k=>'/models/vegetation/forest/'+k+'_color.png')
  ].map(url=>ultraTexture(url,false,8)??loadTextureAsync(url).catch(()=>null)));
  for (const t of [bark,normal]) if (t) t.wrapS=t.wrapT=THREE.RepeatWrapping;
  const wood=new THREE.MeshStandardNodeMaterial({roughness:.92, normalMap:normal, normalScale:new THREE.Vector2(.62,.62)});
  wood.name='forest_bark';
  // The per-instance colour supplies the species tint. Keep the grain in
  // linear space as a multiplier, preserving the furrows near the roots.
  if (bark) wood.colorNode=texture(bark,uv()).rgb.mul(2.4);
  for (const [i,[name,species]] of Object.entries(atlas).entries()) {
    const map=maps[i];
    if (!map) continue;
    const leaves=new THREE.MeshStandardNodeMaterial({
      map,roughness:.86,side:THREE.DoubleSide,alphaTest:.29
    });
    leaves.name='forest_'+name;
    const p=attribute('position','vec3');
    const sunlight=smoothstep(1.8,8,p.y);
    const outside=smoothstep(.35,2.5,p.xz.length());
    /* A crown is not one green: boughs of it catch the light and the hollows
       between them do not. A field of soft lumps a metre or two across, worked
       out at the corners of the leaf cards, so a pixel costs what it did. */
    const lump=sin(p.x.mul(1.9).add(p.z.mul(.7))).mul(sin(p.y.mul(2.3).add(p.x.mul(.45)))).mul(sin(p.z.mul(2.1).sub(p.y.mul(.6)).add(.8)));
    const fine=sin(p.x.mul(6.3).add(p.y.mul(4.1))).mul(sin(p.z.mul(5.7).sub(p.y.mul(3.3))));
    const bough=clumps(lump,fine);
    const light=varying(clamp(sunlight.mul(.5).add(outside.mul(.32)).add(bough.mul(.36)).sub(.09),0,1));
    const tex=texture(map,uv());
    const shade=mix(vec3(.2,.29,.33),vec3(1.24,1.16,.86),light);
    // Black space between leaves is discarded, including in shadow maps.
    // The green channel carries the veins and highlights independently of
    // each tree's hue, so autumn, flowering and summer species share maps.
    leaves.colorNode=vec4(shade.mul(tex.g.mul(2.45)),tex.a);
    // as the crown is lit, not as each card lies: no flip for a card seen from behind (treeModels.js roundCrown)
    leaves.normalNode=normalViewGeometry.normalize();
    for (const key of species) result[key]={wood,leaves};
  }
  return result;
}
