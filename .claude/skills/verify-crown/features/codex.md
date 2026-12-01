# Codex

The codex is the in-game reference book. It covers the six peoples, units, buildings, spells, research, the wilds, sites, the Vale, the world and the controls, each with lore and numbers. It opens over whatever screen the player is on and closes with Esc or Done.

## Sub-features

- `codex-title`: open it from the title's Codex entry.
- `codex-menu`: open it from the in-match menu.
- `codex-link`: a `#codex/<section>/<people>/<key>` link opens that card directly.
- `codex-browse`: arrow keys browse, Q and E change section, 1–6 choose a people.

## How to get to it (user POV)

- Title: click Codex (`.fe-more [data-m=codex]`).
- Battle: press F10, then click Codex (`[data-a=codex]`).
- Open a URL ending in `#codex`, or `#codex/…` for a specific card.

## Driving it with crown-verify

Preconditions:

- A server launched by this run, and `doctor` OK.

- **From the in-match menu.** Run `node $V drive "$RUN" menu-codex`. The screenshot `05-codex-open-from-the-in-match-menu.png` shows the codex with "Six peoples, one Vale…" and the hint "1–6 people". After Esc, the codex is gone.

## Gotchas

- Only the in-match entry has a journey. The title entry and `#codex` links are unverified until one is added.
- The codex is a lazily loaded chunk. A failed load shows an "updated" note instead of the codex, so treat that as a failure, not a pass.
