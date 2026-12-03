# Round 7: the Wellwrought Council (well)

`node tools/audit/rolecheck.mjs --f well`: **12 flagged before, 0 after.** `teamcheck --f well`: 0 before and after.

| | before | after |
|---|---|---|
| unit role pairs under the bar | melee ~ ranged (sil 0.28), melee ~ caster (sil 0.28) | none (closest: melee ~ caster 0.316, melee ~ ranged 0.365) |
| building pairs under the bar | mineworks ~ colossus (sil 0.22), barracks ~ arcane (sil 0.19), conduit ~ tower (shape 0.14), arcane ~ colossus (shape 0.15) | none |
| motion | worker attack reach 0.11 from behind; melee, siege, councillor deaths started standing; siege idle still and a 2-pose attack; sapper a 1-pose attack (reach 0.09); scout and councillor 2-pose attacks | every unit: idle 4 frames that move, attack 4 distinct poses (reach 0.49–0.86), death first frame 0.52–0.71 off rest, 3 poses |

## What changed

**Units** (`src/pixel/councilUnits.ts`)
- **Idle.** Every wrought hums at rest, in four states: lit, ley ebbing, ebbing and settled a row onto its knees, settled. The Lobber leaks a thread of steam from its mortar, the Parishield's ring nodes pulse, Parcival's lens glints, the Mangoose's crank ticks, and the Beadle's cracks ebb. Parcival was an engine (`STILL`) with one idle frame; it now has its own idle.
- **Attacks: wind-up, strike, impact, recovery**, with the body's weight in each (`BotSpec.atk`: how far the body drops, and its lean in profile):
  - the Mason rears back, swings through, drives the sledge down and throws stone chips, then draws it back up;
  - the Lobber braces on its knees, fires (the tube kicks, a ley flash at the muzzle), the shell leaves in smoke, and it rises;
  - Parcival plants and aims, leans into the charge, is thrown back a step by the shot, and lowers the cannon steaming;
  - the Parishield raises the ring as the ward flares out, then holds it and lowers it;
  - Ashlar raises the Lance, levels it, rocks back on the discharge, and lowers it;
  - the Mangoose crouches to crank, looses (the bolt flies off and the hull kicks back), rocks, and recranks;
  - the Beadle squats, rears up with its fuse lit, slams down blazing through every crack, and settles smoking;
  - the Torcher swings its lamp back and then throws it forward;
  - the Humming Kite rears back, pitches down as its lens fires, and rights itself.
- **Deaths start at once.** Struck, a wrought pitches back off its feet and its ley bursts out of every slot, then it drops to its knees, then it is a heap of stone with rubble. Flyers knock askew, drop, and crash.
- **Roles.** The Mason stands taller on longer legs and carries a sledge-headed maul. The Parishield is squatter, with its ring set higher.
- **The Ingeneer** (`wellUnits.ts`) heaves his lens over his head when striking from behind. This is `FigureSpec.heave` in `dollUnits.ts`, an additive option that only he uses. The other peoples' doll units fail the same facing-4 check; see "Left".

**Buildings** (`src/pixel/hero/well.ts`). `hero()` now passes each works a frame `t`, and the works draw their own motion (`hero.ts` `work`):
- **Mass Exactor:** the walking beam nods over the bore and ore runs down the sluice. It runs whenever the exactor stands on a live vein (`always`), and only on the built art, so thin and spent veins stay still. The Mark II does the same.
- **Wrighting Floor:** the forge breathes, sparks fly where the Mason's arm is fitted, and a pauldron rides up the new roof hoist. It also gains a smoking forge stack. Before the stack and hoist it was a coped box, the Cloister's silhouette.
- **Mason's Lodge:** the derrick hauls its block, and the mallet rises and falls on the banker.
- **Bronze Kiln:** the firemouth roars, and the glow at its neck goes with it.
- **Walker Gantry:** the fire licks and the chain sparks.
- **Cloister:** the sleeper's light swells and ebbs, and the ley wells round its plinth.
- **Kite Loft:** the kite strains up off its cradle.
- **Golem Pit:** the golem's light stirs.
- **Seat (all three tiers):** the lantern beats and the spill runs.
- **Ley well, Ward Generator and conduits:** these hum all the time.
- **Colossus site:** now a tower crane. The mast and jib stand high over the experimental, with a counterweight on the short arm. Before, it was a gantry on two towers, the same box as the Mass Exactor.
- **Conduit:** now a tapering needle on a stepped plinth with a lit eye in its bronze cap. Before, it was a straight post under a collar, the Spillgate's silhouette at a quarter of the size.

`src/core/stature.ts` was rewritten for the new heights: the Mason, the Wrighting Floor, the Colossus site and the conduit.

## Proof
- `before-*.png` / `after-*.png`: the rolecheck sheets.
  - `roles`: the roster idle in four facings at 3×.
  - `roles-buildings`: the buildings as built at 2×.
  - `anim`: each unit's idle, walk, attack and death in profile at 3×.
- `after-works.png`: each works' built frame, followed by its working frames, at 2×.
- `after-play-{day,night}-3x.png`: a Council army at 3× from `tools/audit/director.mjs --f well --e coin`, by day and by night.

Judged by eye against WC2/WC3:
- The attacks now read as blows, where before they were held poses. The Lobber's flash and smoke and Parcival's recoil read even at 1×.
- The deaths read as machines going down.
- The Exactor's nodding pump is the Council's best working motion.
- At 1× the wrought are still small. The idle settle is a single pixel, which reads as a hum rather than a breath, as intended.

## Left
- The doll back-view strike is weak for every people that uses dolls: rolecheck flags facing 4 on crown, coin and others. A shared fix in `dollUnits.ts` (the arm following its weapon from behind) is for whoever owns the doll. The Ingeneer's `heave` is his alone.
- The Lobber's braced arm crosses its legs in profile. It reads as a brace, but it could be cleaner.
