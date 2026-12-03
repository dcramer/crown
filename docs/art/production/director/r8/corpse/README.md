# Round 8, item 1: the fading dead (757a960)

**Cause.** The screen grade (`render/Renderer.ts`) reads the frame's alpha as "a unit here" (1 − a).
- A living unit writes its own alpha.
- A fallen body is opaque, so the grade reads it as land.
- While a corpse faded by opacity, every pixel of its sprite rectangle, transparent ones included, left an in-between alpha. The grade then treated the whole rectangle as half a unit, under storm and night: the pale pink-beige smear in the review's crop-corpse and crop-winterfight.

**Fix.**
- Corpses never fade by alpha. Over the last 2 s they darken toward the ground's dark (by half), then crumble away in 2×2 clumps. The fade goes in eighths, so it reads as steps and not as a dissolve.
- The fade is drawn in `pixel/unitBatch.ts`; `pixel/corpses.ts` keeps the timing.
- Ground dust moved to its own particle layer (`Effects.dirt`, renderOrder 0.6). The fallen sit at 0.5, so both now draw under every living unit.

**Sheet.** `corpse.png`:
- before: main 3eaaa8c, in a storm on the Vale;
- after: the same kill, frames through the fade, a lightning flash included;
- the Winterfold.

**Verdict.** No smear in any frame, by day, at night or in a storm. The bones decal takes over where the body was.
