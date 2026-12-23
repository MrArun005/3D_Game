import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { blockers, approvalBlockers } from '../tools/release-check.mjs';
import { failed } from '../tools/play-gate.mjs';

const { gates } = JSON.parse(readFileSync('.github/release-gates.json', 'utf8')), sha = 'a'.repeat(40), owner = 'Owner', repo = 'Owner/game';
const good = () => ({
  commit: sha, head: sha, ref: 'refs/heads/main', repo, owner, branches: [{ name: 'main' }],
  place: { can_admins_bypass: false, protection_rules: [{ type: 'required_reviewers', reviewers: [{ type: 'User', reviewer: { login: 'owner' } }] }, { type: 'branch_policy' }] },
  run: { path: '.github/workflows/ci.yml', head_sha: sha, head_branch: 'main', head_repository: { full_name: repo }, status: 'completed', conclusion: 'success' },
  jobs: gates.flatMap((g) => g.jobs).map((name) => ({ name, status: 'completed', conclusion: 'success' })),
  record: { commit: sha, gates: Object.fromEntries(gates.filter((g) => g.person).map((g) => [g.id, { result: 'pass', by: 'A', date: '2026-12-24', what: 'played' }])) },
});
const no = (change) => { const f = good(); change(f); return blockers(f, gates); };

test('a release needs everything, and everything is enough', () => { assert.deepEqual(blockers(good(), gates), []); assert.equal(gates.length, 14); });

test('each mandatory job blocks when missing, failed, skipped, cancelled, pending or doubled', () => {
  for (let i = 0; i < good().jobs.length; i++) {
    for (const c of ['failure', 'skipped', 'cancelled', 'timed_out', 'neutral', 'action_required', 'stale', null, undefined]) assert.ok(no((f) => { f.jobs[i].conclusion = c; }).length, `${i} ${c}`);
    assert.ok(no((f) => { f.jobs[i].status = 'in_progress'; }).length); assert.ok(no((f) => f.jobs.splice(i, 1)).length); assert.ok(no((f) => f.jobs.push({ ...f.jobs[i] })).length);
  }
});
test('what cannot be read blocks', () => {
  for (const k of ['commit', 'head', 'ref', 'repo', 'owner', 'branches', 'place', 'run', 'jobs', 'record']) { assert.ok(no((f) => { f[k] = null; }).length, k); assert.ok(no((f) => { delete f[k]; }).length, k); }
  assert.ok(blockers({}, gates).length); assert.ok(blockers(good(), null).length); assert.ok(blockers(good(), gates.slice(1)).length);
});
test('another commit, branch, workflow or repository blocks', () => {
  const b = 'b'.repeat(40);
  for (const c of [(f) => { f.run.head_sha = b; }, (f) => { f.head = b; }, (f) => { f.record.commit = b; }, (f) => { f.commit = f.commit.slice(0, 7); }, (f) => { f.run.head_branch = 'x'; }, (f) => { f.run.path = '.github/workflows/x.yml'; }, (f) => { f.run.head_repository.full_name = 'x/y'; }, (f) => { f.ref = 'refs/heads/x'; }, (f) => { f.run.conclusion = 'failure'; }, (f) => { f.run.status = 'queued'; }]) assert.ok(no(c).length, String(c));
});
test("without the owner's settings nothing goes out", () => {
  const R = (f) => f.place.protection_rules[0].reviewers;
  for (const c of [(f) => { f.place.protection_rules = []; }, (f) => { R(f).length = 0; }, (f) => { R(f)[0].reviewer.login = 'x'; }, (f) => R(f).push({ reviewer: { login: 'x' } }), (f) => { f.place.can_admins_bypass = true; }, (f) => { delete f.place.can_admins_bypass; }, (f) => { f.branches = [{ name: '*' }]; }, (f) => f.branches.push({ name: 'x' })]) assert.ok(no(c).length, String(c));
});
test('a person must sign for each gate that needs one', () => {
  for (const g of gates.filter((x) => x.person)) for (const k of ['result', 'by', 'date', 'what']) assert.ok(no((f) => { delete f.record.gates[g.id][k]; }).length, g.id + k);
});
test('only the owner approves, in this run and for this place', () => {
  const a = (state, login, name = 'github-pages') => ({ state, user: { login }, environments: [{ name }] });
  assert.deepEqual(approvalBlockers([a('approved', 'owner')], owner), []);
  for (const l of [null, {}, [], [a('approved', 'x')], [a('approved', 'owner', 'x')], [a('rejected', 'owner')], [a('approved', 'owner'), a('rejected', 'x')], [a('approved')]]) assert.ok(approvalBlockers(l, owner).length, JSON.stringify(l));
  assert.ok(approvalBlockers([a('approved', undefined)], undefined).length);
});
test('the workflows: one door, by hand, after the check and the approval', () => {
  const dir = '.github/workflows/', all = Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(dir + f, 'utf8').replace(/^\s*#.*$/gm, '')]));
  for (const [f, t] of Object.entries(all)) if (f !== 'release.yml') assert.doesNotMatch(t, /deploy-pages|pages: *write|contents: *write|write-all|wrangler|vercel|secrets\./, f);
  const r = all['release.yml'];
  assert.match(r, /^on:\n {2}workflow_dispatch:/m); assert.doesNotMatch(r, /^ {2}(push|schedule|pull_request|workflow_run|repository_dispatch|workflow_call):/m);
  assert.doesNotMatch(Object.values(all).join('\n'), /continue-on-error|always\(\)|failure\(\)|\|\| *true/);
  assert.ok(r.indexOf('release-check.mjs before') < r.indexOf('upload-pages-artifact')); assert.match(r, /needs: check/); assert.match(r, /name: github-pages/);
  assert.ok(r.indexOf('release-check.mjs approved') > 0 && r.indexOf('release-check.mjs approved') < r.indexOf('deploy-pages@'));
});
test('the play gate fails when any of its checks failed or never ran', () => {
  const ok = { booted: true, frames: true, drawn: true, picture: true, drives: true, traffic: true, noErrors: true };
  assert.deepEqual(failed({ ...ok, drives: false, backend: true }, 'webgpu'), []); assert.deepEqual(failed(ok, 'webgpu'), ['backend']); assert.deepEqual(failed({ ...ok, backend: true, picture: false }, 'webgpu'), ['picture']);
  assert.deepEqual(failed(ok), []); assert.equal(failed(undefined).length, 7);
  for (const k of Object.keys(ok)) { assert.deepEqual(failed({ ...ok, [k]: false }), [k]); const { [k]: _, ...less } = ok; assert.deepEqual(failed(less), [k]); }
});
