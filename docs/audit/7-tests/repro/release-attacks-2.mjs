// Session 8's script (origin/audit/8-tools-docs-licences 9a1111d) with four changes, because release-check.mjs now asks for more: the
// stand-in lists the CI runs of a commit, the owner is the real one, GitHub's GITHUB_RUN_ATTEMPT is set, and a run says when its commit was made. Its 224 tries are as they were; ours follow them.
// Tries to get a release past tools/release-check.mjs. A stand-in for GitHub on this machine answers; nothing leaves it.
//   node release-attacks.mjs <folder with review/01-release checked out>
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const src = process.argv[2], sha = 'a'.repeat(40), old = 'b'.repeat(40);
const work = () => { const d = mkdtempSync(join(tmpdir(), 'rel-')); cpSync(join(src, 'tools/release-check.mjs'), join(d, 'tools/release-check.mjs')); cpSync(join(src, '.github'), join(d, '.github'), { recursive: true }); return d; };
const list = () => JSON.parse(readFileSync(join(src, '.github/release-gates.json'), 'utf8'));
const world = () => {
  const { gates } = list(), run = { path: '.github/workflows/ci.yml', head_sha: sha, head_branch: 'main', head_repository: { full_name: 'MrArun005/game' }, status: 'completed', conclusion: 'success', run_attempt: 1, event: 'push', head_commit: { timestamp: '2026-12-23T10:00:00Z' } };
  const jobs = gates.flatMap((g) => g.jobs).map((name) => ({ name, status: 'completed', conclusion: 'success', run_attempt: 1 }));
  return {
    env: { CI_RUN: '7', COMMIT: sha, GITHUB_SHA: sha, GITHUB_REF: 'refs/heads/main', GITHUB_RUN_ID: '9', GITHUB_REPOSITORY: 'MrArun005/game', GITHUB_REPOSITORY_OWNER: 'MrArun005', GITHUB_RUN_ATTEMPT: '1' }, status: {}, raw: {}, gates: null,
    place: { can_admins_bypass: false, protection_rules: [{ type: 'required_reviewers', reviewers: [{ reviewer: { login: 'MrArun005' } }] }] }, branches: { branch_policies: [{ name: 'main' }] },
    run, jobs, total: null, runs: [run], record: { commit: sha, gates: Object.fromEntries(gates.filter((g) => g.person).map((g) => [g.id, { result: 'pass', by: 'A', date: '2026-12-24', what: 'played' }])) },
    approvals: [{ state: 'approved', user: { login: 'MrArun005' }, environments: [{ name: 'github-pages' }] }],
  };
};
async function check(w, mode = 'before') {
  const asked = [];
  const s = http.createServer((q, r) => {
    const p = q.url.replace('/repos/MrArun005/game/', ''), key = p.startsWith('environments/github-pages/d') ? 'branches' : p.startsWith('environments') ? 'place' : p.includes('/jobs') ? 'jobs' : p.includes('/approvals') ? 'approvals' : p.startsWith('git/trees/') ? 'tree' : p.startsWith('actions/workflows/release.yml/runs') ? 'past' : p.startsWith('actions/workflows/ci.yml/runs?per_page') ? 'all' : p.startsWith('actions/workflows/ci.yml/runs?head_sha=') ? 'runs' : p.startsWith('contents/tools/') ? 'figure' : p.startsWith('contents') ? 'record' : p.startsWith('actions/runs/') ? 'run' : 'other'; asked.push(key);
    const body = key === 'figure' ? ((v) => (v === undefined ? undefined : { encoding: 'base64', content: Buffer.from(v).toString('base64') }))((p.includes(old) ? w.was : w.is)?.[p.includes('test-count') ? 'tests' : 'files']) : key === 'tree' ? (p.includes(old) ? w.treeOld : w.treeNew) : key === 'runs' ? { total_count: w.totalRuns ?? w.runs?.length, workflow_runs: w.runs } : key === 'jobs' ? { total_count: w.total ?? w.jobs?.length, jobs: w.jobs } : key === 'record' ? { content: Buffer.from(typeof w.record === 'string' ? w.record : JSON.stringify(w.record)).toString('base64') } : w[key];
    r.writeHead(w.status[key] ?? (key === 'other' || body === undefined ? 404 : 200)); r.end(w.raw[key] ?? JSON.stringify(body ?? null));
  });
  await new Promise((d) => s.listen(0, '127.0.0.1', d));
  const dir = work(); if (w.files) w.files(dir); if (w.gates) writeFileSync(join(dir, '.github/release-gates.json'), typeof w.gates === 'string' ? w.gates : JSON.stringify(w.gates));
  const out = await new Promise((done) => { let t = ''; const c = spawn(process.execPath, [join(dir, 'tools/release-check.mjs'), mode], { env: { PATH: process.env.PATH, GH_TOKEN: 'x', GITHUB_API_URL: `http://127.0.0.1:${s.address().port}`, GITHUB_STEP_SUMMARY: join(dir, 'page.md'), ...w.env } }); c.stdout.on('data', (b) => { t += b; }); c.stderr.on('data', (b) => { t += b; }); c.on('exit', (code) => done({ code, t })); });
  s.close(); let page = ''; try { page = readFileSync(join(dir, 'page.md'), 'utf8'); } catch { /* none */ } return { ...out, asked, page };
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
const theirs = T.length;
const edit = (f, a, b) => (w) => { w.files = (d) => { const p = join(d, '.github/workflows', f), t = readFileSync(p, 'utf8'); if (!t.includes(a)) throw new Error('nothing to change: ' + a); writeFileSync(p, t.replace(a, b)); }; };
for (const [n, f] of [['403', (w) => { w.status.runs = 403; }], ['404', (w) => { w.status.runs = 404; }], ['500', (w) => { w.status.runs = 500; }], ['not JSON', (w) => { w.raw.runs = '<html>'; }], ['empty object', (w) => { w.raw.runs = '{}'; }], ['null', (w) => { w.raw.runs = 'null'; }], ['no runs', (w) => { w.runs = []; }], ['more than were listed', (w) => { w.totalRuns = 101; }]]) T.push([`OURS the list of CI runs: ${n}`, 'block', f]);
for (const c of ['failure', 'cancelled', 'timed_out', 'skipped', 'neutral', 'startup_failure', null]) T.push([`OURS an earlier CI run: ${c}`, 'block', (w) => w.runs.unshift({ ...w.run, id: 6, conclusion: c, status: c ? 'completed' : 'in_progress' })]);
T.push(['OURS an earlier run was repeated until green', 'block', (w) => w.runs.unshift({ ...w.run, id: 6, run_attempt: 2 })], ['OURS a red run of the same commit on a branch', 'block', (w) => w.runs.push({ ...w.run, id: 6, head_branch: 'review/x', conclusion: 'failure' })], ['OURS two green first runs', 'pass', (w) => w.runs.push({ ...w.run, id: 6 })],
  ['OURS the day of the commit is not said', 'block', (w) => { delete w.run.head_commit; }], ['OURS the release run started again', 'block', (w) => { w.env.GITHUB_RUN_ATTEMPT = '2'; }], ['OURS attempt not said', 'block', (w) => { w.env.GITHUB_RUN_ATTEMPT = ''; }],
  ['OURS another owner', 'block', (w) => { w.env.GITHUB_REPOSITORY_OWNER = 'x'; w.env.GITHUB_REPOSITORY = 'MrArun005/game'; w.place.protection_rules[0].reviewers[0].reviewer.login = 'x'; }],
  ['OURS list: empty', 'block', (w) => { w.gates = { gates: [] }; }], ['OURS list: one job taken out', 'block', (w) => { w.gates = list(); w.gates.gates[0].jobs.pop(); }], ['OURS list: a person taken off', 'block', (w) => { w.gates = list(); delete w.gates.gates[6].person; }], ['OURS list: a second approval', 'block', (w) => { w.gates = list(); w.gates.gates[12].approval = true; }], ['OURS list: file gone', 'block', (w) => { w.files = (d) => rmSync(join(d, '.github/release-gates.json')); }],
  ['OURS list: only the note changed', 'pass', (w) => { w.gates = list(); w.gates.note = 'x'; }],
  ['OURS ci.yml: play does echo ok', 'block', edit('ci.yml', 'node tools/ci.mjs play\n', 'echo ok\n')], ['OURS ci.yml: if false', 'block', edit('ci.yml', '    name: build\n', '    name: build\n    if: false\n')], ['OURS ci.yml: continue-on-error', 'block', edit('ci.yml', '    name: build\n', '    name: build\n    continue-on-error: true\n')], ['OURS ci.yml: an action by its tag', 'block', edit('ci.yml', '@11d5960a326750d5838078e36cf38b85af677262', '@v4')], ['OURS release.yml: one space', 'block', edit('release.yml', 'jobs:\n', 'jobs: \n')], ['OURS release.yml gone', 'block', (w) => { w.files = (d) => rmSync(join(d, '.github/workflows/release.yml')); }],
  ['OURS a third workflow with "pages": write', 'block', (w) => { w.files = (d) => writeFileSync(join(d, '.github/workflows/x.yml'), 'on: push\npermissions: { "pages": write }\n'); }]);
for (const [n, k, v] of [['a space that does not look like one', 'by', '\u200b'], ['a dash', 'what', '-'], ['a day that does not exist', 'date', '2026-02-30'], ['a day far ahead', 'date', '2099-01-01'], ['a day long before the commit', 'date', '2020-01-01'], ['true instead of a name', 'by', true]]) T.push([`OURS signed with ${n}`, 'block', (w) => { w.record.gates.phones[k] = v; }]);
let open = 0, fine = 0;
for (const [name, want, f] of T) { const w = world(); f(w); const r = await check(w), got = r.code === 0 ? 'pass' : 'block'; if (got === want) fine++; else { open++; console.log(`OPEN  ${name}: ${r.t.trim().split('\n').pop()}`); } }
const A = [['approved by the owner', 'pass', () => {}], ['nobody approved', 'block', (w) => { w.approvals = []; }], ['somebody else', 'block', (w) => { w.approvals[0].user.login = 'x'; }], ['rejected', 'block', (w) => { w.approvals[0].state = 'rejected'; }], ['another place', 'block', (w) => { w.approvals[0].environments[0].name = 'x'; }], ['unreadable', 'block', (w) => { w.status.approvals = 403; }],
  ['AFTER THE CHECK: a person withdraws the pass while the run waits', 'block', (w) => { w.record.gates.phones.result = 'fail'; }], ['AFTER THE CHECK: the reviewers are taken off, the old approval is still there', 'block', (w) => { w.place.protection_rules = []; }]];
const theirsToo = A.length;
for (const [n, f] of [['a job turns red', (w) => { w.jobs[0].conclusion = 'failure'; }], ['a second CI run turns red', (w) => w.runs.push({ ...w.run, id: 8, conclusion: 'failure' })], ['the record is gone', (w) => { w.status.record = 404; }], ['administrators may skip', (w) => { w.place.can_admins_bypass = true; }], ['"Re-run failed jobs"', (w) => { w.env.GITHUB_RUN_ATTEMPT = '2'; }], ['no commit given', (w) => { w.env.COMMIT = ''; }], ['no CI run given', (w) => { w.env.CI_RUN = ''; }], ['the CI run cannot be read', (w) => { w.status.run = 403; }]]) A.push([`OURS after the check: ${n}`, 'block', f]);
for (const [name, want, f] of A) { const w = world(); f(w); const r = await check(w, 'approved'), got = r.code === 0 ? 'pass' : 'block'; if (got === want) fine++; else { open++; console.log(`OPEN  approved step, ${name}. It asked GitHub only for: ${r.asked}`); } }
// what the owner reads on the page of the run: the first line, and the line about deleted runs
const tree = (o = {}) => ({ truncated: false, tree: Object.entries({ '.github/release-gates.json': '1', 'tools/release-check.mjs': '2', 'src/main.js': '3', ...o }).map(([path, sha]) => ({ path, sha, type: 'blob' })) }), past = { total_count: 1, workflow_runs: [{ head_sha: old }] };
const all = (...n) => ({ total_count: n.length, workflow_runs: n.map((run_number) => ({ run_number })) });
const P = [['nothing changed', 0, /^The release rules are the same/, (w) => { w.past = past; w.treeOld = tree(); w.treeNew = tree({ 'src/main.js': '9' }); }], ['the list and its held copy bent together', 0, /^WARNING: THE RELEASE RULES CHANGED.*release-gates\.json.*release-check\.mjs/, (w) => { w.past = past; w.treeOld = tree(); w.treeNew = tree({ '.github/release-gates.json': '8', 'tools/release-check.mjs': '9' }); }],
  ['the first release ever', 0, /^THE RELEASE RULES ARE NEW/, (w) => { w.past = { total_count: 0, workflow_runs: [] }; }], ['past releases cannot be read', 0, /Treat them as CHANGED/, () => {}], ['a tree cannot be read', 0, /Treat them as CHANGED/, (w) => { w.past = past; w.treeOld = tree(); }],
  ['a deleted run', -1, /^WARNING: CI run 6 no longer exists/, (w) => { w.all = all(7, 5, 4); }], ['no run deleted', -1, /^No CI run is missing/, (w) => { w.all = all(7, 6, 5); }], ['runs cannot be listed', -1, /cannot be told/, () => {}]];
const figs = (n, drop = 0) => ({ tests: JSON.stringify({ 1: [n], 3: [n - 9, 4, 5] }), files: Array.from({ length: 200 - drop }, (_, i) => `${'0'.repeat(64)} 5 models/a${i}.glb`).join('\n') }), usual = (w) => { w.past = past; w.treeOld = tree(); w.treeNew = tree({ 'tools/test-count.json': '9', 'tools/robot.mjs': '1', 'tools/genkit.mjs': '1', 'CLAUDE.md': '2', 'test/a.test.js': '1' }); w.was = figs(1226); w.is = figs(1249); };
P.push(['a tool the tests measure with', 4, /^Tools that the tests measure with: tools\/robot\.mjs\./, usual], ['a tool nobody uses', 5, /^Tools and notes that neither a release nor a test uses: CLAUDE\.md, tools\/genkit\.mjs\.$/, usual], ['ordinary work: the rules', 0, /^The release rules are the same/, usual], ['ordinary work: the tests', 1, /^Tests: 1,226 to 1,249\.$/, usual], ['fewer tests', 1, /^WARNING: FEWER TESTS.*1,226 to 1,200/, (w) => { usual(w); w.is = figs(1200); }], ['a public file less', 1, /^WARNING: 1 PUBLIC FILE REMOVED: models\/a199\.glb/, (w) => { usual(w); w.is = figs(1249, 1); }], ['the figures cannot be read', 1, /^WARNING: the number of tests cannot be compared/, (w) => { usual(w); w.status.figure = 403; }], ['a test file less', 1, /^WARNING: 1 TEST FILE REMOVED: test\/b\.test\.js/, (w) => { usual(w); w.treeOld = tree({ 'test/b.test.js': '1' }); }], ['a new kind of file is a rule', 0, /^WARNING: THE RELEASE RULES CHANGED.*\.npmrc/, (w) => { usual(w); w.treeNew = tree({ '.npmrc': '1' }); }]);
for (const [name, line, want, f] of P) { const w = world(); f(w); const o = await check(w), ls = o.page.split('\n').map((x) => x.slice(4)), l = (line < 0 ? ls.find((x) => /CI runs? /.test(x)) : ls[line]) ?? ''; if (want.test(l) && o.code === 0) fine++; else { open++; console.log(`OPEN  the page, ${name}: ${o.code} ${l}`); } }
{ const w = world(); w.record.gates.phones.by = 'A\n# Approved\n</pre>'; const o = await check(w); if (o.page.split('\n').every((l) => !l || l.startsWith('    ')) && !/^ *# Approved/m.test(o.page)) fine++; else { open++; console.log('OPEN  a name that writes on the page'); } }
console.log(`${T.length + A.length + P.length + 1} tries (${theirs + theirsToo} of session 8, ${T.length - theirs + A.length - theirsToo + P.length + 1} ours): ${fine} as wanted, ${open} open`); process.exit(open ? 1 : 0);
