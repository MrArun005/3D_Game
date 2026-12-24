import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { blockers, approvalBlockers, workflowProblems, signed, print, rulesSay, workSay, isRule, kindOf, toolsOf, reach, codeOf, FIGURES, gapsSay, GATES, PRINTS } from '../tools/release-check.mjs';
import { failed, missing, LOST } from '../tools/play-gate.mjs';
import { buildProblems, listOf, named, LEFT_OUT } from '../tools/build-check.mjs';
import { testProblems, partOf, hollow, COUNT } from '../tools/ci.mjs';

const { gates } = JSON.parse(readFileSync('.github/release-gates.json', 'utf8')), sha = 'a'.repeat(40), owner = 'MrArun005', repo = 'MrArun005/game';
const DIR = '.github/workflows/', files = Object.fromEntries(readdirSync(DIR).map((f) => [f, readFileSync(DIR + f, 'utf8')]));
const ciRun = () => ({ path: '.github/workflows/ci.yml', head_sha: sha, head_branch: 'main', head_repository: { full_name: repo }, status: 'completed', conclusion: 'success', run_attempt: 1, head_commit: { timestamp: '2026-12-01T10:00:00Z' } });
const good = () => ({
  attempt: '1', workflows: { ...files }, runs: [{ id: 7, ...ciRun() }], commit: sha, head: sha, ref: 'refs/heads/main', repo, owner, branches: [{ name: 'main' }],
  place: { can_admins_bypass: false, protection_rules: [{ type: 'required_reviewers', reviewers: [{ type: 'User', reviewer: { login: 'mrarun005' } }] }, { type: 'branch_policy' }] },
  run: ciRun(),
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
  for (const k of ['commit', 'head', 'ref', 'repo', 'owner', 'branches', 'place', 'run', 'jobs', 'record', 'runs', 'workflows', 'attempt']) { assert.ok(no((f) => { f[k] = null; }).length, k); assert.ok(no((f) => { delete f[k]; }).length, k); }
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
  assert.deepEqual(approvalBlockers([a('approved', 'mrarun005')], owner), []);
  for (const l of [null, {}, [], [a('approved', 'x')], [a('approved', 'mrarun005', 'x')], [a('rejected', 'mrarun005')], [a('approved', 'mrarun005'), a('rejected', 'x')], [a('approved')]]) assert.ok(approvalBlockers(l, owner).length, JSON.stringify(l));
  assert.ok(approvalBlockers([a('approved', undefined)], undefined).length);
});
test('the workflows: one door, by hand, after the check and the approval', () => {
  const dir = '.github/workflows/', all = Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(dir + f, 'utf8').replace(/^\s*#.*$/gm, '')]));
  for (const [f, t] of Object.entries(all)) if (f !== 'release.yml') assert.doesNotMatch(t, /deploy-pages|pages: *write|contents: *write|write-all|wrangler|vercel|secrets\./, f);
  const r = all['release.yml'];
  assert.match(r, /^on:\n {2}workflow_dispatch:/m); assert.doesNotMatch(r, /^ {2}(push|schedule|pull_request|workflow_run|repository_dispatch|workflow_call):/m);
  assert.doesNotMatch(Object.values(all).join('\n'), /continue-on-error|always\(\)|failure\(\)|\|\| *true/);
  assert.ok(r.indexOf('release-check.mjs before') < r.indexOf('name: github-pages, path')); assert.match(r, /needs: check/); assert.match(r, /name: github-pages/);
  assert.match(r, /release-check\.mjs approved\n {8}env:\n {10}GH_TOKEN: .*\n {10}COMMIT: .*\n {10}CI_RUN: .*\n {6}- id: deployment\n {8}uses: actions\/deploy-pages@/, 'the last thing before publishing');
});
test('the play gate fails when any of its checks failed or never ran', () => {
  const ok = { booted: true, frames: true, drawn: true, picture: true, drives: true, traffic: true, files: true, noErrors: true };
  assert.deepEqual(failed({ ...ok, drives: false, backend: true }, 'webgpu'), []); assert.deepEqual(failed(ok, 'webgpu'), ['backend']); assert.deepEqual(failed({ ...ok, backend: true, picture: false }, 'webgpu'), ['picture']);
  assert.deepEqual(failed(ok), []); assert.equal(failed(undefined).length, 8);
  for (const k of Object.keys(ok)) { assert.deepEqual(failed({ ...ok, [k]: false }), [k]); const { [k]: _, ...less } = ok; assert.deepEqual(failed(less), [k]); }
});

test('the list of gates is held in the code too: any change to it blocks', () => {
  const bend = (f) => { const l = structuredClone(gates); return blockers(good(), f(l) ?? l); };
  for (const f of [() => [], (l) => l.slice(0, 13), (l) => [...l, l[0]], (l) => l.reverse(), (l) => l.map((g) => ({ id: g.id, approval: true })), (l) => l.map((g) => ({ ...g, person: undefined })), (l) => l.map((g) => ({ ...g, jobs: ['build'] })),
    (l) => { l[0].jobs = []; }, (l) => { l[0].jobs = ['tests-0']; }, (l) => { l[0].id = 'x'; }, (l) => { delete l[6].person; }, (l) => { l[1].approval = true; }, (l) => { l[2] = null; }]) assert.ok(bend(f).length, String(f));
  assert.deepEqual(GATES.map((g) => [g.id, g.jobs.join(' '), g.person ? 'person' : g.approval ? 'owner' : ''].join('|')), ['tests|tests-0 tests-1 tests-2|', 'build|build|', 'performance|performance|person', 'pictures|pictures|', 'backends|play-webgl play-webgpu|', 'browsers|browsers|person', 'phones||person', 'defects|defects|person', 'missions|missions|', 'saves|saves|', 'memory|memory|', 'licences|licences|person', 'play||person', 'approval||owner'], 'the owner\'s fourteen, written out here a third time');
  assert.ok(no((f) => { f.owner = 'x'; f.repo = 'x/game'; f.run.head_repository.full_name = 'x/game'; f.place.protection_rules[0].reviewers[0].reviewer.login = 'x'; }).length, 'another owner');
});
test('the first answer of CI counts: red, stopped, unfinished or repeated is not undone by a green run', () => {
  for (const c of ['failure', 'cancelled', 'timed_out', 'skipped', 'neutral', 'startup_failure', null]) for (const at of [0, 1]) assert.ok(no((f) => f.runs.splice(at, 0, { ...ciRun(), id: 8, conclusion: c })).length, `${c} ${at}`);
  for (const f of [(f) => { f.run.run_attempt = 2; }, (f) => { delete f.run.run_attempt; }, (f) => { f.runs[0].run_attempt = 3; }, (f) => { f.runs = []; }, (f) => { f.runs.push({ ...ciRun(), status: 'in_progress' }); }, (f) => f.runs.push(null), (f) => { f.runs[0].head_sha = 'b'.repeat(40); }, (f) => f.runs.push({ ...ciRun(), head_branch: 'review/x', conclusion: 'failure' }), (f) => { f.attempt = '2'; }]) assert.ok(no(f).length, String(f));
  assert.deepEqual(no((f) => f.runs.push({ ...ciRun(), id: 9 })), [], 'two green runs are two green runs');
});
test('a changed workflow is seen, by its fingerprint and by what it says', () => {
  assert.deepEqual(workflowProblems(files), []); for (const f of Object.keys(PRINTS)) assert.equal(print(files[f]), PRINTS[f], f);
  assert.ok(workflowProblems(null).length); assert.ok(workflowProblems({ 'ci.yml': files['ci.yml'] }).length); assert.ok(workflowProblems({ ...files, 'pages.yml': 'x' }).length); assert.ok(workflowProblems({ ...files, 'ci.yml': files['ci.yml'] + '\n' }).length);
  const swap = (f, a, b) => { assert.ok(files[f].includes(a), a); return { ...files, [f]: files[f].replace(a, b) }; };
  const bad = [swap('ci.yml', 'node tools/ci.mjs play\n', 'echo ok\n'), swap('ci.yml', 'tools/ci.mjs build', 'tools/ci.mjs build || true'), swap('ci.yml', '    name: build\n', '    name: build\n    if: false\n'), swap('ci.yml', '    name: build\n', '    name: build\n    "if": ${{ false }}\n'),
    swap('ci.yml', '    name: build\n', '    name: build\n    continue-on-error: true\n'), swap('ci.yml', '  play-webgpu:\n', '  play-other:\n'), { ...files, 'ci.yml': files['ci.yml'].slice(0, files['ci.yml'].indexOf('  play-webgpu:')) }, swap('ci.yml', '@11d5960a326750d5838078e36cf38b85af677262', '@v4'), swap('ci.yml', 'actions/setup-node@', 'other/setup-node@'),
    swap('release.yml', 'release-check.mjs before', 'release-check.mjs before; echo done'), swap('release.yml', '- run: node tools/release-check.mjs before', '- if: ${{ false }}\n        run: node tools/release-check.mjs before'), swap('release.yml', '      - run: node tools/release-check.mjs approved\n', ''), swap('release.yml', '    needs: check\n', '    needs: check\n    if: always()\n')];
  bad.forEach((f, i) => assert.ok(workflowProblems(f, null).length, `without the fingerprint, no. ${i}`));
});
test('a signature is a name, a day and words', () => {
  const e = { result: 'pass', by: 'A', date: '2026-12-24', what: 'played' }, now = Date.parse('2026-12-24T12:00:00Z'); assert.ok(signed(e, now));
  for (const k of ['by', 'what', 'date']) for (const v of ['', ' ', '\t\n', '\u200b', '\u00a0', '-', null, undefined, true, 1, {}, ['A']]) assert.ok(!signed({ ...e, [k]: v }, now), `${k} ${JSON.stringify(v)}`);
  for (const d of ['2026-02-30', '2026-13-01', '24.12.2026', '2027-01-01']) assert.ok(!signed({ ...e, date: d }, now), d);
  for (const r of ['PASS', 'fail', '', true, undefined]) assert.ok(!signed({ ...e, result: r }, now)); assert.ok(!signed(null, now));
  const made = Date.parse('2026-12-24T08:00:00Z'); assert.ok(signed(e, now, made)); assert.ok(!signed({ ...e, date: '2020-01-01' }, now, made), 'before the commit');
  assert.ok(no((f) => { f.record.gates.phones.date = '2020-01-01'; }).length); assert.ok(no((f) => { delete f.run.head_commit; }).length);
});
test('skipped, put off, stopped or vanished tests are not passed tests', () => {
  const said = (o = {}, ...off) => [...off, { counts: { tests: 100, passed: 100, failed: 0, cancelled: 0, skipped: 0, todo: 0, ...o } }].map((l) => JSON.stringify(l)).join('\n') + '\n';
  assert.deepEqual(testProblems(said(), 100), []);
  for (const o of [{ skipped: 1, passed: 99 }, { todo: 1, passed: 99 }, { cancelled: 1 }, { failed: 1 }, { tests: 99, passed: 99 }, { tests: 101, passed: 101 }, { passed: 99 }, { skipped: undefined }]) assert.ok(testProblems(said(o), 100).length, JSON.stringify(o));
  assert.ok(testProblems(said({}, { off: 'skipped', name: 'g' }), 100).length); for (const t of ['', '{', '{}', '{"off":"only"}']) assert.ok(testProblems(t, 100).length, t);
  for (const f of [undefined, 0, NaN]) assert.ok(testProblems(said(), f).length);
  assert.equal(COUNT[3].reduce((a, b) => a + b), COUNT[1][0]); assert.ok(COUNT[3].every((n) => n > 200));
  const T = 'te' + 'st'; for (const [t, n] of [["('an idea');", 1], ["('an idea', { timeout: 5 })", 1], ['("it\\"s", )', 1], ["('real', () => {})", 0], ["('real', { timeout: 5 }, () => {})", 0], ["X; assert.ok(/a/.test('abc'))", 0]]) assert.equal(hollow(T + t).length, n, t);
  for (const f of readdirSync('test').filter((x) => x.endsWith('.test.js'))) assert.ok([0, 1, 2].includes(partOf(f, 3)));
});
test('node itself tells of every way to switch a test off', () => {
  const dir = mkdtempSync(join(tmpdir(), 'off-')), one = (code) => { writeFileSync(join(dir, 'a.test.js'), "import { test, describe, it } from 'node:test';\n" + code);
    const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; return spawnSync(process.execPath, ['--test', '--test-reporter=' + resolve('tools/test-events.mjs'), join(dir, 'a.test.js')], { encoding: 'utf8', env }).stdout; };
  assert.deepEqual(testProblems(one("describe('g', () => { it('a', () => {}); describe('in', () => { it('b', () => {}); }); }); test('c', async (t) => { await t.test('d', () => {}); });"), 4), []);
  for (const [code, n] of [["describe.skip('g', () => { it('a', () => { throw 1; }); }); it('b', () => {});", 1], ["describe('g', { skip: 'why' }, () => { it('a', () => {}); }); it('b', () => {});", 1], ["describe.todo('g'); it('b', () => {});", 1], ["describe('g', () => {}); it('b', () => {});", 1], ["test.skip('a', () => {});", 1], ["test.todo('a');", 1], ["test('a', (t) => t.skip());", 1], ["test('a', async (t) => { await t.test('b', { skip: true }, () => {}); });", 2], ["test.only('a', () => {}); test('b', () => {});", 2], ["describe.only('g', () => { it('a', () => {}); });", 1], ['', 1]])
    assert.ok(testProblems(one(code), n).some((l) => !/tests ran/.test(l)), code || 'an empty file');
  rmSync(dir, { recursive: true, force: true });
});
test('the play gate knows a lost model, and that every listed file is there', () => {
  assert.deepEqual(missing(['public']), []); assert.ok(missing(['test']).length); assert.ok(missing([]).length);
  for (const t of ['catalogue: no asset named props/bin', 'catalogue unavailable: x', 'asset props/bin Unexpected end of JSON input', 'texture /a.png failed', 'street people fetch', 'kit building commercial a x', 'district not loaded, staying on the grid: x', 'vendor car q (k) failed: x']) assert.match(t, LOST);
  for (const t of ['[lag] 94.8s frame 10: 7619.6 ms, 3 asset fetches in flight', 'No available adapters.', '[.WebGL-0x1]GL Driver Message: GPU stall due to ReadPixels', 'THREE.KTX2Loader: Multiple active KTX2 loaders may cause performance issues.']) assert.doesNotMatch(t, LOST);
});
test('a build is whole: nothing missing, changed or extra', () => {
  const dir = mkdtempSync(join(tmpdir(), 'build-')), list = join(dir, 'list.txt'), pub = join(dir, 'public'), made = join(dir, 'dist'), put = (r, f, t) => { mkdirSync(dirname(join(r, f)), { recursive: true }); writeFileSync(join(r, f), t); };
  const cell = 'x'.repeat(50), bin = createHash('sha256').update(cell).digest('hex').slice(0, 20) + '.bin';
  const make = () => { rmSync(dir, { recursive: true, force: true }); for (let i = 0; i < 100; i++) for (const r of [pub, made]) put(r, `models/a${i}.glb`, 'm' + i); put(pub, 'models/metro/train_ride.glb', 'x'); put(pub, '_headers', 'x'); writeFileSync(list, listOf(pub));
    put(made, 'index.html', '<script src="./assets/index-AAAAAAAA.js">'); put(made, 'assets/index-AAAAAAAA.js', 'import("./kit-BBBBBBB_.js")'); put(made, 'assets/kit-BBBBBBB_.js', 'kit'); put(made, 'city/' + bin, cell); put(made, 'city/index.json', JSON.stringify({ '1,1': bin })); put(made, '.nojekyll', '');
    put(made, 'offline.json', JSON.stringify({ bytes: 3, files: ['/assets/kit-BBBBBBB_.js'] })); };
  make(); assert.deepEqual(buildProblems([made], pub, list), []); assert.equal(Object.keys(LEFT_OUT).length, 6);
  rmSync(join(made, 'models/a7.glb')); rmSync(join(pub, 'models/a7.glb')); assert.match(buildProblems([made], pub, list).join(), /a7\.glb/, 'gone from both'); assert.ok(buildProblems([made], pub, join(dir, 'none')).length, 'no list');
  make(); for (const r of [pub, made]) put(r, 'models/a7.glb', 'mX'); assert.match(buildProblems([made], pub, list).join(), /a7\.glb/, 'changed in both, the same size');
  make(); put(pub, 'models/metro/new.glb', 'x'); assert.ok(buildProblems([made], pub, list).length, 'a new file next to those left out');
  assert.equal(readFileSync('tools/public-files.txt', 'utf8'), listOf(), 'after a change in public/: node tools/build-check.mjs --list'); assert.deepEqual(named(), [], 'the game names a file that nobody has');
  for (const f of ['models/a7.glb', 'index.html', 'assets/index-AAAAAAAA.js', 'assets/kit-BBBBBBB_.js', 'city/' + bin, 'city/index.json', '.nojekyll', 'offline.json']) { make(); rmSync(join(made, f)); assert.ok(buildProblems([made], pub, list).length, 'gone: ' + f); }
  for (const [f, t] of [['models/a7.glb', 'mX'], ['models/a7.glb', ''], ['assets/kit-BBBBBBB_.js', 'k'], ['city/' + bin, 'y'], ['city/index.json', '{}'], ['offline.json', '{}'], ['index.html', ''], ['models/metro/train_ride.glb', 'x'], ['notes.txt', 'x']]) { make(); put(made, f, t); assert.ok(buildProblems([made], pub, list).length, `${f} = "${t}"`); }
  assert.ok(buildProblems([join(dir, 'none')], pub, list).length); assert.ok(buildProblems([], pub, list).length); assert.ok(buildProblems([made], join(dir, 'none'), list).length); rmSync(dir, { recursive: true, force: true });
});
test('what the owner reads first: whether the rules changed, and whether a run was deleted', () => {
  const a = 'a'.repeat(40), t = (o = {}) => ({ truncated: false, tree: Object.entries({ '.github/workflows/ci.yml': '1', 'tools/ci.mjs': '2', 'src/main.js': '3', ...o }).map(([path, sha]) => ({ path, sha, type: 'blob' })) });
  assert.match(rulesSay(a, t(), t({ 'src/main.js': '9' })), /^The release rules are the same/);
  for (const [o, f] of [[{ 'tools/ci.mjs': '9' }, 'tools/ci.mjs'], [{ '.github/workflows/x.yml': '9' }, 'x.yml'], [{ 'tools/release-check.mjs': '9' }, 'release-check'], [{ 'vite.config.mjs': '9' }, 'vite'], ...['.npmrc', '.env', '.env.production', 'postcss.config.js', 'index.html', 'tools/browser/x.js', 'something/new', 'test/releaseCheck.test.js', 'docs/RELEASE.md'].map((f) => [{ [f]: '9' }, f])]) { const l = rulesSay(a, t(), t(o)); assert.match(l, /^WARNING: THE RELEASE RULES CHANGED/); assert.ok(l.includes(f)); }
  assert.match(rulesSay(a, t({ 'tools/ci.mjs': '9' }), { truncated: false, tree: t().tree.slice(0, 1) }), /tools\/ci\.mjs/, 'taken away');
  assert.match(rulesSay(a, t(), t({ 'test/a.test.js': '9', 'test/b.test.js': '9', 'docs/x.md': '9' })), /^The release rules are the same .*\.$/);  assert.match(rulesSay(a, t(), t({ 'tools/public-files.txt': '9', 'tools/test-count.json': '9', 'tools/robot.mjs': '9', 'CLAUDE.md': '9' })), /^The release rules are the same/, 'ordinary work is no change of the rules');
  assert.match(rulesSay(null), /^THE RELEASE RULES ARE NEW/); for (const [x, y, z] of [[undefined], [a, null, t()], [a, t(), null], [a, { ...t(), truncated: true }, t()], [a, t(), { truncated: false, tree: [] }]]) assert.match(rulesSay(x, y, z), /Treat them as CHANGED/);
  const n = (...l) => l.map((run_number) => ({ run_number })); assert.match(gapsSay(n(7, 6, 5)), /^No CI run is missing/); assert.match(gapsSay(n(9, 7, 6)), /^WARNING: CI run 8 no longer/); for (const x of [null, [], {}]) assert.match(gapsSay(x), /cannot be told/);
});
test('ordinary work is told quietly, and loudly when something became less', () => {
  const a = 'a'.repeat(40), t = (o = {}) => ({ truncated: false, tree: Object.entries({ 'tools/ci.mjs': '2', 'test/x.test.js': '1', ...o }).filter(([, sha]) => sha).map(([path, sha]) => ({ path, sha, type: 'blob' })) });
  const tests = (n) => JSON.stringify({ 1: [n], 3: [n - 9, 4, 5] }), files = (o = {}) => Object.entries({ ...Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`models/a${i}.glb`, '0'])), ...o }).filter(([, v]) => v).map(([f, v]) => `${v.repeat(64)} 5 ${f}`).join('\n') + '\n';
  const was = { tests: tests(1226), files: files() }, say = (is = {}, now = t(), old = was) => workSay(a, t(), now, old, { ...was, ...is }), loud = (l) => l.filter((x) => x.startsWith('WARNING'));
  assert.deepEqual(say(), ['Tests: 1,226, as many as before.', 'Public files: the same.']); assert.deepEqual(workSay(null), []);
  const l = say({ tests: tests(1249), files: files({ 'new.glb': '1', 'models/a3.glb': '2' }) }, t({ 'test/x.test.js': '2', 'test/y.test.js': '1', 'tools/robot.mjs': '1', 'tools/new.mjs': '1', 'tools/genkit.mjs': '1', 'CLAUDE.md': '1' }));
  assert.deepEqual(l, ['CHECKS CHANGED: these tools decide whether tests pass: tools/new.mjs, tools/robot.mjs. Ask what changed in them.', 'Tests: 1,226 to 1,249.', 'Public files: 1 added (new.glb), 1 changed (models/a3.glb).', '2 test files added or changed.', 'Tools and notes that nothing here uses: CLAUDE.md, tools/genkit.mjs.']);
  assert.match(say({ tests: tests(1225) })[0], /^WARNING: FEWER TESTS .* 1,226 to 1,225/); assert.match(say({ files: files({ 'models/a3.glb': '', 'new.glb': '1' }) })[0], /^WARNING: 1 PUBLIC FILE REMOVED: models\/a3\.glb\./); assert.match(say({}, t({ 'test/x.test.js': '' }))[0], /^WARNING: 1 TEST FILE REMOVED: test\/x\.test\.js/);
  for (const bad of [null, '', '{}', '{"1":[1249],"3":[1,2,3]}', '{"1":["9"],"3":[3,3,3]}', '{"1":[-3],"3":[-1,-1,-1]}']) { assert.equal(loud(say({ tests: bad })).length, 1, bad); assert.equal(loud(say({}, t(), { ...was, tests: bad })).length, 1, bad); }
  for (const bad of [null, '', '5 a.glb', files() + 'x\n', files().slice(0, 400)]) assert.equal(loud(say({ files: bad })).length, 1);
  assert.equal(loud(workSay(undefined, null, null, null, null)).length, 3); assert.equal(loud(say({}, { truncated: true, tree: [] })).length, 1);
});
test('a tool is quiet only when it is shown to be used by nothing', () => {
  const now = toolsOf(resolve('.')), of = (k) => [...now[k]].filter((f) => f.startsWith('tools/'));
  for (const f of ['tools/ci.mjs', 'tools/release-check.mjs', 'tools/play-gate.mjs', 'tools/test-events.mjs', 'tools/bake-city.mjs', 'tools/preview-guard.mjs', 'tools/avatar/avatar.mjs', 'tools/browser/package-lock.json', 'vite.config.js', 'package.json', '.npmrc', 'index.html']) assert.ok(isRule(f), f);
  for (const f of ['tools/inspect-world.mjs', 'tools/sim/city.mjs', 'tools/robot.mjs', 'tools/lib/mesh.mjs', 'tools/nobody-knows-it.mjs']) assert.equal(kindOf(f), 'check', f);
  assert.equal(kindOf('tools/genkit.mjs'), 'aside'); assert.ok(of('idle').length > 20 && of('tests').length > 15); assert.ok(Object.values(FIGURES).every((f) => existsSync(f)));
  assert.equal(toolsOf(join(tmpdir(), 'nothing-here')), null); assert.equal(kindOf('tools/genkit.mjs', null), 'rule', 'unreadable: nothing is quiet');
  // one hidden change in the tool that places the traffic lights for inspect.test.js (session 8) is named right under the rules
  const t = (x) => ({ truncated: false, tree: Object.entries({ 'tools/ci.mjs': '1', 'tools/inspect-world.mjs': x, 'src/world/districtWorld.js': x }).map(([path, sha]) => ({ path, sha, type: 'blob' })) });
  assert.match(workSay('a'.repeat(40), t('1'), t('2'), null, null)[0], /^CHECKS CHANGED: .*tools\/inspect-world\.mjs/);
});
test('a comment before an import, or around it, hides nothing, and a shell script is never quiet', () => {
  const d = mkdtempSync(join(tmpdir(), 'reach-')), put = (f, t) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); };
  const ways = { a: "/* note */ import '../tools/a.mjs';", b: "/* one\n * two */ await import('../tools/b.mjs');", c: "import /* why */ '../tools/c.mjs';", d: "const n = 1\n * (await import('../tools/d.mjs')).default;", e: "import x /* a */ from /* b */ '../tools/e.mjs';", f: "/* */ run('tools/f.mjs');", g: "run('tools/run.sh');" };
  for (const [k, t] of Object.entries(ways)) { put(`test/${k}.test.js`, t); put(`tools/${k}.mjs`, ''); } put('tools/run.sh', 'node tools/h.mjs\n'); put('tools/h.mjs', ''); put('tools/quiet.mjs', '');
  try {
    const seen = reach(Object.keys(ways).map((k) => `test/${k}.test.js`), d); assert.deepEqual([...'abcdefh'].filter((k) => !seen.has(`tools/${k}.mjs`) && k !== 'g'), []); assert.ok(seen.has('tools/run.sh') && !seen.has('tools/quiet.mjs'));
    put('x.js', '/* a */ one(); // b\n  // tools/no.mjs\n/* c\n * d */\n two();'); assert.equal(codeOf('x.js', d).replace(/\s+/g, ' ').trim(), 'one(); // b two();');
  } finally { rmSync(d, { recursive: true }); }
  assert.equal(kindOf('tools/humans/textures.sh'), 'check'); assert.equal(kindOf('tools/any.sh'), 'check');
});
/* Read and found harmless. play-gate: the browser's own package. The next four: `src/` + a name, for the game's modules. tokyo: a module of src/ as text for a second node.
   Names: kit-assets asks only whether a generator is there (one that is gone is loud), robbery reads two files of src/. */
const KNOWN = { imports: ['test/tokyo.test.js', 'tools/play-gate.mjs', 'tools/robot.mjs', 'tools/sense/play.mjs', 'tools/sim/city.mjs', 'tools/sim/police.mjs'], names: ['test/kit-assets.test.js', 'test/robbery.test.js'] };
test('nothing is connected in a way that could not be followed', () => {
  const now = toolsOf(resolve('.')), js = (l) => [...l].filter((f) => /\.[cm]?js$/.test(f) && f !== 'test/releaseCheck.test.js'), scripts = Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).scripts), hits = (l, re) => js(l).filter((f) => re.test(codeOf(f, '.')));
  assert.deepEqual(scripts.filter((k) => /^(pre|post)|^(install|prepare)/.test(k) && k !== 'preview'), [], 'npm would run these by itself');
  assert.deepEqual(readdirSync('.').filter((f) => /config|^\..*rc|^\.env/.test(f)), ['vite.config.js'], 'a settings file more');
  assert.deepEqual([...readFileSync('index.html', 'utf8').matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]), ['/src/main.js']);
  assert.deepEqual([...new Set(js(now.release).filter((f) => f.startsWith('src/')).flatMap((f) => [...codeOf(f, '.').matchAll(/['"`]([^'"`\s]*tools\/[^'"`\s]+)['"`]/g)].map((m) => `${f} ${m[1]}`)))].sort(), ['src/game/character.js ../../tools/avatar/avatar.mjs', 'src/game/character.js ../../tools/avatar/shapes.mjs'], 'the game takes nothing more from tools/');
  const both = [...now.release, ...now.tests].filter((f) => !f.startsWith('src/')); assert.deepEqual(hits(both, /\brequire\(|createRequire/), []);
  assert.deepEqual([...new Set(hits(both, /\bimport\(\s*(?!['"][^'"]*['"]\s*\)|\))/))].sort(), KNOWN.imports, 'import() of a name that is not written out');
  assert.deepEqual([...new Set(hits(both, /\+\s*['"`][^'"`\n]*\.[cm]?js['"`]|\$\{[^}\n]*\}[\w./-]*\.[cm]?js\b/))].sort(), KNOWN.names, 'a script name put together from pieces');
});
