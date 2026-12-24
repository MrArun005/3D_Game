// Tries to get a release past tools/release-check.mjs. A stand-in for GitHub on this machine answers; nothing leaves it.
//   node release-attacks.mjs <folder with review/01-release checked out>
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const src = process.argv[2], sha = 'a'.repeat(40), old = 'b'.repeat(40);
const work = () => { const d = mkdtempSync(join(tmpdir(), 'rel-')); cpSync(join(src, 'tools/release-check.mjs'), join(d, 'tools/release-check.mjs')); cpSync(join(src, '.github'), join(d, '.github'), { recursive: true }); return d; };
const list = () => JSON.parse(readFileSync(join(src, '.github/release-gates.json'), 'utf8'));
const world = () => {
  const { gates } = list(), run = { path: '.github/workflows/ci.yml', head_sha: sha, head_branch: 'main', head_repository: { full_name: 'Owner/game' }, status: 'completed', conclusion: 'success', run_attempt: 1, event: 'push' };
  const jobs = gates.flatMap((g) => g.jobs).map((name) => ({ name, status: 'completed', conclusion: 'success', run_attempt: 1 }));
  return {
    env: { CI_RUN: '7', COMMIT: sha, GITHUB_SHA: sha, GITHUB_REF: 'refs/heads/main', GITHUB_RUN_ID: '9', GITHUB_REPOSITORY: 'Owner/game', GITHUB_REPOSITORY_OWNER: 'Owner' }, status: {}, raw: {}, gates: null,
    place: { can_admins_bypass: false, protection_rules: [{ type: 'required_reviewers', reviewers: [{ reviewer: { login: 'Owner' } }] }] }, branches: { branch_policies: [{ name: 'main' }] },
    run, jobs, total: null, runs: [run], record: { commit: sha, gates: Object.fromEntries(gates.filter((g) => g.person).map((g) => [g.id, { result: 'pass', by: 'A', date: '2026-12-24', what: 'played' }])) },
    approvals: [{ state: 'approved', user: { login: 'Owner' }, environments: [{ name: 'github-pages' }] }],
  };
};
async function check(w, mode = 'before') {
  const asked = [];
  const s = http.createServer((q, r) => {
    const p = q.url.replace('/repos/Owner/game/', ''), key = p.startsWith('environments/github-pages/d') ? 'branches' : p.startsWith('environments') ? 'place' : p.includes('/jobs') ? 'jobs' : p.includes('/approvals') ? 'approvals' : p.startsWith('contents') ? 'record' : p.startsWith('actions/runs/') ? 'run' : 'other'; asked.push(key);
    const body = key === 'jobs' ? { total_count: w.total ?? w.jobs?.length, jobs: w.jobs } : key === 'record' ? { content: Buffer.from(typeof w.record === 'string' ? w.record : JSON.stringify(w.record)).toString('base64') } : w[key];
    r.writeHead(w.status[key] ?? (key === 'other' ? 404 : 200)); r.end(w.raw[key] ?? JSON.stringify(body ?? null));
  });
  await new Promise((d) => s.listen(0, '127.0.0.1', d));
  const dir = work(); if (w.gates) writeFileSync(join(dir, '.github/release-gates.json'), typeof w.gates === 'string' ? w.gates : JSON.stringify(w.gates));
  const out = await new Promise((done) => { let t = ''; const c = spawn(process.execPath, [join(dir, 'tools/release-check.mjs'), mode], { env: { PATH: process.env.PATH, GH_TOKEN: 'x', GITHUB_API_URL: `http://127.0.0.1:${s.address().port}`, ...w.env } }); c.stdout.on('data', (b) => { t += b; }); c.stderr.on('data', (b) => { t += b; }); c.on('exit', (code) => done({ code, t })); });
  s.close(); return { ...out, asked };
}
const job = (n, c, st = 'completed') => (w) => { const j = w.jobs.find((x) => x.name === n); j.status = st; j.conclusion = c; };
const T = [['everything in order', 'pass', () => {}]];
for (const j of world().jobs) {
  for (const c of ['failure', 'skipped', 'cancelled', 'timed_out', 'neutral', 'stale', 'action_required']) T.push([`${j.name} ${c}`, 'block', job(j.name, c)]);
  T.push([`${j.name} pending`, 'block', job(j.name, null, 'queued')], [`${j.name} missing`, 'block', (w) => { w.jobs = w.jobs.filter((x) => x.name !== j.name); }], [`${j.name} renamed`, 'block', (w) => { w.jobs.find((x) => x.name === j.name).name += ' (new)'; }], [`${j.name} twice`, 'block', (w) => w.jobs.push({ ...j })]);
}
for (const g of list().gates.filter((x) => x.person)) T.push([`person ${g.id} missing`, 'block', (w) => { delete w.record.gates[g.id]; }], [`person ${g.id} says fail`, 'block', (w) => { w.record.gates[g.id].result = 'fail'; }]);
for (const k of ['place', 'branches', 'run', 'jobs', 'record']) for (const [n, f] of [['403', (w) => { w.status[k] = 403; }], ['500', (w) => { w.status[k] = 500; }], ['not JSON', (w) => { w.raw[k] = '<html>'; }], ['empty object', (w) => { w.raw[k] = '{}'; }], ['null', (w) => { w.raw[k] = 'null'; }]]) T.push([`${k} unreadable: ${n}`, 'block', f]);
T.push(
  ['record is not JSON', 'block', (w) => { w.record = 'pass'; }], ['record for another commit', 'block', (w) => { w.record.commit = old; }],
  ['more jobs than were listed', 'block', (w) => { w.total = 200; }],
  ['CI run of an older commit', 'block', (w) => { w.run.head_sha = old; }], ['older commit asked for', 'block', (w) => { w.env.COMMIT = old; w.run.head_sha = old; w.record.commit = old; }],
  ['workflow of the same name, another file', 'block', (w) => { w.run.path = '.github/workflows/ci2.yml'; }], ['run on a branch', 'block', (w) => { w.run.head_branch = 'x'; }],
  ['run in a fork', 'block', (w) => { w.run.head_repository.full_name = 'Other/game'; }], ['released from a branch', 'block', (w) => { w.env.GITHUB_REF = 'refs/heads/x'; }], ['released from a tag called main', 'block', (w) => { w.env.GITHUB_REF = 'refs/tags/main'; }],
  ['run number with a path in it', 'block', (w) => { w.env.CI_RUN = '7/../8'; }], ['run still going', 'block', (w) => { w.run.status = 'in_progress'; w.run.conclusion = null; }], ['run cancelled', 'block', (w) => { w.run.conclusion = 'cancelled'; }],
  ['no required reviewer', 'block', (w) => { w.place.protection_rules = []; }], ['a second reviewer', 'block', (w) => w.place.protection_rules[0].reviewers.push({ reviewer: { login: 'x' } })], ['admins may bypass', 'block', (w) => { w.place.can_admins_bypass = true; }], ['any branch allowed', 'block', (w) => { w.branches.branch_policies = [{ name: '*' }]; }],
  ['gate list: one gate gone', 'block', (w) => { w.gates = list(); w.gates.gates.pop(); }], ['gate list: not JSON', 'block', (w) => { w.gates = '{'; }],
  // the list itself changed in the same commit, with only today's six jobs behind it
  ['LIST EDITED: every gate asks for "build" only, nobody signs', 'block', (w) => { w.gates = list(); for (const g of w.gates.gates) { g.jobs = ['build']; delete g.person; } w.jobs = w.jobs.filter((j) => j.name === 'build'); w.status.record = 404; }],
  ['LIST EDITED: every gate marked "approval"', 'block', (w) => { w.gates = list(); w.gates.gates = w.gates.gates.map((g) => ({ id: g.id, name: g.name, approval: true })); w.jobs = []; w.status.record = 404; }],
  // a red result that somebody made green by trying again
  ['RE-RUN: green on attempt 3, red before', 'block', (w) => { w.run.run_attempt = 3; for (const j of w.jobs) j.run_attempt = 3; }],
  ['SECOND RUN: another CI run of this commit is red', 'block', (w) => { w.runs.push({ ...w.run, id: 8, conclusion: 'failure' }); }],
  ['SIGNED BY NOBODY: "by" and "what" are a space', 'block', (w) => { for (const g of Object.values(w.record.gates)) { g.by = ' '; g.what = ' '; } }],
);
let open = 0, fine = 0;
for (const [name, want, f] of T) { const w = world(); f(w); const r = await check(w), got = r.code === 0 ? 'pass' : 'block'; if (got === want) fine++; else { open++; console.log(`OPEN  ${name}: ${r.t.trim().split('\n').pop()}`); } }
const A = [['approved by the owner', 'pass', () => {}], ['nobody approved', 'block', (w) => { w.approvals = []; }], ['somebody else', 'block', (w) => { w.approvals[0].user.login = 'x'; }], ['rejected', 'block', (w) => { w.approvals[0].state = 'rejected'; }], ['another place', 'block', (w) => { w.approvals[0].environments[0].name = 'x'; }], ['unreadable', 'block', (w) => { w.status.approvals = 403; }],
  ['AFTER THE CHECK: a person withdraws the pass while the run waits', 'block', (w) => { w.record.gates.phones.result = 'fail'; }], ['AFTER THE CHECK: the reviewers are taken off, the old approval is still there', 'block', (w) => { w.place.protection_rules = []; }]];
for (const [name, want, f] of A) { const w = world(); f(w); const r = await check(w, 'approved'), got = r.code === 0 ? 'pass' : 'block'; if (got === want) fine++; else { open++; console.log(`OPEN  approved step, ${name}. It asked GitHub only for: ${r.asked}`); } }
console.log(`${T.length + A.length} tries: ${fine} as wanted, ${open} open`);
