# HUD audit

A pass over the battle HUD against StarCraft II's behaviour (not its look), on 3 Dec 2026. Crown's own look stays: the dark board, gold trim and pixel art. [`UI-AUDIT.md`](UI-AUDIT.md) is the earlier pass over every screen; this one is the console a player reads and works in a fight.

**How it was looked at.** Skirmishes as the Empire, the Rimeswarm, the Company and the Gnash at 1920×1080 and 1366×768 (and 2560×1440 in round 2), each staged mid-game: an army of three kinds with some hurt, a big selection, a caster, the seat with a queue, an attack on the base. `tools/audit/hud-states.mjs <url> <w> <h> <out> [peoples]` takes these captures. Before and after are in [`docs/art/production/hud/`](art/production/hud/).

**Proof.** The verify-crown journeys `selection-grid`, `alerts`, and in round 2 `production-tab`, `building-queues` and `field-bars`, are new; `hud-feedback` and the rest still pass (`.claude/skills/verify-crown/features/hud.md`).

## What already existed

Much of the SC2 checklist was in place before this pass:

| SC2 behaviour | In Crown |
|---|---|
| Control groups on a bar, with counts; click, twice to look | The tray over the bar (`tray.ts`) |
| Idle-worker button with a count; select-army key | The tray's first button; `.` and F2; both on the empty card too |
| A selection grid with health on each chip; click one, Shift-click to drop one | Yes, health was a 4 px bar |
| Subgroups: Tab cycles; the card follows the active kind | Yes (`Input.activeKey`), lit chips |
| Queue on the selection; cancel by click; rally drawn | Yes |
| Production overview | The empty-selection panel lists up to three jobs |
| Attack alerts, a minimap ping, Space to jump | Attacks only; red brackets and a red minimap frame; Space walked a hidden log |
| Hotkeys on buttons; autocast border; disabled reason, cost and supply in the tooltip; grid hotkeys | Yes (`keybinds.ts` has the grid option) |
| Health bars: selected, damaged or always | Settings has all three |
| Minimap: unit colours, camera box, click and drag, pings | Yes |
| Cursors: attack, target, build, harvest | Yes |

## Findings, ranked by how much they hurt a player

| # | Finding | Severity | Fix | Status |
|---|---|---|---|---|
| 1 | **Tooltips that lie.** `researchDesc` said "Teaches casters a new spell." for every research it didn't know: the Feudal Age, Shepherding, Sun's Mercy, Burrow, and every people's spell research. A player choosing what to research was told the wrong thing. | High | Spell research reads the spell's own name and words (`SPELLS[s].requires`, or the spell named like the research). The Ages list what they open, read from the `requires` in `defs.ts`. Burrow shares the Burrow button's line. The codex passes the people, so it reads the same. | Fixed |
| 2 | **The Gnash Drudge "Builds and repairs"** but has no build buttons: the Yurt's sidebar builds. | High | A Gnash line in `FACTION_UNIT_DESC`: blossoms, repair, capture. | Fixed |
| 3 | **A watched game ends in "Defeat".** The end screen took side 0 as "you". | High | Watching, the head names who won ("Gnash Wins"), the line is the winner's, nobody is "(you)", and the victory sound plays. | Fixed |
| 4 | **No sign of which kind the card is for**, beyond a gold tint on some chips. Chips sat in selection order, so a kind's chips were scattered and the lit ones hard to find. Nothing said Tab moved it on. | High | Chips sorted into runs by kind, biggest first. The head reads "10 selected · 3 Archer · Tab next kind". The other kinds dim to half. | Fixed |
| 5 | **No way to keep or drop a whole kind from the grid** (SC2's Ctrl-click and Ctrl+Shift-click). | High | Ctrl-click keeps only that kind; Ctrl+Shift-click drops it; Shift-click drops one; a click takes one. A big selection's per-kind chips take Shift as drop-the-kind. | Fixed |
| 6 | **Alerts were attacks only**, and the log behind Space was invisible. A finished research or building said so in a notice that faded, with no way to look at it. | High | An alert log over the minimap (`alerts.ts`): attacks and finished work (building, upgrade, research), newest first, a click to look. Finished work rings gold on the minimap. Space looks at the newest of either kind. | Fixed |
| 7 | **A spell short of aether looked ready.** Its aether cost was buried in the description in brackets; nothing showed how close it was. Reloads (the Company's Barrage, the Rimeswarm's Slap) only said so on hover. | Medium | A dark sweep over the button for the share still to wait (SC2's cooldown sweep), for reloads and for aether still to gather. The tooltip shows the aether cost as a cost, red while short. | Fixed |
| 8 | **Hotkey tabs were the smallest text in the chrome** (12 px on a 15 px plate). | Medium | 14 px on an 18 px plate. | Fixed |
| 9 | **Chip health was a 4 px line**: a hurt unit in a group of ten was hard to spot. | Medium | A 6 px bar, and the chip's face tinted amber when hurt and red when low (SC2's wireframe colours). | Fixed |
| 10 | **The observer board's Workers column skipped workers inside the works**: an Empire with 13 villeins in the mines showed 1. | Medium | Hidden workers count. | Fixed |
| 11 | **The observer board's crests wore the people's colour**, not the side's: the Gnash crest was red while the Gnash played blue. | Medium | `crest(f, team)` paints the field in the side's colour on the board and the side buttons. | Fixed |
| 12 | **Descriptions cut off** with "…" for the Construction Yurt and the Hatchmaw: two lines in a narrow column beside an empty one. | Medium | With no side column the description takes its room, and it runs to three lines. | Fixed |
| 13 | **Every match opened with "Mining Camp complete"** (and the Gnash's "Bitter Blossom complete") for the works a side starts with. | Medium | Nothing is announced before the first step. | Fixed |
| 14 | **Resource cells had only the browser's late, one-line `title`**: no income a minute, no crews. | Medium | A hover panel under the cell: gold and aether a minute, the workers in the works, supply room or the people's own remedy. | Fixed |
| 15 | **At 1366×768 the group well took 540 px** and pushed the chips down to 32 px in two rows. | Medium | The well takes 40% of the bar, never under the 440 px its three columns need. A big selection's kind chips go to two small rows rather than wrap out of the bar. | Fixed |
| 16 | **A disabled button lit back to full colour under the pointer**, so hovering it to read why made it look ready. | Low | It stays grey. | Fixed |
| 17 | **Several buildings selected showed only chips**, not what each was making. | Low | A building's chip carries its current order's icon and progress. | Fixed |
| 18 | One Empire notice still said "serfs" (`notices.ts`); the Empire's workers are Villeins (`NAMES.md`). | Low | "villeins". | Fixed |
| 19 | "Night Elms" wrapped onto two lines on the end screen. | Low | The end table's heads and the graph legend don't wrap. | Fixed |
| 19b | **A Maw's queue was cut off** at the panel's foot: the larvae line, "Needs supply" and its bar left no room for the 64 px order in hand. The same for the Monastery's Relics and a Wardstone. | Medium | With a line over the queue, every order is drawn small and the lines sit closer. | Fixed |
| 20 | The Monk's Hymn of Turning (`convert`) had no glyph: its button fell back to the Move boot. So did the Lion Knight's Breaching Charge and the Prophet's Blood Drum. | Low | A halo over an open hymnal; a banded powder keg with its fuse lit; a war drum with a blood-red head (`src/ui/icons.ts`). | Fixed (round 2) |
| 21 | No production tab (SC2's): the empty-selection panel showed three jobs and "+N more", and nothing once anything was selected. | Medium | A tab under the top bar (`src/ui/prodTab.ts`), up whatever is selected: Making, Research and the Army by kind. A click on a job selects its building, a right-click cancels that building's last order, and a click on a kind selects them all. The head folds it, and it stays folded (a setting). It steps below a docked tip. The idle panel's own list is gone (one owner). | Fixed (round 2) |
| 22 | The cast cursor was the attack cursor; an invalid placement kept the build cursor (only the ghost went red). | Low | A spell's sigil while choosing a target. SC2's "not here" over a site that won't take the building, or a target order off the map. | Fixed (round 2) |
| 23 | The minimap was black until explored (UI-AUDIT L12, kept then), so a new base was a speck on a black 256-tile square and the captures read as broken. | Medium | SC2's: the map is known before the battle, so unexplored ground shows faintly under the fog (alpha 215 of 255); explored but unseen is a step lighter. Checked on the real GPU with half the map explored: terrain, units, fog, the attack ring and the log all draw (`*-09-minimap.png`). Reverses L12: one number in `drawMinimap` to undo. | Fixed (round 2) |
| 24 | Several barracks selected showed their chips, not each one's queue to cancel from (SC2 lists them). | Low | Two to eight of our buildings with work: a row each, the building then its whole queue. A click on an order cancels it, and a click on the building selects it alone. | Fixed (round 2) |
| 25 | Health bars over the field didn't show a Ward's shield or every caster's aether consistently. | Low | A pale line over the bar as long as the Ward is worth against the unit's health; the aether in a strip under it for our casters (`src/ui/fieldBars.ts`). | Fixed (round 2) |
| 26 | **A crowd's selection was a wall of neon green**: past 24 selected (or at 1×) each unit got a bright double bar (`#38f048`) over its head, a LineSegments each, which read as health bars and broke the muted palette. | High | SC2's: a selected unit in a crowd is marked by its thin health bar alone, in a muted green-amber-red ramp, and the boxes are gone (fewer draws too). Bars show for the selected, the wounded and the pointer by default; the setting offers Selected & hurt, Hurt, Always, Never (the old 'selected' moves to the default). Bars are 3 px, 2 in a crowd. | Fixed (round 2) |
| 27 | The onboarding tip docks under the top bar's right end, where the production tab sits. | Medium | The tab steps down below a docked tip while it's up. | Fixed (round 2) |
| 28 | **The opening was blocked** (fresh-eyes review, b6ca5c0): the same notice stacked line after line, and a tip sat up for minutes after its moment. | High | A notice whose first sentence matches one still up joins it, its count rising (×2, ×3), its text the newest. A tip goes once its moment has passed (a house built), after ten seconds at least to be read, and after thirty at most (`src/ui/Tips.ts`). The opening supply itself is balance's call: a +4 opening was measured and deferred (it skewed the peoples), so a new battle still starts supply-blocked. | Fixed (round 3) |
| 29 | **Orders barely registered**: the move ping was a 1-px near-white ring, gone in about 150 ms. | High | SC2's: a ring on the ground that shrinks onto the spot over half a second of real time, two art pixels wide and inked inside and out, green for a move or rally, red for an attack-move, teal for patrol, gold for work, violet for a spell. A right-clicked unit or building blinks its mark in the order's colour (red for a foe) instead. Drawn in the selection marks' batch: no draw of its own. | Fixed (round 3) |
| 30 | **Selection marks barely showed on grass**: a pale sage line the screen grade sank into the sward. | High | The mark's line is tagged as team paint for the grade (alpha 12/255, as a unit's paint), so it keeps its colour by day and by moonlight: own green, allies teal, foes red, the neutral gold, rimmed in opaque ink. Two art pixels wide at 1×. Still one instanced draw (`src/render/SelectMarks.ts`). | Fixed (round 3) |
| 31 | **The minimap was nearly black in a match**: explored ground under a heavy veil, small dots, a thin view box, and an attack's brackets drawn over the very units they pointed at. | Medium | Explored ground at alpha 64 (was 110), unexplored at 190 (was 215), the terrain lifted further. Dots 6 px at 1080p (4 + 2 per px), a 2-px white view box between ink, and units drawn after the fog and the alerts. | Fixed (round 3) |
| 32 | **The 1v1 War Council** left a well of empty stone under its two seats, as tall as the map column, over the live battle. | Medium | Layout, speed and purse go under the seats, two to a row, or under the map, whichever leaves the board shorter (`placeRules` in `src/ui/council.ts`): a 1v1's board is 757 px tall at 1080p (was 925), a 4v4's still fits. | Fixed (round 3) |
| 33 | **The end screen was a bare stats table.** | Medium | WC2's and SC2's summaries: the winner's banner raised over the verdict, the fallen's lowered beside it, and the key moments beside the tally and graphs: first blood, the lead in arms changing hands, each side's army and income at their height, and who holds the field, read off the match's timeline (`src/ui/endGraphs.ts`). | Fixed (round 3) |
| 34 | A refused building site showed a solid red block. | Low | A red-tinted ghost of the building, a little fainter, with small marks on its tiles (blocked red, the rest amber), so the ghost reads as the building. | Fixed (round 3) |
| 35 | At 1366×768 a big selection's small chips filled column by column (18, 5, 2 over 10, 4). | Low | They fill row by row. | Fixed (round 3) |
| 36 | **A Company squad on a phone** showed no name and its health as a 6-px sliver: the group's chips and well, or a soldier's stats, took the width beside the portrait. Upright, any soldier's stats were cut off the right edge too. | High | On a phone a small group is one card, as a single unit's: "3 Pikeneers" (or "3 selected" for mixed kinds), the owner, the pooled health and the group's damage and armour (`renderSmallGroup`). Where the card is too narrow for three columns (upright, or on its side beside the command card: `.hud.stack-card`), the stats drop under the health in one row and what it is doing takes the rest. A tablet keeps the chips. Captures: `docs/art/production/hud/r4-phone-*`. | Fixed (round 4) |
| 37 | **The war-table zoom trap**: wheeling out past the widest view opened a near-blank parchment, and wheeling back in descended to the cursor, into black unexplored ground. | High | The wheel back in descends where the cursor points only over explored ground; over unknown ground it returns the camera to where it was before the wheel-out. Every way back (a descent, Esc, the ` key) restores the zoom the player rested at before wheeling out, not the 1× the wheel passes through (`CameraRig.restView`): at 4× a glance at the table had come back three notches out. Unexplored land is washed-out vellum over the inked map, so rivers, woods and hills show; the woods and rivers are inked stronger (`src/ui/WarTable.ts`). Journey `war-table`. | Fixed (round 5) |
| 38 | **No Classic hotkeys** for WC2's hands. | Medium | Settings → Keys → Hotkeys: Crown (the default, unchanged) or Classic: A attacks, S stops, H holds, P patrols, M moves; the arrows and the screen edge scroll, WASD do nothing. The card, its tooltips, the field manual and the codex's Controls read the live keys (`orderKey`, `src/ui/keybinds.ts`). Journey `classic-keys`. **Since 2026-12-03 these are the default keys** (the user asked for modern controls: A-move is what SC2, WC3 and AoE4 players' hands know), named Standard; Crown's WASD camera keys became the WASD camera preset. Journey `hotkeys`. | Fixed (round 5) |
| 39 | **The production tab was tiny and clipped** at the top right (32 px tiles, the last one off the screen's edge), and a tip card stacked over it. | Medium | 48 px tiles (the card's 64 px icons drawn smaller), 16–17 px words, inset from the edge, as wide as its tiles. At 1080p the docked tip goes left of the top bar, so the tab stays put; at 1366×768 there is no room beside the notices, so the tip stays under the bar and the tab steps below it, unclipped. | Fixed (round 5) |
| 40 | **The bottom panel was mostly empty brick** with one unit or a few. | Medium | One selected: its stats with their names (Damage, Armour, Range, Sight, Speed), and what it is doing with the order's glyph and the orders queued after it. Two to four, where the bar has room: a wide chip each, the face then the name, health and what it is doing. The portrait already spans the bar's height; a larger one needs a taller console (see "Still missing"). | Fixed (round 5) |
| 41 | **The minimap was nearly black early**: unexplored ground under a 75% veil. | Medium | Unexplored ground at alpha 120 (was 190): the river, roads, lakes and woods show as a silhouette (SC2's), still well apart from explored ground (64). | Fixed (round 5) |
| 42 | **Spell buttons read as dark shapes on a dark plate** (round 6: icons and presentation). The Gnash caster's first spell, Kesk's Loan, had no glyph and fell back to the Move boot; Kesk's Flies was a dark green disc with darker dots; a disabled button was 85% grey at 75% opacity, so a spell short of aether all but vanished. | High | A glyph for Kesk's Loan (a bone hand up out of a grave holding Kesk's coin, grave-light green behind) and a new Kesk's Flies (a sickly cloud, flies on pale wings). Every glyph is baked backlit: a body near the plate's value is lifted to a middle value, and a stepped disc of its own most vivid colour (gold for steel) lights the slot behind it, so each reads by colour as well as shape (`backlight` in `src/ui/icons.ts`). Every slot and chip has a soft pool of light behind its art. | Fixed (round 6) |
| 43 | **Unavailable buttons were grey ghosts** (the Town Sentry's D). | High | Disabled dims (saturation 0.35, brightness 0.72, full opacity) on a hatched slot; short of gold, saturation 0.25 and brightness 0.62 on the red slot. The shape and a trace of its colour stay. | Fixed (round 6) |
| 44 | **Unit faces cut wrong**: the Monk's bust was nine rows of crook over a hood (the production tab's fourth Army tile a stick), the Longbowman's his stave, and Dame Isolde's (the Town Sentry's D) a white plume over a sliver of face. | High | A doll's bust takes its cut from the figure drawn without its weapon and pack, and centres on the head, while still drawing them (`src/pixel/busts.ts`); Isolde's starts at her plume's foot. One owner: `cmdIcon` feeds the card, chips, production tab, tray and idle roster. The Town Sentry's Ring the Bell is a bell, not the Return sack. `tools/audit/icon-sheet.mjs` draws every glyph (ready, disabled, charging) and every people's unit icons (button, disabled, chip, small chip) on one screen each. | Fixed (round 6) |
| 45 | **A mixed group's well summed what doesn't sum**: "Health 536/680", "Aether 86/255", "64-126" damage and "1.6" armour over four kinds, and a kind list that repeated the chips ("+1 more kinds"). | High | The well speaks for the kind the card follows (Tab moves it on; else the biggest): its face, "4 Militia", that kind's pooled health, its counter tags and one of them's numbers (`kindWell` in `src/ui/selCard.ts`). The chips are the group. | Fixed (round 6) |
| 46 | **The counter web was a sentence run on after the blurb** ("Fortified armour. Pierce: strong against Light, weak against Plate and Fortified."), and the stats mixed in Size 4×4. | Medium | Tags under the health: the armour, the damage kind, ▲ what it beats (green), ▼ what it is weak against (red), with the sentence on hover. The blurb is only what it does, two lines. A building's footprint is gone from its stats (the ghost and the codex give it). | Fixed (round 6) |
| 47 | **A queue held for supply** showed "No supply: build a House" in amber over an empty bar, the order in hand beside nothing. | Medium | The order in hand large with its words and progress beside it, the orders behind it small under them; held, the bar gives way to the reason in red, the remedy in it. | Fixed (round 6) |
| 48 | **Supply at the cap read "14/4" in red with nothing else** in the top bar. | Medium | A "Full" tag beside the value at the cap, "Blocked" while a queue waits on it (the cell still pulses); the remedy is in the cell's hover panel. | Fixed (round 6) |
| 49 | **The nothing-selected panel was sparse**: six label-value pairs in small type and, past five kinds, an army row of 32 px icons beside a long empty bar. | Medium | The ledger as framed tiles, the value large under its name, Supply red at the cap; the army row is 64 px faces on lit slots, biggest kind first, folding small only once it overflows. | Fixed (round 6) |
| 50 | **The opening minimap was a black square with a faint river**: unexplored ground showed at 26% of its value. | Medium | Round 6's 40% still read as a dark square. Now SC2's pre-explored map: the minimap's ground is pushed apart by type (chroma ×1.5), so woods, fields, river, rock and roads part at a pixel a tile. Unexplored ground keeps 66% of it, a quarter greyed, over a small floor so the woods never go ink. Where the gold lies is known from the start: a dull gold block on ground not yet seen, and the vein itself once seen. Explored ground (about 92%) and seen ground still read apart. The minimap takes no night grade, and it reads the same at night. | Fixed (round 6b) |
| 51 | **Tooltips were wide boards reaching into the field** (560 px). | Low | 440 px at most, over the card they explain. | Fixed (round 6) |
| 52 | **A group's selection rings were loud** against the muted field: bright SC2 green, one ellipse per unit. | Low | Our own green a step down in value (lit `#6cc05c`, shade `#3a7c34`); the line stays one art pixel inked outside, so it still holds on grass and snow (round 3's #30). The field bars' frame follows. | Fixed (round 6) |
| 53 | **The stat block was words in boxes** (the user, round 7: "if they have diff armor, they should have an armor icon representing it, same with attack"). A generic shield beside "Armour 20", a generic sword beside "Damage", "Fortified armour" again as a text tag, and the counter web as ▲/▼ tags. | High | WC3's and SC2's strip (`src/ui/selCard.ts`): each slot is a glyph and a number with no word label. The armour glyph is the class: a leather jerkin (Light), a hauberk (Mail), a great helm (Plate) or a tower's crown (Fortified). The attack glyph is the damage kind: a sword (Blade), an arrow (Pierce), a burning shot (Siege) or a star of aether (Ley). Range, sight, speed and supply follow. Each is baked as 28 px pixel art in `icons.ts` with round 6's backlight, every class and kind in its own colour. The tags are gone. | Fixed (round 7) |
| 54 | **What a number meant was a native title or nowhere.** | High | Hovering a slot shows a tooltip board (`src/ui/statTip.ts`) over the console, its left edge over the slot. The armour slot gives the class and its value, what that takes off a blow, what hurts it most and what it shrugs off, with percentages. The attack slot gives the kind and the blow, the range and the rate, what pierces, splashes or leaps, what it is strong and weak against, and whether it hits fliers. | Fixed (round 7) |
| 55 | **The description was cut mid-sentence** ("Grows by…" on the Moonwell): two lines clamped with an ellipsis. | High | The card shows whole sentences that fit two lines of the narrowest card (`cardLine`, `CARD_BUDGET` in `defs.ts`). Where even the opening runs past that, or says too little there, a short line of its own sits beside the description: units in `defs.ts` (`UNIT_CARD`), shared buildings beside `buildingDesc`, and the Gnash's beside `gnashDesc`. Hovering the name or the line shows the whole description. A rules test holds every unit's line to the budget; every line, buildings included, was measured in the card at 1366×768. | Fixed (round 7) |
| 56 | **A mixed group's well, the narrow console's group card and the train button's tooltip each had their own stat words** (summed damage, average armour, a counter sentence). | Medium | All three show the same strip: the well and the group card for the biggest kind, the train tooltip for the unit it trains, with the counter web as one line each under it (a tooltip has no tooltips). | Fixed (round 7) |

## Still missing, ranked

1. **A larger portrait** (the review's SC2 ask): it already spans the console's height at 1080p, and a bigger one means a taller console over the field, a layout call for the coordinator.
2. **The Construction Yurt's description** still clamps at three lines at every size; the whole of it is on hover.
3. ~~**Key moments from the sim's own events**~~ (done): the rules record first blood, villages sworn, seats raised, grown and razed, and sides beaten as they happen (`src/core/Chronicle.ts`); the end screen tells the weightiest ten with the timeline's own (the lead in arms, armies and income at their height). The tally has **Orders a minute** for each person's side, from the command log.

## Measured

- **Gates (2026-12-03).**
  - `npm run typecheck`: pass.
  - `npm test`: 208 pass, 0 fail.
  - `npm run smoke`: pass.
  - `npm run determinism:ban`: pass, 82 files.
  - `npm run sim:boundary`: pass, 91 files.
  - `tools/determinism.mjs --engines chromium,firefox`: every game PASS.
  - Every verify-crown journey, including the new `selection-grid` and `alerts`.
  - `tools/shell-test.mjs`.
- **Perf.** `tools/perf-scene.mjs --night --uncapped --runs 2`, main's build against this one on the Radeon 8060S, with the box under load:

  | Build | Mean fps | Main thread | Draws |
  |---|---|---|---|
  | main | 853 | 1.0 ms | ≤114 |
  | this | 1101 | 0.9 ms | ≤121 |

  The HUD doesn't show among the parts. Its new work runs on the 0.12 s slow tick, and a key gates every DOM rewrite.
- **Captures.** `docs/art/production/hud/`, before and after at 1920×1080 and 1366×768 (`tools/audit/hud-states.mjs`).

### Round 2 (2026-12-03, on main after the art director's world-art pushes)

- **Gates.**
  - `npm run typecheck`: pass.
  - `npm test`: 211 pass, 0 fail.
  - `npm run smoke`: pass (164 s).
  - `determinism:ban`: pass, 82 files.
  - `sim:boundary`: pass, 91 files.
  - `tools/determinism.mjs --engines chromium,firefox`: 84 PASS, none failing.
  - `tools/shell-test.mjs --gpu`: pass.
  - All 37 verify-crown journeys, including the new `production-tab`, `building-queues` and `field-bars`.
- **Perf.** `perf-scene --night --uncapped`, five runs a build against main's build. The box was at load 23–38, so runs of the same build swung fivefold:

  | Build | Mean fps | Main thread | Draws |
  |---|---|---|---|
  | main | ≈530 | ≈2.7 ms | ≤112 |
  | this | ≈515 | ≈2.3 ms | ≤105 |

  "HUD & minimap" measured 0.06–0.29 ms here against 0.15–0.19 ms on main. No measurable change, and a crowd's selection no longer adds a LineSegments per unit.
- **Captures.** Every `hud-states.mjs` state, now eleven with the explored minimap, building queues and the folded tab, for four peoples at 1366×768, 1920×1080 and 2560×1440. Nothing clips. A selection of them is in `docs/art/production/hud/r2-*`.

### Round 3 (2026-12-03, after the fresh-eyes review on the real GPU)

- **Gates.**
  - `npm run typecheck`: pass.
  - `npm test`: 217 pass, 0 fail.
  - `npm run smoke`: pass (231 s).
  - `determinism:ban`: pass, 82 files.
  - `sim:boundary`: pass, 91 files.
  - `tools/determinism.mjs --engines chromium,firefox`: every game PASS.
  - `tools/tips-test.mjs`: pass.
  - `tools/shell-test.mjs --gpu`: pass.
  - 40 of 41 verify-crown journeys, including the new `order-cues`. `mobile-watch` fails the same way on main's build: no unit of side 0 is out in the open to tap.
- **Perf.** `perf-scene --night --uncapped`, three runs a build against main's build, with the box at load 74–92:

  | Build | Mean fps | Main thread | Draws |
  |---|---|---|---|
  | main | 95 | 8.4 ms | ≤47 |
  | this | 87 | 9.5 ms | ≤48 |

  One run of this build came in under load at 68 fps; the other two match main's (100 and 94 fps). "Looks" is 1.3–1.5 ms on both builds. The order cues and target blink share the selection marks' batch, so they add no draw.
- **Cue timing.** A move's ring lasts 460–480 ms of real time at any game speed (it was 330 ms at the default 1.5× while it ran on game time).
- **Captures.** `docs/art/production/hud/r3-*`: the order cues by day and by night on grass, snow and ash; the 1v1 War Council; the end screen; a refused site; the minimap a few minutes in.

### Round 5 (2026-12-03, after the fresh-eyes WC2 review of 3eaaa8c)

- **Gates.**
  - `npm run typecheck`: pass.
  - `npm test`: 231 pass, 0 fail.
  - `npm run smoke`: pass (302 s).
  - `determinism:ban`: pass, 82 files.
  - `sim:boundary`: pass, 91 files.
  - `tools/tips-test.mjs`: pass.
  - `tools/shell-test.mjs --gpu`: pass.
  - 40 of 43 verify-crown journeys, including the new `war-table` and `classic-keys`. With the box at load 60–75, `click-units`, `order-cues` and `mobile-perf` failed on main's build (757a960) as well. On both builds, a cue measured in the page lasts 500 ms, with the same frame times.
- **Perf.** `perf-scene --night --uncapped`, three runs a build against main's build (757a960), with the box at load 38–47:

  | Build | Mean fps | Main thread | HUD & minimap | Draws |
  |---|---|---|---|---|
  | main | 122 | 6.6 ms | 0.55 ms | ≤45 |
  | this | 124 | 6.6 ms | 0.55 ms | ≤51 |

- **Captures.** `docs/art/production/hud/r5-*` show main before and this build after: the war table and the descent over unexplored ground, the production tab at 1080p and at 1366×768, the bottom panel (one soldier, two, four mixed, the seat), and the opening minimap.

### Round 6 (2026-12-07, icons and presentation)

- **Gates.**
  - `npm run typecheck`: pass.
  - `npm test`: 258 pass, 0 fail.
  - `tools/shell-test.mjs --gpu`: pass.
  - The verify-crown doctor passes, as do these journeys:
    - `hud-feedback`, after its check moved to "drained and darkened": a too-dear button keeps its shape now, so it is no longer `grayscale(1)`;
    - `opening-crew`, `selection-grid`, `production-tab`, `building-queues`, `alerts`, `field-bars` and `esc-cancel`.
- **Perf.** `perf-scene --night --uncapped --select`, three runs a build against main's build (21bf3dc7), with the box at load 43–47:

  | Build | Mean fps | Main thread | HUD & minimap | Draws |
  |---|---|---|---|---|
  | main | 98.9 | 8.7 ms | 0.92 / 0.85 / 0.96 ms | ≤53 |
  | this | 92.4 | 9.2 ms | 0.98 / 0.83 / 1.05 ms | ≤51 |

  The sim step, which this round doesn't touch, moved by the same share (main 2.7–3.3 ms, this 2.9–3.7 ms). The gap is load, not the HUD: HUD & minimap matches main.
- **Captures.** `docs/art/production/hud/r6-*` pair main before with this build after:
  - the glyph sheet and Crown's unit icons;
  - the Horn and Crown command cards;
  - the empty panel, a mixed army, the seat with a queue, and a caster's tooltip, at 1080p and at 1366×768.
- **Left.**
  - Selection rings can't be thinner than one art pixel, so they are only dimmer.
  - At 1366×768 the kind well's last counter tag (▲ …) clipped (fixed in 6b, below).
- **Round 6b (the coordinator's review).**
  - The opening minimap read as nearly black, so it now follows #50.
  - At 1366×768 the kind well's tags wrap to a second row, so the ▲ tag no longer clips; the single card still fits on one row.
  - Captures: `r6b-before-minimaps.png` and `r6b-after-minimaps.png`, each one strip of opening minimaps by day and at night on the Vale, the Winterfold, the Waste and the Mire. Also `r6b-after-1080-crown-02-army.png`, `r6b-after-1080-horn-01-nothing.png` and `r6b-after-768-{crown,horn}-02-army.png`.
  - Gates:
    - `npm run typecheck`: pass.
    - `npm test`: 258 pass, 0 fail.
    - `tools/shell-test.mjs --gpu`: pass.
    - The HUD journeys, the same eight as round 6.
  - Perf: `perf-scene --night --uncapped --select`, 3 runs a build against main's build (2519c8c7), with the box at load 38–49.
    - Main: 84.3 fps, 10.2 ms on the main thread, HUD & minimap 1.02–1.15 ms.
    - This build: 88.6 fps, 9.7 ms on the main thread, HUD & minimap 0.96–1.03 ms.
    - The fog's colour is still built once per terrain pass. The gold blocks add one rectangle per vein.

### Round 7 (2026-12-07, the stat strip)

- **What changed.** #53–#56.
  - The dead stat glyphs in `hudArt.ts` (9×9) are gone, and so are the counter sentences in `defs.ts` (`counterLine`, `unitCounterLine`).
  - The card and train-tooltip lines were checked for all six peoples.
- **Gates.**
  - `npm run typecheck`: pass.
  - `npm test`: 260 pass, 0 fail, including the new `cardline` test.
  - `determinism:ban` and `sim:boundary`: pass.
  - `tools/shell-test.mjs --gpu`: pass.
  - The eight HUD journeys: all ok. `esc-cancel` hit a screenshot protocol error under load (the box was at 45–60) and passed on a rerun.
- **Perf.** `perf-scene --night --uncapped --select`, three runs a build against main's build (6af5b74d), with the box at load 45–60:
  - Main: 82.2 fps, 10.4 ms on the main thread, HUD & minimap 1.02–1.19 ms.
  - This build: 79.7 fps, 10.7 ms on the main thread, HUD & minimap 1.02–1.20 ms.
  - Draws were 44–53 on both builds.
  - The gap is load, not the HUD. The tooltip adds no per-frame work: it reads one `:hover` query on the HUD's slow tick.
- **Captures.** `docs/art/production/hud/r7-*`:
  - `r7-stat-glyphs.png`: the twelve glyphs at 1× and 3×.
  - The Moonwell at 1366×768, before and after: `r7-{before,after}-768-wild-05-farm.png`. This is the card from the user's screenshot.
  - A soldier at 768: `r7-{before,after}-768-crown-01-soldier.png`.
  - A mixed group at 1080p: `r7-{before,after}-1080-crown-07-mixed.png`, with its armour tooltip in the after.
  - The train tooltip at 768: `r7-{before,after}-768-crown-09-train.png`.
  - Tooltips at 1080p: `r7-after-1080-crown-02-archer-attack.png` and `r7-after-1080-crown-04-seat-armour.png`.
  - Every people's caster and seat: `r7-after-1080-six-{casters,seats}.png`.
- **Left.** The line is sized for 1366×768. A wider card could hold more of a long description, but it shows the same line at every size; the rest is on hover.
