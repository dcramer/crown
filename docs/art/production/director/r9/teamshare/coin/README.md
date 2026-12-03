# Round 9: the Company wears its side as trim

`before-after.png`: main on the left, this change on the right. A packed Company army of 30 (Triflemen and the Arbalest Team the bulk, with Pikeneers, Petardiers and Tallymen) against an Empire army, at 4×, 3× and 1×, by day and at night, then the clash at 1×. Below them, each man's eight idle facings at 6×. Captured with `tools/audit/crowd.mjs` on the real GPU.

## The problem

Every man's doublet was particoloured, half of it the side's cloth, with a sleeve of it too. The Triflemen wore whole slouch hats of it, the crews whole caps and hoods, the Pikeneers a cover over their kettle hats, and the pavise was painted edge to edge. Half of each man was red, at the ramp's lit step, the lightest thing on an ochre and drab body. A packed company was one red mass, and from behind (the pavises and the doublets' backs) it was worst of all.

## What changed (`src/pixel/companiesUnits.ts`)

- **Doublet.** It is the man's own coat now. A sash runs from the shoulder across the breast to a knot at the hip, with its ends hung below the belt. The knot is the 3×3 patch. The mirrored men wear it over the other shoulder. From behind, it crosses the back the other way.
- **Sleeve.** It is a coat of the company's own cloth (madder, ochre or drab), slashed once across to show the side's cloth. The Outriders wear the same arm.
- **Trim value.** The men's trim takes the ramp a step deeper (`TRIM`): its body is the middle step and only its lit edge the third, so it sits under the coats' value and never above them.
- **Triflemen.** They wear felt and sooty-felt slouch hats (the sky lift gives each a pale crown), and the plume is dyed in the side's colour.
- **Pikeneers.** The kettle hat is plain steel or felt. The pennon is three rows deep rather than five.
- **Arbalest Team.** The sallet's crest runs a row deeper. The pavise is sackcloth with a four-wide pale of the side's paint and the coin on it. Before, it was a wall of red.
- **Crews.** The cap has a crown of the side's cloth over a felt brim and a dark band. The hood is drab or madder with a peak of the side's cloth.
- **Tallyman.** His stole is edged in ochre, not ink, so a lighter colour sits beside the red. His hem is ochre: a hem in the side's cloth ran on into the next man's.

The champions (Lairbreaker, Captain Nell), the guns, the horses' caparisons and the buildings are unchanged. The ART-BIBLE's Company team-colour rule now names the sash and its trim, never half a doublet or a whole hat.

## Numbers

**Crowd** (`crowd.mjs --f coin --e crown`; day and night give the same figures):

| | before | after |
|---|---|---|
| team share of the crowd's pixels | 22% | 14% |
| of its lit pixels | 35% | 18% |
| front, share / of lit | 19% / 29% | 12% / 16% |
| side | 19% / 31% | 12% / 17% |
| back | 27% / 44% | 16% / 21% |
| paint in masses shared by two or more men | 27% | 31% |
| largest mass | 4 men | 3 men |

The shared-mass figure rose. The cause is the Triflemen's plumes, which stand out past the hat and touch the next man's hat or sash. At 4× and 1× they read as separate flecks, not a joined field. The lit share halved but did not reach the 8–10% the brief aimed at. Each unit has to hold 10% of its pixels in team colour (teamcheck's bar), and at night the screen grade keeps team paint at full value while it darkens the body (`Renderer.ts`, not mine). So the rest is a lighting question.

**Teamcheck** (worst of the eight seats; share · facings with 3×3 · ΔE day/night): 156 sprites, 0 flagged before and after.

| unit | before | after |
|---|---|---|
| worker (Pikeneers) | 20% · 100% · 41/47 | 11% · 100% · 30/35 |
| melee (Triflemen) | 16% · 88% · 43/40 | 11% · 38% · 34/35 |
| ranged (Arbalest Team) | 18% · 38% · 37/42 | 11% · 100% · 30/27 |
| sapper (Petardiers) | 12% · 88% · 41/47 | 12% · 88% · 30/35 |
| caster (Tallyman) | 18% · 25% · 40/41 | 12% · 25% · 34/38 |
| cavalry | 21% | 13% |
| siege (crew) | 16% | 12% |
| ribald | 19% | 15% |

Every variant man, not just the one teamcheck bakes, holds 10% or more: Triflemen 10.8–11.0%, Arbalest Team 10.8–15.7%, Pikeneers 10.9–11.7%, Outriders 10.2–13.5%, crews 11.1–13.6%.

**Rolecheck** `--f coin`: 0 flagged before and after. `npm test` passes (232 tests).

**Perf** (vale, night, 600 on screen, two runs each, one box shared with other sessions): main 52.1 fps, main-thread work 12.8 ms; this change 52.2 fps, 12.6 ms. Draws were 45–53 in both. The change is art only, with no sim or draw-call change.

## Verdict by eye

- **4×, by day.** The army reads as men in ochre, drab and madder coats under pale felt hats and steel. The red is a sash and its knot, a plume, a crest and a pavise's pale, one set to each man. Before, every man was half red.
- **4×, at night.** It is better, but the red still burns brightest. The grade lifts team paint at night while the coats sink. There is far less of it, and it no longer covers whole backs and pavises.
- **1×.** The army is red-flecked brown, not a red blob.
- **Clash at 1×.** The two seats are still told apart at a glance, red against blue, by day and at night.
