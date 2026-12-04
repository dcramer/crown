# Round 13, recognition: measured (current main, no game code changed)

The user: "the units are not clearly recognizable, which is a strength of other games." This measures how big units
stand on the screen at the zoom a battle opens at, gives later agents a crop set they can make again for any
prototype, and scores the role pairs on the in-game rendering of a crowd. Tools: `tools/audit/recog-size.mjs`,
`tools/audit/recog-crops.mjs`, `tools/audit/rolecheck.mjs --crowd` (usage in `tools/audit/README.md`).

## 1. On-screen size (`sizes.md`, `plate-*.png`)

The battle opens at the renderer's own scale: 4× at 1080p, 5× at 1440p, and 5× at 4K (capped, Renderer.ts). The wheel
zooms from 1× to 5× (CameraRig `minZoom`, `maxZoom`; past 1× it opens the war table), one step at a time; every size
below scales with it (at n×, this height × n ÷ the default). The
oblique camera draws one art pixel to `scale` screen pixels, units and buildings alike. Each unit's drawn cell was
checked against a shot with and without its body: they match to the pixel for every ground unit but two with
effects (the Mountain Gaunt, the Priestess: 8 px of glow), and flyers differ only by the wing beat between shots.

| | 1080p (4×) | 1440p (5×) | 4K (5×) |
|---|---|---|---|
| foot unit (worker, melee, ranged, caster), median height | **88 px, 8.1%** | 110 px, 7.6% | 110 px, **5.1%** |
| melee | 78 px, 7.2% | 100 px, 6.9% | 103 px, 4.8% |
| ranged | 94 px, 8.7% | 123 px, 8.5% | 118 px, 5.4% |
| caster | 100 px, 9.3% | 120 px, 8.3% | 123 px, 5.7% |
| worker | 82 px, 7.6% | 103 px, 7.1% | 103 px, 4.8% |
| cavalry | 112 px, 10.4% | 143 px, 9.9% | 143 px, 6.6% |
| siege | 122 px, 11.3% | 153 px, 10.6% | 153 px, 7.1% |
| hero | 152 px, 14.1% | 190 px, 13.2% | 190 px, 8.8% |
| hall (HQ), median of six | 302 px, 28% | 378 px, 26% | 378 px, 17% |
| barracks / tower | 266 / 242 px | 333 / 303 px | 333 / 303 px |
| gold mine | 264 px, 24% | 330 px, 23% | 330 px, 15% |
| tree | 104 px, 9.6% | 130 px, 9.0% | 130 px, 6.0% |
| HQ ÷ foot unit: height / drawn area | 3.4 / 13 | 3.4 / 12 | 3.4 / 12 |

(Medians over the six peoples, three-quarter on, in whichever idle frame was caught: a height moves by a pixel or so
between runs; ranges and every unit in `sizes.md`.) Smallest foot units at 1080p: the Whisp 52 px, the Rimeling 64,
the sappers 64–76; tallest the Mech Mason 112.

Read against the brief's premise: at the zoom a 1080p battle opens at, a foot soldier stands about 80–100 px, 7–9% of
the screen's height (the brief's references, as text: a Warcraft II footman about 7%, a StarCraft II marine about 4%),
and a hall about 3.4 foot units tall. The coordinator's frames (`recog/crown-horn/battle-1.png`) were shot at about
2×: there the Lionguard's mining camp, 74 art px, stands about 148 px, so every unit in them is half the size a 1080p
player sees (a melee about 40 px, not 80). 4K is the real shortfall: the zoom
caps at 5, so units fall to about 5% of the screen, below 1440p's 7.6%. A player who zooms out with the wheel sees the
coordinator's 2× (4%, then 2% at 4K).

Plates: `plate-1080.png`, `plate-1440.png`, `plate-2160.png`, each the Lionguard's roster (three-quarter on, the
flyers lifted as in play) beside its hall and a bare gold mine, crops of real shots at true 1:1, feet on one line, a
ruler of 1, 2, 5 and 10% of that screen's height. 1440p and 4K draw the same pixels (both 5×); the ruler is the
difference.

## 2. The crop sets (scratch, not the repo)

`recog-crops.mjs` per recog-spec.md: two peoples, ten a side (worker, three melee, two ranged, caster, cavalry, siege,
hero), loose blobs facing every way, sent at each other, shot 0.9 s in (closing) and 1.6 s later (in the melee), HUD
hidden, real GPU, the game's own zoom. Thirteen scenes: crown–horn, wild–rime, well–coin and their reverses, day
and night on the Vale, and crown–horn at night on the Winterfold.

- Baseline for the blind read: `…/scratchpad/r13/recog/baseline/crops/` (120 crops, c0001–c0120, 160 px at 1:1 and
  3× side by side), key in `…/baseline/key.json`, shots in `…/baseline/frames/`. Every people × role × hour × map has
  a crop; 53 Vale day, 53 Vale night, 14 Winterfold night.
- A second draw (seed 2), `…/recog/baseline-s2/`, made to steady the crowd score; usable as a second blind set.
- The same scenes, layouts and draw at the wheel's 3× and 2× (`--zoom 3`, `--zoom 2`), so the reads say where
  recognition breaks: `…/recog/baseline-z3/` and `…/recog/baseline-z2/`, 120 crops each, crop still 160 px (more
  units in it at 2×), zoom in each key.json. Median foot unit in the crops: 88 px at 4×, 63 at 3×, 44 at 2×.

## 3. Roles in a crowd at screen size (`crowd-roles.md`)

artcheck `screenRead`: two units as the screen drew them in the fight, feet on feet, the share of either's pixels
whose rendered colours lie more than ΔE 25 apart (the neighbours, ground and light stand in where one is drawn and
the other isn't), at the closest mirror and pixel. `crowd` is that between units of two roles on one side; `floor`
between two units of one role (melee, ranged). Both sets pooled:

| people | sprite read (mean of 21 pairs) | Vale day crowd / floor | Vale night crowd / floor | pairs within 0.05 of the floor (day / night) |
|---|---|---|---|---|
| crown | 0.77 | 0.64 / 0.51 | 0.62 / 0.51 | 1 / 0 (Winterfold night 0) |
| horn | 0.74 | 0.58 / 0.49 | 0.54 / 0.43 | 2 / 1 (Winterfold night 3) |
| wild | 0.82 | 0.61 / 0.45 | 0.57 / 0.44 | 0 / 2 |
| rime | 0.80 | 0.66 / 0.55 | 0.61 / 0.56 | 2 / **11** |
| well | 0.78 | 0.66 / 0.56 | 0.62 / 0.55 | 0 / 5 (all the Parcival) |
| coin | 0.71 | 0.60 / 0.51 | 0.58 / 0.45 | 0 / 0 |

In a fight every people's roles read 0.10–0.21 closer than their sprites do, and only 0.05–0.16 further apart than
two of one kind: the crowd, not the sprite, sets how far apart they read. Night closes it further for every people;
the Rimeswarm at night is the worst (11 of 21 pairs no further apart than two Rimelings), then the Wellwrought's
Parcival at night, and the Tuskborn's Tusk Rider ~ Hogtillery in every light. The score samples one pixel per art pixel, so it sees clutter and light, not size: at 3× and 2× it comes out the
same within about 0.03 of seed 1 at 4× (`rolecheck --crowd baseline-z3/crowd.json`); how zoom changes recognition is the blind read's
to say. A guide, not a bar: the floor rests on a
few dozen pairs per people and light, so a single pair's mark moves between draws (the people means moved by up to
0.02 by day and 0.04 at night between seed 1 alone and the two pooled).

## Gates

`npm run typecheck`, `npm test` (the art test gains a check that every roster kind has a role and screenRead's ends),
`npm run smoke`. No game code changed.
