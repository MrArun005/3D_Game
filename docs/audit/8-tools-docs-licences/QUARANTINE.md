# T11 on paper: files with unclear rights, and what replaces them

Owner's decision: quarantine assets with unresolved licensing from distributable builds, preserve their source history, provide suitable replacements. Nothing is changed yet, and licence files stay as they are. Replacements are made by us in code or from our own pictures; nothing is brought in from outside.

## In short
- **Leave the builds:** 37 files, 42.2 MB (23.0 of them are already left out everywhere), plus five pictures of 0.9 MB. The models a player can meet in the city are 1.1 MB of it.
- **Tried in a throwaway copy:** without the 37 files the hosted game builds, starts and shows the opening with no page error (software renderer, Low). The offline list falls from 74.8 to 61.6 MB. One of 1,173 tests fails, and rightly: it expects the terraces to be there.
- **The 21 "Blender" models may need only one sentence.** Code comments call them "Arun's"; the files name nobody. If Arun and Varun M write down who made them and with what, group C stays in the game.

## A. Somebody else's work, or no licence at all
| File | MB | Why | Used by | Replacement |
|---|---|---|---|---|
| `public/models/avatar/male.wardrobe.glb`, `female.wardrobe.glb` | 23.0 | made from Ready Player Me exports, no licence grant | `character.js:35-36` (`?me=8`, `?me=9`; the persona Valerie). Already left out of every build; public in the repository | Valerie gets one of the street bodies the game has, dressed by `world/looks.js` |
| `assets/source/avatar/vendor/Thanh.glb`, `TranThiNgocTham.glb` | 19.1 | the exports themselves; New Balance named in the textures | `tools/avatar` only | none needed; the tool goes with them |
| `public/models/metro/train_ride.glb` | 6.1 | Desant_Art on Sketchfab, CC-BY-4.0 by its own record; never credited | `metro.js:106`, only with `?metro` | none needed: the railway's trains are our own (`railCars.js`) |
| `public/models/characters/cowboy.glb`, `navy_jacket.glb` | 9.4 | restore50 on Sketchfab, CC-BY-4.0 by their own record; the ledger says CC0 | `?me=6`, `?me=7` and `?statues` (`landmarks.js`) | another street body in the same two places |
| `assets/source/characters/hero/` (4 files) | 2.8 | built from `navy_jacket.glb` | nothing; a full `npm run ingest` would ship it again | none needed |
| `public/models/lib/README.md` | 0.0 | describes Mixamo characters that are gone | nothing | none needed |

## B. Pictures made by an image generator, terms not recorded
| File | MB | Used by | Replacement |
|---|---|---|---|
| `public/textures/human/` (6) | 2.7 | the `?person` figure (`human.js:33-38`) | none: the figure goes with them, today's people do not use them |
| `public/boot/splash.jpg` | 0.2 | loading screen on computers (`index.html:50`) | our own capture of the opening shot |
| `public/boot/splash-phone.jpg` | 0.1 | loading screen on phones; its origin is not recorded | the same capture, upright |
| `public/icons/` (3) | 0.5 | installed app, home screen | an icon drawn in code from our own car |
| `assets/art/` (11) | 10.2 | nothing in the game | none; never in a build |

If Arun writes down which service and account made them and the terms at that time, B can stay.

## C. Ours by the comments, but nothing in the file proves it
Blender 5.2.40, no author, no script, no source file. Added to the repository by Varun M on 13 and 14 September 2026. "Placed" is counted in node from the real plan (`repro/unclear-models.mjs`).

| Models | MB | Placed: compact / whole bay | Without the file today | Replacement |
|---|---|---|---|---|
| `terrace_m1 m2 a1 a2 v1 v2` | 0.22 | 4 / 543 | the plot gets one of our own houses by itself | our own gabled rows for Marrow Hill, Ashmoor and Vellery Row. **The largest piece of work here** |
| `industrial_s1` to `s5` | 0.17 | 7 / 26 yards | one warehouse on a mostly empty plot | our own sheds and silos in the same yard plan |
| `pencil_building_a` to `d` | 0.34 | **0 / 0**, since the new street plan; `?oldtokyo` was not counted | nothing changes | none; four downloads fewer |
| `props/double_lantern_lamp` | 0.05 | 213 (155 in the city, 58 on the promenade) | no lamp, one warning | a globe lamp in `genkit` |
| `props/stone_balustrade_section` | 0.05 | the whole sea wall | **the wall is not drawn but still stops you** (`beach.js:494-502`) | the plain version already in `beach.js:51`, with turned balusters close to |
| `luxury_promenade_building` | 0.11 | 13 | a plain block with no front | one of our own fronts in the same row |
| `props/cafe_terrace_set` | 0.05 | 45 | nothing there | tables and chairs in `genkit` |
| `props/moored_motor_yacht` | 0.05 | 6 | nothing there | a boat in code |
| `riviera_promenade_building` | 0.05 | 0, outside the manifest | nothing changes | none |

`props/shrub_blockout` (3 files) leaves as well: it is a test shape from our own ingest that nothing uses, not a licence question.

## D. Checked and not quarantined
| What | Why it stays | Still owed |
|---|---|---|
| People (`models/humans`) | CC0 by MakeHuman's own statement | older AGPL text headers in the clothes package: a question for the owner, 8-21 |
| Motion clips | free use reported in the file beside them | the acknowledgment, on a credits page |
| Terrain, ez-tree leaves, Barlow, Strada, Basis decoder, ocean code | licence known | credit or licence text where players can see it, 8-04 |
| Kenney, Quaternius | CC0 | nothing |
| `public/share/card.jpg` | came with our own README pictures | one line saying it is our capture |
| SEGA tile (`signs.js:65`), "7-Eleven style" neon towers | names and looks, not file licences | new name and colours, 8-36 |

## How it would be done
1. **One list**, `tools/quarantine.json`: path, reason, last commit that held it, what replaces it, and the owner's yes that would bring it back.
2. **The files leave the current tree.** Their history stays in git, and the list names the commit. Moving them to another folder is not enough: the repository is public, so they would still be handed out. The history is public too (8-20); that stays the owner's decision.
3. **The build enforces it** on all three hosts: `vite.config.js` fails if a listed path is in `public/`, in place of the deletions in `pages.yml` and `DIST_PRUNE`.
4. **A test fails** when a listed path comes back, when a GLB carries an author or licence record that the ledger does not have (it would have caught 8-01 and 8-02), or when a placement names a model that is not there.
5. **Order:** A at once, since players lose nothing. Then B with the new pictures. C last, and only what Arun and Varun M cannot confirm, each with its replacement ready, so the city never has a gap.

**Watch out for**
- `CHARACTERS` in `character.js` goes by position. Put another body in places 6 to 9; do not take the entries out.
- Take a model out of `manifest.json` with its file. `footThings.js:75` takes obstacles from the manifest, so a file that goes alone leaves invisible lamps you walk into.
- `test/robot.test.js`, `character_movement.test.js`, `character-ship.test.js`, `landmarks.test.js` and `inspect.test.js` name these files.
- The pre-made city has to be baked again (`tools/bake-city.mjs`).

**Who and what it touches:** T5 changes `catalogue.js` and `sw.js` first, so T11 follows it as planned. The terraces also touch `terraceModels.js` and `industrialYard.js`.

**Not tried:** how the replacements look, the frame rate, WebGPU, Vercel's and Cloudflare's own builds, and the picture changes in group B.

## For Arun: three questions
1. Did you or Varun M make the 21 models in group C, with which tool, and may they be used here? A written yes keeps them.
2. Which service and account made the loading picture and the icon? If you do not know, we replace them.
3. May group A leave the public repository's current files now? That is separate from the history.
