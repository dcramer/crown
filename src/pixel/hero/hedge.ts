/**
 * The Night Elms' Bramble Hedge (wall): living briar on its tile, running out along each link to its
 * neighbours (1 N, 2 E, 4 S, 8 W). Grown, not laid. Night leaf on silvered thorn-wood, a moon blossom here and
 * there (docs/factions/ART-BIBLE.md §3: their green is the dusk's, their light the moon's). It is a low bank of
 * thorny canes arched over one another in tiers, wider than tall, pale thorns along its crown (a round
 * knot with crossed stakes read as a rabbit or a cabbage). The arches repeat every 8px, so a run of
 * tiles joins without a seam.
 */
import { Pix, hash2, vnoise } from '../Pix';

const INK = 0x171717;
/**
 * Night leaf, a dusk blue-green lifted for a hedge (the screen grade darkens hard, and the Night Elms' tree-crown
 * ramp sank to a black row); under the team swap's saturation, so blue sides leave it alone.
 */
export const LEAF = [0x323c40, 0x46545a, 0x5e6e72, 0x788a8a, 0x98a8a2];
/** The canes: silvered thorn-wood, lit along their backs. */
export const CANE = [0x262019, 0x3a3028, 0x544838, 0x6e6250, 0x8a7e6a];
/** Silver thorns, and the moon blossoms set among the leaves. */
export const THORN = [0x8c8a96, 0xc8c2d0];
const BLOSSOM = [0xb4a6ea, 0xe6e0fa];

/** One cane arched from its feet at (x0,y0) to (x0+w,y0), `h` high at its crown; `round` < 1 domes it. */
export type Arch = [x0: number, y0: number, w: number, h: number, round?: number];

const crown = (a: Arch, x: number) => a[1] - Math.round(Math.sin((Math.PI * (x - a[0])) / a[2]) ** (a[4] ?? 1) * a[3]);

/**
 * Lay a heap of arched canes on `q`: each arch a mound of leaf under a cane, later ones in front, lit
 * from the upper left, a shadow under each cane where it crosses the one behind, pale thorns along the
 * canes' backs (on the top tier they bristle off the crown). `keep` clips the heap (an unlinked end).
 */
export function briar(q: Pix, arches: Arch[], seed: number, keep: (x: number, y: number) => boolean = () => true) {
  const owner = new Int16Array(q.w * q.h).fill(-1);
  arches.forEach((a, i) => {
    for (let x = Math.max(0, a[0] + 1); x < Math.min(q.w, a[0] + a[2]); x++)
      for (let y = Math.max(0, crown(a, x)); y <= Math.min(q.h - 1, a[1]); y++) if (keep(x, y)) owner[y * q.w + x] = i;
  });
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const i = owner[y * q.w + x];
      if (i < 0) continue;
      const a = arches[i];
      const u = (x - a[0]) / a[2],
        top = crown(a, x),
        v = (a[1] - y) / Math.max(1, a[1] - top + 1);
      let c: number;
      // the cane itself, two pixels: its lit back, its shaded belly
      if (y === top) c = CANE[u < 0.55 ? 4 : 2];
      else if (y === top + 1) c = u < 0.55 ? LEAF[4] : CANE[1];
      else {
        // the leaf under the cane: lit toward the crown and the left, dark at the foot and the right
        const l = 0.7 + v * 2.2 + (0.5 - u) * 1.6 + (hash2(x >> 1, y >> 1, seed) - 0.5) * 1.2;
        c = LEAF[l > 2.2 ? 4 : l > 1.4 ? 3 : l > 0.6 ? 2 : l > -0.2 ? 1 : 0];
        if (hash2(x, y, seed + 1) < 0.06) c = CANE[1];
      }
      q.set(x, y, c);
    }
  // where a cane crosses in front of the arch behind, a dark seam under it
  for (let y = 1; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const i = owner[y * q.w + x],
        j = owner[(y - 1) * q.w + x];
      if (i >= 0 && j >= 0 && i !== j && y === crown(arches[i], x)) q.set(x, y - 1, LEAF[0]);
    }
  // thorns: pale hooks along each cane's back, every third pixel; on the crown they stand proud
  arches.forEach((a, i) => {
    for (let x = a[0] + 2; x < a[0] + a[2] - 1; x++) {
      if (x < 0 || x >= q.w || (x + i + seed) % 3 !== 0) continue;
      const y = crown(a, x);
      if (owner[y * q.w + x] !== i) continue;
      const above = y > 0 ? owner[(y - 1) * q.w + x] : -1;
      if (above < 0 && y > 0) q.set(x, y - 1, THORN[1]);
      else if (above >= 0 && above < i) q.set(x, y - 1, THORN[0]);
      else q.set(x, y, THORN[1]);
    }
  });
  // a moon blossom on the lit leaf now and then, a pale core over a lavender petal
  for (let y = 1; y < q.h - 1; y++)
    for (let x = 1; x < q.w - 1; x++)
      if (q.col(x, y) === LEAF[3] && hash2(x, y, seed + 9) < 0.05) {
        q.set(x, y, BLOSSOM[1]);
        q.set(x, y + 1, BLOSSOM[0]);
      }
}

/** Ink a layer's silhouette and lay it over `p`. */
function inked(p: Pix, fn: (q: Pix) => void) {
  const q = new Pix(p.w, p.h);
  fn(q);
  q.outline(INK);
  p.blit(q, 0, 0);
}

export function wildWall(links: number, wallTop: number): Pix {
  const p = new Pix(16, 16 + wallTop);
  const by = wallTop + 14;
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  // a run through north and south alone has no face to show the viewer: only tiers going away
  const column = n && s && !e && !w;
  inked(p, (q) => {
    // a run north: the hedge's back between its tiers, lit down the left, shaded down the right
    // (tiers of tiny arches every 4px here read as grey rubble)
    if (n)
      for (let y = 0; y <= by + 1; y++)
        for (let x = 4; x <= 11; x++) {
          const l = 0.8 + (7.5 - x) * 0.2 + (vnoise(x * 0.5, y * 0.5, 3) - 0.5) * 0.8;
          q.set(x, y, LEAF[l > 1.2 ? 2 : l > 0.3 ? 1 : 0]);
        }
    // over it, tiers of arched canes every 8px, crowns to the viewer, so the run north is the same
    // scalloped bank as the run across, seen end on (the tile above draws the tier at y = 1)
    const arches: Arch[] = [];
    if (n) arches.push([0, by - 7, 15, 9, 0.5]);
    if (column) arches.push([0, by + 1, 15, 9, 0.5]);
    else
      // two tiers along the run, the front one half a step over, so the crown is broken
      for (const [y0, h, off] of [[by - 2, 7, 0], [by + 1, 5, 4]] as const)
        for (let x0 = off - 8; x0 < 16; x0 += 8) arches.push([x0, y0, 11, h + (x0 & 8 ? 0 : 1)]);
    // an unlinked end rounds off (clipped so the arches' feet don't run off the tile's edge)
    const keep = (x: number, y: number) => {
      if (n && x >= 1 && x <= 14) return true;
      const d = Math.min(w ? 9 : x - 1, e ? 9 : 14 - x);
      return d >= 4 || (d >= 0 && y >= by - 9 + (4 - d) * 2);
    };
    briar(q, arches, 7, keep);
    if (column) return;
    // a cane or two arching clear of the hedge's end, hooked at the tip
    if (!w) {
      q.line(2, by - 4, 0, by - 7, CANE[2]);
      q.set(1, by - 8, THORN[1]);
    }
    if (!e) {
      q.line(13, by - 4, 15, by - 7, CANE[2]);
      q.set(15, by - 8, THORN[1]);
    }
  });
  return p;
}
