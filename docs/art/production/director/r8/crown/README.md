# Round 8: the Empire's units read apart

The brief: the Villein and the first-Age Militia were one man walking away (`crop-villein-vs-militia.png`), and 27
Empire pairs and 4 motion flags sat in `OPEN`. All 31 are out of `OPEN`. `rolecheck --f crown` flags nothing, two
pairs are passed by eye (below), teamcheck flags 0 and the art test passes.

## Sheets (before left or top, after right or bottom)

- `march-3x.png` and `march-2x.png`: the same Empire army in a real game on the real GPU, Villeins and Militia in
  alternate files up front. Each is shot walking away and then side-on, by day and at night, in the first Age and the
  last. The before is `origin/main` at 2adec2a; the after is this branch. 2× is gameplay zoom.
- `roles.png`: `rolecheck --sheet`, every Empire unit in every facing and every Age's kit.
- `anim.png`: `rolecheck --anim`, the attack and death strips.

## What changed

- **Villein:** a straw brim wider than his shoulders with a dyed crown, a shorter body, and a pale linen apron. The
  basket sits on his back from the shoulders to the waist, under a dyed cloth; it is hidden head-on. His mattock
  crosses his chest. Walking away he is a pale bar over a wicker back. The Militia is blue to the top with a club
  above him.
- **Militia:** in profile the round shield is held in front of him. Slung behind, it sat exactly where the Villein's
  basket does, and that was the review's "brown blob beside" him.
- **Man-at-Arms, Long and Longer Swordsman:** the blades are sloped, and the Longer's greatsword is shouldered on the
  diagonal. A vertical blade over the helm had read as a bow stave.
- **Archer:** the bow is held a pixel further out.
- **Crossbowman:** a taller and wider pavise. A new strike plants the board and shoots over it: head-on he shoots at
  us, and walking away the bare board stands with the crossbow showing above it.
- **Longbowman:** a team hood and cape over an undyed jack. Head-on and from behind the bow is in the off hand
  (`FigureSpec.offHand`, opt-in, used by the Empire alone). The stake is longer in profile.
- **Sapper:** a bigger keg, held in the off hand.
- **Monk:** a broader robe. The crook is lifted and held out, so his Hymn no longer clips at the top of the cell.
- **Knight, Cavalierish and Paladin:** the charge gallops. Each attack frame takes a stride of the mount, and the
  lance hand reaches forward.

## Numbers (sil / read, bar 0.30 / 0.45)

| pair | before | after |
|---|---|---|
| worker ~ melee:1 | 0.253 / 0.649 | 0.331 / 0.725 |
| worker ~ ranged:4 | 0.191 / 0.591 | 0.358 / 0.667 |
| worker ~ sapper | 0.290 / 0.622 | 0.335 / 0.705 |
| melee:1 ~ ranged:1 | 0.243 / 0.482 | 0.315 / 0.565 |
| melee:2 ~ ranged:4 | 0.149 / 0.494 | 0.321 / 0.621 |
| melee:2 ~ caster | 0.239 / 0.525 | 0.401 / 0.675 |
| melee:3 ~ caster | 0.241 / 0.643 | 0.394 / 0.708 |
| ranged:1 ~ sapper | 0.189 / 0.635 | 0.423 / 0.732 |
| ranged:2 ~ sapper | 0.171 / 0.667 | 0.405 / 0.759 |
| ranged:2 ~ longbow | 0.257 / 0.448 | 0.348 / 0.504 |
| ranged:4 ~ longbow | 0.295 / 0.484 | 0.313 / 0.647 |
| melee ~ ranged:1 | 0.282 / 0.552 | 0.309 / 0.526 |
| worker ~ melee (the review's case) | 0.321 / 0.689 | 0.321 / 0.683, diagonals 0.30 to 0.44 |
| melee ~ longbow | 0.287 / 0.575 | 0.299 / 0.621, passed by eye |
| worker ~ melee:3 | 0.352 / 0.736 | 0.290 / 0.688, passed by eye |

The other 16 flagged pairs all clear 0.30 and 0.45 too: the before and after rolecheck tables are in this round's
scratch.

Motion (attack reach, bar 0.20):

- Crossbowman: 0.098 → 0.206.
- Knight: 0.199 → 0.357.
- Cavalierish: 0.177 → 0.324.
- Paladin: 0.180 → 0.335.

Team share (teamcheck, worst seat): the Villein is 10% or more with a 3×3 patch in 3 of 8 facings. Teamcheck flags 0
Empire sprites.

## Passed by eye (`PASSED_BY_EYE` in src/pixel/artcheck.ts)

Both fall short only walking away, at 0.29 in that single facing:

- **Villein and Longer Swordsman:** a straw brim wider than his shoulders over a wicker basket, against a steel helm
  with a greatsword's blade up past it. The pair can't be confused in `march-3x.png`, age4-day-away.
- **Militia and Longbowman:** a round board and a club, against a stave taller than the man.

The first of these fell from 0.35 when the Longer's blade went diagonal, the change that cleared his pairs with the
Crossbowman, the Imperious archer and the Monk.

## Verdict by eye

In a real battle at 2× and 3×, by day and at night, every Empire unit reads apart from every other from behind and
side-on. The Villein reads by his brim and the basket on his back, the Militia by his club and the board held before
him. The Crossbowman's pavise from behind is the plainest silhouette on the field.

Perf A/B, night, 600 on screen (main → this branch): 55.4 → 56.3 fps, GPU 0.92 → 0.89 ms, draws 47 → 45. That is
parity.
