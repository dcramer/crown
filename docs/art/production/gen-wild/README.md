# The Night Elms in generated art, at 2× density

Every Night Elms unit look but the Whisp, every uprooted ancient, and every Night Elms building. Switched on 2026-12-08, with the owner's and the coordinator's OK; the plates were retaken then, against main with the Empire and the Rimeswarm on. PixelLab drew them
from our own sprites at twice our pixel density, and the game shows them at the size ours have, as the Empire's and
the Gnash's are (`docs/art/production/gen-crown/` explains the engine side). The Whisp, the Bramble Hedge and the HUD
busts stay ours.

## Plates

Each plate is one scene staged twice on seed 7: main's build on the left, this build on the right, under the real
grade. The HUD is hidden except in the 1280×720 shot. Rebuild them against two servers, with `'wild'` added to `GEN`
in `src/pixel/genArt.ts` on this build's server:

```
node tools/gen-art/plates.mjs --people wild --main <main's server> --url <this build's server>
PEOPLE=wild python3 tools/gen-art/sheets.py docs/art/production/gen-wild
```

| Plate | What |
|---|---|
| `base-{day,night}.png` | The base at the 1080p default zoom (4×): the Tree of Strife, an Ancient of Woes, two Moonwells (staged full: a new one starts waning, which is ours), Druids of the Clause and Sentinels |
| `town{a,b,c}-{day,night}.png` | Every Night Elms building over three plates: the three Trees, the Ancients of Woes, Lure and Wynd (a); the Bowyer's Glade, Haunter's Hall, Nightsabre Den, Altar of Elderly, Ancient Prosecutor and Entangled Vein (b); the Wellspring, two Moonwells, and a Tree of Strife, an Ancient of Woes and a Prosecutor uprooted and walking (c) |
| `fight.png` | Night Elms vs Empire, 24 a side, four seconds into the clash. The Night Elms field Druids of the Clause, a Bear of the Clause, a Green Warden, a Hauntress and a Woken Oak in front; Sentinels, a Druid of the Talion, a Priestess of the Gloam and a Mountain Gaunt behind |
| `fight-teams.png` | The same fight on this build alone, the Night Elms in red against a red Empire, then in teal (`--only teams`, on a dev server) |
| `crowd.png` | The whole roster mixed, half of them walking, for telling the roles apart at play size |
| `shot-1280x720.png` | A 1280×720 window as played, HUD on |
| `sheets-units-*.png`, `sheets-buildings-{a,b}.png` | The sheets themselves in team blue, for the Night Elms owner to rule on |

## How it's made

The method is the Empire's and the Gnash's (`gen-crown/README.md` and `gen-horn/README.md`, "How it's made"); what's
new here:

- **Source.** `tools/gen-art/wild/prompts.json` records every call: the edits, the imports, the clips, each reroll and
  why (`rerolls`), the facings dropped from a reroll that came out worse (`drop`), and the Night Owl's start images.
- **Clips in pixminimax** from the first unit on. Words that drew swooshes and arcs: "slashes", "rakes", "swings… a
  crushing blow". Words that came back clean: a "jab", a "thrust", "pushes slowly forward… slow and solid… sharp and
  clear in every frame… the background stays empty", and for the ancients "lifts one root leg and stamps it down".
  Facing north-east and north, "seen from behind… never turns around".
- **The uprooted ancients.** An ancient's look is the building it got up from (`ancient-<building>`, its `unitVariant`).
  Each was edited from our south cell alone (the north is the same image, as in ours), and v3 drew the other facings
  on import. Each has an idle, a four-frame walk and attack (the stamp) and a three-frame fall.
- **Processing.** `tools/gen-art/process.mjs` with `PEOPLE=wild`. New: a unit's `rubble` in prompts.json, the size
  under which a loose piece in an attack goes (20 texels by default). The Mountain Gaunt's throw and the ancients'
  stamps scatter pebbles at their feet; `rubble: 400` cuts them. And a unit's `hold` (`{"attack/east": [2]}`): those
  frames show the next one instead, for a blow that's good but for a streak in one frame (the Gaunt's throw).
- **The owner's redos** (2026-12-08):
  - **The Druid of the Clause** came back with an antlered head-dress, and antlers are the Green Warden's alone. He was
    edited again: a hood rising to one point, and his two bear-claw gauntlets on long arms (the right raised, the left
    low). The first take is kept under `superseded` in prompts.json. The edit left holes in his tabard; they were
    filled before import (a hole with four magenta neighbours, a speck with five, takes their mean).
  - **The Hauntress facing north** was one flat field of team colour, as ours is. The input was repainted before a
    second edit: team colour kept on the hood and a cloak to the saddle, the rest pale cat. Her north walk, attack and
    fall were drawn from that start (`walk-n`, `attack-n`, `die-n`, pixminimax's custom start frame). Team colour is
    now about a tenth of that facing; the cat is most of it.
- **Spend.** The Night Elms took about 600 generations of the Tier 2 subscription's 5,000 for the cycle (2,576 used in
  all, the Empire's and the Gnash's included). Credits untouched ($14.31).

## Known gaps

- **The Whisp** stays ours: a glowing wisp drawn by its own code (`src/pixel/whisp.ts`), not a doll to redraw.
- **The Moonwell's stages and the Entangled Vein's `thin` and `spent` looks** are ours, doubled; their full looks are
  generated.
- **Building values run darker.** `PEOPLE=wild python3 tools/gen-art/value.py` holds the Wellspring, the Altar, the
  Tree of Strife and the Entangled Vein within about 20% of ours; the rest are 0.53–0.78 of ours, the Ancient of Wynd
  (0.53), the Haunter's Hall (0.56) and the Nightsabre Den (0.59) darkest. Bark and dusk-blue leaves against our paler
  wood. None passes the cap.
- **Team colour** (`share.py`, the placeholder's share of the figure over idle, walk and attack, against ours): the
  Sentinel (0.70) and the Ancient of Lure (0.63, its moss hides the pennants facing north-east) run light; the Bear of
  the Clause (1.72), the Tree of Aches (1.92) and the Ancient of Wynd (2.10) heavy. The Woken Oak and the Ancient of
  Woes have no team paint in ours; the gen adds a sash and a drape.
- **Clip faults left in.** What's left reads at play size:
  - Mountain Gaunt: a little dust attached at its feet on the south-east and north-east throws.
  - Hauntress: a pale blur along the glaive on the south-east and east attacks.
  - Priestess of the Gloam: she stands up in her saddle for one south attack frame.
  - The deaths keep a few leaf and dust specks (cleaned down to 6 texels).
- **Construction.** A building's site and frame are ours, doubled, as the Empire's.
