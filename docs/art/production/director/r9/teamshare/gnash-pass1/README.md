# Round 9: the Gnash's red mass, and the Rocket Shoulder's body

`before-after.png`: main a235637 on the left, this change on the right. A packed Gnash army of 30 (the line and its rockets, with a few Drudges, Sabotusks and Hands) fights an Empire army. It is shown at 4×, 3× and 1×, by day and at night, on the Vale and the Winterfold, with the Conscript's and Rocket Shoulder's idle facings at 4× below. Captured with `tools/audit/crowd.mjs` (new) on the real GPU.

## What changed (`src/pixel/gnash/folk.ts`, `kit.ts`, one bust)

- **Pelt.** The shoulder pelt is now a pale wolf fur (`FUR`), where it was team hide. Each man keeps a light top of his own.
- **Sleeves.** The team hide on every upper arm is now a bronze pauldron.
- **Tabard and cape.** Both are now a strip down the middle (at most 4–5 px), not the full width of the man. The Conscript's cape is a wolfskin, with its dyed strip down the back and a dyed edge in profile.
- **Shield.** It is lowered clear of the jaw, and its boss is one pixel. The helm had hidden its face in every side facing.
- **Drudge.** His sack is sackcloth with a team band. Its sling is leather.
- **Sabotusk.** His keg is tarred staves with a team band.
- **Rocket Shoulder.** The tube rides his far shoulder behind his cheek, long behind him and out ahead. His head is drawn over it. The far hand braces the tube ahead and the near fist holds the grip. One team band sits on the tail. He wears a loincloth, so his colour sits low and the Conscript's sits on the chest. His portrait gets the same pelt and band.

The ART-BIBLE's Gnash rule now reads: "team colour is trim on a man and a banner on a beast or building".

## Numbers

Team share is the teamcheck measure: the worst of the eight seats by day, then facings with a 3×3 patch, then ΔE by day and at night.

| unit | before | after |
|---|---|---|
| Drudge | 18% · 100% · 36/37 | 11% · 100% · 45/38 |
| Conscript | 19% · 25% · 36/38 | 12% · 100% · 40/38 |
| Rocket Shoulder | 18% · 75% · 43/33 | 12% · 100% · 43/33 |
| Sabotusk | 26% · 25% · 37/35 | 18% · 25% · 45/39 |
| Ruk | 14% | 11% |
| Borrowed | 19% | 16% |
| Hand | 22% | 22% (her hood is her mark; unchanged) |

- **Teamcheck:** 156 sprites, 0 flagged before and after.
- **Rolecheck `--f horn`:** 0 flagged before and after. Conscript ~ Rocket was sil 0.325 / read 0.617 and is now 0.349 / 0.595. All peoples: 433 pairs, 0 flagged.

**Crowd separation** (`crowd.mjs`): each unit's idle frame is laid at the packed army's real positions, head-on, in profile and from behind.

| | before | after |
|---|---|---|
| team share of the crowd's pixels | 19% | 13% |
| of its lit pixels | 23% | 16% |
| team paint in a mass shared by two or more men (a 1 px outline bridged) | 25% | 18% |

The Winterfold gives the same numbers. The other peoples' crowds (before) measure 15–22% team share and 16–44% shared masses. By that measure the Gnash were not the worst. The difference was value: the Gnash dyed the lightest thing on each man over a soot body. So judge by eye, not only by these numbers.

## Verdict by eye

- **The army.** At 4× and 3× the army now reads as men: grey pelts and tan faces under horned helms, with red as shields, strips and bands. At 1× it is red-flecked, not one blob. At night the pelts carry each man.
- **The Rocket Shoulder.** He now reads as a gunner shouldering a launcher, not a launcher on legs.
- **Other peoples.** None is as bad as the Gnash were. The Night Elms' red cloaks come closest, but each one sits on a dark, separate figure.
