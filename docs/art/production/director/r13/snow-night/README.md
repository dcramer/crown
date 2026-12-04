# Round 13, item 1: armies on snow at night

Round 12's darkness measure (r12/darkness/) found that on the Winterfold at night every army's lit value was the
snow's own: L* about 56 on ground of 54. The armies parted from the ground by hue alone. That covers every army on
every snow map at night: the Winterfold and the Long Ice, both `theme: 'winter'`.

**Verdict by eye:** fixed. On moonlit snow the armies now stand dark against the ground, as they do on snow by day,
while team colour, the Rime's ley and the spell glows still burn. The Elms' great-cats and hippogriff no longer glare
pale grey on pale grey. The snow is no brighter than before, and the Vale and the March are unchanged.

## The change (view only: `src/render/Renderer.ts`, the night grade)

At night the living take only half of the night grade. `pixel/unitBatch.ts` also lifts their darks a step first. That
is what makes them stand above dark sward, and it is also why they landed on the snow's value. Now, for a unit's
pixel at night, the grade reads how pale the ground behind it is and sinks the figure when it stands against pale
ground:

- **Where the ground value comes from.** The grade samples the painted terrain texture behind the pixel, at five
  taps 1.5 world units apart: its luma minus its chroma, with tree crowns (the canopy map) counted as dark. It reads
  the terrain, not the frame, so a packed army can't hide the ground from the units in its middle. Snow scores about
  0.7. The Vale's sward is as light as snow before the grade's green pull, but it scores 0.18 to 0.38 (p10–p90) and
  the March 0.14 to 0.22. Both sit under the 0.45 threshold, so the term is exactly zero there.
- **What sinks.** On pale ground, body pixels darken by up to 40%. Team colour and glows don't darken. Highlights
  (steel, bone, a lit rim) keep half their light. Lamp pools and lightning flashes are exempt, since the ground there
  isn't moonlit snow.
- **Team colour.** The team colour's darker steps lift by up to 30%, scaled to fit under 0.94. Without that, teal's
  dark steps sank toward the darkened Crown sapper (teamcheck on snow, night ΔE 23 → 18). Light steps are not
  lifted: lifted, pale blue went white and cb lime crept onto the Gnash's olive.
- **The plumbing.** `PixelTerrain.tex` became `readonly`, and `GameView` hands the grade the terrain and canopy
  textures in one line, `renderer.setGround()`. Headless games build no view, so the sim never sees any of this.

## The numbers

`node tools/audit/army-value.mjs out/ --maps vale,winter,march`, all six peoples. Before is main 5993ac0a (dev server);
after is this change. 1×, both seats averaged. 3× agrees within 0.6.

**The headline: figure/ground ΔE on snow at night**

| | crown | horn | wild | well | coin | rime |
|---|---|---|---|---|---|---|
| ΔE fig/ground | 34.2 → **37.1** | 36.6 → **40.0** | 31.9 → **35.7** | 36.4 → **40.3** | 33.4 → **36.5** | 34.9 → **37.3** |
| lit L* | 56.7 → 48.3 | 53.0 → 44.6 | 57.8 → 48.5 | 56.0 → 48.0 | 55.9 → 47.2 | 52.9 → 46.0 |
| median L* | 39.9 → 30.9 | 34.5 → 28.3 | 41.4 → 31.2 | 40.5 → 29.3 | 40.1 → 30.6 | 34.6 → 30.0 |
| ink (< L* 12) | 5.4 → 21.6% | 7.0 → 25.3% | 3.2 → 20.1% | 3.9 → 15.8% | 5.8 → 21.3% | 6.4 → 19.9% |
| snow round them, L* | 54.0 → 54.1 | 54.4 → 54.3 | 54.0 → 54.0 | 54.1 → 54.0 | 53.8 → 53.8 | 53.1 → 53.1 |

Every army's lit end now sits 6 to 10 L* under the snow, where it sat 1 to 4 above it. **The snow's own L* at night is
unchanged** (53.1–54.4 both times). Ink at night is still about half of the day's 36–43%, so the outlines read as ink
again without the army going black.

**Nothing lost elsewhere: figure/ground ΔE, before → after**

| map, hour | crown | horn | wild | well | coin | rime |
|---|---|---|---|---|---|---|
| Vale, night | 30.7 → 30.6 | 30.6 → 30.5 | 29.5 → 29.6 | 32.8 → 32.6 | 30.1 → 30.1 | 30.0 → 29.9 |
| Vale, day | 31.6 → 31.5 | 33.9 → 33.9 | 34.3 → 34.3 | 33.8 → 33.9 | 31.6 → 31.6 | 37.1 → 36.9 |
| March, night | 29.5 → 29.5 | 30.0 → 29.9 | 28.9 → 29.0 | 31.7 → 31.9 | 29.5 → 29.5 | 29.6 → 30.0 |
| Winterfold, day | 48.4 → 48.6 | 53.1 → 53.3 | 49.6 → 49.6 | 50.0 → 50.3 | 49.2 → 49.4 | 54.2 → 54.4 |

These are run-to-run noise (idle frames), not change:
- By day the new code doesn't run at all (`uNight > 0` gates it), and day still moves by up to ±0.3.
- On the Vale and the March the ground term is exactly zero, as above.
- The Vale at night moves by at most 0.2.

## Gates

- **teamcheck: 0 flagged, usual colours and `--cb`.** Run on this change from a dev server; main was 5993ac0a.
  - **Also run on snow at night.** A scratch copy of the tool loads the Winterfold and points the grade's view at a
    painted snow spot away from any lamp, instead of off the map. That gives 0 flagged and 0 flagged with `--cb`.
  - **Mean change in night team ΔE on snow:** +6.0 with the usual colours, +4.8 with `--cb`.
  - **Lowest night team ΔE:** 23 (the Crown sapper in teal, the same as main) and 21 with `--cb` (the Gnash air in
    lime, 44 on main: its olive body sinks toward lime's dark steps). The bar is 20.
- **typecheck; `npm test`:** 237 pass.
- **`sim:boundary` and `determinism:ban`:** pass.
- **`tools/determinism.mjs`:** PASS, including headless against drawn.
- **`npm run smoke`:** passed.
- **Perf, `perf-scene --night --uncapped`, main build against this build, two runs each.**
  - **GPU:** 0.95 → 0.99–1.01 ms on the Winterfold and on the Vale (the five taps run for every unit pixel).
  - **fps:** within noise, main-thread bound: Winterfold 155.6 → 147.9, Vale 130.6 → 132.0.
  - **Draws:** 37–52 in every run. No draw is added.
  - **Startup:** within noise. Cold 3356 → 3431 ms, warm 2836 → 2804 ms.

## The sheets (before above after)

| File | What |
|---|---|
| `strip-winter-night-1x-big.png`, `strip-winter-night-3x.png` | army-value's six armies on the Winterfold at night, blue above red, 1× enlarged 3× and 3× (halved) |
| `strip-winter-day-1x-big.png` | the same by day: unchanged |
| `strip-vale-night-1x-big.png`, `strip-vale-day-1x-big.png`, `strip-march-night-1x-big.png` | the other grounds: unchanged |
| `battle-winter-crown-horn-night-3x.png`, `-1x.png` | a real battle (director.mjs) on the Winterfold at night, Crown against Gnash |
| `battle-winter-wild-rime-night-3x.png`, `-1x.png` | the same, Elms against Rimeswarm |
| `battle-vale-crown-horn-night-3x.png`, `-1x.png` | the Vale at night: nothing lost |
| `battle-winter-crown-horn-3x.png`, `-1x.png` | the Winterfold by day: unchanged |

The battles are separate runs in real time, so the fight's frame differs a little between before and after. The 1×
sheets are 1× as shot, cropped to the quarter of the screen round the fight.

## Open

- The term reads pale ground of any kind, so a unit on a pale stone road at night darkens too. No current non-snow
  map has such ground under its armies (the Vale scores under 0.38), but a new pale theme would.
- The frozen mere and the Long Ice's river read as pale where the terrain paints them pale. A unit on dark open water
  doesn't sink, which is right.
- The Gnash air with cb lime sits at 21 on snow at night, one point over the bar. It is the case to watch if either
  the lime ramp or the Gnash's olive moves.
