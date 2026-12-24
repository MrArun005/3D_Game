import {readFileSync} from 'node:fs';
for(const m of ['full','compact']){const [a,b]=['lb0','lb'].map(w=>JSON.parse(readFileSync(`t10/${w}-${m}.json`)));const L=b.lift,l=Math.hypot(L.b[0]-L.a[0],L.b[1]-L.a[1]),ux=(L.b[0]-L.a[0])/l,uz=(L.b[1]-L.a[1])/l;
const cnt=(q)=>{const M=new Map();for(const s of q)M.set(s,(M.get(s)??0)+1);return M;};const A=cnt(a.solids),B=cnt(b.solids);const gone=[],neu=[];for(const[s,n]of A){for(let i=B.get(s)??0;i<n;i++)gone.push(JSON.parse(s));}for(const[s,n]of B){for(let i=A.get(s)??0;i<n;i++)neu.push(JSON.parse(s));}
const d=(s)=>{const x=s[0]-L.a[0],z=s[1]-L.a[1];return `t ${(x*ux+z*uz).toFixed(1)} o ${(-x*uz+z*ux).toFixed(1)} | ${s}`};
if(m==='full')console.log(JSON.stringify(L),l);
console.log(m,'gone landmark',gone.filter(s=>s[8]).length,'others',gone.filter(s=>!s[8]).length,'new landmark',neu.filter(s=>s[8]).length,'others',neu.filter(s=>!s[8]).length);
for(const s of gone.filter(s=>!s[8]).slice(0,60))console.log(' -',d(s));for(const s of neu.filter(s=>!s[8]).slice(0,60))console.log(' +',d(s));
console.log(' chunks whose vertex count changed',Object.keys(b.draw).filter(k=>b.draw[k]!==a.draw[k]).map(k=>`${k}: ${a.draw[k]}->${b.draw[k]}`).join('; '));}
