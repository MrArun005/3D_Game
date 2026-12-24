/* tasks.json -> PLAN.md and GALLERY.md. Run: node plan.mjs */
import fs from 'node:fs';
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), t = read('tasks.json'), F = new Map(read('findings.json').map((x) => [x.id, x]));
const waves = { A: 'small repairs that need no decision', B: 'people, roads and drivers', C: 'filling the city and the harbour', D: 'only after a measurement on real hardware' };
const areas = [...new Set(t.map((x) => x.area))];
const plan = `# Implementation plan for the 23 visual findings

A proposal for the owner and for the lead session, which keeps the only tracker. **Nothing here is started or approved.** Made from \`tasks.json\` by \`plan.mjs\`. Game commit: a23e3a4.

## Rules for every task
- One \`review/<task>\` branch from \`review/batch-1\`; nothing to \`main\`, nothing deployed, without the owner's yes for that release.
- A test that fails before and passes after. The named pictures made again with \`remake.mjs\`. A check by a session that did not write it.
- Pictures and films from the software renderer prove how something **looks and moves**. They prove **nothing about speed**. Draws and triangles are counted and carry over; frame times count only from the owner's own machines (hardware suite, T4). Until then a task's cost is written "frame time not measured".
- Ceilings that stay: 1,400 draws, 4.0 million triangles in any counted view. Highest today: 765 draws, 3.55 million (wall-ashmoor), so that view has 0.45 million triangles left for V08, V09 and V10 together.
- A wave starts when the one before is in \`review/batch-1\`. Tasks that share a file go one after the other.

## Starting numbers (counted, no graphics card needed)
| What | Today | Goal | How |
|---|---|---|---|
| Widest tear in the bonnet, 1 hit / 6 hits at 12 m/s | up to 139 mm / 851 mm | 1 mm | \`measure-bonnet.mjs\` |
| People within 30 m of the big crossing, balanced | 5 to 6 on average | 18 | \`measure-crossing.mjs\` |
| People who cross in 120 s | 0 | 20 | \`measure-crossing.mjs\` |
| Mean width of ordinary streets | 21.9 m | 18 m | \`measure-city.mjs\` |
| Ordinary streets 26 m or wider, by length | 32% | 5% | \`measure-city.mjs\` |
| Empty blocks that are not parks | 125 of 506 | 25 | \`measure-city.mjs\` |

Goals are choices, not standards: 18 people and 18 m are my proposals, the second after the streets already narrowed in Little Tokyo.

## Order
${Object.entries(waves).map(([w, s]) => `- **Wave ${w}, ${s}:** ${t.filter((x) => x.wave === w).map((x) => x.id).join(', ')}`).join('\n')}

The areas follow the owner's order. Two things cannot: roads (V10) come before empty blocks (V09) and the harbour (V15), because moving a kerb moves every plot beside it; and people (V12) need the repaired walking rules (4-P01, 4-P02) and the painted crossings (V11) first.

| Task | Area | Priority | Wave | Size | Finding | Needs |
|---|---|---|---|---|---|---|
${t.map((x) => `| ${x.id} ${x.title} | ${x.area} | ${x.priority} | ${x.wave} | ${x.size} | ${x.finding} (${F.get(x.finding).severity}) | ${x.needs.join(', ') || '-'} |`).join('\n')}

Priority 1 is what a player meets first or most often; size is S, M or L. No dates are given: nobody has measured how long such tasks take here.

## Decisions for the owner
- **D1 Harbour.** The tracker says no new world until Little Tokyo meets the standard. The harbour is now on the owner's list. Proposed: repair it in wave C, after the roads. It does not touch the opening street.
- **D2 Roads.** Narrow ordinary streets in the plan (proposed), or keep the width and fill it with parking, trees and cycle lanes. Narrowing looks better and is more work: kerbs, traffic and plots all move. A trial in the Old Quarter comes first.
- **D3 Rain.** It is off by choice. Proposed: repair it, show it, then decide.
- **D4 Smooth edges.** Needs a run of the hardware suite on the M2 Air. Without it V21 and V22 cannot be accepted.

## Tasks
${areas.map((a) => `### ${a[0].toUpperCase()}${a.slice(1)}\n${t.filter((x) => x.area === a).map((x) => `
#### ${x.id} ${x.title}
Finding ${x.finding}: ${F.get(x.finding).title}.${x.sameAs ? ` Overlaps: ${x.sameAs}.` : ''}
Priority ${x.priority}, wave ${x.wave}, size ${x.size}. Files: ${x.files.map((f) => `\`${f}\``).join(', ')}. Needs: ${x.needs.join(', ') || 'nothing'}.

${x.do}

Accepted when:
${x.accept.map((c) => `- [ ] ${c}`).join('\n')}

Checked by: ${x.verify}
Before: ${x.evidence.map((e) => `[${e.split('/')[1]}](${e})`).join(', ')}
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
