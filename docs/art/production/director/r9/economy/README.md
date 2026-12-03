# R9 economy: the works at work

The review found nothing alive at the mine: workers went into the Mining Camp and were never seen again (`06_gathering`, `63_watch_4min`). In the sim a camp's crew lives inside the works (`Building.inside`) and its pay is a once-a-second tick (`Game.economy`). Nothing walks between the works and the hall. This is true of the Empire's Mining Camp, the Night Elms' Entangled Vein and the Rimeswarm's Frost Pit. The Council's Mass Exactor has no crew at all.

So the fix is view only: porters, made from plain sim state and never read back.

- **`src/render/Haulage.ts`.** For each works of those four peoples that is built and still holds gold, porters carry loads to the side's nearest seat (hall, keep or castle) and walk back empty. That is one porter for every two of the crew inside, two for the Exactor, and one once the vein runs thin (`VEIN.warn`). A spent vein has none. Each route is a small A* over open tiles, from the works' south door to the seat's, then straightened. It is made once and found again every 30 s. Porters step out of the doorway and back into it, with a puff of dust. The crew in the doorway throws a pick's sparks and chips; the Drains throw frost and the Wisps light. Porters run on a clock driven by the view's dt, and their spacing uses `Math.random`. Fog and a whiteout hide a foe's porters as they hide any unit (checked in a fogged game: the foe's porters were all hidden and ours were shown). The porters have no team ring, so they read as the works at its business, not as units to select. Clicking them does nothing.
- **`src/pixel/haul.ts`.** This adds a `haul` variant of each people's worker sheet with its load stamped onto every frame, placed from the drawn figure's crown and the way it faces:
  - the Empire: an open sack heaped with gold, after WC2;
  - the Elms: a gold mote above the Wisp;
  - the Rimeswarm: a frosted lump of ore on the Drain's dome;
  - the Council: a banded bronze tub of ore on one shoulder.

  The porters draw through the unit batch, at most two extra batches for each side and people in view.
- **The Gnash and the Company are unchanged.** Hogvesters already haul in the sim and show on the road. The Company's stakes pay over the link, and nothing carries the gold.

## Numbers

`node tools/audit/economy.mjs` captures a spectated AI game (seed 11, the Vale) at about minute 4. It shows the works and the seat in one 3× view and takes 60 frames, 1 s apart. "Moving px" counts the pixels in the works-to-seat corridor that changed between frames: units, porters, smoke and effects. The armies come and go, so the mean is noisy. The quiet frames (p10) show the economy best.

| People | before median / p10 | after median / p10 |
|---|---|---|
| Empire | 3186 / 324 (5 still frames) | 9174 / 6375 (0 still) |
| Night Elms | 1818 / 261 (6 still) | 5622 / 3255 (0 still) |
| Rimeswarm | 7276 / 3735 | 11457 / 8235 |
| Council | 5061 / 1854 | 11104 / 6927 |
| Gnash (unchanged) | 7794 / 2910 | 9675 / 4419 |
| Company (unchanged) | 11844 / 1188 | 12783 / 927 |

The Gnash and Company rows are the noise floor, since neither changed. Sheet: `economy-strips.png`. It has two rows per people, before on top and after below, with eight frames a second apart at half size.

## Costs

- **`Haulage.frame` alone,** timed in the page over 3000 calls in an AI game at minute 5: 3–7 µs a frame.
- **`perf-scene --night`** (2 runs each, alternating, load average 110–140): main 35.7 fps and 20.9 ms of main-thread work; this build 41.6 fps and 18.6 ms. Draws: main up to 36–40, this build 43–45.
- **`perf-scene` normal** (load 113–195): main 45.3 fps and 15.5 ms; this build 49.1 fps and 14.1 ms.

On a box this loaded, those differences are noise.

## Gates

- typecheck: pass.
- `npm test`: 231 pass.
- `determinism:ban` and `sim:boundary`: pass.
- teamcheck: 156 sprites, 0 flagged.
- smoke: pass, including headless vs drawn: same.

## Verdict by eye

- **The Empire, at 3× and 4×,** reads as WC2's peasant: a gold heap over the hat going home, an empty basket coming back. At night the gold stays the brightest thing on him.
- **The Wisps' mote** reads at 3×.
- **The Rimeswarm's lump** is small on the Drain. It reads as gold on the dome, but only just at 3×.
- **The Council's tub** reads as a load on the shoulder. A stack of bars on the hood looked like a yellow hat, so I dropped it.
- **At 1×** a porter is a dot of gold moving between two buildings. That is enough to show the economy running.

## Still open

- No ore pile by the door, and no cart.
- A vein running thin shows only as fewer porters, beside the works' own thin art.
- The Company's stakes have no visible haul.
- An empty porter still looks like a worker; only its missing ring tells them apart.
