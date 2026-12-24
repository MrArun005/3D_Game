# 13: two models the code named and nobody has

Finding 3-28. Base: batch 1, b0072b8.

**What a player got.** On the public edition: nothing wrong. It builds none of `landmarks.js` (`main.js:1850`), so
`modular_urban_apartments_facade.glb` was never asked for. Seen in the browser: 338 requests at boot and at six places,
one without an answer, `/offline.json`, which `npm run build` writes and this trial build did not.
On an ordinary build the game asked for it within 450 m, got no answer, wrote a line to the console and left the lot as it is.

**The lot.** Block 226 (1103, 1291) on the full map, block 244 (1754, 1349) on the compact one. The plan has no building
on either: they are fenced open ground, before and after. No building was added.

**Changed**
- `landmarks.js`: the entry is out. The code that puts such a kit together stays; an entry comes back with its file.
- `treeModels.js`: if the poplar's model failed to load, the game asked for `tree_poplar.glb`, which does not exist either. It no longer does.
- `tools/inspect.mjs`: a missing file from that folder is a fault again; it had an exception.
- `kitBuildings.js`: its list is exported for the test. Nothing else.

**Test.** `test/modelFiles.test.js`: every model named in the source, put together from a list, or in the catalogue is held
by git. A file on one computer does not count. It fails on b0072b8, naming both. Textures and models only behind a
switch (`?metro`) are held to the same rule; whether they ship in the public build is a different question.

**Seen** (WebGL, Low, software renderer): `13-missing-landmark.jpg`, before and after, the same picture on both maps.
On the ordinary build the unanswered request is gone. Not looked at: WebGPU, a real graphics card, phones.
