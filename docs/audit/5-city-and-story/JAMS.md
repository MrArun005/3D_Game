# 5-01: why the traffic jams, and the repair (proposal 5-P01)

**Unfinished: the session was closed on 2026-12-24 before the last runs.** No game code has changed, and none should before Arun says yes. Not done is marked below.

## Second trial: cars take turns and do not touch

It replaces the repair of the first trial (further down), where the car that "goes first" drove through the one that waited. The rules lie over `traffic.js` in memory (`repro/traffic-manners.mjs`).

![Today and trial, in the game](shots/traffic-in-game.jpg)

Two local browser builds, Low settings with 26 cars, software drawing. The 15 minutes of traffic were stepped by a script, then photographed. A view from above: [shots/traffic-lift-bridge.png](shots/traffic-lift-bridge.png).

### What the numbers say

26 cars. "Jammed" = has stood for over 45 s. Contact = the true rectangles of two cars are more than 5 cm into each other. Near pass = under 40 cm apart at over 1 m/s.

| Trial rules | Runs | Jammed at the end, mean / worst | km/h | Contacts per car and hour | Near passes | Longest stand |
|---|---|---|---|---|---|---|
| Whole bay, 7 fixed places, 20 min | 14 | 0.1 / 2 | 23.7 | 0.00 | 0.15 | 95 s |
| Whole bay, 10 random places, 20 min | 10 | 0.0 / 0 | 21.0 | 0.01 (one) | 0.06 | 124 s |
| Compact plan, 4 places, 20 min | 8 | 0.0 / 0 | 25.1 | 0.00 | 0.16 | 45 s |
| People using the crossings, 10 min | 8 | 1.1 / **9** | 21.3 | 0.00 | 0.06 | **408 s** |
| People on the pavements | 8 | 0.0 / 0 | 22.2 | 0.00 | 0.12 | 67 s |
| Chase at two stars | 8 | 0.0 / 0 | 20.0 | 0.00 | 0.35 | 67 s |
| Wreck left in the road | 8 | 1.4 / **11** | 19.9 | 0.00 | 0.14 | **275 s** |
| Driver who got out | 8 | 0.0 / 0 | 22.1 | 0.03 (one) | 0.12 | 90 s |
| A car you left in the road | 8 | 0.0 / 0 | 22.2 | 0.00 | 0.12 | 114 s |
| You standing in the road | 8 | 0.0 / 0 | 24.3 | 0.00 | 0.14 | 59 s |
| Carjack | 8 | 0.0 / 0 | 24.2 | 0.00 | 0.12 | 59 s |

Nobody turned on the spot in any of these 96 runs. Of 2,988 people who crossed, 1 was driven through and 9 were passed closer than 60 cm.

Today's game, 20 runs each of 10 minutes, whole bay:

| Today | Jammed at the end, mean / worst | km/h | Contacts per car and hour | Near passes | Turned on the spot, per car and hour |
|---|---|---|---|---|---|
| Nothing special | 16.0 / 26 | 18.0 | 8.58 (15.58% of the time) | 5.94 | 25.90 |
| Chase | 17.4 / 26 | 14.1 | 6.98 | 5.00 | 25.00 |
| Wreck | 21.6 / 23 | 10.6 | 5.62 | 3.14 | 17.67 |
| Driver who got out | 14.7 / 25 | 16.8 | 7.34 | 4.73 | 23.67 |
| A car you left | 17.7 / 26 | 16.5 | 9.28 | 6.66 | 22.12 |

**The two tables are not a matched pair.** Today's runs used other seeds (11 to 15), only four places (start, trial, north, regent) and no camera; the trial's used seeds 111 and 112. The matched run of today's game was the part cut off. The difference is far larger than that could explain, but do the matched run before quoting a ratio.

### What still goes wrong

- **Two of 96 runs ended in a jam that was still growing**: people crossing at the lift bridge (9 cars), and a wreck in the west (11 cars). Causes not looked at.
- Earlier versions of these rules locked up at 1 place in 10 or so, each time from a fault in my own rules, found and mended one by one. After each mend I started again on new seeds. Expect a few more such places.
- At very tight junctions of the old grid (three within 60 m, near (1078, 2140)) cars on a side road wait long: up to 738 s in one tuning run, while the main road moves.
- "Put down somewhere else" (`last`) still exists as a last resort: after 90 s, over 60 m away and out of your sight. It was needed 10 times in the 96 runs. If you keep looking at such a knot, it stays.
- 22 of 13,122 ways through a junction still bend back in one point (today 1,816 of 18,007; compact plan 16 of 2,188 against 479 of 3,109). By my own count of every lane and exit, not session 4's.

### The rules, in plain words

1. **Doubled roads.** Many roads in the plan lie on top of one another, so opposite lanes are the same lane. Traffic keeps off the narrower one. The picture and the map stay as they are.
2. **No dead ends** while there is another way out.
3. **Taking turns.** A car leaves its line only when nobody crossing its way is on the junction and there is room behind it. Whoever has waited longest goes next.
4. **Only what is really in my way holds me**: car, cruiser, wreck, person, you.
5. **Something that will not move**: wait 3 s, then steer round it if there is room.
6. **Two that wait for each other**: one steers past, or backs up. Nobody drives through anybody.
7. **Put down only where there is room**, past the junction and not beside a person.
8. **A patrol without a call drives by the same rules**, lights included.

### Session 4's points

1. **Dead ends: agreed.** Traffic there turns round and meets nose to nose; by the lift bridge 73% of today's cars stood in dead ends, 3% with the rules. **Do side streets look empty?** Mostly not: of 431 dead-end pieces 380 are under 40 m, and 229 have parked cars (471 in all); only 2 are over 60 m without one. With the doubled roads, 609 of 2,915 pieces get no traffic (27.5 of 235.2 km), 348 of them with parked cars, 9 long ones without. A resident who drives in and stops would be a good later addition; it is not needed for this.
2. **Drives through the other car:** gone, see rule 6.
3. **Rectangles, not centres:** done.
4. **Paths that turn back:** figures above.
5. **Crossing and turning cars:** rule 3. Two contacts in 96 runs.

### When it is done: what a player can see

- Cars in a queue stand with a gap of about 4 m and set off one after another.
- At a junction they take turns. Nobody drives in without room to leave.
- No car turns on the spot. No car drives through a car, a person, a wreck or you.
- Stand at any junction for ten minutes: nobody waits for more than two minutes, and no queue only ever grows.
- A crash is steered round when there is room.
- No car appears or disappears in view.

By numbers: 0 cars jammed after 20 minutes in every run (not reached: two of 96), contacts under 0.05 per car and hour, no contact within 100 m in view, nobody turning on the spot. Whole bay and compact plan.

### Not done

- Trial runs with 8, 14 and 36 cars, on the 12 m streets, and with a third buses. Today's figures for these are in `repro/traffic-watch-runs.json`.
- Today's game on the trial's seeds and places, and on the compact plan.
- **Cost.** The rules need more computing: about 1.0 to 1.1 ms a step against 0.45 ms in the browser build here, while other programs were running. On this machine only; it must be measured and brought down before building, or it breaks the frame-rate rule. No draws are added.
- Frame rate, and anybody playing it.

### Run it again

```
R=$PWD/docs/audit/5-city-and-story/repro
RULES=line+pair+fold+bend+place+mine+patrol+people+cross+round+give+last NODE_OPTIONS="--import $R/traffic-rules.mjs --import $R/traffic-manners.mjs" node $R/traffic-watch.mjs --what=plain --places=start,lift,any111 --from=111 --seeds=1 --mins=20
```

Leave RULES empty for today's game. `--plan=compact`, `--what=cross,people,chase,wreck,rage,left,you,jack`, `--cars=8,14,36`, `--street=12`, `--buses=1`.

---

# The first trial (superseded; its causes A, C and E still hold)

On paper only. No game code has changed, and none should before Arun says yes. Taken on 2026-12-24 with `src/game/traffic.js` as it is in 71c506f (the same file as in a23e3a4). Everything here is counted in node, with no browser and no screen. It says nothing about frame rate.

## In short

- **Today**: stand still for half an hour with 26 cars about, and on average 21 of them have not moved for over 45 s. That is over six places and five seeds.
- **What starts most jams is a fault in the paths.** At some junctions a car's path goes back on itself. The car turns round on the spot and stands nose to nose with the next one.
- **What makes a jam last is that nobody ever goes first.** Two cars that wait for each other wait for ever, and the queues behind them fill the next junctions.
- **With three small repairs tried out, nobody was jammed** at any full minute of any run: 120 runs of 30 minutes, with 8, 14, 26 and 36 cars. No car is taken off the road for it.

## How it was measured

Session 4's method, places and seeds (`docs/audit/4-people/base/traffic.mjs` at 7170e98): the whole bay, the real fleet with buses, 60 steps a second, 30 minutes, five seeds, six places. A car is "jammed" when it has stood for over 45 s. The trial repairs are laid over `traffic.js` in memory (`repro/traffic-rules.mjs`). With none switched on, all 30 runs come out byte for byte like the game without it.

A second, separate check (`repro/traffic-knots.mjs`) runs the compact plan for 15 minutes, 50 runs for each number of cars (five places, ten seeds, the game's own 4242 among them), and notes which car holds which.

## The causes, and how much each explains

26 cars, 30 runs each. "Alone" is one cause repaired and the rest as today.

| Repaired | Jammed after 15 min, mean | After 30 min, mean | Runs with a jam at the end | Mean speed, km/h | Time inside another car |
|---|---|---|---|---|---|
| nothing (today) | 17.7 | 21.2 | 27 of 30 | 10.5 | 10.33% |
| A alone: paths that go back | 7.1 | 15.2 | 20 of 30 | 18.9 | 5.33% |
| B alone: cars that are not in my way | 14.1 | 20.7 | 27 of 30 | 13.3 | 5.77% |
| C alone: nobody goes first | 0.0 | 0.0 | 0 of 30 | 26.2 | 0.24% |
| E alone: put down without room | 16.4 | 20.6 | 27 of 30 | 11.7 | 1.68% |
| A and B | 5.8 | 12.3 | 17 of 30 | 20.6 | 3.59% |
| A and C | 0.0 | 0.0 | 0 of 30 | 27.0 | 0.07% |
| B and C | 0.0 | 0.0 | 0 of 30 | 26.4 | 0.14% |
| A, B and C | 0.0 | 0.0 | 0 of 30 | 26.9 | 0.08% |
| **A, C and E (proposed)** | **0.0** | **0.0** | **0 of 30** | **27.1** | **0.02%** |

**A. The path goes back on itself** (`#extendGraph`, traffic.js:741 on). A turn ends up to about 18 m into the next road. If that road has a bend point nearer to the junction than that, the path then goes back to the bend point and forward again. On the compact plan this is so for 41 of 994 directions of travel, by up to 17 m. The car turns round on the spot, twice.
- It takes away 60% of the jammed cars after 15 minutes and 28% after 30.
- In 233 of 363 jams on the compact plan, one of the cars at the heart of it had turned round like this within the minute before.

**B. A car that is not in the way counts** (`#leaderLimit`, traffic.js:2007 on). The straight test asks only whether something is within 2.2 m to either side ahead, not which way it is going or whether my path leads there.
- Alone it takes away 20% after 15 minutes and 2% after 30. With A and C repaired it adds nothing. **Left out.**

**C. Nobody goes first.** 316 of the 363 jams begin with two cars nose to nose, each held by the other. A stuck car only sounds its horn (traffic.js:1446).
- This is what makes a small knot last and grow: with it repaired, no jam lasts, whatever else is wrong.
- **C alone would only cover up A.** Cars would then turn round on the spot three and a half times as often as today (349 times a run instead of 99, because they keep moving), and somebody would have to be let through 11 times a run. With A repaired too it is 0 times and 0.5 times.

**E. Cars are put down on top of each other** (`#crowded`, traffic.js:538). The check for room is only made when one of the two is a bus. Of the times two cars came to stand in the same place, 1,970 of 2,292 began like that. This is what session 4 saw at (2487, 1034): the pile only grows large where a jam holds it.

**D. Tried and dropped: keep the junction clear** (nobody drives in without room behind it, or while somebody is crossing). An earlier run with a rough version of this rule and A gave 18.4 jammed cars after 30 minutes; A alone gave 15.2. A better version might do well, but the figures do not ask for it. The older proposal had it as part 2.

## Where

Compact plan, today's game, 150 runs, 363 jams. Three junctions hold two thirds of them:

| Junction | Jams that began there |
|---|---|
| 16 (2208, 1451) | 93 |
| 3 (2192, 1266) | 92 |
| 14 (2188, 1235) | 56 |
| 161 (2484, 1027) | 36 |
| 20 (2199, 1828) | 22 |
| 18 (2208, 1667) | 21 |
| 1011 (2223, 1236) | 14 |
| 1019 (2505, 1028) | 12 |

One to look at: standing on the road at the spawn, seed 4242, 26 cars. After 173 s car 0 and car 17, which has just turned round, stand nose to nose at junction 16. After 15 minutes 24 of 26 cars stand.

## The repair

All in `src/game/traffic.js`, plus one test.

1. **A: no path goes back.** Remember how far into the road the turn ended; leave out bend points before that.
2. **C: somebody goes first.** When cars have waited for each other in a ring for 6 s, the one with the lowest number goes, at walking to jogging pace (3 m/s), and only when its light allows it. Nobody is removed.
3. **E: a car is put down only where there is room**, as a bus already is.

**Dropped from the older 5-P01:** taking a stuck car away after 30 s. It hides a jam rather than ending it, it needs a check of what you can see, and it is not needed.

**What it costs:** one number per path and one per car, and a walk along the ring only for a car that has stood for 6 s (estimate, from the code). No draws. Cars that move cost more than cars that stand; nobody has measured that on a real computer.

## When it is done

**By numbers** (session 4's script, same seeds, before and after):

| Cars | Jammed after 30 min, today, mean | Tried repair | Accept |
|---|---|---|---|
| 8 | 3.8 of 8 | 0 | 0 in every run |
| 14 | 10.8 of 14 | 0 | 0 in every run |
| 26 | 21.2 of 26 | 0 | 0 in every run |
| 36 | 31.0 of 36 | 0 | 0 in every run |

- Nobody stands for over 60 s unless a light, the player or a driver who has got out holds them (tried: 40 s at most; today 30 minutes).
- The next three are means over the 30 runs for each number of cars; in brackets also the worst single run of the trial.
- Mean speed 25 km/h or more (tried: 26.5 to 28.1, worst run 24.8; today 8.9 to 20.3).
- Two cars in the same place for under 0.1% of the time (tried: 0.04% at most, worst run 0.36%; today 2.3 to 11.4%).
- No path goes back on itself, on the whole plan, in every direction.
- Hard braking for no reason stays under 2 per car and hour (tried: 1.1 at most, worst run 3.1; today 0.3 at most, when hardly anybody moves).
- The new test fails on today's `traffic.js`, and `npm test` passes, the police tests among them: cruisers drive on the same paths.

**By eye:** stand at junctions 16, 3 and 14 for ten minutes each with 26 cars. No car turns on the spot. When two cars meet, one goes, and it does not drive through the other. **This is the weak point of the trial:** the car that goes first may brush through the one that waits. It was in the same place as another 76 times in 150 runs of 15 minutes. The real repair should let it steer round, or the other one back up; if it cannot, that has to be shown to Arun, not left out.

**In play:** park at the spawn for 15 minutes, then drive round the block. Then a chase at two stars through junctions 16 and 3, a carjack in a queue, a crash with a driver who gets out, and one courier job.

## Not known

- No people were in these runs. Cars do not look for people today, and a crossing in use will hold cars.
- Police in a chase, crashes and carjacks were not run with the trial repair.
- The 12 m streets of the trial road: the two directions are 6 m apart there instead of 9. Not run. Run the same script again once that street exists.
- The compact plan was run without buses, the whole bay with them.

## Run it again

```
RULES=fold+turn+room node --import ./docs/audit/5-city-and-story/repro/traffic-rules.mjs docs/audit/5-city-and-story/repro/traffic-knots.mjs all 14,26,36 4242,1,2,3,4,5,6,7,8,9 15 v
RULES=fold+turn+room NODE_OPTIONS="--import <full path>/repro/traffic-rules.mjs" node docs/audit/4-people/base/traffic.mjs --cars=8,14,26,36      # on the branch audit/4-people
```

A is `fold`, B `own`, C `turn`, D `box`, E `room`. Leave RULES out for today's game. The single runs are in `repro/traffic-runs.json`; the row for D is from an earlier run and is not in it.
