# The Night Elms and the Rimeswarm: option A, drawn (round 13)

The study and its three proposals are in `study.md` and `numbers.md`. This is option A as code: a palette pass only, with no shape, size or pose changed. Before is main at 0a3e313e, measured on the same tools and seeds.

**The Elms** wear pale bark, moss and ash, with silver moonlight on an edge. Every violet-grey ramp goes warm (`elms/kit.ts` ASH, STONE, SKIN, LEATHER; `beasts.ts` HIDE, OWL, BOULDER; `foot.ts`, `folk.ts`, `riders.ts`), and their sprite pixels at HSV 210–300° drop from 17% to 0. Moonlight is one colour across the people: `MOON` silver, `MOON_HEART` lavender, kept only in the small lights. Those are the Whisp's core, the Moonwell's pool and a star's head. The fx ramp runs silver into lavender into a white heart (`spellFx.ts` moon), and so do the glow motes, Detonate, the glaive's leap and Starfell (`Effects.ts`). The carried night light is near-white (`lighting.ts`). Shademeld (`unitBatch.ts`) has a dim moss-silver rim over a moss-dark body.

**The Swarm** goes graphite with a faint violet cast, at C* 6–8: `rimeUnits.ts` HIDE, BONE, FROST, BONEW_HAND, DEAD_HAND, and `rimeKit.ts` CHITIN. ICE, GLOW, the hollows, BONEW, the crust and the team steps are untouched.

## Overlap (`palette-split.mjs`): the Elms in the Swarm's cells / the Swarm in the Elms'

| scene | today | after | bar |
|---|---|---|---|
| Vale day | 74 / 51 | **56 / 33** | ≤55 / ≤35 (the first misses by 1) |
| Vale night | 60 / 46 | **42 / 17** | ≤46 / ≤21 |
| Shademeld (Vale night) | 82 / 85 | **39 / 30** | ≤62 / ≤30 |
| Winterfold night | 72 / 36 | **58 / 29** | <72 / ≤36 |
| L* Elms / Swarm (day, night, meld, winter night) | 46/40, 49/46, 46/34, 39/34 | 49/35, 52/43, 45/33, 41/32 | Swarm darkest |

At Vale day, the last points are cream highlights that every people shares (the engine's lit edge, warmed by the grade) and dark neutral shadow. The Winterfold-night cell that tips the Swarm's side (HSV 240°, C 5–12, L 25–45) holds 0.5% of the Elms. Keep lavender off anything shaded dark (a glaive's edge put it at 0.7% and the Swarm's side at 43%).

## Checks

- **teamcheck and `--cb`:** 0 flagged of 156. The Sentinel's FELT and DUSK were held at C 10 to keep teal at night clear. No body colour moved nearer a seat.
- **rolecheck:** 0 flagged (art roles). With `--crowd --across wild,rime` (Elms against Swarm in the same fight, 480 crops a side), every light is flat within 0.01: 0.62/0.62/0.65/0.58 → 0.61/0.63/0.64/0.59. Inside the Elms, the night crowd blurs fall from 6 and 5 to 1 and 0. The Swarm's vale-day crowd read slips from 0.65 to 0.61.
- **Perf** (`perf-scene --night`, preview builds, main | this): 58.7 | 58.8 fps, GPU 1.04 | 1.02 ms, 46 | 46 draws.
- **Starfell** stays a warning. The ring, the column and the dark-rimmed streaks keep their shape, and the streaks now run silver to lavender to a white head. On snow they read paler than today's violet (`starfell.png`).
- **Shademeld** is hidden at night. The body is moss-dark with no pale ash, and the rim is dimmer and greyer than the green selection ring. A hovered unit still shows its name and bars (`shademeld.png`, `meld-check.png`).
- **The Druid and the Bear:** no shapes changed. The Druid's bearskin cloak went up a step (`foot.ts` BEARSKIN), and the Bear's fur stays as it was, near-black (`beasts.ts` FUR), so the two now sit further apart. The antlers are still the Warden's alone, and nothing new marks rank or state.

## Sheets (before on the left, after on the right)

`roster-3x.png` and `roster-1x.png` (the Vale and the Winterfold, by day and at night), `shademeld.png`, `meld-check.png`, `starfell.png`, `moonlight.png` (the family at 3×, by night and by day). They were captured with `tools/audit/roster-fight.mjs` and `tools/audit/moon-plate.mjs`.
