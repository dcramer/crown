/**
 * The Company of Zeroes' ramps (docs/factions/ART-BIBLE.md §6), dark → light: one copy for every Company sprite.
 * All pass the team swap's tests (no r > 1.45·g reds, no saturated blues), so `teamed()` leaves them alone.
 */

/** Padded coats and the company's cloth: ochre desaturated, so it never reads as side 2's gold or side 5's orange. */
export const OCHRE = [0x2e2212, 0x4a3818, 0x664c22, 0x84652e, 0x9c7c3c];
/** Second-hand coats and patches: a dull field-green. */
export const DRAB = [0x262a1e, 0x3a4030, 0x505840, 0x667050];
/** Patches and caps: a dull madder. */
export const MADDER = [0x2e1a16, 0x48281e, 0x5a3e2e, 0x745240];
/** Boots, belts, harness. */
export const LEATHER = [0x20140c, 0x342214, 0x4c321e, 0x624630, 0x7a5a3a];
/** Hats and barrels: dull, one lit edge. */
export const STEEL = [0x1c2024, 0x2e3438, 0x464e54, 0x646c72, 0x8a9296];
/** Tents and wagon bonnets: patched and stained. */
export const CANVAS = [0x34302a, 0x4c4538, 0x655c48, 0x7e735a, 0x968a6c];
/** Earth sacks and the Pavise's fill. */
export const SACK = [0x2a2218, 0x3e3324, 0x564832, 0x6e5e42, 0x857252];
/** The sigil, chevrons, Renown. Tiny. */
export const COIN = [0x6e4c10, 0x9a7020, 0xc49a38, 0xe0c060];
