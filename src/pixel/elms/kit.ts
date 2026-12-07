/**
 * The Night Elms' production kit (docs/factions/ART-BIBLE.md §3): their ramps and the shapes every tree, ancient and
 * rider is built from, drawn the way the approved style frames are (`frames/nightElms.ts`): lit forms in banded ramps
 * with an ordered dither, each mass on its own inked layer.
 *
 * The old wood after dark: grey bark and moss, crowns gone the blue-grey of a tree at night, pale ash great-cats, and
 * silver moonlight on an edge, lavender only at its heart. Never graphite or violet: those are the Rimeswarm's, and
 * value parts the two (docs/factions/DISTINCTNESS.md rule 3). Team colour is the placeholder ramp (cloaks, saddle cloths,
 * ribbons in the boughs, a cloth over a hollow's door), swapped at bake time.
 */
import { Pix, hash2 } from '../Pix';
import { TEAM_KEY, type Ramp } from '../palette';
import { ball, tone } from '../frames/kit';

export { ball, column, slab, bar, speckle, tone } from '../frames/kit';

/** Units ink with the doll kit's black (mwUnits' outline pass keys on it); buildings with a warm brown-black. */
export const UNIT_INK = 0x171717;
export const INK = 0x1a120e;
export const TEAM: Ramp = TEAM_KEY;

/** Bark: warm grey-brown, a step lighter than the forest's so a walking tree keeps an edge in the wood. */
export const BARK = [0x1e1812, 0x2e241a, 0x403226, 0x544434, 0x6a5844];
/** Living bark on an ancient: the same wood a step lighter and greyer (a sleeping ancient is old, silvered wood). */
export const ELDER = [0x262019, 0x382e24, 0x4c4032, 0x625444, 0x7a6c5a];
/**
 * The Elms on foot: their sleeves, arms and bodies, the elder wood lifted two steps (graphite-dark, they read as the
 * Rimeswarm; DISTINCTNESS rule 3). The darkest step stays for folds.
 */
export const LIMB = [0x382e24, 0x5a4b3b, 0x756451, 0x8f7d66, 0xa9967d];
/** Moss on the roots, sparingly (the swamp's moss ground matches it). */
export const MOSS = [0x24301e, 0x334228, 0x445634, 0x5a6c42];
/** Night leaves: blue-grey under 30% saturation, so sides 2–7 never repaint them as team colour. */
export const NIGHTLEAF = [0x1c2026, 0x262e36, 0x36424c, 0x4a5862, 0x627078];
/** Great-cats, the Priestess's mount, pale stone: a warm pale ash (a violet-grey one was the Rimeswarm's hide). */
// (warm, chroma 11–19: at 7 its pale steps sat in the Rimeswarm's bone and grey cells, palette-split)
export const ASH = [0x5e5242, 0x806f5a, 0xa59277, 0xc8b594, 0xe6d6b6];
/**
 * Moonlight, their magic: silver on an edge, the deepest step a dusk; lavender only at the heart of a small light
 * (MOON_HEART). Lavender on every step, and every eye, was the Rimeswarm's violet in a fight; the whole people's light
 * (fx, the Whisp, the Moonwell) is this ramp. A breath cool: the screen grade warms what is light, and a neutral
 * silver came out cream. The two light steps glow at night (lighting.ts).
 */
export const MOON = [0x262833, 0x636c72, 0x828d94, 0xa6b1b9, 0xdee5ea];
/** Moonlight's lavender heart, only in the small lights (the Whisp's core, the Moonwell's pool, a star's head): on a glaive's edge, shaded dark, it was the Swarm's violet-grey. */
export const MOON_HEART = 0xdcd0ff;
/**
 * The people's mark (the Night Elms owner's design, DISTINCTNESS rule 3): a crescent moon, horns up, on the brow. The
 * cool moonlight ramp, deepest step first: the ink over its band, lavender at the inner curve, silver, and the horns' tips a
 * step under the Empire's surcoat white (L* 76 against 79) and cool where the linen is warm. Never white, never violet,
 * never team colour, and none of it glows: in Shademeld it sinks with the body.
 */
// (its silver a hair off MOON[3], so tools/audit can tell the mark from a lantern or a glaive's edge)
export const CRESCENT = [MOON[0], 0x9894b2, 0xa5b0b8, 0xb4bdc6];
/** The crescent's light steps, which the bake's sky, hat and rim lights pass by (lifted, its horns went to the head's white and were lost). */
export const MARK = new Set(CRESCENT.slice(1));

/** The dark the crescent is set in: a bark band on the brow, never team colour. */
export const MOON_BAND = 0x3b2c22;
// the solid moon, horns up, by width: 1 its top step, 2 silver, 3 lavender at the inner curve, '.' the dark showing through
const MOONS: Record<number, string[]> = {
  3: ['1.1', '232', '.2.'],
  4: ['1..1', '2332', '.22.'],
  5: ['1...1', '21312', '.222.'],
  7: ['1.....1', '21...12', '.23332.', '..222..'],
};

/**
 * The people's crescent, solid and set in the dark (the owner's design; two horn pixels on a pale hood were lost at
 * 4×): its left edge at x and its horn tips on row y, `w` 5 head-on, 4 or 3 turned. With `band`, a bark band two rows
 * deep runs across what is drawn of the brow at the moon's lower rows, with a line of ink where it meets the hood
 * above: dark band, silver moon, dark band. The band's ends take the rim light; the moon sits inside the outline,
 * clear of it (two points over a head are antlers, the Warden's). Without `band` the moon is set in its own dark only.
 */
export function crescent(l: Pix, x: number, y: number, w = 5, band = true) {
  const rows = MOONS[w],
    b = rows.length - 2;
  const [ink, deep, mid, top] = CRESCENT;
  if (band)
    for (const dir of [-1, 1])
      for (let px = dir < 0 ? x - 1 : x + w; l.has(px, y + b); px += dir) {
        l.set(px, y + b, MOON_BAND);
        if (l.has(px, y + b + 1)) l.set(px, y + b + 1, MOON_BAND);
        if (l.has(px, y + b - 1)) l.set(px, y + b - 1, ink);
      }
  rows.forEach((row, r) => {
    for (let i = 0; i < w; i++) {
      const c = row[i];
      if (c !== '.') l.set(x + i, y + r, c === '1' ? top : c === '2' ? mid : deep);
      else if (l.has(x + i, y + r)) l.set(x + i, y + r, MOON_BAND);
    }
  });
}

/** Riders' hoods and jerkins. */
export const LEATHER = [0x2f2624, 0x42352f, 0x57463b, 0x6e5948];
/** Their faces: pale and a little warm (never violet skin). */
export const SKIN = [0x594b41, 0x7b6b61, 0xa19086, 0xc4b3a8];
/** Stone, for the Wellspring's rim and the Prosecutor's boulder: the ash a step darker and warmer. */
export const STONE = [0x3f3933, 0x565049, 0x716b64, 0x908982, 0xafa8a0];
/** Feathers (the Talion's mantle, the owl): dusk-brown barred with ash. */
export const FEATHER = [0x221c1a, 0x362c26, 0x4c3e34, 0x64544a, 0x7e6e62];

/**
 * Living leaf on a figure (a hood's sprigs, a mantle, the Gaunt's moss): a warm yellow-green, a step past the old
 * olive toward yellow. An olive at 90°, graded, read as the Council's verdigris (the Elms were called the Council 20
 * times in 82); this sits at 68°, far from verdigris's 150°, at the old leaf's value.
 */
export const SPRIG = [0x262818, 0x393d22, 0x4f552d, 0x676e3a, 0x80884a];

/**
 * A broken, living edge (DISTINCTNESS.md, Night Elms ↔ Council): a tip of leaf, feather or fur standing off the
 * outline of what's on `l` every `every` pixels along it, in the colour it grows from, before the layer is inked.
 * Tips hang down off a hem, slant down and out off a flank (feathers and leaves overlap downward) and stand up off a
 * crest; `sides` picks which. A straight run of outline was the Council's block; this is what breaks it.
 */
export function fray(l: Pix, o: { every?: number; seed?: number; sides?: string; long?: number } = {}) {
  const every = o.every ?? 3,
    seed = o.seed ?? 0,
    sides = o.sides ?? 'lrbt';
  const src = l.clone();
  const tips: [number, number, number][] = [];
  const put = (x: number, y: number, c: number) => {
    if (x < 1 || y < 1 || x >= l.w - 1 || y >= l.h - 1 || src.has(x, y)) return;
    tips.push([x, y, c]);
  };
  for (let y = 0; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      if (!src.has(x, y)) continue;
      const c = src.col(x, y);
      const h = hash2(x, y, seed + 31);
      const long = h < (o.long ?? 0.2) ? 1 : 0;
      if (sides.includes('b') && !src.has(x, y + 1) && (x + seed) % every === 0) for (let k = 0; k <= long; k++) put(x, y + 1 + k, c);
      if (sides.includes('t') && !src.has(x, y - 1) && (x + seed) % every === 0) for (let k = 0; k <= long; k++) put(x + (k ? (h < 0.15 ? -1 : 1) : 0), y - 1 - k, c);
      if (sides.includes('l') && !src.has(x - 1, y) && (y + seed) % every === 0) put(x - 1, y + 1, c), long && put(x - 2, y + 2, c);
      if (sides.includes('r') && !src.has(x + 1, y) && (y + seed + 1) % every === 0) put(x + 1, y + 1, c), long && put(x + 2, y + 2, c);
    }
  for (const [x, y, c] of tips) l.set(x, y, c);
}

/** A leaf blade standing off (x, y) toward (dx, dy): a lit tip and a darker root, two or three pixels. */
export function sprig(l: Pix, x: number, y: number, dx: number, dy: number, len = 2, r: Ramp = SPRIG) {
  for (let k = 0; k < len; k++) l.set(Math.round(x + dx * k), Math.round(y + dy * k), r[k === len - 1 ? 4 : k === 0 ? 2 : 3]);
}

/** The colours that glow after dark on a Night Elm building (lighting.ts: too pale for its MAGIC band). */
export const MOONGLOW = [MOON[3], MOON[4], MOON_HEART];
/**
 * What the bake's sky, hat and rim lights and its specular catch pass by on the Talion: the crescent's light steps, and
 * the moonlight in her crook (a light, lit already: lifted, its arms went to a warm edge). Only hers: on the others the
 * moon steps are an edge, lit with the rest.
 */
export const UNLIFTED = new Set([...MARK, ...MOONGLOW]);

/** Draw on a fresh layer, ring it in `ink`, and stack it onto `p`. */
export function layer(p: Pix, f: (l: Pix) => void, ink: number | null = INK) {
  const l = new Pix(p.w, p.h);
  f(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/**
 * A limb from (x0, y0) bowing through (kx, ky) to (x1, y1), `w` thick at its root and tapering: roots folded like
 * knees, boughs resting like arms, a crown's limbs. Lit from the upper left round its own axis.
 */
export function limb(l: Pix, x0: number, y0: number, kx: number, ky: number, x1: number, y1: number, w: number, r: Ramp = BARK, taper = 0.6, bias = 0) {
  const n = Math.max(12, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * kx + t * t * x1,
      y = u * u * y0 + 2 * u * t * ky + t * t * y1;
    const rr = Math.max(0.6, w * (1 - t * taper));
    for (let yy = Math.floor(y - rr); yy <= y + rr; yy++)
      for (let xx = Math.floor(x - rr); xx <= x + rr; xx++) {
        const dx = xx + 0.5 - x,
          dy = yy + 0.5 - y;
        if (dx * dx + dy * dy > rr * rr) continue;
        l.set(xx, yy, tone(r, 0.6 + bias - (dy / rr) * 0.3 - (dx / rr) * 0.15, xx, yy));
      }
  }
}

/**
 * A trunk from y0 (top) down to y1 (the ground), half-width `hw(t)` (t 0 top … 1 foot), its axis swaying by `lean(t)`,
 * lit round its own form, with bark furrows twisting down it and a little moss at the foot.
 */
export function trunk(l: Pix, cx: number, y0: number, y1: number, hw: (t: number) => number, lean: (t: number) => number, r: Ramp = BARK, seed = 1, furrows = true) {
  for (let y = Math.floor(y0); y <= y1; y++) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const w = hw(t),
      c = cx + lean(t);
    for (let x = Math.round(c - w); x <= Math.round(c + w); x++) {
      const nx = Math.max(-1, Math.min(1, (x + 0.5 - c) / (w + 0.5)));
      const v = 0.1 + 0.95 * Math.max(0, -nx * 0.62 + Math.sqrt(Math.max(0, 1 - nx * nx)) * 0.5) + (hash2(x, y >> 2, seed) < 0.12 ? -0.12 : 0);
      l.set(x, y, tone(r, v, x, y));
    }
    // the lit flank: a pale edge down the trunk's left, broken where the bark is ridged
    const xl = Math.round(c - w);
    if (hash2(xl, y >> 1, seed + 3) < 0.8) l.set(xl + 1, y, r[r.length - 1]);
  }
  if (!furrows) return;
  // furrows: dark grooves twisting down the bark, spreading with the flare
  const w0 = hw(0.5);
  const k = Math.max(2, Math.round(w0 / 1.6));
  for (let j = 0; j <= k; j++) {
    const off = -w0 + (j * 2 * w0) / k;
    for (let y = Math.floor(y0) + 1; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0);
      const x = Math.round(cx + lean(t) + off * (hw(t) / w0) + Math.sin(y * 0.2 + j * 1.7 + seed) * 1.1);
      if (l.has(x, y) && l.has(x - 1, y) && l.has(x + 1, y) && hash2(j, y >> 2, seed + 5) < 0.82) l.set(x, y, r[0]);
    }
  }
}

/**
 * A night crown: an elm's vase of leaf clumps along an arch over (cx, cy), `rx` × `ry`, each clump lit on top and
 * dark beneath with ragged edges, fringes drooping at the ends (never one round blob: a blob read as a storm cloud).
 * `thin` (0..1) opens gaps for an old, thinning crown; `lean` sweeps the clumps sideways (a wind-blown crown).
 * Returns the clump centres, for blossoms and ribbons.
 */
export function crown(l: Pix, cx: number, cy: number, rx: number, ry: number, seed: number, o: { n?: number; thin?: number; lean?: number; r?: Ramp; size?: number; fill?: number } = {}) {
  const r = o.r ?? NIGHTLEAF;
  const n = o.n ?? Math.max(8, Math.round((rx * ry) / 14));
  const size = o.size ?? 1;
  const clumps: [number, number, number][] = [];
  for (let k = 0; k < n; k++) {
    if (o.thin && hash2(k, 9, seed) < o.thin) continue;
    const t = hash2(k, 1, seed);
    const a = Math.PI * (0.04 + 0.92 * t);
    // most clumps on the arch's rim, a few filling it (an elm is a vase, open beneath)
    const rr = (o.fill ?? 0.62) + hash2(k, 2, seed) * (1 - (o.fill ?? 0.62)) * 1.15;
    const end = Math.abs(t - 0.5) > 0.38;
    const s = (2.6 + hash2(k, 3, seed) * 2.4) * size;
    // every clump whole inside the canvas: one past its edge was cut flat, and a row of them squared the crown off
    const x = Math.min(l.w - s - 1, Math.max(s + 1, cx - Math.cos(a) * rx * rr + (o.lean ?? 0) * (1 - Math.sin(a)) * rx * 0.4));
    const y = Math.max(s * 0.8 + 1, cy - Math.sin(a) * ry * rr + (end ? ry * 0.28 : 0));
    clumps.push([x, y, s]);
  }
  // the crown's shaded heart under the clumps, so the gaps between them are leaf in shadow and not sky (an open
  // arch of clumps read as a ring of rocks)
  if (!o.thin || o.thin < 0.2)
    l.ellipse(cx + (o.lean ?? 0) * rx * 0.15, cy - ry * 0.42, rx * 0.8, ry * 0.62, (x, y, nx, ny) =>
      nx * nx + ny * ny > 0.7 && hash2(x, y, seed + 6) < 0.5 ? null : tone(r, 0.18 - ny * 0.14 + (hash2(x >> 1, y >> 1, seed) - 0.5) * 0.1, x, y),
    );
  // the far clumps first, so the near ones (lower on the arch) overlap them
  clumps.sort((a, b) => a[1] - b[1]);
  for (const [bx, by, s] of clumps)
    ball(l, bx, by, s, s * 0.8, r, 0.06, (x, y) => {
      const nx = (x + 0.5 - bx) / s,
        ny = (y + 0.5 - by) / (s * 0.8);
      return nx * nx + ny * ny > 0.6 && hash2(x, y, seed + 4) < 0.5;
    });
  // dark undersides: the bottom pixel of every clump column drops a step
  const o2 = l.clone();
  for (let y = 0; y < l.h - 1; y++)
    for (let x = 0; x < l.w; x++) {
      const v = o2.col(x, y);
      const i = r.indexOf(v);
      if (i > 0 && !o2.has(x, y + 1)) l.set(x, y, r[Math.max(0, i - 2)]);
    }
  // hanging fringes: an elm droops
  for (const [bx, by, s] of clumps)
    for (const sd of [-1, 1]) {
      const x = Math.round(bx + sd * s * 0.5),
        y0 = Math.round(by + s * 0.7);
      const len = 1 + Math.round(hash2(x, y0, seed + 5) * 2 * size);
      for (let j = 0; j < len; j++) if (!l.has(x, y0 + j)) l.set(x, y0 + j, r[1]);
    }
  return clumps;
}

/** Moon blossoms scattered on a crown's lit clumps: single pale points (moonlight under 10% of a sprite). */
export function blossoms(l: Pix, clumps: [number, number, number][], n: number, seed: number) {
  for (let k = 0; k < n && clumps.length; k++) {
    const [bx, by, s] = clumps[Math.floor(hash2(k, 1, seed) * clumps.length)];
    const x = Math.round(bx - s * 0.4 + hash2(k, 2, seed) * s * 0.8),
      y = Math.round(by - s * 0.5 + hash2(k, 3, seed) * s * 0.5);
    if (l.has(x, y)) l.set(x, y, MOON[hash2(k, 4, seed) < 0.4 ? 4 : 3]);
  }
}

/**
 * A team banner hung from (x, y), half again `len` long, swaying `sway` px at its tail, notched at the hem, lit down its
 * left edge and shaded down its right. (Two pixels wide, the ribbons were all the side an Elm grove showed: at night
 * its people and its team went with them.) Its mass is the ramp's upper middle: the dark steps sat on the night
 * leaves' blue-grey, and a teal side's banners sank into the crowns (tools/audit/teamcheck.mjs, ΔE 17).
 */
export function ribbon(l: Pix, x: number, y: number, len: number, sway = 1, w = 3) {
  const L = Math.round(len * 1.5);
  for (let j = 0; j < L; j++) {
    const s = Math.round((j / Math.max(1, L - 1)) * sway);
    for (let i = 0; i < w; i++) {
      if (j === L - 1 && w > 1 && i === (w >> 1)) continue;
      l.set(x + i + s, y + j, TEAM[i === 0 ? 4 : i === w - 1 ? 2 : 3]);
    }
  }
}

/** A moon lantern hung on a cord from (x, y): a pale gourd of light, 3 wide. */
export function lantern(l: Pix, x: number, y: number, cord = 3) {
  l.line(x, y, x, y + cord - 1, BARK[1]);
  l.rect(x - 1, y + cord, 3, 3, MOON[2]);
  l.set(x, y + cord, MOON[3]);
  l.set(x - 1, y + cord + 1, MOON[3]);
  l.set(x, y + cord + 1, MOON[4]);
  l.set(x, y + cord + 3, MOON[1]);
}

/** A ring of moss round a footing, broken and dithered at its rim. */
export function mossRing(l: Pix, cx: number, cy: number, rx: number, ry: number, seed: number) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => (nx * nx + ny * ny > 0.72 && hash2(x, y, seed) < 0.55 ? null : tone(MOSS, 0.58 - ny * 0.3 + (hash2(x >> 1, y, seed + 1) - 0.5) * 0.3, x, y)));
}

/** A hollow in the bark: dark at its crown, moonlight pooling at its floor, a team cloth over its lintel. */
export function hollow(l: Pix, cx: number, cy: number, rx: number, ry: number, cloth = true) {
  // an arched dark mouth (its foot cut flat on the ground line), light pooling on the floor only: a lit bowl
  // the hollow's size read as a lamp
  const foot = Math.round(cy + ry * 0.55);
  l.ellipse(cx, cy, rx, ry, (x, y, nx) => {
    if (y > foot) return null;
    const fl = foot - y;
    if (fl === 0) return Math.abs(nx) < 0.5 ? MOON[3] : MOON[2];
    if (fl === 1) return Math.abs(nx) < 0.35 ? MOON[2] : MOON[1];
    if (fl === 2 && Math.abs(nx) < 0.3) return MOON[0];
    return 0x0c0a0e;
  });
  // the bark lip round it, lit on its upper left
  for (let y = Math.round(cy - ry) - 1; y <= foot; y++)
    for (let x = Math.round(cx - rx) - 1; x <= Math.round(cx + rx) + 1; x++) {
      if (l.has(x, y)) continue;
      const nx = (x + 0.5 - cx) / rx,
        ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1 && d < 1.7) l.set(x, y, nx < 0 && ny < 0.3 ? BARK[4] : BARK[1]);
    }
  if (cloth) {
    // a team cloth over the door, drawn aside to its left and hanging down that jamb (a swag across the lintel
    // read as a red lip, and the hollow under a brow as a mouth)
    const top = Math.round(cy - ry * 0.75),
      x0 = Math.round(cx - rx);
    for (let y = top; y <= foot; y++) {
      const t = (y - top) / Math.max(1, foot - top);
      const w = t < 0.25 ? 4 : 3;
      for (let i = 0; i < w; i++) l.set(x0 + i - (t > 0.6 ? 1 : 0), y, TEAM[i === 0 ? 4 : t > 0.8 || i === w - 1 ? 2 : 3]);
    }
    l.set(x0 + 4, top, TEAM[3]);
  }
}

/**
 * A root leaving the trunk at (x0, y0), rising to a folded knee at (kx, ky) and diving into the ground at (x1, y1):
 * thick at the trunk, a lit top and a shaded flank, a groove along it, moss on its back and rootlets where it goes in.
 */
export function rootKnee(l: Pix, x0: number, y0: number, kx: number, ky: number, x1: number, y1: number, w: number, r: Ramp = BARK, seed = 1) {
  limb(l, x0, y0, kx, ky, x1, y1, w, r, 0.72, -0.08);
  // the groove along its back
  const n = 40;
  for (let i = 4; i < n - 4; i++) {
    const t = i / n,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * kx + t * t * x1,
      y = u * u * y0 + 2 * u * t * ky + t * t * y1;
    const rr = Math.max(0.6, w * (1 - t * 0.72));
    if (rr > 1.6 && hash2(i, 1, seed) < 0.85) l.set(Math.round(x + rr * 0.15), Math.round(y + rr * 0.1), r[0]);
    if (rr > 1.2 && hash2(i, 2, seed) < 0.35) l.set(Math.round(x - rr * 0.3), Math.round(y - rr * 0.7), MOSS[3]);
  }
  // rootlets into the soil
  for (const d of [-2, 1, 3]) l.set(Math.round(x1 + d * 0.7), Math.round(y1 + 1), r[1]);
}

/** A moon glaive: three crescent blades round a hub at (cx, cy), radius `r`, edges lit with moonlight; `blade` their steel. */
export function glaive(l: Pix, cx: number, cy: number, r: number, turn: number, hub = LEATHER[3], blade = MOON[2]) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x + 0.5 - cx,
        dy = y + 0.5 - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > r + 0.3 || d < 0.8) continue;
      const a = (Math.atan2(dy, dx) - turn + Math.PI * 4) % ((Math.PI * 2) / 3);
      const reach = 0.35 + (a / ((Math.PI * 2) / 3)) * 0.75;
      if (d / r > reach) continue;
      l.set(x, y, d / r > reach - 0.3 ? MOON[4] : blade);
    }
  l.set(Math.round(cx - 0.5), Math.round(cy - 0.5), hub);
}

/** Antler tines on a hood: a short branched tine swept back from (x, y) toward `dir` (−1 left, 1 right). */
export function tines(l: Pix, x: number, y: number, dir: number, len = 3, r: Ramp = BARK) {
  l.line(x, y, x + dir * len, y - len + 1, r[4]);
  l.set(x + dir * (len - 1), y - len, r[3]);
  if (len >= 3) l.set(x + dir * 1, y - 2, r[3]);
}
