# 5. City and story: traffic, police, combat, missions, money, multiplayer, sound

All 40 files were read whole. The full test run passes (1,173 of 1,173). The claims below marked "run" come from
driving the game's own code in node, on the compact city. Findings are in `findings.json`: 3 P0, 9 P1, 18 P2.
P0 by the audit's common scale: 5-02 (a race nobody can win), 5-03 (the story stops until a reload), 5-05 (progress lost).
5-04 stays P1: the till fills by itself if you leave the shop for five minutes.
The cross-check of slice 4 is in `cross-4-people.json`.
Repairs are in `proposals.json` (13), and `repro/` holds the scripts, so anybody can repeat the runs.
Everything is about commit a23e3a4; `src/` on this branch is the same.

**Labels.** Cars, seconds of game time, places, money and hits are `counted` from the game's own rules and carry over
to a player's machine. The 0.05 ms below is this container's processor, not a player's. Nothing here is from a
`real GPU` or a `software renderer`. Costs in the proposals are `estimate` unless they say counted.

## How it works, and what hangs on it
- **`main.js` is the hub.** It makes every system here, hands them to each other and calls them once a frame. Shots,
  arrest, death and the "is the player free" test live there, not in these files.
- **Traffic and police** are one class (`traffic.js`, 2,090 lines). Cars follow a path through the road graph and despawn
  320 m away. Police decisions are pure functions in `policeAi.js`. In node an update with 18 cars costs about
  0.05 ms and does not grow over 20 minutes. That is the logic only, not the drawing.
- **Stories** are data (`storyMissions.js`, `campaign.js`) run by `StoryManager`. It shares one ring marker (`Mission`)
  with the G jobs and the checkpoint run. That sharing causes 5-09 and 5-13.
- **Shops** (`robbery.js`) hold the till and the loot. Money is banked only once the police have lost you.
- **Sound** is made in code from noise and oscillators. Speech is the browser's own voice.
- **Rooms** are peer to peer. Only car positions, race signals and chat are sent.

## Every mission, start to end
Played in node by following the offer of the street ring, with each step's condition met by the script:
first job (counted as done, not played), crew 1-4, campaign 1-8, 9a, 10, 11, heists 1-3, bounty, tokyo, stand-off, race.
| Question | Answer |
|---|---|
| Can each start? | Yes. 9b starts only from the phone, and 9a closes it (5-06). |
| Can each finish? | All that were played finished. `camp_9b` and its versions of 10 and 11 were read, not played. |
| Can one get stuck? | Crew 1 stands still at an empty till until you have been outside for 5 minutes (5-04). |
| Can each fail? | Arrest and death end any job; some also have a clock or a damage limit. `race_1` cannot be lost otherwise. |
| Recover after failing? | Only the first job. The rest start again from step 1 (5-05). |
| Resume after a reload? | Only the first job. |
| Are the places reachable? | Yes in the compact city. Three steps lie outside it, at the beach the train goes to. |

## Against the directive
**Section 7, traffic and police**
- Exists: lights, lanes, following, giving way to sirens, horns, drivers who get out and argue. Police: witnesses,
  patrols, search by last sighting, cover, arrest on foot, roadblocks, helicopter, entry into shops and stations.
- Run, police: standing still ends in arrest after 21 to 43 s at 1, 3 and 5 stars on both difficulties. Running in a straight
  line on easy cleared the stars in 33 to 86 s in 8 of 9 runs. This used the road plan without buildings.
- Broken: traffic jams for good (5-01).
- Partial: cruisers off the road drive through buildings (the notes say so); consequences do not last.
- Absent: other emergency services, and any memory of what you did in a district.

**Section 8, player gameplay**
- Exists: five guns with recoil and spread, grenades, fist fights with a guard, armour, hold-out and range, focus.
- Partial: progression (5-16), gun balance (5-10), aim help on a gamepad (5-21), damage without a last stage (5-26).
- Broken: the raceway race (5-02).
- Absent in this slice: stealth as something you do, a cover move, melee weapons.

**Section 9, story and audio**
- Exists: a written cast and campaign, meetings in the street with camera cuts, remarks on how you play, one fork.
- Partial: branching (one fork, decided by the ring), scenes (several jobs have none), footsteps by surface (yours only),
  district sound beds, sound placed left and right.
- Absent: dialogue choices, other ways to do a job, relationships, checkpoints outside the first job, recordings,
  reverb, music that follows the action, voice actors.

## The five that matter most
1. **Traffic locks up (5-01).** With the player in one place, 12 to 16 of 18 cars stood still after 15 minutes in all
   five places tried; with 24 cars, all 24. Two cars face each other and neither may go.
2. **The raceway race cannot be won (5-02).** At more than twice the rivals' speed the player is still 6th.
3. **One race turns the story off (5-03).** The race never goes back to "idle", so the ring and the calls stop until a
   reload.
4. **Failure and reload cost the whole job (5-05), and Crew 1 can open on an empty till (5-04).** The second is on the
   new player's path: the first job robs the same shop.
5. **The story's one choice is made for you (5-06), and money buys little (5-16).** $384,500 of rewards, and the dearest
   car sold costs $4,200.

Numbers 2, 3 and 4 (the till) are small repairs. Together with 5-09 and 5-10 they would be a good first day.

## Where the notes, comments or directive are wrong
- `multiplayer.js:13`: traffic and police are not the same for both players (5-12).
- `traffic.js:196`: "easy: 40% of it"; `difficulty.js` uses 0.6. `traffic.js:1348`: "two and a half times faster"; it is 1.5.
- `intel.js` claims no allocation per frame; it joins two lists on each one (only with `?rpg`).
- `raceCircuit.js` says standings are P1 to P6; the player's is always P6 once the rivals are moving.
- CLAUDE.md speaks of reputation perks as part of the game. They exist only with `?rpg`.
- CLAUDE.md's test count (536, dated 2026-09-23) is out of date; there are 1,173.
- Directive 8 lists police behaviour for improvement. Search and arrest are among the soundest parts here; traffic,
  race and retries need the work first.
- Directive 9 says not to rely on browser speech without saying so. The code does rely on it, for every voice.

## Persistence
Kept: finished jobs, first job's step, cash, job count, cars, worn car and its look, tuning, nitrous, guns, clock,
best times, settings. Not kept: the job you are on, stars, loot not banked, where you are, the state of the shops.

## Not checked, and why
- **Nothing was heard.** No sound was played or judged; the sound findings are about what the code does.
- **Nothing was seen in a browser.** Scenes, HUD, hit feedback and the look of a jam were not watched.
- **No frame rate.** This machine has no GPU.
- **The jam was run without pedestrians, buildings or road rage,** at 30 steps a second. The rule that causes it
  is the game's own, but how soon it shows in play may differ.
- **Buildings were left out of the police runs,** so sight lines were longer than in play.
- **No room was joined.** 5-11 is from reading; the relay library's own checks were not tested.
- **Dents (5-18)** were run on a stand-in box, not a real car body.
- **Pad and touch** were not tried.
