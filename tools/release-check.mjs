// May this exact commit be published? Anything missing, failed, skipped, cancelled, pending or unreadable is a no. There is no override.
//   node tools/release-check.mjs before      before the owner is asked: settings, CI run, every gate, the people's record
//   node tools/release-check.mjs approved    in the deploy job, right before publishing: all of that again, and the owner, nobody else, approved this very run
// Reads GitHub through GH_TOKEN; writes nothing. Test: test/releaseCheck.test.js. How to release: docs/RELEASE.md
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const CI = '.github/workflows/ci.yml', PLACE = 'github-pages', RECORDS = 'release-records', OWNER = 'MrArun005';
const P = { person: true };
/** The owner's fourteen gates, held here as well: .github/release-gates.json must say exactly this, so emptying or bending the list blocks. */
export const GATES = [
  ['tests', ['tests-0', 'tests-1', 'tests-2']], ['build', ['build']], ['performance', ['performance'], P], ['pictures', ['pictures']], ['backends', ['play-webgl', 'play-webgpu']],
  ['browsers', ['browsers'], P], ['phones', [], P], ['defects', ['defects'], P], ['missions', ['missions']], ['saves', ['saves']], ['memory', ['memory']], ['licences', ['licences'], P],
  ['play', [], P], ['approval', [], { approval: true }],
].map(([id, jobs, who = {}]) => ({ id, jobs, person: false, approval: false, ...who }));
/** The two workflow files as they were read and agreed: sha256 of the file. Changing one means changing this line too, where the owner sees it. */
export const PRINTS = {
  'ci.yml': 'b6ebf08219a00a4210c8bb030021b329581872cb70f706ccc4bf975a092bf4da',
  'release.yml': 'f5bb59a40c3a62e6a1f623729128ab0ed5df6223c9c4bd08949fa45962ba0d10',
};
export const print = (text) => createHash('sha256').update(text ?? '').digest('hex');
const INSTALL = ['npm ci --ignore-scripts --prefix tools/browser', 'node tools/browser/node_modules/playwright/cli.js install --with-deps chromium'];
const MEANT = {
  'ci.yml': { jobs: ['tests', 'build', 'play-webgl', 'play-webgpu'], runs: ['npm ci', 'node tools/ci.mjs tests ${{ matrix.part }} 3', 'npm ci', 'node tools/ci.mjs build', ...INSTALL, 'node tools/ci.mjs play', ...INSTALL, 'node tools/ci.mjs play-webgpu'] },
  'release.yml': { jobs: ['check', 'deploy'], runs: ['node tools/release-check.mjs before', 'tar --dereference --hard-dereference --directory dist -cf "$RUNNER_TEMP/artifact.tar" --exclude=.git --exclude=.github .', 'node tools/release-check.mjs approved'] },
};
/** What is wrong with the workflow files ({ name: text }). The fingerprint is the check, and it sees every change. The rest is
 * kept for accidents only: it says in words what changed, and still speaks up when the fingerprint was renewed without looking. It reads text, not YAML, and is no lock. */
export function workflowProblems(files, prints = PRINTS) {
  const no = [];
  for (const n of Object.keys(files ?? {})) if (!MEANT[n]) no.push(`an unknown workflow ${n}`);
  for (const [n, want] of Object.entries(MEANT)) {
    const raw = files?.[n];
    if (typeof raw !== 'string') { no.push(`the workflow ${n} is missing`); continue; }
    if (prints && print(raw) !== prints[n]) no.push(`${n} is not the file whose fingerprint is held here`);
    const t = raw.replace(/^\s*#.*$/gm, ''), at = t.search(/^jobs:\s*$/m), jobs = at < 0 ? [] : [...t.slice(at).matchAll(/^ {2}(\S[^:]*):/gm)].map((m) => m[1]);
    if (jobs.join() !== want.jobs.join()) no.push(`${n}: its jobs are not ${want.jobs.join(', ')}`);
    if ([...t.matchAll(/\brun["']?\s*:[ \t]*(.*)$/gm)].map((m) => m[1].trim()).join('\n') !== want.runs.join('\n')) no.push(`${n}: its commands are not the agreed ones`);
    if (/\bif["']?\s*:|continue-on-error|always\(|failure\(|cancelled\(|fail-fast:\s*true/.test(t)) no.push(`${n}: a condition, or an error that is allowed`);
    for (const m of t.matchAll(/\buses["']?\s*:[ \t]*(.*)$/gm)) if (!/^actions\/[\w-]+@[0-9a-f]{40}( +#.*)?$/.test(m[1].trim())) no.push(`${n}: ${m[1].trim()} is not held to a full commit id`);
  }
  return no;
}
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a !== '' && a.toLowerCase() === b.toLowerCase();

/** Two figures that move with ordinary work. The owner reads how they moved (workSay), not that a rule changed. */
export const FIGURES = { tests: 'tools/test-count.json', files: 'tools/public-files.txt' };
const GUARDS = /^(test\/(releaseCheck|previewGuard)\.test\.js|docs\/RELEASE\.md)$/;
/** Every file reached from `todo`: by import, require, new URL, a page's src, the npm scripts that run by themselves, and in anything but the game's own code by a path that is written out. test/releaseCheck.test.js forbids the ways that cannot be followed. */
export function reach(todo, root) {
  const seen = new Set(); todo = [...todo];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f) || !/\.\w+$/.test(f) || /^(public|node_modules|\.\.)\/|node_modules/.test(f) || !existsSync(join(root, f))) continue;
    seen.add(f); if (!/\.([cm]?[jt]s|html|ya?ml|json|sh)$/.test(f)) continue;
    const text = codeOf(f, root), raw = f === 'package.json' ? text : readFileSync(join(root, f), 'utf8'), wide = `${raw}\n${raw.replace(/\/\*[\s\S]*?\*\//g, ' ')}`, add = (p) => todo.push(join(dirname(f), p).replaceAll('\\', '/'));
    // an import counts wherever it stands, in a comment, behind one or around one: too many is loud, one too few is silent
    for (const [, p] of wide.matchAll(/(?:from\s*|import\s*\(?\s*|require\(\s*|new URL\(\s*)['"`](\.[^'"`]+)['"`]/g)) add(p);
    for (const [, p] of wide.matchAll(/new URL\(\s*['"`](\w[^'"`:]*)['"`]/g)) add(p);
    if (f.endsWith('.html')) for (const [, p] of text.matchAll(/src="\/?([^":]+)"/g)) todo.push(p);
    if (!f.startsWith('src/')) for (const [p] of text.matchAll(/tools\/[\w\-./]+\.\w+/g)) todo.push(p);
  }
  return seen;
}
/** A file without its comments that begin a line; what follows one on the same line stays; of package.json the scripts that npm, a release or the tests run. */
export function codeOf(f, root) {
  const text = readFileSync(join(root, f), 'utf8');
  if (f === 'package.json') return Object.entries(JSON.parse(text).scripts ?? {}).filter(([k]) => /^(pre|post)?(install|prepare|build|test)$/.test(k)).map((e) => e[1]).join('\n');
  return /js$/.test(f) ? text.replace(/^[ \t]*(\/\/.*$|(\/\*[\s\S]*?\*\/[ \t]*)+)/gm, '') : text;
}
/** Who uses which tool in this checkout, which is the very commit asked for. A tool is `idle` only when nothing leads to it and no file that counts so much as names it. Unreadable: null, and then no tool is idle. */
export function toolsOf(root = fileURLToPath(new URL('..', import.meta.url))) {
  try {
    const list = (d) => readdirSync(join(root, d), { recursive: true }).map((f) => `${d}/${f.replaceAll('\\', '/')}`).filter((f) => !f.includes('node_modules') && /\.\w+$/.test(f)), all = list('tools');
    const release = reach([...readdirSync(root).filter((f) => /^(package\.json|index\.html|\.?[\w.-]*(config|rc)\.\w+)$/.test(f)), ...list('.github/workflows')], root), tests = reach(list('test').filter((f) => f !== 'test/releaseCheck.test.js'), root);
    if (!release.has('tools/release-check.mjs') || !release.has('src/main.js') || tests.size < 100) return null;
    const names = new Set([...release, ...tests].filter((f) => /\.([cm]?[jt]s|html|ya?ml|json|sh)$/.test(f)).flatMap((f) => codeOf(f, root).match(/[\w-]+\.\w+/g) ?? []));
    return { release, tests, idle: new Set(all.filter((f) => !release.has(f) && !tests.has(f) && !names.has(f.split('/').pop()))) };
  } catch { return null; }
}
let ours; const here = () => (ours === undefined ? (ours = toolsOf()) : ours);
/** What kind of file is it? game, test, figure, rule, check (a tool that decides whether the tests pass, or may do so), aside (tools shown to be used by nothing, and notes). */
export function kindOf(f, tools = here()) {
  if (GUARDS.test(f)) return 'rule'; if (Object.values(FIGURES).includes(f)) return 'figure'; if (/^(src|public|docs)\//.test(f)) return 'game'; if (f.startsWith('test/')) return 'test';
  if (f.endsWith('.md')) return 'aside';
  if (f.startsWith('tools/')) return !tools || f.startsWith('tools/browser/') || tools.release.has(f) ? 'rule' : tools.idle.has(f) && !f.endsWith('.sh') ? 'aside' : 'check';
  return 'rule';      // everything else is a rule, so that a new kind of file cannot be forgotten
}
export const isRule = (f) => kindOf(f) === 'rule';
/** What differs between two of GitHub's file trees, or null when they cannot be compared. */
function differs(then, now) {
  const [a, b] = [then, now].map((t) => (Array.isArray(t?.tree) && t.truncated === false ? new Map(t.tree.filter((f) => typeof f?.path === 'string' && f.type !== 'tree').map((f) => [f.path, f.sha])) : null));
  if (![a, b].every((m) => m && [...m.keys()].some(isRule))) return null;
  return { off: [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).sort(), gone: [...a.keys()].filter((f) => !b.has(f)).sort() };
}
/** The first thing the owner reads: did the rules change since the last release? `then` and `now` are GitHub's file trees, `last` the commit released last (null: none yet, undefined: not known). */
export function rulesSay(last, then, now) {
  if (last === null) return 'THE RELEASE RULES ARE NEW: nothing has been released with them yet. Read docs/RELEASE.md before you approve.';
  const d = last && differs(then, now); if (!d) return 'WARNING: GitHub did not let me compare the release rules with the last release. Treat them as CHANGED and look at them before you approve.';
  const rules = d.off.filter(isRule);
  return rules.length ? `WARNING: THE RELEASE RULES CHANGED since the last release (${last.slice(0, 10)}): ${rules.join(', ')}. Whoever changed them could have loosened a check. Approve only if you know why.` : `The release rules are the same as at the last release (${last.slice(0, 10)}).`;
}
const some = (l) => l.slice(0, 40).join(', ') + (l.length > 40 ? ` and ${l.length - 40} more` : ''), many = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
/** How many tests a commit asks for; null when that cannot be read or does not add up. */
const testsIn = (text) => { try { const c = JSON.parse(text), n = c[1][0]; return Number.isInteger(n) && n > 0 && c[3].length === 3 && c[3].reduce((a, b) => a + b) === n ? n : null; } catch { return null; } };
const filesIn = (text) => { const l = typeof text === 'string' ? text.trim().split('\n').map((x) => x.match(/^([0-9a-f]{64} \d+) (.+)$/)) : []; return l.length > 99 && l.every(Boolean) ? new Map(l.map((m) => [m[2], m[1]])) : null; };
/** What ordinary work changed: quiet lines, but a warning when something became less, or cannot be read. `was` and `is` hold the texts of FIGURES at the two commits. */
export function workSay(last, then, now, was, is) {
  if (last === null) return [];
  const loud = [], calm = [], t0 = testsIn(was?.tests), t1 = testsIn(is?.tests), f0 = filesIn(was?.files), f1 = filesIn(is?.files), d = last ? differs(then, now) : null;
  if (!t0 || !t1) loud.push('WARNING: the number of tests cannot be compared with the last release.');
  else if (t1 < t0) loud.push(`WARNING: FEWER TESTS than at the last release: ${t0.toLocaleString('en-US')} to ${t1.toLocaleString('en-US')}. Ask which were taken away, and why.`);
  else calm.push(t1 === t0 ? `Tests: ${t1.toLocaleString('en-US')}, as many as before.` : `Tests: ${t0.toLocaleString('en-US')} to ${t1.toLocaleString('en-US')}.`);
  if (!f0 || !f1) loud.push('WARNING: the list of public files cannot be compared with the last release.');
  else {
    const gone = [...f0.keys()].filter((f) => !f1.has(f)), added = [...f1.keys()].filter((f) => !f0.has(f)), other = [...f1.keys()].filter((f) => f0.has(f) && f0.get(f) !== f1.get(f));
    if (gone.length) loud.push(`WARNING: ${many(gone.length, 'PUBLIC FILE')} REMOVED: ${gone.join(', ')}.`);
    calm.push(added.length || other.length ? `Public files: ${[added.length && `${added.length} added (${some(added)})`, other.length && `${other.length} changed (${some(other)})`].filter(Boolean).join(', ')}.` : `Public files: ${gone.length ? 'none added or changed' : 'the same'}.`);
  }
  if (!d) loud.push('WARNING: GitHub did not let me compare the test files with the last release.');
  else {
    const of = (k, l = d.off) => l.filter((f) => kindOf(f) === k), gone = of('test', d.gone), tests = of('test').filter((f) => !gone.includes(f)), checks = of('check'), aside = of('aside');
    if (checks.length) loud.unshift(`CHECKS CHANGED: these tools decide whether tests pass: ${checks.join(', ')}. Ask what changed in them.`);
    if (gone.length) loud.push(`WARNING: ${many(gone.length, 'TEST FILE')} REMOVED: ${gone.join(', ')}.`);
    if (tests.length) calm.push(`${many(tests.length, 'test file')} added or changed.`);
    if (aside.length) calm.push(`Tools and notes that nothing here uses: ${some(aside)}.`);
  }
  return [...loud, ...calm];
}
/** A deleted CI run leaves a hole in the run numbers. Which commit it was for cannot be known, so this is shown and does not block. */
export function gapsSay(runs) {
  const n = Array.isArray(runs) ? runs.map((r) => r?.run_number).filter(Number.isInteger).sort((a, b) => a - b) : [], gone = [];
  if (!n.length) return 'WARNING: whether CI runs were deleted cannot be told: GitHub did not list them.';
  for (let i = 1; i < n.length; i++) for (let k = n[i - 1] + 1; k < n[i] && gone.length < 20; k++) gone.push(k);
  return gone.length ? `WARNING: CI run ${gone.join(', ')} no longer exists. Somebody deleted it; it may have been a red one, of this commit or of another. Ask before you approve.` : `No CI run is missing between number ${n[0]} and ${n.at(-1)}.`;
}

/** A person's entry: passed, a name, a real day that has come, and words. Blanks and signs nobody can see are nothing. */
export function signed(e, now = Date.now(), commit = 0) {
  const words = (s) => typeof s === 'string' && /[\p{L}\p{N}]/u.test(s), day = typeof e?.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.date) ? Date.parse(e.date) : NaN;
  return e?.result === 'pass' && words(e.by) && words(e.what) && Number.isFinite(day) && new Date(day).toISOString().startsWith(e.date) && day <= now + 864e5   // a day's grace: it is already tomorrow in India
    && day > commit - 2 * 864e5;      // nobody tried a commit before it was made (again a day's grace, for the clocks west of London)
}

/** Why not, as a list. Empty means yes. `f` holds what GitHub answered; null is "could not be read". */
export function blockers(f, gates) {
  const no = [];
  if (!/^[0-9a-f]{40}$/.test(f.commit ?? '')) no.push('the commit is not a full 40-letter id');
  if (f.ref !== 'refs/heads/main') no.push('a release starts from main only');
  if (!same(f.commit, f.head)) no.push('the commit asked for is not the one this release runs on');
  if (!same(f.owner, OWNER)) no.push('this repository does not belong to the owner named here');
  if (String(f.attempt) !== '1') no.push('this release run was started again: an old check or approval does not count, start a new release');
  no.push(...workflowProblems(f.workflows));
  // The settings only the owner can make. Without them nobody would be asked, so without them nothing goes out.
  const rule = f.place?.protection_rules?.find?.((r) => r.type === 'required_reviewers');
  if (!f.place) no.push(`the settings of the environment ${PLACE} cannot be read`);
  else {
    if (!(rule?.reviewers?.length === 1 && same(rule.reviewers[0].reviewer?.login, f.owner))) no.push(`${PLACE} must have the owner as its only required reviewer`);
    if (f.place.can_admins_bypass !== false) no.push(`${PLACE} lets administrators skip the approval`);
    if (!(f.branches?.length === 1 && f.branches[0].name === 'main')) no.push(`${PLACE} must accept the branch main only`);
  }
  const r = f.run;
  if (!r) no.push('the CI run cannot be read');
  else {
    if (r.path !== CI) no.push('that run is not the CI workflow');
    if (!same(r.head_sha, f.commit)) no.push('that CI run tested another commit');
    if (r.head_branch !== 'main' || !same(r.head_repository?.full_name, f.repo)) no.push('that CI run was not on main of this repository');
    if (r.status !== 'completed' || r.conclusion !== 'success') no.push(`the CI run is ${r.conclusion ?? r.status ?? 'unknown'}`);
    if (r.run_attempt !== 1) no.push(`that CI run is attempt ${r.run_attempt ?? 'unknown'}: only the first answer counts`);
  }
  const made = Date.parse(f.run?.head_commit?.timestamp); if (!Number.isFinite(made)) no.push('the day of the commit cannot be read');
  // Every CI run of this commit, on any branch: one that is red, stopped, unfinished or repeated is an answer too, and a later green one does not take it back.
  if (!Array.isArray(f.runs) || !f.runs.length) no.push('the CI runs of this commit cannot be listed');
  else for (const q of f.runs) {
    if (!same(q?.head_sha, f.commit)) no.push('the list of CI runs is about another commit');
    if (q?.status !== 'completed' || q?.conclusion !== 'success') no.push(`a CI run of this commit${q?.id ? ` (${q.id})` : ''} is ${q?.conclusion ?? q?.status ?? 'unknown'}`);
    if (q?.run_attempt !== 1) no.push(`a CI run of this commit${q?.id ? ` (${q.id})` : ''} was repeated`);
  }
  const flat = (l) => JSON.stringify(l.map((g) => [g?.id, g?.jobs, g?.person ?? false, g?.approval ?? false]));
  if (!Array.isArray(gates) || flat(gates) !== flat(GATES)) return [...no, 'the list of fourteen gates is not the one held in tools/release-check.mjs'];
  if (!f.jobs) no.push('the jobs of the CI run cannot be read');
  const people = gates.some((g) => g.person);
  if (people && !f.record) no.push("the people's record for this commit is missing or cannot be read");
  else if (people && !same(f.record.commit, f.commit)) no.push("the people's record is for another commit");
  for (const g of gates) {
    if (!g.jobs?.length && !g.person && !g.approval) no.push(`${g.name}: nothing checks it`);
    for (const name of g.jobs ?? []) {
      const js = (f.jobs ?? []).filter((j) => j.name === name);
      if (js.length !== 1) no.push(`${g.name}: ${js.length ? 'more than one' : 'no'} job "${name}"`);
      else if (js[0].status !== 'completed' || js[0].conclusion !== 'success') no.push(`${g.name}: "${name}" is ${js[0].conclusion ?? js[0].status ?? 'unknown'}`);
    }
    if (g.person) { if (!signed(f.record?.gates?.[g.id], undefined, made)) no.push(`${g.name}: no person signed for it`); }
  }
  return no;
}

/** Did the owner approve this run? `list` is the run's review history. A rejection by anybody is a no. */
export function approvalBlockers(list, owner) {
  if (!Array.isArray(list)) return ['the approvals of this run cannot be read'];
  const here = list.filter((a) => a.environments?.some?.((e) => e.name === PLACE));
  if (here.some((a) => a.state !== 'approved')) return ['this run was rejected'];
  return here.some((a) => same(a.user?.login, owner)) ? [] : ['the owner has not approved this run'];
}

async function main() {
  const e = process.env, repo = e.GITHUB_REPOSITORY, owner = e.GITHUB_REPOSITORY_OWNER;
  const get = async (path) => {
    try {
      const r = await fetch(`${e.GITHUB_API_URL || 'https://api.github.com'}/repos/${repo}/${path}`, { headers: { authorization: `Bearer ${e.GH_TOKEN}`, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) { console.log(`  ${path}: GitHub answered ${r.status}`); return null; }
      return await r.json();
    } catch (x) { console.log(`  ${path}: ${x.message}`); return null; }
  };
  const mode = process.argv[2], page = []; let no;
  if (mode === 'before' || mode === 'approved') {
    const id = /^\d+$/.test(e.CI_RUN ?? '') ? e.CI_RUN : null, commit = e.COMMIT ?? '', full = /^[0-9a-f]{40}$/.test(commit), here = (p) => new URL('../.github/' + p, import.meta.url);
    const jobs = id && await get(`actions/runs/${id}/jobs?filter=latest&per_page=100`), file = full && await get(`contents/${commit}.json?ref=${RECORDS}`);
    const runs = full && await get(`actions/workflows/ci.yml/runs?head_sha=${commit}&per_page=100`);
    let record = null; try { record = file ? JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')) : null; } catch { /* unreadable: blocks */ }
    let gates = null, workflows = null;
    try { gates = JSON.parse(readFileSync(here('release-gates.json'), 'utf8')).gates; workflows = Object.fromEntries(readdirSync(here('workflows')).map((n) => [n, readFileSync(here('workflows/' + n), 'utf8')])); } catch { /* unreadable: blocks */ }
    no = blockers({
      commit, head: e.GITHUB_SHA, ref: e.GITHUB_REF, repo, owner, attempt: e.GITHUB_RUN_ATTEMPT, workflows, place: await get(`environments/${PLACE}`), branches: (await get(`environments/${PLACE}/deployment-branch-policies`))?.branch_policies ?? null,
      run: id && await get(`actions/runs/${id}`), jobs: jobs && jobs.total_count === jobs.jobs?.length ? jobs.jobs : null, runs: runs && runs.total_count === runs.workflow_runs?.length ? runs.workflow_runs : null, record,
    }, gates);
    if (mode === 'approved') no.push(...approvalBlockers(await get(`actions/runs/${e.GITHUB_RUN_ID}/approvals`), owner));
    else {      // for the owner's eyes before approving, the rules first, whatever the result
      const past = await get('actions/workflows/release.yml/runs?status=success&per_page=1'), known = Array.isArray(past?.workflow_runs) && Number.isInteger(past.total_count), last = known ? (past.total_count === 0 ? null : past.workflow_runs[0]?.head_sha) : undefined;
      const tree = (c) => (/^[0-9a-f]{40}$/.test(c ?? '') ? get(`git/trees/${c}?recursive=1`) : null);
      const text = async (path, c) => { const f = await get(`contents/${path}?ref=${c}`); return f?.encoding === 'base64' && typeof f.content === 'string' ? Buffer.from(f.content, 'base64').toString('utf8') : null; };
      const at = async (c) => (/^[0-9a-f]{40}$/.test(c ?? '') ? { tests: await text(FIGURES.tests, c), files: await text(FIGURES.files, c) } : null), then = last && await tree(last), now = last && await tree(commit);
      page.push(rulesSay(last, then, now), ...workSay(last, then, now, last && await at(last), last && await at(commit)), gapsSay((await get('actions/workflows/ci.yml/runs?per_page=100'))?.workflow_runs));
      const one = (v) => JSON.stringify(String(v ?? '').slice(0, 200)), log = record && await get(`commits?sha=${RECORDS}&path=${commit}.json&per_page=100`);
      page.push('Signed by people:', ...Object.entries(record?.gates ?? {}).map(([k, v]) => `  ${one(k)}: ${one(v?.result)}, by ${one(v?.by)}, ${one(v?.date)}, ${one(v?.what)}`));
      page.push(`The record was written by: ${Array.isArray(log) && log.length ? [...new Set(log.map((c) => one(c.author?.login ?? c.commit?.author?.name)))].join(', ') : 'GitHub does not say. Look at the branch ' + RECORDS}`);
    }
  } else no = ['say "before" or "approved"'];
  page.push(no.length ? `NOT PUBLISHED, ${no.length} reason(s):\n- ${no.join('\n- ')}` : 'Nothing stands in the way.');
  console.log(page.join('\n'));      // and on the page of the run, where the owner approves
  if (e.GITHUB_STEP_SUMMARY) { try { appendFileSync(e.GITHUB_STEP_SUMMARY, page.map((l) => l.split('\n').map((x) => '    ' + x).join('\n')).join('\n') + '\n'); } catch (x) { console.log(`the summary could not be written: ${x.message}`); no.push('no summary'); } }
  process.exit(no.length ? 1 : 0);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
