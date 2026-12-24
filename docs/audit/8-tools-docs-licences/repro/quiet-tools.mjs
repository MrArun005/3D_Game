// Which quiet tools do the tests run? (review/01-release 762e681)   node quiet-tools.mjs <checkout>
import {readFileSync,readdirSync,existsSync,statSync} from 'node:fs';import {join,dirname,resolve} from 'node:path';import {pathToFileURL} from 'node:url';
process.chdir(resolve(process.argv[2]));const {isRule,MEASURES=[]}=await import(pathToFileURL(resolve('tools/release-check.mjs')).href);
const seen=new Map(),q=readdirSync('test').filter(f=>f.endsWith('.js')).map(f=>['test/'+f,'test/'+f]);
while(q.length){const[f,by]=q.pop();if(seen.has(f)||!existsSync(f)||!statSync(f).isFile())continue;seen.set(f,by);if(!/\.(m?js)$/.test(f))continue;const t=readFileSync(f,'utf8');for(const[,p]of t.matchAll(/(?:from\s*|import\s*\(?\s*|new URL\(\s*)['"`](\.[^'"`]+)['"`]/g))q.push([join(dirname(f),p),by]);}
const quiet=[...seen].filter(([f])=>f.startsWith('tools/')&&!isRule(f)&&!MEASURES.includes(f));console.log(quiet.length,'tools are run by tests and said to be used by no release:');for(const[f,b]of quiet)console.log(' ',f,'<-',b);
const m=[...seen.keys()].filter(f=>f.startsWith('src/')&&/\btools\//.test(readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'')));console.log('src files that name tools/ in code:',m);
