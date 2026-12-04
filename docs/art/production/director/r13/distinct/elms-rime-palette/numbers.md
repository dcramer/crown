# Palette split: the numbers

Made by tools/audit/palette-split.mjs. Overlap: the share of one army's non-ink pixels in hue (30°) × chroma × lightness cells the other fills with at least 0.5% of its own.

## As drawn (1×, real grade, team paint and ink left out)

| variant | scene | wild in rime's cells | rime in wild's | intersection | wild L* (C*) | rime L* (C*) | ground L* | wild sinks | rime sinks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| now | vale-day | 75% | 51% | 46% | 46.1 (6.2) | 39.9 (10.6) | 33.2, 33.1 | 20% | 21% |
| now | vale-night | 61% | 59% | 28% | 48.8 (8.5) | 45.7 (19.4) | 27.2, 27.1 | 23% | 36% |
| now | vale-meld | 82% | 84% | 48% | 45.7 (16.4) | 34.6 (16.6) | 27.2, 27.1 | 18% | 29% |
| now | winter-night | 72% | 36% | 39% | 39.3 (6.6) | 34.3 (15.6) | 52, 50.7 | 22% | 21% |
| A | vale-day | 53% | 35% | 22% | 49.4 (9.6) | 34.3 (8.3) | 33.2, 33.1 | 23% | 27% |
| A | vale-night | 46% | 21% | 19% | 51.8 (9.2) | 40.5 (14) | 27.2, 27.1 | 16% | 31% |
| A | vale-meld | 62% | 29% | 29% | 47.6 (3.5) | 29.8 (13.3) | 27.2, 27.1 | 25% | 25% |
| A | winter-night | 57% | 57% | 31% | 42.6 (7.5) | 30.7 (9.8) | 52, 50.7 | 27% | 18% |
| B | vale-day | 53% | 30% | 20% | 43.8 (8.6) | 41.6 (10.6) | 33.2, 33.1 | 20% | 21% |
| B | vale-night | 42% | 19% | 17% | 48 (7.9) | 45.7 (19.4) | 27.2, 27.1 | 22% | 36% |
| B | vale-meld | 77% | 73% | 42% | 46.4 (15.6) | 34.4 (16.6) | 27.2, 27.1 | 19% | 30% |
| B | winter-night | 59% | 35% | 29% | 39.1 (6.2) | 34.3 (15.5) | 52, 50.7 | 20% | 21% |
| C | vale-day | 72% | 36% | 35% | 46.1 (6.4) | 41.5 (9.9) | 33.2, 33.1 | 20% | 21% |
| C | vale-night | 73% | 50% | 34% | 48.8 (8.5) | 49.3 (15.1) | 27.2, 27.1 | 23% | 25% |
| C | vale-meld | 48% | 49% | 22% | 45.8 (16.4) | 46.2 (13.9) | 27.2, 27.1 | 18% | 21% |
| C | winter-night | 81% | 50% | 39% | 38.5 (6.4) | 45.9 (14.6) | 52, 50.7 | 22% | 31% |

## Team colour, before the grade

Each unit's body colours of 3% or more against each seat's paint, ungraded: the nearest (CIELAB ΔE76). teamcheck judges the same graded with a bar of 20, and today's art passes it, so today's numbers are the baseline: what matters is a seat a proposal brings nearer.

| variant | people | seats under 20, ungraded | brought nearer than today |
| --- | --- | --- | --- |
| now | wild | blue 14.5, lemon 19.9, emerald 13.5, violet 16.8, teal 16.9, cb lime 10.5, cb violet 19.4, cb rose 15.1 | (today) |
| now | rime | blue 16.7, violet 4.6, teal 15.2, cb violet 11.9, cb rose 12.2, cb wine 16.6 | (today) |
| A | wild | lemon 19.9, emerald 13.5, teal 18.6, cb lime 10.5, cb rose 16.5 | none |
| A | rime | violet 4.6, teal 15.8, cb violet 11.9, cb rose 12.2, cb wine 16.6 | none |
| B | wild | blue 14.5, lemon 19.9, emerald 13.5, violet 16.8, teal 18.6, cb lime 10.5, cb violet 19.4, cb rose 15.1 | none |
| B | rime | blue 16.7, violet 4.6, teal 15.2, cb violet 11.9, cb rose 12.2, cb wine 16.6 | none |
| C | wild | blue 14.5, lemon 19.9, emerald 13.5, violet 16.8, teal 16.9, cb lime 10.5, cb violet 19.4, cb rose 15.1 | none |
| C | rime | teal 11, cb cyan 18.2 | teal 15.2 → 11 (hand `#334147`), cb cyan 21.9 → 18.2 (hild `#596f7c`) |

## Sprite colours by variant

### Today (main)

Sprite colours (idle frames, every facing, before the grade): wild in rime's cells 54%, rime in wild's 28%.

**wild**: L* 43.2 (30.1–66.4), C* 5.7 (3.2–10.5)

- top 8 by area: `#787470` 6% elms/beasts.ts:HIDE[4]; `#c8c2c8` 4% elms/kit.ts:ASH[4]; `#a6a2ac` 3% elms/kit.ts:ASH[3]; `#5e5c5e` 3% elms/beasts.ts:HIDE[3]; `#d0d0d0` 3% (derived, #d0d0d0); `#807e8a` 3% elms/kit.ts:ASH[2]; `#48474c` 2% elms/beasts.ts:HIDE[2]; `#34343a` 2% elms/beasts.ts:HIDE[1]
- in the other's cells, worst: `#c8c2c8` 4.3% elms/kit.ts:ASH[4]; `#a6a2ac` 3.5% elms/kit.ts:ASH[3]; `#5e5c5e` 3.1% elms/beasts.ts:HIDE[3]; `#d0d0d0` 2.6% (derived, #d0d0d0); `#807e8a` 2.6% elms/kit.ts:ASH[2]; `#48474c` 2.3% elms/beasts.ts:HIDE[2]; `#34343a` 2.1% elms/beasts.ts:HIDE[1]; `#5c5a66` 1.8% elms/kit.ts:ASH[1]

**rime**: L* 34 (23.4–56.6), C* 9.3 (6.1–16.7)

- top 8 by area: `#2a2633` 9% rimeUnits.ts:HIDE[1]; `#3a3846` 8% rimeUnits.ts:BONEW_HAND[2]; `#544c66` 7% rimeUnits.ts:HIDE[3]; `#6e6884` 7% rimeUnits.ts:HIDE[4]; `#3d3749` 4% rimeUnits.ts:HIDE[2]; `#d0d0d0` 4% (derived, #d0d0d0); `#30233c` 4% rimeUnits.ts:BONEW_HAND[1]; `#2a2834` 3% rimeUnits.ts:DEAD_HAND[2]
- in the other's cells, worst: `#d0d0d0` 4.3% (derived, #d0d0d0); `#aeacb5` 2.8% rimeUnits.ts:BONE[4]; `#96949d` 2.1% rimeUnits.ts:BONE[3]; `#78767f` 1.6% rimeUnits.ts:BONE[2]; `#5a5962` 1.4% rimeUnits.ts:BONE[1]; `#4a2a8a` 1.3% rimeKit.ts:GLOW[1]; `#4a4f50` 1.1% (derived, #4a4f50); `#c6c0b2` 0.7% (derived, #c6c0b2)

### A. Value: the Elms pale bark, moss, ash, silver; the Swarm graphite, violet only from a mouth

Sprite colours (idle frames, every facing, before the grade): wild in rime's cells 38%, rime in wild's 45%.

**wild**: L* 50.2 (34.6–66.6), C* 8.4 (4.9–12.1)

- top 8 by area: `#a99586` 6% elms/beasts.ts:HIDE[4]; `#e0d9d1` 4% elms/kit.ts:ASH[4]; `#bfb8b0` 3% elms/kit.ts:ASH[3]; `#8f7c6d` 3% elms/beasts.ts:HIDE[3]; `#ccd2cc` 3% (derived, #d0d0d0); `#99938b` 3% elms/kit.ts:ASH[2]; `#786657` 2% elms/beasts.ts:HIDE[2]; `#635143` 2% elms/beasts.ts:HIDE[1]
- in the other's cells, worst: `#e0d9d1` 4.2% elms/kit.ts:ASH[4]; `#bfb8b0` 3.4% elms/kit.ts:ASH[3]; `#ccd2cc` 2.5% (derived, #d0d0d0); `#746e67` 1.7% elms/kit.ts:ASH[1]; `#ccc4bc` 1.3% elms/beasts.ts:PLUME[4]; `#a8a09a` 1.2% elms/beasts.ts:PLUME[3]; `#7e7672` 1.1% elms/beasts.ts:PLUME[2]; `#544f48` 1.0% elms/kit.ts:ASH[0]

**rime**: L* 26.6 (18.2–49.5), C* 6.4 (4.2–9)

- top 8 by area: `#211f25` 9% rimeUnits.ts:HIDE[1]; `#2d2c32` 8% rimeUnits.ts:BONEW_HAND[2]; `#3f3b47` 7% rimeUnits.ts:HIDE[3]; `#524e5c` 7% rimeUnits.ts:HIDE[4]; `#2e2b34` 4% rimeUnits.ts:HIDE[2]; `#d0d0d0` 4% (derived, #d0d0d0); `#241d29` 4% rimeUnits.ts:BONEW_HAND[1]; `#212026` 3% rimeUnits.ts:DEAD_HAND[2]
- in the other's cells, worst: `#211f25` 8.8% rimeUnits.ts:HIDE[1]; `#2d2c32` 8.1% rimeUnits.ts:BONEW_HAND[2]; `#d0d0d0` 4.3% (derived, #d0d0d0); `#212026` 3.0% rimeUnits.ts:DEAD_HAND[2]; `#88878c` 2.8% rimeUnits.ts:BONE[4]; `#76757a` 2.1% rimeUnits.ts:BONE[3]; `#5f5e63` 1.6% rimeUnits.ts:BONE[2]; `#48474d` 1.4% rimeUnits.ts:BONE[1]

### B. Hue only: A's warm hues for the Elms at today's values; the Swarm unchanged

Sprite colours (idle frames, every facing, before the grade): wild in rime's cells 30%, rime in wild's 20%.

**wild**: L* 43.2 (29.6–66.4), C* 8.9 (5–12.2)

- top 8 by area: `#847163` 6% elms/beasts.ts:HIDE[4]; `#c9c3bb` 4% elms/kit.ts:ASH[4]; `#a9a39b` 3% elms/kit.ts:ASH[3]; `#6b594b` 3% elms/beasts.ts:HIDE[3]; `#ccd2cc` 3% (derived, #d0d0d0); `#857f77` 3% elms/kit.ts:ASH[2]; `#554437` 2% elms/beasts.ts:HIDE[2]; `#413125` 2% elms/beasts.ts:HIDE[1]
- in the other's cells, worst: `#c9c3bb` 4.3% elms/kit.ts:ASH[4]; `#a9a39b` 3.5% elms/kit.ts:ASH[3]; `#ccd2cc` 2.6% (derived, #d0d0d0); `#ccc4bc` 1.3% elms/beasts.ts:PLUME[4]; `#a8a09a` 1.2% elms/beasts.ts:PLUME[3]; `#443f39` 0.9% (derived, #403f47); `#4c3e82` 0.8% elms/kit.ts:MOON[1]; `#e6e0fa` 0.7% elms/kit.ts:MOON[4]

**rime**: L* 34 (23.4–56.6), C* 9.3 (6.1–16.7)

- top 8 by area: `#2a2633` 9% rimeUnits.ts:HIDE[1]; `#3a3846` 8% rimeUnits.ts:BONEW_HAND[2]; `#544c66` 7% rimeUnits.ts:HIDE[3]; `#6e6884` 7% rimeUnits.ts:HIDE[4]; `#3d3749` 4% rimeUnits.ts:HIDE[2]; `#d0d0d0` 4% (derived, #d0d0d0); `#30233c` 4% rimeUnits.ts:BONEW_HAND[1]; `#2a2834` 3% rimeUnits.ts:DEAD_HAND[2]
- in the other's cells, worst: `#d0d0d0` 4.3% (derived, #d0d0d0); `#aeacb5` 2.8% rimeUnits.ts:BONE[4]; `#4a2a8a` 1.3% rimeKit.ts:GLOW[1]; `#4a4f50` 1.1% (derived, #4a4f50); `#c6c0b2` 0.7% (derived, #c6c0b2); `#3c4042` 0.7% (derived, #3c4042); `#21262b` 0.5% (derived, #21262b); `#464c51` 0.5% (derived, #464c51)

### C. The Elms keep violet; the Swarm goes slate, ice and bone

Sprite colours (idle frames, every facing, before the grade): wild in rime's cells 54%, rime in wild's 34%.

**wild**: L* 43.2 (30.1–66.4), C* 5.7 (3.2–10.5)

- top 8 by area: `#787470` 6% elms/beasts.ts:HIDE[4]; `#c8c2c8` 4% elms/kit.ts:ASH[4]; `#a6a2ac` 3% elms/kit.ts:ASH[3]; `#5e5c5e` 3% elms/beasts.ts:HIDE[3]; `#d0d0d0` 3% (derived, #d0d0d0); `#807e8a` 3% elms/kit.ts:ASH[2]; `#48474c` 2% elms/beasts.ts:HIDE[2]; `#34343a` 2% elms/beasts.ts:HIDE[1]
- in the other's cells, worst: `#787470` 5.7% elms/beasts.ts:HIDE[4]; `#c8c2c8` 4.3% elms/kit.ts:ASH[4]; `#a6a2ac` 3.5% elms/kit.ts:ASH[3]; `#5e5c5e` 3.1% elms/beasts.ts:HIDE[3]; `#d0d0d0` 2.6% (derived, #d0d0d0); `#48474c` 2.3% elms/beasts.ts:HIDE[2]; `#34343a` 2.1% elms/beasts.ts:HIDE[1]; `#ccc4bc` 1.3% elms/beasts.ts:PLUME[4]

**rime**: L* 33.9 (23.6–56.6), C* 6.9 (4.9–8.7)

- top 8 by area: `#21292e` 9% rimeUnits.ts:HIDE[1]; `#2f3b43` 8% rimeUnits.ts:BONEW_HAND[2]; `#42525c` 7% rimeUnits.ts:HIDE[3]; `#596f7c` 7% rimeUnits.ts:HIDE[4]; `#2f3c43` 4% rimeUnits.ts:HIDE[2]; `#d0d0d0` 4% (derived, #d0d0d0); `#212a2f` 4% rimeUnits.ts:BONEW_HAND[1]; `#222b30` 3% rimeUnits.ts:DEAD_HAND[2]
- in the other's cells, worst: `#21292e` 8.8% rimeUnits.ts:HIDE[1]; `#d0d0d0` 4.3% (derived, #d0d0d0); `#b0ada8` 2.8% rimeUnits.ts:BONE[4]; `#979590` 2.1% rimeUnits.ts:BONE[3]; `#797772` 1.6% rimeUnits.ts:BONE[2]; `#5c5a55` 1.4% rimeUnits.ts:BONE[1]; `#4a4f50` 1.1% (derived, #4a4f50); `#262f2f` 0.7% (derived, #2f2c33)

## Constants each variant moves

### A. Value: the Elms pale bark, moss, ash, silver; the Swarm graphite, violet only from a mouth

| people | constant | what it paints | today | proposed |
| --- | --- | --- | --- | --- |
| wild | `elms/kit.ts:ASH` | Great-cats, the Priestess's mount, pale stone | #3e3c46 #5c5a66 #807e8a #a6a2ac #c8c2c8 | #544f48 #746e67 #99938b #bfb8b0 #e0d9d1 |
| wild | `elms/kit.ts:STONE` | Stone, for the Wellspring's rim and the Prosecutor's boulder | #2e2c30 #44424a #5e5c64 #7c7a80 #9c989c | #3f3933 #565049 #716b64 #908982 #afa8a0 |
| wild | `elms/kit.ts:SKIN` | Their faces | #4a4246 #6c6264 #948682 #b8a8a0 | #594b41 #7b6b61 #a19086 #c4b3a8 |
| wild | `elms/kit.ts:LEATHER` | Riders' hoods and jerkins | #1e1614 #30241e #44342a #5a4636 | #2f2624 #42352f #57463b #6e5948 |
| wild | `elms/kit.ts:MOON` | Moonlight, their magic | #302650 #4c3e82 #8070c4 #b4a6ea #e6e0fa | #302650 #656b70 #868c92 #abb0b4 #e0e4e7 |
| wild | `elms/beasts.ts:HIDE` | Its hide | #24242a #34343a #48474c #5e5c5e #787470 | #514033 #635143 #786657 #8f7c6d #a99586 |
| wild | `elms/beasts.ts:BOULDER` |  | #2a2826 #3e3c38 #56534c #6e6a62 #88847a | #37362a #4c4a3e #636255 #7b7a6c #969486 |
| wild | `elms/beasts.ts:OWL` | Dusk-brown plumage barred in shade, a pale facial disc, and two lanter | #262022 #3c3432 #564c46 #746658 #948674 | #373133 #4e4644 #695f59 #897a6b #a99b88 |
| wild | `elms/foot.ts:GLOAM` | The Sentinel's sleeves, a dusk grey-violet warmed toward rose  | #2e2430 #413445 #57465c #6f5c74 #857088 | #493a30 #5c4c42 #716056 #8a786d #9f8d81 |
| wild | `elms/foot.ts:DUSK` | The Sentinel's cloak | #281c24 #382631 #4a3241 #5c3f51 #704e63 | #554f48 #625d56 #726c65 #827c75 #958e87 |
| wild | `elms/foot.ts:FELT` | The Sentinel's hood and capelet | #362a30 #4e3e45 #68545b #806a70 #988086 | #56514a #6d6760 #868078 #9e9890 #b6afa7 |
| wild | `elms/foot.ts:ROBE` | The Talion's robe | #382a32 #503c47 #6a525e #826874 #9a7e8a | #52473d #675c52 #80746a #988c81 #b0a398 |
| wild | `elms/foot.ts:COWL` | The Talion's cowl, dark, so the pale mantle under it is her light | #1c1716 #2a2320 #3a302a #4c4038 #5e5046 | #3a3433 #49413e #5b5049 #6e6158 #817267 |
| wild | `elms/foot.ts:BEARSKIN` | The Clause's bearskin | #30241a #463628 #5e4a36 #786048 #92785c | #3e3126 #544335 #6d5844 #886f56 #a2876b |
| wild | `elms/riders.ts:GLOAM` | The Priestess's deep hood, night violet dulled | #24222e #34303f #4a4558 #625c72 #7c768a | #393a28 #494a37 #60614d #797965 #94947f |
| wild | `elms/riders.ts:SILVER` | Moon-silver | #4e5462 #767e8e #9ea6b4 #c2c8d2 #dde0e6 | #515457 #7b7e81 #a2a6a9 #c4c8cb #dde0e3 |
| wild | `elms/foot.ts:SILVER` | Silver | #4a4852 #6a6874 #8a8894 #b0aeb8 #d2d0d8 | #474a4c #676a6c #868a8d #acb0b3 #ced2d4 |
| wild | `elms/folk.ts:SILVER` | Silvered clasps and bracers | #4a4852 #6a6874 #8a8894 #a8a6b0 | #474a4c #676a6c #868a8d #a4a8aa |
| wild | `elms/folk.ts:HOOD` | Her hood and cloak | #2a2622 #3e3830 #564e44 #6e6458 #887c6c | #35341f #494731 #605e47 #77755d #908e75 |
| wild | `elms/folk.ts:BREECH` | Breeches and soft boots, a mid grey | #262222 #3a3432 #544b46 #6e645c | #392d26 #4d4038 #665850 #807269 |
| wild | `elms/foot.ts:BREECH` | Breeches and soft boots, a mid grey | #262222 #3a3432 #544b46 #6e645c | #392d26 #4d4038 #665850 #807269 |
| rime | `rimeUnits.ts:HIDE` | Hide | #16141b #2a2633 #3d3749 #544c66 #6e6884 | #121015 #211f25 #2e2b34 #3f3b47 #524e5c |
| rime | `rimeKit.ts:CHITIN` | Frost-violet chitin | #1c1826 #2a2438 #3c3352 #544870 #6e6290 | #17141b #211e27 #2e2938 #3f384b #514b61 |
| rime | `rimeUnits.ts:BONEW_HAND` |  | #1c1424 #30233c #3a3846 #9a94c0 | #16111a #241d29 #2d2c32 #716e83 |
| rime | `rimeUnits.ts:DEAD_HAND` |  | #140e1a #22192c #2a2834 #6a6290 | #0f0c13 #1a161f #212026 #4f4b61 |
| rime | `rimeUnits.ts:BONE` | Bone | #3e3d45 #5a5962 #78767f #96949d #aeacb5 | #323236 #48474d #5f5e63 #76757a #88878c |
| rime | `rimeUnits.ts:FROST` | Mantles | #2c2834 #443e50 #625a70 #857c92 | #252229 #38343f #4f4b57 #6b6572 |
| wild | `unitBatch.ts` Shademeld rim, body tint | the owner's view of a hidden Elm | vec3(0.62, 0.54, 0.86), vec3(0.12, 0.10, 0.22) | vec3(0.8, 0.84, 0.86), vec3(0.14, 0.17, 0.11) |

### B. Hue only: A's warm hues for the Elms at today's values; the Swarm unchanged

| people | constant | what it paints | today | proposed |
| --- | --- | --- | --- | --- |
| wild | `elms/kit.ts:ASH` | Great-cats, the Priestess's mount, pale stone | #3e3c46 #5c5a66 #807e8a #a6a2ac #c8c2c8 | #423d36 #605b53 #857f77 #a9a39b #c9c3bb |
| wild | `elms/kit.ts:STONE` | Stone, for the Wellspring's rim and the Prosecutor's boulder | #2e2c30 #44424a #5e5c64 #7c7a80 #9c989c | #312c26 #48423c #635c55 #817a73 #9f9891 |
| wild | `elms/kit.ts:SKIN` | Their faces | #4a4246 #6c6264 #948682 #b8a8a0 | #504138 #716158 #96867c #b9a89d |
| wild | `elms/beasts.ts:HIDE` | Its hide | #24242a #34343a #48474c #5e5c5e #787470 | #302215 #413125 #554437 #6b594b #847163 |
| wild | `elms/beasts.ts:BOULDER` |  | #2a2826 #3e3c38 #56534c #6e6a62 #88847a | #2a291d #3e3d30 #555447 #6c6b5d #868577 |
| wild | `elms/foot.ts:GLOAM` | The Sentinel's sleeves, a dusk grey-violet warmed toward rose  | #2e2430 #413445 #57465c #6f5c74 #857088 | #32241b #44352c #59493e #705f54 #857368 |
| wild | `elms/foot.ts:DUSK` | The Sentinel's cloak | #281c24 #382631 #4a3241 #5c3f51 #704e63 | #231f19 #2f2b24 #3e3932 #4c4740 #5d5750 |
| wild | `elms/foot.ts:FELT` | The Sentinel's hood and capelet | #362a30 #4e3e45 #68545b #806a70 #988086 | #312d26 #47423b #5e5851 #756f67 #8b857e |
| wild | `elms/foot.ts:ROBE` | The Talion's robe | #382a32 #503c47 #6a525e #826874 #9a7e8a | #362c23 #4a4036 #62574d #796d63 #908379 |
| wild | `elms/riders.ts:GLOAM` | The Priestess's deep hood, night violet dulled | #24222e #34303f #4a4558 #625c72 #7c768a | #232513 #323321 #484936 #60614d #7a7a66 |
| wild | `elms/riders.ts:SILVER` | Moon-silver | #4e5462 #767e8e #9ea6b4 #c2c8d2 #dde0e6 | #515457 #7b7e81 #a2a6a9 #c4c8cb #dde0e3 |
| wild | `elms/foot.ts:SILVER` | Silver | #4a4852 #6a6874 #8a8894 #b0aeb8 #d2d0d8 | #474a4c #676a6c #868a8d #acb0b3 #ced2d4 |
| wild | `elms/folk.ts:SILVER` | Silvered clasps and bracers | #4a4852 #6a6874 #8a8894 #a8a6b0 | #474a4c #676a6c #868a8d #a4a8aa |
| wild | `elms/folk.ts:HOOD` | Her hood and cloak | #2a2622 #3e3830 #564e44 #6e6458 #887c6c | #282813 #3b3a24 #52503a #68674f #817f66 |
| wild | `elms/folk.ts:BREECH` | Breeches and soft boots, a mid grey | #262222 #3a3432 #544b46 #6e645c | #2c2119 #3f332b #574a42 #71635a |
| wild | `elms/foot.ts:BREECH` | Breeches and soft boots, a mid grey | #262222 #3a3432 #544b46 #6e645c | #2c2119 #3f332b #574a42 #71635a |

### C. The Elms keep violet; the Swarm goes slate, ice and bone

| people | constant | what it paints | today | proposed |
| --- | --- | --- | --- | --- |
| rime | `rimeUnits.ts:HIDE` | Hide | #16141b #2a2633 #3d3749 #544c66 #6e6884 | #0f161a #21292e #2f3c43 #42525c #596f7c |
| rime | `rimeKit.ts:CHITIN` | Frost-violet chitin | #1c1826 #2a2438 #3c3352 #544870 #6e6290 | #151b1e #20282d #2e3a41 #40515b #576c79 |
| rime | `rimeUnits.ts:BONEW_HAND` |  | #1c1424 #30233c #3a3846 #9a94c0 | #0f191e #212a2f #2f3b43 #7f9db0 |
| rime | `rimeUnits.ts:DEAD_HAND` |  | #140e1a #22192c #2a2834 #6a6290 | #041219 #181e21 #222b30 #566b78 |
| rime | `rimeUnits.ts:BONE` | Bone | #3e3d45 #5a5962 #78767f #96949d #aeacb5 | #403e39 #5c5a55 #797772 #979590 #b0ada8 |
| rime | `rimeUnits.ts:FROST` | Mantles | #2c2834 #443e50 #625a70 #857c92 | #232b30 #36434a #4d606c #688494 |
| rime | `rimeUnits.ts:COLD` | The Defroster's halo and eye-pins | #8a8098 #b4aac8 #dcd6ee #f4f0ff | #6a8996 #8fb4c5 #bfdeed #e2f5fe |
| rime | `rimeKit.ts:GLOW` | The Mouth's light, deep → bright | #2a1648 #4a2a8a #7a4ad0 #b080ff #e0c8ff | #1b2225 #334147 #536b75 #7b9fae #abd9ed |
| rime | `rimeKit.ts:SINEW` | Sinew where the plates part, and a maw's lip | #2a1824 #442838 #5e3a4c #7a5062 | #181f22 #283238 #39474f #4c5f6b |

## Hue histograms (% of non-ink pixels, HSV hue in 30° bins; grey is chroma under 5)

| variant | where | people | 0° | 30° | 60° | 90° | 120° | 150° | 180° | 210° | 240° | 270° | 300° | 330° | grey |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| now | sprites | wild | 7 | 23 | 4 | 2 | 0 | 0 | 0 | 1 | 15 | 1 | 1 | 2 | 45 |
| now | sprites | rime | 0 | 1 | 0 | 0 | 0 | 0 | 7 | 3 | 64 | 6 | 1 | 2 | 16 |
| now | vale-day | wild | 10 | 31 | 2 | 1 | 2 | 0 | 0 | 12 | 3 | 2 | 1 | 1 | 36 |
| now | vale-day | rime | 3 | 12 | 2 | 4 | 0 | 0 | 1 | 18 | 37 | 4 | 3 | 2 | 15 |
| now | vale-night | wild | 12 | 15 | 0 | 0 | 0 | 1 | 2 | 26 | 15 | 2 | 0 | 2 | 24 |
| now | vale-night | rime | 1 | 3 | 0 | 0 | 0 | 0 | 2 | 24 | 57 | 4 | 2 | 2 | 4 |
| now | vale-meld | wild | 2 | 4 | 0 | 0 | 0 | 0 | 1 | 13 | 70 | 3 | 1 | 1 | 5 |
| now | vale-meld | rime | 1 | 3 | 0 | 0 | 0 | 0 | 2 | 19 | 48 | 3 | 2 | 4 | 19 |
| now | winter-night | wild | 7 | 18 | 0 | 0 | 0 | 1 | 2 | 23 | 12 | 1 | 0 | 1 | 34 |
| now | winter-night | rime | 1 | 2 | 0 | 0 | 0 | 0 | 2 | 16 | 54 | 3 | 2 | 4 | 15 |
| A | sprites | wild | 27 | 34 | 6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 30 |
| A | sprites | rime | 0 | 1 | 0 | 0 | 0 | 0 | 7 | 2 | 35 | 7 | 1 | 2 | 45 |
| A | vale-day | wild | 13 | 55 | 4 | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 25 |
| A | vale-day | rime | 4 | 10 | 2 | 5 | 0 | 0 | 2 | 8 | 35 | 5 | 4 | 2 | 23 |
| A | vale-night | wild | 24 | 26 | 1 | 0 | 0 | 1 | 3 | 16 | 4 | 0 | 0 | 1 | 24 |
| A | vale-night | rime | 1 | 3 | 0 | 0 | 0 | 0 | 3 | 36 | 46 | 3 | 2 | 2 | 4 |
| A | vale-meld | wild | 1 | 18 | 1 | 0 | 0 | 1 | 2 | 12 | 2 | 0 | 0 | 0 | 64 |
| A | vale-meld | rime | 1 | 2 | 0 | 0 | 0 | 0 | 2 | 29 | 38 | 2 | 2 | 4 | 19 |
| A | winter-night | wild | 21 | 27 | 1 | 0 | 0 | 1 | 2 | 14 | 2 | 0 | 0 | 0 | 32 |
| A | winter-night | rime | 1 | 3 | 0 | 0 | 0 | 0 | 3 | 28 | 38 | 4 | 2 | 5 | 16 |
| B | sprites | wild | 26 | 33 | 8 | 2 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 28 |
| B | sprites | rime | 0 | 1 | 0 | 0 | 0 | 0 | 7 | 3 | 64 | 6 | 1 | 2 | 16 |
| B | vale-day | wild | 22 | 44 | 5 | 1 | 3 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 24 |
| B | vale-day | rime | 3 | 12 | 2 | 4 | 0 | 0 | 1 | 18 | 36 | 4 | 3 | 2 | 15 |
| B | vale-night | wild | 23 | 24 | 1 | 0 | 0 | 1 | 2 | 16 | 4 | 1 | 0 | 1 | 24 |
| B | vale-night | rime | 1 | 3 | 0 | 0 | 0 | 0 | 3 | 24 | 57 | 4 | 2 | 2 | 4 |
| B | vale-meld | wild | 2 | 4 | 0 | 0 | 0 | 0 | 1 | 15 | 59 | 7 | 6 | 1 | 6 |
| B | vale-meld | rime | 1 | 2 | 0 | 0 | 0 | 0 | 2 | 19 | 48 | 3 | 2 | 4 | 19 |
| B | winter-night | wild | 18 | 25 | 1 | 0 | 0 | 1 | 1 | 15 | 3 | 0 | 0 | 0 | 35 |
| B | winter-night | rime | 1 | 2 | 0 | 0 | 0 | 0 | 2 | 17 | 53 | 3 | 2 | 5 | 15 |
| C | sprites | wild | 7 | 23 | 4 | 2 | 0 | 0 | 0 | 1 | 15 | 1 | 1 | 2 | 45 |
| C | sprites | rime | 0 | 1 | 2 | 0 | 0 | 1 | 57 | 4 | 3 | 1 | 0 | 0 | 31 |
| C | vale-day | wild | 9 | 34 | 2 | 1 | 2 | 0 | 0 | 11 | 3 | 1 | 1 | 1 | 35 |
| C | vale-day | rime | 1 | 15 | 2 | 5 | 0 | 8 | 49 | 5 | 1 | 0 | 0 | 0 | 15 |
| C | vale-night | wild | 12 | 15 | 0 | 0 | 0 | 1 | 2 | 26 | 15 | 2 | 0 | 2 | 24 |
| C | vale-night | rime | 0 | 8 | 0 | 0 | 0 | 0 | 51 | 27 | 6 | 0 | 0 | 0 | 7 |
| C | vale-meld | wild | 2 | 4 | 0 | 0 | 0 | 0 | 1 | 13 | 70 | 3 | 1 | 1 | 5 |
| C | vale-meld | rime | 0 | 6 | 0 | 0 | 0 | 0 | 43 | 22 | 5 | 0 | 0 | 2 | 21 |
| C | winter-night | wild | 7 | 16 | 0 | 0 | 0 | 1 | 2 | 23 | 13 | 1 | 0 | 2 | 35 |
| C | winter-night | rime | 0 | 5 | 0 | 0 | 0 | 0 | 49 | 22 | 4 | 0 | 0 | 2 | 17 |
