# Third check of the saves (`review/04-saves` at 4b9b86a, tests also at 870b6bc)

**Verdict: passes.** What failed in the second check is repaired, and the four smaller points it was asked about too. No way was found to lose anything without a word.

Only the points of the second report were looked at (`README-second-round.md`; the first is `README-first-round.md`). 870b6bc is 4b9b86a with the release branch merged in; no game file differs between them (counted), so what was seen in the browser holds for both. Public edition, Chromium, software renderer, WebGL, Low, real browser storage. No frame rate was measured. Nothing was changed on the author's branch.

| Point of the second check | Now | How |
|---|---|---|
| Small things done in a second tab, then closed | **Kept.** Guns, settings, clothes, paint, graphics, difficulty and a half-done first job are in the save, and the other game is put aside every time (before: neither) | ran, node (`second.mjs`) |
| Does the running first tab follow, or write its old values back? | **It follows.** Paint, gun and first job had changed in the running game 25 s later; another choice in the pause menu kept the look inverted; the sound key went from muted to sounding; the wardrobe opened with the other tab's clothes. $5,000 earned in the first tab at the same time stayed. The next start has the money, paint and gun; the rest was read from the save | ran, browser (`running`, new; the author had clothes, paint and the first job in node only) |
| The same with two real tabs | Kept. Their `small` passes, also with a gun taken in both: it asks | ran, browser |
| Storage nearly full | All four answers now refuse, nothing is dropped, the question stays. That the buttons say so was read, not seen | ran, node; `read` |
| The mouse is caught while there is something to choose | It is free, the first click on the button answers | ran, browser (`caught`) |
| Sums on the buttons 5 s old | Renewed every second | `read` |
| `$1` earned in the second tab | Asked. Nothing is put aside until the answer, as the author says | ran, node |
| Random run: up to three tabs, failing storage, crashes | 270,000 steps, three seeds: never two tabs that both save, never "ok" for something not in the save, no finished job lost | ran, node |
| The game not chosen, put back by hand; damaged documents; failing reads | As in the second check (`restore.mjs`, `document.mjs`, which the author had not run again) | ran, node |
| All tests | 4b9b86a: 1,281 of 1,281. 870b6bc, by the release's own test step in three parts: 1,304 of 1,304. None skipped | ran |

## Corrected in our own scripts

`forgotten-small` closed the second tab before the game had saved the rifle once, as the author found. It now waits for it, and the rifle is kept.

## One thing left, harmless

A question that need not be asked: if the first tab had never saved its weapons when the second one started (the first 5 s of the first game ever), both count as having new weapons, and the player is asked with NEW: WEAPONS on both buttons. Nothing is lost. `node first5.mjs <checkout>` shows it (ran, node; also seen in the browser).

## Not checked

The author's `old`, `blocked`, `full`, `damaged`, `newer`, `tabs` in the browser on this version (nobody has run them again; the same cases passed in node). Safari, Firefox, a real phone, WebGPU, a real graphics card. A wardrobe that is open in the first tab at the moment the second one closes.

Repeat: `node second.mjs <checkout> [seed]`, `node restore.mjs <checkout>`, `node document.mjs <checkout>`, `node first5.mjs <checkout>`, `node browser.mjs <checkout> <its dist> <dist of a23e3a4> running` (or `caught`, `forgotten-small`).
