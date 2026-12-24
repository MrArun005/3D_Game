# The order of repairs for people (slice 4) and city and story (slice 5)

Every proposal that answers a P0 or P1 finding, at commit a23e3a4. Things with the same step number can be done side by side:
they share no file except `main.js`, where each changes a few lines in different places. Each repair brings its own
test, which must fail on a23e3a4 (that is 5-P12, done as we go). "New" tests do not exist yet.

| Step | Proposal | Needs first | Files | The test that proves it |
|---|---|---|---|---|
| 1a | 5-P02 a race that ends and can be won (5-03 **P0**, 5-02) | nothing | `raceCircuit.js`, `main.js` | `raceTrack.test.js`, changed: idle within 15 s of the flag and of leaving; 1st at 45 m/s, not at 25 |
| 1b | 5-P03 shops ready for a job (5-04), then 5-P08 one owner for the marker (5-09, 5-31: P2 now, but small and in the same files) | nothing; one after the other | `robbery.js`, `storyMissions.js`, `mission.js`, `jobs.js`, `main.js` | `crewStory.test.js` with the real shop: till $200 or more. New: every pair of activities leaves one active, with its marker and route |
| 1c | 5-P01 traffic that untangles itself (5-01) | nothing | `traffic.js` | New, from `repro/traffic-watch.mjs`: 20 minutes, 14, 26 and 36 cars, nobody jammed, no contacts. A car is moved only as a last resort, out of sight ([JAMS.md](JAMS.md); trial unfinished) |
| 1d | 4-P01 walking rules with a way out (4-01, 4-02, 4-03, 4-05, 4-06) | nothing | `crowd.js` | `crowdWalls.test.js`, longer: calm, a shot, a carjack; nobody turns twice in a second |
| 1e | 4-P03 hips and feet (4-07, 4-08), then 4-P04 steps when turning (4-09) | nothing; one after the other | `humans.js`, `humanMotion.js`, then `streetPeople.js`, `hero.js`, `officerHuman.js`, `storePeople.js`, `railPeople.js` | `humanMotion.test.js` pointed at the pose the game draws: under 5 cm a step at every angle; a turn in guard as well |
| 2a | 4-P06 the right driver gets out (4-11) | 4-P01 | `crowd.js`, `main.js` | New: ten carjacks, five bodies or more, nobody in view taken |
| 2b | 5-P04 one save with checkpoints (5-05) | 5-P03, 5-P08 | `storyMissions.js`, `garage.js`, `jobs.js`, `main.js`, a new save module | New: reload and arrest at every step of every job; an old save loads |
| 2c | 4-P07 faces and eyes (4-12) | 4-P03 (same file) | `humanLook.js`, `humans.js`, `streetPeople.js` | A sheet of twelve bodies by five faces, judged by people |
| 3a | 4-P02 people use the crossings (4-04) | **5-P01 and 4-P01**; best after 4-P06 | `crowd.js`, `traffic.js`, `districtWorld.js` | New: one crossing a minute at the spawn, none begun on red, nobody driven through, **and the test of 1c again with people crossing** |
| 3b | 5-P05 a choice the player makes (5-07) | 5-P04 | `nextStory.js`, `dialogue.js`, `campaign.js`, `storyMissions.js` | `campaign.test.js`: standing in the ring at the fork starts nothing |
| 3c | 5-P11 something to earn (5-16) | 5-P04; the owner's word on `?rpg` | `garage.js`, `reputation.js`, `main.js` | New: each job once buys about two thirds of what is for sale |
| 3d | 5-P07 recordings, echo, voices (5-08) | nothing; can start any time | `audio.js`, `engine-samples.js`, `radio.js`, `chatter.js` | `tools/audio-audit.mjs`, and somebody listening |
| 4a | 4-P05 a table of citizens (4-10) | 4-P01, 4-P02 | a new file, `crowd.js`, `streetPeople.js`, `looks.js` | New: 24 game hours; one citizen's day, and heads by the hour |
| 4b | 4-P12 somebody comes when a person is hurt (4-30) | 5-P01, 4-P01 | `traffic.js`, `crowd.js`, a new file (my guess) | As in 4-P12: it arrives, also through a queue, and leaves |
| 4c | 4-P09 hits, falls and limps that differ (4-18) | 4-P03 | `humanMotion.js`, `streetPeople.js`, `officerHuman.js`, `hero.js` | New: no joint moves over 20 cm in a frame; four falls from four sides |
| 5 | 5-P06 one job with two ways in (5-07) | 5-P04, 5-P05, and 4-P05 for who remembers you | `campaign.js`, `storyMissions.js`, `improv.js` | New: a script plays both ways; then two people do |

**Longest chain:** 5-P01 and 4-P01, then 4-P02, 4-P05, 5-P06. If time is short, step 1 alone removes the P0 and 11 of the 21 P1.

## Why traffic comes before crossings
Cars never look for people, so 4-P02 has to teach them to brake for people. Every such stop is one more car standing in
a junction, and today that is how a jam begins. The other way round, the test for crossings would fail for traffic's reasons.

## The 30 s respawn: how often would a car vanish in view?
Counted with `repro/respawn-in-view.mjs`: 36 cars, 15 minutes, five places, the real buildings as cover. Trees and
parked cars were not counted as cover, so these are upper figures.
- **227 respawns; 81 (36%) had no building between the car and the lens.** Almost all at two places: 53 of 55 west of the
  spawn, about 95 m off, and 25 of 25 to the north, about 195 m off. At the other three: 3 of 147.
- **Really in the picture**, looking one way: 3.3 cars in 15 minutes on average; west of the spawn 9.6, or one
  every 94 s, and 31 in the worst direction. So the respawn must ask first whether the player can see the car.
- **With that question it is not a cure.** If the player keeps looking at the jam, 18 of 36 cars (north) and 33 of 36
  (Regent Street) stood at the end. If they look round once a minute, none stood over 45 s at any of the five.
- **So:** the respawn was only ever a safety net. In the second trial of 5-P01 it stays only as a last resort, after 90 s and out of your sight ([JAMS.md](JAMS.md)).
  `inView()` in `traffic.js` can ask the question today; it ignores buildings, so it waits longer (2 cars left, west).

## Corrections to the proposals
- 4-P01: also check the spot where the second person of a pair is put down (`crowd.js:188`), the cause of 4-05.
- 4-P04: passing the turn rate is not enough; `humanMotion.js:379` refuses the turn clip in guard, crouch, talk and panic.
- 5-P09 and 5-P10 are not listed: their findings are P2 now.
