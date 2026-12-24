# The eight missing gates: a proposal

Session 7, 24 December 2026. A plan on paper; no gate has been written. The owner decides on the order.
Labels: *counted*, *measured* = done on a software renderer, by me or by the session named; *estimate* = not tried. Nothing here is a frame rate.
Size: S small, M medium, L large, as in the rest of the audit. All eight run on GitHub's machines without a graphics chip.

## In short

- **All eight can be started without a real device; six can be finished without one.** Performance and browsers keep a half that only a
  person with a real computer or phone can do: speed, and Safari. The release record already asks for that signature.
- **A gate that exists is not a gate that is open.** Built today, performance and licences would be red, because the game is over its
  budgets and holds files without a known licence. That is their job, but the first release waits for the repairs too, not only for the gates.
- **Missions is the largest.** Everything else together is about as much work again (estimate).
- **From the day `main` has the new workflow, nothing goes out until all eight are there**, an urgent repair included.

| Gate | Without a device | Red today? | Size | Machine time a run |
| --- | --- | --- | --- | --- |
| Saves | whole | no, once review/04-saves is in | S | under 1 minute in node; about 5 in the built game (estimate) |
| Critical defects | whole, plus a person's word | yes, if the open P0 findings are entered as issues | S | under half a minute (estimate) |
| Pictures | whole, after the owner approves the first set | cannot be said before there is a set | M | 1.5 to 3 minutes a picture (measured) |
| Performance | counts yes, **speed no** | **yes**: download and texture memory | M | about 3 minutes a scene (measured) |
| Memory | counters yes, the hour on a real device no | probably not, since the leak repair | M | 22 minutes for six laps on WebGL, 20 for five on WebGPU (measured by session 1); ten laps about 40 (estimate) |
| Asset licences | whole, after the owner's answers | **yes** | M | under 1 minute (estimate) |
| Supported browsers | Firefox, WebKit for Linux; **Safari no** | not known | M | 5 to 10 minutes a browser (estimate) |
| Missions | whole | not known | L | 10 to 30 minutes a job, 24 jobs (estimate from a trial, below) |

## The order I would take

1. **Saves and critical defects.** Small, and saves are the one thing a bad release takes from a player for good.
2. **Pictures and performance, before the download and memory work (batch 2).** That work promises "the same picture, fewer bytes".
   These two gates are how anybody could tell. Built afterwards they would only record what it left behind.
3. **Memory.** The tool is there (`tools/leak-check.mjs`); it needs limits and a job.
4. **Asset licences**, together with the removal of the files (T11).
5. **Supported browsers.**
6. **Missions, begun beside step 1**, because it takes longest. It can grow job by job, but the gate stays shut until all are in.

What would change this: if the owner wants to publish soonest whatever the order, start missions and licences first. They are the longest.

## What only the owner can answer, and which gate waits for it

| Question | Gate |
| --- | --- |
| Which browsers are promised? My suggestion: Chrome and Edge, Safari on Mac and iPhone, Firefox | browsers |
| Which files may ship? Who made the 21 models without an author, and on what terms are the generated pictures (`8-tools-docs-licences/QUARANTINE.md`)? | licences |
| Are these pictures right? Once for the first set, then at each wanted change | pictures |
| Results of the hardware page on the MacBook Air M2 and the iPhone 15 (`13-hardware-suite/HOW-TO.md`) | performance |
| Who enters critical defects, and who may close one? | critical defects |

## What holds for all eight

- **A gate that checks nothing passes.** Each one states how many scenes, jobs, files or saves it must have seen, and fails on any other number.
- **Every gate is proved with planted faults** before it counts, as the play check was: a sound build passes, each fault is caught.
- **Limits, reference pictures and ledgers are rules.** They must stand where the release page says "RULES CHANGED" for them, so
  under `tools/`, not `docs/` or `test/`. Otherwise the easiest way round a gate is to move its limit.
- **One try.** Red stays red; a flaky gate is mended, not repeated.
- They stand in the same repository as the game. Whoever may write there can change both; the ruleset and the owner's reading guard that.

---

## 1. Saves · job `saves` · S

**Measures.** One stored save for each past release, loaded by the new build. Money, jobs, cars, weapons, houses, tuning and settings must
come out the same. Also: empty, damaged, full and blocked storage, and two tabs. A key the game writes but no stored save holds is red.
Then one save is loaded **in the built game** and read back from the running game, because node tests do not see how `main.js` wires it up.

**There already.** `review/04-saves` has the versioned save, one stored save (of a23e3a4) and 25 or so tests for the cases above. Missing: the job, the built-game step,
and the rule that each release adds its own save.

**Limits.** Only what we thought to compare. Older releases than a23e3a4 have no stored save; one can be made by playing the old build. Safari deletes a site's
storage after seven days of use without a visit, which no test here can show.

**How it could be fooled.** The stored save is changed together with the code: hold it by checksum. A new kind of progress is saved but never compared: hence
the red for unknown keys. The comparison uses the same reading code as the game: write the expected values down by hand.

**Proof.** Rename each key in turn, drop one field, skip one upgrade step: all red. Before the repair four of seven such losses went unseen (ran, 7-07).

## 2. Critical defects · job `defects`, and a person · S

**Measures.** Asks GitHub for open issues with the label `P0`. One or more, or no answer, is red. A person signs that they looked for visual and play defects in this very build.

**Limits.** It knows only what somebody entered. A CI result is a snapshot: an issue opened an hour later is not in it, so `release-check.mjs` must ask
again right before publishing. That is a change to the release check, small, with its own review.

**How it could be fooled.** Nobody enters the defect; the label is taken off or the issue closed without a repair. The release page should therefore
name every `P0` closed or relabelled since the last release. No issue form may set the label by itself: the repository is public, and
anybody could then stop a release.

**Today.** The audit holds 15 findings of grade P0. Several are repaired on review branches; the rest should be entered once, by hand.

**Proof.** A test issue with the label: refused. GitHub not answering: refused.

## 3. Pictures · job `pictures` · M

**Measures.** Twelve fixed views (day, sunset, night, inside a shop, platform, car, face) of the built game with a held clock and fixed dice, against approved pictures: how
much of the whole picture changed, and of each of 96 fields, so that one missing building is not lost in the average.

**What is known.** The same view from two separate starts differed in 0.17% of pixels at 640x360 (measured). Session 10, without a held clock: walls and
streets by day 0.1 to 0.5%, a shop 2%, night 6.9%, a row of people 8.4%. So walls, light and materials can be judged by number, people and neon only when held still or hidden.

**Limits.** The software renderer on WebGL. A fault that shows only on WebGPU, a real chip or a phone stays unseen, and so does anything outside the twelve
views, or that moves. It says "different", never "ugly". References belong to one browser version: an update means a new set.

**How it could be fooled.** New references are approved without being looked at: this is the weak point. The page must show old, new and
difference side by side, and only the owner approves. Masks and tolerances grow until nothing is caught: they are rules. A slow
change of 0.3% a release passes each time: also compare with the first approved set.

**Proof.** Ten runs without a change, all green. Six planted faults, all red: a light off, a texture missing, a roof gone, wheels gone, double haze, a black sky. **Its power to catch these has not been tried yet.**

## 4. Performance · job `performance`, and a person · M

**Measures.** Ten scenes and a drive, on Balanced and High and as a phone: draws, triangles, texture memory, shader programs, requests, and megabytes until the
car can move. Two limits each: the budget, and the last release plus 3%.

**What is known.** Two separate starts gave the same counts to the digit (counted). The game's own counters were checked against the graphics calls
by session 14 and are right in every frame but those with a shadow pass between frames.

**Limits.** **No speed at all.** Counts say how much is asked of the chip, not how long it takes: a slow shader changes no count. Speed comes from the
hardware page, run by a person on the two named devices, and its compare script says "slower" or "not comparable".

**How it could be fooled.** The game draws less because something is missing: this gate would be pleased, so pictures must be green beside it. The game steps its
quality down by itself: the gate reads back preset and picture size and is red if they are not what it asked for. The game's counter is broken: count at
the graphics calls instead. "Last release plus 3%" creeps: hence the fixed budget as well. Weight arrives after the measured moment: hence the drive.

**Today it would be red.** 38 MB in the first download against 25 (measured, session 14); textures over 512 MB from Medium up (counted, session 9).
The budgets stay, by the owner's decision, so batch 2 must come before the first release.

**Proof.** 300 extra meshes, one texture without compression, 5 MB more to load: each red.

## 5. Memory · job `memory` · M

**Measures.** Laps through far places by the built game, on both backends. After each lap, with the release queue empty and garbage collected: page memory,
shapes, textures, programs, buffers. The last laps must be level.

**What is known.** Before the repair buffers rose from 4,322 to 20,460 in five laps, after it from 1,135 to 1,525 (WebGPU, counted, session 3). Levelling takes until lap 4. On WebGPU
buffers still rose 1.5% a lap at lap 5 (session 1). So my earlier limit of 0.5% a lap would fail a repaired game, or need more laps than six.
The limit has to be set from three runs of ten laps, not guessed.

**Limits.** Counters, not what the chip really holds. An hour of play is not run: a leak in fights, missions or the menu is not on the lap. People, traffic and railway are
switched off in the tool as it stands; session 1 ran its laps with them on, and so must the gate. What makes an iPhone close the page cannot be seen here.

**How it could be fooled.** The laps build nothing, so nothing leaks: demand a number of blocks built. The end is read before the slow growth starts. A
leak that is thrown away and rebuilt at each lap looks level. A leak outside the counted kinds: hence page memory as well.

**Proof.** The game before the leak repair: red. One shape kept for each block: red. The repaired game: green three times.

## 6. Asset licences · job `licences`, and a person · M

**Measures.** Every file of the finished build against a ledger: source, licence, evidence, "may ship". Missing, or "no", is red. The credits that licences demand must be in
the game. The code packages in the build are listed too.

**What is known.** `8-tools-docs-licences/assets.csv` already sorts the files into 46 families, `tools/public-files.txt` has a checksum for each file.

**Limits.** It checks that somebody wrote something down, not that it is true. Whether a licence is good enough is not a question for a script. Things drawn by code that look
like somebody's brand are not files and stay unseen.

**How it could be fooled.** A wide pattern such as `models/**` lets any new file through: so the ledger goes by checksum, and a changed file needs a new look. A false
source is entered: the person who signs is the only guard. Material hides inside a code file, as text: search the bundle for large blocks of it.

**Today it would be red.** 37 files, 42.2 MB, have unclear rights (session 8); 23 MB of them are left out of the build already.

**Proof.** One unlisted file, one marked "no", one changed file: each red.

## 7. Supported browsers · job `browsers`, and a person · M

**Measures.** The play check as it stands (starts, frames, draws, picture, car, traffic, no missing file) in Firefox and in WebKit for Linux.

**What is known.** The built game starts in WebKit for Linux, earns money and has it after loading again (ran, WebKitGTK 2.52.6); session 13 ran its page in WebKit 26.6 for Linux.
**Firefox has not been tried by anybody**: it may need work in the game, which nobody has counted.

**Limits.** WebKit for Linux is not Safari: other graphics, other sound, other storage rules, and no WebGPU in the version tried. Real Safari and the iPhone stay with
a person. No old browser versions.

**How it could be fooled.** A browser that is missing on the machine is skipped: a check that did not run is a failure. WebGPU falls back to WebGL without a word: read the
backend. The person's entry names a device they did not hold: nothing here can tell.

**Proof.** Break the WebGL fallback: red in both. Use a feature only Chrome has: red in both.

## 8. Missions · job `missions` · L

**Measures.** Each of the 24 jobs in the built game: taken from the phone as a player does, the car put down near each target, the last metres and the deed with real keys. Checked: each step, the pay, what is
saved, the next offer. Also arrest, death and loading again in the middle of a job.

**What I tried** (`repro/mission-try.mjs`, public build of review/01-release, software renderer with drawing switched off, held clock). Two jobs were taken from the phone, and
with real keys each completed its first step: HEIST I went on to "lose 2-star heat", the bounty job to its shootout. **No job was finished**: the script then stood still
with police about. A game second took about 1 second of real time at the start, and up to about 25 once police were there and two runs shared the machine.
So driving steps are within reach; shootouts, robberies and shaking off the police each need a small player of their own. That is why this is L.

**Limits.** It shows that a job can be finished, not that a person can finish it or likes it. A script knows where to go: a hidden marker or an unreadable line would not stop it
(it reads the target from the game, not from the screen). One path through each job; both sides of the choice are separate jobs.

**How it could be fooled.** Shortcuts: with the debug switches a script can set the stars to zero or hand itself the money. Then a job that can never be ended is
green. Allowed: putting the car near a target. Forbidden, and checked in the script itself: setting stars, health, money or steps. A new job without a script:
the list comes from the game, and the numbers must match. The debug build grants $50,000 at the start: compare differences, not sums.

**Time.** 24 jobs at 10 to 30 minutes are 4 to 12 machine hours (estimate), so about twelve jobs side by side, before a release only. On every push: three.

**Proof.** Take one fact out of `firstFacts()` in `main.js`, the story's update out of the frame, one target into a wall: each red. The node tests miss the second (ran, 7-02).

---

## Corrections to what I wrote before
- `proposals.json`, 7-P05: the limit of 0.5% a lap is too strict for six laps and was a guess. See 5.
- 7-P07 gave about 5 minutes a job. The trial says 10 to 30.
- 7-P10 went by path pattern. It should go by checksum. See 6.
- `GATES.md` calls the draft workflow and `release-check.mjs` things to come; both exist on `review/01-release`.
