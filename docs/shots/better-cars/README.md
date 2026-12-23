# Before (left) and after (right), 2026-12-23

Built public edition, Low, WebGL in software, 26 cars, the same spot and hour. `trees-day` (before above, after below) and `cabin-night-studio` are from tools/car-studio.mjs. fps was not measured.

| view | draws before | after | triangles before | after |
|---|---|---|---|---|
| traffic-front-day | 685 | 680 | 2.83M | 2.82M |
| traffic-rear-day | 628 | 628 | 2.47M | 2.46M |
| own-front-dusk | 713 | 708 | 2.78M | 2.78M |
| own-rear-dusk | 623 | 618 | 2.41M | 2.40M |
| own-beam-night | 772 | 767 | 2.96M | 2.96M |
| traffic-rear-night | 642 | 642 | 2.47M | 2.46M |

Triangles of one car, before -> after (near / mid):

saloon 10492/2708 -> 10266/2704, hatch 10092/2274 -> 9654/2270, estate 10862/2570 -> 10380/2566, suv 10702/3110 -> 10510/3106, van 11634/3078 -> 11328/3014, taxi 10516/2732 -> 10290/2728, police 10540/2760 -> 10314/2756. RIVA SIX 37214 -> 36414.

The three dusk and night pictures of your own car and `traffic-rear-night` were taken again after the headlamps were
turned down, on a build that also has the new shops (main 50616c4), so their right half shows both. That build counts
705 / 618 / 767 / 642 draws and 2.81M / 2.38M / 2.94M / 2.45M triangles in the same order (own front dusk, own rear
dusk, own beam night, traffic rear night). The table above is the cars and trees alone; the lamps add no draw or triangle.
