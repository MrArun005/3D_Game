# Check of the benchmark suite as the owner would use it, by session 14

**PASS at 211094c.** Both faults found on a843548 are repaired and tried again. Software renderer: no time below says anything about speed.

## The last look, at 211094c
Unpacked from GitHub's archive into an empty folder, then `start.command` and `start.command haze`, a short run of one scene each (WebGL, WebGPU).
- **Game:** the report says "commit 211094c · same game files as a23e3a4", and "commit 211094c · the haze test build".
- **Key:** after five starts, one with the port taken, and after stopping, no key and no folder of the suite is left in the temporary folder; Node's own cache is.
- **Phone address:** tried with real addresses in a closed test network. The page answers on the home address only, not on another one, and the plain page (8813) not from outside. The certificate names that address alone and ends after three days.
- **No browser:** the window now says so and gives the address.
- Its own tests: 23 of 23. Memory equals mine; the middle draws of the two WebGL visits are 1 and 0 apart. On WebGPU the visits were a few frames long and the warm-up was still running: 24 and 11 apart, the known pass between frames.
- Still open, not needed: the check of Node's version, and a sentence when the package server cannot be reached.

What follows is the check of a843548 as it was; the runs marked db6d13d are older. The two "Fails" are the repaired ones.

| Question | Answer |
|---|---|
| Unpacked from GitHub's archive into an empty folder, `start.command` | **Pass** (db6d13d): installs, builds, opens the page, 12 s here with a fast line |
| `start.command haze` | **Pass:** builds in its own folder; the report comes on both backends |
| Counts against mine at the graphics calls | **Pass** on both backends |
| Report page: errors | **Pass:** none in the page; no request to any other address |
| Report page: labels | **Fails:** "Game: undefined" |
| Nothing left outside its folder | **Fails:** a private key stays behind at every start |
| Node missing, port taken | **Pass:** one clear sentence, then it stops |
| Browser missing | No message, but the address stands in the window |

## What had to be repaired (done)
1. **"Game: undefined"** (`suite/report.js`, table "This machine"). A downloaded copy has no git, so `build.commit` is null and the line prints "undefined", in every report he will send. Say "same game files as a23e3a4", "the haze test build", or the first digits of `build.game`.
2. **The key of the phone's certificate stays in the temporary folder** (`tools/serve.mjs`, `certificate`). Each start leaves `nightfall-bench-…/k.pem`, also after Ctrl+C and when the port is taken. Only the owner's account can read it, and it is good for 30 days at his own address, so the danger is small; but he is asked to trust it on his phone. Delete the folder as soon as both files are read.

## Better, not needed
- **Old Node** (tried with 18): Vite does say which version it needs, then 15 lines of its own error follow. `start.command` could ask for 20.19 or 22.12 itself.
- **No line to the package server:** the last words are npm's own ("Exit handler never called!"). One sentence, "Is the internet on?", would help.
- When the port is taken, the browser still opens: harmless, it shows the run that is going on.

## Counts
Two full **Quick** runs on db6d13d, pressed by the button, 16 visits each; haze runs with one scene and one second a visit on a843548. `scripts/suite-check.mjs` counts inside the game's frame.
- **Draws:** the middle value of each visit is the same as mine or 1 apart in most; up to 13 in one, where three draws the shadow map between frames (finding 14-17), which no counter in the game sees. Frame by frame inside the visits: 769 of 791 equal on WebGPU, 1,467 of 1,476 on WebGL; the rest are that same pass, about 100 or 230 draws.
- **In the haze runs** a visit was only a few frames long, so the middle values lie up to 31 apart; frame by frame, 43 of 45 and 157 of 157 are equal.
- **Memory:** db6d13d read 13 to 17 MiB too much on WebGL (files that had arrived but were not yet sent to the chip). Repaired in a843548: 667.7 against 667.7 million bytes at the start of a run, 691.7 against 691.7 at its end; Ultra equal on both backends. On WebGPU within 0.1 for the sum.
- With the mended game (review/00-counters) nothing is counted twice.

## The rest of what he does
- His saved game is put aside and comes back (tried with a purse of 1,234).
- Reports are saved in `results/`. Outside the folder stay: the key above, and npm's and Node's ordinary caches.
- The https page answers, counts as secure, and asks for the phone to be turned (emulated iPhone 15, in Chromium).
- The suite's own tests: 21 of 21.
- `raw/suite/` holds the runs without their single frames.

## Mac-only, read and not run
`open`, `caffeinate -dims`, bash 3.2 and Apple's openssl: I found nothing in the 20 lines that they do not know. Not seen: Apple's openssl making this certificate, Safari accepting it, the firewall's question, a real iPhone, chip timing on a real chip. Not run: Full, One hour of heat, Compare two settings, All 14 options; the seven-scene haze comparison at its real length.
