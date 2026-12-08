# Round 15: Bitterium as poison, not neon

Across the map pass, Bitterium was the most saturated thing on any map: neon-lime spikes, brighter than team colour,
fire or magic. The Gnash owner asked for a sickly yellow-green crystal that glows only in a few facets. The change is in
`src/render/CrystalOverlay.ts` (view only; wild fields use the same crystal).

- **Shards:** dull sulphur crystal, with a lit face, a shadowed face, and a dark rind on the shadowed flank. Only some
  shards are hot, and on those the whole lit face glows a pale, sickly yellow-green. There are more hot shards, and
  taller crystals, where a field is thicker.
- **Stain:** a sour, sallow stain, a little deeper on a thick field.
- **Thin fields:** a stripped field keeps its outline as a stain with a few low stubs. On main, a field below about a
  third of its cap was not drawn at all. The texel now encodes "a field is here" from 0.31 up, with the amount above that.

The owner's four checks:
1. **The field reads at 1×, day and night.** The hot facets clear the night grade's glow threshold, so the field shows
   as glowing points in a dark stain.
2. **It still says "hazard".** It is yellow-green crystal in a dark rind, apart from the grass and the Thornwild's
   growth. At night it holds as small points, not a wash.
3. **Full versus thin.** The third column of the 1×/2× plate strips the west half of the field to 30 of 300. It shows
   fewer, lower stubs, while the east half stays dense.
4. **Wild fields.** There is one palette for every field. The test field in these plates is a wild one.

Plates (main on top, branch below):
- `field-1x-2x.jpg`, five columns: the Vale at 2× by day and at night, thin against full at 2×, then 1× by day and at
  night. It shows a Hogvester on the field and a fight at its east edge.
- `field-4x.jpg`: the crystals close up, by day and at night.

Cost: `perf-scene --night`, production builds, both orders: main 57.5/57.3 fps, GPU 1.08/1.07 ms; branch 57.3/57.7 fps, GPU 1.07/1.07 ms.

Follow-up, from the owner's read: the hot faces were near pure lemon at 4x and would read as gold. They are tilted to a sour chartreuse, about halfway back toward main's green, with the same brightness and count (`hot-chartreuse-4x.jpg`: lemon on top, chartreuse below).
