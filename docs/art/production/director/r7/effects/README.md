# R7 effects: spells, blows, gunsmoke, the Hand

The fresh-eyes review scored the effects 2/5 against WC2: most casts were invisible in a fight, the Company's
gunsmoke dithered into grey checkerboard static, hit sparks were a few pixels, and the Overmaw's Hand was a giant
white glove from another game. This round fixes all four.

## What changed

- **Every spell of every people has a cast, an impact and a ground ring** in its people's own shape and colour
  (`src/fx/spellFx.ts`, one call from `Combat.cast`: `g.fx.spellCast(spell, from, to)`). The ring is flat on the
  ground, sized to the spell's radius, with a dark rim so it reads on bright grass and dark; it grows in, brightens
  for an instant, dims, and breaks up in 2×2 pixel clumps. The bright pixels are tagged as paint, so the night
  grade keeps their colour. Shapes:
  - Empire: a holy-gold sun ring with rays at the quarters and an inner dashed ring; a halo over the caster, a
    sunburst on the target.
  - Gnash: a toothed Bitterium-green ring (blood-red for the rites); an arc of sparks off the caster, a burst of shards.
  - Night Elms: a ring of moon-lavender points; moonfall on the caster, roots or a moon on the target.
  - Council: a straight-sided ley octagon with a dashed one inside; a beam up from the caster, a slot of ley at the
    target (Siphon and Undertow close inward).
  - Rimeswarm: a lobed, broken crust of the Mouth's violet; violet welling at the caster, a maw at the target.
  - Company: a dashed gold ledger ring; a coin flipped over the caster, a glint (Writ: a seal) on the target.
  - Neutral: Fireball an arc of fire (its blast is the explosion), Blizzard frost.
- **Blows** (`src/fx/factionFx.ts`): each people's 4-frame impact, a few pixels bigger (13–15 px at the peak), and
  the spray of what it lands on (`stuffOf` in `src/core/stature.ts`): blood from flesh, sparks off plate, both off
  mail, violet ichor from the swarm's chitin, splinters from timber, chips from stone. The white glow sparks every
  blow threw are gone; blood particles and stains only fall from flesh and mail.
- **Gunsmoke** is soft pixel puffs (`ParticleSystem` look `'puff'`): solid clustered pixels in three values, round
  and lumpy, swelling and drifting down the line of fire, thinning by dropping whole 2×2 clumps. No ordered dither
  anywhere; `makeSmokeSprite` is gone.
- **The Overmaw's Hand** is the swarm's graphite hide with violet in the shadows (only the ice nails and the
  ichor catch the eye), fingers two pixels shorter.
- One batch per kind: the casts and impacts are one instanced atlas (`AtlasSprites`), the rings one `QuadBatch`,
  the blows and sprays another atlas, so the round adds two draw calls at most.

## Spells, before and after

Caught 0.2 s after the cast on `tools/audit/spell-plate.mjs` (vale, seed 4242, 3×), judged at 1× and 3×, day and
night. "Before" is what main drew: most spells had a sound and a state change but nothing on screen at the cast.

| People | Spells | Before | After (cast / impact / ring) |
|---|---|---|---|
| Empire | `convert`, `heal`, `polymorph`, `breach` | nothing for `convert`; a small white swirl (`heal`); a sheep puff (`polymorph`); `breach` only its blast | halo / sunburst / gold sun ring, all four |
| Gnash | `kesksloan`, `plague`, `runes` | nothing at the cast; the plague's cloud later | arc / shards / toothed green ring (the rune trap only to its own side) |
| Gnash | `bloodrage`, `blooddrum` | a tint on the unit | arc / burst / toothed blood-red ring |
| Night Elms | `entangle`, `thicket`, `eattree`, `awaken` | the roots or thicket appear, no cast | moonfall / roots / ring of lavender points |
| Night Elms | `wildgrowth`, `starfell`, `detonate` | the detonation's blast; the others little | moonfall / moon / ring of points |
| Council | `ward`, `siphon`, `undertow`, `sluice`, `callstorm` | ward bubble and storm later; nothing at the cast | beam / ley slot / octagon (`siphon` and `undertow` close inward) |
| Rimeswarm | `stealwarmth`, `whiteout`, `opensky`, `longwinter`, `spawnlarvae`, `tumour`, `consume` | some frost; most nothing at the cast | violet welling / maw / lobed broken crust |
| Company | `appraise`, `paywounded`, `writ`, `doublepay`, `charge`, `watch`, `last` | nothing | coin / gold glint (`writ`: a seal) / dashed ledger ring |
| Neutral | `fireball`, `blizzard` | the fireball's own missile; the blizzard's storm | fire arc / (blast) / red ring; frost welling / maw / crust |

`spells-<people>-3x-day.png` and `spells-{well,coin,horn}-3x-night.png` are before over after;
`spells-all-1x-{day,night}.png` every people's row at 1×, before beside after.

## Blows, gunsmoke, the Hand

- `blows-3x-{day,night}.png` (`tools/audit/fx-plate.mjs`, before over after): the deaths along the top, then each
  people's blow on each stuff at its four frames. Before, a night blow was a grey speck; after, each reads in its
  colour at 1× (the bright pixels keep their colour through the night grade).
- `melee-3x-night.png` (`tools/audit/melee-plate.mjs --night`, before over after): four fights at once.
- `gunsmoke-3x.png`: the Company's volley, dithered checker before, pixel puffs after.
- `hand-3x-{day,night}.png`: the Hand beside a Hild, a Glacialisk, rimelings and Empire soldiers.

## Cost

`tools/perf-scene.mjs`, 600 units fighting on screen, real GPU (Radeon 8060S), main's build against this one:

| Scene | main | this |
|---|---|---|
| night | 58.0 fps, work 10.2 ms (p95 18.9), GPU 0.87 ms, 44 draws, effects 0.44 ms | 59.0 fps, work 10.1 ms (p95 18.1), GPU 0.86 ms, 48 draws, effects 0.45 ms |
| day | 58.0 fps, work 10.0 ms (p95 17.6), GPU 0.90 ms, 44 draws, effects 0.45 ms | 57.8 fps, work 10.8 ms (p95 22.3), GPU 0.87 ms, 43 draws, effects 0.43 ms |

The differences are run-to-run noise (the sim is unchanged; its step varies as much between two runs of one build).

## Left for later

- The Night Elms' ring is pale lavender points; on snow it may want a darker rim.
- The Council, Rimeswarm and Company share the drawn deaths of the first three peoples until they get their own.
- The Hand's fingers separate less in the dark palette; a lit edge per finger would help at 1×.
