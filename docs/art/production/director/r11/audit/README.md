# Round 11: units and animation, audited

An audit, not a fix: no game code changed. Shot on main at c7dfa50d (dev server, real GPU, 1920×1080, HUD hidden).
The last review scored units 3 of 5 and animation 3 of 5. This is the evidence for choosing what to fix.

## The sheets

| Sheet | What |
| --- | --- |
| `<people>-fight.png` | The people's whole roster (artcheck `ROSTER`, the core kinds doubled or tripled) in blue against another people in red, on the Vale. Top row by day, middle row at night; each row is the armies drawn up at 3× with every unit's key under its feet, then contact, then the melee at 3×. Bottom row: the melee at 1× as shot and its middle enlarged 3× (nearest), by day and then at night. |
| `<people>-seq.png` | The day melee at 3×, a tenth of a second a frame, 1.2 s in all. |
| `<people>-anim.png` | Every unit's idle 4, walk 4, attack 4 and death 3 frames in the five drawn facings (S, SE, E, NE, N; the west is the east mirrored). The 1× strips are on the left and the 4× strips on the right. A gold tick marks the frame on screen when the blow lands. A red frame marks a facing drawn the same as one above it. Each block's line gives its numbers. |
| `anim-table.txt`, `anim.json` | Those numbers for all 73 units. |

The pairings are crown v horn, horn v crown, wild v well, well v coin, coin v rime and rime v wild. Every people appears once in blue and once in red.

Tools, all new and in `tools/audit/`:
- `roster-fight.mjs`: the staged fight;
- `roster-sheet.py`: the fight and sequence sheets;
- `anim-strips.mjs`: the strips and their numbers.

Supporting measures:
- `rolecheck.mjs`: 0 flagged, 433 unit pairs;
- `crowd.mjs --no-shots`: team share per people.

A caveat on the stills: `game.simulate()` steps the sim but not the view's frame clock. In the 3× stills, the dead have not yet darkened or sunk as they would in play, and a walker's frame is whatever the last real frame left. The sequences run in real time and don't have this problem.

## How the view times the frames (src/pixel/sprites.ts unitModel.animate, entities/Unit.ts)

- **Walk.** A frame every 1/max(4, 3.2·speed) s (sprites.ts:530). Every ground unit therefore moves **10 px at 1× per four-frame cycle**, at any speed over 1.25, whatever its legs draw. Infantry cycle 2.5–3 times a second (5–6 steps a second), horses 3.7–4.75, siege 1.2–1.5.
- **Attack.** The strip plays over twice the wind-up, min(0.42, cooldown·0.35) (Unit.ts:832). Frames last 175–210 ms. **The blow lands at the start of frame 2** (Unit.ts:845, floor(0.5·4)). The unit then stands 0.3–0.56 s at rest between blows; siege stands 3.7 s.
- **Death.** Frame floor(dead·n·1.4), with `dead` rising 1.2 a second (Unit.ts:1334, sprites.ts:522). **Three frames, standing to flat in 0.4 s**; a titan takes 1 s. The body then lies about 22 s (pixel/corpses.ts).

## Findings by people

**Empire (crown).**
- **Silhouette and read.** Strong at 3× and 4×: knights, lion knight, trebuchet and monk are each their own shape. The Age 0 militia, archers and villeins are tan men with the team colour only on the tabard. At 1× they are told apart by the bow alone. The closest pair is worker ~ melee:3 (sil 0.29, passed by eye).
- **Facings.** All 5 drawn for every ground unit. The falcon scout and the flyer have 3.
- **Walk.** Arms and legs swing; the feet draw 12 px a cycle against 10 travelled, so they plant. Exceptions: the Longbowman's feet draw 4 px (he slides 2.5×) and the Monk's robe draws none.
- **Attack.** The thrust is frame 2, on the hit. The archer draws on f1, looses on f2 and draws again on f3, which reads as a second draw but not a second shot.
- **Death.** 16 of 17 have 2 poses: a reaction, then flat (f2 is f1 with blood). Horse corpses (cavalry, Lion Knight) are one side-on lump in every facing.

**Gnash (horn).**
- **Silhouette and read.** At 3× the horned axemen, rocket men, boar riders, balloon and cannon all read, and the team dye reads by day and at night (11% share).
- **Facings.** 9 of 11 have 3: every figure shows its side for SE, E and NE. Only the beasts are turned.
- **Walk.** The Shaman (caster) has one walk pose and glides. The Old Tusk's feet draw 2 px.
- **Attack.** All 11 show their last frame as their second (f3 = f1). The Gnash painters draw the strike, the rocket's flash and the staff's slam on step 1 (gnash/folk.ts, the `st === 1` flare and slam). With the rig's [0, 1, 2, 1] order (elms/rig.ts:65), the strike shows one frame before the blow lands, then the follow-through shows when it lands, then the strike again. **The rocket men flash twice per shot**; see horn-anim, block `ranged`, S row, attack columns.
- **Death.** The rig's death: the body buckles, then the walk pose is laid on its side, still mid-stride with its weapon in hand. Melee ~ worker corpses are 0.21 apart.

**Night Elms (wild).**
- **Facings.** 6 of 11 have 3: the figures. The beasts and flyers are turned.
- **Silhouette and read.** **The three infantry kinds are one tall dark hooded column.** They are the closest trio in the game: ranged ~ caster sil 0.304, read 0.506; melee ~ caster 0.305 / 0.541; melee ~ ranged 0.316 / 0.551; the bar is 0.30 / 0.45. See wild-fight, red side in rime-fight's top-left panel. By eye, they are also the darkest army at 1× by day (wild-fight, bottom left).
- **Walk.** Ranged, caster and sapper draw 2–4 px of feet a cycle and slide 2.5–5×.
- **Attack.** The same [0, 1, 2, 1] order as the Gnash, and the rig names step 1 the strike: 10 of 11 repeat f1 on f3.
- **Death.** The rig's laid-down walk pose. Melee ~ ranged corpses are 0.19 apart; only the Company's two guns lie closer (0.15).

**Council (well).**
- **Facings.** 9 of 10 have 3.
- **Walk.** Chunky boots, 4 poses, but the feet draw 18 px a cycle against 10 travelled, so they paddle at 0.56×. The head-on walk barely moves. The sapper has one walk pose and glides; the scout has two.
- **Attack.** The best contact frames in the game: the hammer's ground pound with debris and the mortar's shell both fall on f2. No repeated frames.
- **Death.** 3 poses.
- **Team colour.** The red panels look heavy, but measure 10–15% of each unit, the same as everyone else.

**Company (coin).**
- **Facings.** 5 for the men; the gun and the Ribald have 4.
- **Walk.** The feet plant.
- **Attack.** The pistol and musket flash on f2, the hit.
- **Silhouette and read.** **Five kinds are one man in a coat and a hat**: melee, ranged, worker, sapper and caster differ only by what they hold. At 1× they are told apart by position alone. Melee ~ sapper sil 0.305, and siege ~ ribald read 0.457, the lowest in the game.
- **Cavalry.** Walks at 19 fps, 4.75 cycles a second, the fastest legs in the game.
- **Death.** 9 of 12 have 2 poses, and the horse corpse is the side-on lump.

**Rimeswarm (rime).**
- **Facings.** 11 of 12 have 3; only the caster has 5.
- **Silhouette and read.** The small bugs (worker, melee, sapper) read alike at 3×, beetle backs in the team colour. Melee ~ sapper sil 0.304.
- **Walk.** Worker, siege, caster and Wearer draw 0–4 px of feet. Melee and sapper cycle 4.4–4.6 times a second, which suits insects.
- **Attack and death.** No repeated frames, and deaths have 3 poses. The Hand's fist holds on f2 and f3.
- **Team colour.** The highest of its lit pixels at 24%, but the dark carapace carries it well.

## Candidate issues, ranked by what they cost a player reading a battle

1. **Walk cadence ignores the body.** Every unit moves 10 px at 1× per cycle, whatever its legs draw.
   - Robed and legless units skate: Shaman, Old Tusk, Elms ranged, caster and sapper, Rime worker, siege, caster and Wearer, Monk, Longbow, Council sapper. Their feet draw 0–4 px.
   - Big striders paddle: Council infantry 18 px, the Hild 26 px.
   - Infantry take 5–6 steps a second, and horses 3.7–4.75 strides a second (Company horse 19 fps).
   - **Cost:** the whole army buzzes, and moving and standing units are hard to tell apart in a crowd.
   - **Fix:** small. In sprites.ts:530, drive the walk frame by distance travelled over each unit's drawn stride, measured once from its frames as `anim-strips.mjs` does.
2. **Deaths pop.** Standing to flat in 0.4 s, and 2 poses for 36 of 73 units (Empire 16, Company 9, Elms 6, Gnash 3, Council 1, Rimeswarm 1). The Gnash and Elms corpses are the walk pose laid flat. Horse corpses are one lump in every facing.
   - **Cost:** losses are the read that matters most in a fight, and a 0.2 s change in a crowd is missed.
   - **Fix:** small for the timing (sprites.ts:522: give soldiers the titans' slower fall, about 0.8 s). Medium for a real middle pose (elms/rig.ts die; empireUnits / doll die).
3. **Gnash and Elms blows show the strike before the hit and again after it.** 21 units. The rocket men flash twice per shot.
   - **Cost:** fire rate reads doubled, and a blow can't be timed to its hit.
   - **Fix:** small. The step order in elms/rig.ts:65 (the default) and the Gnash painters: strike on f2, for example [0, 0, 1, 2].
4. **Three facings for 39 of 73 units**: the Gnash, Elms figures, Council and Rimeswarm. SE, E and NE all show the side view, so half of all headings show a facing 45° off. Beside the Empire and Company, which draw five, these peoples look stiffer.
   - **Fix:** large to paint three-quarter views. Medium as a stopgap, giving figures the `turned()` the rig already gives beasts (elms/rig.ts:60, councilUnits.ts, rimeUnits.ts).
5. **Same-shape rosters at 3× and 1×.**
   - The Elms infantry trio, the Company's five coat-and-hat men and the Rimeswarm's small bugs.
   - All pass the role bar (0 flagged), but read only by held item or position in a melee.
   - **Fix:** medium, per people (wildUnits / elms, companiesUnits, rimeUnits).
6. **Elms dark at 1× by day.**
   - By eye, the army is the lowest in value on grass (wild-fight, bottom left). Not measured.
   - **Fix:** small to medium (elms palette).

## Expected problems that turned out fine

- **Team colour flooding:** 10–14% team share in every people (crowd.mjs). Teamcheck was 0 at the round 10 close.
- **Wind-up and reach:** every attack leaves rest before the hit (wind-up change ≥ 0.17) and reaches past the role bar (rolecheck 0 flagged).
- **Contact frames:** the Empire's thrust, the Council's ground pound and the Company's muzzle flashes land on the hit.
- **Missing frames:** none. Every ground unit has idle 4, walk 4, attack 4 and death 3 in all eight facings.
- **Idles:** every ground unit breathes.
- **Foot-planting** for the Empire's, Company's and Council's worker and line (0.83).
