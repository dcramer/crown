# Round 12, item 4: how dark is each army?

A measure, not a fix: no game code changed. Shot on main at 1ac0bb30 (dev server, real GPU, 1920×1080, HUD hidden).
Round 11's audit said, by eye, that the Night Elms are the darkest army at 1× by day (r11/audit/wild-fight.png, bottom
left). This measures it for all six peoples.

**Verdict.** The Elms army as a whole is not the darkest. Their foot line is.
- **The whole army** sits in the middle of the six: Vale by day, median L* 21.7 and lit 49.0, within a spread of the
  others. The Rimeswarm are the darkest army (median 16.9, −3.1σ) and the Gnash have the lowest lit value (45.2, −2.2σ).
  The Elms' pale great-cats, Whisps, owl and hippogriff lift the total.
- **The foot line (melee, ranged, caster) is about 5 L\* darker than the rest at its lit end, on every ground, by day.**
  Lit L* 43.4 on the Vale against the others' 48.1 (−2.2σ); 44.3 against 49.5 on the Winterfold (−2.4σ); 42.9 against
  47.2 on the March (−1.8σ).
  - The **Druid of the Clause** (melee) causes most of it: median 9, lit 35. Every other people's melee is lit 45–56;
    only the Gnash's Borrowed Dead, a summon, is darker (4 / 19).
  - The dark tall hoods are what the eye picked out at 1×.
- **Figure against ground holds by day.** The foot line's ΔE is normal everywhere by day: 32.8 on the Vale (−0.2σ),
  52.9 on snow. Dark on mid green still parts.
- **It hurts at night.** There the foot line's ΔE is the lowest of the six: 27.1 against 29.9 on the Vale (−2.2σ) and
  26.1 against 29.2 on the March (−2.3σ). Some of that is the design, since the night is theirs.

**So it is a problem, but a small one.** It is a foot-line problem, not an army problem: about 5 L* at the lit end by
day and 3 ΔE at night. Item 3 should lift the foot line's value along with its silhouettes, the Clause first. How is
below.

## The sheets

| File | What |
| --- | --- |
| `strip-vale-day-1x.png`, `strip-vale-night-1x.png` | The six armies at 1× as shot, crops of one size from one spot, blue above red. |
| `strip-<map>-<day\|night>-1x-big.png` | The same 1× pixels enlarged 3× (nearest), for the Vale, the Winterfold and the Drowned March. |
| `army-value.md` | Every number: one table per map, hour, scale and seat, with each people flagged where it lies more than one spread from the other five. |

Every unit's own median, lit value, ring ground and ΔE are in `army-value.json`, which `tools/audit/army-value.mjs` writes to its out dir. It is not kept in the repo; rerun the tool to get it.

## Method

`tools/audit/army-value.mjs` (documented in tools/audit/README.md):

- **Staging.** One page per map and hour, and one spot near the first hall. Every people's whole roster is drawn up there
  in turn (artcheck `ROSTER`, core kinds doubled or tripled, roster-fight's formation), seat 0 and then seat 1, all facing
  east. One camera, at 3× and at 1×.
- **Held still.** Shademeld and the woods' cover are held off, since a fighting army is seen. The game is paused, so the
  shots differ only in the army.
- **The unit mask.** Each shot is taken with the army's bodies drawn and again without them (a filter on the view's unit
  batch, team bases hidden in both). The pixels that differ are the bodies, and each goes to the unit in front. A third,
  bare shot measured 0 px of flicker in every case.
- **The measures.**
  - L* (CIELAB, D65) median and p10/p90 over all body pixels.
  - Lit: the mean of the top half of each unit's values, averaged over units.
  - Ink: the share under L* 12.
  - ΔE76 between each unit's pixels and the mean of the bare ground in a ring 3 art px wide around it.
  - Team share from the sprite cells on screen, as teamcheck counts it.
  - Foot: the same over melee, ranged and caster only.
- **Flags.** σ is the spread of the other five, recomputed for each people.
- **3× and 1× agree.** The renderer draws 1× pixels scaled up at 3×, so the two scales differ by at most 0.3 lit and
  0.15 ΔE. The tables below are 1×, averaged over the two seats. The seats differ by at most 3.4 in lit L\* and 6.5 in median
(the Gnash on the March by day): the dye itself is part of the value, so read both seats in army-value.md.

## The numbers (1×, both seats averaged; σ from the other five)

**Lit L\*, whole army**
| map, hour | crown | horn | wild | well | coin | rime |
|---|---|---|---|---|---|---|
| Vale, day | 49.7 (+1.2) | 45.2 (**−2.2**) | 49.0 (+0.7) | 49.9 (+1.4) | 47.6 (−0.2) | 46.0 (−1.3) |
| Vale, night | 56.9 (+1.3) | 52.9 (−1.9) | 56.0 (+0.5) | 56.4 (+0.9) | 55.9 (+0.5) | 52.9 (−1.9) |
| Winterfold, day | 51.1 (+1.3) | 47.1 (−1.9) | 50.3 (+0.6) | 51.2 (+1.3) | 49.5 (+0.0) | 47.3 (−1.7) |
| Winterfold, night | 56.7 (+1.4) | 53.1 (−1.6) | 55.6 (+0.4) | 56.1 (+0.8) | 55.9 (+0.6) | 52.7 (**−2.2**) |
| March, day | 48.9 (+1.2) | 44.0 (**−2.6**) | 48.3 (+0.8) | 49.0 (+1.3) | 46.8 (−0.2) | 45.3 (−1.1) |
| March, night | 56.9 (+1.3) | 53.1 (−1.5) | 55.6 (+0.3) | 56.5 (+1.0) | 56.1 (+0.7) | 52.4 (**−2.4**) |

**Median L\* (p10–p90 in army-value.md)**: Vale by day: crown 24.7, horn 20.2, wild 21.7, well 25.8, coin 23.0, rime
16.9 (−3.1σ). The same order holds on every ground and at night.

**Lit L\*, foot line (melee, ranged, caster)**
| map, hour | crown | horn | wild | well | coin | rime |
|---|---|---|---|---|---|---|
| Vale, day | 49.3 | 47.0 | **43.4 (−2.2)** | 50.7 (+1.7) | 49.0 | 44.5 (−1.3) |
| Vale, night | 57.1 (+1.7) | 53.4 | 52.1 (−1.3) | 56.6 | 55.4 | 51.6 (−1.7) |
| Winterfold, day | 50.5 | 48.9 | **44.3 (−2.4)** | 51.6 (+1.4) | 50.8 | 45.5 (−1.4) |
| Winterfold, night | 56.8 (+1.5) | 53.9 | 51.7 (−1.5) | 56.4 | 55.3 | 51.1 (**−2.0**) |
| March, day | 48.4 | 45.3 | **42.9 (−1.8)** | 50.2 (+1.9) | 48.5 | 43.6 (−1.3) |
| March, night | 57.3 (+1.6) | 54.1 | 52.0 (−1.3) | 56.6 | 55.9 | 51.0 (**−2.2**) |

**Figure/ground ΔE, whole army / foot line**
| map, hour | crown | horn | wild | well | coin | rime |
|---|---|---|---|---|---|---|
| Vale, day | 31.5 / 31.0 | 34.0 / 33.6 | 34.4 / 32.8 | 33.6 / 33.2 | 31.6 / 31.9 | 37.1 / 36.6 |
| Vale, night | 30.7 / 30.1 | 30.6 / 29.9 | 30.0 / **27.1 (−2.2)** | 32.8 / 32.3 | 29.9 / 28.7 | 30.0 / 28.7 |
| Winterfold, day | 48.5 / 49.5 | 53.2 / 53.5 | 51.0 / 52.9 | 50.1 / 49.6 | 49.6 / 49.7 | 54.5 / 54.7 |
| Winterfold, night | 34.2 / 34.4 | 36.6 / 37.1 | 33.9 / 33.5 (−1.2) | 36.6 / 36.8 | 33.2 / 33.0 | 34.9 / 35.4 |
| March, day | 29.6 / 28.7 | 32.1 / 31.9 | 32.9 / 31.4 | 32.0 / 31.1 | 29.7 / 30.3 | 35.9 / 35.9 |
| March, night | 29.6 / 28.7 | 30.0 / 29.2 | 29.3 / **26.1 (−2.3)** | 31.9 / 31.7 | 29.3 / 27.5 | 29.9 / 28.8 |

The only figure/ground outliers on the high side are the Rimeswarm by day (+3.4σ, a dark army stands off grass) and the
Council at night (+7.6σ on the Vale, their ley slots).

**Ink (L\* < 12) and team share**
- **Ink by day is 37–43% for everyone.** It is mostly the shared outline, 0x2a2018 at L* 13, which is 26–44% of every
  sprite. The day grade puts it just under 12, so the share says little about any one people. The Elms sit at 39.6%, in
  the middle. At night the grade lifts it, and the Elms have the least ink (3.6%, −2.1σ).
- **Team share**, from the sprite cells as teamcheck counts it:
  - crown 14.6%, horn 12.7%, wild 12.5%, well 12.4%, rime 15.6%;
  - coin 18.5% (+3.7σ). That is high, but over the bar, not under it. Two or three Company units in other looks were
    left out of their count.

## Why the foot line is dark: the sprites

The share of each foot unit's pixels at L* 60 or more (the east row, ungraded):

| | ≥ 60 | its lightest large masses |
|---|---|---|
| Elms melee (Clause) | **6%** | team dye 5072b8 (L* 49), leaf 6e7c58 (50) |
| Elms ranged (Sentinel) | 9% | team dye (49), palewood 9c907c (60) |
| Elms caster (Talion) | 6% | robe 826874 (47), cowl 5e5046 (35) |
| Crown melee | 18% | skin and steel ae9068, b88e6e (62) |
| Horn melee | 19% | bone c8b48a (74), d0d0d0 (83) |
| Well melee | 12% | limestone aca28a (67), d0d0d0 (83) |
| Coin melee | 12% | skin d4ae8a (74), d6cbae (82) |
| Rime melee | 13% | frost d0d0d0 (83), a6b6c0 (73) |

The Elms' cloth ramps top out low: COWL at L* 35, DUSK 37, FEATHER 48, LEAF 50, BEARSKIN 52 (elms/folk.ts). Their
mid-tones are about the field's (foot median 15.8 against 12.3–25.7). What they lack is a top end: **on the Clause and
the Talion the team trim is the lightest material on the figure.** Every other people carries its light on bone, steel,
skin or frost.

## Recommendation (for item 3; no change made here)

**Lift the lit end, not the mid-tones.** The dark cloak mass is the Elms' night look and keeps the team trim reading;
leave the medians where they are.
1. **Give each foot figure a small pale material on its lit edge.**
   - Use the people's own pale stuff: ASH (a6a2ac / c8c2c8), SILVER, bone, or a moonlit edge (MOON[3]), on the hood's
     crest, shoulders and weapon. That is ART-DIRECTION rule 4's "single bright edge" and the bible's sky-lit top edge
     (`skyEdge`).
   - Aim for about 6–10% of the figure at L* ≥ 60. That brings the share from 6% to the field's 12–18%, without
     breaking "moonlight under 10%".
   - **The Clause first:** it has nothing pale. An ash-grey bone claw, a pale antler or tine crest, or a lit bearskin
     edge would also part it from the Sentinel and Talion, which is item 3's other job.
2. **Rather than that, not this:** lifting the top step of COWL and DUSK (35 → about 45) would help the Talion and the
   Sentinel's cloak. But it lifts whole masses, and the bible warns that a light cloak turns a packed army into one mass
   of its colour (round 9).
3. **Target:** foot-line lit L* ≥ 47 by day on the Vale (within one spread of the field) and the Clause's lit ≥ 45.
   Check it with `node tools/audit/army-value.mjs out/ --f wild,crown,well --maps vale,march`. The night ΔE should follow
   the lit end; the night is still theirs, so don't chase that number.

**Also seen:**
- The Rimeswarm are the darkest army and their foot line is nearly as dark as the Elms' (lit 44.5). They stand off the
  ground by hue and frost (ΔE +3.4σ), so nothing is needed.
- On the Winterfold at night, every army's lit value equals the snow's (lit − ground −1.3 to +2.7). The armies part by
  hue alone (ΔE about 34). This is a grade question for all six, not for one people.
