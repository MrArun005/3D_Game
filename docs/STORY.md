# The story

`src/game/campaign.js` holds the cast, the lines and the jobs; `storyMissions.js`
runs them, `dialogue.js` times the lines, `ui/subtitles.js` draws them and
`chatter.js story()` may say them (the browser's own voice; mute and `?novoice` apply).

## Cast

| | wants | flaw | talks |
|---|---|---|---|
| **Mika**, runs the crew | to own the ramen alley she grew up behind | never admits there is no plan | short orders, dry, usually eating |
| **Teddy Marsh**, fence | to be liked by whoever is paying | sells to both sides | a former estate agent: everything is a listing |
| **Mrs. Oda**, cook, 71, retired safecracker | one more lock before her hands go | too proud to ask for help | insults as affection |
| **Pip**, lookout, 19 | to belong to something | cannot not tell the truth | counts things, too much information |
| **Sgt. Vale**, army supply | out of the army without going to prison | thinks a form makes it legal | paperwork |
| **Col. Strake**, runs the base | the base as his own company | vanity | never says theft, says transition |

You are "driver" and never speak. They notice.

## Arc

- **Rise.** The Kobayashi gold (THE CREW I-IV) needs a buyer. Teddy finds one, who
  pays in new army notes. A briefcase Pip takes by mistake leads to Vale, and to
  thirty crates of gold that are on no list.
- **Betrayal.** They look the base over, draw its patrols away and go in. Teddy
  is meant to fly them out. He has sold them to Strake, who keeps Pip and the gold.
- **Reckoning.** Pip back, then your choice about Teddy, then the base again for
  the gold and Strake's ledger, then Strake comes to the alley.

## Jobs

| id | title | what you do |
|---|---|---|
| camp_1 | GOOD BONES | meet Teddy; drive the gold without denting the car |
| camp_2 | RENT REVIEW | rob Kingsway Wines; back in 150 s; lose the police |
| camp_3 | LOST PROPERTY | ride the train to the Sands; find Pip on foot (no railway: the quay) |
| sea_1 | HIGH SEASON | train to the Sands; Teddy at Cafe Sol; watch the Meridian; the bag by the lifeguard hut in 45 s (with the railway only) |
| sea_2 | HAND LUGGAGE | collect Mrs. Oda; drive smoothly while she opens it; three stars, get clear (with the railway only) |
| camp_4 | ON PAPER | meet Vale; hold Kabukicho, three down; get clear |
| camp_5 | OPEN HOUSE | watch the gate and the tower, find the motor pool, get home clean |
| camp_6 | NOISE COMPLAINT | keep three stars in Kingsway for 60 s; get clear |
| camp_7 | INVENTORY | gate, armoury on foot, helipad, four stars |
| camp_8 | VISITING HOURS | precinct in 120 s; hold it, three down; drive Pip home |
| camp_9a | SECOND VIEWING | **choice**: fetch Teddy, who has a key |
| camp_9b | CLOSING COSTS | **choice**: rob his lockbox and hand him in |
| camp_10 | RETURNS POLICY | 9a: motor pool, two stars. 9b: gate, hold the yard, four stars, more money |
| camp_11 | NINE STOOLS | 9a: four down. 9b: six, more money, another ending. Cut Strake off in 100 s; sit down |

Doing 9a or 9b takes the other off the phone for good. There is no separate save
for it: `hb.story`, the list of jobs done, is the choice.

## The base

`campaign({ base })` takes `basePlan(district).spots`: gate, yard, hangar,
armoury, motorpool, helipad, tower, each `{x, z}`. Any that is missing falls back
to a street in Harbour Point (`NO_BASE`). In `main.js`, set `baseSpots` at the
line marked `HOOK`. Those targets are never moved by the compact map, so they
must be inside the wall. The armoury and the hangar must be reachable on foot,
the rest by car.

## Tone

1. Dry. Nobody laughs at their own joke, nobody explains one.
2. Each line does a job: what to do, who they are, or what it costs.
3. The joke comes from what the person wants. Teddy's come from selling.
4. When it hurts, say less. "Teddy." is the whole reaction to being betrayed.
5. 84 characters at most (`MAX_LINE`), plain ASCII, no swearing, no real names or brands.
6. The plot goes in `call` and `end`, which are always heard. `drive` and `near`
   lines are dropped if you are quick.

## Adding a job

Add a `job(id, title, subtitle, payout, after, {...})` in `campaign()`. The keys
for jobs, steps and lines are listed at the top of the file. Every job needs a
`call`, an `end` and a `ring`. Then run `node --test test/campaign.test.js`
(graph, line lengths, targets, a played-through story) and
`node tools/inspect.mjs targets`. A new kind of step goes in
`StoryManager.update`, and the scripted player in the test must learn it.

## In person, and off the script

Put somebody at a step in `MEET` (game/storyCast.js) and what is said when you get
there becomes a scene. Remarks about how the player plays are in game/improv.js: one
line per thing that happened, in that person's voice, `{street}`, `{km}`, `{n}` filled in.
