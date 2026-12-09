# The Rimeswarm in generated art, at 2× density

Every Rimeswarm unit (every beast, the Drain also hauling, Hild, Queen of Shards, and the Overmaw's Hand) and every
Rimeswarm building, the Rime Tumour included, switched on (2026-12-08, the owner's OK). PixelLab drew them from our own
sprites at twice our pixel density, and the game shows them at the size ours have, as the other peoples' are (`docs/art/production/gen-crown/` explains the
engine side). The Ice Wall, the sites and the HUD busts stay ours.

## Plates

Each plate is one scene staged twice on seed 7: main's build on the left, this build on the right, under the real
grade. The HUD is hidden except in the 1280×720 shot. Rebuild them against two servers, with `'rime'` added to `GEN`
in `src/pixel/genArt.ts` on this build's server:

```
node tools/gen-art/plates.mjs --people rime --main <main's server> --url <this build's server>
PEOPLE=rime python3 tools/gen-art/sheets.py docs/art/production/gen-rime
```

| Plate | What |
|---|---|
| `base-{day,night}.png` | The base at the 1080p default zoom (4×): the Hatchmaw, a Spawning Floe, two Rime Tumours (the swarm keeps no farm), Rimelings and Hydrolisks |
| `town{a,b,c}-{day,night}.png` | Every Rimeswarm building over three plates: the Hatchmaw, Lairmaw and Hivemaw, the Spawning Floe, Lurcher Den and Maw Pit (a); the Hydrolisk Den, Devolution Chamber, Defroster Mound, Mute Spire, Frost Pit and Shrunken Colony (b); Shrunken Colonies and Rime Tumours (c) |
| `fight.png` | Rimeswarm vs Empire, 24 a side, four seconds into the clash. The swarm fields Rimelings, a Lurcher, a Glacialisk and a Cold Maw in front; Hydrolisks, a Defroster, Hild and a Mutelisk behind |
| `fight-night.png` | The same clash under the night grade (`--only fightnight`), where the swarm must stay the darkest thing on the field |
| `fight-teams.png` | The same fight on this build alone, the swarm in red against a red Empire, then in teal (`--only teams`, on a dev server) |
| `crowd.png` | The whole roster mixed, half of them walking, for telling the roles apart at play size |
| `shot-1280x720.png` | A 1280×720 window as played, HUD on |
| `sheets-units-*.png`, `sheets-buildings-{a,b}.png` | The sheets themselves in team blue, for the Rimeswarm owner to rule on |

## How it's made

The method is the Night Elms' and the Council's (`gen-wild/README.md`, `gen-well/README.md`, "How it's made"); what's
new here:

- **Source.** `tools/gen-art/rime/prompts.json` records every call: the edits, the imports, the clips, each reroll and
  why, the facings dropped from a reroll that came out worse (`drop`), and per building any take it replaced
  (`superseded`).
- **Big looks.** An edit takes at most 256 pixels a side. The Cold Maw, the Mutelisk, the Overlorn and the Glacialisk
  were edited in two columns; Hild in two grids (front and front-right on seed 8, then the rest); the Overmaw's Hand
  one facing per edit.
- **The Drain hauling** has a look of its own (`worker-haul`, variant `haul`): the edit drew the ore in its claws.
  `sprites.ts` now takes a people's generated hauling look where there is one, and heaps the 2× load onto the worker
  only where there isn't (the Empire's).
- **Clips in pixminimax.** Words that drew ice: "no ice bursts" drew ice bursts, and claws that "peck" or "jab" drew
  spikes from the ground. Words that came back clean: "nothing else appears, the ground and background stay empty",
  and "the claws never touch the ground". A death that "rolls onto its side" turned the Lurcher belly-up into a black
  blob; "slumps flat on its belly where it stands, its back still up and its colours unchanged" kept it. **Never call
  the team paint "red" in a prompt**: the sheets show it red, but pixminimax repainted the magenta pure red
  (Hild's cloak, the Overlorn's band), which keys as nothing. "Bright magenta… unchanged in colour" holds it.
- **The Overlorn** has no blow (it carries supply and sees): its walk and fall are generated, its seer clip is ours,
  doubled.
- **The owner's team-colour rule** (2026-12-08; `docs/factions/DISTINCTNESS.md`, "Team colour: a dorsal stripe on the
  chitin"): the body is never team-coloured, and the side is a stripe along the spine. Three looks were redone for it,
  their first takes under `superseded` in `prompts.json`:
  - **The Hydrolisk**'s hood is graphite sinew between bone struts, and its side is a crest on the ridge behind it.
    The first take's hood was all team, because its edit asked for that while chasing share. The edit drew the crest
    two texels wide, so `widen: 2` (`process.mjs`) grows it onto the dark body beside it, to 10%.
  - **The Defroster** wears a graphite robe with a bone-white edge and a lit violet hollow under its hood. Its side is
    one band down the back (`widen: 1`). The first take's whole robe had keyed as team. Its icicle ring floats free of
    the figure, and the loose-piece cleaner had been dropping it in every facing but the front; `halo` keeps it.
  - **The Overmaw's Hand** carries team colour on its cuff's top rim and its crest only. Ours dyes the whole cuff, so
    its input was repainted first (`rim.py` in the method: the cuff's paint cut to its top four texels at 2×, the rest
    the hand's graphite). Its south-east fist and fall were rerolled, because the clip painted the knuckles.
  - **The owner's second pass:** a stripe is 10–14%, and "narrow" meant where it runs. The edits drew both bands too
    thin to read, so `process.mjs` paints them on every frame. The Defroster gets `crest`: a stripe over the hood's crown
    from its topmost team texel, stopping at the brow (a cap 5×3 at 1× from the front) and running down the back behind.
    The Hand gets `down: 5`: the cuff rim grown into an even band about 3 rows deep at 1×, in the rim's own steps
    (`teamUp: 2`).
- **Violet is never dye** in this people: it is the pores', mouths' and throats' own light. `dye` (top level) keys only
  hues 296–335. Under that, a Maw's lit lip and the Brineling's belly keyed as team. The Rime Tumour keys nothing
  (`dye: [0, 0]`): its lit pore snaps to our violet.
- **Values.** The edits drew more pale frost and bone than ours, so the swarm came back 10–50% lighter, palest at night.
  `values` (top level) darkens each frame's greys and creams to our own distribution, rank for rank, and never lightens
  anything. Every look is now within about 10% of ours.
- **Frost and seat 7.** `teamcheck.mjs --gen` flagged the Hydrolisk and the Lurcher at ΔE 13–16 against seat 7's teal.
  `ice` (top level) keeps a quarter of the chroma of any icy cyan-blue body tint (hue 160–235), so the frost reads
  white and bone rather than teal. `teamUp` lifts the team paint of the Hydrolisk two steps, and of the Lurcher, the
  Defroster and the Hand one step.
- **Buildings.** The Lurcher Den's membrane came back as a streak twice (a tenth, then under half of ours) and the
  Shrunken Colony's collar thin; the third and second takes, naming "one wide band of stretched bright magenta
  membrane… just as wide", are in.
- **Spend.** The owner's redo of three looks took about 90 more. Before it, the Rimeswarm took about 460 generations of the Tier 2 subscription's 5,000 for the cycle, the rerolls
  included (3,483 used in all). Credits untouched ($14.31).

## Known gaps

- **Team colour.** `teamcheck.mjs --gen` flags nothing on either palette. From the front the Defroster shows 5% and
  the Hand 5%, against 11–14% from behind (both are big, dark figures, and the paint stays off the face and the cuff
  body). Hild runs 1.3× our share; the rest are within 0.8–1.3×.
- **Building values run a little darker**: `PEOPLE=rime python3 tools/gen-art/value.py` puts every building at
  0.79–0.93 of ours, the Mute Spire darkest. None passes the cap.
- **Clip faults left in.** What's left reads at play size:
  - Mutelisk: its body twists a little between wingbeats facing east.
  - Overlorn: barely moves walking (it floats).
  - The deaths keep a few specks (cleaned down to 6 texels).
- **Construction.** A Rimeswarm building grows from its patch of rime and egg mass; the site and the half-grown stage
  are ours, doubled.
