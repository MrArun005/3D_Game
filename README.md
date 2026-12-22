# Nightfall Drive: High Pass

[Play in the browser](https://nightfall-drive-high-pass-005.finalpelican64.chatgpt.site/) · [Start at Kesar Pass](https://nightfall-drive-high-pass-005.finalpelican64.chatgpt.site/?pass&fullmap) · [Controls](#controls) · [Run locally](#run-locally)

Drive from Little Tokyo through Halstead Bay, then take the north exit for Kesar Pass. The 6.38 km climb winds through four loops and eight bends, gaining 269 metres on the way to the hill station.

[![The Riva Six on the forest road at the foot of Kesar Pass](docs/kesar-pass.jpg)](https://nightfall-drive-high-pass-005.finalpelican64.chatgpt.site/?pass&fullmap)

## First drive

1. Select **Just drive** for the city or **Kesar Pass** for the mountain. Click or tap to enable sound.
2. Press **W** to pull away. Brake before a bend, then ease back onto the throttle as the road opens up.
3. Stop and press **]** to switch cars. On a phone, open **☰ → CAR**. Your choice is saved in this browser.
4. Press **R** to recover on the road or **[** to travel between the city and the pass.

The six free cars are the Riva Six, Kestrel R, Lumen Touring, Aeron RS, Aeron S8 and Vela GT. The hosted game starts new drivers in the Riva Six.

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate / brake, then reverse | W / S or ↑ / ↓ |
| Steer left / right | A / D or ← / → |
| Handbrake | Space |
| Hold gear / boost when available | Shift |
| Cycle cars while stopped | ] |
| Browse garage / fit, buy or repair selected car | B / N |
| Travel between city and pass / recover | [ / R |
| Cycle cameras / look behind | C / Q |
| Headlights / horn | H / I |
| On foot: the next small natural movement | H |
| Open or close map / phone | Tab / M |
| Music and radio / mute all audio | L / U |
| Enter or exit a vehicle | F |
| Start or abandon a checkpoint run | G |
| Focus / change time of day | Y / T |
| Photo mode / driving camera angles | P / V |

**Phone** — Use landscape orientation. Drag the left stick to steer, press **GAS** or **BRAKE** on the right and tap **DRIFT** for the handbrake. **CAM** changes views. Open **☰** for **CAR**, **PASS**, **RADIO**, lights and horn.

**Gamepad** — Use the left stick to steer and the right stick to look. RT/R2 accelerates and LT/L2 brakes or reverses. A/Cross applies the handbrake, B/Circle changes the camera, X/Square toggles headlights and Y/Triangle enters or exits a vehicle.

**On foot** — Use WASD to move, Shift to sprint, Space to jump or vault and C to crouch. K opens the wardrobe. Shift+K cycles characters.

## Mountain soundtrack

*Above the Pines* starts automatically when driving on Kesar Pass with the radio off. The engine changes with RPM and throttle. Press **L** once to silence the music while keeping the engine audible. Further presses cycle the six radio stations. **U** mutes or restores all game sound. The game synthesizes the score locally using Web Audio.

## Run locally

Use Node.js 22.12 or newer and a browser with hardware acceleration and WebGPU or WebGL 2.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/?fullmap) or [start on the mountain](http://localhost:5173/?pass&fullmap). Run the production build and tests with the following commands.

```sh
npm test
npm run build
npm run preview
```

The preview runs on [localhost:4173](http://localhost:4173/). The production build bakes city geometry for streaming. The hosted edition uses `VITE_HOSTED=1` and excludes optional vendor cars and development avatar fixtures.

The renderer keeps the long edge at 3,840 pixels, giving 3840 × 2160 at 16:9. Frame rates vary by GPU, especially on phones. Use F9 to run the driving benchmark.

## Project notes

- [Engine and world architecture](docs/engineering.md)
- [Third-party credits](THIRD_PARTY.md) and [terrain attribution](public/terrain/NOTICE.md)
- Road sampling and drainage spacing adapt code from [Strada](https://github.com/Leonxlnx/Strada) under its [MIT licence](public/licenses/Strada.txt). The cars and Kesar route are original to this game.
- [Forest textures](public/models/vegetation/forest/NOTICE.md) and [Barlow Condensed font licence](public/fonts/OFL.txt)
