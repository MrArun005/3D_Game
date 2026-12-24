# Check of T6, the one versioned save (`review/04-saves`, c525cb0, against 5fdf56e and a23e3a4)

**Verdict: fail, for one reason.** If the browser fails to read the save once while you play, the next autosave replaces the whole save with an almost empty one, and the player is told nothing. a23e3a4 loses nothing in the same test. How often a real browser does this is not known: I made the failure happen, I did not catch one. It fails because the loss is total and final, and because "works at the start and throws later" was on the list to survive.

Nothing was repaired here. Public edition (`VITE_HOSTED=1`), Chromium, software renderer, WebGL, Low, real browser storage. All runs use `?debug`, which gives $50,000 once; a real player would be left with $0 where the table says 50,000.

## The reason: one failed read empties the save

`#ready()` (saves.js) takes "I hold a document, but reading it gives nothing" to mean that the player has cleared the site's data. It forgets everything in memory. But `#get` also gives nothing when the read throws. The next write then sees a document signed by this very tab and writes over it.

In the built game (`browser.mjs … readfails`): $56,000, two story jobs done; `getItem` throws until the game's own autosave has written once, then works again.

| | a23e3a4 | c525cb0 |
|---|---|---|
| right after | all kept | cash, cars and story gone from `hb.save`; no message, state `ok` |
| next start | $56,000, both jobs | $50,000 (the debug gift), **no story**, no message |
| the start after that | the same | `hb.save.prev`, the backup, is the empty one too |

What is left is the old loose keys, from the day of the change, and nothing reads them again. The same happens if the read gives `null` once, or if reads and writes both throw for a moment (`document.mjs`). It does not happen if only writes throw, or if the `localStorage` property itself throws, which is how Chrome is expected to refuse when cookies are blocked (not tried with the real setting during play).

## Two more to decide on before it goes out

1. **A second tab opened by mistake takes the save for good.** Open a second tab, close it while it is still loading, go on playing in the first: $5,000 earned after that was lost at the next start. On a23e3a4 it was kept. The line "OPEN IN A NEWER TAB · THIS ONE NO LONGER SAVES" is up all the time, but the other tab no longer exists, OK hides the line for good, and PLAY HERE INSTEAD does not say that it throws away what you did since.
2. **A key this build does not know is deleted.** `saves.js` says a new key needs only a line in `KEYS`, not a new version. So if a later release adds one and is rolled back, the first start of the older one drops that key from `hb.save`, and the second start from the backup. Read and run in node only.

## What was asked, one by one

| Question | Result | How |
|---|---|---|
| My own old saves from a23e3a4: one with a story job done step by step (MIDNIGHT TOKYO CIRCUIT, the car set down at each checkpoint by script) and a car, gun and tune bought; one with almost nothing; one with `?rpg`, reputation and a safehouse | all three: every stored value in the new document, the game holds the same, old keys untouched, no page error | ran |
| Every key a23e3a4 writes | 27 names in its source, plus the `hb.px.` and `hb.best.` families; all have a line in `KEYS`. 12 of them were in my saves, the others were compared by name only | read, ran |
| Closed in the middle of a write | browser killed four times while writing: the document could always be read. It held the state from the start of the session, 160 to 360 writes behind, because Chromium writes storage to disk late. Not compared with a23e3a4 | ran |
| Storage fills up between two writes | said at once, good save untouched, saved again by the autosave once there was room. The line goes after 15 s although it is still true | ran |
| `localStorage` itself refused during play, then allowed | said so; save kept; the $300 earned meanwhile was not in it at the next start | ran |
| Private window | plays and saves until the window closes; no message | ran |
| Two tabs opened in the same moment | exactly one owns the save, in the game and in 140 orders of events in node. After the owner is closed the other still does not save (see 1 above) | ran |
| PLAY HERE INSTEAD pressed in both | the one that loads last has the save, the other says so; nothing stored is lost | ran |
| Back to a23e3a4 and forward (their limit 1) | back: $51,000, the day of the change. $700 earned there. Forward: $56,000. The $700 is gone and **the player is not told** by either build. It need not be lost: the new build could see that the old keys have changed since it read them, and say so | ran |
| Garbage, wrong types in valid JSON | starts and drives, defaults for those | ran |
| Wrong type for one value inside a good document | that value gets its default, silently, although `hb.save.prev` still has the good one | ran, node |
| A 3 MB value | starts and drives, but can never save, and says so for 15 s | ran |
| `__proto__` keys | nothing is polluted. With `__proto__` as weapon, gun list, car and settings the game does not start, on a23e3a4 just the same. Not a regression, and nobody gets it by playing | ran |
| Cost | 30 s of driving, about 67 frames here: 2 writes and 4 reads, 738 characters, 0.1 ms in all (a23e3a4: 2 writes, 184 characters). No storage call per frame. In node: 2.6 us a write, 0.1 us a read, for an 867-character document | counted, measured |

## Tests

- `npm test` on c525cb0: 1,194 of 1,194 pass, none skipped.
- `test/saves.test.js` on 5fdf56e cannot load, because `core/saves.js` does not exist there. So it shows that the module is needed, not that each test catches its fault. The write-up says this openly.
- Its "cleared while playing" test pins the behaviour behind the failure, but none tests a read that fails after a good start. That is the test to add.

## Not checked

Safari, Firefox, a phone, WebGPU, a real graphics card. Chrome's cookie setting changed during play.

Repeat: `node document.mjs <checkout>` and `node browser.mjs <checkout> <its dist> <dist of a23e3a4> [scenario]`.
