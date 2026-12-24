/* tasks.json -> PLAN.md and GALLERY.md. Run: node plan.mjs */
import fs from 'node:fs';
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), t = read('tasks.json'), F = new Map(read('findings.json').map((x) => [x.id, x]));
const waves = { A: 'small repairs, the opening crossing, the gate, your cars', B: 'Little Tokyo to the standard: roads, people, drivers, open ground', C: 'only when Arun has said that Little Tokyo meets the standard', D: 'only after a measurement on real hardware' };
const areas = [...new Set(t.map((x) => x.area))];
const plan = `# Implementation plan for the visual findings

Third revision, after four checks by session 4 (\`plan-check.md\` on \`audit/4-people\`) and with session 2's \`STANDARD.md\` and \`GATE.md\` (\`audit/2-little-tokyo\`).

## For Arun, in short
| Task | What you get | How it is judged | Needs |
|---|---|---|---|
| **A** V00 Today's figures | A fair "before" for traffic, police, missions | Second session gets the same figures | - |
| V01 Same car | The car you take is the car you saw | You cannot point to the swap | - |
| V02 Bent metal | Crashes bend, nothing tears or hangs in the air | No gap; lamps sit in the metal | - |
| V05 Screen back | No blank glowing panel at the start | One look round | - |
| V24 New gate | An arch with a readable name | Seen from the car, driving in | V14, **your D6** |
| V11, V13 Crossings | Stripes, and lamps in a housing | You know the crossing at once | Traffic repair 5-01 |
| V14 Lift bridge | The bridge on the public site | Drive and walk over it | Check of a finished branch |
| V06 Shop lettering | Signs inside read the right way | Walk past | - |
| V19 Shots, smoke | A short burst, not a white ball | You still see your target | 5-01 |
| **B** V04 Tyres | Tread and sidewall, not black discs | Close picture, slow film | V01 |
| V03 Drivers | The face at the wheel is who gets out | Film | Walking rules 4-P01, V04, V19 |
| V10 One street | 12 m of road for 18 m, wider pavements in use, no parked cars | **You drive it**, then the next or none | V00, V03, V11, **your D7** |
| V12 Crowds | People wait, look, cross, react | Film of one full light | V11, V13, 4-P01, 4-P02 |
| V25, V26 Lanes, night | Life in the alleys, quiet before dawn | Film; four hours side by side | V12 |
| V09 Open ground | Block 309 and two shop yards become places | A stranger says what each is | V10 trial |
| V17 Shoppers | No cut-out people at the glass | Walk past at 1 m | V06 |
| V16 Shoulder bag | The arm swings free of the bag | Ten people from front and side | - |
| **C** V07, V08 Fronts | Doors, shops, real adverts in the home districts | No two neighbours alike | Little Tokyo passed |
| V15 Harbour | Broken things repaired, nothing new | A list made by someone else | The same |
| V18 Hair | A softer fringe on three heads | Head sheets, slow film | The same |
| V20, V23 Sea, palms, sky | No straight rays; better palms, clouds, rock | Before beside after | The same |
| **D** V21, V22 Edges, rain | Calm edges; rain fit to switch on | Your eye, and time on your Mac | Your Mac |

**No figure for today yet**, so the first step of the task is to take it: V00, V01 (part by part), V08 (blank stretches), V10 (by V00), V15 (list of faults), V20, V21.

A: small repairs. B: Little Tokyo to the standard. C: after your yes to Little Tokyo. D: after a measurement on your Mac. Every task is judged by numbers, by eye and in play, never by its author. Details below.

## Status

A proposal for the owner and for the lead session, which keeps the only tracker. **Nothing here is started or approved.** Made from \`tasks.json\` by \`plan.mjs\`. Game commit: a23e3a4.

## Rules for every task
- One \`review/<task>\` branch from \`review/batch-1\`; nothing to \`main\`, nothing deployed, without the owner's yes for that release.
- A test that fails before and passes after. The named pictures made again with \`remake.mjs\`. A check by a session that did not write it.
- Pictures and films from the software renderer prove how something **looks and moves**. They prove **nothing about speed**. Draws and triangles are counted and carry over; frame times count only from the owner's own machines (hardware suite, T4). Until then a task's cost is written "frame time not measured".
- Ceilings that stay: 1,400 draws, 4.0 million triangles in any counted view. Highest today: 765 draws, 3.55 million (wall-ashmoor), so that view has 0.45 million triangles left for V08, V09 and V10 together.
- **All three kinds of criteria must pass**: numbers, what must be seen, and play. A number alone never passes a task.
- "Seen" means the before and after pictures side by side, from the same place and hour, looked at by a second person. Films for anything that moves. The author never judges.
- Wave B starts when wave A is in \`review/batch-1\`. **Wave C starts when Little Tokyo passes the twelve lines of \`STANDARD.md\`** (\`audit/2-little-tokyo\`) and Arun says so. That paper is a proposal and counts once Arun has said yes to it (D8). Tasks that share a file go one after the other, in the queue below.

## Starting numbers (counted, no graphics card needed)
| What | Today | Goal | How |
|---|---|---|---|
| Widest tear in the bonnet, 1 hit / 6 hits at 12 m/s | up to 139 mm / 851 mm | 1 mm | \`measure-bonnet.mjs\` |
| People within 30 m of the big crossing, balanced | 5 to 6 on average | 18 | \`measure-crossing.mjs\` |
| People who cross in 120 s | 0 | 20 | \`measure-crossing.mjs\` |
| Width of the trial street in Little Tokyo | 18 m | 12 m | \`measure-city.mjs\` |
| White part of the picture during a shot, from behind the shoulder | 7.0 to 7.1% | 2% | \`measure-picture.py\` |
| Skin away from the lamps and doors it touched, 1 hit / 6 hits | about 160 mm / 628 mm | 10 mm | \`probe-dent.mjs\`, session 4 |
| Open blocks without a use, Little Tokyo | 1 of 24 (309) | 0 | \`measure-blocks.mjs\` |
| Open blocks without a use, whole bay | 121 of 506 | set per district, later | \`measure-blocks.mjs\` |
| Large wall boards, all with the same surface | 885 | 300, none alike within 60 m | \`measure-blocks.mjs\` |
| Street front without a ground-floor piece of the kit, Vellery Row / Ashmoor | 72% / 74% | no blank stretch over 8 m | \`measure-blocks.mjs\` |
| Brightness spread inside a tyre | 4.8 of 255 | 12 | \`measure-picture.py\` |
| Traffic jams, police arrival, missions | **mostly not taken yet** | V00 | V00 |

Goals are proposals, not standards.

## Order
${Object.entries(waves).map(([w, s]) => `- **Wave ${w}, ${s}:** ${t.filter((x) => x.wave.split(' then ').includes(w)).map((x) => x.id).join(', ')}`).join('\n')}

The order follows the owner's priorities, Little Tokyo first. Where it departs from them: roads (V10) come before empty blocks (V09), because moving a kerb moves every plot beside it; people (V12) need the repaired walking rules (4-P01, 4-P02) and the painted crossings (V11); the harbour (V15) is deferred by the owner. The start of wave A waits for Arun's yes.

| Task | Area | Priority | Wave | Size | Finding | Needs |
|---|---|---|---|---|---|---|
${t.map((x) => `| ${x.id} ${x.title} | ${x.area} | ${x.priority} | ${x.wave} | ${x.size} | ${x.finding || '-'} ${F.has(x.finding) ? `(${F.get(x.finding).severity})` : ''} | ${x.needs.join(', ') || '-'} |`).join('\n')}

Priority 1 is what a player meets first or most often; size is S, M or L. No dates are given: nobody has measured how long such tasks take here.

## The owner's decisions, 24 December 2026
Given in the lead session and passed on by it; kept word for word in its tracker.
- **Harbour:** deferred until Little Tokyo meets the standard. Broken things may be repaired, no expansion. So V15 is a repair list, and \`port.js\` stays off.
- **Roads:** by district, never all at once. Traffic, navigation, collisions and missions checked each time.
- **Skyline:** other landmarks stay off. The Little Tokyo gate is approved for the next batch: V24.
- **Criteria:** numbers only together with what is seen and what is played.

## Who goes first in a shared file
Each task starts from the merged one before it. T and 5-, 4- codes are other sessions' work.

| File | Queue |
|---|---|
| \`districtWorld.js\` | T2, T8, V11, V13, V10 trial, V09 Little Tokyo, then in wave C V10, V09, V15 |
| \`traffic.js\` | 5-01, V19, 4-P02, V03, V10 |
| \`crowd.js\` | 4-P01, 4-P02, V12, V25, V26 |
| \`district.js\` | T5, V10 trial, V09, then in wave C V10, V09 |
| \`main.js\` | T7 to T9, T10 (V14), V24, V26, V22 |
| \`landmarks.js\` | T10 (V14), V24 |
| \`bodies.js\` | V01, V04, V03 |
| \`takeCar.js\` | V01, V03 |
| \`dressing.js\` | V09 Little Tokyo, then in wave C V07, V08, V09 |
| \`shopRooms.js\` | V06, V17, V08; agree with session 2, whose 2-P10 and 2-P11 change it too |
| \`humanParts.js\` | V16, V18 |
| \`water.js\` | V20, V23 |
| \`quality.js\` | V12, V21 |

## Open questions for Arun
**D6** the gate: a red steel arch instead of the shrine shape, with リトル東京 / LITTLE TOKYO and またどうぞ / SEE YOU AGAIN? It is a new gate, not a repair. **D7** may we try one street: 12 m of road, no parked cars at the kerb, the houses where they are, and the wider pavements used for goods, tables, trees and bicycles? All other streets keep their width until Arun has driven it. **D8** the twelve lines of STANDARD.md as the pass mark? **D1** the old port runs and is about 58,000 triangles, but has no solids; is switching it on repair or expansion? It stays off until answered. **D5** the plain yellow or white drum at the opening crossing is meant to be plain; keep it, or give it an advert? **D3** rain stays off until Arun has seen it repaired. **D4** V21 and V22 need a run of the hardware suite on the M2 Air.

## Roads by district (V10)
Width is kerb to kerb, averaged by length, counted with \`measure-city.mjs\`. The goal and the split into commercial, residential and industrial are my proposal for Arun; the first two columns are counted.

| Step | District | Ordinary streets today | Arterials today | Goal for ordinary streets | What the street should be |
|---|---|---|---|---|---|
| 1, trial | Little Tokyo | 23.5 m | 32.6 m | street by street, below | Dense and lively: narrow carriageway, crossings, 2.5 m of free pavement, alleys as they are |
| 2 | Old Quarter | **14.0 m** | 29.5 m | 9 to 14 m, some shared by people and cars | Already narrow, so the work is houses that close the street, squares, trees, and the arterials brought down to about 20 m |
| 3 | Vellery Row, Marrow Hill, Ashmoor | 18.0 / 19.0 / 20.0 m | 30.2 / 26.0 / 28.0 m | 12 to 16 m | Homes: parking on one or both sides, front gardens, trees |
| 4 | The Flats | 22.0 m | 32.0 m | 14 to 18 m | Homes and small shops, bus stops, a planted strip |
| 5 | Kingsway, commercial | not counted alone | not counted alone | wide where traffic needs it, else 18 to 20 m | Parking bays, a planted median, taxi ranks, bus lanes |
| 6 | Northline | 30.0 m | 30.4 m | to be decided with Arun: homes or business | Its buildings are gabled houses, its roads those of an industrial estate |
| 7 | Steelgate, Harbour Point | 28.0 / 29.4 m | 32.0 / 31.7 m | stay 22 to 28 m | Industrial: room for lorries to turn, rough edges, few trees. Harbour Point only after the harbour is taken up again |

**Little Tokyo, street by street.** The average misleads: it mixes 18 m streets inside with 26 m streets that carry the railway or face another district. No average is a goal. Widths proposed in STANDARD.md and WIDTHS.md (a74ee84); places are crossroads (x, z).

| | Street | Length | Today | Proposed |
|---|---|---|---|---|
| **Trial** | (2078, 1447) to (2075, 1555) to (2072, 1663) | 216 m | 18 m | **12 m** |
| Stays | Gate to the big crossing, (2357, 1348) to (2354, 1456) | 108 m | 18 m | 18 m |
| Later, each with its own yes | South of the big crossing, (2354, 1456) to (2348, 1672) | 216 m | 18 m | perhaps 12 m; parking settled first |
| | (2495, 1352) to (2486, 1676) | 324 m | 18 m | perhaps 12 m; parking settled first |
| | (2633, 1356) to (2624, 1680) | 324 m | 18 m | perhaps 12 m; parking settled first |
| | (2643, 1032) to (2636, 1248), and (2502, 1136) to (2499, 1244) | 324 m | 18 m | perhaps 12 m; parking settled first |
| | (1937, 1551) to (2765, 1576), east to west, six pieces | 828 m | 18 m | perhaps 12 m; parking settled first |
| | (2502, 1136) to (2778, 1144), and (1950, 1119) to (2088, 1124) | 414 m | 18 m | perhaps 12 m; parking settled first |
| Stays for now | Edge streets, Little Tokyo on one side | 4.76 km (session 2) | 26 m | 26 m; the houses opposite belong to another district |
| Stays | The street of the railway viaduct, whose legs stand on the kerb | 0.56 km (session 2) | 26 m | 26 m |

**Correction:** my first plan named the Old Quarter as the trial for narrowing. Its ordinary streets are already 14 m; what looks too wide there are the arterials and the empty plots.

## Tasks
${areas.map((a) => `### ${a[0].toUpperCase()}${a.slice(1)}\n${t.filter((x) => x.area === a).map((x) => `
#### ${x.id} ${x.title}
${x.finding ? `Finding ${x.finding}` : 'No finding: groundwork'}${F.has(x.finding) ? `: ${F.get(x.finding).title}` : ''}.${x.sameAs ? ` Overlaps: ${x.sameAs}.` : ''}
Priority ${x.priority}, wave ${x.wave}, size ${x.size}. Files: ${x.files.map((f) => `\`${f}\``).join(', ')}. Needs: ${x.needs.join(', ') || 'nothing'}.

${x.do}

**Numbers**
${x.accept.map((c) => `- [ ] ${c}`).join('\n')}

**What must be seen**
${x.see.map((c) => `- [ ] ${c}`).join('\n')}

**In play**
${x.play.map((c) => `- [ ] ${c}`).join('\n')}

Judged by: ${x.judge}. Never by the author.

Checked by: ${x.verify}
${x.evidence.length ? `Before: ${x.evidence.map((e) => `[${e.split('/').pop()}](${e})`).join(', ')}` : ''}
`).join('')}`).join('\n')}`;
fs.writeFileSync(new URL('PLAN.md', import.meta.url), plan);
const { about, shots } = { about: '', ...read('shots.json') }, V = read('verdicts.json').shots;
const g = shots.map((s) => { const still = fs.existsSync(new URL(`stills/${s.id}.jpg`, import.meta.url)), v = V[s.id] ?? {}; return { id: s.id, still, v }; });
fs.writeFileSync(new URL('GALLERY.md', import.meta.url), `# Gallery

Software renderer, WebGL, balanced preset, public build of a23e3a4. Looks and movement only, **not a speed test**. \`index.html\` has the same with marks; download the folder to open it.

## Films (${g.filter((x) => !x.still).length})
${g.filter((x) => !x.still).map((x) => `- [${x.id}](films/${x.id}.mp4). ${[x.v.good, x.v.wrong].filter(Boolean).join(' ')}`).join('\n')}

## Stills (${g.filter((x) => x.still).length})
${g.filter((x) => x.still).map((x) => `### ${x.id}\n${[x.v.good, x.v.wrong].filter(Boolean).join(' ')}\n\n<a href="stills/${x.id}.jpg"><img src="stills/${x.id}.jpg" width="640"></a>`).join('\n\n')}
`);
console.log(t.length, 'tasks', g.length, 'shots', g.filter((x) => !x.v.good && !x.v.wrong).map((x) => x.id));
