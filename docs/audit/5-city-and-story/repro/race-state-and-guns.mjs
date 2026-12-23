import '../../../../tools/sim/city.mjs';
globalThis.localStorage={getItem:()=>null,setItem(){}};
const R=new URL('../../../../src/',import.meta.url).href;
const { RaceCircuit } = await import(R+'game/raceCircuit.js'); const {getSampledTrack}=await import(R+'world/raceTrack.js');
const rc=new RaceCircuit({add(){}},{flash(){}},{makeCar:()=>({})},{},{fitted:'riva-6',equipRaceCar(){},addCash(){}}); const car={}; rc.startCircuitRace(car);
const p=getSampledTrack(2); let i=0; for(let t=0;t<9000&&rc.state!=='finished';t++){ if(rc.state==='racing'){i++;Object.assign(car,p[i%p.length]);} rc.update(1/30,car);} for(let t=0;t<30*600;t++) {car.x=2300;car.z=1400;rc.update(1/30,car);} console.log('10 min after the flag, back in the city: state =',rc.state);
const r2=new RaceCircuit({add(){}},{flash(){}},{makeCar:()=>({})},{},{fitted:'riva-6',equipRaceCar(){},addCash(){}}); const c2={}; r2.startCircuitRace(c2); for(let t=0;t<30*600;t++){ if(r2.state==='racing'){c2.x=2300;c2.z=1400;} r2.update(1/30,c2);} console.log('left the track in lap 1, 10 min later: state =',r2.state,'lap',r2.lap);
const {ARSENAL}=await import(R+'game/weapons.js'); for(const k in ARSENAL){const w=ARSENAL[k],n=Math.ceil(100/w.damage);console.log(k,'body shots for 100 hp',n,'time',((n-1)*w.cooldown+(n>w.mag?w.reload:0)).toFixed(2),'s, mag',w.mag);}
