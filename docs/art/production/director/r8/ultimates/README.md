# R8 Ultimates: every spell reads in a fight, every Ultimate is unmistakable

The fresh-eyes review watched Starfell kill ten Conscripts and saw only a dimmed screen and a few faint dotted purple
lines. Round 7 judged its spells on a quiet plate. This round stages each Ultimate in a real fight: two armies already
engaged on the Vale, fired through the Ultimate's own rule. It shoots eight frames by day and at night, at 3× and 1×,
on the real GPU. Every frame was looked at.

## The Ultimates, per people (from `docs/factions/*.md`)

| People | Ultimate (docs) | Also shot (the brief's list) |
|---|---|---|
| Night Elms | the Priestess of the Gloam's **Starfell** | |
| Rimeswarm | **the Overmaw's Hand** | |
| Gnash | **the Mammoth Tusker** | |
| Empire of Ages | **the Wonder** (the brief's "Colossus of Saint Oswy" is its old name) | Dame Isolde's **Breaching Charge** |
| Supreme Council | **the Galvanic Colossus** | Ashlar's **Call the Storm** |
| Company of Zeroes | **the Contract's call-in** (the Powder Battery barrage shown) | Nell's **Last Contract** and **Double Pay** |

## What changed

All of it is in `src/fx/ultimateFx.ts`, one instanced batch (`QuadBatch`) for every falling star, coin and column of
light, hidden while empty. Its bright steps are tagged as light for the grade, so they keep their colour at night.
The rules fire each moment through the `g.fx` recorder. Each call is one line beside the rule, and no sim state was
added.

- **Starfell** (`Elms.ts`):
  - Each wave rains six stars over the reach through the next 1.5 s. A star also falls onto every foe it strikes,
    a moment behind the blow.
  - Each star comes down on the slant out of the upper right, as the icon draws it. It has a round lavender head with
    a dark rim, a four-point flare, and a tapering tail that breaks up behind it.
  - Each landing has the moon impact sprite, a white bloom, a burst of moonlight points and dust. It leaves a 16 px
    star-burn decal that lasts 15 s.
  - The first wave shakes the view (0.35); later waves pulse the reach's ring.
  - A lavender column on the Priestess marks the source while she holds the stars.
  - The warm ground light the old stars cast is gone: moonlight isn't lamplight. That light was the orange smear in
    the review's frames.
- **The Overmaw's Hand** (`Rime.ts`): the existing rent stays. Added when it lands:
  - a bolt of the Mouth's violet drops down the rent;
  - the maw impact and two lobed crust rings, at 3 and 5 tiles;
  - a white-violet bloom, eight ice spines, a scorch and a 0.5 shake.
  - Each grasp puts the maw on its victim. One swallowed whole is drawn up in a short violet column.
- **The Mammoth Tusker** (`Tuskborn.ts`):
  - Each tusk sweep throws an arc of dust and the blood-fire burst, knocks out a toothed ring 2.2 tiles wide, and
    shakes the view.
  - Every foot soldier it tramples throws dust.
- **The Wonder** (`Wonder.ts`), when it stands:
  - a column of holy gold, 40 units tall and 11 px wide, with a narrower one inside that lasts 6 s;
  - two sun rings and rising gold motes;
  - a 0.4 shake and a ground light.
- **The Galvanic Colossus** (`clawLift.ts` hooks):
  - When the claws take a foe, a ley octagon locks round it on the ground.
  - On the crush, a ley column goes through the body and a wider octagon is thrown out. The shake rises from 0.12
    to 0.25.
- **Call the Storm** (`Well.ts`): a ley column shoots off Ashlar into the sky, with the slot impact, a 6-tile octagon,
  a shake and a light.
- **Last Contract** (`Nell.ts`) and **Double Pay** (`Companies.ts`):
  - At the cast, a gold column rises on Nell. Her 5-tile reach is ringed in the ledger's dashed gold for as long as
    it holds; the effect follows her and stops if she falls.
  - Last Contract puts a gold glint over each ally it covers every 0.8 s.
  - Double Pay rains coins on each one.
- Shared files got small surgical changes:
  - `Effects.ts`: the hooks, the star-burn stamp, and `light` made public;
  - `spellFx.ts`: the ramps exported, plus `impact` and `ring`.

## Verdicts by eye (1×, in a crowd, day and night)

| Ultimate | Before | After |
|---|---|---|
| Starfell | A ring at the cast, then a dim screen and faint dotted lines; orange smears at night. **Not readable.** | Stars visibly fall and strike the foes; flashes, burns, the column on her. **Unmistakable**, day and night, 3× and 1×. |
| Overmaw's Hand | The rent reads. The landing is a grey puff, and the Hand is lost in the melee. **Weak.** | A violet bolt, crust rings and a jolt mark its arrival; grasps flash. **Unmistakable** at the landing; the Hand's sprite is still grey in a crowd. |
| Mammoth Tusker | A big beast, but its blows look like anyone's. **Readable as a unit only.** | Each sweep cracks a blood ring with dust and a jolt. **Reads**, though between sweeps it is the beast alone. |
| Wonder | Its scaffold turns into a church. **Not an event.** | A gold column into the sky and sun rings. **Unmistakable.** |
| Breaching Charge | A powder blast with smoke and ribbon (round 7). **Reads.** | Unchanged. **Reads.** |
| Galvanic Colossus | A hulk, but its claw lift is thin green beams in the crowd. **Weak.** | An octagon locks on the victim and a ley column marks the crush. **Reads**, best at 3×. |
| Call the Storm | A ley ring for a second. **Weak.** | A ley column and octagons. **Unmistakable.** |
| Last Contract | A gold dashed ring for a second. **Weak.** | A gold column, a ring held for 10 s, glints over every covered ally. **Unmistakable.** |
| Double Pay | The same ring. **Weak.** | A column, the ring held, coins falling on her men. **Reads**; the coins are small at 1×. |
| Barrage call-in | Shells fall on the slant, smoking, and burst (round 7). **Reads.** | Unchanged. **Reads.** |

## The ordinary spells in a crowd at 1×

`spells-1x.png` shows every people's spells cast at once in a crowd at 1×, 0.2 s and 0.7 s after the cast, by day
and night, before on the left. It is shot with `tools/audit/spell-plate.mjs`: each caster aims at a knot of four foes
and two allies, about forty knots on one screen. Round 7's cast, impact and ring read at 1× in that crowd by day and
by night: each people's ring is distinct and holds its colour through the grade. The only change here is Starfell's.

## Found, not fixed (outside this brief)

- **Nell's Mounted Charge, Hire Watch and Last Contract do nothing in a match.**
  - `Combat.cast` has no `case 'charge' | 'watch' | 'last'`, so a cast order spends the aether, plays the spell's
    sprites and never reaches `Companies.cast` → `Nell.cast`. This has been true since 019748d.
  - `CompaniesAI` casts all three.
  - The new Last Contract look sits in the rule's own path (`Nell.cast`), so it appears once the cast is routed.
    The plate calls `g.companies.cast` directly to show it.
  - It is a one-line rules fix, but a sim change, so it is left for the rules owner (it moves the balance sims).
- The Second Bridge Company's arrival at the road (the Lairbreaker call-in) has no moment of its own beyond the
  announce ping; this round shot the barrage call-in.
- The Overmaw's Hand's sprite reads grey against a crowd. That is unit art, not an effect.

## Cost

`tools/perf-scene.mjs --night`, 600 units fighting on screen, real GPU (Radeon 8060S), main's build against this one.
The machine was shared (load 56–58):

| | main | this |
|---|---|---|
| fps | 55.2 | 54.9 |
| work (p95) | 11.6 ms (23.1) | 11.4 ms (21.7) |
| GPU | 0.92 ms | 0.99 ms |
| draws (peak) | 51 | 45 |
| effects | 0.50 ms | 0.42 ms |

The new batch draws only while an Ultimate is on screen. Teamcheck: 156 sprites, 0 flagged.

## How to reshoot

```bash
node tools/audit/ultimate-plate.mjs out/ --url http://localhost:<port> [--night] [--scale 1] [--only starfell,hand]
python3 tools/audit/ult-sheet.py before/ after/ docs/art/production/director/r8/ultimates
```

Each `<id>.png` sheet has eight frames a row: 3× day before and after, 3× night, 1× day, then 1× night. A 3× frame is
the middle of the screen at a quarter; a 1× frame is the middle 320×180, pixel for pixel.
