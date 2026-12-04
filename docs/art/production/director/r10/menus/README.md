# r10 · menus: one frame for every dialog

The fourth fresh-eyes review found three frame styles in the menus. Settings and the War Council
wore a dark board with a thin gold rule, Yield the Field wore grey stone bricks, and the Field
Manual wore charred planks. All of them come from one source. The HUD sets `--panel-tex` on
`body` to its people's console texture (`panelTexture` in `src/ui/HUD.ts`: flagstones for the
Empire, planks for the Gnash), and two dialog rules painted it as their fill:
`.modal .panel` (in the shared-chrome rule beside `.console`) and `.shell-modal .panel`. On the
title no HUD sets the variable, so the same dialogs came out as the plain board. In a battle,
every dialog came out in stone or planks, depending on your people.

## The fix (src/style.css)

- `.modal .panel` left the textured shared-chrome rule, which now frames only the console, the top
  bar and the status strip. It also lost the texture fill and frame in `.shell-modal .panel`, which
  is deleted.
- The dialogs section's `.modal .panel` now holds the frame once, for the HUD's dialogs and the
  shell's: `var(--board)` fill, then ink, `--gold-lo`, `--gold`, ink, and a drop shadow. That is
  the Settings board, unchanged.
- The docked tip (`.tut-dock`) is HUD chrome, not a dialog: it opens no layer and wears the HUD
  plate. It keeps the console texture through its own rule.
- `panelTexture` stays, because the console, wings and info panel still use it. The only thing
  retired is the dialogs' use of it.
- Buttons were already one family (`.modal button`): a slot for secondary, `.primary` for gold and
  `.danger` for muted red, all the same shape. No change was needed.
- No TS changed, and nothing drawn on the battle's canvas changed, so no perf A/B was needed.

The frame takes the tokens, so in a Gnash battle `body.theme-horn` gives the board its browner
`--board` and bronze `--gold`, as it does the HUD around it. It is the same frame in the people's
palette. Pinning dialogs to the default palette would be a one-line change, if the director prefers that.

## Every dialog

| Dialog | Where | Before | After |
|---|---|---|---|
| Settings | title | board | board |
| Settings | battle (from the menu) | stone (Empire) / planks (Gnash) | board |
| Codex | title | board | board |
| Codex | battle | stone / planks | board |
| About | title | board | board |
| About | battle | stone / planks | board |
| Replays (and its Delete confirm) | title | board | board |
| Key capture (Settings → a key) | both | as Settings | board |
| Game Menu (F10) | battle | stone / planks | board |
| Field Manual (F1) | battle | stone / planks, dark wells | board, same wells |
| Yield the Field? (Surrender) | battle | stone / planks | board, small |
| Restart the battle? | battle | stone / planks | board, small |
| Leave the battle? (Quit) | battle | stone / planks | board, small |
| End screen (Victory / Defeat) | battle | stone / planks | board |
| Out of Step / The Host Is Gone | online battle | stone / planks | board |
| Something Broke | any | board (title) / texture (battle) | board |
| Docked tip | battle | HUD plate + texture | unchanged (HUD chrome, not a dialog) |

## Sheets (1920×1080, real GPU, real game: before left, after right)

- `menus-title.png`: Settings, Codex, About and Replays on the title. These were already the
  board, and they are unchanged.
- `menus-battle-empire-1.png`, `-2.png`: the Game Menu, Settings, Yield, Restart, Quit, Field
  Manual, Codex, About and the end screen, in an Empire battle (stone before).
- `menus-battle-gnash-1.png`, `-2.png`: the same dialogs in a Gnash battle (planks before).
- `menus-family-after.png`: twelve dialogs after the fix, from the title and both battles.

They were captured by a Playwright script that opens each dialog through its real control (F10,
the menu's buttons, Surrender, the title's entries).

## Verdict by eye

They are one family. Side by side, every dialog is the same dark board with the same thin gold
rule and a Cinzel title. They differ in size and content only. The Field Manual's and the end
screen's recessed wells now sit on the board, not on planks, and read as content, not a second
frame. The Gnash battle's dialogs are a shade warmer through the theme tokens.

## Open

- The Field Manual's Close is a secondary button where Settings', the Codex's and About's
  Done are primary. The button is in `HUD.ts` (`<button class="close">`), which this brief
  doesn't own.
- The Replays row (Watch, Export, Delete) wasn't captured with a row. The test battle's kept
  replay didn't reach the list headlessly. Its buttons use the shared `.modal button` classes.
