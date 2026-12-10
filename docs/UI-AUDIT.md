# UI audit

A pass over every screen and state of the interface at 1280×720, 1920×1080 and 2560×1440, and on a phone (iPhone 13, upright and on its side). It was judged against StarCraft II, Age of Empires IV and Warcraft III Reforged, with Warcraft II for the homage feel. Balance and unit and building art were out of scope while the peoples are redesigned.

**Captures.** `tools/audit/ui-states.mjs <url> <w> <h> <out> [title|battle|watch|mobile]` takes every state named below (for example `battle-02-one-worker` at 720 is `out/720/battle-02-one-worker.png`). The capture sets for this audit were taken on 1 Dec 2026, before and after the fixes.

**Before and after.** [`docs/ui-audit/contact-sheet.png`](ui-audit/contact-sheet.png) covers the first round: one row per fix, in the order of the "Sheet" column below. [`docs/ui-audit/contact-sheet-2.png`](ui-audit/contact-sheet-2.png) covers the second round; its rows are numbered in the "Sheet 2" column, written as "2:N".

**Tests.** The verify-crown journeys `hud-feedback`, `menu-dialogs`, `menu-toggles`, `settings-panel`, `end-screen` and `watch` cover what was fixed (`.claude/skills/verify-crown/features/hud.md` and `settings-and-end.md`). All of them pass in Chromium and in Firefox (`--engine firefox`).

Severity:
- **High**: broken, unreadable or unreachable.
- **Medium**: a player is misled, misses feedback, or sees an inconsistency.
- **Low**: polish.

## High

| # | Issue | Capture | Fix | Status | Sheet |
|---|---|---|---|---|---|
| H1 | At 1280×720, one selected unit's "Idle" box runs over its stats: the sight chip reads "e4". A `:has()` rule held the side column at 260 px inside a 150 px track. | `battle-02-one-worker` @720 | The column shrinks with its track (`min(260px, 100%)`). | Fixed | 8 |
| H2 | At 720p the Field Manual runs off its frame mid-sentence. Its Close button is off screen, and nothing says it scrolls. | `battle-22-field-manual` @720 | The title and Close stay put; the two columns scroll between them with a brass scrollbar. | Fixed | 7 |
| H3 | The HUD is a fixed pixel size. At 2560×1440 the console, top bar and tooltips are a 1080p HUD in a corner, and 17 px text reads small, where SC2 and AoE4 scale with the screen. | `battle-02-one-worker`, `battle-11-multi` @1440 | Interface size gains **Auto**, now the default. It zooms by the screen's height over 1080: 1.33 at 1440p, 2 at 2160p. It is still held so the console lays out 1280 px wide. 85–150% remain. The first round used quarter steps (1.25 at 1440p). That was too timid: SC2 and AoE IV at 100% keep their HUD the same share of the screen at any resolution, which is exactly height ÷ 1080. The shell's dialogs (Settings, Codex, About, Replays, confirmations) now follow it too; before, they stayed at 1080p size. | Fixed | 9, 2:9 |
| H4 | At any interface size above 100%, the HUD's dialogs (Field Manual, menu, end screen) grew past the screen. Their `100vh` caps were zoomed along with them. This was already true at 125% and 150%, and Auto would have made it the default at 1440p. | `battle-22-field-manual` @1440 | The caps are divided by `--ui-scale`. | Fixed | 10 |

## Medium

| # | Issue | Capture | Fix | Status | Sheet |
|---|---|---|---|---|---|
| M1 | The same notice stacks: four "Not enough supply…" lines fill the top left. | `battle-26-end` @1080 | A notice with the same first sentence counts up on one line (`×4`) and restarts its fade. Its grumble varies, so the first sentence is the match. | Fixed | 1 |
| M2 | Supply block is easy to miss: only a red "4/4" and one notice, while the queue sits on "Needs supply". | `battle-14-hall-queue-rally`, `battle-17-nothing-selected` | The top bar's supply cell pulses red while a building waits on supply (SC2's cue). | Fixed | 2 |
| M3 | The Train tooltip leaves out the supply a unit takes. | `battle-15-hall-tooltip` | It shows the supply cost beside gold and aether, in red when it won't fit. | Fixed | 3 |
| M4 | A command you can't afford looks almost the same as one you can. The first round's muting was too faint to see at 1080p. | `battle-06-broke-build-menu`; a mixed card at 600 gold | The art is drained to grey and darkened, on a dark red slot. The hotkey sits on a solid red tab. The gold or aether it lacks shows in red across the button's foot (AoE IV's red cost). The tooltip's cost is red too, and a click still says why, with the error sound. | Fixed | 4, 2:1 |
| M5 | A confirmation sets its whole sentence as one heading, across an 820 px panel: "Leave the battle for the main menu? Your soldiers will…" | `battle-24-confirm-quit` | The question is the title and the cost sits below it, in a panel at most 520 px wide. `confirmDialog` splits at the first `?`, so the callers are unchanged. | Fixed | 5 |
| M6 | Dialog titles use two faces. Settings, Codex, Replays and Defeat are in the text face; Game Menu, Field Manual and About are in Cinzel. | `title-1-settings`, `title-1-codex`, `battle-28-replays-list`, `battle-26-end` vs `battle-20-menu` | Every `.modal` `h1` and `h2` is Cinzel. | Fixed | 6 |
| M7 | There's no visible keyboard focus on dialog buttons, command buttons, Menu or the end tabs: the browser's blue ring or nothing. Cancel starts focused in a confirmation, but nothing shows it. | `battle-24-confirm-quit` | Gold `:focus-visible` rings on all of them. | Fixed | n/a |
| M8 | "Colour-blind side colours" unticked is a stark white browser checkbox. | `title-1-settings` | Checkboxes in the slot look: a dark well, gold when ticked. | Fixed | 6 |
| M9 | Control groups are invisible: Ctrl+1 says "Group 1 assigned" and nothing else shows. SC2 shows them as tabs. | `battle-12-group-bound` | A tray over the bar, beside the minimap, holds a tab per group: its number, the most common kind's face and a count. A click recalls the group; twice looks at it. | Fixed | 2 |
| M10 | The idle-worker button only exists on an empty card. With anything selected there's no sign of idle workers (WC3 keeps it up always). | `battle-02-one-worker` | The tray's first button is the idle-worker count, shown whenever any worker is idle. A click takes the next one; Ctrl-click takes them all. | Fixed | 2 |
| M11 | The top bar's resources are hard-coded as gold, aether and supply, so a people can't rename one or add its own (Mass, Energy, power). | n/a | `src/ui/topbar.ts`: `resourceCells(faction, game)` and a `peopleCells[faction]` hook. The bar rebuilds when the watched people changes. The API went to faction-homages. | Fixed | n/a |
| M12 | At 720p a building's description is cut at two lines with no sign more exists ("…however many"), and its owner reads "The Liongua". | `battle-14-hall-queue-rally` @720 | The description ends in an ellipsis, and the whole text is its hover title. The owner is the people's short name ("Lionguard"). On a narrow panel the name line steps down a size, and if the owner still doesn't fit it ends in an ellipsis instead of being cut mid-word. The whole line is the hover title. | Fixed | 2:2 |
| M13 | The title's small type at 1280×720: the people blurb, the map line, the key hints and the build tag are about 11 px; the side entries about 13 px. | `title-01` @720 | Nothing on the title is under 13 px at 1280×720: the reading text, map facts and key hints floor at 13 (the side entries at 15), and so do the labels and tagline (were 11), the cycler values, column and box heads, small buttons, keys and build tag (were 12). Each keeps its `--u` scale above the floor; every map, mode and seat name still fits its cycler at 13. | Fixed | n/a |
| M14 | The camera's bottom inset assumes a 156 px console (`CameraRig`, `156 / (scale * 8)`). At Auto on 1440p, or at 125% or 150%, the console is taller, so the map's bottom rows can sit behind it. | n/a | The HUD hands the rig its console's drawn height through `CameraRig.setHud(px)`: on resize, on a settings change, and for the compact bar. A headless game has no HUD, so the rig keeps its 156 default and reads nothing from the page. Measured at 2560×1440, scrolled hard south: the map's last row (z = 512) lands on the console's top edge at every size. At 100% it is at y 1284 for a console top of 1284; at 125%, 1244 for 1245; at Auto 1.33, the same; at 150%, 1204 for 1206. | Fixed | n/a |
| M15 | At 720p, About's credits push its Copy and Done buttons below the panel's foot. They can only be reached by scrolling a panel with no visible scrollbar. | `battle-23-about` @720 | The buttons are pinned to the panel's foot; the credits scroll above them. | Fixed | n/a |

## Low

| # | Issue | Capture | Fix | Status |
|---|---|---|---|---|
| L1 | A targeting mode's hint runs on: "Choose a building site  — left-click to target, right-click to cancel". | `battle-08-placement` | The mode is the title; "Left-click to choose · right-click or Esc to cancel" sits on its own dim line. | Fixed |
| L2 | A lone "." or "`" as a key label nearly vanishes. | `battle-22-field-manual`, `title-1-settings` | Wherever there's room, it is named: "Full stop", "Backtick". That covers Settings' key buttons and notes, the key-capture prompt, the Field Manual, the codex's Controls page, tooltips and the tray's hover title (`keyWord` in `keybinds.ts`). The card's small hotkey tab keeps the glyph (as SC2's grid does), drawn large. | Fixed (2:10) |
| L3 | The end screen's buttons are all the same weight. | `battle-26-end` | Play Again is the primary button. | Fixed |
| L4 | The end screen's panel shifts about 2 px between Tally and the graph tabs. | `battle-26-end`, `battle-27-end-tab1` | The panes share one grid cell, so the panel is always as tall as the taller one. The graph's head line has a fixed height; it grew 1.4 px when the first graph named it. `end-screen` asserts one height across every tab. | Fixed |
| L5 | On an upright phone, the observer board's "Workers" and "Army" headers touch. | `mobile-iPhone-13-watch` | A column gap, and short headings on the compact board ("Wkrs", "Sup"). | Fixed (2:5) |
| L6 | On a desktop observer, the command-card wing is an empty 3×3 well. | `watch-00` | It holds a button per side (crest, number key 1–8; SC2's player keys) and Next side (N). The watched side is lit in gold. The number keys watch a side, since an observer has no groups. | Fixed (2:4) |
| L7 | The replay bar uses the browser's own `<select>` for sight, and the scrub track's played part is a thin, low-contrast line. | `battle-29-replay-viewer` | Sight is a ‹ All sight › cycler in the War Council's style: a click steps on, a right-click steps back, and the text takes the side's colour. The buttons are pixel slots and the timeline sits in a dark well. What has played is lit, with a gold rule along the foot, and the playhead is a capped gold rule with an ink edge. | Fixed (2:6) |
| L8 | Notices keep fading while a dialog pauses the game. | `battle-20-menu` | Notices run on the HUD's frame clock, held while `layersOpen()`. `hud-feedback` keeps the menu open for 8 s and checks the notice is still there. | Fixed |
| L9 | Settings opened from the Game Menu shows the menu's title above it. | `battle-21-settings` | The menu's panel steps out while a shell dialog (Settings, Codex, About, a confirmation) stands over it, and comes back when that closes. | Fixed (2:7) |
| L10 | The stale-chunk note sits over the War Council's heading. | `title-2-stale-note` | Out of a battle it docks at the foot of the screen. In a battle it stays under the top bar, where it was. The note's markup is the shell's (`src/ui/chunks.ts`), not lobby-modes', so it changed here. | Fixed (2:8) |
| L11 | The Replays dialog is a flat navy panel beside the War Council's board. | `battle-28-replays-list` | lobby-modes owns the title's dialogs (sent). | Fixed: it sits on the same riveted board as the War Council (checked on screen at 1280×720, 2026-12-09) |
| L12 | Early in a match the minimap is black except the home base. | `battle-01-after-20s` | WC2's unexplored black, kept then. HUD-AUDIT #23 (SC2's) now shows the known map faintly under the fog. | Changed |

## Checked and fine

- **The boot loader and title.** The crown loader hands off to the live backdrop. Keyboard focus shows on the side entries (the gold diamond).
- **The game menu.** Its groups read clearly, and the danger buttons are red and set apart.
- **The command card.** Its hotkey tabs read; disabled buttons are greyed but legible, with the reason in the tooltip; the tooltip docks above the card at every size.
- **Placement.** An invalid site shows a red ghost, and "Cannot build there" on the click.
- **Rally and waypoints.** A rally flag with a dashed line; Shift-queued waypoints draw rings and lines.
- **The production queue.** It shows the order in hand large, the rest small, and "Needs supply" when stalled.
- **The minimap.** Attack pings, the view box and team colours all read.
- **Observing.** The desktop observer board and the phone's compact console (portrait and landscape) fit and read; the mobile journeys pass.
- **The codex.** It fits at 720p and 1080p.

## Measured

- **Perf.** Round 2, `perf-scene --night --uncapped` A/B against main (0d5749f), 3 runs each on a loaded box (load about 50): main 117.2 fps, this branch 116.4 fps. HUD and minimap took 0.27 ms against 0.28 ms per frame, with at most 131 draws. Round 1 measured 103.8 → 128.4 fps against its own base.

## Not verified

- **Safari (WebKit).** Playwright's WebKit build is installed but won't launch on the dev box: it is missing system libraries, and `npx playwright install-deps` needs sudo. Firefox was covered: every new journey, plus `watch`, `replays` and `menu-codex`, passes with `--engine firefox`, and its 1080p captures match Chromium's. Firefox's Playwright fires a `load` for the new tab's `about:blank`, which the helper now ignores.
- **The "Something Broke" card.** It appears only when a screen fails to build, so it wasn't triggered. Its markup is the shared confirmation panel, so the new title and focus styles apply to it.
- **An online room's HUD (two browsers).** Not captured. The `room` journey and `tools/shell-test.mjs` pass.
- **Real phones.** Only Playwright's iPhone 13 descriptor was used.
