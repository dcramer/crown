# Night as a mood, not a blackout (2026-12-10)

The user found the game "visually awkward, not obvious its competitive to something like AOE2". The coordinator's read:
at 8:17 the screen went blue-black and the land outside the torchlight was murk. AoE2 never hides the board.

The land's night value went from about 0.7 to about 0.85 of the day's, with a higher floor. It now keeps two thirds of
each material's own hue (it kept under half), under a gentler blue (`Renderer.ts`, `moonLand`). Lamps, team colour, units,
highlights and the snow and pale-ground rules are unchanged. Meadow, road, dirt and forest stay apart by night, and the
cool cast and lamp pools still say night. Per map, at 4×: day, then night on main, then night now.

| Plate | What |
|---|---|
| [night-vale.png](night-vale.png) | The Sundered Vale: the meadow green and the dirt brown, not one slate |
| [night-winter.png](night-winter.png) | The Winterfold: snow kept its moonlit look (pale ground was near its day value already) |
| [night-waste.png](night-waste.png) | The Cinderwaste: sand reads as sand, not a navy sheet |

Perf (perf-scene --night, 600 on screen, 2 runs each, alternated, load 4–5): 865 against 857 fps, GPU 0.5 ms both.
