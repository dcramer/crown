# World art critique

Every item is judged at the default battle view (scale 3 at 1080p) in a real game scene, against
the user's bar: thematic art with no random pixel errors, enough fidelity to tell what each object
is, good scale and contrast, and neither too real nor too cartoon. Captures come from
`tools/audit/world.mjs` (seeded with `&seed=7`); sprite sheets come from `tools/audit/sprites.mjs`.
Pairs are in this folder as `<item>-before.png` and `<item>-after.png`.

The language every fix keeps:

- **One light,** from the upper left and a little toward the viewer. Lit faces are warm and
  shadows cool.
- **Ink outlines** on buildings and sites. Terrain props get the deep green prop edge instead.
- **Grim, muted values.** Gold, fire, lamplight and magic may glow.
- **No darker ground overall.** Mean luminance is measured before and after each terrain change.

## Batch 1 (fixed)

### 1. The gold mine and the mine works (`hero/neutral.ts`, `hero/sites.ts`)

The mine should read as a rocky mound round a dark cave mouth glowing with gold. It didn't:

1. **A cardboard-cutout rock.** It was a flat pale-grey slab inside a heavy outline. Random
   diagonal facets ignored the light, so it read as no solid form.
2. **Gold that didn't read as gold.** The veins were 1px tan scribbles. They also lost their colour
   in two places: weathering greys any warm colour under 0.7 saturation into timber, and the team
   swap (`mw.ts toCyan`) took the darker golds for red paint and turned them blue on side 0.
3. **A floating headframe** on the mine works: stick legs pasted in front with no footing, and a
   wheel that read as a barrel.
4. **A flat black mouth** with receding props that read as a ladder or fence, and no sense of a
   lit shaft.
5. **A box for an ore cart,** with a dull tan load.
6. **No grounding:** the outline sat on a speckled dirt ellipse, with no scree or worn track.

**Fixed:**

- `rockHeap()` lights a heap of broken many-sided boulders three ways: as the heap's own dome, per
  stone, and per facet. Stones in front cast a crevice up and to the right onto the stones behind
  them. The foot sinks into shade.
- The ore pockets are chunky lumps in dark sockets, coloured in a saturated gold ramp that both
  weathering and the team swap leave alone.
- The mouth is a timber portal: posts with shaded inner faces, a log lintel with sawn ends and a
  lantern. Inside it fades from black to a warm glow over heaped gold, past receding props.
- The mine works has an open trestle headframe on a timber collar over a shaft, a spoked wheel,
  a cable, rails bending away along the foot, an iron-banded cart heaped with ore, and the owner's
  banner.
- Scree and a trodden apron ground the heap. At night the lantern and the mouth glow.

### 2. Building sites and frames, every raised building (`hero/construction.ts`)

1. **The site was pack plank tiles** (orange 16×16 squares) scattered at random, plus a pack chest
   and a sign. It read as a crate yard, not a plot being built.
2. **The frame was the built art sliced flat** at half height under a row of identical pack
   scaffold tiles, then tinted. The cut edge had no outline.
3. **Neither said who owned it.**

**Fixed:**

- The site is staked out with corner pegs and a string line. Two courses of foundation run along
  the front and up the left side: grey stone, limestone for the Wellwrought, sharpened stakes for
  the Tuskborn and the Free Companies. Logs and a stone or hide pile wait at the back, with a
  sawhorse on large plots and the owner's pennant on a peg.
- The frame is the built art cut to a ragged, re-inked top course, wrapped in open scaffolding:
  poles, ledgers, a brace, planks with a hod of stone, and a ladder.

### 3. Trees (`trees.ts`)

1. **Woods read as fish scales.** Every leaf clump got its own lit crescent and a dark lower
   third, so a stand of broadleaf crowns tiled into diagonal rows of identical lit caps.
2. **Crowns didn't read as trees.** Inside a wood, nothing told one tree from the next except that
   repeated cap.

**Fixed:** each crown is lit as one rounded mass (65%) plus small leaf tufts (35%), with a gap
shaded under each tuft and the underside in shade. Woods now read as rounded trees in every
theme. Brightness is unchanged: vale 58.0 to 58.2 and autumn 96.6 to 97.2 (mean luminance).

### 4. Rocks and scrub (`props.ts`)

1. **Boulders were flat ellipses** with a hard two-tone split and arbitrary cracks: grey lumps
   with no facets, unlike the mines' rock.
2. **Scrub was near-black lumps** the same value as the turf. The thorn bush's dark red berries
   read as blood spatter.

**Fixed:**

- Boulders are drawn with `rockHeap` in the prop edge, so the field stones and the mines share
  one rock language.
- Bush lobes are lit on the upper left over a shaded underside.
- The berries are now dried heather.

### 5. Farms, Lionguard and Tuskborn (`hero/farms.ts`)

1. **Candy crops.** Crop greens were the pack's bright `#96e06d`, in spotty rows.
2. **Wheat turned to mud.** Weathering greys mid-saturation warm tones, so ripe wheat became an
   orange-brown mush.
3. **Haystacks read as bread loaves:** a tan oval with a twine line.
4. **The front fence read as a bench:** a double rail with posts and gold caps, heavier than the
   crops behind it.
5. **A toy town.** Every thatched cottage had bright team-blue shutters and a team door.
6. **The lean-to barn read as a framed picture:** a thin slanted strip above a dark box.

**Fixed:**

- Crop greens are muted.
- Wheat uses a straw ramp held below weathering's band, so it stays straw.
- Hay is a rick: a rounded cap and flaring flanks, lit on the left and bound in twine. The
  Tuskborn's hay is the same rick.
- The fence is a single rail on posts.
- Shutters are timber. Ownership now shows in the team roof ridge and the door.
- The barn has a planked shed roof over posts and a shaded bay.

### Independent review of batch 1

An unanchored reviewer, shown only the after captures and the bar, scored the batch 2.5 to 3.5
out of 5. A second pass then fixed most of its points:

- **The gold:** the ore pockets were spread evenly and read as rivets. The gold now runs in three
  seams of linked lumps.
- **The mine's scree:** inked dark ovals read as tyres. They are now flat chips of lit stone, each
  with a shadow on the apron.
- **The mine works' owner** was hard to tell. It now flies a second banner.
- **The site's pegs** read as holes. They are now tall stakes with pale tops.
- **The site's string** vanished on the dirt. It is now a solid line.
- **The site's flag** read as a hook. It is now a triangular pennant on a tall pole.
- **Field boulders** read as "open books". Small stones now weigh the stone's own curve over
  facets and get a soft crevice, not a black notch.
- **Bushes** were as dark as the stones. They now carry more lit leaf.
- **The wheat** dithered into a gravel column. It is now drawn in rows: lit ears, ears in shade,
  a furrow.
- **The cabbages** lost their ink ring.
- **The front fence** was inked all round and read as a black bar. It now has no ink ring.

Still open from the review:

- the mine works' headframe on the crest (it should stand on the ground over its shaft);
- the Lionguard frame's cream fill, which is brighter than finished buildings;
- the Tuskborn frame's lack of Tuskborn materials;
- the Tuskborn hut's cyan door stripe and eave;
- autumn tufts all the same size;
- a dark slab under the crowns at the south edge of woods.

## Batch 2: trees again, then halls, barracks and towers per people

### 6. Trees, second pass (`trees.ts`, `PixelTerrain.ts`)

The coordinator found the first pass barely changed at 3×: dense woods still read as one
repeated tile of tufts, in broadleaf and pine alike.

1. **Three crown shapes for a whole wood.** Every tile drew from the same three broadleaf crowns
   and one pine, so the rhythm showed whatever the jitter.
2. **Crowns lit too evenly.** Nothing in a crown's own light set it apart from the next one.
3. **No gaps between trees.** Overlapping crowns merged into one texture.
4. **Pines dithered into mush.** A blended ramp made a pinewood one dark mass, its tier hems ruled
   lines across it.
5. **Lone trees** had a stub trunk under a ball.

**Fixed:**

- **Pools of generated crowns** (`woodStamps()`): eight broadleaf crowns from saplings (radius 8)
  to two great oaks (radius 12) that break the rhythm, five pines of different heights and
  spreads, and olive and rust odd ones. Each pinewood tile draws two different pines.
- **Each crown lit as a form:** strongly from the upper left, with its lower-right rim two pixels
  deep on the darkest step, so where the next crown overlaps you see a gap.
- **Pines in crisp flanks:** lit, mid and shaded, with ragged tips. Only the shaded half of each
  hem drops to the darkest step.
- **Lone broadleafs** fork into their crowns.

Brightness is unchanged (vale 58.0 to 57.8, winter 105.3 to 106.1, swamp 44.9 to 45.0). Pairs:
`trees-*` (crops) and `trees-wide-*` (the full 3× frame).

### 7. Halls, barracks and towers (`halls-sheet-before.png` and `-after.png`; in-game pairs below)

Judged one by one in game at 3×:

1. **Lionguard hall, barracks, tower:** they read at once (3.5). The stone is a flat, even brick
   grid with little difference between the lit and shaded faces. The tall team-glass windows are
   loud. The barracks' drill yard is a hard-edged slab. Left for a later pass.
2. **Tuskborn hall, tower:** a strong silhouette (3.5).
   - **Fixed:** every door had a one-pixel wedge of team colour down one side (its "flap"), which
     read as a glitch. It is now a hide flap, on the farm huts too.
   - The team eave line round the hide domes stays. It is ownership, and keeping a roof's team
     ridge only where it meets the sky removed every ridge in the world, because every layer is
     inked.
3. **Tuskborn barracks:** two tents behind a gate (3). It reads as a gate more than a war camp.
   Left.
4. **Wellwrought:** the Lionguard silhouettes recast in limestone. The cream stood brighter than
   anything else in the world (2.5). **Fixed:** limestone is a step darker throughout and sits with
   the world. Pair: `limestone-*`.
5. **Free Companies' tents** (hall, keep, castle, barracks, all tents): each gable was a flat
   two-tone grey card with no light or sag (2.5). **Fixed:** the canvas sags between folds that
   radiate from the pole tip, each fold a lit ridge over a shaded trough, with a shadow above the
   hem. Pair: `tents-*`.
6. **Free Companies' tower:** a platform on a wagon (3). It reads as a table on wheels. Left.
7. **Thornwild briar ward:** five converging lines made a dark, shapeless spike, like a termite
   mound (2). **Fixed:** great thorns jut up and out along the spire, and the hollow's cold eye is
   bigger and lights the wood round it. Pair: `briar-ward-*`.
8. **Thornwild heart oak and lodge, Rimebound barrow, long hall and spire:** distinctive and
   readable (3.5). Left.

### Independent review of batch 2

Scores: trees 3, tents 3.5, limestone 3.5, Tuskborn hall 3, briar ward 2, Lionguard 4.

**Fixed after the review:**

- The pinewood read as wallpaper. Pines now come in six heights, each with its own value and a
  little off the lattice.
- The briar ward's pale thorn specks read as glitter and are gone.

**Still open, ranked:**

1. **Winter broadleaf** turns to flat blue-grey blobs that read as boulders. Snow should sit only
   on the lit caps, over dark crowns.
2. **The floor under woods** is a near-black plinth with a straight edge at the rim. It should
   fade, with its shade toward the lower right.
3. **The briar ward** is still short and unoutlined, and its team crescent reads as a stray "C".
   It needs a taller tower silhouette and a banner.
4. **The Tuskborn's team eave line** reads as stitching. It should be a solid band or a banner.
   The tusks need rooting into the roof, and the barracks simplifying.
5. **Stone buildings** need a shaded right-hand face. The Wellwrought hall and barracks need a
   layout of their own, and their roof-edge blue slivers need removing.
6. **The Thornwild barracks' crown** floats with no trunk. The heart oak's side canopies are
   lollipops.
7. **The Rimebound's pale snow ring** reads as a selection halo.

## Batch 3: depleted mines, then the batch 2 review's leftovers

### 8. A gold vein running thin and worked out (`hero/neutral.ts`, `hero/sites.ts`, `mwBuildings.ts`)

Mines now run dry (a user decision; the rule belongs to the gold-mines-run-dry session). The mine
and the mine works each gain two sprite stages (`vein-stages.png`):

- **thin:** one seam left, the mouth's glow sunk low and dim, a few lumps at the far end, a light
  cart;
- **spent:** the seams cut out to dark scars, the lintel dropped onto a cracked post, the mouth
  choked with fallen props and rubble, the lamp out, a grey spoil heap, an empty cart.

The hook is `veinStage(gold, start)` (thin at a quarter, spent at zero), called from view code by
the rule's session. The cast shadow and the HUD portrait now use the `built` cell rather than the
sheet's last.

### 9. Buildings (`halls-b3-*`, `b3-ingame-*`)

1. **Stone had no shaded side.** Weathering now lights every stone or plaster mass down its left
   edge and shades its right-hand corner two pixels deep, so towers and walls show the light.
2. **The Tuskborn's team ridge** followed each dome's curved top and broke into dashes, like
   stitching. Hide roofs now keep a solid team band at the eave instead.
3. **The briar ward** was barely twice a soldier's height. It now stands as tall as the other
   peoples' towers, with its ribbon hung from a thorn.
4. **The Thornwild lodge's tree** floated over its roof. It now has a stretch of trunk.
5. **The heart oak's low lobes** sat on straight boughs like lollipops. They now overlap the crown.
6. **The Rimebound's pale ring** is the frost overlay, a game mechanic, not building art. Left.

## Batch 4: the coordinator's list

### 10. Tuskborn hut trim

The door's stripe went in batch 2 and the dashed eave in batch 3: the huts show a solid team hem
and a hide flap. Checked on all six farm variants.

### 11. The floor under woods (`PixelTerrain.ts`; `woodfloor-*`)

1. **A black slab:** the leaf-litter floor ended in a hard edge on its darkest step, below and
   beside the outer crowns, and read as a raised black block.

**Fixed:** the floor's rim dithers into the sward over a band and steps lighter toward it, so it
reads as shade. Vale brightness 58.0 to 58.4.

### 12. Frames (`hero/construction.ts`; `frames-b4-*`)

1. **Bright plaster:** the Lionguard frame's cream fill was brighter than finished buildings.
2. **Loose team colour:** fragments of the cut roof's trim were left at the cut.
3. **No Tuskborn identity:** the Tuskborn and Free Companies frames had the Lionguard's
   scaffolding.

**Fixed:**

- Raw walls are a step dimmer.
- Team colour within the top courses is stripped to bare timber.
- Camp peoples' scaffolds are lashed with hide at every joint, under a horned skull.

The mine works' headframe stays on the crag over its shaft. It reads as a headframe now, and the
heap fills the footprint, so there is no flat ground left to stand it on.

### 13. Village cottages (`hero/sites.ts`; `village-ley-*`)

1. **Loaves:** flat tan thatch with no light.
2. **Bright boxes:** plaster walls in one value, with no eave shadow.

**Fixed:**

- Roofs are hipped: the left hip is lit, the right hip is in shade, the straw is combed and the
  eave is heavy.
- Walls carry the eave's shadow across the top, and their right bay is in shade.

### 14. Ley stones and the ley well (`hero/sites.ts`; `village-ley-*`)

1. **A selection circle:** a full ring of violet dots read as a unit selection.
2. **Flat posts:** the stones were three-column grey bars.
3. **A white pixel:** the well's shard had a pure white glint.

**Fixed:**

- Menhirs taper to a broken top, lit down the left, shaded down the right and mossy at the foot,
  with a glowing rune cut into each.
- Faint broken ley veins run from an altar slab to each stone.
- The turf's rim dithers into the grass.
- The glint is the ley ramp's brightest step.

**Still open:** the building cast shadow (`lighting.ts`) treats the flat turf as a solid shape, so
a dark disc lies under the circle.

## Batch 5: the batch 4 review (`b5-wood-*`, `b5-sites-*`)

### 15. Ground noise (`PixelTerrain.ts`, `hero/sites.ts`)

1. **Wildflowers** were single pixels of ochre, heather and a blood red. At 3× they read as
   random pixel errors. **Fixed:** about 60% fewer, each a two-pixel bloom lit on its left, in
   ochre or faded heather, with no red.
2. **Yards** were speckled per pixel with grit and scuffs, as was the village's yard. **Fixed:**
   grit and scuffs lie in rarer 2px clumps.

### 16. Cast shadows (`lighting.ts`)

**A blurred gradient:** building shadows were quantised to eighths and dithered, which read as a
soft blur, not pixel art. **Fixed:** two hard steps, a penumbra and a core, dithered only where
they meet.

### 17. Pines and the wood's rim (`trees.ts`, `PixelTerrain.ts`)

1. **Blue-grey mush:** pinewoods lost contrast under the screen grade. **Fixed:** each pine's
   shaded flank drops to the darkest step.
2. **A checkerboard rim:** the wood floor's ordered-dither rim read as a diagonal checkerboard.
   **Fixed:** it breaks up in 2px clumps.

Frame brightness 58.4 to 57.8 (the pines are darker; the ground is unchanged).

### 18. The ley well's shard and the gold seams (`hero/sites.ts`, `hero/neutral.ts`)

1. **The shard was one pastel fill** and read as a feather. **Fixed:** it is cut in facets, a
   bright upper-left face over a mid face, a deep right face and a dark core line.
2. **Gold seams read as beads on a string.** **Fixed:** each seam is a crack that wanders a pixel
   either way and swells now and then, with gold and the odd glint along it and the ore bunched
   toward its lower end.

**Left, needs a decision:** the Wellwrought hall and barracks are recoloured Lionguard silhouettes.
A layout of their own is a design call for the coordinator.

## Batch 6: damage, cliffs, the lair, the chest

### 19. The damaged stage (`sprites.ts` `sootTexture`; `damage-*`)

**A clean building on fire:** at a fifth of its health a building kept its whole silhouette, under
scorch and round burnt holes.

**Fixed.** Heavy damage now breaks it:

- a jagged bite out of the roofline, a quarter of its width and 6–11px deep, with a charred edge
  and the odd ember;
- a charred beam across each burnt hole;
- fallen stone and timber along the foot.

### 20. Cliffs (`PixelTerrain.ts`; `cliff-*`)

1. **A busy face:** a per-pixel dither over the slabs read as crackle, and the black seams were
   too many.
2. **An outline:** the plateau's lip was a continuous pale line round the high ground.

**Fixed:**

- The face's slabs have no per-pixel dither and fewer seams.
- The lip is a step darker and broken by grass hanging over it in 2px clumps. It still marks the
  high ground.

### 21. The lair, the chest and the relic (`hero/sites.ts`; `lair-crate-*`)

1. **The lair** was a hash-faceted grey cone round a flat black blot, with skulls as 2px blobs.
   **Fixed:**
   - a dark heap in the mines' rock;
   - a mouth that deepens to a dull red glow behind the eyes;
   - 5×4 skulls, with sockets and teeth, on the stakes;
   - bones lit on top.
2. **The chest** was a plain box: weathered timber and a tan square where the gold should be.
   **Fixed:** iron bands and a lock plate, a domed lid lifted on a line of saturated gold with
   glints.
3. **The relic** reads. Left.

## Batch 7: walls and the map twists

### 22. Walls (`walls-*`; scene `--only walls` in `tools/audit/world.mjs`)

1. **Lionguard, Tuskborn palisade, Wellwrought coping:** they read and join cleanly (3.5).
2. **Thornwild bramble hedge:** near-black under the screen grade, a row of dark balls (2).
   **Fixed:** a step lighter, with a lit crown on each knot.
3. **Rimebound ice wall:** not caught by this capture. Left.

### 23. Map twists (`twists-overview.png`, map centres at 3×)

Left to right: Hearthmouth, Drowned March, Mirefields, Sherds; then Tithefields, Cinderwaste,
Wheelfen, Winterfold.

1. **The Hearthmouth's pit** was the worst object on any map (1.5). The volcanic theme pushed
   water through its melt ramp, so the water painter's depth gradient and white ripple dashes
   came out as a flat orange lake with white specks and a dithered rim. **Fixed**
   (`PixelTerrain.ts` `lavaAt`; `hearth-pit-*`):
   - large plates of dark basalt crust, each lit along its upper-left edge;
   - melt glowing only in the cracks, in the odd plate melted through, and at the shore.

   Its owner, the maps-large session, is archived.
2. **The Winterfold's mere:** a flat blue disc in the water painter's look. Next.
3. **The Wheelfen's island:** a flat grey disc. Next.
4. **The Tithe Wall:** reads as a long rock wall (3).
5. **The Cinderwaste, the Mirefields, the Drowned March, the Sherds:** read at their centres (3).
   Their twists (vents bursting, bog lights, tide fords, sliding canyon walls) are transient and
   not captured yet.

## Batch 8: winter woods and water glints

### 24. Winter broadleaf (`terrainPalette.ts` `winter`; `winter-wood-*`)

**Boulders, not trees:** the winter tone turned broadleaf crowns blue-grey, with snow only where a
crown was lit as brightly as the wood's sunward rim. Inside a wood they read as heaped boulders.

**Fixed:**

- the crowns are a deeper spruce green;
- snow settles on every crown's lit cap.

Frame brightness 107.3 to 114.0.

### 25. Glints on the melt (`PixelTerrain.ts`)

**Water specks on lava:** the water shader's drifting glints (pale streaks, animated) also played
over the Hearthmouth's lava, as white specks on the crust.

**Fixed:** melt is not flagged as water, so it gets no surf, sway or glints.

On water the glints stay. They are animated streaks that read as glitter in motion; still captures
catch them mid-step as specks.

## Batch 9: the Wellwrought's own architecture (`wellwrought-*`)

**The asymmetry audit.** Every people's buildings were traced to the art each one draws.

- **The Wellwrought** were the only people wearing another people's silhouettes:
  - ten buildings recoloured Lionguard (hall, keep, castle, barracks, mill, smith, stables, arcane,
    aviary, workshop);
  - the Coping Wall, the Lionguard wall in limestone;
  - their guard and cannon towers, which fell through to the Lionguard's.
- **Rimebound, Free Companies and Thornwild** all draw their own. The only shared pieces are
  neutral sites: the generic mine works and ley well, used by several peoples.

**Fixed.** Every Wellwrought building is now its own drawing, from their faction and lore docs:
square, arched and symmetrical; limestone ashlar, verdigris domes and copings, bronze ducts, aether
in seams, channels and lenses.

- **The halls:**
  - Wellhouse: a domed cistern-house between square wings, spilling aether into a basin;
  - Undercroft: adds vent stacks and arches;
  - Council Seat: adds lens pylons and a second drum.
- **The rest:**
  - Wrighting Floor: a plated wrought half-built under a gantry;
  - Mason's Lodge: dressed blocks and a hoist;
  - Bronze Kiln: a bottle kiln in bronze hoops;
  - Strider Gantry: a walker on jointed legs;
  - Undrunk Cloister: built round its sleeper's stone;
  - Kite Loft: a kite on a bronze boom;
  - Golem Pit: a plated golem rising from the pit.
- **The Spillgate:** a domed sluice tower with a forward-facing lens.
- **The Sluice Works:** a dressed-stone portal and a pump-house.
- **The Coping Wall:** flat-coped, with no merlons.
- **Construction:** their sites and frames use green bronze, not timber.
- **Ownership:** each building flies the owner's pennant.

The recast code is gone.

**Review:** first pass 3/5 (the Spillgate still a crenellated keep); second pass 3/5 overall, with
no Lionguard shapes left. The third pass answered its top fixes:

- bronze that weathering kept as metal, not timber brown;
- team pennants;
- plated constructs;
- wider pylons with lenses;
- fewer, larger arches;
- the cloister's glow at the stone's foot;
- the lens facing out.

## Closing pass: the finish line

The coordinator set the finish line: every inventory item fixed, or accepted with a reason, and an
independent reviewer scoring 4 or better.

### Last independent scores

| Item | Score |
|---|---|
| Wellwrought | 4 |
| Woods | 4 (no chunk seams after the 4×4 terrain chunks; plateau trees not too dark) |
| Village | 4 |
| Ley stones | 4 |
| Ley well | 4 |
| Battle effects | 4 |
| Lionguard | 4 (batch 2) |
| Cinderwaste vent | 3 |
| Wellwrights' Wheel | 3 |

### Closing-pass changes

- **Village:**
  - warm straw thatch lit on the left hip;
  - framed windows with a warm core and darker doors;
  - a chimney on the roof's slope;
  - a round well with a low frame, rope and bucket.
- **Ley well:** a faceted crystal in deep violet, a chipped leaning tip, deep violet runes, and no
  ley veins crossing it.
- **Map twists:**
  - the Wellwrights' Wheel on the Wheelfen's pier (the island was bare);
  - a cinder cone at every Cinderwaste vent, with a lit throat and a ring of fire when it erupts;
  - winter water in cold slate, not navy;
  - bog lights in eight motes.
- **Effects:** shots and caster motes cast a dithered ground shadow; blood spray is a step darker.
- **New tools:** `tools/audit/twists.mjs` captures every twist in both states;
  `tools/audit/battle.mjs` captures a mixed battle at 3×.

### §26. Accepted below 4, with reasons

1. **The Cinderwaste vent (3).** It reads as a vent: a dark cone with a fire-lit throat, a ring of
   fire when it bursts, and the burst warned by its smoke. The reviewer's last points:
   - the cone is small beside a tree;
   - the burst flames are identical sprites.

   A taller cone would stand over the units fighting round it: a vent is ground, 1×1 in the rules,
   and its blast reaches two tiles. The flames are the shared fire effect, owned by the effects
   code. Varying them is a change to every fire in the game, out of this pass's scope.
2. **The Wellwrights' Wheel (3).** It now reads as a water-wheel on its pier, where there was only a
   bare disc of earth. Two points are left:
   - **"A front-on wheel in an oval basin reads as a fountain":** the projection the whole game
     uses (top-down oblique, south faces shown) forces this. A wheel edge-on to the camera would be
     a thin line.
   - **"The pier is a featureless brown island":** the island is map ground from the Wheelfen's
     generator, not art. Dressing it in stone is a change to the map's ground for all its pathing
     and building rules.

   Both need a design call: whether the Wheel should be a building-scale object with its own
   footprint. They are not a paint fix.

## Ranked: what's left (historical: every item above is now closed in INVENTORY.md)

Ranked by how bad each item is and how often it is seen. Each has a short critique, to be expanded
when its batch is fixed.

1. **From the review:** the Tuskborn hut's team stripe and cyan eave (on every farm), the dark
   slab under the crowns at the south edge of woods, the headframe's footing, and the frame
   stage's bright fill and Tuskborn identity.
2. **Village cottages** (`hero/sites.ts` `cottage`, on most maps): the farms' old flaws, with bright
   tan thatch, a toy palette and flat walls.
3. **Ley stones and the ley well** (every base): flat pale pillars with no light direction on a
   dark disc. The ring of dots reads as a UI selection circle, not carved stone.
4. **Wellwrought limestone** (`hero/well.ts` recasts): its cream values sit above the rest of the
   world, close to the "no plaster stays pure white" line. It reads too bright and clean next to
   the grim Lionguard grey.
5. **Tuskborn hide huts and team trim** (farms, hall): a saturated team-blue rim runs round every
   hide dome, which makes the trim the loudest thing on the building.
6. **The damaged stage:** only a tint, scorch decals and fire. Walls and roofs never break, so a
   building at 20% looks like a clean building on fire.
7. **Cliffs** (`PixelTerrain.ts`): a grey cobble band under a flat pale top line, with no light
   direction or strata.
8. **Fixed (f1759fb, the unit-art session):** pure black pixels in Free Companies buildings. The
   cause was the wagon wheels' spoke gaps, drawn in colour 0, not the frame stage. Pixelcheck is
   clean.
9. **The lair:** a dark cone round a black mouth with two red eyes. The skull stakes are very small.
10. **Crate and relic:** 16px objects that are hard to read at 3×.
11. **Walls,** per people: not yet judged in a scene.
12. **Map-twist objects** (vents, tide fords, the mere, bog lights, the Tithe Wall, the wheel,
    canyon walls): not yet captured.
13. **Projectiles and effects:** not yet captured.
