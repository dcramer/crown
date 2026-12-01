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

/** Pale aether, the Lionguard's warding light (the Wardstone's runes): lighting.ts lets it glow at night. */
export const AETHER = 0xa8d8f0;

/** The workshop's small fire that never goes out, on its roof: a flame over a scorched patch. About 5×7, standing on (cx, by). */
export function roofFire(p: Pix, cx: number, by: number) {
  for (let i = -2; i <= 2; i++) p.set(cx + i, by, 0x2a1c14);
  for (let i = -1; i <= 1; i++) p.set(cx + i, by + 1, 0x2a1c14);
  const rows: [number, number, number][] = [
    // y offset, half-width, colour
    [-1, 2, FLAME[0]],
    [-2, 2, FLAME[1]],
    [-3, 1, FLAME[1]],
    [-4, 1, FLAME[1]],
    [-5, 0, FLAME[1]],
    [-6, 0, FLAME[0]],
  ];
  for (const [dy, hw, c] of rows) for (let i = -hw; i <= hw; i++) p.set(cx + i + (dy < -3 ? 1 : 0), by + dy, c);
  p.set(cx, by - 2, 0xf4f4f4);
  p.set(cx, by - 3, 0xf4f4f4);
}

/** The Thornwild make: a puff of spores always rising off the rot. About 6×6, its foot at (cx, by). */
export function sporePuff(p: Pix, cx: number, by: number) {
  const L = 0xa6b07e,
    M = 0x8a9668,
    D = 0x6a7650;
  p.rect(cx - 2, by - 2, 5, 2, M);
  p.rect(cx - 1, by - 3, 3, 1, L);
  p.set(cx + 2, by - 1, D);
  p.set(cx - 2, by - 1, D);
  p.set(cx - 1, by - 5, M);
  p.set(cx + 1, by - 6, L);
  p.set(cx + 2, by - 4, M);
}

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
