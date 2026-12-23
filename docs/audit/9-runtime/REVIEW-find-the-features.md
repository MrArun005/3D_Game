# Review: branch `fix/find-the-features` (94ec940, then 864974c) against `main` (a23e3a4)

**Verdict: good to merge after one small fix.** The fault: below 50 frames a second, the backflip lesson works once
and then fails on every later try until the page is reloaded. Releasing it is the owner's decision.

What it is: one commit, 17 files, +195 / -24. The pause menu gets three "try it now" buttons (backflip, swim, back to
my car). A line at the bottom names one key at a time. Bicycle flips turn as fast as the jump needs, and the bars help
you up the middle of a ramp. First person works in the water. The commit message names all of this.

## Must fix first

1. **The lesson remembers the last jump** (`src/game/tryIt.js:44`; ran, twice).
   `flew` is cleared only if the first frame of the step is shorter than 0.02 s, and `start()` does not clear it.
   At 50 fps or less it stays true from the last jump, so the lesson says TRY AGAIN while you are still on the ramp.

   | Played by script in the built game | 1st try | 2nd try |
   | --- | --- | --- |
   | 60 frames a second | landed | landed |
   | 30 frames a second | landed | "TRY AGAIN: HOLD S AS YOU LEAVE THE RAMP" before take-off (flip 0, 7.4 m/s, on the ground) |

   The class alone, run in node: right at 120 and 60; wrong on the second try at 50, 40, 30 and 20.
   Fix: set `this.flew = false` where the step becomes `flip` (`tryIt.js:42`) and in `start()`; drop the 0.02 test.
   Add a test that does the lesson twice at 1/30 s. The present tests do it once.

## Should fix, same day

2. **Two texts teach the opposite of the lesson.** The lesson says hold S until you land, and that is right with the new
   flip. The menu still says "Backflip: let go to land" (`src/ui/menu.js:15`) and the riding hint "LET GO TO LEVEL OUT"
   (`src/game/cycling.js:27`). (read)
3. **V does nothing you expect while Shift is held.** Shift+V is the video angles (`src/game/input.js:260`). The new line
   offers V to people it has just told to hold Shift to swim faster or to sprint. In the script, V with Shift held did not
   give first person. (ran, cause read)
4. **"Back to my car" in the car says nothing** (`src/main.js`, `goTry`: a bare `return`). (read)

## Worth knowing

5. A try is allowed during a timed job, a story step or an online room: `goTry` checks police, trains, death, scenes and
   race mode only. It is a free teleport of 300 to 660 m. (read, not tried)
6. On a phone, the same step twice shows no message, because `trySaid` is not cleared by `goTry`. (read)
7. A flip begun more than about 0.4 s after leaving a 9 m/s jump does nothing now, where it used to crash you. That is
   the kinder choice, but S then looks dead. (ran in node)
8. The second commit (864974c) only puts `package.json` back to UNLICENSED, while LICENSE and README say MIT.
   The licence is the owner's to settle. The code is the same as in 94ec940, so everything here holds for it. (read;
   the tests and the play-through ran on 94ec940)

## What was run

- Full suite on the branch: **1,179 tests, 1,179 pass** (main: 1,173 of 1,173).
- Public build: exit 0. No page error in either play-through.
- `node docs/audit/9-runtime/play-fix.mjs <dist> <pictures> 16.667`, then `33.333`: menu, button, then the keys the line
  names. Swimming went through all three lines. "Back to my car" put the player beside the car. With two stars the try
  was refused.
- Pictures: `review-menu.jpg`, `review-backflip-air.jpg`. Black water in such pictures comes from the measuring script.

Not checked: a real thumb, a gamepad, how the flip feels, any real frame rate.
