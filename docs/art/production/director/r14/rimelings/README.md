# Round 14: the massed Rimeswarm, graphite and one dorsal stripe

In a packed line the Hydrolisks were a pink mass carrying a red Y: lilac-grey hoods with the side's paint in thin
strokes. faction-homages took that to be the Rimelings at first. Two things in `src/pixel/rimeUnits.ts` drew it:
- the hood's webbing was mauve sinew;
- the team colour sat on thin parts. There were bars along the coil on either side of the body, which read as legs,
  and two team spines off the back. In profile, the dorsal ridge also ran on along the coil. Together these made the Y.

The fix:
- The hood webbing is now graphite, two steps of the hide.
- The coil bars are gone, and the spines are dark hide.
- The side is a crest up the hood's middle (head-on and from behind) and a solid plate down the back that stops where
  the body rises off the coil.
- The whole Rimeswarm hide is one value step down and greyer (graphite, less violet), so off the creep the swarm stays
  the darkest thing on grass by day.

No other unit leaked team colour onto thin parts: the Rimeling, Drain, Brineling, Lurcher, Cold Maw, Glacialisk,
Mutelisk and Overlorn each carry it on the back or a crest. They change only by the hide.

Checks:
- teamcheck: 0 flags, and 0 with `--cb`. The Hydrolisk's share is 12% (11% before) and its 3×3 now appears in 75% of
  facings (38% before).
- rolecheck: 0 flags. Rimeling ~ Brineling reads 0.686 (0.691 before), with the Brineling's bulb still the lighter.

- `mass-2x-*.jpg`, `mass-1x-at2-*.jpg`: main left, branch right; 80 Rimelings with Brinelings, Lurchers, Hydrolisks and
  Drains beside a Council line, by day and at night. The units shuffle for a quarter second between shots, so the two
  layouts differ a little.
- `hydrolisk-4x.jpg`: the Hydrolisks close up.
- `hydrolisk-seats.jpg`: the idle Hydrolisk in each seat, main on top.
- `drain-line-2x.jpg`: the AI's Drains at a vein with a Rimeling squad beside them.

## The flyers' mauve

faction-homages' follow-up: the Rimeswarm's violet comes only out of a mouth, an eye or a pore, which is the line
against the Night Elms in DISTINCTNESS.md. Two flyers broke it with mauve sinew membranes:
- The Mutelisk's wings are now dark hide, with a cold ice edge along the trailing side so they still read as membrane.
- The Overlorn's swollen belly is dark hide, with cold ice veins.

teamcheck shows 0 flags, with and without `--cb`; rolecheck shows 0 flags.

- `mutelisk-overlorn-4x.jpg`: four Mutelisks above three Overlorns; main left, branch right; day on top, night below.
  The units turned between the two shots, so the night row shows another facing.
