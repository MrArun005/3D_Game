# Measure the game on your own Mac and iPhone

One page, one button. It loads the game, shows eight fixed scenes by itself, and prints a report. Nothing is sent to
the internet. Your saved game is put aside while it measures and put back afterwards.

## 1. Once: get it ready on the Mac

1. Install Node.js from https://nodejs.org (the "LTS" button). It is free, no account. Skip this if you have it.
2. Open **Terminal** (Cmd+Space, type Terminal, Enter), paste this line and press Enter:

   `mkdir -p ~/nightfall-bench && curl -fL https://github.com/MrArun005/nightfall-drive/archive/refs/heads/audit/13-hardware-suite.tar.gz | tar xz --strip-components 1 -C ~/nightfall-bench && bash ~/nightfall-bench/docs/audit/13-hardware-suite/start.command`

   It downloads the game (about 390 MB) into the folder `nightfall-bench` in your home folder, and starts.
3. Next time, only: `bash ~/nightfall-bench/docs/audit/13-hardware-suite/start.command`
4. It builds the game (a minute or two the first time), then opens the page. Leave the black window open.

## 2. On the Mac

Before you start:
- charger in; Low Power Mode off (System Settings, Battery)
- close other programs and tabs, above all video calls and video
- let the Mac cool for ten minutes if it was busy
- make the browser window large, keep it in front, and do not touch anything until the report appears

Then:
1. Open **Chrome** at `http://localhost:8813/` and press **Quick** (about 4 minutes).
2. When the report is there it is already saved, in `docs/audit/13-hardware-suite/results/`.
3. Do the same in **Safari**, at the same address.
4. When you have half an hour: Chrome, "Longer runs", **Full**. It contains the ten minutes of heat.
   "One hour of heat" is optional.

## 3. On the iPhone

Before you start: Low Power Mode **off** (Settings, Battery). Auto-Lock on **Never** (Settings, Display & Brightness;
set it back afterwards). Close other apps. Battery above half, not charging: charging warms the phone. No thick case.

1. The phone must be on the same Wi-Fi as the Mac.
2. The black window shows an address such as `https://192.168.1.20:8814/`. Type it in Safari on the phone,
   with the **s** in https.
3. If the Mac asks whether "node" may accept connections: Allow.
4. Safari warns that the connection is not private. That is expected: the certificate was made by your own Mac a moment
   ago, and nobody else vouches for it. Check that the address is the one in the black window, then: Show Details,
   "visit this website", and confirm. Do this only for your own Mac's address.
5. Turn the phone on its side and press **Quick**.
6. If Safari closes the page ("a problem repeatedly occurred"), open the same address again. It goes on where it stopped,
   and the report says where it happened. That is a result too, not a mistake of yours.
7. The report is saved on the Mac by itself. If not: **Send …** or **Copy** on the phone.
8. Afterwards: set Auto-Lock back, and see "Take the trust back from the phone" in [README.md](README.md). Each start of
   the black window makes a new certificate, so Safari asks again then.

Why https: a browser only allows WebGPU, the fast way to the graphics chip, on https addresses and on the computer
itself. Over plain http the phone falls back to WebGL and you measure something else. The report says which one it was.

## 4. Send the result back

Send the files from `docs/audit/13-hardware-suite/results/` (one a run, about 0.1 to 3 MB), or press **Copy** and paste
the text into the chat. They hold the browser's name, the screen size and the numbers; no name, no address, no save game.
Say which Mac or iPhone it was: the browser does not tell.

## 5. Compare two settings

Open "Compare two settings". Leave A empty, choose something for B (`nopost`, `haze`, `quality=medium`, `px=1.5` for
1.5 million pixels) and press the button. It runs A, B, B, A so that a warming machine does not favour one side.
`haze` is the fog that is in the game today. To compare all the kinds of haze, see the next section.

Two results of the same machine, before and after a change, in Terminal:
`node docs/audit/13-hardware-suite/tools/compare.mjs before.json after.json`
It says which scenes got slower than the noise allows. It refuses to compare a Mac with a phone, or Chrome with Safari.

## 6. Compare the kinds of haze

This measures a test build with every haze option of audit 12 in it. Your own game is not changed. In Terminal, one line:

`mkdir -p ~/nightfall-bench && curl -fL https://github.com/MrArun005/nightfall-drive/archive/refs/heads/audit/13-hardware-suite.tar.gz | tar xz --strip-components 1 -C ~/nightfall-bench && bash ~/nightfall-bench/docs/audit/13-hardware-suite/start.command haze`

It downloads about 390 MB, builds (a minute or two the first time) and opens the page. If the benchmark is already open in
another window, press Ctrl+C there first. Prepare the Mac and the phone as in sections 2 and 3.

1. **Mac, Chrome:** press **Compare the haze options** (about 20 minutes: today, `?haze`, height fog, light volume, the
   recommended mix). Do not touch anything until the report appears.
2. **iPhone, Safari:** the https address from the black window, phone on its side, the same button. The phone gets warm;
   that is taken into account, but let it cool before anything else.
3. **When you have an hour:** Mac, "Longer runs", **All 14 options**.

Each option starts the game afresh and shows the same scenes, a harbour and a mountain view among them, once on the way
there and once on the way back. "As it is today" is measured again in between, so that a warming machine favours no option.
The first table is the answer: how many milliseconds more each option takes in each scene. "~" means no clear difference.
An option that did not really switch on is not given a number: the report says "not measured" and why.

Next time, without the download: `bash ~/nightfall-bench/docs/audit/13-hardware-suite/start.command haze`

## 7. What only you can judge

Play five minutes on each machine, on the same day as the measurement, and answer each line in a few words.

- [ ] **Stutter.** Drive fast down a long street. Do you feel hitches? Where: turning, entering new streets, at night?
- [ ] **Tearing.** Turn the view quickly. Does the picture ever split into an upper and a lower half?
- [ ] **Delay.** Does the car answer at once, or a moment late?
- [ ] **Touch (iPhone).** Drive, look, brake and fire with both thumbs. Does any button miss, stick, or sit under a thumb?
- [ ] **Heat.** After ten minutes: cool, warm, or too hot to hold comfortably? Did the screen dim by itself?
- [ ] **Battery (iPhone).** Percentage before and after ten minutes.
- [ ] **Sound.** Any crackle, gap or delay, above all while new streets load? Is anything far too loud?
- [ ] **Things popping in.** Do buildings, people or shadows appear while you look at them?
- [ ] **Sharpness.** Did the picture become softer while playing? (The game shrinks it when frames come late.)
- [ ] **Coming back.** Switch to another app and return. Does the game go on?

## If it does not work

- **"Port 8813 is taken"**: it is already running in another window. Use that one, or close it.
- **"No browser could be opened"**: open Chrome or Safari yourself and type `http://localhost:8813/`.
- **The phone cannot reach the address**: same Wi-Fi? Guest networks often keep devices apart. Turn off a VPN on either.
- **The report says WebGL on the phone**: was it https? On older iOS versions WebGPU does not exist; then WebGL is right.
- **"30 times a second"**: Low Power Mode is on.
- **Old build**: run `bash docs/audit/13-hardware-suite/start.command --rebuild` after the game changed.
