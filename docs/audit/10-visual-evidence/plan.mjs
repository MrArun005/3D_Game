/* tasks.json -> PLAN.md and GALLERY.md. Run: node plan.mjs */
import fs from 'node:fs';
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), t = read('tasks.json'), F = new Map(read('findings.json').map((x) => [x.id, x]));
const waves = { A: 'small repairs, the opening crossing, the gate, your cars', B: 'Little Tokyo to the standard: roads, people, drivers, empty blocks', C: 'only when Arun has said that Little Tokyo meets the standard', D: 'only after a measurement on real hardware' };
const areas = [...new Set(t.map((x) => x.area))];
const plan = `# Implementation plan for the visual findings

Second revision, after the check by session 4 (\`plan-check.md\` on \`audit/4-people\`).

A proposal for the owner and for the lead session, which keeps the only tracker. **Nothing here is started or approved.** Made from \`tasks.json\` by \`plan.mjs\`. Game commit: a23e3a4.

## Rules for every task
- One \`review/<task>\` branch from \`review/batch-1\`; nothing to \`main\`, nothing deployed, without the owner's yes for that release.
- A test that fails before and passes after. The named pictures made again with \`remake.mjs\`. A check by a session that did not write it.
- Pictures and films from the software renderer prove how something **looks and moves**. They prove **nothing about speed**. Draws and triangles are counted and carry over; frame times count only from the owner's own machines (hardware suite, T4). Until then a task's cost is written "frame time not measured".
- Ceilings that stay: 1,400 draws, 4.0 million triangles in any counted view. Highest today: 765 draws, 3.55 million (wall-ashmoor), so that view has 0.45 million triangles left for V08, V09 and V10 together.
- **All three kinds of criteria must pass**: numbers, what must be seen, and play. A number alone never passes a task.
- "Seen" means the before and after pictures side by side, from the same place and hour, looked at by a second person. Films for anything that moves. The author never judges.
- Wave B starts when wave A is in \`review/batch-1\`. Wave C starts when Arun says that Little Tokyo meets the standard. I found no written pass mark for that standard in the tracker; it needs one. Tasks that share a file go one after the other.

## Starting numbers (counted, no graphics card needed)
| What | Today | Goal | How |
|---|---|---|---|
| Widest tear in the bonnet, 1 hit / 6 hits at 12 m/s | up to 139 mm / 851 mm | 1 mm | \`measure-bonnet.mjs\` |
| People within 30 m of the big crossing, balanced | 5 to 6 on average | 18 | \`measure-crossing.mjs\` |
| People who cross in 120 s | 0 | 20 | \`measure-crossing.mjs\` |
| Mean width of ordinary streets, Little Tokyo | 23.5 m | 18 m or less | \`measure-city.mjs\` |
| Skin away from the lamps and doors it touched, 1 hit / 6 hits | about 160 mm / 628 mm | 10 mm | \`probe-dent.mjs\`, session 4 |
| Empty blocks in Little Tokyo that are not parks | 4 of 24 | 0 | \`measure-city.mjs\` |
| Empty blocks in the whole bay that are not parks | 125 of 506 | 25, later | \`measure-city.mjs\` |

Goals are proposals, not standards.

## Order
${Object.entries(waves).map(([w, s]) => `- **Wave ${w}, ${s}:** ${t.filter((x) => x.wave.split(' then ').includes(w)).map((x) => x.id).join(', ')}`).join('\n')}

The order follows the owner's priorities, Little Tokyo first. Where it departs from them: roads (V10) come before empty blocks (V09), because moving a kerb moves every plot beside it; people (V12) need the repaired walking rules (4-P01, 4-P02) and the painted crossings (V11); the harbour (V15) is deferred by the owner.

| Task | Area | Priority | Wave | Size | Finding | Needs |
|---|---|---|---|---|---|---|
${t.map((x) => `| ${x.id} ${x.title} | ${x.area} | ${x.priority} | ${x.wave} | ${x.size} | ${x.finding} ${F.has(x.finding) ? `(${F.get(x.finding).severity})` : ''} | ${x.needs.join(', ') || '-'} |`).join('\n')}

Priority 1 is what a player meets first or most often; size is S, M or L. No dates are given: nobody has measured how long such tasks take here.

## The owner's decisions, 24 December 2026
Given in the lead session and passed on by it; kept word for word in its tracker.
- **Harbour:** deferred until Little Tokyo meets the standard. Broken things may be repaired, no expansion. So V15 is a repair list, and \`port.js\` stays off.
- **Roads:** by district, never all at once. Traffic, navigation, collisions and missions checked each time.
- **Skyline:** other landmarks stay off. The Little Tokyo gate is approved for the next batch: V24.
- **Criteria:** numbers only together with what is seen and what is played.

Order that must hold: 4-P01 and 5-01, then V11, then 4-P02, then V12, then V25. V16 before V18. V03 before V10. In wave C: V07, V08, V09, V15 one after the other.

Still open: **D1** the old port runs and is about 58,000 triangles, but has no solids; is switching it on repair or expansion? It stays off until answered. **D5** the plain yellow or white drum at the opening crossing is meant to be plain; keep it, or give it an advert? **D3** rain stays off until Arun has seen it repaired. **D4** V21 and V22 need a run of the hardware suite on the M2 Air.

## Roads by district (V10)
Width is kerb to kerb, averaged by length, counted with \`measure-city.mjs\`. The goal and the split into commercial, residential and industrial are my proposal for Arun; the first two columns are counted.

| Step | District | Ordinary streets today | Arterials today | Goal for ordinary streets | What the street should be |
|---|---|---|---|---|---|
| 1, trial | Little Tokyo | 23.5 m | 32.6 m | 12 to 18 m; lanes 3 to 6 m | Dense and lively: narrow carriageway, crossings, pavements at least 3 m wide, alleys |
| 2 | Old Quarter | **14.0 m** | 29.5 m | 9 to 14 m, some shared by people and cars | Already narrow, so the work is houses that close the street, squares, trees, and the arterials brought down to about 20 m |
| 3 | Vellery Row, Marrow Hill, Ashmoor | 18.0 / 19.0 / 20.0 m | 30.2 / 26.0 / 28.0 m | 12 to 16 m | Homes: parking on one or both sides, front gardens, trees |
| 4 | The Flats | 22.0 m | 32.0 m | 14 to 18 m | Homes and small shops, bus stops, a planted strip |
| 5 | Kingsway, commercial | not counted alone | not counted alone | wide where traffic needs it, else 18 to 20 m | Parking bays, a planted median, taxi ranks, bus lanes |
| 6 | Northline | 30.0 m | 30.4 m | to be decided with Arun: homes or business | Its buildings are gabled houses, its roads those of an industrial estate |
| 7 | Steelgate, Harbour Point | 28.0 / 29.4 m | 32.0 / 31.7 m | stay 22 to 28 m | Industrial: room for lorries to turn, rough edges, few trees. Harbour Point only after the harbour is taken up again |

**Correction:** my first plan named the Old Quarter as the trial for narrowing. Its ordinary streets are already 14 m; what looks too wide there are the arterials and the empty plots.

## Tasks
${areas.map((a) => `### ${a[0].toUpperCase()}${a.slice(1)}\n${t.filter((x) => x.area === a).map((x) => `
#### ${x.id} ${x.title}
Finding ${x.finding}${F.has(x.finding) ? `: ${F.get(x.finding).title}` : ''}.${x.sameAs ? ` Overlaps: ${x.sameAs}.` : ''}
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
Before: ${x.evidence.map((e) => `[${e.split('/').pop()}](${e})`).join(', ')}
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
