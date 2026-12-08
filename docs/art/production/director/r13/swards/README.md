# Round 13: the pale swards pulled under the armies

The pass's third-worst read (r13/pass/vale-day-1x-2x.jpg): every start's plateau was a pale lime sheet, the brightest
ground on the map and lighter than the armies standing on it. There were two causes in `PixelTerrain.ts`:
- The plateau lift added a quarter of value (+30% red, +22% green). The screen grade dulls and darkens only green
  ("leafy"), so the warmer sward escaped it and read lighter still.
- The opening's straw patches round each start were scaled a step up (×1.1).

On the forest maps (the Vale, the Crown, the Ring, the Moot), high ground now parts from the lowland by hue: sun-dried
olive against cool green, with no lift in light. The opening's straw sits a step down like its clover and hollow. Themed
maps keep the value lift, because their tone maps by value. The Winterfold is unchanged and the March moves 0.4% (the straw).

Measured, the Vale at 1× by day (luma): start plateau 121 → 92, its sward 96 → 74, lowland 72.

- `vale-1x.jpg`: main left, branch right; the hall by day, the third by day, and the hall at night.
- `hall-2x.jpg`: the start's plateau and the lowland beyond the cliff.
- `toned-maps-main-1x.jpg`: the March, the Tithe, the Winterfold and the Waste on main. The Tithe's whole ground is a pale
  straw sheet, which is its theme and is left for its own round.
