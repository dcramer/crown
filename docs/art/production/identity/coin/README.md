# The Company drawn from IDENTITY.md

The Company of Zeroes redrawn from its sheet in docs/factions/IDENTITY.md: PixelLab calls in
`tools/gen-art/coin/spec/spec.json`, and `tools/gen-art/spec.py` builds the sheets in `public/gen/coin/`.

- **Stage 1** (`stage1/`): the unanimated looks, lineups, icons from the field art (ui/specIcon.ts), and crowd plates
  at scale 3 and 4.
- **Stage 2**, landed 2026-12-09:
  - Every look drawn from the spec walks, attacks and falls (PixelLab pixminimax clips, mirrored for the west
    facings; spec.py's `recoil`, `bob`, `nofx` and its shared collapse).
  - The guns are redrawn at M and L, and team paint grown to about 12%.
  - The Tallyhouse and Remount Lines are redrawn to the sheet's size, and the Claim's art is deleted (never drawn).
  - Night: a cap on the saturation push for warm ochre (pixel/unitBatch.ts).
  - Blind read (role, scale 3 and 4, day and night, against main on the same scenes): 70% and 78% against main's 69%
    and 66%. By role: worker 81% (main 36%), caster 75% (12%), siege and cavalry 100% (100%), ranged 73% (95%),
    hero 43% (31%).

- **Buildings at 4×** (`buildings-4x/`), 2026-12-10, for review: all 12 redrawn at 4× (spec.json `d: 4`), so a
  building's texel is a unit's texel, as the Empire's and the Rimeswarm's are. Each is its approved 2× drawing enlarged
  2× and redrawn by `edit_image_pro_flash` on seed 7 (`x4` in spec.json), so the designs, footprints and team cloth
  stay. Sizes at 1× are unchanged within a texel; the stature table is unchanged.
  - The HQ Camp, Fortified Camp, Counting House and Watch Wagon are past Pro Flash's 256 px, so each is redrawn in four
    (the Wagon two) overlapping windows (`tools/gen-art/coin/spec/tile4x.py`). Each window keeps only its pixels 16 px
    clear of its cut edges, so no seam is kept. Two routes failed first: giving the whole building as context drew it
    whole and shrunk into each window, and inpainting a window filled the empty sky around a tent.
  - One reroll: the Fortified Camp's last window painted a tent panel in team magenta.
  - `town{a,b,c}-{day,night}-s4.png`, `-day-s3.png`: plates.mjs `--people coin --only town`, main left;
    `sheets.png`: each building's 2× drawing enlarged (left) and its 4× look (right).
  - Cost: 180 generations (54 for the eight small, 90 for the four tiled, 36 lost to the two failed routes).

## Interim: one look per squad

Until the reset, a look not yet drawn from the spec wears another's sheet (spec.json `alias`), so no art from before
the spec shows in play:

- a squad's other men wear its first man (worker, melee, ranged, sapper and cavalry m1 onwards);
- the Powder Cart's second look wears its first;
- the guns' crews wear a Trifleman;
- the Camp Wagon's loads (the HQ's and the Cook Tent's: pixel/campWagon.ts) wear the bare wagon.

## After the generation reset (2027-01-08): stage 3

The coordinator's list, 2026-12-09:

- **The squads' other men:**
  - worker-m1/m2, melee-m1..m4, ranged-m1/m2, sapper-m1 and cavalry-m1: each a first frame, a turn and walk and attack
    clips;
  - the guns' crews (ribald-m0/m1, siege-m0/m1), kneeling;
  - siege-gun1, and the Camp Wagon's two loads.
- **The Arbalest's pose.** The pavise hid the man and the bow in the idle; it was the one role that read worse than
  main. Turn the board three-quarter and set it beside him, with the prod and his head and shoulders clear above it.
- **Nell's mark and size:** a bigger standard, and the full H step (about 1.4× the Outrider's mass). Then a read with her
  gold ring in the crops.
- **Three cloth regenerations** for team share, with the cloth in the prompt:
  - the Outrider (8.5%, no saddle cloth);
  - the Powder Cart (4.9%, its trail strip hidden in four facings);
  - the Pikeneers (0% from behind, the load covers him).

**Night, fixed 2026-12-09:** what stayed salmon at night was the lift of the mids (the Company's coats sit in the
band the night lift raises hardest), not the saturation push. The fix is in the lift (pixel/unitBatch.ts), for every
people at once: nothing leaves the night lighter than it is by day. Units' screen luma, night over day, on one paused
frame: before, the Company 1.41, Lionguard 1.30, Thornwild 1.06; after, 1.00 to 1.03 for all six peoples. Plates in
`night/`.

The Triflemen are handgunners. A reader calling them ranged is a correct read (the `melee` key is only the slot).
