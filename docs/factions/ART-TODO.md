# Art to do after the homages

The user's order (2026-12-02): every people's mechanics and units first, with placeholder art, then one art pass. This is that pass's checklist: each line is something drawn with a stand-in today. The building baseline (last scores, open issues, what kept failing) is [docs/art-audit/world/BASELINE.md](../art-audit/world/BASELINE.md).

## The Rimeswarm (`rime`)

Drawn new for the swarm (2026-12-01, before the order changed; reviewed only by eye at the default zoom):
- the Overlorn (`scout`), the Rimeling (`melee`), the Hydrolisk (`ranged`): `src/pixel/rimeUnits.ts`;
- larvae at a Maw's lip and the cocoon over a morphing unit: `src/fx/Brood.ts`, three instanced draws.

Stand-ins:
- **The Maws** (`hall`, `keep`, `castle`): the old Rimebound barrow (a stone dome). Wants a frost pit opening in the ground, a lip the larvae sit on (Brood.ts places them for the barrow's door today), and a look that grows from Hatchmaw to Lairmaw to Hivemaw. BASELINE has the Rimebound hall failing both reviewers.
- **Spawning Floe** (`barracks`), **Hydrolisk Den** (`mill`), **Devolution Chamber** (`smith`), **Lurcher Den** (`stables`), **Defroster Mound** (`arcane`), **Mute Spire** (`aviary`), **Maw Pit** (`workshop`): the Rimebound's Long Hall, Shard Cutter, Cold Forge, Hound Barrow, Choir Stair, Wraith Roost and Maw Pit. Grown, not built: frost and carapace rather than masonry. BASELINE has the Rimebound arcane, aviary and mill failing both reviewers.
- **Shrunken Colony** (`tower`): the Rime Spire.
- **Drain** (`worker`): the Pale Hand figure. Wants something hatched rather than a robed person.
- **Lurcher** (`cavalry`): the Barrow Hound pair. Wants a long low burrower, and a look while burrowed (today a burrowed unit only fades, as hidden units do).
- **Brineling** (`sapper`): the Cold Seed carrier. Wants a round rolling brine-ball.
- **Defroster** (`caster`), **Mutelisk** (`air`), **Glacialisk** (`wearer`): the Whitesinger, the Rime Wraith, the Wearer.
- **Oversneer**: the Overlorn, unchanged. Wants a mark that it detects.
- **Rime Tumour** (`tumour`): an Ice Wall post (`mwBuildings.ts`). Wants a pale growth on the frost, small and a little alive.
- **Effects:** a burrow mound and dust; the Mutelisk's leaping blow (ice motes at each foe today); Consume; Spawn Larvae's burst; the Lurcher's spines (ice motes along the line today).
- **Icons:** `larvae`, `spawnlarvae`, `morph`, `burrow`, `tumour` and `consume` command glyphs are quick SVGs in `src/ui/icons.ts`.
