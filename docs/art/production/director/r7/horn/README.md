# r7: the Gnash (horn)

The review scored the Gnash 3 for readability, 3 for buildings, 3 for cohesion and 2 for animation, against WC2.

`tools/audit/rolecheck.mjs --f horn` went from **14 flags to 0** (55 unit pairs, 120 building pairs, 11 units). Teamcheck holds at 0 flagged (30 sprites).

## Flags before

| what | measure |
|---|---|
| sapper ~ borrowed | sil 0.187 |
| mill ~ aviary, mill ~ workshop, aviary ~ workshop | sil 0.247, 0.221, 0.225 |
| stables ~ chapel | sil 0.184 |
| worker | attack reach 0.199 |
| ranged, caster, oldtusk | 1 attack pose each |
| cavalry | 2 poses, reach 0.104 (frames 2 to 4 one pose; death began with the idle) |
| siege | idle still, 1 pose, reach 0.014 |
| sapper, scout, borrowed | 2 poses (borrowed reach 0.137) |

## Units (`after-roles.png`, `after-anim.png`, `after-cav.png`)

- **Every attack winds up, strikes and recovers, in every facing.** The upper body leans with each weapon (back, then through, then settling). Each weapon's strike lands visibly:
  - the censer flares;
  - the rocket tube kicks with a backblast, then smoke;
  - the staff lifts and slams a ring of Bitterium at the foot;
  - the keg goes overhead, then is hurled low with the fuse alight;
  - the Borrowed Dead's claws rake in an arc.

  The Borrowed Dead now stand taller and gaunter, so they part from the sapper by silhouette.
- **The boar rider** (`before-cav.png` against `after-cav.png`):
  - Head-on, the boar was hidden under the rider. It now has a lit face, ears, snout and big tusks under the rider, who sits higher.
  - From behind, a broad lit rump and tail tuft show beneath the rider.
  - Attack: the glaive goes up, then thrusts with the boar's head down, then the head tosses (4 poses, reach 0.35).
  - Death: the first frame is a fall of its own. The forelegs fold, the head drops, the rider's arms fly up and the glaive is flung (death first 0.45). It no longer starts from the idle pose.
- **Beasts have their own idle** (`src/pixel/gnash/rig.ts`, four painted frames instead of the shared breath):
  - the boar snorts a puff and flicks its tail and ears;
  - the hogtillery's breech pulses and its muzzle smokes.

  Siege idle reach went from 0 to 0.034. The hogtillery fires with a muzzle flare and recoils, and its cradle carries the side's hide, so its team share is above 10%.
- **The Bladder (scout)** never attacks in play (range 0). Its attack frames are now a spotting flare: a flare goes up and the smoke drifts. This is honest motion for frames the role check measures, but players won't see it.

## Buildings (`after-roles-buildings.png`, `after-drums.png`)

- **The Power Drums** are drawn per plot, view only: `heroFor` takes the plot's `links`, as other peoples' farms do, and the sim is untouched.
  - There are four rigs, each also mirrored:
    - one drum under a gallows, with a tusk curling off each end of the bar;
    - twin drums under a long bar;
    - a drum raised on a log stand;
    - a broad drum in a ring of stones under a horned skull.
  - Every rig is always beaten (`work`, `always`): the beaters rise, strike with the head flaring green, and rebound, while sparks jump off the rod.
  - Each rig's closest other Gnash building is at sil ≥ 0.356.
  - `lighting.ts` no longer takes a Gnash drum's glow from the shared farm sprite.
- **Rocket Pit** (mill): a tall gantry with the great rocket upright. While working, its foot vents green smoke.
- **Alchemist Den** (workshop): a tall bronze stack over the still.
- **Hellipad** (aviary): its windsock mast moved to the left. These three changes mean the pit, the den and the pad are no longer one low shape.
- **Altar of Blood** (chapel): two great tusks rise open over it, so it no longer shares the Boar Pens' closed arch.
- **Refinery** (boiling vat) and **Bloodforge** (forge mouth and anvil sparks) have working motion too.
- Stature table rewritten:

  | sprite | before | after |
  |---|---|---|
  | cavalry | 3.875 | 4.375 |
  | mill | 8.25 | 9.75 |
  | workshop | 7.75 | 9.25 |
  | chapel | 8.25 | 9.75 |

## In play

`after-day-3x.png` and `after-night-3x.png` come from `tools/audit/director.mjs --f horn --e crown`.

## Left

- Head-on, the boar rider's torso is still small against the boar's face. The two now read apart, but a WC2 rider would show more chest.
- The mammoth still uses the shared breath at rest.
- The Yurt (hall), Boar Pens, Hand of Gnash, Hellipad, Altar, Shrine, Spirit Well, Temple, Raven Tower and the towers have no working motion yet.
