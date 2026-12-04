# The Night Elms and the Rimeswarm: the palette split (measure and proposal; no sprite code changed)

Main at 73b469e1. `tools/audit/palette-split.mjs` (numbers in `numbers.md`, raw JSON in scratch): each people's 11–12 roster units at 8 facings on clear ground, drawn by the real unit shader and grade at 1×, team paint and ink left out. **Overlap** is the share of one army's pixels in hue (30°) × chroma × lightness cells that the other also fills. **Sinks** is the share within 8 L* of the ground. A proposal is a palette remap of side 0's baked sheets in the page, measured as drawn. `sheet.png`: palette strips and 3× mocks on the Vale, by day and at night.

**Today.** The Elms sit in the Swarm's cells 75% / 61% / 82% / 72% (Vale day, Vale night, Shademeld, Winterfold night), and the Swarm in theirs 51% / 59% / 84% / 36%. By value they are one army: L* 46 against 40 by day, 49 against 46 at night. In sprite colour, 15% of the Elms' pixels sit at HSV 240–270°. Few of the drawn Elms wear bark or moss (leaf 2%, moss 0.5%, bark 0.3% of area). What the Elms wear instead:
- the culprits: violet-cast greys. These are `elms/kit.ts` `ASH` (#3e3c46–#c8c2c8; 12% of the area, the cats), `elms/beasts.ts` `HIDE` (the Gaunt's cool grey, 12%), and the `SILVER` ramps (riders, foot, folk);
- smaller culprits: the Sentinel's `GLOAM`/`DUSK`/`FELT` and the Talion's `ROBE` (plum-mauve); the Priestess's `GLOAM` (night violet); `MOON` (#8070c4 lavender);
- Shademeld's lavender rim and deep-violet body (`unitBatch.ts` `vec3(0.62,0.54,0.86)`, `vec3(0.12,0.10,0.22)`).

The Swarm's side of the overlap: `rimeUnits.ts` `HIDE` (#2a2633–#6e6884, 24%), `BONE`, `BONEW_HAND`/`DEAD_HAND` (the Hand), and `GLOW`.

**Who owns violet: the Rimeswarm** (its doc, the bible, DISTINCTNESS rule 3). The Elms move to warm bark, moss, ash and silver, with lavender kept only in `MOON[0]`.

| | Vale day | Vale night | Shademeld | Winter night | L* Elms / Swarm (day) | team colour |
|---|---|---|---|---|---|---|
| today | 75 / 51 | 61 / 59 | 82 / 84 | 72 / 36 | 46 / 40 | baseline |
| **A** value: Elms pale and warm, Swarm graphite | **53 / 35** | **46 / 21** | **62 / 29** | 57 / **57** | **49 / 34** | nothing nearer any seat |
| B hue only (A's Elm hues at today's values) | 53 / 30 | 42 / 19 | 77 / 73 | 59 / 35 | 44 / 42 | nothing nearer |
| C Elms keep violet, Swarm slate and ice | 72 / 36 | 73 / 50 | 48 / 49 | 81 / 50 | 46 / 42 | teal 15 → 11 (the Hand) |

(Each cell: Elms in the Swarm's cells / the Swarm in the Elms'.)

**A (DISTINCTNESS rule 3), recommended.** The changes, every ramp's hexes in `numbers.md`:
- Elms: `ASH` and `STONE` go warm (CIELAB h 75–80, C 5) and up 6–8 L*. `beasts.ts HIDE` becomes bark (h 65, C 12, +14 L*); `BOULDER` goes moss.
- The Sentinel's `GLOAM`/`DUSK`/`FELT` become bark leather and pale ash (+10 to +22 L*). The Talion's `ROBE` and `COWL` become feather brown. The Priestess's `GLOAM` becomes moss. `folk HOOD` becomes leaf. `BREECH` goes warm.
- Elms: `SKIN` goes warm, every `SILVER` goes neutral, and `MOON` turns silver except its deepest step. `LEATHER`, `OWL` and `BEARSKIN` go up a step.
- Swarm: `HIDE`, `CHITIN`, `BONEW_HAND` and `DEAD_HAND` go graphite (chroma ×0.5, L* ×0.75). `BONE` and `FROST` drop a step. `ICE`, `GLOW` and `SINEW` stay.
- Shademeld: the rim becomes silver `(0.80,0.84,0.86)` and the body tint moss-dark `(0.14,0.17,0.11)`.

**Does A clear it?** On the Vale it roughly halves the overlap: the Swarm in the Elms' cells drops from 51–84% to 21–35%. The day L* gap grows from 6 to 15, and the Elms leave HSV 210–300° entirely. **Not on the Winterfold at night.** There the Swarm in the Elms' cells rises from 36% to 57%: the night grade's snow sink pulls the lifted Elms down to L* 43, into the same near-neutral darks as the desaturated graphite (the culprits are `HIDE[1]` #211f25 and `BONEW_HAND[2]` #2d2c32).

**What A costs:**
- The Shademeld read changes: the Elms' melded body sinks a little more into the ground (25% within 8 L* of it, from 18%), and the rim reads silver, not lavender.
- On snow the Swarm gains: it sinks 18% (from 21%), the darkest thing on the field. It loses a little on the Vale's sward by day (27%, from 21%) and keeps its Vale-night read (31%, from 36%).
- The rime crust isn't touched (`RIME`, `VEIN`).
- Every new colour passes the bake's two repaints. No body colour comes nearer any seat (the eight seats and the colour-blind set), but teamcheck must still be run on the real change.

**Keep from the others.** B (hue alone) matches A on the Vale and keeps the Winterfold low (59 / 35), but it leaves Shademeld at 77 / 73 and the values equal (44 / 42). C is worse almost everywhere and brings teal nearer. Drop both.

**Before anything is drawn**, give A's graphite a faint violet cast (keep C* at 6 or more on `HIDE`/`CHITIN`, not ×0.5) and re-measure the Winterfold at night. The night grade on snow is another agent's in round 13, and it moves this number too.

**Missing:** the re-run with clearer mock units (the Sentinel, the Gaunt, the Talion against the Hydrolisk, the Maw and the Lurcher) hung and was stopped. The sheet's mocks are the Clause Druid, Hauntress, Talion | Rimeling, Hydrolisk, Lurcher, which show A's change less than the Sentinel or Gaunt would. Not measured: no human or blind read of the proposals, no teamcheck graded run.
