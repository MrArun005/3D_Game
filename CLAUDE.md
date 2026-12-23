# CLAUDE.md — Halstead Bay

Read this before touching anything. It is the contract between me (Arun) and any
Claude session working on this repo.

## What this is

A browser open-world driving game on three.js. A hand-planned 4.2 x 3.0 km
district ("Halstead Bay") loaded from `public/halstead-bay.district.json`,
streamed in 256 m chunks. Driveable car with a real tyre/suspension model,
on-foot mode, police, traffic, pedestrians, a helicopter, checkpoint missions.

**Target: GTA-level graphics, stylised — not photoreal.** Reference bar is
"GTA IV-era geometry under modern lighting". See `docs/ART_BIBLE.md`.

**Constraint: everything must be free.** Free tools, free/CC0 assets, or
authored by me. No paid licences anywhere in the pipeline.

## Talking to Arun

- **Times are in IST (UTC+5:30)** -- every ETA, timestamp and "done at" in a
  reply, unless he asks for another zone. The cloud container runs on UTC:
  convert (`TZ=Asia/Kolkata date`) before quoting a clock time.

## Hard rules

1. **Never regress frame rate to buy fidelity.** 60fps at 1440x860 is the floor.
   If a change costs frames, it must state what it costs and what pays for it.
2. **No `onBeforeCompile`, no `ShaderMaterial`.** The migration is DONE — the
   project runs on `WebGPURenderer` and TSL, and neither construct appears
   anywhere in `src/`. Keep it that way: shader work goes in TSL nodes.

   Three traps the migration paid for, worth knowing before writing a node:
   - Setting `.colorNode` on a **classic** material (`MeshStandardMaterial`)
     is silently ignored. Build a `*NodeMaterial`, or `copy()` into one.
   - `materialColor` is NOT `material.color`. three defines it as
     `color * map(default uv)`, and `materialEmissive` as
     `emissive * emissiveIntensity * emissiveMap(default uv)`. Multiplying
     your own texture sample by either one samples the texture **twice** and
     squares it.
   - Reading a material property as a plain number **bakes** it. Anything the
     game changes at runtime (`emissiveIntensity` is dimmed to 0.04 for
     daylight) needs `materialReference(name, type)`.
3. **Procedural for layout, authored for detail.** The city assembly logic stays
   procedural. Anything the player sees inside ~30 m should come from the asset
   catalogue, not from a `BoxGeometry` in code.
4. **Every mesh gets UVs.** `core/geometry.js:fromTris`/`mergeGeos` currently
   write an all-zero UV attribute. Anything new must carry real UVs or it can
   never take a normal map, a decal or a texture.
5. **Dispose what you allocate.** See "Known bugs" — we already leak.
6. **Budgets are in `docs/BUDGETS.md` and are enforced by `tools/ingest.mjs`.**
   Do not raise a budget to make an asset fit.

## Architecture map

```
src/
  main.js              wiring + frame loop. Fixed 1/120 physics step, clamped dt.
  core/
    renderer.js        renderer, tone mapping, day/night light rigs
    sky.js             sky dome + PMREM env map
    geometry.js        M4, mergeGeos, loft() (the car hull)
    grade.js           in-canvas colour grade (NOT a CSS overlay - captures need it)
    rng.js             seeded PRNG
  world/
    district.js        parses the district JSON into a road graph
    districtWorld.js   the 256m chunk streamer. THE hot file.
    catalogue.js       loads manifest.json + textures/library.json; binds
                       materials by name; merges placements by material
    dressing.js        WHERE the 91 assets go. Tables, not conditionals.
    city.js            legacy 130m procedural grid streamer. Being retired.
    metrics.js         roadDepth() - "am I on tarmac", two modulos and a min
    facades.js         building facade texture + material generation
    props.js           lamps, signals, trees, shelters, bins, bollards
    textures.js        procedural texture generation. toTex() is the correct path.
    water.js beach.js surrounds.js weather.js places.js signals.js skidmarks.js
  vehicle/
    config.js          hull cross-sections, gears, tyre, spring rates
    model.js           the lofted car, wheels, materials
    dynamics.js        engine, driveline, tyres, weight transfer. 4-ray suspension.
    collision.js       8-probe hull collision
  game/
    traffic.js         path-following cars + police. Largest game file.
    crowd.js figure.js instanced part-based pedestrians (6 parts, 6 draw calls)
    character.js       the one skinned GLB character + AnimationMixer
    onfoot.js camera.js input.js mission.js weapon.js helicopter.js
    audio.js engine-samples.js autopilot.js cinematic.js recorder.js multiplayer.js
  ui/hud.js            tachometer, minimap, readouts
tools/ingest.mjs       asset pipeline: glTF -> optimised, KTX2, LODs, manifest
assets/source/         authoring source (.blend, node graphs). Not shipped.
public/models/         ingested, shipped assets + manifest.json
docs/                  ART_BIBLE, PIPELINE, BUDGETS, ROADMAP
```

## Conventions

- **Units are metres.** Y is up. Vehicles and characters face **+X**.
- **Asset origin sits at the base**, centred in XZ, unless it hangs from something.
- Material names come from the library list in `docs/ART_BIBLE.md`. Do not invent one.
- Textures: colour maps are `SRGBColorSpace`, data maps (normal/roughness/AO)
  are `NoColorSpace`. Route every texture through `world/textures.js:toTex()` so
  it inherits anisotropy. Four files currently bypass it — that is a bug, not a pattern.
- Seeded randomness only, via `core/rng.js`. Same seed, same city, every reload.
- `district.tarmacDepth(x, z)` and `roadDepth` are SIGNED distances to the
  nearest road edge: negative on tarmac, positive on the pavement, 60 far
  off the plan. "Deepest into the road" is the MINIMUM. (tokyo.js's front
  probe maximised it for a day and put every kanban on the back wall.)

## Current state
- **Things you could not find are found (2026-12-24, Arun: "still ffp ttp idk stunts inst idk swimming idk")**:
  - `game/tryIt.js`: TRY IT NOW on the pause menu (Bicycle backflip, Swim in the river, Back to my car) puts you
    there (main.js `goTry`; refused with police after you, in a scene, in the air) and says ONE key at a time until
    it is done, in the bottom line (`hud.setPrompt`, `list.big`), as a flash on a touch screen. Also View on that menu.
  - `game/coach.js` mentions V and ESC until used; four hints at most.
  - Flips (`bicycle.js #stunts`): as fast as the jump needs (`TURN`..`FAST`), begun only if there is time to finish;
    the key held comes round once and levels. Before, S more than 0.1 s after the lip was a fall. S on a kicker does
    not brake. `BikeRamps.aim` lines you up when you are nearly on it and not steering (a hand's drift missed 1.5 m).
  - First person works in the water too (`eyes.js` took a swimmer for somebody lying on the floor and kept the outside view).
  - Followed by a script reading only the prompts in the built game; no person has tried it, nor a thumb.

- **Swimming (2026-12-23; Arun: "Swimming bruh?").** Tests: test/swim.test.js. Look:
  `tools/humans/preview.mjs <out> '^swim'`.
  - **`game/swim.js SwimBody`** lays the whole body: treading water (`go` 0) to a front crawl (`go` 1),
    laid over the clip in officerHuman's hook; the gun arms are off meanwhile. `u` counts strokes.
  - **`world/swimWater.js`**: rings, foam and drops, two draws, none when nobody swims.
    `onFoot.onSplash` / `onStroke` feed it and `audio.splash` (never listened to).
  - A fall into water goes about a metre under and comes up. Not done: diving (the water is opaque and
    there is no picture from below), other people swimming, a touch button for it.
- **One table for the light of the day (2026-12-23; Arun: "night and evening and morning mode
  looks kinda bad").** `game/daylight.js` (pure): `KEYS` by hour, `lightAt(h)`; clock.js, sky.js and
  main.js read it, nothing else sets sun, sky, fill or stars. Test: test/daylight.test.js.
  - Sun up 5.25, down 20; the one light turns into a high moon while it is at 0. Both low suns
    stand along the avenue. The dome is painted from `dome.userData.sky` uniforms; no fog.
  - Seen on Balanced in software WebGL only. No draw or pass added.
- **First and third person, a camera that stays where you put it, and a city that is solid
  (2026-12-23; Arun: "camera followup is bad manual adjust it is", "should be TPP and FPP
  both", "character just go past things").** Tests: eyes, eyeContact, footThings, controls.
  - **V** (R3 on foot, EYES / BEHIND on a phone) is one choice for foot and car
    (`setView`, main.js; saved as `first`). The car's is the cockpit rig (`chase.sit`).
    Shift+V is now the video angles, Shift+P the autopilot film.
  - **`game/eyes.js`**: the lens sits just ahead of the head the body really has. The body's
    own head, hair and hat are left out of the picture while the lens is inside 0.95 m of it
    (`fleet.self`; a body's head triangles are LAST in its index, `packParts`), never out of
    its shadow. The player's fleet is `character.human.pool.fleet`, not `human.fleet`.
  - **Nothing turns the camera but you.** `settings.follow` (menu: Camera follows you) brings
    the old follow back; the middle mouse button puts the lens behind you once. This replaces
    "The camera goes where you go" below.
  - **`world/footThings.js`**: what stops you on foot and on a bicycle, taken from the same
    placements that are drawn (`SHAPE`; `CAR` = stops cars too). About 5,700 benches, fences,
    hoardings, signals and bins could be walked through. Tops can be stood on
    (`things.top`). A new prop with a body needs a line in `SHAPE`. Officers are not solid.
  - **`world/eyeContact.js`**: captured clips turn the head (`idle` by 70 degrees); while
    somebody speaks to you `p.eyes` holds the face on you.
  - **The eight `s-` cars and three shop models from the model site are gone** from the
    repository (THIRD_PARTY.md, Removed); they are still in the git history. Every edition has
    the same garage now, `DEFAULT_BODY` is `riva-6`, `isGone(id)` knows an old save's car
    (its price comes back once). Notes below that speak of `s-` bodies, `tooHeavy`,
    `lighten-cars.mjs` or `?precache` are history. The avatars, `models/lib` and the metro
    train file are still in the repository and still not ours to pass on.
- **Stunts on a bicycle (2026-12-23; Arun: "bycycle should do more stunts").** Tests:
  test/bikeStunts.test.js. Look: `tools/bicycle/preview.mjs <out> '^(stunts|flip|kicker)'`.
  - **Keys** (`HINTS`, cycling.js; a thumb's words in bikes.js): Space tapped is the old hop, held
    0.75 s it goes 1.0 m up, on letting go. E (pad R1, touch TRICK) on the ground: front wheel up, W
    and S balance it; S then E a stoppie; S, E and A / D a skid. In the air: A / D spin, S / W flip,
    E no-hander, E+W superman, E+A / D tabletop. A key held since before take-off does nothing, but S
    and A / D held through a long hop do.
  - **`vehicle/bicycle.js`**: `yaw` stays the way you travel; `tilt`, `flip`, `twist`, `whip` go on
    top and `stance(b)` is where it is drawn. Draw from `ride.view`, never from `ride.bike`. A landing
    more than 0.65 rad out, or with hands or feet still off, throws you; under 0.24 gives a push.
  - **`game/stunts.js`** (pure) names, chains (x6 at most, a repeat is worth half) and banks after 3 s:
    cash through `garage.addCash`, points into Focus.
  - **`world/bikeRamps.js`**: five kickers (`RAMPS`), one mesh, one draw inside 170 m. Only a
    bicycle's wheels stand on one (`at`); to feet it is a solid. A car drives through it.
- **The car you take is the car that stood there, and yours stays (2026-12-23; Arun: "car
  changes as soon as i sit inside, original cars outside ... i want real experience").**
  Tests: test/streetCars.test.js.
  - **Why it changed**: the colour was painted on the hidden loft, not on the body you see
    (`damage.js` now paints `userData.finish`), plate and place were not carried over, and the
    body was only built after you sat down. Now `garage.takeOver()` swaps in one frame:
    colour, finish, plate (`PLATE_TEXTS`), heading, and place (`middleOf`: a street car is
    centred on its length, yours on its axles).
  - **`vendorCars.js`**: `buildHeroKit` makes a body, `wearKit` puts it on and returns the old
    one whole, `freeKit` frees it. The black cab is the street's own meshes with the door cut out.
  - **`game/takeCar.js`**: walk to the driver's door, open, driver out, sit, shut, starter,
    pedals. A generator stepped by `onFoot.update` (`onFoot.script`); arrest or death ends it.
    A bus is refused. Parked cars: the pane you broke stays out until a repair.
  - **`game/leftCars.js`**: the last two cars you left stand where they were, solid
    (`world.leftSolids`), with paint, plate, dents; F gets back in. Body itself to 30 m, two or
    three draws to 92 m, one to 330 m. Not saved over a reload; the worn car's colour and plate
    are (`hb.look`).
  - A bay you emptied stays empty (`takenBays`); `_parkedCache` no longer keeps a ghost there.
  - **They drive like what they are** (`everyday` in config.js; optional `a`, `b`, `dragC`,
    `drive: 'front'`, `voice`): saloon 7.9 s / 191 km/h, hatch 9.5 / 178, estate 8.2 / 190, SUV
    8.3 / 187, van 12.7 / 155, taxi 10.1 / 173, cruiser 6.3 / 214, cab 14.5 / 142. Cars without
    the keys: the same digits as before.
  - **Street lamps are drawn from the outlines yours are cut from** (`lampOf`): the two had
    different headlights. Door handles, tyres and grilles matched too. No draw or triangle added.
  - The blue glow under your own car in daylight was its contact shadow: `#080912` drawn as
    unlit colour was lighter than the tarmac. Black now. A patrol car held at its door stops too.
  - Not done: collision hull and wheel radius are still shared; nobody has heard the starter;
    fps and WebGPU not measured.
- **People fight back, and the street acts by itself (2026-12-23; Arun: "they dont fight,
  they dont act").** Tests: test/streetActs.test.js, roadRage, fists. `?noacts` switches the scenes off.
  - **Why nobody fought** (walked up to people in the built game, the last one read from the code): a click with the pointer not
    locked was swallowed; a punch at somebody walking away fell short; over half of people
    never hit back and the rest took up to 2.5 s; before the bodies were in, nobody could answer.
  - **Now** `streetTemper`: four in five hit back, about a second after your punch lands; they
    come after you (`chase`: 12 s or 16 m), shout, and friends join more. Still one swing at a
    time. More drivers get out (`temperOf`). `startRage` runs at once, bodies or not.
    `FIST.see` 2.3 / `stepT` 1.1: a walker 1.6 m off is hit.
  - **`game/streetActs.js`**: rows that may come to blows, friends who hug, phone, waiting,
    photo, bench (`seatsOn`), late for the green man, and people who jump back from you or speak to
    you. 5 scenes and 10 people at most, on the crowd's bodies: nothing more is drawn. A second
    person only appears out of sight or past 25 m. `p.scene.kind === 'act'`: roadRage's own `Scene` has a method `act`, so never test `scene.act`.
  - On foot three in four new people are put down within 70 m (`WALK_R`, crowd.js).
  - Not done: kicks and dancing (no clip), a phone in the hand. fps not measured.
- **People talk with their mouths and their hands (2026-12-23; Arun: "fix mika's stiff arms
  and make lips move when talking").** `game/speech.js` (pure): a line's letters -> jaw and
  lips (`mouthAt`), and which hand movement goes with it (`Speaker`). `streetPeople.say(i,
  text, seconds)` starts it: story lines (storyCast.js), road rage; two people stopped for a
  chat have words of their own. Tests: test/speech.test.js. Look: `tools/humans/preview.mjs
  <out> 'mouth-mika|talk-'`.
  - **The arms** were the captured clip `talk`, which holds both straight out. `talk` now
    stands in `idle` and the hands are seven `say_` movements in habits.js. `fit: true` scales
    a reach to the arm; without it a short arm goes straight. `talk`, `talk_big` are unused.
  - **The mouth** (`world/humanMouth.js`, at load, near mesh only): the lips are already cut
    apart in the meshes; it finds the cut, weighs each point for jaw and lips (packed into the
    body's unused anchor number), and adds a dark inside, teeth and a tongue. No draw added.
    `fleet.setMouth(id, open, round)`; moved in humanLook.js, seen within 11 m.
  - Not done: not timed to the browser's voice (it follows the text), officers, the player
    and train passengers stay shut, no smiles or frowns.

- **People look like people, and are not twelve of them (2026-12-23; Arun: "assets needs
  mega improvements").** How to write a look, and the story's six: docs/LOOKS.md. Pictures:
  docs/shots/better-people/. Tests: test/looks.test.js.
  - **Close-up fixes the same day:** no bald patches or holes under borrowed hair (`coverMap`,
    `OPEN` in humanParts.js), no torn necklines (chest skin is pushed out only where cloth is
    painted over it), `suits(body, top)` in looks.js for bodies with an open garment. Look at
    `heads-<body>`, `tops-<body>` and `heads-cast` of tools/humans/preview.mjs after any change.
    Cost: same draws, crowd sheet 175,758 triangles (174,763 before any of this, 175,398 before the fixes).
  - **A person is four pieces** (body, hair, hat, gear; `world/humanParts.js`) in ONE draw a
    level: the vertex stage pulls its corners out of a texture (`humans.js #put`). Hair is cut
    off the shipped bodies and fits any skull; hats, bags, aprons and police kit are code.
  - **Clothes are arithmetic** (`world/humanLook.js`): jacket, hoodie, suit, camo, checks,
    ribs, zips, seams, laces, soles, in the body's rest pose, so they stay sharp close to.
    Faces: wet eyes that blink, lids, stubble, lines by age, jaw and nose per person.
  - **`world/looks.js`**: `CAST`, `wear(look)`, `crowdLook(body, seed)` (the street),
    `uniform(body, seed, clothes)` (somebody at work: nothing by chance).
    `game/castPeople.js placePerson(window._people, 'mika', {x, y, z, yaw})`; `storyCast.js`
    reads the same table.
  - Police, railway staff and clerks wear pieces: three draws fewer an officer.
  - From 11 m on nobody may cost more than the longest body did (`MOST`): spectacles go
    first, then the bag, then the longer hair.
  - Traps: a TSL node used in two `If` branches is only built in the first and reads zero in
    the other: `.toVar()` it before them. yuki, priya and ruth have no scalp at the back
    (`fits`). Leo's own fringe is painted into his skin: `FACE.w` 2 draws his brows again.
  - Cost, counted in the game on Low (WebGL) at the same spots, before -> after: 687 -> 682
    draws behind the player, 632 -> 627 in front, 678 -> 674 in the street, 681 -> 677 walking;
    triangles the same or a little fewer (2.89M -> 2.88M). You: about 8.1k triangles, up to
    8.6k for somebody with hat and bag within 11 m (was 7-8k). Ninety people, five of them
    that near: 174,763 -> 175,398, all of the rise inside 11 m. The corners are
    8.6 MB of data texture in place of vertex buffers; ~85 ms once at load to cut the pieces.
  - Not done: folds that move with the limb, collars past 34 m, a coat or a
    dress longer than the body it is drawn on. fps on a real GPU: not measured.
- **Cars worth looking at, lamps that light the road (2026-12-23; Arun: "Make really
  nice cars ... not a bunch of things sticking together").** Test: test/carLook.test.js.
  Pictures and counts: docs/shots/better-cars/.
  - **RIVA SIX is one skin** like the BRACKEN (`bodySpecs.js 'riva-6'`, `riva()` in
    `bodyShapes.js`); its handling digits have not moved. 36.4k triangles / 40 draws (was 37.2k / 42).
  - **`vehicle/carLook.js`**: paint, glass and cabin reflect their own small "lit street"
    (`reflectStreet`), not the sky; filtered again only when the hour band changes. No
    extra pass and nothing per pixel. A new car material goes through it, or it is black at dusk.
  - **`vehicle/streetArt.js`**: one sheet drawn in code holds the traffic's plates (16),
    lamps, grilles, interiors of parked cars, wheels, tyres and badges; a second one the shut lines,
    handles and sill dirt, laid on from the side. No draw added, no level has more
    triangles than before: the test holds the old counts. `onSheet` writes the UVs.
  - **`world/headBeam.js`**: the pool on the road is worked out from two dipped lamps;
    `LAMP` is the real spots: weak, decay 0.25 (steep, they bleached the tarmac
    under the nose into a hard cloud), dipped gone at 45 m and under a bridge (`lampLight`, tested). `lampsOf(hero)` puts the glare on the
    lenses of whatever car you wear.
  - `glare.js`: a halo without a rim (they were discs, "floating balls").
    `forestMaterials.js`: lit boughs and dark hollows, per vertex; `treeModels.js roundCrown` turns the leaves out from the crown, so it is lit as one mass.
  - Tyres and seats are Lambert (`matt`, bodies.js): with a specular lobe, black rubber seen edge-on
    against the dusk sun was a white wall tyre. Only a grazing view shows it.
  - **Look at cars in seconds**: `node tools/car-studio.mjs <out> 14,21 h-saloon:near front,rear`
    (`:mid`, `:far`; no suffix = yours). In the game, with counts: `tools/car-shots.mjs` (minutes).
  - **Not done**: lane vending machines (they are modelled inside tokyoLane.js), bus
    shelters (none is placed anywhere in the district). fps and WebGPU colours: not seen.
- **The cast in person, and they improvise (2026-12-23; Arun: "story should improvise").**
  Tests: test/improv.test.js. Pictures: docs/shots/story-cast/. `?noscenes` is the old way.
  - **`game/storyCast.js`**: whoever gives the next job stands by its ring, whoever a step
    sends you to is there (`MEET`, job -> step -> name), walks up, waves, talks. While
    somebody in front of you speaks a call, step or end line, the lens is theirs: bars, one
    cut a line, `body.scene`; controls held, no story clock runs; any key, click or tap ends
    it. Never with police about, on a bicycle, in the air, on a train. No draws added: the
    crowd's own bodies (`stepOut`), dressed (`LOOKS`) and given back out of sight; the light
    on the face is lighting.js's fourth headlight spot, lent.
  - **`game/improv.js`** (pure): remarks on a crash, a person hit, speed, police, a wrong
    turn, standing about, a bicycle, walking, rain, a wound, by whoever is on the job, 15 s
    apart, never over the plot. The next call opens with a word on the last job (`hb.memo`).
  - Not done: Strake is never seen; the first train job has no scene.
- **Shops you can look into (2026-12-23; Arun: "assets needs mega improvements").** Little
  Tokyo and Regent Street, all in the one facade material: no draw, pass or outside file.
  - **`world/shopRooms.js`**: one 2048 x 3072 atlas painted at boot: eight rooms (ramen, books,
    konbini, clothes, pachinko, pharmacy, cafe, izakaya), each a back wall and a front card,
    and `WALL_ART` (doors, shutters, vending machines, meters, vents, noren, menus, posters).
  - **`behindGlass` (tokyo.js)** casts the ray into the room behind a pane. DISPLAY = a shop,
    GLASS = a flat per 1.5 m bay (curtains, blinds, lamps; more of them lit at night by
    `uShopNight`), GLASS with r >= 0.89 = mirror glass, no curtains. It needs the pane's size in
    metres: `stampPanes(geo)` writes it into `flick` as a negative number, read by a FLAT varying
    (interpolated it is noise). Geometry not through `wallFinish` must call it itself.
  - New `SURF.PICTURE` (`picture()`: an atlas rectangle, 2 triangles) and `SURF.BLIND` (a wall
    with small windows and air-con drawn on it). `dressBare` (tokyoLane.js) puts shops or back
    doors on a side that faces a street and had nothing. The fascia names the shop below it.
  - Paid for by the boxes it replaced (back walls, counters, shelves). Medium, WebGL headless,
    people off, same spots before -> after: spawn 732 -> 732 draws, 3.53M -> 3.50M; under the
    viaduct 837 -> 837, 3.97M -> 3.95M; all facades loaded 836,796 -> 827,594 triangles.
  - **Not done:** Regent's shops share these rooms (books, clothes, cafe), so a few signs inside
    are Japanese; Regent's blank flank walls.
  - Test: test/shopRooms.test.js. Pictures: docs/shots/better-shops/. fps on a real GPU: not measured.
- **A computer draws what its screen shows, and less when frames are late (2026-12-23;
  Arun: "its even slow now").** `core/screenPixels.js`: every preset drew 3,840 px on the
  long edge whatever the panel, 8.3 MP, 40.6 ms on the M2 Air. Now: the panel's own pixels
  (3,840 at most; 2.6 MP to start on an integrated GPU), then 4.6 / 2.6 / 1.5 / 0.95 MP while
  the mean frame is over 20 ms; back up for good if a step did not help. Remembered 3 days
  (`hb.px.<preset>`). ULTRA, `?res`, `?nodrs`, `?bench` keep 3,840. `pixels` in main.js is
  no longer "this is a phone": ask `kit`. Test: test/screenPixels.test.js. Counted beside
  19e3b2d (before the new streets), Balanced at the spawn: 547 draws for 478, +4% triangles,
  processor time no worse. fps on a real GPU: not measured.
- **The camera goes where you go (2026-12-22; Arun: "pov should be as he moves").**
  On foot `camYaw` comes round to your travel at 0.55/s once the mouse has been still 1 s
  (never backing up, armed, aiming or fists up); in the car a mouse look comes home above
  2 m/s (was 6). `,` / `.` hold a glance to the side (`glance`, foot and car: lens only, your
  path does not bend). Starting the game takes the pointer, and if the browser refuses, the
  bare mouse still looks: before, the mouse did nothing until a second click.
- **Shaders built late need their targets** (`keepTargets`, core/grade.js): compileAsync
  builds after `warmActor` has put the live targets back, so medium/high got one-output
  shaders for a several-output pass; WebGPU refused them and three skipped those objects.
  Test: test/warmTargets.test.js.
- **Black screen on WebGPU (2026-12-22; Arun: "just black screeeen").** `geometry.clone()`
  SHARES `userData` with the original, so `clone.userData.owned = true` marked
  `A.geo.box` as a block's own, `useCityAttributes` wrote each block's matrices into
  that one box, and the last block (one matrix) was everybody's: "Instance range
  requires a larger buffer", the whole frame refused. WebGL says nothing. It was there
  before; the new streets' build order set it off. Mark a clone with
  `g.userData = { ...g.userData, owned: true }`. Test: test/ownedGeometry.test.js.
  - **Check WebGPU before a deploy**: `node tools/webgpu-check.mjs <url>` counts the
    validation errors on the software adapter. Headless has no swap chain, so it hands
    the game an ordinary texture as the canvas.
- **Little Tokyo is cut up like the real place (2026-12-22; Arun: "read a real map
  from Tokyo streets ... try replicating").** Real numbers beside ours:
  docs/REF-TOKYO-STREETS.md. Pictures: docs/shots/tokyo-real/. `?oldtokyo` is
  the plan before. Tests: test/tokyoPlan.test.js.
  - **`world/tokyoPlan.js`** (pure) replaces the plots of 18 blocks: a lane right
    through each, two short ones off it, 848 plots for 201. `RESERVED` holds the
    shops you rob and the station's strip. Set pieces, spawn, garage, stores and
    station have not moved; the graph is still 320 / 497.
  - **23 streets are 18 m wide, not 26** (`district.js #narrowTokyo`): only
    those with Little Tokyo on both sides. `e.narrow` marks them.
  - **Lanes are not road segments**: no traffic, `tarmacDepth` does not know
    them. Ask `district.laneAt(x, z, pad)` before you put anything down.
  - **`world/tokyoLane.js`**: lane houses, what lies and stands in a lane, poles
    and wires (off the main streets now), kerb rails, yellow tactile line.
    `stripBlind` takes the sides nobody can see off every planned building.
  - Ramen alley and capsule hotel are real lanes now, so their targets moved.
  - Traffic: a car turning a corner did not see a bus stopped past it
    (`#leaderLimit`). Fixed; the plan only brought it out.
  - Cost, counted headless on WebGL at the same spots. Low: +56 to +117 draws
    (most 678), triangles DOWN at every spot (street view 3.25M -> 3.20M). Medium: spawn
    619 -> 719 draws, 3.61M -> 3.40M; the street view under the viaduct 644 -> 761,
    3.88M -> 3.96M, which is all but the ceiling: nothing more goes in there unpaid.
  - What paid: parked cars in a neighbour chunk past 92 m take their far level
    (`pl.close`, never nearer than 88 m). Far shadows of Little Tokyo come from
    one box a building (`tokyoShadow`).
  - **Not done:** cut corners, people walking in the lanes, bicycles. Streets
    are still wider than Tokyo's. fps and WebGPU not measured (no GPU here).
- **Bicycles (2026-12-22; Arun: ride one, as good as GTA's).** `game/bikes.js` is
  the one thing main.js knows; `?nobikes` leaves them out. Tests: test/bicycle.test.js.
  - **The bikes**: `vehicle/bikeSpecs.js` (mamachari, road, trail, in metres),
    `world/bikeModel.js` (one material; a draw per kind and level, 9 at most;
    9-10k / 2.8-3.3k / 1-1.2k triangles; wheels, cranks and bars turn in the vertex stage).
  - **Riding** is a sub-mode of on foot: `onFoot.active` stays true and
    `onFoot.bike` is set, so police, maps, floors and walls needed nothing.
    `vehicle/bicycle.js` is the physics (pure), `game/cycling.js` on, off, thrown.
    No shooting from it. F by a bike wins over F by a car.
  - **The body**: `game/rideBody.js`, inverse kinematics over the idle clip.
    Numbers: `node tools/sense/ride.mjs`. Pictures: `tools/bicycle/preview.mjs`.
  - **Parked**: `world/bikePark.js parkPlan`, about 450 in Little Tokyo, pure and seeded; not in lane mouths, and `behindRail` pushes them clear of the guard rails.
  - **The street's riders**: `game/cyclists.js`, five at most, on the crowd's idle
    bodies (`p.scene.kind` 'ride'), on the pavement; a wait at red, a bell, a fall.
  - The lamp is the fourth of LightPool's lent spots, no light added. That pool
    used to follow the car you had left; on foot it follows you now.
  - Cost, counted in the game on Low (WebGL) beside a rack with five riders: 5 draws,
    36k triangles, ~0.25 ms of CPU; near and mid ones cast shadows as well where the
    preset has them. Seen: docs/shots/bicycle/. fps, WebGPU, sound, pad, thumb: not.
  - Not done: a rider you knock off walks away and leaves the bike; no police on bikes.
- **Fist fights with anybody (2026-12-22; Arun: "people dont fight, i can throw
  hands at people?").** `game/fists.js` is your side (pure), `game/roadRage.js`
  theirs (`strike(p, power)`, scene kind `brawl`, four at most). Tests:
  test/fists.test.js, test/roadRage.test.js.
  - **You** (0 for fists): one press, one punch, left and right in turn; the third
    of a quick three is slower and counts double. You turn to the nearest person
    in front and step in; it is judged when the clip's arm is straight (`CLIPS`,
    measured on motion.bin). Right button, L2 or the phone's BLOCK is a guard:
    18% of a punch gets through from the front, none is stopped from behind.
  - **They**, by `streetTemper`: run, back off with hands up, or (under half)
    square up: guard, footwork, punches, a counter off the block. `TOUGH` is how
    many they take. Down, up again, and one fighter in two has another go. The
    old never fight. Only one of them swings at a time (`_turn`).
  - **Round about**: a third run, most watch, a friend joins now and then.
  - **Police**: a patrol within 50 m with a clear view is a star at once; else
    only somebody on the floor is reported, or they ring it in when you leave.
  - Shops and platforms: no fight there. Two punches scare, the third floors.
  - `main.js throwHands()` runs before `onFoot.update` and hands it the step as
    `onFoot.push`: set on vx/vz the smoothing ate it and every punch fell short.
    A blow no longer kills anybody on a platform.
  - Seen in the game on Low (WebGL, software, one man stood in front of you):
    punches, stagger, guard, his hits, floor and one star, up for another go.
    Not seen: running, hands up, a friend, a patrol, shops, platforms, a phone.
- **One next story, a till that opens, and a line that says which key (2026-12-22;
  Arun: "i dont see stories, i cant open drawer ... i am not even running").**
  Tests: test/findTheStory.test.js.
  - **Why no story showed** (read from the code; his save was not seen): the
    first job came by itself only with an EMPTY `hb.story` and no `hb.first.off`,
    THE CREW I-IV only from the phone, the campaign only after THE CREW IV. One
    job done or one Backspace in an old save, and nothing was offered again.
  - **`game/nextStory.js`** picks one story (`nextStory`) and a kerb-lane spot
    near you (`spotFor`): S on both maps, a gold ring (`world/storyRing.js`, one
    draw, 384 triangles), one HUD line. F in the ring, or stopping in it, starts
    it. Nothing while a job, race, chase or fight is on. Backspace hides it until
    you reload; the menu's "Story marker" is the lasting switch. A new story def
    is offered by itself: `story.all` in order.
  - **Till**: `game/grab.js Hands`. Only a key pressed AFTER your hands are in
    breaks it off, held 0.12 s; sights already up do not either. Reach 2.4 m,
    both sides of the counter; a brave clerk waits 3 s (`GRAB_DARE_S`).
  - **`game/coach.js`** fills the bottom line (`hud.setPrompt`): what F does,
    then Shift, 0 / 1, Tab, M, three at most, each gone after a few uses
    (`hb.coach`). Desktop only; `phone/words.js` turns the same lines into taps.
  - **Running** was a run already: 6.0 m/s, clip `sprint` (a walk is 3.2, clip
    `jog`). C, the car's camera key, crouches on foot and slowed it to 0.55:
    Shift with a movement key now stands you up.
  - **Seen in the built game** (headless Chromium, software WebGL, Low, a save
    with THE CREW I done): the S on both maps, the ring, starting by standing in
    it, Backspace and the next offer, BAY MART's till with W held ($570), 3.2 ->
    6.0 m/s with Shift. Not seen: fps, WebGPU, a phone, a pad.
- **After Arun played the live build (2026-12-22): what stopped him.**
  - **The map could not be marked**: the pointer stayed locked, so there was no
    cursor. `screenUp` (main.js) frees it while the map or the phone is up and
    takes it back after. Anything new to click on goes through it.
  - **F at speed did nothing, in silence.** Now it brakes and gets you out
    (`pullUp`); a fresh press of W calls it off. Losing the window lets every
    button go (`blur`): an aim that stuck made you walk instead of run.
  - **You start with bare hands** (`held`): with a pistol out everybody gave up.
  - **Police on easy**: `sight` 0.9 in a car, `footSight` 0.65 on foot, `pursuit`
    0.95, stars come at 0.6 and drain at 1.5.
  - **No toy cars**: `q-`/`k-` bodies only with `?oldcars`; `modern(id)`
    (vendorCars.js) turns an old save's into the drawn car.
  - **Never `import()` a module during boot that main.js also imports from**: the
    chunk imports the entry back, main waits at its top level, and the game
    stands at 75% for ever. `noEntryLoop` (vite.config.js) fails the build. Tests
    in node cannot see this: boot the PUBLIC build before a deploy.
- **Cars drawn as one skin (2026-12-22; Arun: "use only cars with proper
  detailing not a bunch of things sticking together").** Three for the garage
  (BRACKEN 4X4, DRAYMAN HD, MORROW V8) and the whole street: `h-saloon`,
  `h-hatch`, `h-estate`, `h-suv`, `h-van`, `h-taxi`, `h-police`. `?oldcars` is
  the CC0 fleet. Tests: test/newCars.test.js; numbers: `node tools/car-table.mjs [id,..]`.
  - `vehicle/bodySpecs.js` sizes (boot bundle), `bodyShapes.js` lines and cuts,
    `skin.js` sweeps a section and cuts gaps, lamps, glass and arches INTO it
    (first cell to claim a triangle wins), `bodies.js` the kits. A car is built
    when it is chosen, in 5 ms slices (`paced`); it is no download.
  - Levels: 0 yours (up to 37k triangles, like the RIVA), 1 near (10-12.4k),
    2 mid and kerb (2-3.6k), 3 far (<1k). `traffic.js #streetLod`: 32 / 92 m,
    0.7 of that on touch. Parked cars are always the mid one.
  - A street car is five draws near, two far. Glass, trim, lamps and wheels are
    ONE vertex-coloured mesh; its glass is last in the index and writes depth, so
    the driver has `renderOrder` -1 or he vanishes behind his own window.
  - The paint carries a floor facing down (`fittings`): shadows are cast by back
    faces, and without it the sun shone through the roof.
  - Cruiser: one bar, its lenses are `c.bar`; the livery is a panel of the skin.
    `spec.door` is the outline `trafficDoor.js` cuts along.
  - Feel: three optional keys of a profile (`cgH`, `rearGrip`, `betaMax`,
    config.js); no other car has them and the test pins those bit for bit.
  - Garage hall: HL 21, 17 bays, 5 x 5 plates. `node tools/showroom-cars.mjs <id>`
    redoes the display copy of one built car.
  - Left: all cars share wheelbase, wheel radius, rear drive and collision hull
    in the physics; the taxi sign has no lettering; fps not measured.
- **People you run into answer back (2026-12-22; Arun: "they should come out
  and abuse me ... exactly like humans").** `game/roadRage.js`, sources and tuned
  numbers in docs/PEOPLE.md. Hit a traffic car: the driver stops, reacts, opens
  the door, swings the legs out, stands up, looks at the dent, comes to your
  window (or to you, on foot), shouts, and then leaves, rings the police or
  fights. Walk into somebody on foot and they turn on you too. `?norage`.
  - **A scene is a generator** (`*driver`, `*argue`, `*fight` ...) and its body is
    one of the crowd's (`crowd.stepOut`, `p.scene`), so fists, rounds and bumpers
    work on it. `p.want/dir/yaw/posture/lift/up/lean` are all it may set;
    `streetPeople.js staged` turns them into a pose.
  - **The door** (`vehicle/trafficDoor.js`): cut out of the car's own skin along
    `doorBox(spec)`, once per style. Shut again, the car draws what it always
    did; open, four meshes more. `v.held` stops a traffic car, `v.empty` means
    nobody is in it (a carjack then throws nobody out).
  - Gestures are habits with weight 0 (`point_at_you`, `arms_wide` ...).
  - The fleet's drivers sat on the RIGHT; they are on the left now (model.js).
  - Speech goes to `ui/caption.js`, the chat log and `chatter.person`. It speaks
    on easy too: he asked for it. U and `?novoice` still silence it.
  - Not done: faces, fingers, being dragged out, a driver who chases by car.
  - Tests: test/roadRage.test.js.
  - Seen in the game on Low (WebGL, software): getting out, inspecting, shouting,
    the fight. Not seen: surrender, phoning, getting back in, a walked-into person.
  - A headless run that skips drawing at boot bakes a BLACK sky reflection (water
    turns black): only the harness, not the game.
- **Real people on the beach (2026-12-22; `game/beachPeople.js`).** Whoever is
  within 70 m of you on the sand borrows an idle body of the street crowd, 60 at
  most; beach.js still says where they are and draws the far ones as figures.
  Tests: test/beachPeople.test.js.
- **Every name in src/ must exist: test/names.test.js (2026-12-22).** main.js runs
  in no test; a `params` from another function had switched the street people off.
- **The game in numbers (2026-12-22): docs/SENSES.md, `node tools/sense/play.mjs
  drive|drift|chase|walk --tell`.** Its first two finds are fixed: cruisers drove
  into a stopped player, and the chase camera jammed off the road.
  Bullets now pass under a bridge's parapet (`rayHitsBox` reads `baseY`).
- **What people do with their hands (2026-12-22; Arun: "every kind of normal
  human does").** `game/habits.js`: 30 small movements as data (`HABITS`), laid
  over whatever clip is playing by the fleet's hook: scratching from crotch to
  head, cough, sneeze, yawn, stretch, watch, armpit... `bodyMarks.js` is where
  each touch point really is on each of the twelve bodies: GENERATED by
  `node tools/sense/marks.mjs`, rerun it after any change to the bodies.
  - Who: the crowd inside 45 m (`streetPeople.js`), people waiting on a platform
    (`railPeople.js #fidget`), you after six seconds of standing still, or **H on
    foot** for the next one (H stays the lamps in the car). Not with an umbrella,
    a phone or folded arms (`handsFree`), a gun, loot on the back, or a fright.
  - **Animation as numbers**: `node tools/sense/motion.mjs [habit] [--who=]
    [--on=idle,walk] [--all]` plays them on the real bodies in node: distance of
    the pads from the skin, depth inside the body, hand speed, jolt, wrist,
    elbow, feet, both arms going the same way. `LIMIT` is what a person can do.
    Measure left-handers too (11% are): half of theirs were wrong when the
    right-handed ones were clean.
  - **Then look**: `SWIFTSHADER=1 SCALE=2 PLAYWRIGHT=/opt/node22/lib/node_modules/playwright/index.mjs
    node tools/humans/preview.mjs <out> habits` (15 s). The numbers had passed a
    stretch whose left arm went up behind the back.
  - Cost: 0.06 ms a frame for 20 people at once in node, no draws. Not seen in
    the running game. Tests: test/habits.test.js, streetPeople.test.js.
- **Where this is going**: docs/VISION.md.

- **The campaign (2026-12-22).** Cast, tone and how to add a job: docs/STORY.md.
  Tests: test/campaign.test.js, test/dialogue.test.js.
  - `game/campaign.js` (data): eleven jobs after THE CREW IV, twelve with both
    sides of the choice (`unless`; the choice IS `hb.story`, no other save).
    `resolve(def, done)` picks steps, lines and money for this player.
  - `game/dialogue.js` is a queue ticked by `StoryManager.update`, so no frames
    means silence; the pause menu also calls `hold`. The DOM is written only
    when the line changes. The radio's voice waits while somebody speaks.
  - New step keys: `onFoot`, `needCar`, `hold`, `keepHeat`, `within`, `intact`,
    `ride`. `intact` reads the player's own car: another car takes no count.
  - `baseSpots` in main.js (marked HOOK) is null: the base jobs then run on
    Harbour Point streets. The compact map never moves a campaign target.
  - **Not done:** nobody has played it through in the game or heard the voices.
- **On a phone (2026-12-22; docs/MOBILE.md).** Tests: touch, phoneKit. Seen in
  headless Chromium with touch emulation only; no frame rate, no real thumb.
  - **`src/phone/kit.js` is a chunk only a touch screen imports** (JS + CSS). A
    static import of it, or `#touch` rules in style.css, would land on desktops:
    tested. Desktop pixels, textures and controls are unchanged.
  - **FIRE, AIM, JUMP and RUN could not be tapped at all**: the look area lay over
    them. `layoutFor(ctx)` (touch.js) now decides which buttons exist and what
    they say; main.js `touchLayout()` tells it. Lower middle: free for subtitles.
  - **Pixels**: a handheld draws 1.8 MP, not 6.8 (`phone/pixels.js`; four rungs,
    `?px=N`). Go through `drawScale()` in main.js, never `renderScale` directly.
  - **Textures**: `core/pbrTexture.js loadTexture` is the way to load a library
    PNG by hand: a handheld gets the KTX2 twin (23 PNGs, 6.2 MB not fetched).
  - **Aim help** for a thumb (`phone/aim.js`); `fair()` is who it may lean to.
  - **Left**: the gamepad's aim assist has no effect (`pullTrigger` copies the
    direction before `aimAssist` bends it). Not touched: it changes desktop play.
- **ULTRA 4K, an opt-in preset (2026-12-22).** `ultra` in `core/quality.js`:
  menu, title card, `/quality ultra`, `?quality=ultra`. Auto never picks it, a
  phone gets `mobile`. High's picture with every shadow, plus our own surfaces
  at 4096 and 2048. Tests: test/ultra.test.js (it also pins that the other
  presets have not moved). Pictures: docs/shots/ultra/. Table: docs/BUDGETS.md.
  - **Textures**: 20 sets, 60 KTX2 files in `public/textures/ultra/`, 150.6 MB.
    `tools/ultra-textures.py` draws them (seeded, new detail at the finer
    scale, mean brightness of the old set), `tools/ultra-ktx2.mjs PNGDIR`
    packs them (needs the free `toktx`) and prints the table.
  - **Loading rule** (`world/ultraTextures.js`): every other preset asks for
    none of them. On ultra they load under the loading card, BEFORE the first
    chunk: three does not rebuild a texture whose size or format changes, and
    render bundles keep the old one. A file that fails or is late takes the
    ordinary PNG. They are in neither the offline list nor the service
    worker's cache. A new surface: load it with `ultraTexture(path, ...)` first.
  - **The built cars** wear the paint's relief on ultra only (`wearPaint`).
  - **Too slow** (under 40 fps for 8 s, `SlowWatch`): `ui/ultraOffer.js` says
    so and offers High. Nothing shrinks the picture by itself.
  - **Not raised**: Little Tokyo's painted walls, the Regent and kit facades
    (drawn on a canvas at run time), the people (the repo has only the packed
    atlases, no larger source), the vendor cars, leaves, glass, chrome.
  - **Not measured**: fps, and WebGPU (seen on software WebGL only).
    `renderScale()` already draws 3840 on the long side on EVERY preset; left
    alone, so High is lighter in textures and shadows, not in pixels.

- **The phone, the shop and the text on screen (2026-12-22).** Tests:
  publicShop, garageText, jobText, mapNames, startArms, chatFade.
  - **Cars**: `garage.js inGarage` is the one list of what an edition has.
    `PHONE_CARS`, `RACE_CAR`, `carName`, `carTag` and /car all come from there;
    the public edition has no `s-` car and names none. Its old saves drive
    RIVA SIX and get back what the ZR1 and ZL1 cost, once. The HUD reads
    `hud.garage.fitted`, not the save.
  - **Phone**: `OPEN_BOTTOM` and a height of min(580px, window - 16px).
  - **Start**: a pistol with 60 rounds (`weapons.js startingArms`). `carries`
    says which guns you have: any with a round left. Saves keep theirs.
  - **Mission line**: `hud.js missionLine`; a count and a clock only for a run
    that has them. A story step with `enter: block` ends inside that store.
  - **Place names**: `world/placeNames.js placeAt`, for the map and the radio.
  - **Left**: HEIST I still says Camaro (storyMissions.js), and one line there
    still sends you to the spray shop's old name.

- **Police who come for you (2026-12-22).** `tools/sim/police.mjs` runs the
  real Traffic under node round a scripted player (`Chase`; `street()` is the
  plan without buildings, `buildCity()` the lot). Tests: test/policeArrest.test.js,
  test/fightSteps.test.js.
  - **On foot, distance is the officer's (`coverX/coverZ`), never his car's.**
    `c.x/c.z` is the cruiser he left 20 m away: using it meant no arrest and no
    end to `advance`. `__police()` still prints the car's.
  - `nextState({ fires })`: below `fireFrom` he comes on until he has you; from
    it he shoots, then closes. Arrest is 5.5 s in reach (11 s if one man is out).
  - **Hiding starts when somebody answering gets there** (`policeAi.Response`,
    25 m from `seenX/seenZ`; in a shop, when one is inside), else after 60 s, or
    8 s when no unit is on the road (the Sands). Trail over 3 s cold: cars and
    officers make for `quarryAt`, where they last had you.
  - Officers walk round buildings (`WalkField`, one flood per place they make
    for). Cruisers off the road still drive through them.
  - Easy pays for it: `sight` 0.65 (45 m), `pursuit` 0.8. Counted over 20 robberies:
    nobody who kept moving was arrested; on foot 17-18 of 20 got clear.
  - `traffic.onOfficerDown` is the only way a job hears of an officer down. A
    `needDowned` step keeps `FIGHT_HEAT` while you are within 60 m of its zone.
- **Controls, cameras and the pause menu (2026-12-22).** Tests:
  test/controls.test.js, cabin.test.js, menu.test.js.
  - Look: a positive camPitch / lookPitch looks DOWN, so `look` ADDS dy, and a
    kick (`onFoot.kick`) takes away. Mouse, thumb and stick all go through
    main.js `look()`, which applies game/settings.js (invert, sensitivity).
    Never call photo/onFoot/chase `.look` from anywhere else.
  - Horizontal look in the CAR cameras is still reversed (mouse right turns the
    view left). Left alone: the tank turret aims off lookYaw and tests pin it.
  - Cockpit: `vehicle/cabin.js`. `seatView(hero, inside, car)` is the ONLY place
    that shows or hides the driver, the glass and the cabin; do not toggle
    `driver.visible` by hand. Sedans pass their measures (`fit`), fleet bodies
    are measured off their own top edge. In the seat the near plane is 0.12 m.
  - Menu: `ui/menu.js`; `escapeTo()` is the whole order of what Escape closes.
    Paused = renderTick returns early, `performance.now()` is held
    (core/stopClock.js), the AudioContext suspended. A setTimeout is NOT held,
    so the menu refuses to open during the busted and wasted scenes. In a room
    (`net`) nothing stops. Quality only cycles the presets of core/quality.js.
- **Railway polish (2026-12-22).** Tests: test/railPolish.test.js.
  - **Rain**: `railPlaces.js railRoofs` lists every roof, `tokyoRail.js roofs()`
    those near the lens and the cars; `weather.js shelter` sends drops under
    one back above it. A new roof goes in `railRoofs`.
  - **Boards** (side and front): `railLook.js GOING` holds the texts, `goingOf`
    picks one by direction, the material looks it up further along the sheet
    (`userData.board`). No extra draw, no repaint.
  - **Clocks**: the dial is a picture, the hands are in `siteMaterial` (vertex
    kind `SITE.clock`), turned by one shared uniform, `setClocks(hour)`.
  - **Big map**: `hud.js legendRows` wraps the legend beside the title bar,
    `moveApart` puts stations and shops side by side.
  - **People**: everybody waiting has a `spot` 0.8 m from the others, steps
    aside for you (`#makeRoom`, `freeSpot`) and goes round people (`#steer`);
    in and out on different sides of the stairs. `away` people have no body
    until the way in is clear.
- **Fort Halstead, the army base (2026-12-22; `world/militaryBase.js`).** 132 x
  100 m on the empty Harbour Point lot (block 498), gate on the street towards
  the city: `/tp base`, `?nobase` leaves it out. All modelled in code. For
  other systems: `basePlan(district).spots`, `base.inside(x, z)`; the name of
  the place comes from `district.base`. No police logic.
  - **`baseSolids()` and `baseParts()` are held together by the test**: move a
    thing in one and it fails until the other follows.
  - **Nothing is modelled at boot.** Inside 660 m it is built in ~600 steps at
    `BUILD_MS` a frame, drawn inside 500 m, one mesh joining a frame. Lite on
    the mobile and low presets (320 m). The spawn is 727 m off, outside both.
    A new part goes behind a `yield` in `partSteps`.
  - 14 draws is its ceiling and it has 14: new parts join a material it has.
  - The wind turbine that had the lot's middle stands 74 m west (`shift`,
    landmarks.js).
- **The inspector: every placement against the plan (2026-12-22).**
  `node tools/inspect.mjs [section] [--full] [--hosted] [--all]` boots the
  city in node (`tools/inspect-world.mjs`; ~25 s, ~0.5 GB, whole bay ~45 s),
  builds every chunk and checks props, buildings, parked cars, spawns, stores,
  doors, rail, targets, markers and asset paths. Tolerances: `TOL` at its top.
  - **Fixed, compact city** (`test/inspect.test.js`): traffic lights stood
    1.2 m out in the road (1,263 of 1,274; now 0.7 m behind the kerb, 1,004
    masts: an approach with no pavement gets none); every parked car was
    turned the wrong way about its street (1,123); Little Tokyo lanterns built
    twice on a chunk seam; its shop signs and stalls in the road; lamps, trees,
    benches and hydrants inside buildings; quay walls over the kerb; park
    pieces in one another; `/tp tokyo` off the road.
  - **`world/frontage.js`**: `inBuilding(district, x, z)` knows every plot in
    the city, Little Tokyo's after its walk to the kerb. Ask it before putting
    anything on a pavement: a chunk's own boxes miss the neighbour's. ~40 ms
    once, then ~1 us a call.
  - **Left:** 12 buildings with a wall in a road (nine over 3 m, plots in the
    district file); metro floor 0.96-1.05 m above the platform at Little Tokyo
    and 0.14-0.20 m at Kingsway North (`railRoute.js` climbs through both
    halls); ~19 small overlaps; more in the whole bay (`--full`).
  - **Not looked at in a browser:** how the moved lights, their lenses and the
    turned cars look. Frame rate not measured (no new draws).
- **Sound, measured (2026-12-22). Nobody has listened to any of it.**
  `tools/audio-audit.mjs` renders every sound of `game/audio.js` offline and
  prints peak, loudness (K-weighted, 400 ms), tail, clicks and offset. Found
  and fixed: two beds and the flat-tyre slap leaked with everything off (the
  silence is 5 dB quieter now); the engine was as loud at a light as flat out
  and ran on after you got out; a car door was louder than a gun or a blast;
  steps, landings, dry clicks, mission cues and the explosion were in the bank
  and never called; `?night` always hissed with rain. New: `game/ears.js`
  (steps by ground and pace, sitting, a crowd taking fright, all from where
  YOU are), train doors, motors, a metro that differs from the local. A bed's
  swell is a share of its level, never added to it. Tests: test/ears.test.js.
- **The maps follow you on foot (2026-12-22).** Both maps and the route were
  drawn from the car you had left, so on the beach the arrow stood in Little
  Tokyo. `hud.you` (main.js) is where you are on foot; on a platform or a
  train there is no street route at all.
- **Customers in the shops (2026-12-22).** `game/customers.js` (pure, in the
  store's frame): up to six in a market, five in a liquor store, four at the
  jeweller's come in, look along the shelves, pick things up, queue at the
  till, pay and leave, round the furniture (a 0.3 m grid, pulled tight). In a
  robbery whoever has a clear way runs out, somebody under your sights puts
  their hands up, the rest get down and may bolt later. The fleet did not
  grow: two bodies are the shop's own, the others are lent by the railway,
  which away from its platforms never uses more than 20 of its 34
  (`RailPeople.lend`). A brave clerk's pistol was never drawn (a missing
  import in `storePeople.js` threw); fixed. Tests: test/customers.test.js.
- **The railway reacts, and the police use it (2026-12-22).** `world/railPeople.js`:
  your sights on somebody put their hands up, a shot or a raised gun sends a
  platform down the stairs (or to its far end when you stand in the way), and
  people in a train, on a seat or at a counter get down and run at the next
  open door. They can be hit; they witness crimes. The two hand poses are
  `world/scaredArms.js`, a fleet hook over the clip. The railway's own police
  know you while the street's trail is under 8 s old, or from three stars.
  Street officers come up (`game/railPolice.js RailEntry`; three of them, the
  rest hold the stairs): `c.deck` says which floor an officer is on, because x
  and z do not, and on a platform only somebody on it can arrest you. A train
  under way is out of reach (`traffic.blind`). Boarding in sight of them holds
  the stars for 20 s, or for the whole ride from three stars (`RideTrail`);
  unseen, it is a corner turned. Tests: test/railReact.test.js. Not done:
  police do not board trains.
- **The first five minutes: FIRST TRAIN OUT (2026-12-22).** Four seconds after
  a plain free-roam start a player who has done no story job is given one:
  drive to BAY MART, rob the till, get up to the elevated station at Little
  Tokyo, ride to Halstead Sands, lose the police, walk out to the sand ($2,500,
  then THE CREW I is named). `game/firstTrain.js` is the job (pure: steps with
  `pass`, `line`, `back`), `storyMissions.js` runs it (`guided`), `main.js
  firstFacts()` is what it can see. It is only a marker and a line: Backspace
  or SKIP on the phone stops it coming by itself (`hb.first.off`; the ring and the phone still
  starts it), another job or race pauses it, and every step works on foot.
  Arrest or death goes back to the shop if the takings were lost, otherwise to
  the station; a reload does the same (`hb.first.step`); a missed train is the
  next train. `?nofirst` is the switch. Tests: test/firstTrain.test.js.
- **A third fewer triangles, same picture (2026-12-22).** Spawn 4.18M -> 2.42M,
  Little Tokyo platform 5.42M (both trains in) -> 3.08M, riding 3.15M -> 1.50M;
  counted headless at Medium on WebGL. WebGPU merges the street kit per chunk
  and was NOT counted. What had been spending them, and the rule each left:
  - **Never draw what is behind you to get its shadow.** `SHADOW_ONLY_LAYER`
    (renderer.js, layer 4) is seen by the sun's near shadow camera only. Trees
    (`forest.js`), people (`humans.js`) and train cars (`tokyoRail.js`) cast
    from meshes on it, one level of detail below what is drawn.
  - **Trees thin with distance**: `TREE_STEPS` 45 / 110 m, half the sprays,
    then a quarter, each grown so that the crown stays as full.
  - **People are culled by `core/viewCone.js`** just before the render
    (`fleet.eye`, `fleet.draw()`); the beach crowd also stops at 450 m. It was
    530k triangles, drawn from 1.5 km away on the full map.
  - **The Himalaya range** was 262k from anywhere: `thinRelief` (khumbu.js)
    within 0.002 of its distance, in four strips; the full mesh from z < 620.
  - The balustrade by the sea: square balusters past 60 m, in 96 m stretches.
  - Left alone: parked cars' trim (~330k at the spawn), the Tokyo fronts.
  Pinned by `test/viewBudget.test.js`.
- **Country beside the railway (2026-12-22; `world/railLand.js`).** From the
  viaduct's end to the Sands: meadow 250 m out on both sides (`landPiece`,
  250 m a piece, one mesh, ~26k triangles in all), strip fields, and at
  `SIGHTS` / `MILLS` a farm, a solar field, allotments, a football ground, a
  camp site, a tractor and four turning wind turbines. ~470 trees and shrubs
  join the city's Forest under the key 'railside' with a reach of 440 m
  (`forest.add(..., reach)`), so they thin like the rest; they cast no shadow,
  a dark disc on the grass stands for it. `landPlan` is pure and
  `test/railLand.test.js` keeps everything off roads, water, track and each
  other: move a sight only with it open. Nobody can walk there. The hotels on
  the front have backs now (`beach.js hotelBack`: windows, balconies, bins).
- **The helicopter's searchlight is a light, not a disc (2026-12-22).**
  `world/searchlight.js`: a hot middle in a dim skirt that reaches zero inside
  its quad, long away from the lamp, plus a shaft that fades before it lands;
  strong after dark, a pale patch by day (`heli.night`, set in main.js with
  the other night values). The SpotLight used to be aimed in world axes under
  a turned parent, so it pointed beside you: now `worldToLocal`. Nothing of it
  shows past 200 m (`reach`). The pool is flat on `elevationAt`: it does not
  climb walls (the spot does) and lies over nothing but ground.
- **The robot (2026-12-22): `node tools/robot.mjs`.** A player that walks and
  drives the real city under node (no browser) and lists where you get stuck,
  fall through or end up inside something. About a minute; `--minutes=20`
  covers the compact map (13 min here), `--full` the whole bay, `--seed`,
  `--only=drive,walk,...`, `--out=x.json`, `--replay=x.json`.
  `tools/sim/city.mjs` builds every chunk with the game's own collision and
  can be used by other tests. Budgets count work, not time: a seed repeats.
  - **Compact map, seed 2, after the fixes:** driven 92,991 m, walked
    105,368 m; all 32,620 m of road, 4,375 of 4,377 pavement points, 1,146 of
    1,146 block points, 141 of 141 doorway/stair/gate/train-door passes, 5,228
    exits from a car. On foot: never stuck, never through the floor.
  - **Fixed, each with a test** (`test/robot.test.js`): F could put you
    through a shop or garage wall (the way out is checked now; the helicopter
    and tank too); on foot, parapets overhead were walls at street level and a
    deck's side lifted you onto it (`onfoot.js`: the solver and the floor get
    your height, `LEDGE` 1.6 m); the railway bank closed the expressway above
    it at (3164, 2100); yards over 120 m long had no walls at their ends; 160
    terrace solids were turned a quarter; two yards stood on a street
    (`offTheRoad`); `/tp harbour` was in the water, `/tp airport` in a house.
  - **Left:** cars wedged between a street tree and a wall after a crash (9
    confirmed in 701 cross-country runs; you can always get out on foot).
    The rest of this list was fixed the same day: next note.
  - **It cannot see** what is drawn: a model with no solid, a texture, the
    camera. Nor traffic, crowds, police, missions, the tank, the helicopter or
    the raceway's own rules. Props are placed for real, meshes are stand-ins.
- **Roads and water (2026-12-22; `world/waterEdge.js`, test/waterEdge.test.js).**
  The robot drowned cars on the driving lane at 21 places of the full map. The
  cars were on the road; the road was wrong. Same seed after: 276,873 m driven,
  none in the water, and none with a second seed. Node only: nobody has looked
  at the new parapets in a browser yet.
  - **A carriageway is never water** (`district.inWater`, `onCarriageway`). The
    plan runs roads over the river and the bay without listing them as bridges.
    `wetRuns(seg)` finds those stretches; `spans.js` gives them soffit, fascia,
    columns and parapet, and closes the end of a road that stops over water.
  - **The bank has the bridges' parapet** wherever a road comes within 17 m, or
    40 m round a dead end (`waterEdge.js`, `fence` in spans.js). Banks away from
    roads stay open. A swimmer climbs over it (`onfoot.js`).
  - **The sea starts at `COAST` (30 m past the edge)** for the drowning test too;
    it was 20 there and 30 in the picture.
  - **Every chunk builds its own stretch of a deck** (`spanByChunk`). Only the
    owner did, so a long street's bridge elsewhere had no parapet or columns.
  - **Steps:** the deck you ride ends where it is drawn (`spanHeight` band), and
    a bridge's footway has a rail and a wall at its outer edge.
  - The raceway island's road climbs to it (`meetIsland`); the lift bridge's
    parapet meets DOCK ROAD's; one slip road up to the expressway is open again.
  - **Nobody parks where the getaway car waits** (`stores.js GETAWAY`).
  - **Left:** the slip road DOWN from (3191, 1346) runs into the expressway's
    parapet at (3205, 1316), as before; two side streets end against the lift
    deck's side at (1925, 2649) and (1930, 2640); three buildings stand in a road
    (robot list). `tools/inspect.mjs stores` crashes: it reads `SHOPPERS`, which
    `stores.js` no longer exports.
- **Sit on the train (2026-12-22).** Aboard, F near an empty seat sits you down
  (`me.sit`, kept on the seat by `tokyoRail.js #hold`; posture 'sit' in
  `hero.js`); F, a step, a jump or the sights get you up. Trains only: the
  platform benches are not seats yet.
- **The railway: a train and a metro from Little Tokyo to the beach
  (2026-12-22; "train and metro needs A grade assets").** Two lines, both
  ridden there and back, all modelled in code (no download, no licence).
  - **Route** (`world/railRoute.js`, pure): `line` 2065 m, viaduct from the
    spawn bridge, down a bank at s 1092 to level ground; `metro` 2276 m,
    tunnel under Kingsway, out of a cutting at s 1614-1754 and beside the
    railway to the same terminus, HALSTEAD SANDS (3712, 2160). That is outside
    COMPACT_POLY: `district.railEnd` is its own island of the play area (an
    array of polygons in `makePlayArea`), and main.js keeps city chunks built
    within 140 m of the line. Move a leg in PIERS only with the test open.
    The metro is dead level through both halls (it used to climb from its
    first metre, and Little Tokyo's doors opened a metre above the platform).
  - **Plan** `railPlan.js` (stations, edges, holes in the pavement), **places**
    `railPlaces.js` (floor, walls, platform edges), **runtime** `tokyoRail.js`:
    `rail.at` is null (street) | 'el' | 'sands' | 'hall0' | 'hall1' | 'car' and
    answers for floor, walls and lens while set. Trains run by timetable
    (`services`); one waits for you nearby, never jumps in sight. F boards,
    alights, takes the metro stairs; open doors can also be walked through.
  - **Models**: cars `railCars.js` (fine / mid / far), track `railWay.js`,
    furniture `railParts.js`, stations `railStations.js`, materials
    `railLook.js` (cars) and `railSiteLook.js` (sites). Geometry is made one
    piece per quarter second, nearest first.
  - **People** `railPeople.js`: up to 34 crowd-fleet bodies (20 seen from the
    street) go to the nearest of ~200 passengers, shopkeepers and guests; six
    officer kits do staff, cleaners and police. `sit` puts the hips 0.44 m
    behind the origin. Their reactions: the note above. Police cannot see you while `rail.hidden`.
  - **Cost**: what lies on a viaduct (sleepers, clips) is not drawn when the
    lens is below it (`hooks.eye`), and `rail.sealed` leaves the city's chunks
    out of the picture in the halls and the tunnel (main.js round
    `grade.render`). Counted
    at Medium after the cuts of the entry above (WebGL backend, whole
    picture): spawn with a train in 455 draws / 2.42M triangles, platform with
    both trains 486 / 3.16M, riding 271 / 1.83M with the country of railLand.js. fps NOT measured: no GPU here.
  - `?norail` is the switch; `test/tokyoRail.test.js` pins clearances, the
    timetable, a walk and ride through all of it, and triangle ceilings.

- **The opening (2026-12-22; "make more aesthetics at the start").** Still no
  menu, as you decided on 2026-09-24: the first key, tap or button drives. Over
  the live city sit the name and one line, while `game/titleShots.js` (pure,
  tested) moves the camera through four slow shots round your car.
  `main.js titleCamera` applies them, holds the clock at TITLE_HOUR, puts your
  own hour back (that is the one saved in `hb.clock`) and cuts to the chase
  camera behind `#veil`. HUD hidden until then (one `:has` rule in style.css).
  The loading screen sets its title in the same corner and dissolves
  (`dropBoot`). The old mode-card markup is gone; `MENU_MODES` in main.js is
  unused by it. `#hud.gone` still means "no opening" for the recording tools.
- **Headlamp beams were back to front (2026-12-22).** `vfx.js beamCone`: narrow
  at the lamp, wide and faded out by 12 m, thinned at its outline by view angle.
  The lamp halo and the road pool fade to zero inside their textures. Seen in
  the game on Low (WebGL); the WebGPU backend has not been.
- **Stores you can rob, a real player body, police who face you (2026-12-22;
  Arun: "go inside buildings stores to get money from the cashier table").**
  `world/stores.js`: five shops on free frontage (BAY MART 2289,1583; KOBAYASHI
  GOLD; HARBOUR LIQUOR; NIGHT OWL 24; KINGSWAY WINES), procedural, no download.
  `game/robbery.js`: aim at the clerk -> hands up -> the bag fills while the gun
  stays on them -> F takes it -> alarm (2.4 stars). The money is banked only at
  zero stars, away from the store; busted or dead loses it. F also empties the
  till by hand and smashes the jeweller's cases. Restocks after 5 minutes.
  `?nostores` is the switch. There is no title menu (see the opening, below):
  the way in is the ring on the street (`game/nextStory.js`), the phone (M), or
  walking through a shop door.
  - **Hands at the till**: `robbery.js tillWork(u)` is the one timeline (drawer
    open, five handfuls across, drawer shut, zip run) and `handsAt` the two hand
    targets; body, drawer, notes, bag and money all read it, for the clerk
    (side -1) and for you (+1). Move or aim to break off: you keep what is in
    the bag. The camera goes round to see your hands (`onFoot.watch`).
  - **Tempers** (`TEMPERS`, seeded per restock): meek; sly (presses the alarm
    while bagging unless you stand within WATCH_R); brave (draws when your gun
    has been off them DARE_S; aim back within DRAW_S and they give up).
  - **Hold-up camera** (`onFoot.holding`): closer and further right while you
    aim at a clerk, so their hands at the till are in view.
  - **Police use the door**: `StoreEntry` (robbery.js) is `traffic.entry`. Two
    come in, the rest cover it; `indoorsAt` keeps them out of the furniture.
    Officers still have no wall collision anywhere else.
  - **The crew story**: `crew_1..4` in storyMissions.js, played in order
    (`after`, saved in `hb.story`), steps with `rob`/`take`/`heat`.
  - Sounds: `tillCue` -> `audio.till(cue)`, synthesised. Never listened to here.
  - `world/robberyProps.js` (till, notes, holdall, counter) and
    `world/storeDressing.js` (walls, ceiling, fixtures, neon; `STANDS` is their
    collision) share one 1024x2048 canvas atlas and one mesh per store. Walls
    and floors per kind: tile/vinyl, boards/planks, damask/marble.
  - Cost, counted: 16-17 draws and 44-62k triangles for a store in view; stock
    and props inside 75 m only. fps NOT measured: no GPU here. F3 it.
  - The inside carries its own light (`roomMaterial`, emissive by height): no
    lamp is added to the scene.
  - `world/officerHuman.js`: police, clerks, shoppers and you share the crowd's
    HumanFleet (+12 slots). Two-bone arms in the fleet's hook; the weapon sits
    on the hand the bones really give. `game/hero.js` is the player; `?oldhero`
    keeps the old rig, which also stands in until the bodies load. Faces and
    sunglasses from the wardrobe do not carry over; colours and body do.
  - **Officers were turned wrong**: `-face + PI/2` where a +X-facing body needs
    `face`. Fixed in traffic.js and roadblock.js, pinned in robbery.test.js.
  - On foot the lens sits over the right shoulder, comes in front of walls
    (firstBuildingHit) and shots leave from under the crosshair.
  - Light: day and golden fill up, contrast and vignette down, a rose band
    between the amber and the blue (`dome.userData.blush`). The dials shrink on
    windows under 1300 px.
- **Real people on the pavements (2026-12-22; Arun: "create Humans and their
  body movements identical to human").**
  - **Bodies** `world/humans.js` `HumanFleet`: twelve MakeHuman people (CC0;
    `tools/humans/`), GPU-skinned and instanced, three levels (7-8k / 2.1-2.4k
    / 0.9-1.0k triangles; 8 near inside 11 m, mid to 34 m).
  - **Movement** `game/humanMotion.js`: 53 CMU motion-capture clips
    (`tools/humans-motion/`), one `HumanMotion` per person. People move at
    `motion.speed`, never at the speed asked for, or their feet slide.
  - **`game/streetPeople.js`** joins both to `crowd.js`, which still decides
    where people go (`crowd.wear(bodies)`): own pace, a step to start and stop,
    pairs that face each other and talk, fall_back / getup_back, the umbrella
    arm. The old figures stand in until the files are in, and stay if they
    never come or with `?figures`. Player and officers are still the old ones.
  - Cost for 90 people: 5 draws / 175k triangles before shadows (the figures:
    2 draws / ~200k), 5 MB download after boot, ~0.5 ms CPU, 25-36 MB of
    texture (calculated). fps and the WebGPU backend NOT measured (no GPU).
  - People keep out of buildings now (`crowd.solids` = `world.nearbyBuildings`,
    `inWall`): in Little Tokyo the pavement line often ran through a shopfront.
  - Weak: static faces, no fingers, collars and hair go ragged past the near LOD.
  - **Skin and clothes that came through each other (2026-12-22, `pack.mjs`).**
    Andre's shoulder lay 4 mm OUTSIDE the tee once the arms came down (in the
    T-pose it did not, so test posed bodies); Kenji's trousers ran on up inside
    the jacket and showed as black patches when walking; the build had left
    pinholes in Amara's back. `tuck` moves what is under a garment 6 mm
    beneath it and drops what is wholly covered, `close` fills pinholes. All
    twelve checked by eye: `preview.mjs <out> shoulders-`.
- **Block slabs were drawn one kerb (15 cm) too high (2026-12-22)**: a double
  lift in `districtWorld roundedSlab`; it buried the garage floor and shoes.

- **The garage, light cars, doors (2026-12-22; Arun: "create a garage and put
  all at place", "rebuild those 14 cars", "check if we can cleanly open
  doors").**
  - **Vendor cars rebuilt** by `tools/lighten-cars.mjs` (config per car in
    `CARS`): hidden faces dropped, cabins kept, one atlas, alpha glass
    instead of transmission, nodes `Door_*` / `Wheel_*` / `Caliper_*`. Same
    look, 55 -> 18 MB, ZR1 978 -> 15 parts. Rebuild from the heavy originals
    at 74abf50, never from the light files. Licences unchanged: a light copy
    is still a derivative (NOTICE.md there).
  - **`vehicle/carRig.js`** spins, steers and flattens the wheels and hinges
    the doors of all eight; the six built cars have doors cut from the loft
    with a lining and glass (`sedans.js` DOORS). `userData.doors` is the worn
    body's; the driver's door is `doorFL` (left, -Z).
  - **Halstead Garage** (`world/showroom.js`): block 313, Little Tokyo, 295 m
    from the spawn, `/tp garage`, `?noshowroom`. Drive through; 14 bays; the
    car you wear is out of its bay. N beside a car takes or buys it
    (`garage.point(file)` moves the B/N cursor, prices and the save stay in
    `garage.js`); on foot the car is brought to the aisle. A bay's solid
    leaves with its car.
  - Display copies: `node tools/showroom-cars.mjs` (after ANY change to a car
    or to sedans.js), 8.4 MB for 14, fetched inside 220 m, drawn inside 90 m.
    Cost standing in the doorway: 71 draws / 248k triangles (budget 1400 /
    4.0M); nothing at the spawn. fps not measured (no GPU here).
  - Vendor bays are absent on hosted builds and phones, like the cars.

- **Unused files removed (2026-12-22; Arun: "remove things which we dont
  use").** Nothing here was reachable from `src/`: `_to_delete/`,
  `assets/source/unused-vendor/`, `avatar-pipeline.zip` (every file in it is in
  the tree), 35 debug JPEGs at the root, `src/game/save.js`, `characters/hero`
  (7 MB), Kenney's commercial kit bar `building-skyscraper-d`, Kenney
  characters, fences/paths/chimneys/solar and four unused cars, `props/gun.glb`,
  nine GLBs the manifest never listed, and four assets nothing placed
  (`tactical_crate`, `cantilevered_blade_sign`, `hotel_entry_canopy`,
  `mature_date_palm`). Manifest 141 -> 136. All of it is in git at 74abf50.
  KEPT, unwired but finished: `game/versus.js`, `game/wager.js`,
  `world/port.js`. `assets/source/characters/hero` stays (genchar output): a
  FULL `npm run ingest` would ship it again.

- **Street kit rebuilt, and turned the right way out (2026-12-22).**
  - **Every cylinder in the kit was inside out** (`tools/lib/mesh.mjs`
    `cylinder`/`#fan`, half the chamfers, clockwise `profile()` sections):
    lamp posts, bollards, bins and the fountain drew the inside of their far
    wall. 2,458 of the kit's 14,339 LOD1 triangles; 0 now. Fixed in the
    builder (`#face` winds to the normal), all generated assets re-ingested;
    `test/kit-assets.test.js` checks the SHIPPED files.
  - **18 props re-authored** (lamps, signal, sign, both benches, both bins,
    bollard, hydrant, post box, meter, cabinet, A-board, planter, notice
    board, cone, cycle stands), chosen by a census of the compact city.
    Sheet: `assets/renders/kit-street-before-after.png`.
  - **Paint**: `mesh.paint(hex)` + the tag `painted` -> COLOR_0 (paint x AO)
    survives the merge (local, worker and debris). A material with any colour
    in a chunk merges whole under its `tintedMaterial` clone, so containers no
    longer cost their extra draw. `catalogue.paintedMaterials()` feeds the
    boot warm-up.
  - **Signals**: the live lens sat behind the housing for the traffic it
    governs; it now runs through the head and shows on both faces.
  - Cost, replaying dressChunk over the compact city: worst 3x3 ring 270k ->
    377k LOD1 triangles (2.7% of the budget), no draws added.
  - Not seen in the running game (reviewed offline, back faces culled).
    Play-test: a post box, hydrant and bench in the Old Quarter by day; a
    signal from the driver's seat; lamp heads at 21:30 (the glowing cap should
    sit under the housing); knock a bin over -- it should stay green.

- **Installable (2026-12-12; Arun: "how can users land it on their
  laptop").** `public/manifest.webmanifest` (relative `start_url`/`scope`/
  icon paths, so it installs from any folder) + `public/icons/` (cut from
  `assets/art/app_icon.jpg`) + the existing service worker make the page a
  PWA: Chrome and Edge show their install icon, and the loading card's
  `#bootinstall` button calls the saved `beforeinstallprompt` (tail of
  `core/offline.js`). Safari/Firefox never fire the event; the button stays
  hidden there. SAVE OFFLINE is what makes the installed app play with no
  connection. Not yet seen installing in a real Chrome.

- **GitHub Pages (2026-12-12; Arun: "deploy it in github.io, easy to load
  anywhere").** `.github/workflows/pages.yml` builds on every push to `main`
  (npm ci, npm test, `vite build --base=./`, offline list) and publishes
  `dist` to https://mrarun005.github.io/nightfall-drive/. One-time owner step:
  Settings -> Pages -> Source: "GitHub Actions". The game's paths are
  written from the site root; `core/base.js` (imported FIRST by main.js)
  teaches the base to the three exits: `DefaultLoadingManager.
  setURLModifier(url)` for every three loader, a `fetch` wrap, and `url()`
  in `core/offline.js`; `public/sw.js` hangs its paths off
  `registration.scope` (`ROOT`). With base '/' (Cloudflare, Vercel, dev)
  `url()` is the identity and nothing is wrapped. A NEW path that leaves the
  game by another door (an `<img>`/`<video>`/`<audio>` `.src`, `new
  Worker`) must go through `url()` itself. Checked: the `--base=./` build
  served under /nightfall-drive/ by a static server, headless boot, 216 requests,
  0 missing, none outside the folder. Pages has no single-page fallback
  and caches everything for 10 minutes.

- **A boot that dies says so (2026-12-12; Arun: "stuck at loading, Waking
  the GPU").** The deployed build boots in headless Chromium, so the hang was
  his machine; the loading card had no way to show why. Three holes closed:
  (1) `index.html`'s inline script writes any error, unhandled rejection or
  failed script download onto the card while `#boot` is up (`#booterr`,
  cleared by `setBootProgress` when the boot moves on), and says so after
  20 s if the module never ran (`window.__bootRan`); (2) `renderer.init()`
  can HANG (WebGPU adapter/device request never settles, so three never
  falls back): 15 s without an answer reloads ONCE with `?webgl`;
  `core/gpu.js` gives its own adapter requests 2 s (`soon`) -- they hung the
  same way one phase later; (3) `sw.js` no longer caches a text/html answer
  under an `/assets/*` address (the hosts answer a missing bundle with
  index.html, 200). Verified in headless Chromium against `vite preview`:
  aborted bundle and html-for-js both show the message; a never-resolving
  `navigator.gpu.requestAdapter` reloads to `?webgl` and reaches 75%. NOT
  confirmed as the cause on Arun's machine: wait for what his card says.

- **Focus, the driver's ability (2026-12-12, `game/focus.js`, pure, tested).**
  GTA V's slow-motion bar tied to the street skill loop: near misses and
  finished drifts fill it (`focus.charge(e.pts)` beside `skillHud.event`),
  driving over 110 km/h trickles it; Y / D-pad down toggles it (action
  `focus`); the bar drains in REAL seconds (6 s full) and switches itself
  off. `focus.update(realDt, focusAllowed())` returns the frame's dt factor
  (0.4..1, eased ~0.3 s), applied in `frameBody` right after hit-stop --
  the one place dt is scaled. Your hands stay real-time: keyboardSteer gets
  `dt / focusScale`, and `car.focusBoost = 1 / focusScale` multiplies
  dynamics.js's steer rate. Car AND on foot (bullet time: `FOCUS_HIT` in
  main.js -- range target 60, officer body 110, head 260, downed 300; the
  pad's look rate also runs on real dt); off in the tank/heli, photo, film,
  the wasted clip and multiplayer. Seen in a headless boot (software GL):
  bar gold at 0.5, Y turns it blue and drains it to off, 0 errors. Look: `grade.setFocus(k)` (uFocus:
  -28% saturation, a cool edge). HUD: `ui/focusHud.js`, a bar under the
  minimap (the stars own the space above; hidden on touch, where FOCUS is
  a drawer button with no meter). The bar is
  not saved between sessions (starts at 0.5).

- **Regent Street, the Quadrant, London markings (2026-09-24).** All node-
  verified, headless renders checked; nobody has driven it on a GPU.
  - **Regent Street** = the Kingsway boundary road (1907,1769)-(2880,1763),
    `district.js #regentStreet`: narrowed 26 -> 18 m in the DATA (roads,
    graph edges; every consumer derives from them), named, both sides lined
    by `regent.js` (a 60 m strip south of it is planned as Kingsway,
    `RS.strip`), ONE cornice (ground 5.2 + mezz 3.0 + 3 x 3.6 -> 19.3 m,
    mansard ~23.5 m), planned FIRST (`rank`) so side streets cannot take its
    line. `#regentSideStreets`: roads meeting it under 40 deg are cut back to
    their first junction >70 m off (three Harbour Point diagonals), other
    non-arterial side streets are 11 m (`SIDE_W`) over their first block
    (`#splitRoadAt`). Real-street figures and sources: docs/REF-REGENT-STREET.md
    and the commit messages (7c1472e, 11c478f).
  - **The Quadrant** (`#quadrant`): an arc tangent to Regent Street at
    (2056,1768) to the junction (1934,1659), R 123 m, 179 m; it REPLACES the
    straight corner (edges dropped, `#rebuildRoad` re-derives polylines).
    Curve plots are 10-13 m (sagitta). Graph now 1781 / 2915 full, 320 / 497
    compact (tests pinned). All of this runs BEFORE the compact graph is
    clipped -- after it, traffic drove removed roads.
  - **Markings** (`districtWorld #streetFurniture`, `#paintStyle`): London
    (near Regent buildings, Old Quarter) white dashed centre + double yellow
    at the kerb; Tokyo one solid white centre. Crossings / stop lines / the
    traffic gate sit outside `junctionHalves` (the widest road at the node),
    lane lines stop short of the stop line; kerbs keep the old setback.
  - **Circus corners** at the widest crossroads (`circusArc`), **bunting**
    (one side of a street, lit cord = winter lights at night), Regent window
    glass sky blue-grey (`WIN_*`), lit shop windows show by day.
  - **Traffic**: `#leaderLimit` also finds a leader along the car's PATH
    round bends (a stopped bus past a 7 deg kink was unseen; cabs ran into
    it). Bus scenario runs 24 cars.
  - Gantries off (`?gantries`). `?spawn=regent|quadrant|tokyo|downtown|track`
    and `/tp regent|quadrant`. Boot download measured 36 MB (the NC Sketchfab
    camaro is 7.5 MB of it -- replace before release).
  - Headless render: llvmpipe OOMs near 11.4 GB GPU RSS; a moving camera
    streams chunks and compiles programs, so record video in ~70-frame
    segments with a fresh browser each (scratchpad rec-seg.mjs / rec-all.sh).

- **"Old buildings pulling it down" (2026-09-24).** Census of the compact
  city (`scratchpad/route-census.mjs` recipe: replay the chunk builder's
  route per footprint in node): it holds NO Kingsway footprints (the Regent
  wall fills that grid), 201 Little Tokyo plots, 98 Old Quarter plots. So the
  old look was (1) Tokyo walk-ups, mansions, car parks and machiya off the
  crossing and (2) the Old Quarter's one-in-seven massing boxes. Fixes:
  `pickTokyoType`'s photo-street stream (street 1.4 / pencil / depato /
  walk-up) now runs the WHOLE district; past 160 m walk-ups drop to 0.35,
  office towers stay on h >= 70 plots and a 0.25 mansion stays among 40-70 m
  mid-rises (skyline). The `street` stack follows the plot's height, 6-13
  storeys (below 8, lightboxes replace the screen). District census: walkup
  105 -> 40, street 28 -> 103, triangles 543k -> 297k. OLD QUARTER brickRow
  share 0.86 -> 1.0 (14 plots under 6 m stay boxes). Tests for both.
  Regent buildings stand beside roads x~2484 (z 1676-1766) and z~1364
  (x 2771-2882); the render harness must set `photo.yaw/pitch` itself
  (photo mode re-aims the camera from them every frame, so lookAt alone
  shot six frames of the same street).

- **Shibuya scramble + night pass (2026-09-23, from Arun's photos --
  `docs/REF-SHIBUYA.md`, `docs/REF-REGENT-STREET.md` say line by line what
  each photo shows).** The Little Tokyo crossroads nearest the spawn (node
  1016, 48 m ahead of the car) gets set pieces on its four corners,
  `districtWorld.#shibuyaHeroes()` -> `ctx.hero`: QFRONT (`tokyoTypes.js
  buildTokyoQFront`, a rounded glass drum from `roundLoop`, white fins 0.72 m
  apart, a video wall set into the fins, a lit two-level podium, a crown of
  fins over a grille), the rooftop-screens corner diagonally across from it,
  and two sign towers (`buildTokyoSignStack`: the street face all
  lightboxes, a dark and a blue-framed screen, the blue-over-green board pair
  on the roof). Never rolled -- `pickTokyoType` only hands them out, and
  `?tokyotype=` still wins. Boards can name their atlas tile (`bd.tile`,
  `tokyoTile`, `H_TILE` -- tested against the palette, so the roof pair stays
  blue over green). ~3.7k / 0.5k triangles, no draws added. The three types
  run every geometry test the other Tokyo types do. Night: sun 0.10, hemi
  0.06, env 0.05, contrast 0.34; the far city's facade is a 0.4x-emissive
  clone with no lit roofs; the day grade's warm high tint (it turned the sky
  grey-green) is near-neutral. Still open: one pale walk-up at the spawn reads
  floodlit at night (suspect the LightPool lights on a LIGHT wall).

- **"Smaller, and drive like GTA" (2026-09-23, branches drive/handling,
  drive/controls, drive/compact, drive/boot merged as drive/integrate).**
  Owner: "Make the game smaller and can drive like GTA for now bro". Four
  workstreams from a read-only survey (scratchpad survey-result.json), each
  reviewed; all node-verified only -- nobody has driven it in a browser yet.
  - **Handling** (`vehicle/config.js HANDLING`, `pickHandling`): the GTA assist
    profile is the default (`car.assist`; `?sim` or hb.handling = 'sim' is the
    raw model). Default car (muscle), open tarmac, sim -> gta: 0-100 6.24 ->
    5.23 s, 100-0 36.6 -> 33.6 m (fronts locked 25% -> 0%), full-lock grip
    0.65 -> 1.2 g, circle @50 34 -> 18 m, handbrake @60 4 -> 46 deg tail-out,
    back under 8 deg 0.45 s after release, W+A wheelspin 3.6x -> 1.03x. The
    body frame was MIRRORED for both profiles (sideways velocity written to
    the world's right while integrated as left; kin.mjs ratio 2.00 -> 0.08):
    handbrake turns went nose-out, kerbs lifted the wrong side. Harness:
    `node tools/sim/handling.mjs gta --profile=muscle --open` (the legacy-grid
    table's "spin at full lock @50" was the car hitting the building line at
    13.2 m, not a spin). Car-to-car yaw kick sign fixed; autopilot shares
    `steerLimit`.
  - **Steering + camera**: ChaseCamera stored its look-ahead in `this.look`,
    which replaced the look() METHOD after the first update -- mouse and touch
    free-look did nothing in the car, the pad right stick froze the game (the
    throw sent every frame to frame()'s catch), the tank turret could not aim.
    Keyboard steering is `input.js keyboardSteer` (constant rate, exact zero
    on release; a 0.1 s tap at 120 km/h 8.0 -> 1.8 deg). Camera 5.9-6.6 m
    behind at every speed (was 5.9 -> 8.1), yaw lag on the default rigs so
    the flank shows, smoothed roll inputs, GTA free-look recentre, look-back
    is a cut, calmer shake. Its numbers were tuned on the sim dynamics.
  - **Compact city** (`world/playArea.js`): COMPACT_POLY (1.48 km^2,
    Kingsway + Little Tokyo, the river as the west edge) is the default;
    `?fullmap` / hb.map = 'full' restores the bay, race mode loads whole.
    district.graph is the clipped gameplay graph (328 nodes), district.fullGraph
    feeds rendering; a soft wall (holdInside, no damage) with jersey barriers
    and hoarding from the catalogue; streaming clipped to the city + 128 m;
    hospital, precinct, chop shop, story targets remapped inside.
  - **Boot + just drive**: boot download 143 -> 41 MB (no Sketchfab body
    pre-cache, `?precache`; landmark props by distance, `?landmarks=eager`;
    statues `?statues`; unplaced hero asset and unused library materials
    skipped, `?allmats`; commercial kit skipped; static person `?person`).
    Easy mode no longer runs the police theatre (patrol calls, far sirens and
    gunfire, pedestrian voices, crash reports without a cruiser, officers
    firing below 3 stars); `?city`, `?hard` or a non-free title card bring it
    back. First-K-press invisible hero fixed.
  - Play-test list: drive the north edge at 150 km/h, the Steel Mile bridge
    barrier, handbrake turns, a keyboard lane change at 120, pad right stick
    free-look in the car, crash shake.

- **Assets rebuilt (2026-09-23): people, officers, tank, helicopters.**
  Owner's ask: "rebuild most of the assets ... GTA level ... Tank,
  Helicopter, people". All four are authored in code (rule 3's "authored for
  detail" -- no downloads), every mesh indexed with real UVs, and each has a
  test that checks outward winding (the first tank track was inside out).
  - **People** (`world/figure.js`): ONE human mesh posed in the VERTEX stage
    from per-instance (phase, state, scale, look) -- sculpted skull (jaw
    narrowing to a chin, flatter face) with nose, ears, eyes, brows, mouth;
    lathed torso/hips, tapered limbs, hands, shoes. Hair sits ON the skull:
    every piece is the skull pushed out on the same sphere grid and cut at a
    hairline (`skullShell`), six styles (short, long, cropped, cap, bun,
    beard) selected by a bit mask. `look` packs style + top pattern (plain,
    stripes, chest logo, open jacket over a tee) + shorts + sleeves + build
    into anim.w (`packLook`/`unpackLook`, tested). Two draws for the whole
    crowd: 48 within 38 m of `fleet.focus` (main points it at the camera) on
    the 3.4k-tri near mesh, the rest on the 0.9k far one. Two TSL traps hit
    and fixed: (1) chaining `p = select(c, f(p), p)` makes TSL inline p in
    both arms -- the vertex shader was 887 kB and SwiftShader lost the device;
    pose as ONE statement per joint on `.toVar()` variables (13 kB now);
    (2) `equal()` on an interpolated varying misses (0.9999999): round the
    region with `floor(x + 0.5)` first -- it was the speckle on every cloth
    pixel. The crowd is ON by default again (`?nocrowd`); the Kenney
    near-field layer (`People`) only runs with `?people=N`. On foot the crowd
    now lives round the walker (it spawned round the parked car).
  - **Officers** (`world/officer.js`): the same kit (`headPieces`,
    `skullCover` exported from figure.js), same seven-mesh contract, 1,484
    tris either dress. Head, cap and arms are now CHILDREN of the torso (a
    crouch used to drop the torso 0.42 m under a head left standing); the
    aiming poses hold the gun arm and head against the torso's rotation
    (`holdAgainstTorso`). Shots never came from the arm, so nothing moved.
  - **Tank** (`world/tankModel.js`): Leopard 2A6-mould MBT, ~13.5k tris,
    FIVE draws (hull, wheels, tracks, turret, barrel), NATO three-tone camo
    from object-space `mx_noise_float`, mud by height. Tracks are a band
    fitted round the wheels (convex hull of their circles); links scroll and
    wheels spin in the vertex stage from per-OBJECT uniforms
    (`uniform().onObjectUpdate` reading `mesh.userData.trackL/R`, rolled per
    side from the skid-steer speeds). The old model floated 0.65 m above the
    road and fired from 6 m ahead of the HULL whatever the turret did; the
    shell and flash now leave the visible muzzle. Hard-edged lathe
    (`turned`): LatheGeometry shares the vertex at a face/rim corner and
    every wheel shaded like a ball.
  - **Helicopters** (`world/heliModel.js`): one H135-mould model for the
    police unit AND the one you fly (liveries 'police' / 'civil'), ~7.6k
    tris, seven draws. Superellipse pod-and-boom loft with the glass cut from
    the same surface, fenestron with a real duct (the fan spins about Z; the
    old tail spun about X), T-stab, skids at -1.25 (flight.js's rest height;
    the old ones sat 15 cm underground), FLIR + Nightsun + POLICE lettering
    (canvas via `toTex`, conformed to the cabin). Nav lights red LEFT / green
    right (they were swapped). The old canopy was a TRANSMISSION
    MeshPhysicalMaterial -- a second opaque-scene render every frame a
    helicopter was on screen; gone.
  - **Smoothness, same day**: (1) the boot shader warm-up compiled almost
    nothing it listed -- `compileAsync` runs the render's visibility pass, so
    the dummies at the world origin (2.7 km behind the spawn camera) were
    frustum-culled and hidden groups skipped; every first spark/decal/flash/
    effect compiled mid-game. Warm-up now turns frustumCulled off on dummies
    and un-hidden meshes (restored after), shows the police heli's hidden
    group, and warms one tank + one civil heli. It was ALSO gated on the boot
    overlay (`if (boot && ...)`), which the 12 s stuck-boot guard nulls: a
    slow boot never warmed at all. Measured by counting WebGL program links
    in a headless boot (`scratchpad/links.mjs` recipe): the first tank
    dispatch compiled 373 programs and the police heli's arrival at 3 stars
    377 in the old build -- 0 and 0 now (the warm-up compiles 1355 up
    front). (2) `district.nearestRoad`
    (under roadDepth: crowd, car, camera, traffic, every frame) built nine
    template-string grid keys per call -- numeric `gridKey` now, squared
    distances, no result object; crowd steady state 0.556 -> 0.151 ms/frame
    (node, real district, 110 people). raceTrack.js wrote the string key
    itself -- use `gridKey`. (3) crowd spawns from edges near you (it tried
    random edges over the whole map, 0.3% hit rate), max six a frame.
    (4) breakables' vehicle sweep: numeric `byCell` twin of `byChunk`.
    (5) the heli transmission canopy (above). A CPU profile of the game in
    the container (software GL, `scratchpad/prof.mjs` recipe) put all of
    `src/` at a few ms a frame: the rest is three's per-object render work
    for ~1,000+ draws -- the GPU/draw-count levers (presets, DRS) are where
    the M2 Air's frame goes, not game logic.
  - **Recording a video in a GPU-less container** (`tools/record-virtual.mjs`,
    recipe, 2026-09-23): an init script virtualises `performance.now`,
    `requestAnimationFrame` and timers, so the game advances exactly 1/FPS
    per step however long SwiftShader takes to draw it; every step is a
    page screenshot piped into x264 (a full ffmpeg comes from `pip install
    imageio-ffmpeg`; Playwright's bundled one only writes VP8 WebM).
    Measured: ~30 s a frame at 1280x720 on `high` (SwiftShader already
    uses all 4 cores, so parallel instances do not help), the first frame
    after a warp several minutes (the streamer's time budget never trips on
    a frozen clock, so a whole ring builds in one frame -- no pop-in on
    video). Record on `balanced` at 24 fps. The feature tour (`window.
    startFeatureTour()`, 63 s) is the content; hide `MediaRecorder` so its
    own canvas recorder stays off.
  - **Asset viewer**: `npm run dev`, then `/viewer.html?asset=people|tank|
    heli|heli-civil|officers` (`&layout=faces`, `&lod1`, `&turret=`, orbit
    `yaw/pitch/dist/h/tx/tz`, `&t=` freezes time, `&webgl`). Dev only (not in
    the build). Headless recipe that works in this container: Playwright
    `channel:'chromium'` + SwiftShader flags + `?webgl` (WebGPU under
    SwiftShader takes minutes a frame); ~15 s a viewer shot.

- **Little Tokyo boards, Shibuya pass (2026-09-23, `world/tokyoSigns.js`)**:
  Tokyo's boards have their own 2048^2 atlas, material and ONE InstancedMesh
  per chunk (`tokyoBoardMesh`, per-instance `aCell` = u0, v0, du, dv; +1
  draw per Tokyo chunk). Matched to `shibuya-day.jpg`/`shibuya2.jpg`: 24
  horizontal lightboxes (4:1, white/yellow/red/magenta/green/blue, bold
  Japanese + English), 24 vertical kanban painted a quarter turn round so
  the rolled quad stands the characters upright (ー drawn as ｜), and 8 2:1
  screen ads the shader cycles every 8 s (index decoded from aCell; tested).
  Lit 0.06 day -> 0.8 night for boards (a white box sits at the bloom
  threshold), 0.85 -> 1.2 for screens, via setTokyoNight; `BOARD_NIGHT` is
  the knob if night reads too hot. `tokyo.js`'s street face is zoned: end A
  flat kanban or column, end B projecting vertical kanban (the old blade
  boards faced INTO their own box, both faces culled -- test), a tenant sign
  per storey in the spandrels, a screen on 35%/70% of 7+/12+ storey
  buildings, fascias in shop widths (one was a 16:1 stretch of a 4:1 tile;
  boards now 3.0-5.4:1). Three lighter walls (`LIGHT`) for ribbon-glass
  office slabs; lit windows 22% -> 30%. Measured over 200 buildings: mean
  tris 2238 -> 2106, sign area 97.7 -> 103.9 m^2. Atlas checked in a
  headless render only, not yet in the game. The shared atlas's Tokyo tiles
  stay for `dressing.js` (small footprints, `?notokyo`).

- **Balanced preset (2026-09-22)**: Auto now picks `balanced` on an
  integrated GPU (was medium): near shadows + bloom kept, SMAA off, 0.55 MP,
  traffic 18 / crowd 110 / far 80, 3x3 ring. The owner's M2 Air ran Medium
  "very sad" -- fanless, it throttles warm. The next-boot step-down
  (`autoResolution` onSustained -> `nextLower`) fires after 12 s of >22 ms
  frames with every runtime lever spent (was 30 s); the ladder is
  high > medium > balanced > low. GTAO is opt-in (`?ao`) on main already.

- **After the 2026-09-22 merge of the review branch into main**: main's
  systems were kept wherever both sides built one (clock profiles, DRS,
  dynamics frame fix, interior mapping, relief). Ported on top: wall scrape
  (`collision.js:scrape`), 0.95 mu*Fz brake cap (fronts still lock ~23% of a
  100-0: free-wheel chatter, the implicit wheel reaction is NOT ported),
  camera bank + building-aware pull-in (`camera.js:insideBoxes`), half-res
  GTAO, touch controls, out-of-sight spawning and drive-off surplus cruisers
  (`traffic.js:inView`), fatal hits/shots for pedestrians (`p.dead`), ground
  types off-road (`district.blockTypeAt` -> `metrics.js GROUND`). Open: night
  environment map is still the noon PMREM (a runtime swap may recompile
  pipelines; needs a browser to measure).

- **Particles are sprites now (2026-09-22, `core/spriteCloud.js`)**: every
  `THREE.Points` particle system (sparks x3, fire x2, puffs, tyre smoke, rain,
  road spray, puddle spray, steam, geyser, wind debris, blood, breakables) is
  converted in place: its position/colour arrays are re-wrapped as
  InstancedBufferAttributes on the same geometry, an instanced Sprite child
  reads them plus the PointsMaterial's size/colour/opacity by reference, and
  the Points material stops drawing. Owners are unchanged. Size = points size
  x 0.55 (tan of half the lens). Hot ones bloom via glow(). Stars stay 1 px
  on purpose. No-op under plain three (tests). Unverified in a browser: if a
  system is too big or small, the call-site's PointsMaterial size is the knob.

- **2026-09-09 review + fix pass** (`docs/REVIEW-2026-09-09-GTA.md`, ranked
  top-12 with file:line). Landed the same day, all unverified visually:
  - **Night is the clock's.** `clock.js:nightFactor(hour)` (pure, tested)
    drives grade.setNight, exposure 1.0+0.15k, LightPool.night,
    traffic.setNight, window-quad + podium emissives. `?night`/`?dusk` only
    pick the start hour; the two-light night rig is gone (one CSM day rig).
    Traffic headlamps are one merged geometry per car, hidden by day.
  - **Driving**: two physics bugs fixed in `dynamics.js` -- free wheels
    chattered at the step rate (implicit tyre reaction now) and spurious
    Coriolis terms welded velocity to heading (removed; u,v are re-projected
    from world velocity each step). Result: peak lateral 0.6 -> 0.95 g, coast
    + full lock at 80 km/h drifts 55 deg instead of spinning, handbrake slides,
    brakes capped at 0.95 muFz (1% front lock, was 49%). 0-100 is 7.24 s now
    (the old 6.77 was partly chatter). Walls scrape (`collision.js:scrape`)
    instead of stopping. Regression harness: `tools/sim/handling.mjs` +
    `test/handling.test.js` -- run it before touching config/dynamics.
  - **Streaming**: `InstanceBatch.emit` honours `group.userData.dead` (late
    merges no longer land in released chunks), `parkedVersion` keys the
    parked cache, boot grid released, `core/budgets.js:BUILD_MS` is the one
    build budget, per-step worst cost in F3 / photo.line().
  - **Gameplay**: pursuit cruise speed kept on respawn, kerb-lane pull-over
    works, 1-star officers hold fire until shot at, heli relaunches, story
    fails on WASTED/BUSTED, one Pay 'n' Spray price and gate, $50k grant is
    `?debug` only, getaway = 2 stars, fare/courier need a stop.
  - **UI**: `window.hud`/`__setWaypoint` assigned (phone GPS worked never),
    mute silences voices and persists, O/T and phone dev cards `?debug`
    only, stars/health above the minimap, one name (Halstead Bay),
    `hud.area()` toast. `THIRD_PARTY.md` lists every vendor licence; the
    Sketchfab props have none recorded. A `.vercelignore` for the NC assets
    was drafted but NOT added -- it changes the live garage; Arun decides.
  - Heli bindings still clash on C (descend/camera) and E (strafe/fire).
  - **Smoothness**: `vehicle/interp.js` interpolates the 1/120 step for the
    hero and chase camera (alpha = accumulator/STEP; leftover beyond the
    4-step guard is dropped); `#streetFurniture`/`#signals` are generators.
  - **Smoothness 2 (2026-09-22)**: `InstanceBatch.emit` yields every 48
    placements / 2 ms inside a material's merge (F3 'emit slice' =
    `catalogue.emitWorstMs`); vite splits `three`, `three-addons`, `net` from
    game code (index 572 kB, was 1.86 MB in one chunk); the district fetch
    starts before `renderer.init()`.
  - **Frame-rate governor (2026-09-22, `core/governor.js`, tested)**: dynamic
    resolution -- pixel ratio scales 1.0 -> 0.5 when the ~0.75 s average runs
    over ~17 ms, climbs back after a 3 s cool-down; still slow at 0.5 for 6 s
    writes `hb.lite` (next load = lite tier) with a toast. `?fixedres` off,
    `?full` clears hb.lite. GTAO now half resolution, 8 samples (was full res,
    16) -- the most expensive pass in the frame.
  - **Interior mapping (2026-09-22, `city.js:makeTileable`)**: every facade
    window cell is a ray-traced room (side walls, floor, ceiling lamp, back
    wall with a furniture band, 30% blinds, a few TV-blue rooms, per-room
    depth), grid from `material.userData.rooms` set in
    `facades.js:buildFacadeMaterials` (ROOM_COLS per style). Tangent sign from
    screen derivatives. Emissive only, so it shows at night; no draws, no
    fetches. Unverified in a browser -- if rooms slide the WRONG way as you
    pass, the sT/sB sign terms are the knob.
  - **Facade relief (2026-09-22)**: a half-res normal map per facade variant
    from the painted luminance (`facades.js` -> `RELIEF` WeakMap, NOT userData:
    copy() JSON-clones userData), applied in `makeTileable` through the tiled
    UV with a hand-built frame (the boxes have no tangents). ~11 MB VRAM for
    all fifteen. If reveals look raised instead of recessed, negate tn.xy.
  - **Brief pass (2026-09-11, `docs/BRIEF-2026-09-11.md`)**: the game is
    the first screen (light gradient card at the bottom, ALL CONTROLS in a
    `<details>`), the hero is red (0xb3161c), the chase camera banks into
    turns with speed (`camera.js` bank term opposes body roll), `car.odo`
    trip odometer on the HUD, and the seeded checkpoint run is playable solo
    from the phone (`window.__startRun`, best in `hb.best`).
  - **Mobile / touch** (`docs/MOBILE.md`, unverified on a device):
    `core/device.js` detection (`?mobile`/`?desktop`), `game/touch.js` overlay
    whose `read()` matches `createInput().read()` and merges via
    `mergeDrive`; mobile forces the lite tier; `body.touch` CSS in style.css;
    no pointer lock on touch, TAP TO START, rotate card in portrait.

- Tests: `npm test` — 536/536 passing (2026-09-23, after the Shibuya set pieces). Node's built-in runner, no framework.
- Deploy (2026-09-03): Vercel project `halstead-bay`, public at
  https://halstead-bay.vercel.app. Git-triggered builds never leave UNKNOWN;
  deploy with `vercel --prod --yes` run detached (>6 min upload), then check
  `curl -sI https://halstead-bay.vercel.app/models/manifest.json`. Heavy vendor
  GLBs go through `tools/optimise-glb.mjs` first (`--keep-nodes` when code
  hides parts by node name); originals live in `assets/source/originals/`.
- **Shooting layer (2026-09-05)**: `game/weapons.js` (ARSENAL: pistol / SMG /
  rifle / shotgun, procedural one-draw models, heat->spread curve),
  `game/shooting.js` (crosshair = spread cone, ADS on right mouse, 12-shot
  recoil patterns, sway, 64-decal pool, `rayHitsBox` so buildings stop
  bullets), `game/policeAi.js` (pure, tested: weapon by wanted, aim jitter,
  LOS through buildings+vehicles, cover/peek/advance/arrest/down), officers
  in `world/officer.js` (7 vertex-coloured meshes with a geometric face,
  seeded variety, PoseBlender, lookAt), `game/modes.js` (range, hold-out;
  phone SERVICES cards). Keys: 0/` fists, 1-4 weapon, 5 grenades, X reload, RMB aim, C
  crouch on foot, Q lean, E fire/throw/punch, I horn (in the car), 6 sniper. Downed officers drop their
  weapon (one in five a grenade); phone SERVICES sells guns, armour and
  grenades; `storyMissions` steps take `needDowned: N`. Ammo, grenades and
  armour persist in localStorage `hb.arsenal`. Parked cars block lines of
  sight both ways; gunshots carry distance and a per-weapon voice; stars
  pulse red when an officer has a line on you and grey out once you have
  been unseen for 3 s. Debug hooks under `?debug`: `__dbg()`, `__aim(v)`,
  `__police()`, `__wanted(n)`. No Playwright in this project (Arun's rule):
  verify with `node --test` and reasoning, he play-tests.
  Later the same day: `game/tracers.js` (one LineSegments pool of moving
  streaks for incoming fire, fed by `traffic.#fireAt`, the ONE place any
  police round is rolled), `audio.whiz` on near misses, a single `held`
  state in main ('fists' | 'gun' | 'grenade'), officers walk between covers,
  and EVASION: `policeAi.evasionDecay` drains stars once nobody has had a
  line on you for 10 s (cruisers set `traffic.hot` by LOS too), cruisers
  sweep a `searchRadius` ring round `traffic.seenX/Z` that the minimap
  draws. Downed officers also drop a vest (15%: +50% armour).
  Evening: `policeAi.crimeWitnessed` (no stars: a crime needs a cruiser
  within 90 m or pedestrians within 45 m), a zero-star PATROL cruiser
  (`traffic.patrol`, hunt=false, lights off, occasionally 'responds' with
  lights + siren), `audio.siren` for the nearest hunting cruiser,
  `traffic.fireAt` public (roadblock posts use it), vehicles carry `vhp`
  (8 rounds -> cruise 0, officers step out), punctures via `w.shot`
  (Damage.#wear holds them; the spike strip never worked before), flats
  cost grip/drag in dynamics (`car.flat[]`), the frame catch renders the
  last good state instead of going black.
  Visuals, same evening: `core/additive.js` -- `additive(mat)` puts the MRT
  normal guard on every additive material (18 sites were unguarded: the
  rain-speckle bug at every lamp cone), `glow(mat, k)` routes a material's
  output into the emissive target so it BLOOMS (tracers, sparks, both muzzle
  flashes, fire ball, grenade fireball); `world/puffs.js` one-draw smoke
  pool (muzzle wisp, blast, dead engines via `traffic.puffs`); brass
  casings (24-instance mesh in weapon.js); hurt vignette (`grade.setHurt`,
  uHurt); officer head is a separate 3x target (`hit.head`); downed
  officers sink, pickups turn and blink. Gemini works in the same tree
  (reputation.js, intel.js): stage only your own hunks, never `git add -A`.
  Late: pickup halos + cruiser light-pool discs (shared materials, listed by
  `traffic.policeMaterials()` for the warm-up), grenade scorch + vehicle
  blast damage, crash sparks/dust from `car.hitAt`, tyre smoke, stuck
  drivers honk (`traffic.honk`), parked-car alarm (`audio.alarm`), hit
  marker sound (`audio.hitmark`), hit-and-run blood, one-star officers hold
  fire unless shot at (`policeAi.shouldFire`), and the pipeline warm-up in
  main compiles each material on the object kind that draws it (Points /
  LineSegments / InstancedMesh / Mesh) -- a Mesh-warmed PointsMaterial was
  a first-use hitch. Play-test list: `docs/PLAYTEST-2026-09-05.md`.
  Morning after: storm lightning (`world/lightning.js` pure + tested,
  weather.js flashes the hemisphere light, `audio.thunder`), the zero-star
  patrol runs its own NPC pursuits (`c.chase`, `#steerToward`, pull-over,
  30% bail), civilians pull over for ANY lit cruiser (`traffic._lit`),
  cruisers at speed panic the pavement, distant night gunfire, LightPool
  const-shadowing TypeError fixed + cruiser headlights + a red/blue beacon
  point light, marksmen fall on their roof, every shooter has a muzzle flash
  (`traffic.muzzleFlashMesh`).
- **Glare sprites (2026-09-05, GTA-style, `world/glare.js`)**: one instanced
  `THREE.Sprite` (`sprite.count = N`, positions/colours/phase as
  `InstancedBufferAttribute` + `instancedBufferAttribute()` nodes) per chunk
  on every lamp head and kanban, SpriteNodeMaterial, additive, streak texture
  sampled twice at counter-rotating angles over a soft disc, pulled 0.8 m
  toward the camera so its own head does not depth-occlude it, faded by the
  `setGlareNight` uniform. Two traps, both hit: (1) **WebGPU draws
  `THREE.Points` at ONE pixel** -- `size`/`sizeAttenuation` are ignored and
  `pointUV` compiles to an unresolved `gl_PointCoord`; the rain/spray Points
  are 1 px too. Sized sprites need `Sprite` + instancing. (2) the
  zero-normal `mrtNode` (additive.js `NO_NORMAL`) on a sprite quad draws a
  BLACK square (GTAO reads zero normal as occlusion) -- use `glow()` on
  quads. Cost: +1 draw per chunk (sprites are not bundled), ~+40 at the
  Tokyo interior (1471 -> 1520). Verified in the browser: glare6.jpg.
  Plus the FAR set: `dressing.js:farLampHeads` replays the lamp rows over
  the whole district (5,247 heads) into one instanced Sprite built with the
  far stand-ins; `setGlareRing` (called from #cullFar) zero-scales the ones
  inside the detailed ring, so the street lights run to the horizon
  (farglare1.jpg). One draw for the whole map.
- **Night pass, 2026-09-12 (ultracode workflow: four implementers, four
  skeptics, browser check by the maintainer)**: `world/streaks.js` --
  GTA's anamorphic headlight streaks, one instanced Sprite (48) refilled
  per frame from oncoming traffic/cruisers + the hero (lamp positions
  measured from traffic.js:311 and model.js:331; pure `streakLamps` is
  tested); `world/farTraffic.js` -- 220 phantom cars on the far road graph,
  four sprites each in ONE draw, right-hand lane, re-seeded outside the
  detailed ring, count 0 by day (a hidden Sprite is never warmed up by the
  boot compile -- gate by `count`, not `visible`); `core/grade.js` --
  `uFilmic` blends the NIGHT tone map toward a per-channel Hable curve
  (AgX measured: (2,0,0) keeps 83% saturation, (2.4,0.3,0.9) only 47%;
  Hable keeps 100%/63%), driven by the clock profiles' `filmic` key
  (NIGHT 1, others 0 -- every profile must carry the key or blendVal is
  NaN), and `bloomThresholdFor(t, exposure)` = t*1.15/exposure so the
  bloom threshold is a display quantity (night 0.85 unchanged; a
  day-booted session at night gets 0.93). `dispatch.requestTank/
  requestHelicopter` exist now (featureTour called a missing method).
  Post-pull crash fixed: commit 22c1c0c's constructor rewrite dropped
  `this.parkedLod = new Map()` and every chunk build died on `.set` -- the
  city never streamed ("chunk: none built since load", 0 bundled). When a
  pull changes a constructor, diff the `this.* = new Map()` lines against
  their consumers.
- **Vehicle contact (2026-09-12, "touch another car and the whole game
  rumbles")**: two real causes, measured in the browser. camera.js added
  `impact * 0.022` EVERY frame of the 0.5 s decay envelope (3.5x the
  intended kick, frame-rate dependent, unbounded: a 160 km/h wall moved the
  camera 1.6 m/frame) -- now `shake = min(1.6, shake*exp(-6dt) +
  max(0, impact - lastImpact) * 0.07)`, one kick per RISE. collision.js
  `resolveObstacles` measured the closing speed against the GROUND, so
  nudging traffic at your own speed was a full-speed crash plus a dead stop
  in the lane, then another crash on every re-contact -- `into` is now
  relative to `o.car.speed` along `o.yaw`, restitution/friction act on the
  relative velocity (parked cars unchanged), and hitTag/hitForce/hitRef
  are only attributed when YOU drove into it (a PIT ram no longer gives you
  a star and no longer costs the cruiser its engine). main.js gates
  `damageModel.hit` on `car.hitAt` (once per contact event; it bit every
  frame and double-charged police rounds) and damage.js's per-event cap is
  0.3 / 0.02 per m/s. Standing contact: impact 0, jitter <= 0.2 mm.
  `test/contact.test.js` holds all of it.
- **Browser verification IS allowed (2026-09-05 onward)** when Arun asks
  for a recording or reports a bug: `tools/record-tour.mjs` recipe (headed
  Chrome for Testing under ~/Library/Caches/ms-playwright, `vite preview`
  on :4173, `?debug` hooks `__warp/__time/__rain`, dismiss the title card
  with `#hud.classList.add('gone')`). One `vite build` at a time. The older
  "no Playwright" line below is about screenshot churn, not verification.
- **Bridges were banked, not flat (2026-09-12)**: the owner said "bridgeee is
  shit" and the cause was upstream of every bridge asset. `district.js`
  `spanHeight` is a CLIFF -- full height inside a band of `half + 5.5` about
  the bridge POLYLINE, zero outside -- while districtWorld sampled the deck at
  each of the road quad's four CORNERS. Where the road graph does not sit on
  the polyline (on HALSTEAD LIFT BRIDGE it runs ~16 m west of it) one kerb
  landed inside the band and the other outside: the signature bridge was
  banked **7.6 m across its 28 m width for 480 m**, one kerb on the ground.
  51 of 163 elevated segments had >1 m of cross-fall, worst 9.4 m. Fixed by
  sampling the deck at the two END CENTRES and applying it FLAT across the
  width (ramped along, flat across, which is what a deck is); the skirt and
  parapet read the same `deckY`, so they cannot disagree with the tarmac.
  Anything new that stands on a deck (piers, railings, lamps) must use the
  segment's own deckY, never `elevationAt` at its own position.
- **Resolution (2026-12-22, superseded by core/screenPixels.js, top): every preset drew 4K.** In a browser
  `renderScale()` returns 3840 / long edge and ignores `pixelBudget`, and
  main.js no longer calls `autoResolution()`: nothing scales it down. The next
  note and the presets' megapixel comments describe what came before.
- **Resolution / 4K (2026-09-12, superseded)**: `renderScale()` caps the drawing buffer
  at the 60 fps floor's pixel count (1.24 MP full, 0.78 MP lite) and lets the
  browser upscale. Escape hatches, in precedence: `?res=N` draws at N device
  pixels per CSS pixel (clamped to 2x the display ratio), `?native` is the
  old 1:1-in-CSS-pixels flag. EITHER needs `?nodrs` beside it, or
  `autoResolution` sees the first >19.5 ms sample and walks the scale back to
  MIN_SCALE, so you never see what you asked for. Measured on this machine,
  same viewpoint, 959 draws / 2.53M tris either way:
  0.78 MP 16.6 ms | 8.29 MP (3840x2160) 40.6 ms. So 4K is pure fill: the
  scene cost does not move, ~11x the pixels costs ~2.4x the frame. It is a
  screenshot/photo-mode setting, not a play setting, until the post stack
  gets a cheaper path.
- **Asphalt textures are real now (2026-09-05)**: the shipped `asphalt_*`
  set was the library's generic dot pattern; under the wet-road env boost
  every dot mirrored as a cobble. `tools/asphalt-textures.py` (numpy + PIL,
  seeded) writes a grain/patch/speck set with near-flat normals and ~0.07
  linear albedo; `main.js` also fades `tarmac.normalScale` 0.8 -> 0.25 with
  `car.wet`. Verified day and night in the preview build. The other library
  textures are still the dot generator -- check before blaming a shader.
- **Little Tokyo is self-built (2026-09-06)**: `world/tokyo.js` generates
  every building on the LITTLE TOKYO blocks (district.js assigns them) as
  one merged vertex-coloured geometry with an `emit` attribute; one
  `tokyoMaterial()` (MeshStandardNodeMaterial, emissiveNode = emit x
  emissiveIntensity, `setTokyoNight(k)` from main) per chunk mesh. Sign
  boards ride the shared atlas quads with the Tokyo tiles. districtWorld
  skips kit, massing and facade dressing for `box.tokyo`; `?notokyo` is the
  escape hatch. Arun's rule for this area: no Kenney, no kit -- ours.
  Cost, measured from the district file in node (2026-09-06, with the
  planner's height ranges): 122 buildings, ~176k triangles for the whole
  district (windows every 2.4 m on the street face, 3.4 m elsewhere; two
  18-24 storey landmarks), ~730 atlas boards (instanced: fascias, rolled
  vertical kanban panels, projecting signs, rooftop billboards), one mesh +
  one LineSegments (poles/wires, `buildTokyoStreet`) per chunk. Also:
  lanterns, string lights, striped awnings, shutters, external stairs,
  vending machines, the shrine (its hall is a solid), framed lit doors,
  scramble crossings at its cross nodes (#signals), kanban registered as
  coloured night-light heads (`headsByChunk` + LightPool head colour), taxi
  liveries on 40% of civilians spawning there. Photo preset `little-tokyo`.
  Around it: a sixth radio station (SHIBUYA CITY POP, yo scale), the story
  mission `tokyo_1`, the big map shows cruisers + the search ring + a
  magenta Tokyo tint (legend updated), an area-name toast on district
  change (`districtAt`, polled 2/s) with a dispatch call-out while wanted,
  rain slows traffic 28% / hurries pedestrians 35% / scales spray, puddles
  come and dry over 3 min, a distant siren every 60-180 s. Voices: chatter
  speaks every dispatch line (speechSynthesis, `?novoice` off) and officer
  shouts (arrest/pinned/reload/frag) in a raised voice without the squelch;
  the player's horn is I. Time of day persists in `hb.clock`. Idle cinematic:
  20 s without input, stopped (car or foot) -> the camera orbits you and the
  HUD fades (`idleT`/`idleCam`, body class `idlecam`). Tokyo neon has a
  per-vertex `flick` phase driven in TSL (one glowing part in seven buzzes).
  Pay 'n' Spray: `garage.onRepair` / `garage.heat` -- a repair below three
  stars calls `traffic.standDown()`; a completed carjack while unseen adds
  6 s to `traffic.coldFor`. Pedestrians cross on `signalState` of their own
  junction (`crowd.signalTime`), Tokyo junctions carry pedestrian lamps and
  the crossing chime follows the nearest junction's phase. Police: the PIT
  (slot-0 cruiser rams at 3 stars, `c.ramming`), ramming back costs the other
  car's engine (`collision.js` records `car.hitRef`; one `damageVehicle` in
  main for bullets, rams and blasts), dispatch names your paint
  (`paintName`) and the last-seen district, a radio newsflash at 3 stars
  (`radio.news`), a heartbeat under 25% health, gunshots echo
  (`audio.js echoBus`), the range's 60 m boards slide. Fifth gun: `sniper`
  (ARSENAL + `sniperGeo`, muzzle 0.66 measured, ADS 18 deg, Digit6 ->
  'weapon6'; main maps index 5 -> WEAPON_KINDS[4]; HUD keys it 6); the first
  5-star marksman carries it. `test/actions.test.js` asserts every input
  action has a main.js handler (the 'camera' handler was lost once).
- **Night look (2026-09-05, from Arun's cover art `assets/art/game_cover.jpg`
  and `splash_screen.jpg`: ink sky, saturated magenta/cyan neon, wet road,
  heavy bloom)**: grade.js `uSat` 1.32 + indigo/warm split tone `uSplit` at
  night, bloom 0.95 / 0.55 / threshold 0.85 in `setNight` (1.35/0.72/0.72
  bloomed every lit window into haze -- checked in the browser); clock.js
  night dome tint (0.03, 0.035, 0.075) and fog (0.022, 0.028, 0.06) -- darker than the dome so fogged
  mountains read as silhouettes, and weather.js darkens it with the rain like
  the dome (fog measured #1f2437 at 21:55 in rain), moon
  sun 0.30 / hemisphere 0.17 (0.42/0.22 lit the far mountains like dusk),
  environment 0.24, sign emissive 2.46; split-tone shadow lift is a hint
  (1.06 blue) -- 1.18 made the sky mid-blue; tokyo emissive 1.3 (neon parts sit
  at 1.4x so they bloom, windows do not); rain fog x1.5; wet tarmac
  envMapIntensity up to 3.7. Checked in the
  browser at the `little-tokyo` preset (on the road now; the old point was
  inside a building). Still to do: more magenta/cyan in the sign palettes.
- **Draw budget, measured 2026-09-05 (browser, preview build, chunks
  settled)**: kingsway-corner preset 1404 draws (793 bundled) / 3.56M tris;
  the spawn CHASE view looking down the Tokyo road 1860-1900 draws (811
  bundled, ~1090 direct) by day AND night (night adds ~22). The direct part
  is not the facade/prop batches (bundling them changed nothing) -- it is
  view-dependent: shadow-cascade and dynamic draws along a 500 m sightline.
  Halving the casters (1161 -> 565 by re-applying the shadow ring when the
  prop batch lands) did not move the count either: those were already culled
  from the cascades. The ~1080 direct draws need a per-pass breakdown
  (renderer.info counts all 25 passes) before anyone touches them. Do not
  "fix" it by dropping bundles or shells.
- **Recording (2026-09-05)**: `tools/record-tour.mjs` drives a headed
  Playwright Chrome against `vite preview` (never the dev server: an HMR
  reload mid-tour killed one take) with `recordVideo`, captions each scene,
  and writes `report.json` with per-scene console errors. Headless stalls on
  the WebGPU canvas (frames repeat, black shards). Two takes today: 19
  scenes, 0 errors. It found the frozen camera (`idx` lost from the wheel
  loop), the phone crash (`pay` vs `payout`) and the headlight blob. Draws and fps
  at kingsway-corner NOT re-measured since (no browser in this session).
  Also: `buildTokyoStreet` (poles + wires), `buildShrine` (park block),
  landmark slabs to 24 storeys on tower blocks, `District.districtAt` steers
  the crowd there, `audio.tokyo` ambience.
- **iCloud evicts `.git` (2026-09-05)**: the repo lives in `~/Desktop`, which
  iCloud syncs; it marked `.git/index` and 85+ objects `dataless`, so git
  timed out on mmap. `rm .git/index && git reset` rebuilt it once the files
  re-materialised. `ls -lO .git/index | grep dataless` is the test; the real
  fix is moving the repo out of `~/Desktop`.
- `npm run dev` (vite, :5173), `npm run build`, `npm run preview`.
- three r185, **WebGPURenderer** (WebGL2 backend where WebGPU is absent).
  `vite.config.js` aliases `three` -> `three/webgpu` with an exact-match
  regex; a plain string alias would also rewrite `three/tsl`. `main.js` has a
  top-level `await renderer.init()` — nothing may touch the backend before
  the device resolves.
- Tier 1.1 post stack is LIVE (2026-08-31): one `RenderPipeline` owns the frame
  — scene MRT pass (colour/normal/emissive) → GTAO (denoised) → bloom fed by
  the emissive channel → tone map → SMAA → sRGB → the grade folded in as
  display-space node maths. `core/grade.js` is that stack; the old second-pass
  quad grade is gone and `setBloom()` is real again. Read grade.js's header
  before touching it — it records the double-tonemap trap, the
  depth-reconstruction dead end and the rain-vs-normal-target corruption.
  Escape hatches: `?noao ?nobloom ?noaa ?nopost`. Night runs at
  `toneMappingExposure` 1.15 (day 1.0), and headlights default to night-only.
- The state of play, reviewed in full with ranked issues and next steps:
  `docs/REVIEW-2026-08-31.md`.
- The active plan is "Light the City" (2026-09-02): six workstreams to reach
  Shibuya-density signage, real light and crowd downtown. Phase 0 (budget
  room + photo-mode acceptance cameras) and Phase 1 (signs and shopfronts)
  are done; Phase 2 is window quads + night bloom retune + glare sprites. Every phase commits with a frame from a named preset and
  its `photo.line()` stats, or it does not commit.
- ~1100 draw calls and ~3.6M triangles facing downtown with the full
  authored kit placed (budgets: 1400 draws, 4.0M triangles). Triangles came
  DOWN from 5.7M while the city gained ~14,000 props, because the profile
  showed 748 parked cars at 2444 triangles each were 54% of the scene: they
  now have a 492-triangle LOD and shadow casting is gated to the chunk you
  stand in. The older "720 draws / 1.8M tris" figure is long dead.
- Frame rate cannot be measured from an automated browser: an EMPTY
  requestAnimationFrame loop there runs at 22.8 ms (44 fps). Any fps number
  taken under Playwright is an artefact of the harness. Report draws and
  triangles, which are deterministic, and measure fps by hand.

- Avatar customiser (2026-08-31): `tools/avatar/` + `public/models/avatar/`
  (male/female RPM-schema wardrobe GLBs, 67-joint Mixamo-named rig, 63
  blendshapes, 11 generated wardrobe parts hidden at load). Wired as player
  characters 6 and 7 — `?me=6`/`?me=7`, K cycles. They ship no clips;
  `character.js` retargets the Quaternius man's clips onto them at load
  (SkeletonUtils.retargetClip; mixer must sit ON the SkinnedMesh — the
  retargeted tracks are `.bones[…]` paths). Read AVATAR-PIPELINE.md before
  touching; hair shells are known-failed. ⚠ The two vendor source GLBs in
  `assets/source/avatar/vendor/` are unlicensed RPM exports — dev fixtures
  only, see NOTICE.md; do not ship them (the generated wardrobe GLBs derive
  from them, so a licensed base mesh must replace them before any release).

- **Death flow + on-foot camera (2026-09-11).** The "no hero" report was the
  CAMERA, not the character: `OnFoot.update` eases `camPos` toward its target
  with a 0.002^dt lag and `exit()` never reset it, so the first frames on foot
  flew in from the origin (or the last exit point) with the hero out of frame.
  `exit()` now arms `camSnap` and the next update lands the camera; a
  fall-through guard snaps you back when you are >2.5 m under the sampled
  ground. The WASTED path (`main.js onDeath`): the hit handler ignores damage
  while `wastedAnim`/`dying` are set; `traffic.holdFire` (cleared by
  `standDown`) stops officers firing during the clip; the clip ends in
  `hud.blackout` and the respawn happens at full black; `onBust` returns
  while dying (the timer used to respawn you twice); drowning sets `dying`
  and goes through the same path (fee, job lost, stars KEPT -- the quay
  hand-back and the free star are gone); armour resets to 0, weapons stay;
  you wake up ON FOOT at the hospital doors with the car parked beside you,
  whatever body it wears. Review fixes on the grade work: G in photo mode no
  longer toggles the checkpoint run, the contract comments in grade.js are
  back, the frame is clamped after vibrance, `setNight` delegates to
  `interpolateGradeProfile` (clock.js is the ONE writer; the boot-time
  `setNight(true)` is gone), garage flash strings have their $ back. Debug
  hooks: `__hurt(h)`, `__dying()`, `__camera`, `__hud`. 151/151 tests;
  browser verification: see the line below this entry.
  VERIFY-STATUS-PLACEHOLDER
- **Taken from APEX Heat City (2026-09-10)** -- a mindblown.ai three.js/WebGL2
  game probed with Playwright (`scratchpad/probe-game*.mjs`; 85 MB download,
  parts of it better than ours, most of it not). What was worth taking:
  1. **An opening menu** (`index.html #hud`, `style.css`, `main.js start()`):
     eyebrow, title, five mode cards (free roam / street jobs / heists / range
     / hold-out), a gold ENTER THE CITY, a three-line legend. A card only sets
     `menuMode`; ENTER (or any click) starts, then the mode fires 500 ms later
     -- `jobs.toggle`, `modes.startRange`, `modes.startHoldout`, or a flash
     pointing at the phone. Every mode already existed; none was findable.
  2. **The place line** (`hud.setPlace`, fed from the district poll in main):
     "OLD QUARTER · 15:30 · AFTERNOON", top centre, mono, always on.
  3. **A hero frontage from Poly Haven's CC0 tenement kit**
     (`landmarks.js assembleTenement`). The GLB is a PARTS LIBRARY laid out on
     a display grid, NOT an assembled wall -- placing it whole gave a row of
     loose wall samples in front of a grey block (verified, then fixed the same
     hour). Kit facts, measured: 3 m modules x 3 m storeys, origin at the
     module's RIGHT edge on the wall plane z=0, front +Z; window/door inserts
     share the wall module's origin; dado/cornice are 3 m mouldings, crown the
     0.75 m parapet, *_end and pier pieces close the ends. The assembler
     builds 17 bays x 4 floors (one window type per bay up its height, a
     doorway every fourth bay, dado with door cut-outs, cornice + crown, end
     piers), bakes ~150 clones into ONE mesh per material (5 draws), faces the
     nearest road by probing `district.tarmacDepth` at four yaws, slides to
     the kerb, and puts a plaster body 14 m deep behind it. Lands on the
     56x44 Old Quarter lot at 1103,1291. 10.6 MB lazily loaded; the factory
     set (13.8 MB) waits for KTX2 -- `optimise-glb` made these files BIGGER
     (PNG normals), as the memory note warned.
- **Economy + world, 2026-09-09** (built and tested; screenshot pass for the
  gables and SSR still owed): Steelgate **chop shop** (`garage.js CHOP_SHOP`,
  `chopValue`: 35% of showroom, +20% with the Chop Shop perk; N inside 60 m
  sells a body you do not own and hands back `lastOwned`; the AR scanner
  quotes the same number); **Underworld Network** perk made real (witness
  reach halved via `crimeWitnessed(..., reach)`); landmarks `marrow` and
  `steelgate` for `/tp`, photo preset `marrow-hill` (needs the car there for
  the gable chunks); **SSR wet streets** ported from the 2026-09-01 stash as
  an OPT-IN `?ssr` (grade.js, gated by `setWet(car.wet)`) -- opt-in because the
  harness cannot time the GPU and rule 1 wants a measured cost first.
  Tests: `test/chop-shop.test.js`.
- **Interior mapping + a gameplay loop with teeth (2026-09-08, evening)**:
  1. **Interior mapping** (ROADMAP 2.2, `city.js:makeTileable`): every window
     now has a parallax ROOM behind it -- a tangent-space ray from the glass
     into a bay x storey x depth box, hit-tested against back wall / sides /
     ceiling (lamp hotspot) / floor, a furniture-dark lower third and a blind
     in one room in three. Glass pixels come from the ORM roughness the
     facade painter writes; the grid comes from `material.userData.{tile,
     cell, depth}` set in `facades.js` (COLS per kind; bases 1 or 3 units).
     Lit/unlit is now PER WINDOW (was per 4-storey tile). Zero draws, zero
     tris; one ORM sample now shared by roughness, AO and the glass mask.
     Verified: kingsway-corner @21:00 shows a warm/cool scatter of lit rooms
     with no lamp-on-floor artefact (the TBN sign was the risk).
  2. **RACE jobs** (`jobs.js #race`, tested in `test/jobs-race.test.js`):
     G can now roll a street race -- 3-4 checkpoints 150-320 m apart on the
     Mission route, par at 15 m/s + 8 s, +30% for beating par by 15%, the
     usual late/heat penalties. `pickedUp` starts true so the stop-to-load
     prompts stay quiet.
  3. **Repair priced by damage** (`garage.js repairCost`): \$100 + \$600 x
     damage, +\$200 for a respray when hot. It was a flat \$150, which made
     crashing free.
  4. **Reputation perks that were listed on the phone but consumed nowhere
     now do something**: Guardian Armor (>= 300) cuts collision damage by a
     quarter (`damage.js hit`); Civic Priority (>= 750) drops heat 1.5x faster
     (`traffic.js` around evasionDecay); Street Intimidation (<= -300) makes
     civilians ahead of a fast player pull away for 4 s, one in five with a
     horn (`traffic.update`, the fugitive flee boost reused). Chop Shop and
     Underworld Network are still labels only -- there is no black market
     to pay out and no detection timer to double.
  Gunfire already scattered pedestrians and made drivers floor it
  (`main.js` fire path), so that reactivity was NOT re-added.
  Night at kingsway-corner measures 1523 draws / 3.80M tris -- over the
  1400 line, but that is the lamp/glare night load (Tokyo night was already
  1481); nothing in this pass adds a draw.
- **Buildings & daylight (2026-09-08, PLAN-BUILDINGS-LIGHTS-2026-09-08.md)**:
  the day scene was flat because the upper storeys were PAINT (no relief) and
  the fill swamped the sun. Four changes, all verified on screen (one boot,
  three presets -- not a shot per step):
  1. **Facade relief.** `facades.js` now paints a NORMAL and an ORM map beside
     every colour/emissive facade and base painting -- window recesses (four
     tilted reveals + a sill), floor/fascia ledges, glass at roughness
     0.10-0.16 vs walls ~0.78, metalness 0 (ART_BIBLE binary). Bound through
     the tiled UV in `city.js:makeTileable` as `normalNode`/`roughnessNode`/
     `aoNode` (the raw-UV trap that whole function exists for). Cost: two
     texture samples per facade pixel, ~30 canvas maps; no draws, no tris.
  2. **Different structure.** `#massing` gained `gable` (a pitched roof prism,
     `A.geo.gable`, 8 tris, for suburbs + period rows -- the single strongest
     "houses not offices" cue) and `bays` (full-height projecting oriels on
     period mid-rises), plus parapet lips round every flat roof and a plant
     room on office slabs. New per-district form weights. All extra boxes go
     in the existing facade/roof buckets, so ~+120 tris/building and zero new
     draws. Pitched roofs skip `dressRoofs` clutter.
  3. **Daylight.** Hemisphere fill 0.55(grey) -> 0.40(blue), sky environment
     1.15 -> 0.85, sun 2.8-3.6 -> 3.3-4.2 with colour temperature by
     elevation. The old grey fill + bright env lit a shaded face to within a
     stop of a sunlit one -- which is why the exposure and grade A/Bs never
     found the missing contrast; it was in the fill, not the curve.
  4. **Containers** (see the fixed bug above) and the mountain/fog colour (also
     above). Draws at kingsway-corner ~1092-1414 / 1.5-2.6M tris, within
     budget. Full plan and the research it rests on:
     `docs/PLAN-BUILDINGS-LIGHTS-2026-09-08.md`.
- **Waterfront (2026-09-08)**: `world/port.js` (new) builds Harbour Point as a
  container port along the one bay shore segment inside the district boundary:
  a quay wall with a real drop, an apron, three procedural gantry cranes, dense
  aligned container rows from the catalogue batch, sheds, and an extruded-plan
  container ship berthed 8 m off the wall. Every placement is gated by
  `district.tarmacDepth(x, z) > 0.5` (negative means inside the carriageway).
  `world/beach.js` skips that segment and now carries a promenade, a palm row
  (the props.js palm species), a 120 m pier with a pavilion, lifeguard towers,
  and a crowd that bunches at the pier. Cost, measured at the photo presets:
  beach +17 draws, port +6, both scenes ~1.42M tris. Presets `beach`, `port`
  and `docks` frame them. Three traps, each confirmed by computation before
  the fix: (1) the sand read near-black because its quads faced -Y and
  `DoubleSide` lights a back face with the normal FLIPPED -- wind the triangles
  up and go single-sided; (2) the bay polygon starts on the map edge at z=3060
  while the district boundary stops at z=3000, so a clip that runs from the
  segment start returns a zero-length quay -- find the inside RANGE; (3) with a
  `batchRoot`, `InstanceBatch.emit()` puts placements into city-wide
  BatchedMeshes and the target group stays near-empty by design, and neither
  batch path carries per-instance colour -- which is why the containers are
  grey. Colouring them needs a catalogue feature or an exception to rule 3.
- **Noon sky (2026-09-08)**: the haze band narrowed from 8 to 3.5 degrees of
  elevation and the gradient is dithered over its full height (the old wash
  covered the top half only; the banding below read as moire on the dome); the
  sky texture is ClampToEdge on V, as an equirect must be, at anisotropy 16.
  Measured through three r185 AgX (ported verbatim): a bright sky keeps only
  ~52% of its chroma and retention is a function of BRIGHTNESS, not hue, so a
  noon sky can only be so blue at exposure 1.05. Exposure 0.88 was tried and
  reverted (darker, no more contrast). The day grade (`uContrast` 0.34 and a
  teal/warm split tone) measured +5% contrast and no saturation gain. The
  tables are in `docs/GTA-VISUALS-RESEARCH.md` item 3.
- **Afternoon by default, haze by day (2026-09-08)**: the game boots at 15:30
  (`main.js` GameClock startHour; `?time=12` gets noon back). The clock puts
  the noon sun at ~79 degrees, so every shadow fell straight down under its
  caster; at 15:30 it is near 38 degrees and the near cascade puts long shadows
  under cars, lamps, people and parasols (verified at the beach preset). Day
  fog density 0.00018 -> 0.0004 (`clock.js`, `renderer.js`): the mountain ring
  no longer stands crisp and brighter than the sky 3 km out. The port and beach
  set pieces are flagged for SHADOW_FAR_LAYER like the building shells. The
  look-lab that measured all of this pins live values with defineProperty,
  because the clock rewrites fog density and both light intensities every
  frame; a plain assignment is overwritten before the shot.
- **PS5 controller + clickables (2026-09-22)**: the layout is the table in
  `game/input.js`'s header (DualSense through the browser's standard mapping,
  GTA V's PS5 verbs; the car and on foot differ: R2/L2 drive in the car and
  fire/aim on foot, where the left stick walks, Cross sprints, Square jumps).
  Presses come from `PAD_CAR` / `PAD_FOOT` (index -> action);
  `test/actions.test.js` checks those actions have handlers too. The right
  stick feeds the mouse-look path at px/s (`LOOK_X/Y`), standard mapping only
  (a raw layout can rest a trigger on axis 3). `ui/padnav.js` puts the pad on
  the clickables: main.js's layer list is title card > big map > phone; the
  D-pad (or the left stick on a modal layer) moves a `.padfocus` ring to the
  nearest clickable in that direction, Cross clicks, Circle backs out, and the
  map gets a crosshair plus a synthetic click. While a menu has the pad,
  `input.read(foot, ui)` drops its face buttons (on a modal layer the sticks
  too). The title card's mode cards are wired now (`menuMode` /
  `MENU_MODES`): the note above described them, but the code never landed.
  Only the node tests have checked any of this; it hasn't been tried with a
  real pad.

## Known bugs — do not "discover" these again, just fix them when in the area

### Open

- ~~Per-instance colour only on the batched path; merge path drops it, so
  containers were grey.~~ **FIXED 2026-09-08 (verified: coloured containers at
  the `docks` preset).** `InstanceBatch.emit` now splits each material's
  placements into plain and tinted; the tinted ones bake their per-placement
  `color` into a vertex-colour attribute and merge under
  `catalogue.tintedMaterial(mat)` -- a `vertexColors` clone kept per material,
  so only containers are tinted, every other prop sharing the material is
  untouched. One extra draw per chunk that has any (the yards, the port).
- ~~Distant mountains read brighter than the sky.~~ **FIXED 2026-09-08
  (verified at the `docks` preset: the range now fades INTO the sky).** The
  cause was the fog colour, and specifically that `clock.js` set it with
  `Color.setRGB(0.72, 0.79, 0.87)` -- setRGB takes LINEAR, so on screen that
  was ~#dbe6f0, far paler than the sky behind the range. FOG_DAY is now
  0x93b7de (the dome's own colour ~10 deg up, textures.js SKY_DAY at v=0.55)
  set with `setHex` in both renderer.js and clock.js. The rock palette and
  slope shading from the earlier pass stay.


- **Far-cascade shadow: the receivers were the gap, not the cascades
  (2026-09-08).** Reproducing CSMShadowNode's fitting offline
  (`scratchpad/csm-fit.mjs`, the r185 math against the `docks` preset): every
  ground receiver 30-500 m out and a 42 m crane top all fall inside their
  cascade's ortho box AND inside [near, far] -- so neither the fit nor the far
  plane (900) was ever the cause, and nor is the SHADOW_FAR_LAYER gate. What
  the `docks`/`beach` presets actually show is the FAR CITY: they stand
  1.3-1.5 km from the car, outside the loaded ring, where the only ground is
  the far-city roads and block slabs -- and those had `receiveShadow` unset,
  so nothing there could take a shadow. Both now receive (districtWorld
  #buildFarCity). Cascade 0 (0-52 m) always worked (beach parasols/palms);
  near+mid shadows verified at `tower-west`/`kingsway-corner` at 15:30 and
  17:00. A crisp long crane shadow at the docks is still marginal -- the port
  sits at the map edge where the mid-cascade texel is ~0.16 m and the
  caster/receiver geometry is sparse -- but it is no longer "lands nothing".
  For reference, the earlier note read: Cascade cameras read masks [1, 8, 8] as
  designed and 76 meshes carry the far layer. Unresolved; suspects are the
  far cascades not fitting in photo mode, receivers (water, apron) not taking
  far shadow, or CSMShadowNode itself. Next test: a view within 52 m of a
  crane base at 17:00 (isolates casters/receivers from the cascades), then a
  kit tower with the sun perpendicular to the view.

- Doors are hinged but single-skinned: from inside the cabin an open door's
  inner face is back-culled (`paint` is FrontSide). An inner skin, or
  DoubleSide on a door-only paint clone, is the fix when it matters.


- `core/geometry.js:mergeGeos` still zero-fills UVs for input geometries that
  carry none of their own (loft() and fromTris() now emit real UVs — see the
  2026-08-31 fixed list). Anything built purely from mergeGeos over UV-less
  inputs still can't take a normal map or decal.
- Debris scope: only the PLAYER's car breaks street furniture
  (`world/breakables.js`); traffic and police shove through it un-physically,
  as they always did. Broken props also respawn pristine when their chunk
  streams back in — GTA does the same, but it is worth knowing.
- `district.roadDepth()` measures the nearest CENTRELINE only, so a point on a
  wide arterial whose centreline is further away than a narrow lane's reports
  as off-road. Physics, camera and traffic all consume it; placement now uses
  `district.tarmacDepth()` (min over all nearby segments) instead. Whether the
  physics callers want the same fix is an open question — measure before
  changing grip behaviour.
- `character.js` loads `hit` and `punch` clips that are never played.
- The kit's LOD chain is REAL now (re-ingested 2026-09-01): tree_broadleaf
  964/280/272, fire_escape 1716/468/468. lod0 across the placed assets is
  ~31k triangles, lod1 ~10k, so `districtWorld` dresses at **lod1
  everywhere** (`emit(..., { lod: 1 })`). Switching to lod0 costs ~3.7M
  triangles at the spawn — measured 7.15M vs 3.43M. Do not.
- Re-running `npm run ingest` can rename assets (2026-09-01: the two
  blockouts became `tree_broadleaf` / `shrub_mass`). `InstanceBatch.emit`
  now skips a missing name with one warning instead of aborting the chunk,
  but the dressing tables still have to be updated by hand — diff the
  manifest keys against HEAD after any ingest.
- The ingest takes >5 minutes for 92 assets and writes 277 files; run it in
  the background and never interrupt it — a killed run leaves half-written
  GLBs (restore with `git checkout -- public/models`).
- KTX2 is still not generated — `tools/ingest.mjs` skips it without the `toktx`
  binary, so the 97 texture PNGs ship uncompressed (~18 MB).

### Fixed 2026-09-02 (verified, kept here so they are not re-reported)

- **The far shadow cascade never worked, and cost 1.36M triangles a frame.**
  The day rig was two directional lights; the wide one ran at intensity 0
  ("shadows only"), and a shadow can only darken its own light's
  contribution, so it shadowed nothing while re-drawing every crowd figure,
  prop and parked car into a 460 m map. Replaced by `CSMShadowNode` on the
  one sun (`renderer.js:GatedCSM`): splits 52/156/520 m, every caster in
  cascade 0, `SHADOW_FAR_LAYER` (building shells only) in cascades 1-2.
  Shells enable the layer bit in `districtWorld.js:tiled()` and cast from
  the neighbouring ring. Spawn driver camera: 1137 -> 1017 draws,
  4.66M -> 3.32M triangles, and towers now throw shadows across the street.
- **Building shells never cast at spawn.** The shell emitter left
  `castShadow` to the ring gate in `update()`, which had already run before
  the chunk generator emitted them and only re-ran on a ring change. Set at
  creation now.
- **First shell to cast crashed the frame** ("Cannot read properties of
  undefined (reading 'r')"). three's shadow pass compiles a material's
  `colorNode` inside its override depth material to read the alpha; an
  unpinned `materialReference('color', 'color')` in `city.js:makeTileable`
  resolved against that material, which has no `.color`. Pass the material
  as the third argument -- always, for any node that reads a material
  property.
- **Photo mode** (`game/photo.js`, P): free camera, `[ ]` presets, Enter
  prints the stats line; `window.photo.goto(name)` + `.line()` for the
  harness. `kingsway-corner` is the spawn driver camera every budget figure
  is measured from. Stats keeps the last ten whole-chunk build costs.
  Harness lesson: toggling `castShadow` or `shadowMap.enabled` at runtime
  under WebGPU invalidates a pipeline and blacks out every later frame while
  the counters keep working -- profile in one load, screenshot in another.
- **Chunks are render bundles** (`THREE.BundleGroup`, districtWorld build).
  Profiled 2026-09-02: 11.6 ms of CPU per frame inside the render call for
  ~1,500 meshes; with each chunk recorded once and replayed, 8.8 ms, and the
  JS heap 525 -> 304 MB. Rules that come with it: every mesh inside a chunk
  is `frustumCulled = false` (bundle contents are culled only when recorded),
  the chunk is culled as a whole in `update()` (3x3 ring always drawn for
  shadows, outer rings by frustum box), and any change to what a chunk shows
  (ring visibility, parked LOD, castShadow, a late-landing dressing mesh)
  must bump `group.needsUpdate`. `renderer.info` does NOT count replayed
  draws: the F3 overlay and `photo.line()` add `world.bundleStats()` (761 of
  987 draws at kingsway-corner are bundled). Do not trust a raw
  `renderer.info.render.drawCalls` again.
- **Render-bundle ghosts, root cause** (`core/renderer.js:patchNestedRenderInBundle`):
  bundles render first, so the frame's first lit object sits inside a
  recording; its lazy shadow-map update is a nested `renderer.render()`, and
  three's `_renderBundle` ends every nested bundle with
  `_currentRenderBundle = null`, which the outer recording never gets back.
  Everything after it is drawn directly (the frame looks right) but not
  recorded: spawn chunk list 81, recording 1; shadow cascades 44/12/12.
  `renderer.render` is wrapped to save/restore the pointer. 76/76 after.
  `tools/framediff.mjs a.png b.png` measures a stale frame (as-rendered vs
  forced re-record): 21% before, expected ~0 after. Bundles default ON,
  `?nobundles` for A/B.
- **District character** (`DISTRICT_FORM` in districtWorld, `DISTRICT_STYLE`
  in dressing): podium-and-tower, L-wings, terraces, sheds by district; the
  facade kit style follows the district two times in three.
- **Night light pool** (`game/lighting.js`): 6 real point lights (`?lights=N`)
  on the nearest lamp heads, 0.25 s re-rank, 20% hysteresis, 1 s hold.
  `grade.setNight()` retunes bloom for night.
- **Light the City, phases 2-5 landed 2026-09-02**: window quads
  (`signs.js:buildWindowMaterial`, per-instance `aTint`), traffic headlamps
  and 4 pooled spots (`lighting.js`), crowd 320 with a first-cut kerb wave
  at junction nodes (`crowd.js`, uses `CYCLE`), roof clutter by area, mast
  beacons (`A.mat.beacon`), wider sodium horizon. shopfront-night: 931
  draws / 3.79M tris -- 0.2M under budget, so the next layer must pay for
  itself.
- **The loop (2026-09-02)**: `game/jobs.js` (G: courier / fare / getaway,
  pay by distance and district tier, wanted stars cost 20% each, WASTED or
  BUSTED forfeits; cash + jobs persist in localStorage), `game/garage.js`
  (B browse, N buy/fit/repair; bodies are Kenney files fitted via
  `loadHeroSkin`; `Damage.repair()`), `hud.toggleMap()` on Tab. The
  checkpoint race remains for multiplayer rooms only. `Crowd.panic()` scatters
  pedestrians from gunfire and pavement mounting.
- **Hero skin**: `vendorCars.loadHeroSkin` hides the loft body/glass/doors/
  trim and adds a Kenney body scaled to the hull; `userData.hull` becomes the
  paint mesh so damage crumples it. Doors no longer swing on a carjack.
- **Looks**: `?dusk` (low sun, warm haze); facade grime is TSL in
  `city.js:makeTileable` (bottom 3.5 m + parapet band); far stand-ins over
  45 m carry masts and beacons; manholes and grates on the carriageway rows.
- Vendor kits on disk (GLB + licence only): Kenney car kit, city kits
  commercial / roads / suburban / industrial. Kenney animated characters were
  not downloadable by slug; pedestrians are still the six-part figures.
- **Reactions and radio (2026-09-02, unverified in-browser)**: `game/roadblock.js`
  (3+ stars: two cruisers + spike strip ~170 m ahead, solids via
  `world.parkedByChunk`, strip sets every `wheel.flat = 1`), traffic pulls
  over within 70 m of a live pursuit (`traffic.js` limit/lane), `audio.horn()`
  at near misses, `game/radio.js` (L: three generative stations on the game
  AudioContext; `audio.context()`/`bus()`). `game/people.js`: 16 nearest
  pedestrians are Kenney Blocky Characters with the kit's own clips
  (`?people=N`); yaw offset `+PI/2` is unverified -- if they walk sideways,
  that constant is the fix.
- **Quaternius Realistic Car Pack (CC0, OBJ)** is the fleet's main body set
  (`public/models/vendor/quaternius/cars/`, downloaded from the Drive folder
  with `gdown --folder`). `vendorCars.js:BODIES` registers every body id
  (`q-*` OBJ+MTL with material colours baked to vertex colours, `k-*` Kenney
  GLB with the palette); `KENNEY_CARS` maps traffic styles to ids; the
  garage and the hero skin take ids. Paint = largest non-neutral material
  group; front = side the Front*Wheel objects sit on. Note: mergeGeometries
  needs identical attribute sets -- every part gets a colour attribute.
- **Owner-supplied Sketchfab cars** (`public/models/vendor/sketchfab/`, six
  Chevrolets by Ddiaz Design, simplified to 28k-152k tris and 1k JPEG
  textures by gltf-transform + sharp): `s-*` bodies in `vendorCars.BODIES`,
  worn as a whole textured group (hero/garage only, no paint split, no
  instancing, dents invisible). `front` per body; flip if one drives
  backwards. FIVE ARE CC-BY-NC-SA and all are branded -- dev/personal use
  only, remove before any sale or release (NOTICE.md there).
- **City-wide BatchedMesh is written but dormant** (`Catalogue.attach`,
  gated on `catalogue.multiDraw`). Without multi-draw-indirect three's WebGPU
  backend issues one draw per instance: measured 8,938 draws / 17.9 ms
  against 1,090 / 11.6 ms. It turns itself on the day the device reports
  `chromium-experimental-multi-draw-indirect`.
- **Traffic and pedestrians ride bridges** (`groundHeightAt` / `elevationAt`
  for their y). The hero always did (measured 8.22 m on a 7.6 m deck); the
  fleet and crowd drove through the deck at y=0.
- **The fleet is Kenney's Car Kit (CC0)** -- `world/vendorCars.js` loads
  `public/models/vendor/kenney/cars/*.glb` (+ its external
  `Textures/colormap.png`, which the GLBs reference by relative path) and
  installs them over `assets.geo.stunt[key]` with the same contract as the
  loft (`body`, `glass`, `lodBody`, `occupant`), plus `detail`/`detailMat`.
  `body` is the PAINT: faces clustered by palette CHROMA (the colormap
  shades each hue down a gradient, so exact-colour matching found 30
  faces); `detail` is glass, tyres, trim in the kit palette. Body scaled per
  axis to BODY_TYPES, wheels uniformly and re-seated. Kenney +Z -> our +X,
  verified by a camera placed ahead along a car's MEASURED travel; the
  fleet's brake box had sat on the bonnet since the loft was turned round.
  Taxi and police models are in; the hero car stays the loft (doors, damage).
  Sources under `assets/source/vendor/kenney/` (GLB + licence only; FBX/OBJ
  ignored). Cost at kingsway-corner: ~+60 draws (a detail mesh per body
  style per chunk), triangles flat.
- **Phase 1 shop signs** (`world/signs.js`): one seeded 2048^2 atlas of 64
  fascia boards (512x128 tiles), one node material (`sign_emissive`, colour
  and emissive both sample the atlas via a per-instance `aTile` cell), one
  quad; `dressFacades()` places a board over every ground module and
  districtWorld builds one InstancedMesh per chunk in the facade group.
  Projecting signs, A-frames, hvac units and junction boxes come from the
  kit. +13 draws / +60k tris downtown; chunk build worst 8.1 ms total.
- **Day sky** (`textures.js:texDaySky`): sun disc + glare drawn from
  `DAY_SUN`, stretched 1/cos(elevation) for the equirect dome; eleven sparse
  cumulus clusters; hemisphere 0.55, sun 3.4 warm, fog 0.00017; dome 64x32.

### Fixed 2026-09-01 (verified, kept here so they are not re-reported)

- **The kit had no UVs.** All 201 shipped parts carried only POSITION and
  NORMAL — the ingest's `prune()` fix had never been re-run — so every one of
  the 27 PBR materials rendered from one texel. Re-ingested: TEXCOORD_0 (and
  COLOR_0) ship on every part and LOD. `catalogue.js:boxProjectUv` remains as
  a metre-scaled fallback for any part that ever arrives without UVs again.
- **Kerb corners are radiused** (3.5 m returns): block slabs are rounded-
  rectangle extrusions merged per kind per chunk, same draw count.

- **The city was 15% built.** The district file ships ~5 footprints per
  block. `district.js:#infill` adds seeded frontage footprints on row/mid/
  tower blocks (1,207 added; mean coverage on built blocks 0.15 -> 0.43),
  inside the block, clear of authored ones — `test/district.test.js` now
  asserts exactly that instead of an exact count. Far stand-ins wear the
  tiled facade material with a per-instance `aUvScale`, and the far roads
  use `A.mat.tarmac`, so streaming out no longer produces a detail cliff.
- **Bridges have sides.** Per-segment concrete skirt + parapet from the
  tarmac's own corner heights (`face()` corrects winding once); pavements,
  kerbs and lamps rise with the deck (`spanHeight` band half+5.5);
  `water.js` no longer draws its own fixed-height rails.
- **Night street lighting.** Lamp pools hot enough to read post-stack, a
  pavement-side pool, emissive `lampGlow` (it was a Basic material, so the
  daylight dim never applied and heads never bloomed), and an emissive cap
  at every authored lamp's arm tip. Facade windows ~55% lit, warm/cool.

- **WebGPU "Binding size for [Buffer ...] is zero" storm** (~100 errors/s in
  the harness). `#signals` built two zero-count InstancedMeshes per chunk
  (`posts`, `arms`) once the authored mast replaced them. A zero-count
  InstancedMesh owns a zero-byte instanceMatrix buffer WebGPU refuses to
  bind. Guarded; verified 333 instanced meshes, 0 with count 0, after a
  teleport that rebuilt a full ring of chunks.
- **Junction paint**: stop lines and lane arrows on every signalised approach
  (`#signals`, `tri()` corrects winding once for all shapes — 11,485 of
  12,191 triangles faced down before). Traffic keeps RIGHT.
- **Asphalt reads as asphalt**: `textures.js:normalFromCanvas` derives a
  normal map from the tarmac's own luminance; daylight tarmac is matte
  (roughness 0.82, env 0.25).
- **The car**: hinged doors cut from the loft (`hullClassify` door buckets,
  hinge pivots in `buildCar`), mirror + front handle ride the door, steering
  wheel turns at 2.6x, reverse lamps in R. Converter-flare launch and
  brakeMax 10500 (0-100 7.89s, ~1g braking) — see commit c67b144 for the
  before/after table.

### Fixed 2026-08-31 evening (verified, kept here so they are not re-reported)

- **Street furniture breaks now** (`world/breakables.js` + break-tracking in
  `catalogue.js:InstanceBatch`). The merged batches record each breakable
  placement's vertex ranges; a hit zeroes them in place (no extra draws) and
  spawns a tumbling debris body reusing the shared geometry. Light props
  (bins, cones, meters, hydrants…) sweep aside at any speed; heavy ones
  (lamps, poles, phone boxes) hold below ~30 km/h and tear off above it,
  removing their collision solid pre-physics so the car smashes through
  instead of eating a dead stop. Hydrants raise a 20s water jet, lamps spark;
  breaks report through car.hitTag so damage and wanted work unchanged.
  Verified: lamp felled at 45-48 km/h with sparks + topple in-shot, hydrant
  fountain in-shot, 20/20 tests. Cost: ≤26 transient debris meshes + ≤6
  one-draw particle systems; static props stay zero-cost. `Debris.breakNear()`
  is the hook for bullets/explosions later.
- **The night rain AO speckles are gone.** Additive sprites were smearing
  garbage into the MRT normal target (blending applies to every target);
  GTAO read it as occlusion. Every additive particle material now carries
  `mrtNode = mrt({ normal: vec4(0) })` — the additive identity — so the
  pixels behind keep their real normals (weather rain + spray, debris sparks
  + water). Verified on a night run: clean sky, rain reads as pale streaks.

- **Props, trees and parked cars no longer stand in the road.** Road polylines
  flatten into segments that run straight through junctions, and placement only
  measured distance from its OWN street's kerb — so 9,447 of 27,825 kerbside
  props (34%, worst: a lamp 14.9m inside an arterial) and 1,995 of 6,305
  parked bays (32%) sat on some other road's tarmac. `district.tarmacDepth()`
  (min depth over ALL nearby segments, optional own-segment exclusion) now
  gates every kerbside row, the billboard, roadworks, parked bays and the
  legacy lamp path. Verified by replaying the placement maths over the whole
  district file: zero offenders after the guard.
- **The HUD banner's draw-call figure was a lie.** `renderer.info.render.calls`
  counts render-pass invocations SINCE LOAD and is never reset — the famous
  "907 DRAWS" just happened to look plausible. The banner now reports
  `drawCalls` (per-frame, resets each rAF) and matches the F3 overlay.
  Post-stack cost, measured same-viewpoint: GTAO +1 draw call, bloom +12,
  ~5 MB of render targets.

### Fixed 2026-08-31 (verified, kept here so they are not re-reported)

- **The 91 assets are live.** `world/catalogue.js` + `world/dressing.js` place
  all 91 (audited: `dressing.js` + `districtWorld.js` reference the full kit; 92 assets after the 2026-09-01 ingest).
  Materials bind by name — 32 library materials for 91 assets.
- **Vertex quantization.** `ingest.mjs` runs KHR_mesh_quantization, so
  positions arrive as normalized int16. `applyMatrix4` wrote floats back into
  an Int16Array and truncated every coordinate to -1/0/1 — 837 props per chunk
  collapsed into one 2m cube at the origin. `catalogue.js:deQuantize` fixes it.
  Anything else that loads these glTFs must do the same.
- **Catalogue geometry is shared between chunks** and is deliberately NOT
  marked `geometry.userData.owned`, or the release sweep would free a bench
  out from under every other live chunk.
- **`loft()` emits real UVs** — cylindrical, U along the hull in metres, V by
  cumulative section perimeter. The all-zero attribute is gone and the car now
  carries the library's `car_paint` normal/ORM maps. `mergeGeos` still zero-
  fills for inputs that have no UVs of their own.
- **PCFSoftShadowMap really is deprecated in r185.** The browser warns on every
  load and silently falls back. An earlier comment in `renderer.js` claiming
  the deprecation was invented was itself wrong; it now sets `PCFShadowMap`.
- **Pavements.** `A.mat.walk` carries `repeat` for the legacy 130m grid, but
  districtWorld writes its own tile-count UVs — the two multiplied and crushed
  the slab pattern to ~1/50th of a texel, which aliased into black corrugation
  at grazing angles. districtWorld uses `A.mat.walkDistrict`, tiled once.
- **All six parked silhouettes** are used, not just `sedan`.
- **All six characters** load; `?me=N` and K cycle them.
- **Multiplayer is a real race**: the course anchor comes out of the seeded
  stream (same seed = same course, verified from two points 1.4km apart), and
  finishing sends `{k:'stop'}`.
- **Damage is visible**: hull vertices crumple at the real contact point
  (plumbed out of `collision.js`, which already computed it), tyres deflate,
  glass goes milky, a proper particle fire burns, then the blast — and death
  fades through black to downtown Kingsway.

### Fixed 2026-08-30 (verified, kept here so they are not re-reported)

- `resetCar()` off-map teleport — `main.js:respawnCar()` now places the car on
  the nearest graph node. Verified: R from (2600,1500) lands 13 m inside a
  carriageway.
- Wanted decay at 3+ stars — `helicopter.js` has a real sampled line-of-sight
  test and `sight` decays over 4 s. Verified: wanted fell 4 → 3.23 while fleeing.
- On-foot police target — `main.js` passes a `quarry` proxy to `traffic.update()`
  and `onShot()` routes to a player health bar. Verified: one shot at 4 m took
  health to 87.6%.
- `districtWorld` disposal — scoped to `geometry.userData.owned`, so shared
  `assets.geo.*` is no longer freed under live chunks.
- `receiveShadow` — set on the car, its driver, traffic and the rigged character.
- Frustum culling restored via `computeBoundingSphere()`; the blanket
  `castShadow` on 1.2 km of facades is gone.
- `renderer.js` PCFSoft comment — the claim was false and is removed; the
  renderer is on `PCFSoftShadowMap` now.
- `world/city.js` disposal — `releaseCell()` frees InstancedMesh buffers and the
  cloned per-instance geometry. Both streamers also call `InstancedMesh.dispose()`.
- Film mode route — `autopilot.js` walks the real road graph when a district is
  loaded, and `main.js` rebuilds `ROUTE` after the car reaches its spawn.
  Verified: 9 legs, every waypoint on tarmac, 242 m span.
- Crowd float — `figure.js` exports `FOOT_DROP`; soles land within 3.5 cm of the
  pavement, down from 11.5 cm. NOTE: the constant is NEGATIVE. My first attempt
  had the sign backwards and doubled the float.
- Prone pose — the six parts keep their own offsets; a downed pedestrian spans
  1.46 m instead of heaping at one point.
- `Crowd.bodies()` and the `tag === 'person'` guard in `onfoot.js` — removed as
  dead code.

## What "good" looks like in a session

- Read the file before changing it. This codebase has dense, deliberate comments
  explaining non-obvious decisions — the lateral-sign convention in `dynamics.js`,
  the `frustumCulled = false` rationale in `city.js`. Respect them or argue with
  them explicitly; do not silently overwrite.
- Cite `file:line` for claims about behaviour.
- Run `npm test` after touching `dynamics.js`, `signals.js`, `district.js` or `input.js`.
- Screenshot-verify visual changes when a browser is allowed. Do not claim a
  visual result you have not seen. Since 2026-09-05 Arun has ruled out
  Playwright for this project: state what is unverified visually and hand him
  a play-test checklist instead; tests and static checks carry the rest.
