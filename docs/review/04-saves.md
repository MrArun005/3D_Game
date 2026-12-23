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

## Limits
1. **Going back to an older release:** it reads the old keys, so the player sees the state from the day of the change; what the older release then earns is not picked up again later. Keeping both in step would defeat the backup.
2. **Two tabs:** the first tab writes its weapons and the clock every 5 seconds, so up to 5 seconds of those can be missing in the second. Browsers have no lock on localStorage: a write in the same few milliseconds as the other tab's start can be lost. Which tab owns the save always comes out the same.
3. A document that was damaged goes back to the start of the last session.
4. Seen in Chromium only. Not Safari, Firefox, a phone, or WebGPU. No frame rate measured; the save is written as often as before (a few kB, `estimate`).
5. A new key needs a line in `KEYS`; a test reads the source for it. A new shape needs `VERSION` + 1 and a step in `UPGRADES`; there is none yet, the mechanism is tested with made-up steps.
6. Buying in the paint shop, a car or a tune still makes several writes in a row (money first). A crash between them can take the money without the goods, as before.
