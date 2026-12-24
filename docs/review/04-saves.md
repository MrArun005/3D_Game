# T6: the game starts without storage, and one versioned save (audit 1-P02, batch item 4)

Branch `review/04-saves`, from `review/batch-1` at 5fdf56e. New: `src/core/saves.js`, `src/ui/saveNotice.js`, `test/saves.test.js`, `test/fixtures/save-a23e3a4.json`, `tools/saves-check.mjs`.

## What changed
- Every value the game remembers is in one document, `hb.save` = `{ v, claim, by, data }`. `saves.js` answers like localStorage (same names, same strings), so the readers and writers kept their code; only the object they ask changed. It never throws.
- Old keys are read once, when there is no document yet. They stay where they are.
- `hb.save.prev` is the document as the last session found it; a document that cannot be read goes to `hb.save.bad` and `prev` takes its place.
- A line at the top of the screen (`docs/review/04-saves.jpg`) says when nothing is being kept, and why.
- With no storage, a graphics choice travels in the address (`?quality=`), because the page has to reload to use it.
- `weapon.restore`: an unknown gun in hand no longer costs you the rounds of the others.

## Acceptance
Browser: `node tools/saves-check.mjs <new dist> [dist of a23e3a4]`, `VITE_HOSTED=1` builds, whole bay, real browser storage, software renderer. Node: `test/saves.test.js`.

| Asked | Before | Now |
|---|---|---|
| starts and drives with storage throwing (Chrome's own "block all cookies") | a23e3a4 stays at 35%: "Failed to read the 'localStorage' property" | starts, drives, earns and buys, no page error |
| storage full (5,243,165 characters stored) | not run | starts, drives, says so; saves again once there is room |
| a save made at a23e3a4 | - | same cash (97,134), nine cars, fitted car, tune, nitrous, reputation, gun, rounds, armour, grenades, and the same 14 story lines on the phone |
| damaged values | default for that one, silently; `hb.arsenal` with an unknown gun lost all rounds | 22 kinds of damage one at a time: default for that one, all others stay; the damaged text is kept |
| two tabs | last writer wins, silently | the later tab has the save; the earlier one says so, stops writing, and offers PLAY HERE INSTEAD |
| a save from a newer version | no version | not a letter changed; what can be read is played with; nothing is saved, and it says so |
| npm test | 1,179 of 1,179 | 1,194 of 1,194 |

The old save was made by the a23e3a4 build in a browser: cars, tuning, guns, grenades, armour bought through the game's own functions. The three finished story jobs and the changed settings were written in as text, then loaded and written on by that build.

Without the change: `test/saves.test.js` cannot load (no module), and the browser run of the old build fails as in the first row.

Tests changed: `challenges` and `campaign` wrote or read the loose keys directly; they now go through the save. What they assert is the same.

## Second round, after session 7's check (`docs/audit/7-tests/check-04-saves`)
The check failed the first version (c525cb0): one failed read during play, and the next write emptied the save. All six points of the repair order, each with tests that fail on c525cb0 (11 new tests; the 14 older ones pass there):

| | Now |
|---|---|
| 1. a read that fails | It is not an empty save. The game keeps what it holds, writes nothing over the save, and leaves a copy in `hb.save.wait`; when the save can be read again it is written whole. "Cleared by the player" is only believed when the browser's own list of keys holds none of ours. A game that could not read its save **at the start** never writes over it, says so, and offers LOAD AGAIN. Any document this page did not write goes to `hb.save.kept` (the last five) before something different is written over it; if there is no room for that, nothing is written. A test makes 16,000 random steps with failing reads, failing writes and up to three tabs: the longest story list anybody had could always be found |
| 2. a second tab | When the other tab has gone (closed, crashed) and its money, cars, story and records are as they were, the first takes the save back by itself with all it earned. A crash is noticed through a Web Lock, at once; without locks, after 3 minutes of silence. If the other tab was really played, the player chooses, with both games in words ("$51,300 · 1 CAR · 0 STORY JOBS"), and the one not chosen is put aside |
| 3. an unknown key | Carried along in the save and the copy, also a field beside `data` |
| 4. an older release was played since | The document holds a print of the old keys (money, cars, story and the like). When it no longer fits, both games are shown in words and the player chooses; the other is put aside. Only looked at in the older release: nothing is asked. About 15 lines |
| 5. "storage full" | Stays for as long as it is true. OK folds it into a small NOT SAVING mark that opens it again. The same for every line that is still true |
| 6. a wrong value | The copy's value when that one is good, otherwise the default, and a line says so |

Tests changed: `campaign`, `findTheStory`, `firstTrain`, `publicShop` stand in for another browser by a new object; they now share `test/fixtures/storage.js`, which gives each its own storage. What they assert is the same.

**Pictures of the two choices:** `docs/review/04-saves-choices.jpg` (480 x 300, a small window).

**In the built game** (`VITE_HOSTED=1`, Chromium, WebGL, Low, software renderer):
- `tools/saves-check.mjs`, all ten scenarios pass; new are `mistake`, `crash`, `choice` and `older` (with the real a23e3a4 build in between).
- Session 7's `browser.mjs`: `readfails` $56,000 and both jobs at each start (was $50,000 and none); `glance` $56,000 (was $51,000); `getter` the $300 is there; `fills` the line is still up after 20 s; `back` asks which game should stay; `oldsaves`, `private`, `kill` as before. `odd` fails only where a23e3a4 fails as well (`__proto__` as a weapon).
- Session 7's `together` stops at its 240 s limit on this machine: loading a second tab again beside a running one takes 256 to 285 s here, with c525cb0 as well. The same steps with more patience: exactly one tab has the save at the end, in both builds.
- Session 7's `document.mjs`: a failed or empty read keeps $100,000 and both cars in all five cases.
- After these runs only the wording of the two-tab line changed ("newer tab" to "another tab"); `old`, `mistake`, `crash`, `choice` and the `together` steps were run again on the final build, the others were not.
- `npm test`: 1,204 of 1,204.

## Third round, after session 7's second check (`84314ed`)
One point had failed: small things done in a second tab (settings, clothes, paint, rounds, a half-done first job) vanished without a word when it was closed. `review/batch-1` 570c9d9 is merged in; after that 1,281 of 1,281 tests pass and `small` was run again on that build. Then 09ec1e9 (the release pipeline) was merged in: 1,304 of 1,304 in its three parts, `tools/test-count.json` raised by the 32 tests of `saves.test.js`, no public file changed.

When the other tab has gone, the first compares three games: what both began with, its own, and the save (`saves.js #join`).

| What changed | What happens |
|---|---|
| only the other tab changed it, and it is small (weapons, settings, clothes, paint, first job, sound, graphics, difficulty) | taken over, in the save **and in the running game** (`game/takenOver.js`), so the next autosave does not undo it. Difficulty applies at the next start; graphics too, and the menu shows it as pending |
| money, cars, the car you drive, tuning, story, reputation, safehouses, records | asked, also when only the other tab changed it: they are never swapped under your hands in the middle of play |
| both tabs changed the same small thing | asked. The pause menu writes all its choices at once, so those are compared one by one. When money, cars and story are equal the buttons say what is new: "NEW: WEAPONS" |
| both changed what the game writes by itself (clock, key hints, resolution, last job's memory) | this tab's stays |
| anything but the clock | the other tab's game is put aside in every case. Three places are for games with only small news, so they never push out one of the five with money or story in them |

**Storage nearly full**: a button that cannot keep both games says so ("THAT WAS NOT DONE: ... NONE IS THROWN AWAY"), and nothing changes. Before, two did nothing and one threw this tab's game away.

**The mouse**: while there is something to choose the game lets go of the pointer and does not take it back until you have answered or pressed OK. The older-release question has no OK, so until it is answered you look round with the bare mouse and a click does not shoot.

The sums on the buttons are now at most 1 s old (were 5 s).

The running game writes its weapons only every 5 s. Before the games are compared it hands in what it has not written yet, so that a shot fired in those seconds counts too (found in the built game).

**Tests**: 7 new; 6 of them fail on 27c6bd8's code, the seventh (small games never push out big ones) guards the new places. `npm test` with `--expose-gc`: 1,258 of 1,258, none skipped.

**In the built game** (final build; Chromium, WebGL, Low, software renderer): `tools/saves-check.mjs` `small` (new), `crash`, `older`, `mistake`, `choice` all pass; `old`, `blocked`, `full`, `damaged`, `newer`, `tabs` were run again afterwards, by session 1 at 870b6bc and by the main session at dbc2dd7 in `review/batch-1`: all pass. `small`: a rifle taken and the sound muted in the second tab, $5,000 earned in the first, the second closed: the first has all three, still after its autosaves and at the next start; with a gun taken in both it asks. Session 7's `forgotten-small`: the inverted look is kept. In that scene the rifle never reaches the save (`counted`: it is not in it while the second tab is still open), because the tab is closed before its first 5 s of game time are over. `caught`: the button answers without Escape. `forgotten`, `readfails` as they should be.

## Limits
1. **Going back to an older release:** it reads the old keys, so the player sees the state from the day of the change. What is earned there is offered as a choice when the new release starts again; the two are not added up.
2. **Two tabs:** the first tab writes its weapons and the clock every 5 seconds, so up to 5 seconds of those can be missing in the second. Browsers have no lock on localStorage: a write in the same few milliseconds as the other tab's start can be lost. Which tab owns the save always comes out the same. A tab that lost the save to one that was really played cannot go on with that progress without loading again.
3. A document that was damaged goes back to the start of the last session.
4. Seen in Chromium only. Not Safari, Firefox, a phone, or WebGPU. No frame rate measured; the save is written as often as before (a few kB, `estimate`).
5. A new key needs a line in `KEYS`; a test reads the source for it. A new shape needs `VERSION` + 1 and a step in `UPGRADES`; there is none yet, the mechanism is tested with made-up steps.
6. Buying in the paint shop, a car or a tune still makes several writes in a row (money first). A crash between them can take the money without the goods, as before.
7. What is put aside in `hb.save.kept` can be had back only by hand (it is text in the browser's storage); there is no screen for it. The last five are held.
8. If only `hb.save` is removed by hand while the game runs, the game writes it again. Clearing all of the site's data is respected.
9. The figures in a choice are money, cars and story jobs. If those are equal, the kinds of things that are new are named, not their amounts.
