# Who somebody is: looks

`src/world/looks.js` says what a person looks like in a dozen words. It is plain
data. The crowd, the police, the shops, the player and the people of the story
all go through it, and none of them costs a draw call of its own.

## Somebody in particular

```js
import { CAST, wear } from './world/looks.js';
import { placePerson } from './game/castPeople.js';

const mika = placePerson(cast, 'mika', { x, y, z, yaw });   // cast: the HumanOfficers pool of main.js
mika.update(dt);                       // every frame
mika.goTo(x, z); mika.look(px, pz);    // walk there; face somebody
mika.play('wave');                     // any clip of motion.bin
mika.leave();                          // give the body back
```

CAST has `mika`, `teddy`, `oda`, `pip`, `vale` and `strake`. A new one is a line
in that table, or the same object passed in place of the name:

```js
{ body: 'leo', age: 19, build: -0.6, skin: '#dba383', hair: ['spiky', '#3b2415'],
  top: ['hoodie', '#2f6a38'], trim: '#e6e2d6', bottom: ['cargo', '#4a4a44'],
  shoes: ['trainers', '#d9d6cf'], gear: 'hood' }
```

| key | what it takes |
| --- | --- |
| `body` | marcus raj andre walter kenji omar leo (men), emma amara yuki priya ruth (women): face, height, build of the bones |
| `age` | years; from 34 on lines appear in the face |
| `build` | -1 slim .. 1 heavy |
| `size` | 0.94 .. 1.06 of the body's height |
| `skin` | a colour; left out, the body's own |
| `hair` | `[style, colour]`: none crew short parted slick spiky afro ponytail bob bob2 long bun |
| `thin`, `stubble` | 0 .. 1 |
| `top` | `[kind, colour]`: plain stripes check print jacket hoodie suit combat dress shirt raglan cardigan |
| `bottom` | `[kind, colour]`: plain camo stripe tailored cargo |
| `shoes` | `[kind, colour]`: leather trainers boots |
| `shirt` | what shows inside a jacket, a suit or a cardigan |
| `trim` | the one second colour: ribs, stripes, tie, bag, cap, apron |
| `long`, `trousers` | sleeves / legs on a body that ships with bare ones (andre, emma, amara, yuki / yuki, priya) |
| `hat` | policeCap dressCap fieldCap helmet baseballCap beanie sunHat glasses shades |
| `gear` | policeKit swatKit hivis backpack shoulderBag hood apron |
| `face` | `[jaw, nose, chin, cheeks]`, -1 .. 1 |

One hat and one piece of gear a person. yuki, priya and ruth have no scalp at
the back of the head, so they take only bob, bob2, long and bun (`fits`).
walter, kenji and omar wear a garment that is open down the front, so they take
only the tops that go with it (`suits`: walter plain suit check combat, kenji
plain suit check, omar plain stripes); any other falls back to plain. raj and
priya keep their collars: a drawn jacket goes best on leo, emma, andre, marcus.

## How it is drawn

- `humanParts.js`: the pieces. Hair is cut off the shipped bodies at load and
  fits any head (each skull is a box); hats, bags and kit are built in code.
- `humanLook.js`: the material. A garment is arithmetic in the body's rest pose,
  so it needs no texture and stays sharp close to.
- Hair that was made for another head: `coverMap` knows which way out of the skull
  each style has hair, the skull is drawn in 11 mm there and painted the colour of
  the hair, and heads that were open under their own hair (`OPEN`) get a plain
  skull inside. So a gap in a hair piece shows a scalp, never a hole.
- `humans.js`: four pieces a person (body, hair, hat, gear), one draw a level.
- Look at them: `node tools/humans/preview.mjs <out> 'cast-|seeds-'`;
  close up, every hair on a body `heads-<body>`, every top `tops-<body>`, the
  story's six `heads-cast`.
