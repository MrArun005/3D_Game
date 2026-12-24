# What only Arun can do, in order

About 15 minutes for steps 1 to 5. **All five are safe today, before any merge: none changes what players see, and each can be undone.** They work in any order, but this one closes the biggest door first.

*Where the menus are comes from each service's own help pages (24 December 2026). I cannot see your dashboards, so a name may differ a little. What you should see is what those pages promise, unless it says "seen".*

## Today

### 1. GitHub: ask me before anything is published
- **Click:** github.com/MrArun005/nightfall-drive, **Settings**, **Environments**, **github-pages**.
  1. Tick **Required reviewers**, add yourself and nobody else. Leave **Prevent self-review** off, or you cannot approve a release you started. **Save protection rules**.
  2. Untick **Allow administrators to bypass configured protection rules**. Save.
  3. **Deployment branches and tags**: **Selected branches and tags**, one rule, type **Branch**, name `main`. Remove any other rule.
- **After:** the page shows you as the only reviewer and `main` as the only branch. The next push to `main` still tests and builds, then stops at "Waiting for review".
- **Careful:** until the new release branch is merged, **Approve and deploy** on such a run publishes the game. If you do not want that, press **Reject**.
- **Undo:** untick the same boxes.

### 2. Cloudflare: stop building from GitHub
- **Click:** dash.cloudflare.com, **Workers & Pages**, **3d-game**, **Settings**, **Builds**, **Disconnect**.
- **After:** no repository is shown under Builds, and new commits on GitHub no longer get a "Workers Builds" line. The site 3d-game.arunmarun005.workers.dev stays as it is.
- **Undo:** connect the same repository again on that page. First write down the build and deploy commands shown there; you would have to enter them again.
- **Do not press** "Set up Worker Previews" if a banner offers it: Cloudflare says that switch cannot be reversed.

### 3. Cloudflare: close the public branch copies
- **Click:** the same project, **Settings**, **Domains & Routes**, **Version URLs**, **Disable**.
- **After:** https://feat-phone-3d-game.arunmarun005.workers.dev no longer opens the game. Today it does, and so do 28 others (seen). The main address still works.
- **Undo:** **Enable** in the same place. All the copies are then public again.

### 4. Vercel: stop building from GitHub
- **Click:** vercel.com, project **halstead-bay**, **Settings**, **Git**, **Connected Git Repository**, **Disconnect**.
- **After:** no repository is shown there, and new commits get no Vercel line. halstead-bay.vercel.app stays as it is.
- **Undo:** connect the repository again on that page. **That can start a new release of `main`**, so do it only when you want one.

### 5. Vercel: check that previews ask for a login
- **Click:** the same project, **Settings**, **Deployment Protection**, **Vercel Authentication**.
- **After:** it is on and covers previews. It seems to be on already: a preview sent me to a login (seen). Change nothing if so.
- **Undo:** not needed.

**While you are there, please note four things for us:** which plan each account has, how many visitors each site had last month, Cloudflare's build and deploy commands, and whether any other address points to these sites.

## Only after the release branch is merged

### 6. GitHub: protect `main`
- **Why not now:** it would ask for checks that do not exist on `main` yet, and it would block the merge itself.
- **Click:** **Settings**, **Rules**, **Rulesets**, **New ruleset**, **New branch ruleset**.
  - Name `main`, status **Active**, **Bypass list** empty, target: the branch `main`.
  - Tick: restrict deletions, block force pushes, require a pull request, require status checks.
  - Checks: `tests-0`, `tests-1`, `tests-2`, `build`, `play-webgl`, `play-webgpu`. They may only be offered once CI has run (my expectation, not checked).
- **After:** a direct push to `main` is refused, and a pull request can only be merged when all six are green.
- **Undo:** set the ruleset to **Disabled**.

### 7. GitHub: start the first check of `main`
- **Click:** **Actions**, **CI**. If there is no run for the merged commit: **Run workflow**, branch `main`.
- **After:** six green lines. This publishes nothing. If one is red, leave it red and tell us; do not press "Re-run".
- **Undo:** nothing to undo.

## Not now: your decision first
| What | Why wait |
|---|---|
| Taking the Cloudflare or Vercel site offline, or replacing what they show | You asked to keep them for now. Until then **both still hand out the train model marked "do not ship"**; steps 2 to 4 do not change that. Taking a site down also strands the saved games of anybody who played there |
| Making the repository private | On GitHub's free plan the approval in step 1 works only for public repositories, and Pages may stop as well |
| Pressing **Approve and deploy** | Only for a release you have decided on |

## What stays true afterwards
- Three sites stay online with today's version. After the merge nobody can publish, you included, until the eight missing checks exist. **That covers urgent repairs too.**
- Somebody signed in to your Cloudflare or Vercel account can still upload a game by hand. No setting here prevents that.
