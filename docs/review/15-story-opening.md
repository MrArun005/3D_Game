# The story, from the first minute (24 December 2026)

**Why.** Arun: "THERES NO STORY TO PLAY". 24 jobs, six characters and three acts were in the game, but the first job had no person,
no line and no reason in it. A new player saw one small line at the top.

**What.** `first_train` is given by Mika: comes up to the car, a scene that says who and why, lines on the way by phone, waits on the
sand and sends you to the next ring. A job shows its name large when it starts (`hud.showChapter`). `crew_1` has other words for
somebody who has just robbed the same shop. Going back a step in the first job does not repeat its lines.

**Checked.** `test/firstTrain.test.js`, `test/improv.test.js`; in a browser (WebGL, Low, software renderer): opening scene, shop, station,
beach scene, the next ring with Mika beside it. The jump to the shop, the till money and the step to the beach were set by the script.

**Not checked.** The whole job driven by hand, WebGPU, a real graphics card, a phone, Safari, Firefox. Nothing about speed was measured.
No model, texture or sound file was added.
