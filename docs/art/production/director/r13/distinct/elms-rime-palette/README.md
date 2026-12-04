# The Night Elms and the Rimeswarm: option A, drawn (round 13)

The study and its three proposals are in `study.md` and `numbers.md`. This is option A as code: a palette pass only, with no shape, size or pose changed. Before is main at 0a3e313e, measured on the same tools and seeds.

**The Elms** wear pale bark, moss and ash, with silver moonlight on an edge. Every violet-grey ramp goes warm (`elms/kit.ts` ASH, STONE, SKIN, LEATHER; `beasts.ts` HIDE, OWL, BOULDER; `foot.ts`, `folk.ts`, `riders.ts`), and their sprite pixels at HSV 210–300° drop from 17% to 0. Moonlight is one colour across the people: `MOON` silver, `MOON_HEART` lavender, kept only in the small lights. Those are the Whisp's core, the Moonwell's pool and its night light, and a star's head. The fx ramp runs silver into lavender into a white heart (`spellFx.ts` moon), and so do the glow motes, Detonate, the glaive's leap and Starfell (`Effects.ts`). On snow, each Starfell streak is rimmed in graphite-blue along its whole length (`ultimateFx.ts`); the Vale keeps the short rim. The carried night light is near-white (`lighting.ts`). Shademeld (`unitBatch.ts`) has a dim moss-silver rim over a moss-dark body.

**The Swarm** goes graphite with a faint violet cast, at C* 6–8: `rimeUnits.ts` HIDE, BONE's lower steps, FROST, BONEW_HAND, DEAD_HAND, and `rimeKit.ts` CHITIN. BONE's top step goes up to 0xbbb8c5 (L* 75), above the yellow seat's paint (73). ICE, GLOW, the hollows, BONEW, the crust and the team steps are untouched.

## Overlap (`palette-split.mjs`): the Elms in the Swarm's cells / the Swarm in the Elms'

| scene | today | after | bar |
|---|---|---|---|
| Vale day | 74 / 51 | **56 / 28** | ≤55 / ≤35 (the first misses by 1) |
| Vale night | 60 / 46 | **47 / 17** | ≤46 / ≤21 (the first misses by 1) |
| Shademeld (Vale night) | 82 / 85 | **39 / 30** | ≤62 / ≤30 |
| Winterfold night | 72 / 36 | **58 / 31** | <72 / ≤36 |
| L* Elms / Swarm (day, night, meld, winter night) | 46/40, 49/46, 46/34, 39/34 | 49/35, 52/43, 45/33, 41/32 | Swarm darkest |

Both misses come from cells that sit at the 0.5% floor. At Vale day the last points are cream highlights that every people shares (the engine's lit edge, warmed by the grade) and dark neutral shadow. Vale night was 42 before the bone fix: the Swarm's share of the neutral L* 45–65 cell went from just under 0.5% to just over it, which put the Elms' 5% there into the count. The Winterfold-night cell that tips the Swarm's side (HSV 240°, C 5–12, L 25–45) holds 0.5% of the Elms. Keep lavender off anything shaded dark: on a glaive's edge it pushed the Elms to 0.7% there and the Swarm's side to 43%.

## Checks

- **teamcheck and `--cb`:** 0 flagged of 156. The Sentinel's FELT and DUSK were held at C 10 to keep teal at night clear.
- **The Swarm's paint against its bone** (idle, 1×, every seat; `swarm-light-seats.png`): on every ground beast the bone's top now outshines the paint's top, on every seat. Main failed yellow, and the darker draft failed yellow and green. Still lighter than the bone, as on main: the pale fliers and the Hand on yellow, green, orange and teal (paint L* 84–92, the team ramp's pale step), and Hild on yellow, green, orange and teal. On those the lit edge carries the light (L* 84–88), except yellow on the fliers and the Hand (92). These are **exempt, not failing** (the Rimeswarm owner, 2026-12-04): the bible keeps the fliers and the lone great ones on the pale steps, and "paint never the lightest" guards packed lines, not lone units. Revisit only if a read shows a group of Mutelisks reading as one blob of team colour (then they, not Hild or the Hand, step down a shade).
- **rolecheck:** 0 flagged (art roles). Run with `--crowd --across wild,rime` before the bone fix, the Elms and the Swarm read apart no more than on main: every light is flat within 0.01.
- **Perf** (`perf-scene --night`, preview builds, main | this): 59.5 | 59.4 fps, GPU 0.98 | 1.00 ms, 44 | 49 draws.
- **Starfell** stays a warning: the ring, the column and the streaks, which run silver to lavender to a white head, dark-rimmed on snow (`starfell.png`).
- **Shademeld** is hidden at night: a moss-dark body with no pale ash, and a rim dimmer and greyer than the green selection ring. A hovered unit still shows its name and bars (`shademeld.png`, `meld-check.png`).
- **The Druid and the Bear:** the Druid's bearskin went up a step and the Bear's fur stays near-black, so they sit further apart. The antlers are still the Warden's alone.

## Sheets (before, then after)

`roster-3x.png` and `roster-1x.png` (the Vale and the Winterfold, by day and at night), `shademeld.png`, `meld-check.png`, `starfell.png`, `moonlight.png` (the family at 3×) and `swarm-light-seats.png`. They come from `tools/audit/roster-fight.mjs` and `tools/audit/moon-plate.mjs`. Star placement is not seeded, so star positions differ between runs.
