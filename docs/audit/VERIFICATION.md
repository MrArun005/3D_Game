# Verification log (audit lead)
Checked by the lead at a23e3a4 by reading the code, apart from the cross-check files of the sessions.

| Finding | Verdict | Evidence |
|---|---|---|
| 1-01 old city plan, manifest, library and models kept for ever after a deploy | confirmed | `src/core/assetCache.js:13` one cache name without a version; `:28` a hit is returned without asking the network; `clearAssetCache` has no caller; `public/sw.js` empties only its own cache. Used by `district.js:1596`, `catalogue.js:182,183,404`. New code does arrive (page is network first, bundles are hashed), so a returning player can run new code on old data. Corrects the lead's earlier word to the owner that an old version is unlikely after a refresh |
| 1-03 the city streams round the parked car while you walk | confirmed | `src/main.js:3903-3909`: x and z come from photo mode or `currentVehicle`, never `onFoot` (the lamps five lines above do use `onFoot`) |
| 6-01 nitrous adds about 90 m/s | confirmed (arithmetic) | `src/game/garage.js:334`: 26 m/s2 until the gauge is empty at 0.28 a second = 3.57 s, no limit by speed or power |
| 6-06 a car you hit does not move | confirmed for the shared solver | `src/vehicle/collision.js:198` all of the correction goes to the player; callers still to be checked by session 4 |
| 3-01 the live game has no lift bridge, only a bare road over the river | confirmed by reading; the edge counts are session 3's | `src/main.js:1835` Landmarks is null when HOSTED; `landmarks.js:6` is the only importer of `liftBridge.js`; `spans.js:735-` still says somebody else builds it; the live site is built with `VITE_HOSTED=1` (`pages.yml:34`) |
| 3-05 (part), 3-11 reflections, contact shadows and rain are off for every player | confirmed | `src/main.js:174,400,401` they come on only with `?rain`, `?ssr`, `?ao` in the address |
| 11-01 the preset Auto gives an M2 Air has no anti-aliasing | confirmed by reading | `src/core/quality.js:71-82` balanced: `msaa: false`, `aa: false`, 960 x 573 pixels stretched to the window; `:188` Auto picks it on an integrated GPU, and its comment names the M2 Air |
| 11-12 desktops load the texture library as PNG | partly wrong, sent back | `src/world/catalogue.js:240-275` loads the KTX2 twin on every device, PNG only if that fails. Only the second path, `src/core/pbrTexture.js:29`, is PNG on desktops: 23 files, 6.2 MB by that file's own comment. The saving is that, not 11.8 MB |

## Consequence for fix/find-the-features (864974c)
"Swim in the river" puts the player about 640 m from the car, so 1-03 applies: near buildings and walls there are not loaded. The fix should not be released before 1-03 is.
