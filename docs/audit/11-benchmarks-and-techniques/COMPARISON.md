# Nightfall Drive against the five benchmark games

Audit slice 11, part A. Code read at a23e3a4 (`src/` is unchanged on this branch). Written 2026-12-24 (IST).

**How to read a claim about another game**

- **[D]** the developer's own word (talk, slides, interview, patch notes), with a link
- **[A]** analysis by others (frame captures, press), with a link
- **[G]** general knowledge or my own judgement; no source was opened for it

"Best" in each heading is my judgement [G]; the reasons under it carry their own marks. Where I only read the abstract of a talk, it says so.
Nothing here was seen on a real GPU. Costs are `counted` or `estimate`. No names, art or designs are taken from those games: only methods.

**The difference that explains most of the others is manpower.** One of these games used 2,200 days of motion capture, 1,200 actors, 300,000 animations and 500,000 lines of dialogue
[D, [Dan Houser in Vulture](https://www.vulture.com/2018/10/the-making-of-rockstar-games-red-dead-redemption-2.html)]. Another placed its city by hand, down to the paper on the pavement
[D, [art directors, 80.lv](https://80.lv/articles/interview-how-cyberpunk-2077-s-night-city-was-built-almost-entirely-by-hand/)].
No technique replaces that. What can be had is the same *impression* in a smaller, denser place.

| # | Subsystem | Best | Gap | What the player notices |
|---|---|---|---|---|
| 1 | Lighting and sky | Cyberpunk 2077 (city), RDR2 (sky) | large | dark places do not glow from what lights them |
| 2 | Materials | Cyberpunk 2077 | medium | surfaces look like one repeat close up |
| 3 | Reflections, wet roads | Cyberpunk 2077 | large | neon does not lie on the wet street |
| 4 | City construction | Cyberpunk 2077 | medium | few places with a reason to exist |
| 5 | Interiors | RDR2 | large | five doors open |
| 6 | Faces and dialogue | Cyberpunk 2077 / RDR2 | very large | a robot voice, a face without feeling |
| 7 | Body animation | RDR2 | large | bodies do not react to where they were hit |
| 8 | Crowd and civilians | Watch Dogs 2 / RDR2 | large | nobody exists before or after you |
| 9 | Traffic | GTA V | medium | cars go nowhere in particular |
| 10 | Police | GTA V | small to medium | pursuit cars do not think as a team |
| 11 | Driving feel | Forza Horizon 5 | medium | every car shares one skeleton |
| 12 | Damage | GTA V | medium | dents, but nothing comes off or fails |
| 13 | Camera | Forza Horizon 5 / RDR2 | small | it can clip a wall for a moment |
| 14 | Combat | RDR2 | medium | hits lack weight |
| 15 | Missions | GTA V / RDR2 | large | short, few set pieces |
| 16 | Persistence | RDR2 | large | the city forgets you |
| 17 | Sound | Forza Horizon 5 / GTA V | large | no space around any sound |
| 18 | Streaming | GTA V | small to medium | map is small; first load is the wait |
| 19 | Image stability | Cyberpunk 2077 | large | crawling edges, none smoothed on the default laptop preset |

---

## 1. Lighting and sky

**Best: Cyberpunk 2077 for a city; Red Dead Redemption 2 for sky and air.**
- *Technique.* Most of the light in a frame is indirect, not lamps: a camera-centred volume of indirect light, relit reflection probes, half-resolution AO and volumetric light, all held together by temporal reprojection. No lightmaps were found [A, [frame study by a rendering engineer, who calls it speculation](https://c0de517e.blogspot.com/2020/12/hallucinations-re-rendering-of.html)].
- *Technique.* RDR2 spends "a lot of work on GPU compute", mostly sky and clouds, and makes a sky environment cube each frame [A, [capture study](https://imgeself.github.io/posts/2020-06-19-graphics-study-rdr2)]. The developer's own talk is listed at [SIGGRAPH 2019](https://advances.realtimerendering.com/s2019/index.htm); that server refused me, so I have **not** read the slides.
- *Data.* Forza Horizon 5 filmed real skies: three cameras, 12K, a photo every 30 seconds, over 400 hours, 75 TB [D via [VGC](https://videogameschronicle.com/news/forza-horizon-5s-art-team-explains-how-it-got-the-skies-to-look-so-realistic)].

**Here today.** One sun with shadow cascades (`src/core/renderer.js:37`), a table for the light of each hour (`src/game/daylight.js:34`), a painted sky dome and two environment maps, noon and night, for the whole city (`src/core/sky.js:58`, `src/core/sky.js:176`). At night, lent lamps: 6 on High, 2 on Balanced (`src/core/quality.js:72`, `src/game/lighting.js:26`), none casting a shadow (`src/game/lighting.js:51`). The code admits the shortfall: "only six of those are lights here. So the stone itself comes up" (`src/main.js:3886`). Exposure follows the clock, not the picture. Haze exists but is off (`src/main.js:384`).

**Gap.** No indirect light, no light that belongs to a place, no air. Clouds are painted and still.

**Noticed most.** At night: a pavement beside a bright shopfront should take its colour. By day: under the viaduct should be darker and cooler than the street.

**Can be had.** Light baked offline into a coarse grid (sky visibility, bounce, night signs), read by every material: cheap at run time, works on WebGL too. Many more real lamps with clustered lighting. Moving cloud shadows and a scrolled cloud layer. Fog is the owner's decision: he ruled it out on 2026-09-13 and the directive now asks for it.
**Cannot be had.** Path tracing, and light that reacts fully to every change. Filmed skies would be free to shoot but not at that scale.

## 2. Materials

**Best: Cyberpunk 2077.**
- *Craft.* Twice the texel density of the studio's previous game, because the camera is in the first person [D, [80.lv](https://80.lv/articles/interview-how-cyberpunk-2077-s-night-city-was-built-almost-entirely-by-hand/)].
- *Technique.* Layers of dirt and print as mesh decals and projected decals over the base surface; bindless textures for world geometry [A, [frame study](https://c0de517e.blogspot.com/2020/12/hallucinations-re-rendering-of.html)].

**Here today.** A library of 99 PNGs at 512 x 512 (`counted`), named materials, 2K and 4K versions on ULTRA only (`src/world/ultraTextures.js:57`). Facades and clothes are arithmetic in the shader, which stays sharp close to (`src/world/city.js:29`, `src/world/humanLook.js:57`). Decals exist for shots and skids (`src/game/shooting.js:172`, `src/world/skidmarks.js:22`), not for dirt, posters or repairs as a layer.

**Gap.** Variation. One 512 px tile repeated has no history.

**Noticed most.** The road and the pavement: they fill the lower third of the picture all the time.

**Can be had.** A second, larger pattern over each tile, a decal layer of stains, patches, paint and leaves, and compressed textures on every machine, which frees the memory for it.
**Cannot be had.** Unique surfaces everywhere; the download would be gigabytes.

## 3. Reflections and wet roads

**Best: Cyberpunk 2077.**
- *Technique.* Screen-space reflection that respects roughness, at full resolution, reusing the last frame, cleaned by the temporal pass, falling back on relit probes placed through the city [A, [frame study](https://c0de517e.blogspot.com/2020/12/hallucinations-re-rendering-of.html)].
- *A cheaper way, eleven years old.* GTA V renders a 128 x 128 cube of its low-detail world around the camera every frame, about 30 draws a face. That is why the car reflects the street but not other cars [A, [Courrèges](https://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study/)].

**Here today.** A wet road changes roughness, environment strength and bump (`src/world/textures.js:343`, `src/main.js:3885`), so it mirrors the *sky map*, not the street. Screen-space reflections are written (`src/core/grade.js:392`) but only with `?ssr` in the address (`src/main.js:400`), on no preset: half resolution, 13 m reach, no denoiser. Up to 120 puddles are planes with the same blob (`src/world/puddles.js:69`). Glare sprites and painted light pools stand in for reflections. Cars reflect a painted "lit street" (`src/vehicle/carLook.js`).

**Gap.** Large, and it is the city's signature picture: neon on wet tarmac.

**Noticed most.** Long vertical smears of colour under signs, moving as you drive.

**Can be had.** Three layers: local reflection probes baked from the city (all browsers); screen-space reflections on High; and because the signs are known rectangles, their stretched reflection worked out directly in the road's shader. The last is cheap and is most of the effect.
**Cannot be had.** Mirror-true reflections of things off screen.

## 4. City construction and density

**Best: Cyberpunk 2077.**
- *Manpower.* "It is all hand-crafted. From every building and advert, to every trash container"; procedural tools were tried and dropped [D, [80.lv](https://80.lv/articles/interview-how-cyberpunk-2077-s-night-city-was-built-almost-entirely-by-hand/)].
- *Craft.* Four historical styles in layers and a "rule of contrast" between districts [D, same].

**Here today.** A planned district with frontage filled in by rule (`src/world/district.js:209`), Little Tokyo cut into lanes from real street measurements (`src/world/tokyoPlan.js`), Regent Street from a reference (`src/world/district.js:275`), 136 catalogue assets (`counted` in the manifest), breakable props. The playable core is 1.48 km² by the notes (`src/world/playArea.js:40` holds its outline).

**Gap.** Density is good in Little Tokyo and thins outside. What is missing is not objects but reasons: traces of who lives there.

**Noticed most.** Whether a corner is worth stopping at.

**Can be had.** One district finished by hand to a high standard, with 20 to 30 small authored places. The rule-made city stays the ground under it.
**Cannot be had.** Hand placement across the map. This is manpower, not technology.

## 5. Interiors

**Best: Red Dead Redemption 2.**
- *Manpower and design.* "You can go into a house, open the drawers, take the jewelry in the drawers" [D, Rob Nelson via [Wccftech](https://wccftech.com/rockstar-talks-about-rdr2-evolved-npcs/)].

**Here today.** Five shops you can enter and rob, with staff and customers (`src/world/stores.js:35`), stations, a garage, a train. Behind other glass, eight painted rooms with true parallax (`src/world/shopRooms.js:23`, `src/world/tokyo.js:1342`, `src/world/city.js:113`).

**Gap.** Large in number, small in idea: the fake rooms are the right trick for a city.

**Noticed most.** Trying a door and finding it is a picture.

**Can be had.** Ten to fifteen rooms built from one kit: a noodle bar, a flat, a police station. Doors that are locked should look locked.
**Cannot be had.** Every building. No game in this list has that either [G].

## 6. Faces and dialogue

**Best: Cyberpunk 2077 for the system, Red Dead Redemption 2 for the performance.**
- *Technique.* Speech animation in ten languages generated largely automatically from audio plus tagged transcripts, still under an animator's control [D, [SIGGRAPH 2020 abstract](https://history.siggraph.org/?p=76962)].
- *Manpower.* 1,200 actors, 700 of them with dialogue, and 500,000 lines [D, [Vulture](https://www.vulture.com/2018/10/the-making-of-rockstar-games-red-dead-redemption-2.html)].

**Here today.** Lips follow the *letters* of the text (`src/game/speech.js:50`), with an open and a round control only (`src/world/humans.js:222`), plus blinking (`src/world/humans.js:281`) and seven talking gestures (`src/game/speech.js:67`). No brows, no smile, no anger. The voice is whatever the browser reads aloud (`src/game/chatter.js:219`, `src/game/radio.js:98`): different on every machine, absent on some, and not linked to the mouth.

**Gap.** The widest of all nineteen.

**Noticed most.** The voice, in the first sentence. A good face cannot rescue it; a good voice forgives a still face.

**Can be had.** Recorded voices for the campaign's lines: the script is short enough for a handful of people. Mouth timing worked out offline from the recording and shipped as small tracks. Eight to twelve face shapes (brows, lids, smile, sneer) for the six story people.
**Cannot be had.** Voiced strangers in the thousands. Synthetic voices are possible, but their licence and the owner's "everything free" rule must be settled first.

## 7. Body animation

**Best: Red Dead Redemption 2.**
- *Technique.* Physics-driven reactions "of both humans and animals", evolved for this game, inside a radically overhauled animation system [D, Phil Hooker via [Wccftech](https://wccftech.com/rockstar-euphoria-evolved-rdr2/)].
- *Data.* 300,000 animations [D, [Vulture](https://www.vulture.com/2018/10/the-making-of-rockstar-games-red-dead-redemption-2.html)]. For scale, Cyberpunk 2077 keeps 3,000 to 4,000 in play under a 40 MB streaming budget and skips people who are hidden, unless within 5 m [D, [GDC 2024 slides](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Tremblay_Charles_Anatomy_of_a.pdf)].

**Here today.** 53 captured clips on a gait ladder with one phase, two clips blended (`src/game/humanMotion.js:175`), feet fitted to the ground (`src/game/humanMotion.js:583`), 30 small habits. A fall is one clip, `fall_back`, whatever hit you from wherever (`src/game/streetPeople.js:150`). A ragdoll is written (`src/game/fall.js:16`) but only runs if the captured people fail to load (`src/main.js:1966`). Hands are one curl value (`src/world/humans.js:218`).

**Gap.** The walking is good. Transitions and reactions are the gap.

**Noticed most.** Somebody hit from the left falling backwards like everybody else.

**Can be had.** Falls and flinches that start from the direction and force of the hit, then hand over to the ragdoll that already exists. More start, stop and turn clips from the free CMU set. Motion matching for the player.
**Cannot be had.** That range of captured acting.

## 8. Crowd and civilian behaviour

**Best: Watch Dogs 2 for reactions, Red Dead Redemption 2 for lives.**
- *Technique and data.* Attractors placed in the world and spawned live, plus a reaction matrix: over 700 hand-written rules on who does what, over 200 for what they say, 200 for how they move, moods that last, chosen by fuzzy logic [A, [AI and Games on Game Developer](https://www.gamedeveloper.com/design/how-spreadsheets-power-civilian-ai-in-watch-dogs-2), describing the developer's [GDC 2017 talk](https://gdcvault.com/play/1024152/Helping-It-All-Emerge-Managing)].
- *Manpower.* "Even the peds have 80-page scripts — each" [D, a Rockstar writer in [Vulture](https://www.vulture.com/2018/10/the-making-of-rockstar-games-red-dead-redemption-2.html)].

**Here today.** People appear at random 22 to 150 m from you and vanish at 200 m (`src/game/crowd.js:21`); no home, job, plan or memory. Within that, real behaviour: they wait for the green man, walk in pairs, scatter from gunfire (`src/game/crowd.js:103`), fight back, stage up to five small scenes (`src/game/streetActs.js:22`), get out and argue after a crash (`src/game/roadRage.js`).

**Gap.** Reactions are respectable. Continuity is absent: turn the corner and the person you hit never was.

**Noticed most.** Seeing the same person twice, doing something that makes sense.

**Can be had.** Forty named regulars with a timetable, simulated as data anywhere and given a body near you; attractors (stalls, benches, crossings) that pull strangers; one table of reactions instead of rules spread over files; memory of what you did, for a day.
**Cannot be had.** A written life for everyone.

## 9. Traffic

**Best: GTA V.**
- *Technique.* Far cars are two headlights moving on the real roads, and turn into models as you approach [A, [Courrèges, part 2](https://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study-part-2/)]. How its drivers decide is not documented in anything I found [G].

**Here today.** Cars follow lanes on the road graph, keep 8 m and 1.2 s (`src/game/traffic.js:2007`), change lane, stop at lights, pull over for sirens (`src/game/traffic.js:1452`), and are spawned around you (`src/game/traffic.js:858`). 36 on High, 14 on Balanced. 220 far cars as lights at night (`src/world/farTraffic.js:39`): the same idea as above.

**Gap.** No destinations, no parking or pulling out, no driver character beyond temper after a crash.

**Noticed most.** Density at a junction, and whether a jam behaves like one.

**Can be had.** Trips with a start and an end, vans that stop to deliver, cars that park in the marked bays, styles of driving. Full tyre physics only when a car is knocked out of its lane.
**Cannot be had.** Hundreds of cars with full physics.

## 10. Police

**Best: GTA V.** [G] No developer source on its police was found.
- *Useful evidence of what players expect.* Cyberpunk 2077 rebuilt its police in 2.0: chases on foot and in vehicles, roadblocks, units by wanted level, patrols, radio chatter [D, [patch notes](https://www.cyberpunk.net/en/news/49060/update-2-0)]. Watch Dogs 2's combat AI has its own [talk](https://gdcvault.com/play/1024209/) (abstract only read).

**Here today.** Nearly that whole list: witnessed crimes (`src/game/policeAi.js:521`), roles, flanks and cover (`src/game/policeAi.js:211`), six men deployed at most (`src/game/policeAi.js:347`), search areas, roadblocks, helicopter, arrest, police on platforms and in shops.

**Gap.** The smallest relative to effort. Weak: cruisers off the road ignore buildings (by the project's own notes; I did not reproduce it), cars do not coordinate a box or cut you off by plan, police do not board trains.

**Noticed most.** Whether losing them feels earned.

**Can be had.** A pursuit planner on the road graph: who follows, who cuts ahead, who closes the exit.
**Cannot be had.** Nothing important. This is within reach.

## 11. Driving feel

**Best: Forza Horizon 5.**
- *Technique.* Suspension rebuilt from scratch and brakes that take hold gradually: more accurate and at the same time easier [D, Mike Brown via [Jalopnik](https://jalopnik.com/forza-horizon-5-will-handle-better-have-a-more-engagin-1847526912)].
- *Data.* Each car measured and recorded [D for sound, [A Sound Effect](https://www.asoundeffect.com/forza-5-game-audio/)].

**Here today.** A proper model at 120 steps a second: slip curves (`src/vehicle/dynamics.js:23`), friction ellipse (`src/vehicle/dynamics.js:356`), four-ray suspension, flats and rain (`src/vehicle/dynamics.js:218`), an assist layer. All cars share one wheelbase and wheel size (`src/vehicle/config.js:1`, `src/vehicle/config.js:5`).

**Gap.** Difference between cars, and what reaches the hands: kerb, seam, manhole, understeer that you hear first.

**Noticed most.** The first corner after changing car.

**Can be had.** Per-car wheelbase, track, wheel radius and drive; a road surface with small bumps fed to suspension, pad and sound together.
**Cannot be had.** Hundreds of licensed, measured cars; not wanted either.

## 12. Damage

**Best: GTA V.** [G] No developer source found.

**Here today.** Your hull dents at the point of contact, up to about 26 dents (`src/game/damage.js:246`), glass clouds, tyres go flat. A car never catches fire: the threshold is set to infinity (`src/game/damage.js:5`). Street furniture breaks properly (`src/world/breakables.js`).

**Gap.** Nothing comes loose, and other people's cars do not dent at all: the denting is called for your car only.

**Noticed most.** A bumper that hangs, a door that flaps, one dead headlight.

**Can be had.** Three to five loose parts a car (bumpers, bonnet, doors, mirrors), lamps that fail one by one, a wheel out of line. The doors are already hinged.
**Cannot be had.** Soft-body wrecks; too costly beside everything else.

## 13. Camera

**Best: Forza Horizon 5 in the car, Red Dead Redemption 2 on foot.** [G]

**Here today.** A considered rig: delayed yaw, sprung bob, capped shake, +4 degrees of lens with speed (`src/game/camera.js:465`), pull-in by building boxes in three steps (`src/game/camera.js:257`), first and third person. The comment says it "clips through the wall for a moment" at the limit (`src/game/camera.js:249`).

**Gap.** Small. The collision tests boxes in steps rather than sweeping a small sphere, so it cannot promise a clean picture.

**Noticed most.** The one time it is inside a wall during a chase.

**Can be had.** All of it: a swept test, and per-object motion blur once motion vectors exist (section 19).

## 14. Combat

**Best: Red Dead Redemption 2** for weight; its reactions are section 7's [D link there]. Tactics: section 10.

**Here today.** Five guns with patterns of recoil, a spread cone, sights (`src/game/weapons.js:37`, `src/game/shooting.js:43`), cover and suppression by police, fist fights with a guard (`src/game/fists.js`), slow motion.

**Gap.** The aiming is sound. What answers the shot is thin: same fall, synthesised gun, little flying off the wall that was hit.

**Noticed most.** Sound and the body's reaction in the first tenth of a second.

**Can be had.** Directional flinches, dust and chips by material, layered gunshots with the room around them (section 17). Most of "weight" is these three.
**Cannot be had.** That variety of captured deaths.

## 15. Missions

**Best: GTA V for set pieces, Red Dead Redemption 2 for joining story and world.**
- *Design.* A chat in camp can lead into a robbery; no visible seam between activity and mission [D, Rob Nelson via [Wccftech](https://wccftech.com/rockstar-talks-about-rdr2-evolved-npcs/)].
- *Manpower.* The main story alone was about 2,000 pages of script [D, [Vulture](https://www.vulture.com/2018/10/the-making-of-rockstar-games-red-dead-redemption-2.html)].

**Here today.** About a dozen campaign jobs as data (`src/game/campaign.js:83`) with one real choice (`src/game/campaign.js:195`), the crew jobs, a guided first job, talking scenes with cuts (`src/game/storyCast.js:9`), remarks that react to your driving. Failing any job but the first starts it again from nothing (`src/game/storyMissions.js:366`).

**Gap.** Variety of situations and staging, not the engine, which is easy to write for.

**Noticed most.** One mission they would tell a friend about.

**Can be had.** Three authored set pieces using what is already unusual here: the train, the army base, the helicopter. Checkpoints in every job.
**Cannot be had.** Sixty hours.

## 16. Persistence

**Best: Red Dead Redemption 2.** The world and its people answer to how you have behaved [D in outline, [Wccftech](https://wccftech.com/rockstar-talks-about-rdr2-evolved-npcs/); that shops and people remember is G].

**Here today.** About 25 separate `localStorage` keys written by different files (`src/game/storyMissions.js:257`, `src/game/garage.js:305`, `src/game/jobs.js:202`), with no version and no single save. Broken things return with the chunk. The last two cars you left stay, until a reload.

**Gap.** Large, and a base for sections 8 and 15.

**Noticed most.** Losing progress. Then: coming back to a shop you robbed and being treated as if nothing had happened.

**Can be had.** One versioned save with a backup and an export; a small diary of events per place and person that fades over days.
**Cannot be had.** Nothing important. This is ordinary work.

## 17. Sound

**Best: Forza Horizon 5 for cars and space, GTA V for a city.**
- *Data.* Cars recorded in motion on airstrips; engine and exhaust are "two parts of a hundred things" per car [D, [A Sound Effect](https://www.asoundeffect.com/forza-5-game-audio/)].
- *Technique.* Rays around and above the player find walls, tunnels and bridges and set the reflections [D, [Dolby](https://professional.dolby.com/en-in/gaming/blog/forza-horizon-5/)]. Cyberpunk 2077 casts a "hedgehog" of rays too [D, [GDC 2024](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Tremblay_Charles_Anatomy_of_a.pdf)].
- *Technique and data.* GTA V: granular engines with separate exhaust, occlusion, reverberation, a mixer that changes by scene, 949 ambience zones and 1,210 rules [D, [GDC 2014 slides](https://gta.com.ua/img/news/sound-of-gta5-gdc2014.pdf)].

**Here today.** Everything is synthesised; the repository has no recording. Engine loops by speed and load (`src/game/engine-samples.js:39`), crowd, trains, weather. Left and right only (`src/game/audio.js:386`), one fixed 190 ms echo for guns (`src/game/audio.js:270`), and the master goes straight out with no limiter (`src/game/audio.js:57`). The project notes say nobody has listened to it.

**Gap.** No place has an acoustic. A tunnel, a lane and an open quay sound alike.

**Noticed most.** Driving under the viaduct and hearing nothing change.

**Can be had.** Rays, three or four reverbs, muffling behind walls, a limiter, a mixer that ducks for speech: days of work, no download to speak of. Free recordings for doors, tyres, guns and city beds. Recording one or two real cars.
**Cannot be had.** A hundred takes per car.

## 18. Streaming

**Best: GTA V.** It streams the whole map with no loading screen and has several versions of the world by distance; a hill district of several square kilometres is one draw of 2,500 triangles [A, [Courrèges, part 2](https://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study-part-2/)]. Cyberpunk 2077 unpacks on workers at the lowest priority, and no frame may wait for it [D, [GDC 2024](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Tremblay_Charles_Anatomy_of_a.pdf)].

**Here today.** 256 m chunks built in slices of 2 ms a frame (`src/core/budgets.js:15`), each a render bundle (`src/world/districtWorld.js:731`), one worker that merges geometry (`src/world/geometryQueue.js:19`), a far city (`src/world/districtWorld.js:440`).

**Gap.** Most of the building still happens on the main thread, in the frame. Desktop loads the texture library as PNG (`src/core/pbrTexture.js:30`): 23.6 MB to fetch, about 138 MB on the card against about 35 MB compressed (`counted` from the headers, formats by calculation).

**Noticed most.** The first load. After that, a hitch at speed.

**Can be had.** Everything needed for a map this size: compressed textures, more of the build in workers, chunks prepared ahead of time.
**Cannot be had.** Gigabytes of unique data.

## 19. Image stability

**Best: Cyberpunk 2077.**
- *Technique.* The effects are noisy on purpose and one temporal pass resolves everything; the difference with and without is "quite amazing" [A, [frame study](https://c0de517e.blogspot.com/2020/12/hallucinations-re-rendering-of.html)].
- Forza Horizon 5 added temporal upscalers a year after release [A, [TweakTown](https://www.tweaktown.com/news/89319/forza-horizon-5-update-adds-dlss-2-0-fsr-improved-ray-tracing-and-more/index.html)].

**Here today.** MSAA on Medium and High, SMAA on High as well. **Balanced, which Auto gives to integrated GPUs (`src/core/quality.js:188`), has neither** (`src/core/quality.js:72`), and neither do Low and Mobile. There are no motion vectors (`src/core/grade.js:265`), so no temporal method can work. When frames are late the picture shrinks to as little as 0.95 megapixels (`src/core/screenPixels.js:14`) and the browser stretches it.

**Gap.** Large, and it hits exactly the laptops most players have.

**Noticed most.** Wires, railings, kerbs and window grids crawling as you drive. This city is made of them.

**Can be had.** Temporal anti-aliasing with upscaling: fewer pixels drawn and a steadier picture. It is real work: see TECHNIQUES.md, section 5. SMAA on Balanced is the stopgap.
**Cannot be had.** Vendor upscalers that need special hardware access.

---

## The ten gaps a player feels most

My ranking, by how soon and how often it is met. A judgement, not a measurement.

1. **Voices**: machine speech, different on each computer (6)
2. **Edges that crawl**, on the default laptop setting most of all (19)
3. **Wet neon streets that do not reflect the neon** (3)
4. **Sound without space** (17)
5. **Light that does not belong to the place**: no bounce, few lamps (1)
6. **People who exist only near you** and forget (8, 16)
7. **Bodies that all fall the same way** (7, 14)
8. **Faces without expression** (6)
9. **Too few memorable missions, and starting over when one fails** (15)
10. **Cars that differ in looks more than in feel, and lose no parts** (11, 12)

Not on the list, because they are already near what can be had: police, the camera, the tyre model, the walking.

## What I could not check
- RDR2's own rendering slides (the server refused the request) and the GDC recordings (abstracts and slides only).
- No developer source found for GTA V's police, traffic decisions, damage or mission design. Those rows rest on general knowledge.
- Nothing was played or listened to for this document. "Noticed most" is judgement.
