# Round 9: the Council's red mass

`before-after.png`: main (09ff654) on the left, this change on the right. A packed Council army of 30 (Mech Masons and Lobbers, with a few Ingeneers, Beadles and Parishields) fights a Crown army. It is shown at 4×, 3× and 1×, by day and at night, with the clash at 1× and each crowd unit's idle front, profile and back at 4× below. Captured with `tools/audit/crowd.mjs --f well --e crown` on the real GPU.

## What was wrong

A wrought's lid was enamelled whole, top face and all, in the team ramp's two lightest steps. So were its pauldrons, cap and all, and its thighs. The side's colour was the lightest thing on every wrought. In a packed line, one man's lid ran on into the thighs of the man behind, and his pauldrons into his neighbour's. The Ingeneer was dyed from cap to sleeves. The Beadle's whole shell was enamel, brightest at its crown.

## What changed (`src/pixel/councilUnits.ts`, `councilKit.ts`, `wellUnits.ts`)

- **Every wrought (the `bot` builder).** The lid's top is pale dressed stone, with an enamelled lip two rows deep under it. The pauldrons are stone with pale caps, and their faces are enamelled under the caps; they are drawn over the arm's root. The thighs are verdigris. The chest plate is bigger, and the profile now has a plate of its own on the flank, behind the arm, where it had a 1 px strip. The back plate is repeated. The Colossus keeps its bronze body and its enamelled pauldrons.
- **Enamel value.** The kit's `plate` and `ENAMEL` no longer use the ramp's lightest step (`TEAM[4]`). Enamel is `TEAM[3]`, shaded to `TEAM[2]` down its right edge and at its foot. It cannot go darker: `TEAM[2]` on its own sat within ΔE 15–18 of verdigris for the teal seat, and teamcheck flagged five units when I tried it.
- **Mech Mason.** Chest plate 8×6 (was 6×5).
- **Lobber.** Plate 8×5. An enamel ring round the mortar between its verdigris bands, head-on and in profile. Its flank was too shallow for a plate that holds a patch.
- **Parcival, Ashlar's suit.** `greaves`: their thighs keep a plate of enamel, in the ramp's middle. These are big lone wrought, never packed in a line. The Parcival's plating grooves no longer cut through its plate. Its plate is 8×6.
- **Parishield.** A flank plate in profile.
- **Ingeneer.** His tunic and sleeves are grey cloth. The cap is his mark.
- **Beadle.** The shell is patinated bronze above and enamel below, in a skirt three rows deep. The verdigris band moved down a row.

The ART-BIBLE's Council team-colour line now names the lip, the pauldron faces and the flank plate, and says enamel is the ramp's middle and is never the lightest thing on a wrought.

## Numbers

**Crowd** (`crowd.mjs`, seat 1 red; by day and at night the numbers agree within 1 point):

| | before | after |
|---|---|---|
| team share | 15% | 13% |
| of lit pixels | 24% (front 24, side 23, back 26) | 15% (front 14, side 16, back 15) |
| team paint in masses shared by two or more men | 38% | 22–23% |
| per unit share: melee / ranged / worker / sapper / caster | 11 / 14 / 25 / 17 / 12% | 10 / 13 / 14 / 15 / 11% |

**Teamcheck, worst of 8 seats** (share · facings with a 3×3 · ΔE day/night): 156 sprites checked, 0 flagged before and after.

| unit | before | after |
|---|---|---|
| Ingeneer (worker) | 22% · 100% · 34/28 | 12% · 88% · 34/28 |
| Mech Mason (melee) | 11% · 100% · 40/36 | 10% · 100% · 32/36 |
| Lobber (ranged) | 14% · 88% · 37/41 | 13% · 100% · 32/34 |
| Parcival (siege) | 11% · 25% · 32/36 | 11% · 100% · 32/36 |
| Parishield (caster) | 12% · 25% · 37/36 | 11% · 100% · 40/36 |
| Beadle (sapper) | 17% · 88% · 40/36 | 15% · 88% · 40/36 |
| Ashlar (councillor) | 13% · 100% · 32/38 | 10% · 100% · 32/36 |

The Mangoose, Torcher and Humming Kite are unchanged except where they share `ENAMEL`: the top step is gone from their enamel too. The Mason (10.4% by my own count) and Ashlar (10.3%) are close to the bar.

**Rolecheck `--f well`:** 0 flagged (45 unit pairs, 91 building pairs). `tests/art.test.ts` passes.

## Verdict by eye

- **4× and 3×, by day.** The army now reads as wrought: pale stone lids and pauldron caps over deep red plates, with grey stone legs, where it was orange-red shoulders, lids and thighs. Each man has a light top edge that parts him from the man behind.
- **Profile.** The pauldron's enamel face sits just over the flank plate. Side on, a wrought still shows a red "K" down its middle. It is a separate shape per man, not a run-on mass.
- **1×.** The army is red-flecked grey, not a red smear.
- **Night.** Team colour holds its saturation through the grade, so the deep red plates still carry the side. The army is about as red as before, but in blocks within each man.
- **Clash.** The Council's red and the Crown's blue read apart at a glance at 1×, by day and at night.
- **Short of the goal.** Lit share is 15%, not 8–10%. Each unit must keep at least 10% area in its worst seat, and the teal seat rules out enamel darker than `TEAM[3]`, so most of the team paint stays above L* 30 in red. Going lower would mean a paler stone body, a change to the Council's look that this round did not make.
