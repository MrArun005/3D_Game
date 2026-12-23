// Own check of 14-11: replace a texture the game already uses. Harder than one mesh: two materials (one of them a clone with a clone of the texture),
// two bundles, one of them off screen during the swap and shown again later. Colours are plain so the answer is yes or no.
//   NODE_PATH=<playwright> node texture-swap.cjs <repo with node_modules>
const http = require('http'), fs = require('fs'), { chromium } = require('playwright'); const M = process.argv[2] + '/node_modules/three/';
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/build/three.webgpu.js"}}</script><script type="module">import * as THREE from 'three';
const px=(n,r,g,b)=>{const m=[];for(let s=n;;s>>=1){const d=new Uint8Array(s*s*4);for(let i=0;i<s*s;i++)d.set([r,g,b,255],i*4);m.push({data:d,width:s,height:s});if(s===1)break}return m};
window.run=async(gl,how)=>{const errs=[],ce=console.error;console.error=(...a)=>errs.push(String(a[0]).slice(0,140));const r=new THREE.WebGPURenderer({canvas:document.createElement('canvas'),forceWebGL:gl});await r.init();r.backend.device?.addEventListener('uncapturederror',e=>errs.push(e.error.message.slice(0,140)));
const rt=new THREE.RenderTarget(32,32),s=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,2);cam.position.z=1;
const fill=(t,m)=>{t.image=m[0];t.mipmaps=m;t.generateMipmaps=false;t.needsUpdate=true};
const t=new THREE.DataTexture();t.minFilter=THREE.LinearMipmapLinearFilter;fill(t,px(16,255,0,0));const t2=t.clone();
const mk=(map,x)=>{const g=new THREE.BundleGroup(),q=new THREE.Mesh(new THREE.PlaneGeometry(1,2),new THREE.MeshBasicNodeMaterial({map}));q.position.x=x;q.frustumCulled=false;g.add(q);s.add(g);return g};
const A=mk(t,-.5),B=mk(t2,.5),C=mk(t,.5);C.position.z=.1;
const shot=async()=>{r.setRenderTarget(rt);r.render(s,cam);r.setRenderTarget(null);const p=await r.readRenderTargetPixelsAsync(rt,0,0,32,32);const c=(x)=>{const i=(16*32+x)*4;return p[i]>200?'old':p[i+1]>200?'new':'other '+[...p.slice(i,i+3)]};return c(8)+' | '+c(24)};
await shot();await shot();C.visible=false;const before=await shot();
if(how!=='fill')t.dispose();fill(t,px(64,0,255,0));if(how==='recipe'||how==='recipe all'){A.needsUpdate=true}if(how==='recipe all'){t2.dispose();fill(t2,t.mipmaps);B.needsUpdate=true;C.needsUpdate=true}
await shot();const after=await shot();C.visible=true;await shot();const back=await shot();await new Promise(q=>setTimeout(q,150));console.error=ce;
return{backend:r.backend.isWebGPUBackend?'WebGPU':'WebGL2',how,before,after,'hidden bundle shown again':back,errors:[...new Set(errs)].slice(0,2)}};window.ok=1</script>`;
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } const ok = fs.existsSync(M + u); r.writeHead(ok ? 200 : 404, { 'content-type': 'text/javascript' }); r.end(ok ? fs.readFileSync(M + u) : ''); });
srv.listen(0, async () => { const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const gl of [true, false]) for (const how of ['fill', 'dispose', 'recipe', 'recipe all']) { const p = await b.newPage(); p.on('pageerror', (e) => console.log('page', e.message.slice(0, 150))); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.ok'); console.log(JSON.stringify(await Promise.race([p.evaluate((a) => run(...a), [gl, how]).catch((e) => ({ gl, how, fail: e.message.slice(0, 200) })), new Promise((q) => setTimeout(() => q({ gl, how, fail: 'no answer in 15 s' }), 15000))]))); await p.close(); }
  await b.close(); srv.close(); });
