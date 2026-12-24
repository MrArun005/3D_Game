# Second check of the saves (`review/04-saves` at 27c6bd8, alone and merged with `review/batch-1` b0072b8)

**Verdict: one point fails, a small one. Everything the first check failed is repaired.** A second tab in which only small things were done loses them without a word, and today's release (a23e3a4) keeps part of them. No way was found to lose money, cars, story or records while the game says all is well.

The first round is in `README-first-round.md`. Public edition, Chromium, software renderer, WebGL, Low, real browser storage, unless it says otherwise. No frame rate was measured. Nothing was changed on the author's branch.

## What fails: small things done in a second tab

Two tabs open. In the second: look inverted in the pause menu, a rifle taken without paying, no money earned. The second is closed and the first comes to the front again (`browser.mjs … forgotten-small`, ran):

| | a23e3a4 | 27c6bd8 |
|---|---|---|
| look inverted, at the next start | **kept** | **gone** |
| rounds in the rifle, at the next start | gone | gone |
| does the player hear of it | no | no |
| put aside in `hb.save.kept` | there is no such thing | **no** |

- The same in node for clothes, car paint, graphics and difficulty, and a FIRST TRAIN OUT job half done (`second.mjs`, ran). `$1` earned is enough to be asked. In the real game changing cars counts as played too, because it also writes the tuning.
- The author names this in limit 9, for rounds and settings. It is wider than that, and it also happens the other way round: a tab forgotten since yesterday takes back the settings, clothes and guns of today's play when today's tab is closed.
- It is also against the rule at the top of `saves.js`, that a document this page did not write is put aside before something different is written over it: `#retake` and `#ours` compare only the twelve values in `WORTH`.
- Least that would do: a value only the other tab has changed keeps the other tab's value, and the other document is put aside whenever it differs in more than the clock. The running first tab must then also take the values over, or its next autosave writes its old weapons again.

## Smaller, for the author to decide

1. **Storage nearly full** (room for the save, not for a second game; node, ran). PLAY HERE WITH THIS TAB'S PROGRESS and both answers to the older-release question do nothing, and nothing says why. PLAY HERE WITH THE OTHER TAB'S PROGRESS loads again, and this tab's game is not put aside. Rare: the browser gives 5 MB and a save is about 1 kB.
2. **The mouse is caught while you play**, so the question can be seen but not clicked until Escape is pressed; the line does not say so (`caught`, ran). The question is up over the title too.
3. **The game not chosen is kept whole, but a player cannot get it back**: it is text in the browser's storage (their limit 7). It leaves after five more games put aside.
4. The sums on the buttons can be up to 5 s old.

## What was asked, one by one

| Question | Result | How |
|---|---|---|
| "together": slow machine or stuck save? | **Slow machine.** With 900 s of patience it finishes in 7 min 25 s: one tab has the save, the other says so, nothing is lost | ran |
| "cost": 0 storage calls at session 1 | **Counts properly here**: 30 s of driving, 72 frames: 2 writes, 4 reads, 830 characters, 0.1 ms (a23e3a4: 2 writes, 184 characters). The write does happen. Why it was 0 there is not known; `suspected`: the game autosaves on its own clock, and a game that is paused or draws too few frames in 30 s does not reach the 5 s | counted; the cause suspected |
| My other scenes | readfails $56,000 and both jobs at every start; glance $56,000; getter $56,300; fills says so for as long as it is true and saves again after; back asks; oldsaves all the same; kill always readable, but at the state of the session's start in three of four, as in the first round (Chromium writes to disk late); private as before | ran |
| Is the game not chosen really recoverable? | Yes, whole, in all four choices: put back by hand it starts with its money, cars, story, settings, guns and paint (`restore.mjs`). By hand only | ran, node |
| Does a player see which is which on a phone? | Yes. Both are named in words with money, cars and story, both buttons can be tapped, nothing lies over them (844 x 390 and 667 x 375). On the smaller one the box takes a third of the screen and covers PHONE, EXIT, MAP and pause until OK folds it. Buttons are 32 px high. Picture: `choice-small-phone.jpg` | ran, touch emulation, no real phone |
| A browser without Web Locks | Taken back after 3 minutes of silence; a tab that was only paused and goes on is told so, and its money is put aside. Locks that refuse: the same | ran, node |
| An old release after the new one | Asked each time it was played, never twice for the same; not answered = asked again, nothing lost; both answers right | ran, node; asking also in the browser |
| Do `hb.save.wait` and `hb.save.kept` fill the storage? | No. `wait` is one document and goes with the next good write; `kept` holds five. After 40 rounds with a save of 35,129 characters `kept` held 191,231 | counted, node |
| Random run of my own, not theirs: up to three tabs, failing reads and writes, crashes, with and without locks | 270,000 steps, three seeds: never two tabs that both save, never "ok" for something that was not in the save, no finished job lost while `kept` had room | ran, node |
| WebKit | The save and its line, in a page of their own: the same as in Chromium (two tabs, closing, choice, full, failed read). The built game starts, earns, and has the money after loading again. **WebKitGTK 2.52.6 on Linux, which is not Safari**: the iPhone's own rules (deleting storage after 7 days, a tab thrown out of memory) were not seen | ran |
| `npm test` | 27c6bd8: 1,204 of 1,204, none skipped | ran |
| Merged with batch 1 (b0072b8) | no conflict; 1,248 of 1,248 with `--expose-gc` (without it one of batch 1's own skips itself). In the built merged game the author's `old`, `choice`, `mistake` and `older` all pass | ran |

## Not checked

Safari itself, Firefox, a real phone, WebGPU, a real graphics card.

Repeat: `node document.mjs <checkout>`, `node second.mjs <checkout> [seed]`, `node restore.mjs <checkout>`, `node browser.mjs <checkout> <its dist> <dist of a23e3a4> [scene]`, `node choice.mjs <dist> <folder>`, `xvfb-run -a node webkit.mjs <checkout> <dist> <folder>` (Ubuntu packages `webkit2gtk-driver` and `xvfb`).
