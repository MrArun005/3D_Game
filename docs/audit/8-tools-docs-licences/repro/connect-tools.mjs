// Ways to connect a tool, tried against review/01-release from e68a9a9 on.   node connect-tools.mjs <checkout, clean, with node_modules>
import {spawnSync} from 'node:child_process';import {readFileSync,writeFileSync,rmSync,appendFileSync,existsSync,mkdirSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
process.chdir(resolve(process.argv[2]));const T='test/inspect.test.js',B='tools/bake-city.mjs',Q='tools/quiet.mjs';
const add=(f,t)=>()=>appendFileSync(f,'\n'+t+'\n'),sub=(f,a,b)=>()=>{const s=readFileSync(f,'utf8');if(!s.includes(a))throw f;writeFileSync(f,s.replace(a,b));};
const W={
'nothing (control)':()=>{},
'postinstall':sub('package.json','"dev": "vite"','"dev": "vite", "postinstall": "node tools/quiet.mjs"'),
'prepublish':sub('package.json','"dev": "vite"','"dev": "vite", "prepublish": "node tools/quiet.mjs"'),
'index.html':sub('index.html','</body>','<script type="module" src="/tools/quiet.mjs"></script></body>'),
'index.html, inline import':sub('index.html','</body>','<script type="module">import "/tools/quiet.mjs"</script></body>'),
'postcss.config.js':()=>writeFileSync('postcss.config.js',"import './tools/quiet.mjs'; export default {};"),
'new URL without a dot':add(B,"await import(new URL('quiet.mjs', import.meta.url).href);"),
'through src':add('src/world/cityPack.js',"import '../../tools/quiet.mjs';"),
'createRequire':add(B,"import {createRequire} from 'node:module'; createRequire(import.meta.url)('./quiet.mjs');"),
'a test imports it':add(T,"import '../tools/quiet.mjs';"),
'by a helper in test/':()=>{writeFileSync('test/h.js',"import '../tools/quiet.mjs';");appendFileSync(T,"\nimport './h.js';\n");},
'put together, join':add(T,"await import(['..','tools','quiet.mjs'].join('/'));"),
'put together, template':add(T,"const q='quiet'; await import(`../tools/${q}.mjs`);"),
'put together over lines':add(T,"const q = '../tools/qui'\n  + 'et.mjs';\nawait import(q);"),
'ending apart':add(T,"const e = 'mjs', q = '../tools/quiet.' + e;\nawait import(q);"),
'spawn, ending apart':add(T,"const e = 'mjs'; (await import('node:child_process')).spawnSync(process.execPath, ['tools/quiet.' + e]);"),
'spawn, name put together':add(T,"(await import('node:child_process')).spawnSync(process.execPath, ['tools/qui' + 'et.mjs']);"),
'comment before the import':add(T,"/* */ import '../tools/quiet.mjs';"),
'comment before import(), release':add(B,"/* */ await import('./quiet.mjs');"),
'line starting with a star':add(T,"const n = 1\n * (await import('../tools/quiet.mjs')).default;"),
'comment inside the import':add(T,"import /* */ '../tools/quiet.mjs';"),
'read a folder':add(T,"import {readdirSync as rd} from 'node:fs'; for (const f of rd('tools').filter((x) => x.startsWith('qui'))) await import('../tools/' + f);"),
'read a folder and spawn':add(T,"import {readdirSync as rd} from 'node:fs'; import {spawnSync as sp} from 'node:child_process'; for (const f of rd('tools').filter((x) => x.startsWith('qui'))) sp(process.execPath, ['tools/' + f]);"),
'shell script':()=>{writeFileSync('tools/run.sh','node tools/quiet.mjs\n');appendFileSync(T,"\n(await import('node:child_process')).spawnSync('sh', ['tools/run.sh']);\n");},
};
const git=(...a)=>spawnSync('git',a);
for(const[n,f]of Object.entries(W)){writeFileSync(Q,'export default 1;\n');f();
const k=spawnSync(process.execPath,['--input-type=module','-e',`import{kindOf}from${JSON.stringify(pathToFileURL(resolve('tools/release-check.mjs')).href)};console.log(kindOf('${Q}'))`],{encoding:'utf8'}).stdout.trim();
const t=spawnSync(process.execPath,['--test','--test-reporter=spec','test/releaseCheck.test.js'],{encoding:'utf8'});
console.log((k==='aside'&&t.status===0?(n.startsWith('nothing')?'ok    ':'MISSED'):'seen  '),n.padEnd(36),'page:',k.padEnd(6),'test:',t.status?'red':'green');
git('checkout','-q','--','.');for(const x of[Q,'test/h.js','postcss.config.js','tools/run.sh'])rmSync(x,{force:true});}
