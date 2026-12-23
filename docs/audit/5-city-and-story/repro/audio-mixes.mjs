/* 11-11: can loud moments clip? tools/audio-audit.html.js with four heavier mixes, rendered offline at full volume.
   PLAYWRIGHT=/opt/node22/lib/node_modules/playwright/index.mjs node docs/audit/5-city-and-story/repro/audio-mixes.mjs
   Peaks in dB below full scale (0 = clips). The radio, the voices and the mountain music are not in the mix. Nobody listens. */
import { build } from 'esbuild'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../../../../',import.meta.url)), { chromium }=await import(process.env.PLAYWRIGHT??'playwright');
let s=readFileSync(root+'tools/audio-audit.html.js','utf8'); const at=s.indexOf('window.audit = ');
s=s.slice(0,at)+`
const drive=(a)=>{a.update(car({rpm:6200,throttle:1,speed:45,slip:0.3}));a.siren(0,0.05);a.tokyo(true);};
const fire=(n,gap,kind)=>Array.from({length:n},(_,i)=>[1.5+i*gap,(a)=>a.gunshot(1,kind)]);
loops.x_fourShotguns=[5,[1.5,1.51,1.52,1.53].map(t=>[t,(a)=>a.gunshot(1,'shotgun')]),null];
loops.x_smg3s=[6,fire(40,0.075,'smg'),null];
loops.x_blastNear=[6,[[1.5,(a)=>a.explosion()]],null];
loops.x_chaseFight=[8,[...fire(30,0.1,'rifle'),...fire(12,0.33,'pistol'),[2.5,(a)=>a.explosion()],[2.9,(a)=>a.explosion()],[3,(a)=>a.thud(28)],[3,(a)=>a.crunch()],[3.05,(a)=>a.glass()],[3.1,(a)=>a.horn(0,0)]],drive];
`+s.slice(at);
const js=await build({stdin:{contents:s,resolveDir:root+'tools',loader:'js'},bundle:true,write:false,format:'iife'});
const b=await chromium.launch({channel:'chromium',headless:true,args:['--disable-gpu']}), p=await b.newPage(); await p.addScriptTag({content:js.outputFiles[0].text});
const out=await p.evaluate(()=>window.audit(null)); const list=Object.entries(out).filter(([,m])=>!m.error).sort((a,b)=>b[1].peak-a[1].peak);
console.log(`${list.length} sounds and mixes; loudest peaks:`); for(const[n,m]of list.slice(0,10))console.log(n.padEnd(18),m.peak); console.log('errors:',Object.entries(out).filter(([,m])=>m.error).map(([n,m])=>n+': '+m.error).join('; ')||'none');
console.log('voices this browser offers:',await p.evaluate(async()=>{speechSynthesis.getVoices();await new Promise(r=>setTimeout(r,1500));return speechSynthesis.getVoices().length}));
await b.close();
