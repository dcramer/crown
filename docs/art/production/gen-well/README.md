# The Supreme Council in generated art, at 2× density

Every Council unit (every bot, Supreme Councillor Ashlar's suit and the Galvanic Colossus) and every Council building,
the Mass Exactor also as its Mark II. PixelLab drew them from our own sprites at twice our pixel density, and the game
shows them at the size ours have, as the Empire's, the Gnash's and the Night Elms' are (`docs/art/production/gen-crown/`
explains the engine side). The Coping Wall, the Colossus's site and the HUD busts stay ours.

## Plates

Each plate is one scene staged twice on seed 7: main's build on the left, this build on the right, under the real
grade. The HUD is hidden except in the 1280×720 shot. Rebuild them against two servers, with `'well'` added to `GEN`
in `src/pixel/genArt.ts` on this build's server:

```
node tools/gen-art/plates.mjs --people well --main <main's server> --url <this build's server>
PEOPLE=well python3 tools/gen-art/sheets.py docs/art/production/gen-well
```

| Plate | What |
|---|---|
| `base-{day,night}.png` | The base at the 1080p default zoom (4×): the Wellhouse, a Wrighting Floor, two Cisterns (the Council keeps no farm), Mech Masons and Lobbers |
| `town{a,b,c}-{day,night}.png` | Every Council building over three plates: the Wellhouse and its Marks II and III, the Wrighting Floor, Walker Gantry and Golem Pit (a); the Mason's Lodge, Bronze Kiln, Undrunk Cloister, Kite Loft and a Mass Exactor beside a Mark II (b); Cisterns, Conduits, the Ward Generator and Spillgates (c) |
| `fight.png` | Council vs Empire, 24 a side, four seconds into the clash. The Council fields Mech Masons, a Fat Golem, a Mangoose and the Colossus in front; Lobbers, a Parishield, a Parcival and Ashlar behind |
| `fight-teams.png` | The same fight on this build alone, the Council in red against a red Empire, then in teal (`--only teams`, on a dev server) |
| `crowd.png` | The roster but the Colossus mixed, half of them walking, for telling the roles apart at play size |
| `shot-1280x720.png` | A 1280×720 window as played, HUD on |
| `sheets-units-*.png`, `sheets-buildings-{a,b}.png` | The sheets themselves in team blue, for the Council owner to rule on |

## How it's made

The method is the Night Elms' (`gen-wild/README.md`, "How it's made"); what's new here:

- **Source.** `tools/gen-art/well/prompts.json` records every call: the edits, the imports, the clips, each reroll and
  why, the `hold`s, and per unit a `note` where the take needed more than the usual (the Fire Beadle, the Mangoose, the
  Colossus) and Ashlar's `start` (his back).
- **Machines in pixminimax.** Bots draw fire easily. Words that drew muzzle flashes, bursts and flames: anything about
  a weapon firing, and naming the Mangoose's bolt-thrower. Words that came back clean: "slides back a little in a short
  recoil… no flash, no fire, no smoke, no shot drawn; slow and solid, sharp and clear in every frame, the background
  stays empty". For a death, "is struck, sparks once, sags and topples onto its side, lying still at the end, its
  colours unchanged; nothing else appears"; "lying still and dark" drew black wrecks. Where the fault was one frame,
  `hold` shows the next frame instead (the Parcival's north attack, four of Ashlar's).
- **The Fire Beadle** drew fire and bursts from its cistern in every pixminimax attack whatever the words, so its
  attack is v3's crouch (and pixminimax's small bob facing south, where v3 turned it).
- **Ashlar's back.** The first edit drew a cockpit and pilot facing north. A second edit of our north cell, "seen from
  directly behind… no cockpit, no pilot", drew a vented back; its plates came back hollow, so ours' team pixels were
  keyed back in before his north walk, attack and fall were drawn from it (pixminimax's custom start frame).
- **The Colossus** was edited from our south and north cells; v3 drew the other facings on import.
- **Hollow team plates.** An edit sometimes draws a magenta plate as a ring or speckle. Before import, a hole with four
  magenta neighbours, or a speck with five, takes their mean (the Fire Beadle, twice).
- **The Mass Exactor's Mark II** is its own sheet, `mineworks-1`: `genBuilding` picks it from `links` 1, which
  `render/Looks.ts` sets on a Mark II.
- **Spend.** The Council took about 420 generations of the Tier 2 subscription's 5,000 for the cycle (2,998 used in
  all, the Empire's, the Gnash's and the Night Elms' included). Credits untouched ($14.31).

## Known gaps

- **Building values run a little darker**, as the Night Elms' do but less: `PEOPLE=well python3 tools/gen-art/value.py`
  puts every building at 0.75–0.96 of ours, the Cistern (0.75) and the Kite Loft (0.77) darkest. None passes the cap.
- **Team colour** (`share.py`, the placeholder's share of the figure over idle, walk and attack, against ours, which
  for most bots is baked red): within 0.8–1.3 for all. The Mech Mason (1.30) and the Torcher (1.31) run heavy, the
  Ingeneer and the Humming Kite (0.83) light.
- **Clip faults left in.** What's left reads at play size:
  - Torcher: it shrinks a little as it falls, facing east.
  - Ashlar: a spark or two at the lance on his south and south-east attacks (most cut as loose pieces).
  - The deaths keep a few spark specks (cleaned down to 6 texels).
- **Construction.** A Council building rises from its plan (the Ingeneers' beams); the plan and the rise are ours,
  doubled.
