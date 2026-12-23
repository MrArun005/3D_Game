import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? new URL('../../../../node_modules/three/build/three.webgpu.js',import.meta.url).href : id==='three/tsl' ? new URL('../../../../node_modules/three/build/three.tsl.js',import.meta.url).href: id, c) });
globalThis.saved = {}; globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = String(v); }, removeItem:(k)=>{delete saved[k]} };
