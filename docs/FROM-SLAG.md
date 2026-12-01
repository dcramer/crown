# What Crown takes from slag

[slag](../../slag) (`~/src/slag`) is the owner's other browser game: a Next.js party platformer
with online play. Much of it has nothing to do with platforming. This file lists the parts that
are general enough for any browser game, says where each one lives in slag, and says how it maps
onto Crown.

**Status** says where each item stands in Crown:

- **done**: built in Crown.
- **multiplayer**: belongs to the multiplayer session, which is porting slag's netcode.
- **later**: worth doing, not started.
- **skip**: not worth it for Crown, or Crown already has it.

## "Codecs": slag has both kinds

When the owner said "codecs", slag has two things that fit the word:

1. **The codex** (`src/codex/`, route `/codex`). This is an in-game encyclopedia of every part,
   projectile, character and map. Each card is drawn live with the game's own renderer. The rest
   of this section is about it.
2. **The wire codec** (`src/net/codec.ts`). It packs an input frame into one integer (a bit per
   button, plus the pointer when it moved). It sits alongside `src/net/snapshot.ts`, which
   serializes and hashes the match state to detect desyncs. Both are netcode, so the multiplayer
   session owns them (see [Netcode](#netcode-and-state-serialization) below).

### The codex: done

**In slag.** `src/codex/main.ts` is a full screen with the game's backdrop and logo:

- An index of sections on one side (Parts, Cast, Maps), then cards. Each card shows a live
  drawing, a title and a one-line joke.
- Enter or Ⓐ opens a close-up with the numbers.
- Arrows or the d-pad move between cards; Q/E or LB/RB move between sections; Esc or Ⓑ goes back.
- Every close-up has a permalink, `/codex/<section>/<key>` (`src/codex/links.ts`). Links are
  built from registry keys, never display names, so a renamed thing keeps its link.
- The descriptions are derived from the game's data (`describe.ts` summarizes a part's modules),
  so the codex can't drift from the rules.

**In Crown.** [`src/ui/codex.ts`](../src/ui/codex.ts) is a shell dialog in the same frame as
Settings, so it opens over the main menu and over the F10 menu alike.

- **Sections:** Peoples, Units, Buildings, Spells, Research, the Wilds (monsters), Sites, the
  Vale (named places) and the World (lore).
- **Faction tabs:** Units, Buildings, Spells and Research have a tab for each of the three peoples.
- **Data from the game:** names, stats, costs, requirements and who trains what come from
  `src/core/defs.ts`, through `unitDef` and `buildingDef`, so the Thornwild's overrides show.
  The rules lines are the same ones the HUD's tooltips use.
- **Lore from the docs:** flavour comes from `docs/lore/NAMES.md`, read at build time, so the
  lore session's edits show up with no code change. The World section is built from
  `docs/lore/WORLD.md`, and the Peoples from the three people files.
- **Portraits:** each entry is drawn with the game's own sprites (`cmdIcon`, the HUD's portrait
  painter, over `portraitCanvas`).
- **Links and keys:** cards cross-link, so "Trained at Barracks" opens the Barracks. Arrows browse,
  Q/E switch sections, 1–3 switch peoples and Esc closes.
- **Permalinks:** on the main menu the URL follows what's open (`#codex/units/crown/cavalry`), and
  that link opens the main menu at the same entry, as slag's do. Keys are registry keys, not names.

### The About screen: done

**In slag.** `src/ui/screens/about.ts` and `markup.ts` (`aboutHTML`) render one card:

- "Entirely AI-generated" first;
- Made by (the owner, Claude, the character-model tool);
- Inspired by (the one game named by name);
- Credits for everything shipped that slag didn't make (fonts and word lists, each with a
  license);
- then links to the source and its license.

It is console-navigable like the main menu and is also a real route (`/about`).

**In Crown.** [`src/ui/about.ts`](../src/ui/about.ts) is a shell dialog with the same parts:

- the AI-generated line;
- Made by;
- Credits, each with a role, a name, an author and a license: the MiniWorld sprites (CC0, from
  `public/mw/LICENSE.txt`), the Cinzel and Alegreya Sans fonts (OFL 1.1), three.js and
  simplex-noise (MIT);
- the build: version, commit, build date and environment;
- a **Copy build info** button for bug reports.

It opens from the main menu, from the F10 menu and from `#about`. The source is private, so it
has no source link.

### Build stamp: done

**In slag.** Releases are tagged through Sentry (version plus commit) and shown nowhere in the
game.

**In Crown.** `vite.config.ts` stamps `__BUILD__` with the package version, the commit
(`VERCEL_GIT_COMMIT_SHA` on Vercel, else `git rev-parse`), the branch, the build time and the
environment. It is read through [`src/build.ts`](../src/build.ts). About shows it, and the title
screen shows a small `v1.0.0 · abc1234` in the corner, so a screenshot says which build it was.

## Netcode and state serialization

These are all **multiplayer**. The multiplayer session (porting slag's netcode) owns them. They
are listed here so nobody builds them twice.

| Slag | Where | What it is | Crown |
|---|---|---|---|
| Input codec | `src/net/codec.ts` | An input frame as bits plus an optional pointer; empty frames are omitted from bundles. Append-only bit order, enforced by a test. | Crown's lockstep would send `Commands` instead. The same idea applies: a compact, append-only, versioned encoding. |
| Snapshots and hashing | `src/net/snapshot.ts`, `SNAP_VERSION` | Serialize the match, hash it every N frames, compare across peers to detect desyncs. Bump the version when the shape changes. | Crown already has `src/determinism.ts` (`?determinism`). Desync hashing belongs with the netcode. |
| Wire and session | `src/net/wire.ts`, `session.ts`, `pace.ts` | Host-sequenced lockstep, prediction, joining and reconnecting, host migration. | Multiplayer. |
| Lobbies and invites | `src/ui/screens/lobbies.ts`, `app/r/[room]`, `app/api/oembed` | A lobby list, room codes in the URL, link previews for invites. | Multiplayer: rooms at `/?room=CODE` with an invite link (`src/ui/Lobby.ts`, `docs/MULTIPLAYER.md`). oEmbed is not built. |
| Replays and share links | (slag has none) | A seed plus a command log replays a lockstep match. | Future multiplayer work. Crown's lockstep sends only commands, so a replay is the seed plus `game.commandLog`. |

## Everything else, by area

### Screens, menus and navigation

| Slag | Where | Crown | Status |
|---|---|---|---|
| A router with real URLs per screen (`/`, `/codex`, `/about`, `/lobbies`), History API plus a memory history for packaged builds; debug query params ride along | `src/router.ts`, `src/routes.ts` | Crown swaps screens in place with `show()` in `src/main.ts` (title, room, battle), no reloads. Each mount returns an unmount, and `game.dispose()` stops the loop, closes the audio and drops every listener. The query string still names the screen (`?play=…`, `?room=…`) for refreshes, shared links and the test tools, and hash links (`#codex/…`, `#about`) cover the dialogs. Slag's History router is more than Crown needs. | done (switcher, hash links); skip (router) |
| 404 and error screens: one line and MAIN MENU; the error screen does a hard reload since the app is in a bad state | `src/ui/screens/plain.ts`, `app/global-error.tsx` | Crown has none: a throw during generation leaves the loading card up forever. A shell dialog with "Reload" and the build info would cover it. | later |
| Console-style menu navigation: arrows, Enter, Esc and gamepads (stick or d-pad, Ⓐ, Ⓑ), with button prompts that switch to pad glyphs when a pad is plugged in | `src/ui/settings-nav.ts`, `src/ui/prompts.ts`, `src/ui/glyphs.ts`, `src/ui/input-mode.ts` | Crown is mouse and keyboard. The codex and About take keys. Gamepad support doesn't fit an RTS. | done (keys); skip (pads) |
| A dialog stack that owns the keyboard: Esc backs out one layer, nothing leaks to the game behind | slag's menus each own their keys | `src/ui/layer.ts`: every modal is a layer, and the game's key handlers stand down while one is open. In a game, Esc backs out a mode, a submenu, the war table, the selection, then opens the menu. | done |
| A server-rendered first paint for screens | `app/*/page.tsx` | Crown is a static Vite site. | skip |

### Settings

| Slag | Where | Crown | Status |
|---|---|---|---|
| Tabbed settings (Audio, Video, Touch, Keyboard, Mouse, Gamepad), the same menu in game and on the title screen | `src/ui/menus/settings.ts`, `src/ui/standalone.ts` | Crown's Settings (`src/ui/dialogs.ts`) is one page shared by both. Tabs would come with more settings. | later |
| Key rebinding grid, per profile, with a "press a key" capture | `src/ui/menus/settings.ts`, `src/input/bindings.ts` | Crown's hotkeys are generated per command card (`hotkeyFor`). Rebinding would need a binding layer under `Input.ts`. | later |
| Graphics quality tiers, pinned or automatic by device | `src/ui/touch/device.ts` (`savedQuality`) | Crown has no quality setting. A tier switching off the night, shadows and the water shader for weak GPUs would help laptops. | later |
| Versioned local profile: `version` field, a cast version that discards stale saved looks, storage treated as untrusted input | `src/ui/profile.ts` | Crown's `src/core/settings.ts` keeps settings, and onboarding keeps `crown.tutorial`. Copy the rule that storage is untrusted (clamp on load) and the version field. | later |

### Debug, tooling and performance

| Slag | Where | Crown | Status |
|---|---|---|---|
| A debug API on `window` driven by URL params (`?seed`, `?theme`, `?players`, `?bots`…) for scripted screenshots and repros | `src/debug.ts` | Crown exposes `game`, `input`, `hud`, `table` on `window`, and has `?play`, `?sim`, `?determinism`, `?gallery`. A `?seed=` param to reproduce a map would be the next useful one. | later (`?seed`) |
| A dev overlay (`?debug=1`): FPS, a frame-time breakdown by section, entity counts, heap, a frame-time graph; lazy-loaded | `src/devtools/overlay.ts`, `profiler.ts` | Crown has no overlay. Lazy-loading one behind `?debug=1` or F3, with sim, render and fog time per frame, would make performance work much easier. | later |
| Field frame pacing: per-phase frame histograms sent as metrics | `src/frame-pacing.ts` | Needs telemetry first. | later |
| Screenshot, perf and determinism scripts (`pnpm shot`, `pnpm perf`, `pnpm determinism`) | `tools/` | Crown has `tools/smoke`, `tools/audit`, `tools/determinism.mjs` and `tools/tutorial-test.mjs`. | skip (has them) |
| Level generation in a worker | `src/level-worker.ts`, `src/level-ahead.ts` | Crown generates the map on the main thread behind the loading card. `src/world/mapgen.ts` imports no three.js, so it could move to a worker and let the card animate. Painting the terrain (`PixelTerrain.ts`) would stay on the main thread. | later |

### Telemetry and errors

| Slag | Where | Crown | Status |
|---|---|---|---|
| Host-agnostic telemetry: the game calls `reportError`, `reportEvent`, `reportMetric` and `addBreadcrumb` and never imports an SDK. The host installs a backend; with none, every call is a no-op. Per-name rate caps, a per-page event budget and a noise filter. | `src/telemetry.ts`, `app/sentry-*.ts`, `docs/TELEMETRY.md` | Crown reports nothing. This is the right shape when Crown adds Sentry: a small `telemetry.ts` facade, tags for faction, difficulty, map seed and game time, and only on production deploys. | later |

### Distribution

| Slag | Where | Crown | Status |
|---|---|---|---|
| A web app manifest (installable, landscape, standalone), icons made by a brand script | `app/manifest.ts`, `tools/brand.ts` | A `public/manifest.webmanifest` plus icons would let Crown install as an app. No service worker is needed for that. | later |
| Open Graph and Twitter cards, a site description, oEmbed | `app/site.ts`, `app/layout.tsx` | `index.html` has a title and an inline favicon only. Description and `og:` tags with a key-art image would make shared links look like a game. | later |
| `robots.ts`, a canonical URL per page | `app/robots.ts` | Not needed for a static single page. | skip |

### Project process

| Slag | Where | Crown | Status |
|---|---|---|---|
| An owner-decisions log: every decision the owner made, dated and sourced, with its status | `docs/DECISIONS.md` | Crown's decisions are scattered across DESIGN.md, DESIGN-v2.md and commit messages. With seven sessions pushing to main, one log would save re-litigating. | later |
| A TODO backlog per area | `docs/TODO.md` | Crown keeps plans in its design docs. | later |
| Lint rules that enforce architecture (no telemetry in the sim, no `history.pushState` outside the router) | `tools/lint/` | Crown has only `tsc`. | skip for now |
