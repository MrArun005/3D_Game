// May this exact commit be published? Anything missing, failed, skipped, cancelled, pending or unreadable is a no. There is no override.
//   node tools/release-check.mjs before      before the owner is asked: settings, CI run, every gate, the people's record
//   node tools/release-check.mjs approved    in the deploy job: the owner, and nobody else, approved this very run
// Reads GitHub through GH_TOKEN; writes nothing. Test: test/releaseCheck.test.js. How to release: docs/RELEASE.md
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const CI = '.github/workflows/ci.yml', PLACE = 'github-pages', RECORDS = 'release-records';
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a !== '' && a.toLowerCase() === b.toLowerCase();

/** Why not, as a list. Empty means yes. `f` holds what GitHub answered; null is "could not be read". */
export function blockers(f, gates) {
  const no = [];
  if (!/^[0-9a-f]{40}$/.test(f.commit ?? '')) no.push('the commit is not a full 40-letter id');
  if (f.ref !== 'refs/heads/main') no.push('a release starts from main only');
  if (!same(f.commit, f.head)) no.push('the commit asked for is not the one this release runs on');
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
  }
  if (!Array.isArray(gates) || gates.length !== 14 || new Set(gates.map((g) => g.id)).size !== 14) return [...no, 'the list of fourteen gates is damaged'];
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
    if (g.person) { const e = f.record?.gates?.[g.id]; if (!(e?.result === 'pass' && e.by && e.date && e.what)) no.push(`${g.name}: no person signed for it`); }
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
  let no;
  if (process.argv[2] === 'approved') no = approvalBlockers(await get(`actions/runs/${e.GITHUB_RUN_ID}/approvals`), owner);
  else if (process.argv[2] === 'before') {
    const id = /^\d+$/.test(e.CI_RUN ?? '') ? e.CI_RUN : null, commit = e.COMMIT ?? '';
    const jobs = id && await get(`actions/runs/${id}/jobs?filter=latest&per_page=100`), file = /^[0-9a-f]{40}$/.test(commit) && await get(`contents/${commit}.json?ref=${RECORDS}`);
    let record = null; try { record = file ? JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')) : null; } catch { /* unreadable: blocks */ }
    no = blockers({
      commit, head: e.GITHUB_SHA, ref: e.GITHUB_REF, repo, owner, place: await get(`environments/${PLACE}`), branches: (await get(`environments/${PLACE}/deployment-branch-policies`))?.branch_policies ?? null,
      run: id && await get(`actions/runs/${id}`), jobs: jobs && jobs.total_count === jobs.jobs?.length ? jobs.jobs : null, record,
    }, JSON.parse(readFileSync(new URL('../.github/release-gates.json', import.meta.url), 'utf8')).gates);
  } else no = ['say "before" or "approved"'];
  console.log(no.length ? `NOT PUBLISHED, ${no.length} reason(s):\n- ${no.join('\n- ')}` : 'Nothing stands in the way.');
  process.exit(no.length ? 1 : 0);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
