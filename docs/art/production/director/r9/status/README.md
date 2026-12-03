# Round 9: a status shows for as long as it lasts

The review's case (`37c_longwinter_strip.png`): Hild's Long Winter freezes every foe around her for 3 s, and after
the cast flash nothing on them said so. A Frozen unit now stands glazed in ice in a crust of it, until the thaw.

The audit found eleven unit statuses that change how a unit fights or moves and showed nothing on the unit (or only
a few motes). Each now has a look, read every drawn frame from the unit's plain sim state (`src/render/statusLook.ts`),
so it shows the same online, in a replay, to a late joiner and to a unit coming out of the fog.

## Sheets (before above after)

- `strips-3x-day.png`, `strips-3x-night.png`, `strips-1x-day.png`, `strips-1x-night.png`: every status on a knot of
  four units of mixed peoples (two untouched soldiers standing in it), eight moments from the cast to just after it
  ends (3 s; a slap lasts 5). The 1× crops are shown at 2× nearest-neighbour. Made by `tools/audit/status-plate.mjs`
  and `tools/audit/status-sheet.py`, paused and seeded, against main's build and this one.
- `longwinter-crowd-3x.png`, `longwinter-crowd-1x.png`: the review's case in a crowd. Thirty Rimebound and thirty
  Lionguard locked in melee, Hild casting Long Winter in the middle, at 0.3, 1, 2.5 and 3.4 s, by day and at night.

## The statuses

Disables read stronger than boons. Where two take the same place, one wins: body Frozen > routed > stampeding >
chilled > warded > bloodraged > drummed; feet ice > roots > haste; head dazed > panic. A Frozen unit shows nothing
over its head.

| Status (source, sim state) | Look before | Look after | Verdict by eye |
|---|---|---|---|
| **Frozen** (Long Winter 3 s; three chill stacks on rime 2 s; `frozenUntil`) | 8 motes a second, green (`magicMote` fell through to the Gnash's colour); nothing on the body | The figure glazed in ice (values kept as steps of blue to white, ink deep blue, frost on its top and sides, a glint here and there; its side's paint keeps a share), standing in a crust of ice shards that grows up in 0.2 s, cracks in the last 0.5 s and bursts in ice motes at the thaw. Flyers take the glaze only. | Fixed. The strongest look on the field: a frozen knot reads as a block of ice at 1× in a crowd, day and night, and is gone the moment the freeze ends. |
| **Chilled** (Rimeswarm blows, 1-3 stacks, slower; `chill`, `chillUntil`) | Green motes, one a second a stack | A thin cold glaze by stacks, frost along its top at three; ice-blue motes | Reads as cold, well under Frozen. |
| **Rooted** (Briar Ward 2.2 s, Entangle 4 s; `rootedUntil`, new `rootsUntil`) | Lavender motes | Roots of tan bark and moss wound up to the knees, growing in and going dry in the last 0.5 s | Reads at 1× by day; quieter at night but there. |
| **Dazed** (Nell's Mounted Charge 1-2.5 s, a bog light 5 s; `rootedUntil`, new `dazedUntil`) | Nothing | A ring of three stars turning round the head | Reads at 1× and 3×. |
| **Routed** (Tuskborn mob, 4 s, deaf to orders; `routUntil`) | Nothing | Colour drained, pale with fear (its side's paint keeps more), two beads of cold sweat flicking off the head | Reads; a running, grey knot. |
| **Stampede** (a Great Tusker bolting from fire, 3 s; `stampedeUntil`) | Nothing | A fire-orange flicker round its edges, and the sweat | Reads at 3×; faint at 1× (the beast's own panic, not a foe's disable). |
| **Bloodrage** (Bloodrage 30 s, Blood Drum 6 s; `bloodrageUntil`) | Red motes | Motes kept, plus a throbbing red edge and a faint flush | A boon: quiet. Weak on a red side (red on red); clear on any other. |
| **Drummed** (near a Great Tusker, ×1.15; `drummedUntil`) | Nothing | A red beat along its top twice a second | The quietest: an aura's boon, seen when looked for. |
| **Warded** (the Council's Ward, soaks 60 for 30 s; `ward`, `wardUntil`) | The cast's burst only | A dotted ley-green skin just outside the silhouette, dimming as it is spent | Reads; a boon's weight. |
| **Striding** (a Pedlar's Scroll of the Long Road, 20 s; `strideUntil`) | Nothing | Gold streaks at the heels while it moves | Reads, quiet. |
| **Slapped** (the Rime Speaker's slap, ×1.5 for 5 s; private in `Rime`, read by the new `slapped()`) | Nothing | Rime-pale streaks at the heels while it moves | Reads, quiet. |

Statuses that already had a look and keep it: Free Companies' pinned, suppressed, retreating and in cover (the
squad's state mark, `CompanyView`), ranks; the woods-hidden, the Stealth Boar and Shademeld (fade and rim); burrowed
and the Oversneer (their forms); the Rimeswarm cocoon (`Brood`; the Frozen look is held off it); polymorph (the
sheep). A unit's own pauses (an Elms druid shifting shape, the Starfell channel, digging in) are no status and show
nothing. Buildings: none was missing a look (a Gnash defence short of power, a tower silenced in a whiteout, an iced
ley well, the Ward Generator's dome all show).

Still open: Dirty Fighting's spoiled blows (Nell; a count, no timer), the Last Contract on the units round Nell (her
reach is marked, not them), a Friar's hymn on its target (the singer shows it), and the side-wide war banner.

## Cost

One unit shader branch on an instance attribute (the body batch's `aDead` became `aState`: settle, status, strength)
and one atlas in two instanced batches for the marks (`src/pixel/statusMarks.ts`): one draw at the feet, one over the
heads, whatever the number of units. A unit with no status costs one test of its clocks a frame.

Sim: two plain fields on `Unit` (`rootsUntil`, `dazedUntil`) that no rule reads, set where roots and a foe's stun are
laid, and a read-only `Rime.slapped()`. Determinism, the ban and the sim boundary pass.
