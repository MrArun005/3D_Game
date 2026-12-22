# The game on a phone

Rewritten 2026-12-22. Looked at in headless Chromium with touch emulation, at
852 x 393 (3x) and 667 x 375 (2x), landscape, software GL. **Nobody has held it
on a real phone since: frame rate, heat and how the thumbs feel are not known.**

## Where things are

- `src/core/device.js`: `isTouchDevice()` (any touch screen: the overlay and the
  `mobile` preset) and `isHandheld()` (a phone or tablet, not a laptop with a
  touch screen: fewer pixels, compressed textures). `?mobile` / `?desktop`.
- `src/phone/kit.js` is one chunk (JS + CSS) that only a touch screen imports.
  A new thing for phones goes in there, never in `style.css` or a static import.
- `src/game/touch.js`: the buttons. `layoutFor(ctx)` is pure and decides which
  are there and what they say; `mapTouches` turns fingers into the same shape as
  `createInput().read()`; `GEOMETRY` holds every number for the feel.
- `src/phone/phone.css`: sizes and places. Nothing you press is under 44 px, and
  the lower middle stays EMPTY: two lines of subtitles go there.
- `aim.js` help with aiming, `buzz.js` vibration, `words.js` lines without key
  names, `pixels.js` how many pixels.

## Layout (landscape)

```
 [II] [PHONE] [menu]        mission line          [HORN] [CAM]        driving
 [small map = MAP]  stars                    [EXIT] [speed gear]
  health            one radio line                          [FIRE]
                                              [FOCUS]  [DRIFT]
   ( stick )           (subtitles)            [NITRO]  [BRAKE] [ GAS ]

 [II] [PHONE] [menu]        mission line       [WEAPON] [AMMO]        on foot
 [small map = MAP]                                   [GET IN ...]
                                                       [CROUCH]
   ( stick )           (subtitles)               [JUMP]
                                                 [AIM]  [FIRE]
```

- A button is there only while it would do something: EXIT below walking pace,
  the gold one says what it does (GET IN, TAKE THE BAG, SIT DOWN), NITRO, FOCUS,
  BUY, FIRE and AIM only with something in your hands. In the helicopter: UP, DOWN.
- Stick: sideways steers with a curve (half the travel is a third of the lock),
  up and down are gas and brake unless a finger is on a pedal; it follows a thumb
  that goes too far. On foot, push past the ring to run.
- Drag anywhere right of the stick to look, in the car too, and from FIRE and AIM
  without lifting. A slow thumb is finer, a flick goes further, the sights halve
  it; "Look sensitivity" and "Invert" in the pause menu apply on top.
- Aim help: AIM brings the view to an officer, a range board or the clerk within
  9 degrees, then stays on them lightly; a shot bends by at most 4. Never to
  somebody on the street, never through a wall. Mouse and pad get none of it.

## Leaving the app

Another app, the lock button or turning the phone upright: fingers are let go,
the pause menu opens, the sound is held. The screen stays awake while you play.
Android goes full screen and landscape on the first tap; Safari on an iPhone has
neither, nor vibration (add the page to the home screen for full screen).

## Pixels

`renderScale()` keeps the long edge at 3,840 px, wanted on a computer. A handheld
drew 6.8 million pixels on a panel of 3.0. Now 1.8 million, then 1.3, 0.95 and
0.66 if frames stay late (median over 20 ms in two windows of 90 frames). A step
that did not help is taken back. Remembered three days (`hb.px`). `?px=1.3` fixes it.

## Known limits

- Not measured: frame rate, heat, touch feel, iOS Safari, Android Chrome.
- The minimap's own place names are too small to read on a phone and are left out;
  the big map has them.
- No gyro steering, no moving of buttons, no left-handed layout.
- Races against other people cannot pause: leaving the app there loses time.

## Play-test on your phone (8 things)

1. Drive for two minutes holding GAS and steering with the left thumb. Can you
   stay in a lane at 100 km/h? Too sharp or too lazy?
2. Turn hard, then the other way at once. Does the car answer at once?
3. On foot: walk, push past the ring to run, look round with the right thumb.
4. AIM at an officer or the clerk in BAY MART, then FIRE and drag. Does the help
   feel right, too strong, or missing?
5. Anything under the notch, the rounded corners or the home bar?
6. In a chase, lock the phone, wait, unlock. Paused, silent, sound back after Resume?
7. Is the picture sharp enough, and does it stay smooth after ten minutes? If not,
   try `?px=0.95` and tell me both.
8. Phone, big map (tap a street for GPS), pause menu: every tap on the right thing?
