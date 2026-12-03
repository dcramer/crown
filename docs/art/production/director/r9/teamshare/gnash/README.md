# Round 9, team share pass 2: the Gnash

`before-after.png` has three columns: main a235637 before round 9, pass 1 (4d1c7d4, in `../gnash-pass1/`) and this pass. Each shows a packed Gnash army of 30 against the Empire at 4×, 3× and 1×, by day and at night, then the 1× clash. The Conscript's and Rocket Shoulder's idle facings are at the bottom. Everything was captured with `tools/audit/crowd.mjs` on the real GPU.

## What changed (`src/pixel/gnash/folk.ts`, `kit.ts`)

- **Dye.** Dyed cloth uses `DYE`, the team ramp without its darkest and lightest steps, at a step below the fur's lighting. No trim is now the lightest thing on a man. The light end of every band, keg, sack and streamer comes down from `TEAM[4]` to `TEAM[3]`.
- **Conscript's shield.** The face is rawhide and the rim is dyed, with a bronze boss. It was a red face.
- **Hand.** The hood is soot cloth with a dyed tip and hem, and her team colour is now a stole down the front and back. The hood was solid red.
- **Sabotusk.** The loincloth is leather. His team colour is now his keg's band and the rest of his trim.
- **Tabard and cape.** The strip is a touch narrower. The cape's edge in profile is wider, so the Conscript keeps his 10% now that his shield is rawhide.
- **Rocket Shoulder.** No change since pass 1: a bronze tube with one red band at the tail, and a fur and leather body with a dyed loincloth.

## Numbers

Teamcheck columns: the share at the worst of the eight seats · facings with a solid 3×3 · ΔE by day/night.

| unit | a235637 | pass 1 | pass 2 |
|---|---|---|---|
| Drudge | 18% | 11% | 11% · 100% · 29/23 |
| Conscript | 19% | 12% | 12% · 100% · 40/40 |
| Rocket Shoulder | 18% | 12% | 12% · 100% · 43/34 |
| Sabotusk | 26% | 18% | 14% · 25% · 31/24 |
| Hand | 22% | 22% | 14% · 100% · 26/24 |
| Ruk / Borrowed | 14 / 19% | 11 / 16% | 11 / 16% |

Teamcheck flags 0 of 156 sprites. Rolecheck `--f horn` flags 0, and `npm test` passes, art included.

Crowd (`crowd.mjs`, the army of 30, head-on, in profile and from behind):

| | a235637 | pass 1 | pass 2 |
|---|---|---|---|
| team share of the crowd | 19% | 13% | 11% |
| of its lit pixels | 23% | 16% | 12% |
| lit share: front · side · back | 23 · 28 · 19 | 20 · 19 · 10 | 15 · 13 · 7 |
| team paint shared by two or more men | 25% | 18% | 12% |

The target was about 8%, and it isn't reachable with teamcheck as it stands. Every foot unit needs at least 10% team colour at its worst seat, so a crowd of them can't come in under 10% by area. Darkening the dye further (`v − 0.14`) brought the lit share to 9%, but the teal and emerald seats then failed night ΔE, so that was dropped. The bar was not loosened.

Perf, night, 600 on screen, horn v crown, two runs each: main 58.9 fps and 10.3 ms of work; mine 58.5 fps and 10.0 ms. Draws went from 46 to 47. These are the same within noise; the change is only at bake time.

## By eye

- At 4× and 3×, the army reads as grey fur, tan hide and bronze. The red sits in rims, strips, bands and the Rocket Shoulders' loincloths, and no longer runs as one slab from man to man.
- At night the red is the brightest thing in the crowd. The night grade keeps team paint at full value, which belongs to the lighting owner.
- At 1× in the clash, the two seats still read apart by day and at night.
- Still open: the Rocket Shoulder's dyed loincloth is now the largest red in the crowd. Taking it to leather would leave him under 10%.
