# Round 12: the Company's coat-and-hat kinds, one shape each

The Company of Zeroes fielded five kinds that read as the same man in a coat and hat. This round gives each of them a shape you can read with the team colour greyed out. Each sheet shows main (left) beside this landing (right).

| Kind | Change |
|---|---|
| Pikeneers (worker) | None. Main's drawing: the upright pike and its pennon. |
| Triflemen (melee) | None. |
| Arbalest Team (ranged) | In profile, the pavise slung on his back shows a strip of its painted face standing up past his hat. Before, it was edge-on: three pixels of sackcloth. The crossbow at rest is drawn as a bow with a stock. |
| Petardier (sapper) | The petard is a bronze bell with a lit fuse, held in both arms at his belly with the mouth forward. It is the same low, round mass in every facing and frame. A team-cloth sling crosses the bell. From behind (N, and NE) you see his back, the rim past his hips and the fuse's glow over his shoulder. On his knees (die0) he hugs the bell whole to his chest. He keeps the hurried walk. The linstock is gone. |
| Tallyman (caster) | He carries no weapon. He has an open ledger, a quill in his hand and a purse. When he casts he raises a writ with the company's brass seal. His old pennant staff is dropped (see docs/factions/free-companies.md). |

## Painter changes

The parts live in `src/pixel/companiesUnits.ts`. Two small additions to the doll serve the Petardier:

- **`shield.back`** (`dollUnits.ts`) draws gear held before the body under the body, seen from behind and walking away on a diagonal. Without it, the bell was laid over his back with its mouth showing, and N read as S.
- **`kneel`** (`FigureSpec`, read in `mwUnits.ts`) is a per-unit figure for the first death frame. Here it lifts the bell clear of `seated()`'s cut at the hips. `seated()` itself is unchanged for every other unit.

## Sheets

| File | What |
|---|---|
| `frames-4x.png` | Man m0 of each kind at 4×: S, SE, E, NE, N for idle, walk and attack. |
| `frames-4x-greyed.png` | The same with team colour greyed. |
| `frames-1x.png` | The same at 1×, in colour, team greyed and as a solid silhouette. |
| `squads-1x.png`, `squads-3x.png` | Every man of each squad, idle S to N, in colour and greyed. |
| `battle-1x.png` | A real game on the Sundered Vale, real GPU, HUD hidden, at 1×. Day and night, drawn up and marching; day also team greyed. |
| `battle-1x-enlarged.png` | The same 1× crops enlarged 3× with nearest-neighbour scaling. |
| `battle-3x.png` | The 3× zoom, by day and night. |

## Measures

**Rolecheck** (`tools/audit/rolecheck.mjs --f coin`): all 66 Company pairs pass, with 0 flagged. The five kinds' ten pairs (silhouette distance; the read score in brackets):

| Pair | main | landing |
|---|---|---|
| Pikeneers~Arbalest | .313 | .319 (.610) |
| Triflemen~Petardier | .305 | .322 (.644) |
| Tallyman~Petardier | .309 | .330 (.681) |
| Pikeneers~Triflemen | .357 | .357 |
| Pikeneers~Petardier | .354 | .375 |
| Triflemen~Tallyman | .390 | .378 |
| Triflemen~Arbalest | .378 | .386 |
| Arbalest~Tallyman | .319 | .389 |
| Pikeneers~Tallyman | .339 | .402 |
| Arbalest~Petardier | .407 | .433 |

- The floor among the five rises from .305 to .319.
- The lowest Company pair overall is still Powder Cart~Ribald at .304, which this round doesn't touch.

**Teamcheck:** 0 flagged, and 0 flagged with `--cb`. The Petardier's team share is .163.

**Perf** (`tools/perf-scene.mjs --night --fa coin,crown --runs 2`, A/B against main's build on a loaded machine, load about 35):

| Build | fps | main-thread work | most draws |
|---|---|---|---|
| main | 57.8 | 11.7 ms | 60 |
| landing | 58.5 | 11.4 ms | 63 |

Both builds stay well under the 400-draw bar.

**Other gates:**
- typecheck: clean;
- `npm test`: 237/237;
- `npm run smoke`: passes.
