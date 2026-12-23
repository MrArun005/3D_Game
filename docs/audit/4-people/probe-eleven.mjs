// Trying to disprove 11-07, 11-08 and 11-09 with the real Crowd and StreetPeople in the real city. node docs/audit/4-people/probe-eleven.mjs
import { readFileSync } from 'node:fs';
import { buildCity } from '../../../tools/sim/city.mjs';
import { StreetPeople, fleetClips } from '../../../src/game/streetPeople.js';
import { HumanMotion } from '../../../src/game/humanMotion.js';
import { Habits } from '../../../src/game/habits.js';
import { Speaker } from '../../../src/game/speech.js';
import { lib } from '../../../tools/sense/motion.mjs';
const c = await buildCity(), { world, district, THREE } = c, N = 110, dt = 1 / 60;
const { Crowd } = await import('../../../src/game/crowd.js');
const { people } = await import('./probe-feet.mjs');
const MOUTH = { n: 0, calls: 0 };
function bodies(n){const s=Object.create(StreetPeople.prototype);Object.assign(s,{count:n,ready:true,lib,clips:lib.clips,ids:Int16Array.from({length:n},(_,i)=>i),input:{speed:0,dir:0,turn:0,posture:'normal'},
 motion:Array.from({length:n},(_,i)=>{const P=people[(i*7+(i/12|0))%12];return new HumanMotion(lib,i+1,{hip:P.hipHeight,style:P.sex==='f'?'woman':'man'})}),habits:Array.from({length:n},(_,i)=>new Habits({name:'marcus'},i+1)),speech:Array.from({length:n},(_,i)=>new Speaker(i+1)),calm:new Uint8Array(n),chats:new Uint8Array(n),env:{},reach:new Float32Array(n).fill(1),
 fleet:{variants:[],live:new Uint8Array(n),poses:[],setPose(...a){this.live[a[0]]=2;this.poses[a[0]]=a;},setMouth(id,o,r){if(!MOUTH.who||MOUTH.who.has(id)){if(o||r)MOUTH.n++;MOUTH.calls++;}},setHook(){},setHands(){},setLook(){},hide(i){this.live[i]=1;},flush(){}}});return s;}
const SPOTS={spawn:[2300,1500],tokyo:[2354,1408],kingsway:[2484,1720]};
const make = () => { const crowd = new Crowd(new THREE.Scene(), district, N), B = bodies(N); crowd.solids = (a, b) => world.nearbyBuildings(a, b); crowd.things = world.things; crowd.wear(B); return [crowd, B]; };
let T = 0; const tick = (crowd, you) => { T += dt; crowd.signalTime = T; crowd.update(you, dt); };
const deg = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI, med = (a, f = .5) => a.length ? a.sort((x, y) => x - y)[Math.floor((a.length - 1) * f)].toFixed(0) : '-';
const clip = (m) => { const q = m.clipB; return typeof q === 'number' ? lib.clips[q].name : q; };
/* 11-08: people as they walk, one at a time: run down by a car from a random side, or shot (main.js:1343 sets only down and dead) */
{ let r = 7; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (const how of ['car 5 m/s', 'car 15 m/s', 'shot']) { const drawn = [], names = {}; let n = 0;
    for (const [x, z] of [[2300, 1500], [2354, 1408], [2484, 1720]]) { const [crowd, B] = make(), you = { x, z, speed: 0, yaw: 0, onFoot: true }; for (let f = 0; f < 600; f++) tick(crowd, you);
      crowd.people.forEach((p, i) => { if (!p.live || p.down || p.scene || Math.hypot(p.x - x, p.z - z) > 60) return; const was = B.yaw[i], yaw = rnd() * 6.283; p.vx = p.vz = 0;
        if (how === 'shot') { p.down = .001; p.dead = true; tick(crowd, you); } else tick(crowd, { x: p.x - Math.cos(yaw) * .5, z: p.z + Math.sin(yaw) * .5, yaw, speed: how === 'car 5 m/s' ? 5 : 15, onFoot: false });
        if (!p.down) return; n++; drawn.push(deg(B.yaw[i] - was)); for (let f = 0; f < 12; f++) tick(crowd, you); const k = clip(B.motion[i]); names[k] = (names[k] ?? 0) + 1; }); }
    const over = drawn.filter((d) => d > 90).length; console.log(`11-08 ${how}: ${n} people, clips ${JSON.stringify(names)}, drawn body turned in that one frame: median ${med(drawn)}, p90 ${med(drawn, .9)}, most ${med(drawn, 1)} deg, over 90 deg ${over}`); } }
/* 11-09: note everybody near, walk off and come back */
for (const away of [120, 260]) { const [crowd] = make(), x = 2354, z = 1408, you = { x, z, speed: 0, yaw: 0, onFoot: true }; for (let f = 0; f < 600; f++) tick(crowd, you);
  let alive = crowd.people.map((p, i) => p.live && Math.hypot(p.x - x, p.z - z) < 60 ? { p, i } : null).filter(Boolean); const start = alive.length; const born = new Set(alive.map((a) => a.i)); for (const a of alive) a.p.mark = 1;
  const lost = new Set(), step = () => { const was = alive.map((a) => [a.p.x, a.p.z]); tick(crowd, you); alive.forEach((a, k) => { if (!a.p.live || Math.hypot(a.p.x - was[k][0], a.p.z - was[k][1]) > 3) lost.add(a.i); }); };
  for (let f = 0; f < 60 * 20; f++) { you.x = x + away * f / 1200; step(); } for (let f = 0; f < 60 * 20; f++) { you.x = x + away * (1 - f / 1200); step(); }
  const again = [...born].filter((i) => lost.has(i) && crowd.people[i].live).length, near = [...born].filter((i) => !lost.has(i)).length;
  console.log(`11-09 ${away} m away and back in 40 s: of ${start} people near you ${near} are still the same, ${lost.size} were replaced; ${again} of those slots, so the same faces and clothes, are walking somewhere else`); }
/* 11-09: what is kept: every field of a person that is more than place and motion */
{ const [crowd] = make(), you = { x: 2354, z: 1408, speed: 0, yaw: 0, onFoot: true }; for (let f = 0; f < 60; f++) tick(crowd, you); console.log('11-09 fields of a person:', Object.keys(crowd.people.find((p) => p.live)).join(' ')); }
/* 11-07: a frightened street, and one that is hurt: does anything of a face move? */
{ const [crowd] = make(), you = { x: 2354, z: 1408, speed: 0, yaw: 0, onFoot: true }; for (let f = 0; f < 600; f++) tick(crowd, you); MOUTH.n = MOUTH.calls = 0; crowd.panic(2354, 1408, 40); MOUTH.who = new Set(crowd.people.map((p, i) => i).filter((i) => crowd.people[i].panic > 0)); const set = MOUTH.who.size; for (let f = 0; f < 240; f++) { for (const p of crowd.people) p.mate = null; tick(crowd, you); }
  console.log(`11-07 four seconds of fright, ${set} people run: ${MOUTH.n} of ${MOUTH.calls} mouth calls open a mouth`); }
const src = readFileSync(new URL('../../../src/world/humans.js', import.meta.url), 'utf8');
console.log('11-07 what the fleet takes for a body while it runs:', [...src.matchAll(/^  (set\w+)\(id/gm)].map((m) => m[1]).join(' '));
process.exit(0);
