import * as THREE from 'three'; import { Weapon } from '../../../../src/game/weapon.js';
const w = new Weapon(new THREE.Scene()); w.useKind?.('shotgun') ?? w.setKind?.('shotgun') ?? (w.kind='shotgun');
console.log('kind', w.kind, w.spec?.damage, w.spec?.pellets);
for (const [aim,h] of [['chest',1.15],['head',1.62]]) for (const ads of [1,0.4]) for (const d of [2,4,8,15]) { let miss=0, head=0, body=0, n=0, sum=0, ok=0, N=2000, K=400;
  for (let k=0;k<K;k++){ let hp=100; for(let s=0;s<6;s++){ w.ammo=9; w.cool=0; w.reloadT=0; w.heat=0; w.spreadMul=ads; const eye=1.5, t=[{x:d,y:1.15,z:0,r:.42},{x:d,y:1.62,z:0,r:.13,head:true}];
    const hit=w.fire(0,eye,0,d,h-eye,0,t); n++; if(!hit)miss++; else if(hit.head){head++;hp-=45}else{body++;hp-=15} } if(hp<=0)ok++; }
  console.log('aim',aim,'spread x',ads,'at',d,'m: miss',(miss/n*100).toFixed(0)+'% body',(body/n*100).toFixed(0)+'% head',(head/n*100).toFixed(0)+'% | officer down inside 6 shells:',(ok/K*100).toFixed(0)+'%'); }
