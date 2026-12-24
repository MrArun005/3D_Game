# V00: the game before any road is changed

Taken on 2026-12-24 for the visual plan (task V00). Game code: a23e3a4, whole bay as in the public edition. Every figure is `counted`: the game's own code run in node, no browser, no screen. None of it says anything about frame rate.

## What it says

1. **Traffic locks up in most places.** After 30 simulated minutes, half or more of the cars had stood still for over 45 s in 94 of 120 runs. With 8 cars (a phone) it was 17 of 30 runs, with 14 cars 24 of 30, with 26 cars 26 of 30, with 36 cars 27 of 30. Around the start with 26 cars, all 26 stood still at the end in every one of five runs. East of the start it mostly kept moving: the middle run had nobody standing, whatever the number of cars.
2. **The runs differ a lot.** At the start with 26 cars, 3 to 22 cars stood after 5 minutes. One run before and one run after a change prove nothing: compare all five seeds.
3. **The trial street itself hardly jams.** At most 4 cars stood within 30 m of it at the end (three runs with 36 cars, and one single car in a run with 14). The streets round it jam, so few cars get through: about 20 to 25 an hour in the middle run when you stand there.
4. **Hard braking with nothing ahead is rare:** 0 to 1 per car and hour in the middle run. Nearly all hard braking is at lights (about 125 per car and hour where traffic flows). In jammed places the figure is low only because nobody moves.
5. **Police reach you, if they reach you, about 5 to 16 s after the crime** (middle run, by place and stars), and at the latest after 69 s. With one star nobody came within 25 m in 19 of 80 runs.
6. **All 50 story steps by car that touch Little Tokyo can be driven to, in all three runs each.** None of the shortest ways uses the trial street. The three junctions on it can still be picked by chance for a courier, fare, getaway or race.
7. **Cars can end up inside each other in a jam.** In the worst run, over ten stood on the same spot at (2487, 1034).

## What to compare after a change

Same commands, same seeds, on the commit V10 starts from ("before") and on the changed one ("after"). That commit may no longer be a23e3a4: if the traffic has been repaired by then, take these figures again first, because jams this heavy hide the effect of a narrower street.

```
node docs/audit/4-people/base/traffic.mjs --cars=8,14,26,36 --out=traffic.json    # about 10 minutes on 4 cores, prints the gap by vehicle too
node docs/audit/4-people/base/police.mjs --out=police.json                        # about 5 minutes
node docs/audit/4-people/base/missions.mjs --out=missions.json                    # about 2 minutes
```

Repeated with the same seeds: 4 traffic runs, 32 police runs and the whole mission list came out identical, digit for digit. Every single run, with its minute-by-minute counts, is in `base/traffic.json` (`standing`: one number a minute), `base/police.json` and `base/missions.json`.

## Traffic

Five seeds, 30 minutes each, 60 steps a second, with the street's real fleet (buses and cabs included). Figures are the middle run, then lowest to highest. "tour" is you going round a loop past the trial street at 43 km/h, on the pavement side; elsewhere you stand still on the pavement. Places: start (2341, 1400), trial (2088, 1500), east (2618, 1500), north (2510, 1190), regent (2400, 1750), each moved to the nearest pavement. The game only keeps cars near you, so "the whole district" is these places taken together.

| You stand at | Cars | Standing after 5 min | 15 min | 30 min | of these in Little Tokyo | within 30 m of the trial street | Crossings with a standing car in the middle | Longest stand, min | Mean speed, km/h |
|---|---|---|---|---|---|---|---|---|---|
| start | 8 | 0 (0 to 3) | 5 (0 to 8) | 7 (0 to 8) | 0 (0 to 8) | 0 (0 to 0) | 1 (0 to 2) | 20.5 (0.2 to 27.6) | 12.3 (7.0 to 28.5) |
| start | 14 | 4 (0 to 8) | 9 (0 to 14) | 14 (13 to 14) | 0 (0 to 13) | 0 (0 to 0) | 2 (1 to 3) | 26.5 (10.7 to 30.0) | 11.4 (4.0 to 21.8) |
| start | 26 | 16 (3 to 22) | 26 (21 to 26) | 26 (26 to 26) | 15 (9 to 26) | 0 (0 to 0) | 3 (1 to 5) | 29.1 (25.9 to 29.7) | 4.1 (2.3 to 8.0) |
| start | 36 | 21 (12 to 27) | 35 (30 to 36) | 36 (33 to 36) | 22 (0 to 36) | 0 (0 to 0) | 3 (3 to 3) | 29.6 (27.2 to 29.7) | 4.2 (3.1 to 7.8) |
| trial | 8 | 0 (0 to 4) | 5 (0 to 7) | 8 (4 to 8) | 1 (0 to 6) | 0 (0 to 0) | 2 (1 to 4) | 24.1 (10.1 to 29.9) | 10.3 (4.5 to 22.1) |
| trial | 14 | 4 (0 to 12) | 11 (11 to 14) | 14 (13 to 14) | 8 (2 to 13) | 0 (0 to 1) | 4 (1 to 6) | 27.7 (23.2 to 29.9) | 7.9 (1.7 to 10.9) |
| trial | 26 | 19 (13 to 22) | 26 (25 to 26) | 26 (26 to 26) | 11 (7 to 15) | 0 (0 to 0) | 6 (5 to 8) | 29.8 (28.1 to 29.9) | 2.8 (2.0 to 3.9) |
| trial | 36 | 29 (27 to 35) | 36 (36 to 36) | 36 (36 to 36) | 19 (13 to 21) | 3 (0 to 4) | 7 (5 to 9) | 29.8 (29.7 to 29.9) | 2.1 (1.4 to 2.7) |
| east | 8 | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) | 0.2 (0.2 to 0.2) | 25.9 (25.6 to 26.9) |
| east | 14 | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 6) | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 2) | 0.2 (0.2 to 9.0) | 25.4 (23.0 to 26.0) |
| east | 26 | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 15) | 0 (0 to 2) | 0 (0 to 0) | 0 (0 to 3) | 0.2 (0.2 to 10.3) | 24.9 (22.0 to 25.1) |
| east | 36 | 0 (0 to 10) | 0 (0 to 22) | 0 (0 to 34) | 0 (0 to 11) | 0 (0 to 0) | 0 (0 to 6) | 0.2 (0.2 to 29.8) | 24.2 (10.3 to 24.6) |
| north | 8 | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 6) | 0 (0 to 6) | 0 (0 to 0) | 0 (0 to 2) | 0.2 (0.2 to 11.0) | 27.3 (22.4 to 27.9) |
| north | 14 | 2 (0 to 2) | 5 (0 to 11) | 13 (2 to 13) | 10 (2 to 13) | 0 (0 to 0) | 1 (1 to 3) | 26.9 (1.1 to 27.8) | 14.1 (11.8 to 26.8) |
| north | 26 | 0 (0 to 8) | 14 (0 to 25) | 25 (16 to 26) | 20 (11 to 22) | 0 (0 to 0) | 2 (1 to 3) | 22.6 (14.6 to 29.7) | 12.9 (5.5 to 20.2) |
| north | 36 | 5 (1 to 7) | 19 (17 to 30) | 33 (29 to 35) | 26 (19 to 29) | 0 (0 to 0) | 2 (1 to 4) | 28.8 (25.8 to 29.7) | 13.1 (8.6 to 13.7) |
| regent | 8 | 0 (0 to 4) | 3 (0 to 7) | 6 (0 to 8) | 0 (0 to 6) | 0 (0 to 0) | 1 (0 to 1) | 21.2 (0.2 to 29.7) | 20.3 (6.0 to 30.1) |
| regent | 14 | 3 (0 to 4) | 11 (8 to 12) | 12 (11 to 14) | 7 (6 to 14) | 0 (0 to 0) | 1 (1 to 2) | 29.5 (25.1 to 29.7) | 10.7 (7.1 to 14.6) |
| regent | 26 | 3 (2 to 9) | 20 (16 to 24) | 25 (24 to 26) | 7 (0 to 7) | 0 (0 to 0) | 3 (2 to 4) | 27.8 (26.1 to 29.7) | 11.0 (6.4 to 11.6) |
| regent | 36 | 18 (0 to 22) | 29 (18 to 36) | 35 (33 to 36) | 7 (0 to 7) | 0 (0 to 0) | 3 (3 to 4) | 29.0 (25.2 to 29.7) | 8.1 (4.4 to 12.4) |
| tour | 8 | 0 (0 to 0) | 0 (0 to 5) | 6 (0 to 7) | 6 (0 to 7) | 0 (0 to 0) | 1 (0 to 1) | 13.0 (0.4 to 25.3) | 22.2 (15.3 to 28.4) |
| tour | 14 | 0 (0 to 2) | 5 (2 to 9) | 13 (10 to 14) | 13 (10 to 14) | 0 (0 to 0) | 1 (1 to 1) | 24.8 (16.5 to 27.0) | 14.8 (12.1 to 18.7) |
| tour | 26 | 11 (0 to 14) | 25 (6 to 26) | 26 (14 to 26) | 26 (14 to 26) | 0 (0 to 0) | 2 (1 to 2) | 27.9 (18.8 to 29.4) | 4.7 (3.8 to 21.5) |
| tour | 36 | 18 (11 to 21) | 32 (31 to 34) | 36 (34 to 36) | 35 (34 to 36) | 0 (0 to 0) | 2 (1 to 2) | 29.1 (28.0 to 29.2) | 5.9 (5.4 to 7.2) |

### Hard braking

Over 4 m/s² held for half a second, within 215 m of you, sorted by cause: a light that is not green within 32 m, a car within 30 m ahead, you within 30 m ahead, a bend within 30 m, or nothing. Per car and hour.

| You stand at | Cars | Hard braking per car and hour: light | car ahead | you | bend | nothing |
|---|---|---|---|---|---|---|
| start | 8 | 45.9 (26.7 to 156.0) | 6.4 (3.5 to 11.2) | 0.0 (0.0 to 0.0) | 0.3 (0.0 to 0.6) | 0.0 (0.0 to 0.5) |
| start | 14 | 42.3 (14.6 to 95.6) | 6.6 (1.3 to 15.3) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.3) | 0.2 (0.0 to 0.8) |
| start | 26 | 14.4 (6.8 to 29.5) | 3.6 (2.5 to 6.9) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.1) | 0.3 (0.1 to 0.7) |
| start | 36 | 14.9 (11.3 to 33.4) | 4.9 (3.1 to 5.8) | 0.0 (0.0 to 0.0) | 0.1 (0.0 to 0.1) | 0.3 (0.1 to 0.4) |
| trial | 8 | 58.1 (18.0 to 133.5) | 2.7 (0.7 to 3.9) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) |
| trial | 14 | 34.4 (11.0 to 112.0) | 2.9 (2.1 to 7.8) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.2) | 0.0 (0.0 to 0.2) |
| trial | 26 | 12.2 (9.0 to 24.9) | 2.5 (1.0 to 3.7) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) |
| trial | 36 | 9.6 (6.6 to 11.9) | 2.5 (2.2 to 2.7) | 0.0 (0.0 to 0.0) | 0.1 (0.1 to 0.1) | 0.0 (0.0 to 0.1) |
| east | 8 | 125.3 (122.0 to 134.5) | 1.2 (0.4 to 1.7) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) |
| east | 14 | 124.4 (121.5 to 128.4) | 2.7 (0.8 to 4.5) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.2) |
| east | 26 | 125.4 (122.9 to 128.2) | 5.0 (4.6 to 7.4) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.4) |
| east | 36 | 124.4 (89.3 to 127.9) | 7.6 (5.7 to 7.8) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.0) | 0.2 (0.1 to 0.5) |
| north | 8 | 146.6 (102.5 to 152.1) | 5.2 (3.4 to 6.8) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.4) | 0.0 (0.0 to 0.4) |
| north | 14 | 57.9 (45.0 to 146.6) | 5.5 (3.8 to 8.3) | 0.0 (0.0 to 0.0) | 0.2 (0.0 to 1.5) | 0.0 (0.0 to 0.0) |
| north | 26 | 55.4 (21.3 to 105.9) | 8.3 (4.2 to 13.5) | 0.0 (0.0 to 0.0) | 0.3 (0.1 to 0.7) | 0.2 (0.1 to 0.6) |
| north | 36 | 54.7 (33.8 to 56.2) | 9.3 (6.1 to 10.2) | 0.0 (0.0 to 0.0) | 0.3 (0.3 to 0.4) | 0.6 (0.3 to 0.8) |
| regent | 8 | 76.9 (51.1 to 134.6) | 3.8 (1.6 to 8.5) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.6) | 0.0 (0.0 to 0.0) |
| regent | 14 | 34.8 (25.7 to 50.1) | 3.6 (2.2 to 4.3) | 0.0 (0.0 to 0.0) | 0.0 (0.0 to 0.2) | 0.0 (0.0 to 0.2) |
| regent | 26 | 45.6 (25.1 to 59.5) | 7.3 (4.5 to 9.5) | 0.0 (0.0 to 0.0) | 0.1 (0.0 to 0.3) | 0.0 (0.0 to 0.2) |
| regent | 36 | 36.5 (15.9 to 77.8) | 6.9 (4.7 to 16.7) | 0.0 (0.0 to 0.0) | 0.2 (0.1 to 0.4) | 0.1 (0.0 to 0.3) |
| tour | 8 | 130.2 (78.9 to 168.1) | 7.7 (5.2 to 10.4) | 0.4 (0.0 to 1.8) | 0.4 (0.0 to 0.9) | 0.4 (0.0 to 0.9) |
| tour | 14 | 91.3 (69.3 to 105.9) | 9.6 (7.5 to 14.2) | 0.7 (0.2 to 1.2) | 0.2 (0.0 to 1.0) | 1.0 (0.0 to 1.6) |
| tour | 26 | 26.7 (22.3 to 133.2) | 5.1 (3.6 to 22.8) | 0.1 (0.0 to 1.2) | 0.1 (0.0 to 0.5) | 0.4 (0.1 to 0.7) |
| tour | 36 | 34.6 (29.1 to 43.6) | 7.2 (6.8 to 8.6) | 0.1 (0.0 to 0.4) | 0.2 (0.0 to 0.3) | 0.3 (0.2 to 0.8) |

### The trial street, (2078, 1447) to (2072, 1663)

Standing at the start you are too far away for the game to put cars there.

| Trial street, you at | Cars | Cars through per hour | Mean speed there, km/h | Least gap to a parked car, m |
|---|---|---|---|---|
| trial | 8 | 21 (15 to 55) | 23.8 (22.1 to 29.1) | 0.24 (0.21 to 0.27) |
| trial | 14 | 21 (8 to 40) | 22.1 (18.8 to 26.0) | 1.14 (0.20 to 1.30) |
| trial | 26 | 20 (6 to 24) | 28.0 (23.2 to 32.1) | 1.14 (0.20 to 1.14) |
| trial | 36 | 25 (11 to 35) | 22.9 (6.3 to 24.5) | 0.23 (0.20 to 1.32) |
| tour | 8 | 27 (23 to 39) | 23.7 (22.2 to 26.8) | 1.14 (0.22 to 1.30) |
| tour | 14 | 31 (24 to 36) | 23.7 (21.8 to 29.1) | 1.14 (1.14 to 1.37) |
| tour | 26 | 20 (18 to 98) | 23.2 (21.3 to 27.0) | 1.15 (0.22 to 1.32) |
| tour | 36 | 49 (35 to 62) | 25.0 (21.3 to 26.5) | 1.14 (0.24 to 1.15) |

The small gaps are all buses. By passing vehicle, least gap to a parked car taken as 1.76 m wide (you at the trial street, all four car counts, 20 runs): cars, taxis, pickups and vans 1.3 to 1.4 m; bus 1.14 m at best, 0.25 m or less in half of the runs, 0.20 m at worst. No car touches a parked one today. In these 20 runs the other figures came out the same as before.

No car had a corner more than 10 cm over a kerb; buses did in at most 0.2% of the moments, 1.1 m at the furthest. That is for all streets near you, not only this one.

## Police

20 seeds a place. You stand still on foot and do nothing; the crime is reported once, so nobody has to see it. Seconds after the crime: middle (lowest to highest), and in how many of the 20 runs it happened within 180 s. Difficulty easy, 26 cars.

| You stand at | Stars | A police car within 40 m | An officer on foot within 25 m | First shot | Arrest | Stars gone by themselves |
|---|---|---|---|---|---|---|
| start | 1 | 6 (0 to 43), 15 of 20 | 10 (1 to 46), 15 of 20 | never, 0 of 20 | 26 (12 to 58), 5 of 20 | 23 (12 to 72), 15 of 20 |
| start | 3 | 5 (0 to 34), 20 of 20 | 10 (1 to 36), 20 of 20 | 10 (1 to 36), 8 of 20 | 27 (21 to 53), 8 of 20 | 23 (16 to 40), 12 of 20 |
| trial | 1 | 3 (0 to 34), 16 of 20 | 5 (1 to 45), 16 of 20 | never, 0 of 20 | 16 (11 to 57), 13 of 20 | 72 (20 to 72), 7 of 20 |
| trial | 3 | 5 (0 to 40), 20 of 20 | 8 (1 to 43), 20 of 20 | 5 (1 to 48), 14 of 20 | 28 (14 to 56), 15 of 20 | 25 (23 to 25), 5 of 20 |
| east | 1 | 4 (0 to 22), 16 of 20 | 10 (3 to 26), 16 of 20 | never, 0 of 20 | 18 (15 to 35), 8 of 20 | 27 (16 to 72), 12 of 20 |
| east | 3 | 4 (0 to 63), 19 of 20 | 11 (3 to 66), 19 of 20 | 7 (3 to 65), 10 of 20 | 29 (23 to 80), 10 of 20 | 28 (20 to 76), 10 of 20 |
| regent | 1 | 15 (0 to 51), 15 of 20 | 16 (1 to 58), 14 of 20 | never, 0 of 20 | 28 (8 to 44), 7 of 20 | 70 (12 to 72), 13 of 20 |
| regent | 3 | 8 (0 to 66), 20 of 20 | 11 (1 to 69), 20 of 20 | 11 (1 to 23), 11 of 20 | 38 (14 to 45), 11 of 20 | 20 (16 to 76), 9 of 20 |

## Missions

Each step that starts or ends in Little Tokyo, driven with the game's car physics and walls by the test robot, up to 61 km/h, on the shortest way over the road graph. No traffic, no police. The junctions of each way are in `base/missions.json` (`way`).

| Job | Step | Place | Reached | Metres | Seconds, middle (lowest to highest) | Time allowed | Trial street |
|---|---|---|---|---|---|---|---|
| first_train | DRIVE TO BAY MART | 2289,1583 | 3 of 3 | 149 | 13 (13 to 13) |  |  |
| first_train | ROB BAY MART | 2289,1583 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| first_train | GET TO THE TRAIN · UP THE STAIRS BY THE SCRAMBLE | 2434,1438 | 3 of 3 | 166 | 13 (13 to 13) |  |  |
| first_train | TAKE THE TRAIN TO HALSTEAD SANDS | train | not driven | | | | |
| first_train | RIDE TO HALSTEAD SANDS | train | not driven | | | | |
| first_train | WALK OUT TO THE SAND | train | not driven | | | | |
| crew_1 | WALK INTO BAY MART | 2289,1583 | 3 of 3 | 149 | 13 (13 to 13) |  |  |
| crew_1 | ROB BAY MART | 2289,1583 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| crew_1 | LOSE THE POLICE · MEET MIKA AT THE RAMEN ALLEY | 2229,1398 | 3 of 3 | 284 | 21 (21 to 22) |  |  |
| crew_2 | GET TO HARBOUR LIQUOR | 2605,1535 | 3 of 3 | 326 | 23 (23 to 23) |  |  |
| crew_2 | ROB HARBOUR LIQUOR | 2605,1535 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| crew_2 | LOSE THE POLICE · LIE LOW AT THE CAPSULE HOTEL | 2293,1546 | 3 of 3 | 320 | 21 (21 to 21) |  |  |
| crew_3 | ROB NIGHT OWL 24 | 2521,1190 | 3 of 3 | 384 | 28 (28 to 29) |  |  |
| crew_3 | KEEP MOVING · ROB KINGSWAY WINES | 2249,1074 | 3 of 3 | 308 | 22 (22 to 22) |  |  |
| crew_3 | LOSE THE POLICE · SPLIT IT AT THE RAMEN ALLEY | 2229,1398 | 3 of 3 | 364 | 25 (25 to 25) |  |  |
| crew_4 | GO TO KOBAYASHI GOLD | 2393,1586 | 3 of 3 | 141 | 11 (11 to 11) |  |  |
| crew_4 | CLEAN OUT THE JEWELLER · TILL AND CASES | 2393,1586 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| crew_4 | THE WHOLE CITY IS COMING · DISAPPEAR | 2293,1546 | 3 of 3 | 127 | 3 (3 to 3) |  |  |
| bounty_1 | LOCATE TARGET VEHICLE IN THE FLATS | 500,1851 | 3 of 3 | 1987 | 134 (134 to 134) |  |  |
| bounty_1 | DROP TO GROUND ZERO AND LAY LOW | 2350,1350 | 3 of 3 | 1360 | 95 (95 to 95) |  |  |
| tokyo_1 | MEET THE COOK AT RAMEN YOKOCHO | 2229,1398 | 3 of 3 | 170 | 13 (13 to 13) |  |  |
| tokyo_1 | THE SYNDICATE CALLED IT IN · HOLD KABUKICHO · THREE DOWN | 2452,1366 | 3 of 3 | 221 | 14 (14 to 14) |  |  |
| tokyo_1 | LOSE THE HEAT · LIE LOW AT THE CAPSULE HOTEL | 2293,1546 | 3 of 3 | 393 | 27 (27 to 27) |  |  |
| standoff_1 | GET TO THE HARBOUR POINT DEPOT | 2156,2436 | 3 of 3 | 1022 | 68 (68 to 68) |  |  |
| standoff_1 | GET CLEAR · LOSE THE HEAT | 2350,1350 | 3 of 3 | 1126 | 75 (75 to 75) |  |  |
| race_1 | CHECKPOINT 1: KINGSWAY OVERPASS | 2350,1350 | 3 of 3 | 94 | 6 (6 to 6) |  |  |
| race_1 | CHECKPOINT 2: HARBOUR POINT DOCKS | 2156,2436 | 3 of 3 | 1130 | 75 (75 to 75) |  |  |
| camp_2 | GO TO KINGSWAY WINES | 2249,1074 | 3 of 3 | 498 | 36 (36 to 36) |  |  |
| camp_2 | TAKE THE LANDLORD'S RENT | 2249,1074 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| camp_2 | BACK TO THE RAMEN ALLEY BEFORE THE BROTH TURNS | 2229,1398 | 3 of 3 | 364 | 25 (25 to 25) | 150 |  |
| camp_2 | LOSE THE POLICE · COME BACK TO THE ALLEY | 2229,1398 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| camp_3 | TAKE THE TRAIN TO HALSTEAD SANDS | train | not driven | | | | |
| camp_3 | WALK OUT TO PIP ON THE SAND | train | not driven | | | | |
| camp_4 | MEET SGT. VALE BY KINGSWAY GENERAL | 2241,1178 | 3 of 3 | 397 | 30 (29 to 30) |  |  |
| camp_4 | VALE WAS FOLLOWED · HOLD KABUKICHO · THREE DOWN | 2452,1366 | 3 of 3 | 435 | 31 (31 to 31) |  |  |
| camp_4 | LOSE THE POLICE · GO TO THE CAPSULE HOTEL | 2293,1546 | 3 of 3 | 393 | 27 (27 to 27) |  |  |
| camp_5 | WATCH THE BASE GATE | 2614,2054 | 3 of 3 | 821 | 58 (58 to 58) |  |  |
| camp_5 | BACK TO THE ALLEY · BRING NOBODY | 2229,1398 | 3 of 3 | 974 | 64 (64 to 64) |  |  |
| camp_6 | GO TO KINGSWAY PLAZA | 2178,1318 | 3 of 3 | 303 | 24 (24 to 24) |  |  |
| camp_6 | THAT IS ENOUGH NOISE · LOSE THEM · CAPSULE HOTEL | 2293,1546 | 3 of 3 | 333 | 23 (23 to 23) |  |  |
| camp_7 | GET TO THE BASE GATE | 2614,2054 | 3 of 3 | 828 | 58 (58 to 59) |  |  |
| camp_7 | TEDDY SOLD YOU OUT · DISAPPEAR | 2293,1546 | 3 of 3 | 997 | 67 (67 to 67) |  |  |
| camp_8 | GET THE FORM FROM VALE · KINGSWAY GENERAL | 2241,1178 | 3 of 3 | 397 | 30 (29 to 30) |  |  |
| camp_8 | DRIVE PIP HOME · LOSE THE POLICE | 2229,1398 | 3 of 3 | 770 | 55 (55 to 55) |  |  |
| camp_9a | FETCH TEDDY BEFORE STRAKE'S MEN DO | 1756,1102 | 3 of 3 | 899 | 67 (67 to 67) |  |  |
| camp_9a | GET TEDDY TO THE CAPSULE HOTEL · HE BRUISES | 2293,1546 | 3 of 3 | 920 | 66 (66 to 66) |  |  |
| camp_9b | GO TO HARBOUR LIQUOR | 2605,1535 | 3 of 3 | 326 | 23 (23 to 23) |  |  |
| camp_9b | EMPTY TEDDY'S LOCKBOX | 2605,1535 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| camp_9b | LOSE THE POLICE, THEN LEAVE HIS BOOKS AT THE PRECINCT | 2858,1346 | 3 of 3 | 445 | 30 (30 to 30) |  |  |
| camp_11 | MEET THE CREW AT THE HOTEL | 2293,1546 | 3 of 3 | 146 | 12 (12 to 12) |  |  |
| camp_11 | STRAKE'S MEN ARE IN KABUKICHO · FOUR DOWN | 2452,1366 | 3 of 3 | 292 | 20 (20 to 20) |  |  |
| camp_11 | STRAKE'S MEN ARE IN KABUKICHO · SIX DOWN | 2452,1366 | 3 of 3 | 0 | 0 (0 to 0) |  |  |
| camp_11 | STRAKE IS RUNNING · CUT HIM OFF AT THE PLAZA | 2178,1318 | 3 of 3 | 341 | 26 (26 to 26) | 100 |  |
| camp_11 | IT IS OVER · LOSE THE LAST OF THEM | 2229,1398 | 3 of 3 | 101 | 10 (10 to 10) |  |  |
| camp_11 | TAKE A SEAT · ON FOOT | 2229,1398 | 3 of 3 | 0 | 0 (0 to 0) |  |  |

- **Shops:** the nearest to the trial street is BAY MART, 216 m away. All five shops are steps in the table: BAY MART, HARBOUR LIQUOR, NIGHT OWL 24, KINGSWAY WINES and KOBAYASHI GOLD.
- **Jobs and races picked by chance** (courier, fare, getaway, street race) use any of 1,302 junctions; 62 are in Little Tokyo and 3 on the trial street (1006, 1007, 1008). I listed them, I did not drive to all of them.
- **Can the jobs be finished?** The six story, shop and race tests of the game pass (59 of 59). Known faults that can stop a job are in session 5's findings 5-03, 5-04 and 5-05; I did not check them again.

## Not covered

- Nobody has played a mission by hand. V00 asks for that, and it cannot be done here.
- No people cross the road in these runs. In the game, too, traffic does not brake for them.
- Traffic is measured without a police chase, and missions without traffic. A jam can make a timed step fail even though the empty road leaves time.
- The train steps were not ridden here.
- Why the traffic locks up is not answered here; that is finding 5-01.
