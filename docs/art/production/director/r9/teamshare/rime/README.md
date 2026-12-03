# Round 9: the Rimeswarm's team colour as trim

`before-after.png` puts main (09ff654) on the left and this change on the right. It shows a packed Rimeswarm army of 30 (Rimelings, Hydrolisks, a few Drains, Brinelings and Defrosters) against an Empire army, packed at 4×, 3× and 1× by day and at night, and then the clash at 1×. It was shot with `tools/audit/crowd.mjs` on the real GPU. `idle-before-after.png` shows the five crowd units' idle frames (head-on, profile, from behind) in red and blue at 8×. In it, each "before" row sits above its "after" row.

## What changed (`src/pixel/rimeUnits.ts`)

- **Every beast in the line.** Team paint is in the ramp's middle steps: a step lighter where lit, deep at the foot, never the pale steps. The crest's points are frosted (ice) instead of the palest team step. The bone band under the back is a little wider and lit a step above the paint, so the paint is never the lightest thing on a beast.
- **Hide.** Its lit steps are lifted a little (graphite with a breath of violet, still the darkest mass). A lit flank now reads as a form beside its neighbour, not as one black field. Frost catches the top edge of the Rimeling's head, the Drain's head and the Hydrolisk's coil and neck.
- **Hydrolisk.** The hood is team webbing between bone struts (every other rib runs on out from the throat), not a whole disc of paint. Its bone throat is lighter.
- **Drain.** The dragging abdomen (in profile and from behind) is banded in bone, not team. The dome's team back is a smaller share.
- **Brineling.** The team cap covers the crown of the sac only, and the pale ice sac carries the rest.
- **Defroster.** The tabard uses the art pack red's three deep steps. Its pale top step was the lightest red in the swarm.
- **Unchanged on purpose.** The Mutelisk, the Overlorn, Hild and the Hand keep the pale steps (`pale`). They fly or stand alone and never pack into a line, and in deep teal the Mutelisk's mid steps fell to ΔE 20 at night. The Lurcher, the Cold Maw and the Glacialisk take the new values but keep their area.

The ART-BIBLE's Rimeswarm team rule now says this.

## Numbers

**Crowd** (`crowd.mjs --f rime --e crown`, seat 1 red; day and night give the same numbers because the measure reads the sprite art):

| | before | after |
|---|---|---|
| team share of the crowd's pixels | 15% | 13% |
| of its lit pixels (L* ≥ 30) | 35% | 24% |
| front / side / back, share | 15 / 13 / 18% | 13 / 12 / 15% |
| front / side / back, of lit | 32 / 32 / 40% | 23 / 23 / 27% |
| per unit: melee, ranged, worker, sapper, caster | 13, 11, 15, 21, 12% | 12, 10, 12, 15, 12% |
| paint in masses shared by two or more men | 38% | 37% |

The lit share stops at 24%, short of the 8–10% asked for. Each unit is already at or near teamcheck's 10% floor (the Hydrolisk at 10%, the Rimeling at 12% with a 3×3 in only 25% of its facings), so the area cannot fall much further. Red's middle step (`#8c1712`) sits at L* 30.4, exactly on the measure's line. Darker paint would make the number drop without the eye seeing any difference, so I didn't chase it.

**Teamcheck** (worst of eight seats: share · facings with 3×3 · ΔE day/night), 156 sprites, 0 flagged before and after:

| unit | before | after |
|---|---|---|
| Drain | 15% · 88% · 33/37 | 12% · 88% · 28/29 |
| Rimeling | 13% · 25% · 35/29 | 12% · 25% · 35/29 |
| Hydrolisk | 11% · 88% · 36/39 | 10% · 88% · 31/29 |
| Brineling | 21% · 100% · 26/28 | 15% · 75% · 28/25 |
| Defroster | 12% · 100% · 38/40 | 12% · 100% · 27/31 |
| Lurcher | 18% | 17% |
| Cold Maw | 19% | 18% |
| Glacialisk | 17% | 16% |
| Mutelisk, Overlorn, Hild, Hand | 17, 18, 11, 20% | 17, 18, 11, 20% |

**Rolecheck:** `rolecheck.mjs --f rime` gives 66 unit pairs, 66 building pairs and 12 units checked, 0 flagged. The role check in `npm test` (`tests/art.test.ts`) passes.

## Verdict by eye

- **At 4× and 3× by day.** The red is a deep crimson set on each beast as a mark: a back and crest, a hood of webbing between struts, a cap. It no longer reads as orange discs, and every beast has a pale bone band or frost above its dark hide. The Hydrolisk's hood is still the largest red on the field, but it is now struts and webbing.
- **At 1×.** The swarm reads as dark beasts flecked with crimson, not one red sheet. The bodies still touch as a dark mass, which is the people's look (dark chitin). Their lit flanks show a little more than before.
- **At night.** The moonlit grade lifts the hides, so the lifted hide reads violet-grey and each beast is a form. The red stays saturated but deep, and less glaring than main's orange-red. The red outlines at the feet come from the shared outline pass, which I didn't touch.
- **Clash.** Red Rimeswarm against blue and tan Empire reads apart at a glance at 1× by day and at night.
- **Still open.** The biggest lever left is the body, not the paint. The Rimeswarm stays near-black by design, so its trim will always be most of what is lit. Going further means a lighter chitin: a decision for the faction's look.
