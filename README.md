<div align="center">

# Nightfall Drive

**A free open-world crime and driving game that runs in your browser. Nothing to install.**

[![Play now](https://img.shields.io/badge/PLAY_NOW-in_your_browser-ffc233?style=for-the-badge&labelColor=0b0d14)](https://mrarun005.github.io/nightfall-drive/)

[![Deploy](https://github.com/MrArun005/nightfall-drive/actions/workflows/pages.yml/badge.svg)](https://github.com/MrArun005/nightfall-drive/actions/workflows/pages.yml)
[![three.js r185](https://img.shields.io/badge/three.js-r185-black?logo=threedotjs)](https://threejs.org/)
[![WebGPU and WebGL 2](https://img.shields.io/badge/WebGPU-%2B_WebGL_2-005a9c)](docs/engineering.md)
[![Code: MIT](https://img.shields.io/badge/code-MIT-green)](LICENSE)

<a href="https://mrarun005.github.io/nightfall-drive/"><img src="docs/media/gameplay.webp" width="100%" alt="Driving a red Riva Six into the sunset in Little Tokyo, a backflip on a bicycle, Mika giving you a job, and a swim in the river"></a>

### Scan to play

<a href="https://mrarun005.github.io/nightfall-drive/"><img src="docs/media/play-qr.png" width="200" alt="QR code that opens the game at mrarun005.github.io/nightfall-drive"></a>

Point your phone's camera at the code, open the link and turn the phone sideways.

</div>

## What you can do

- **Drive** nine cars, from a V8 coupe to a pickup, or take a bicycle.
- **Follow the story.** Mika's crew needs a driver. It starts with one shop and one till, and ends at an army base.
- **Get out and walk.** Rob a shop, ride the train or the metro to the beach, or pick a fight.
- **Bump into someone** and they get out, look at the dent and tell you what they think of you.
- **Lose the police.** They search where they last saw you, come in through shop doors and send a helicopter.
- **Climb Kesar Pass**, 6.38 km of mountain road: [start on the mountain](https://mrarun005.github.io/nightfall-drive/?pass&fullmap).

| | |
| --- | --- |
| ![Mika, who runs the crew, giving you the first job](docs/media/story.jpg) | ![Lit shops in Little Tokyo at night](docs/media/night.jpg) |
| **The story**: Mika has a job for you | **Little Tokyo** after dark |
| ![Standing beside the car on foot](docs/media/on-foot.jpg) | ![The forest road up to Kesar Pass](docs/media/mountain.jpg) |
| **On foot** in the city | **Kesar Pass**, up in the mountains |
| ![Riding a bicycle past a parked car](docs/media/bicycle.jpg) | ![The touch controls on a phone](docs/media/phone.jpg) |
| **Bicycles** you can ride away | **On a phone**, with touch controls |

## How to play

1. [Open the game](https://mrarun005.github.io/nightfall-drive/) and press any key, click or tap.
2. Hold **W** to drive. **F** gets you in and out of a car.
3. Follow the gold **S** on the map to start the story, or ignore it and just drive.

### Controls

| In the car | Key | On foot | Key |
| --- | --- | --- | --- |
| Accelerate / brake, reverse | W / S | Move | W A S D |
| Steer | A / D | Run | Shift |
| Handbrake | Space | Jump or climb over | Space |
| Get out | F | Get in, use, take | F |
| Change camera / look behind | C / Q | Punch or fire / aim or block | Left / right mouse |
| Lights / horn | H / I | Fists / weapons | 0 / 1 to 6 |
| Radio | L | Crouch | C |
| Back on the road | R | Reload | X |
| Change car, stopped | ] | Phone | M |

**Everywhere:** Tab map, M phone, Y slow motion, T time of day, P photo mode, U mute.

**Phone:** hold it sideways. Stick on the left, **GAS** and **REVERSE** on the right.
**Gamepad:** plug it in. The left stick steers and the triggers accelerate and brake.

## If something goes wrong

- **Black screen, or stuck while loading:** try [the WebGL version](https://mrarun005.github.io/nightfall-drive/?webgl).
- **Slow:** pick a lower quality in the pause menu, and check that hardware acceleration is on in your browser.
- **Still stuck?** [Report it](https://github.com/MrArun005/nightfall-drive/issues/new/choose) and say which device and browser you use.

## Run it yourself

You need Node.js 22.12 or newer.

```sh
git clone https://github.com/MrArun005/nightfall-drive.git
cd nightfall-drive
npm ci
npm run dev
```

Then open [localhost:5173](http://localhost:5173/). `npm test` runs the tests and `npm run build` makes the production build. Every push to `main` goes live on GitHub Pages.

## How it is made

It is built with [three.js](https://threejs.org/) on WebGPU, with WebGL 2 as the fallback. The city, the cars, the shops and most of the sound are made in code.

| Read | About |
| --- | --- |
| [Engineering](docs/engineering.md) | the engine and the world |
| [Story](docs/STORY.md) | the cast, the jobs and how to add one |
| [People](docs/PEOPLE.md) | how people on the street behave |
| [Phones](docs/MOBILE.md) | touch controls and speed |
| [Vision](docs/VISION.md) | where the game is going |

Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence and credits

The code is under the [MIT licence](LICENSE). Models, motion data and textures by others keep their own licences, and some files in this repository may not be reused: check [THIRD_PARTY.md](THIRD_PARTY.md) before you copy any. See also the [terrain](public/terrain/NOTICE.md) and [forest texture](public/models/vegetation/forest/NOTICE.md) notices and the [Barlow Condensed font licence](public/fonts/OFL.txt). Road sampling and drainage spacing adapt code from [Strada](https://github.com/Leonxlnx/Strada) ([MIT](public/licenses/Strada.txt)).

If you like the game, a star helps other people find it.
