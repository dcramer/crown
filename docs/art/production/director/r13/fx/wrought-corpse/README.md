# Wrought corpses don't bleed (FX-AUDIT #13)

- `fight-day.png`, `fight-night.png`: Council wrought (red) against the Empire (blue), main left, branch right: mid-fight, the dead lying, and the ground once the corpses crumble. `tools/audit/wrought-plate.mjs`.
- A blow on a wrought throws oil, a fleck of ley, bronze and stone (`factionFx.ts` spray `oil`) and can leave a small oil stain. No red drops.
- Its corpse is a broken block: the legs folded under it, the block split, the far half tipped off, the slot dark, plates and stone shed (`councilUnits.ts` `heap`). The fallen's red is dulled, so a red side's plate no longer glows like blood at night (`unitBatch.ts` `uOil`).
- Once the corpse crumbles it leaves a soaked patch of oil, no bigger than the bones, with a thread of ley, a few chips and one tipped plate, unoutlined and close to the ground's value (`pixel/wroughtRemains.ts`; round 2 `ground-stamps-8x-r2.png` over round 1's black blocks, `-r1`).
- `falls.png`: the death frames, main above, branch below. Every colour is from councilKit's ramps.
- The Ingeneer is a man: he bleeds red and leaves bones (`stature.ts` `stuffOf`: `wrought` for every other Council unit).
