# How people behave, and what the game does with it

What `src/game/roadRage.js` (drivers you hit, people you walk into) is built on.
"Found" is what a source says. "Tuned" is a number chosen for the game.

| What | Found | In the game |
|---|---|---|
| Reacting to a surprise | About 1.25 s for something unexpected but common, 1.5 s for a real surprise. Later work says these are not fixed constants. ([Green 2000, summary](https://drivingresearch.pages.dev/catalog/green-2000-how-long-does-it-take-to-stop/), [Markkula 2016](https://eprints.whiterose.ac.uk/102162/1/A%20farewell%20to%20brake%20reaction%20times%20-%202016-06-23%20-%20for%20self-archiving.pdf)) | 0.85-2.1 s by temper before a hand goes to the door |
| Getting out of a parked car | 1.4-3.0 s for a passenger who has been told to ([AAFS 2017](https://www.aafs.org/research/time-needed-exit-stationary-vehicle-and-forces-required-highway-speed-passenger-open)). No source found splits it into phases. | 2-3.5 s: door 0.55, legs out 0.7, up 1.6; faster when furious, slower when shaken. The split is tuned |
| Shouting, gestures, getting out | In a year 47% of US drivers yelled at another driver, 33% made angry gestures, about 4% got out to confront one; men over three times as often as women. Asked, not observed; not only after crashes. ([AAA 2016](https://www.insurancejournal.com/news/national/2016/07/15/420184.htm)) | Everybody shouts or honks; fighters are mostly men. **Far more people get out than in life** (about 8 in 10 after a real hit): it is a game, and Arun asked for it |
| How close | People keep strangers out of arm's reach; 0.45-1.2 m is for friends (Hall's personal distance: from memory, not looked up) | A shouter comes to 0.85 m, follows when you back off, gives a step when you push in |
| Who steps in | In 219 filmed public conflicts at least one bystander did something in 9 of 10 ([Philpot et al.](https://ore.exeter.ac.uk/repository/handle/10871/37604)) | A fight brings a peacemaker 9 times in 10, a shouting match 3 in 10 (tuned); others stop and look |
| A fight | No figure found | 3-5 swings, 14 s at most, then out of breath. Tuned |

How people LOOK (faces, hair, clothes, a named person in the street): docs/LOOKS.md.

## The tempers

- **timid** stays in, begs you to go, drives off fast
- **shaken** gets out slowly, holds their neck, does not want a fight
- **loud** slams the door, points at the damage, tells you what you are
- **fighter** leaves the door open, comes straight at you: fists if you are on foot, your bodywork if you are not

A gun puts anybody's hands up; they run and leave the car. Drive off after a real
hit and they ring the police with your plate. With stars on you, nobody gets out.

## Hit out of nowhere

Nobody was found who had measured this; all of it is tuned. Of a hundred strangers
27 run, 26 put their hands up and back off, 21 cannot believe it and then fight,
26 fight at once; Ruth and Walter never do. They take 2 to 5 punches, and the more
they have just taken the likelier the arms come up, so nobody is kept reeling.
Your own punch lands 0.22 s after the press (0.31 s for the hard third), theirs
0.28-0.41 s after it starts, which is the time you have to raise your guard.

## Not there yet

Faces do not move and hands have no separate fingers, so no scowl, no moving lips
and no middle finger. Nobody pulls you out of your car. A driver does not chase
you in theirs. Two traffic cars never hit each other, so they never argue.
