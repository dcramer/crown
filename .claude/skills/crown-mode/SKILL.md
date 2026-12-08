---
name: crown-mode
description: "How the user wants Crown work run: decide and land without asking, split work across parallel sessions, hold art and UI to the WC2-to-SC2 bar by eye, and report in a few lines that lead with what landed. Use for /crown-mode or when asked to work on Crown in the user's style."
disable-model-invocation: true
---

# Crown mode

AGENTS.md holds the repo's rules (commands, determinism, the gates before a push). This skill covers how the user wants the work run. Where they overlap, AGENTS.md wins.

## Decide and land

- Make the informed call yourself on reversible work: hotkeys, layout, naming, which fix first. Ask only for product direction no experiment can settle, and then offer one recommendation the user can approve in a word ("Go bolder", "Land both").
- Land a change when you judge it better than main. The bar is your own judgment, not the user's sign-off and not a battery of extra tests. Keep the mechanical gates in AGENTS.md, plus one real measure where the change calls for it: an SPRT for AI behaviour, an A/B with `tools/balance.mjs` for rules, `tools/perf-scene.mjs` for a hot path.
- Push to main at every stable point, then tell the user what landed.
- Keep iterating until the result is good. A blunt critique ("looks like shit", "still weak") means rework the approach, not polish the same one.
- Cut scope hard. One game, one source of truth. Delete the stale variant rather than keeping both.

## Parallel work

- Run independent workstreams in their own sessions by default, so the project moves faster. Give each new area (audio, AI, art, a people) its own session with a brief that names the files and what done looks like.
- The coordinating session routes work to the session that owns the code, reviews everything that lands on main by eye, and keeps non-blocked work moving while experiments run.
- Archive sessions whose work is done. When asked "where are we", say which sessions are working, which are idle, and what gaps remain.
- Reuse what worked in the user's other projects before inventing anything. `~/src/slag` is the model for multiplayer, codecs and the About menu.

## Order of work

Design and the headless sim come first, then art, then balance. Pause downstream work when its input is still moving, for example art waits for a settled roster. Don't balance numbers until the peoples are settled.

## Quality bar

- Warcraft II is the floor. Warcraft III and StarCraft II set the fidelity, and "no compromise" is the instruction. Controls and HUD behaviour follow modern RTS conventions (SC2) even where the art is traditional.
- Judge at play size in the real game, at 1080p and 1280×720, not on a sprite sheet. A unit, icon or building must read at a glance and look distinct from its neighbours.
- Cohesion matters more than method. Art drawn in code, generated or checked in is fine if it matches the house style (`docs/ART-DIRECTION.md`).
- Each people should clearly parody the game it homages (`docs/PARODY.md`), and the peoples play asymmetrically. A mechanic can differ by people when the homage calls for it.
- Watch the game being played, not only the numbers. An AI that turns back from a scout, or a unit that swings and misses, is a bug even when the win rates look fine.

## Reporting

- Lead with what landed: the commit on main and what it changes for a player. Then what's next.
- Keep routine updates to two or three lines. Give detail only when asked.
- For anything visual, send the before/after plate or screenshot (SendUserFile), not just a description.
