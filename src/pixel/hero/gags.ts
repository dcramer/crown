/**
 * Parody gags drawn into the hero buildings (docs/PARODY.md): shape and material, never colour, and
 * no faces. Each is a few pixels: if it doesn't read at play scale it is a detail, not a joke.
 */
import type { Pix } from '../Pix';

/** The gold slot by a seat's door, where the gold goes in by the neat load: a dark mouth in a bronze frame, its lower lip worn bright. 6×4. */
export function goldSlot(p: Pix, x: number, y: number) {
  p.rect(x, y, 6, 4, 0x5a4626);
  p.rect(x + 1, y + 1, 4, 2, 0x120e0a);
  p.rect(x + 1, y + 3, 4, 1, 0xb89858);
  p.set(x + 2, y + 3, 0xd8c288);
  p.set(x + 3, y + 3, 0xd8c288);
}

/**
 * Flame colours that survive baking: saturated enough that weathering keeps them (it greys warm
 * mid-saturation pixels into timber) and not red enough for the team swap to turn them cyan.
 * lighting.ts counts them as lamplight, so the fire glows at night.
 */
export const FLAME = [0xe0a030, 0xf0c838] as const;

/**
 * Pale aether, the Lionguard's warding light (the Wardstone's runes): lighting.ts lets it glow at night. Kept just
 * under the team swap's saturation (mw.ts toTeamHue: 0.3): at 0xa8d8f0 a Ley Well's water took the side's colour,
 * yellow for the third seat.
 */
export const AETHER = 0xaad8f0;

/** A farm's sign post with four notches cut in its board: it feeds four. 9×9, its foot at (x + 4, by). */
export function feedsFour(p: Pix, x: number, by: number) {
  p.rect(x + 4, by - 4, 1, 5, 0x3e3024);
  p.rect(x, by - 9, 9, 5, 0x3e3024);
  p.rect(x + 1, by - 8, 7, 3, 0x7a6448);
  p.rect(x + 1, by - 8, 7, 1, 0x8e7a58);
  for (const dx of [1, 3, 5, 7]) {
    p.set(x + dx, by - 7, 0x241a12);
    p.set(x + dx, by - 6, 0x241a12);
  }
}
