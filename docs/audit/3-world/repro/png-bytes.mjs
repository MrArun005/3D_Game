import fs from 'node:fs';
const R = new URL('../../../../', import.meta.url).pathname; const P=(R+'public/textures/');
const png=f=>{const b=fs.readFileSync(f);return[b.readUInt32BE(16),b.readUInt32BE(20),b.length]};
const names=process.argv.slice(2); let tot=0,dl=0,k2=0;
for(const n of names){const f=P+n+'.png'; if(!fs.existsSync(f)){console.log('missing',n);continue} const [w,h,l]=png(f); const g=w*h*4*4/3; const t=P+'ktx2/'+n+'.ktx2'; const e=fs.existsSync(t); tot+=g;dl+=l;if(e)k2+=w*h*4/3; console.log(n,w+'x'+h,(l/1e6).toFixed(2)+'MB file',(g/1048576).toFixed(1)+' MiB rgba8',e?'twin':'no twin');}
console.log('sum GPU MiB',(tot/1048576).toFixed(0),'as BC7/ASTC4x4',(k2/1048576).toFixed(0),'files MB',(dl/1e6).toFixed(1));
