/**
 * The Empire of Ages' building kit (docs/factions/ART-BIBLE.md §5): a realm that rebuilds itself every Age. Every
 * part here takes the Age and draws itself in that Age's stuff, so one drawing of a building gives all four looks:
 *
 * - Dim: wattle and daub between posts, thatch, a palisade, no stone;
 * - Feudal: a rubble-stone ground floor under a limewashed timber storey, dark shingle, the bell-cote, banners;
 * - Castle: dressed stone, crenellations, slate, towers at the corners, arrow slits;
 * - Imperious: pale stone (never white), slate with gilded ridges, gilded finials.
 *
 * Drawn in the style frames' manner (frames/kit.ts): masses lit from the upper left into banded ramps with an
 * ordered dither, each on its own layer ringed in warm ink. Team colour is the placeholder ramp, on upright
 * banners and pennants only; gold stays small (bells, charges, finials).
 */
import { Pix, hash2 } from '../Pix';
import { TEAM, INK, layer, slab, speckle, tone, ball } from '../frames/kit';

export { TEAM, INK, layer, slab, speckle, tone, ball };

/** 0 Dim, 1 Feudal, 2 Castle, 3 Imperious. */
export type Age = 0 | 1 | 2 | 3;
export const AGES: Age[] = [0, 1, 2, 3];

// ---------------------------------------------------------------------------
// materials (dark → light)

/** Wattle and daub: clay over woven hazel, stained. */
export const DAUB = [0x2e2620, 0x433830, 0x5a4c3e, 0x6f604d, 0x85745d];
export const WATTLE = [0x22180f, 0x3a2a1a, 0x523c26];
/** Thatch, dulled straw (P.thatch with the yellow taken out). */
export const THATCH = [0x241b12, 0x372a1b, 0x4d3c26, 0x655131, 0x7d673f, 0x94804f];
/** Rubble stone: Feudal plinths and towers. */
export const RUBBLE = [0x29282b, 0x3b393b, 0x504d4c, 0x67635e, 0x7f7a72, 0x969086];
export const TIMBER = [0x1e1610, 0x30241a, 0x463626, 0x5c4a36, 0x6e5a42];
/** Limewash between the timbers: never white. */
export const LIME = [0x4e483e, 0x6a6354, 0x878070, 0xa29a86];
export const SHINGLE = [0x1e1614, 0x2e211c, 0x413026, 0x574132, 0x6c5240];
/** Dressed stone: the Castle Age (P.stone). */
export const DRESSED = [0x232227, 0x38363b, 0x504d50, 0x6a6664, 0x86807a, 0xa39b90];
export const SLATE = [0x1b1d26, 0x2a2e3b, 0x3c4251, 0x515a69, 0x6a7482, 0x87909a];
/** Pale stone: the Imperious Age (#8c8678 to #c2bcae, never white). */
export const PALE = [0x4a463e, 0x6a655a, 0x8c8678, 0xa49e90, 0xb6b0a2, 0xc2bcae];
/** Bell bronze and gold: the accent, kept small. */
export const GOLD = [0x4a3008, 0x6e4c10, 0x9a7020, 0xc49a38, 0xe0c060];
export const IRON = [0x18181c, 0x2a2b30, 0x44464c, 0x66686e];
export const EARTH = [0x231c15, 0x30271d, 0x3e3426, 0x4d4231];
export const STRAW = [0x4a3c22, 0x6a5630, 0x8a7444, 0xa89058];
/** Lamplight and dark panes: lighting.ts lights the one by night and the other after dusk. */
export const LAMP = 0xe8c560;
export const LAMP_HI = 0xfff0b0;
export const PANE = 0x3a3a52;
export const PANE_HI = 0x5a5a78;
/** Inside an arch or a door left open. */
export const DARK = 0x0e0a08;

/** The walls an Age builds in. */
export const wallRamp = (a: Age) => (a === 0 ? DAUB : a === 1 ? RUBBLE : a === 2 ? DRESSED : PALE);
/** The roofs it lays. */
export const roofRamp = (a: Age) => (a === 0 ? THATCH : a === 1 ? SHINGLE : SLATE);
/** Stone for towers and plinths (the Dim Age has none: its towers are timber). */
export const stoneRamp = (a: Age) => (a <= 1 ? RUBBLE : a === 2 ? DRESSED : PALE);

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------
// walls

/**
 * A south wall face, x..x+w, y..y+h, in the Age's stuff. `v` is its light (0..1). `storey` splits a Feudal face:
 * rubble below, a limewashed timber storey above from row `storey` down (the Dim Age's posts run full height).
 */
export function face(l: Pix, x: number, y: number, w: number, h: number, a: Age, v = 0.6, storey = 0) {
  if (a === 0) daub(l, x, y, w, h, v);
  else if (a === 1) {
    if (storey > 0) {
      framing(l, x, y, w, storey, v + 0.02);
      rubble(l, x, y + storey, w, h - storey, v);
      // the jetty: the timber storey oversails the stone by a row of shadow
      for (let i = x; i < x + w; i++) l.set(i, y + storey, RUBBLE[0]);
    } else rubble(l, x, y, w, h, v);
  } else ashlar(l, x, y, w, h, a === 2 ? DRESSED : PALE, v, a === 3);
  // soot and mud at the foot
  speckle(l, x, y + h - 3, w, 3, a === 0 ? DAUB[0] : wallRamp(a)[0], 0.28, x + y);
}

/** Wattle and daub between squared posts, a sill beam and a wall plate; the daub flaked off here and there. */
export function daub(l: Pix, x: number, y: number, w: number, h: number, v = 0.6) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const t = (j - y) / Math.max(1, h);
      l.set(i, j, tone(DAUB, v + 0.08 - t * 0.22 - ((i - x) / w) * 0.08 + (hash2(i >> 1, j >> 1, 7) - 0.5) * 0.12, i, j));
    }
  // flaked patches show the woven hazel
  for (let k = 0; k < Math.floor(w / 9); k++) {
    const px = x + 2 + Math.floor(hash2(k, w, x) * (w - 6)),
      py = y + 2 + Math.floor(hash2(k, h, y) * Math.max(1, h - 6));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) l.set(px + i, py + j, WATTLE[(i + j) % 2 ? 1 : 2]);
  }
  // posts every 6–8 px, the plate and the sill
  for (let i = x; i < x + w; i += 6 + (Math.floor(hash2(i, y, 3) * 3) % 3)) for (let j = y; j < y + h; j++) l.set(i, j, j === y ? TIMBER[3] : TIMBER[1]);
  l.rect(x, y, w, 1, TIMBER[2]);
  l.rect(x, y + h - 1, w, 1, TIMBER[1]);
}

/** Limewash between dark timbers with braces: the Feudal storey. */
export function framing(l: Pix, x: number, y: number, w: number, h: number, v = 0.6) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) l.set(i, j, tone(LIME, v - ((j - y) / h) * 0.12, i, j));
  speckle(l, x, y, w, h, LIME[1], 0.07, x * 3 + y, LIME[2]);
  for (let i = x; i < x + w; i += 6) l.rect(i, y, 1, h, TIMBER[1]);
  l.rect(x + w - 1, y, 1, h, TIMBER[1]);
  l.rect(x, y, w, 1, TIMBER[2]);
  l.rect(x, y + h - 1, w, 1, TIMBER[1]);
  // braces, one per bay pair, leaning alternately
  if (h >= 6)
    for (let i = x, n = 0; i + 6 <= x + w; i += 12, n++) {
      if (n % 2) l.line(i, y + 1, i + 5, y + h - 2, TIMBER[1]);
      else l.line(i + 5, y + 1, i, y + h - 2, TIMBER[1]);
    }
}

/** Uncoursed rubble: irregular stones, their tops caught by the light, soot in the joints. */
export function rubble(l: Pix, x: number, y: number, w: number, h: number, v = 0.6, r = RUBBLE) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) l.set(i, j, tone(r, v - ((j - y) / Math.max(1, h)) * 0.18 - ((i - x) / w) * 0.06, i, j));
  for (let j = y + 1; j < y + h - 1; j += 3)
    for (let i = x + ((j * 7) % 5); i < x + w - 1; i += 3 + Math.round(hash2(i, j, 1) * 3)) {
      l.set(i, j, r[1]);
      l.set(i, j + 1, r[1]);
      l.set(i + 1, j - 1, r[Math.min(r.length - 1, 4)]);
    }
  l.rect(x, y, w, 1, r[r.length - 1]);
}

/** Coursed ashlar: three-row courses, staggered joints, each course's top edge lit. Imperious stone takes a gold string course. */
export function ashlar(l: Pix, x: number, y: number, w: number, h: number, r: number[], v = 0.6, gilt = false) {
  // (pale stone a step down: at the dressed stone's light it read as whitewash)
  if (r === PALE) v -= 0.1;
  for (let j = y; j < y + h; j++) {
    const row = Math.floor((j - y) / 3),
      ly = (j - y) % 3;
    for (let i = x; i < x + w; i++) {
      const joint = ly === 2 || (i - x + (row & 1) * 3 + (row % 3 === 2 ? 1 : 0)) % 7 === 0;
      const lv = v - ((j - y) / Math.max(1, h)) * 0.16 - ((i - x) / w) * 0.06 + (hash2(Math.floor((i - x + (row & 1) * 3) / 7), row, 5) - 0.5) * 0.08;
      l.set(i, j, joint ? r[1] : tone(r, ly === 0 ? lv + 0.14 : lv, i, j));
    }
  }
  l.rect(x, y, w, 1, r[r.length - 1]);
  if (gilt && h >= 9) {
    // a gilded string course under the top course, its studs catching the light
    for (let i = x; i < x + w; i++) l.set(i, y + 3, i % 3 ? GOLD[2] : GOLD[3]);
  }
}

/** A dark band of shadow under an eave or a jetty. */
export function eaveShadow(l: Pix, x: number, y: number, w: number) {
  for (let i = x; i < x + w; i++) if (l.has(i, y)) l.set(i, y, wallShade(l.col(i, y)));
}
const wallShade = (c: number) => {
  for (const r of [DAUB, RUBBLE, DRESSED, PALE, LIME, TIMBER]) {
    const k = r.indexOf(c);
    if (k >= 0) return r[Math.max(0, k - 2)];
  }
  return c;
};

// ---------------------------------------------------------------------------
// roofs

/**
 * A hipped roof seen from above and the south: the south slope from the eave (x0..x1 at `eave`) up to the ridge
 * (x0+inset..x1−inset at `ridge`), the hips either side, and a sliver of the far slope above the ridge. Thatch is
 * rounded and thick at the eave; shingle in courses; slate in tight courses; Imperious slate has a gilded ridge.
 * `inset` 0 is a plain gable roof with its ridge east–west.
 */
export function hipRoof(p: Pix, x0: number, x1: number, eave: number, ridge: number, inset: number, a: Age, opts: { back?: number; v?: number } = {}) {
  const r = roofRamp(a);
  const back = opts.back ?? Math.max(2, Math.round((eave - ridge) * 0.28));
  const v = opts.v ?? 0.62;
  const ni = Math.round(inset * 0.55);
  const xa = x0 + inset,
    xb = x1 - inset,
    top = ridge - back;
  layer(p, (l) => {
    const thatch = a === 0;
    // far slope, west hip, east hip, south slope
    l.poly([[x0 + ni, top], [x1 - ni + 1, top], [xb + 1, ridge], [xa, ridge]], (x, y) => tone(r, v - 0.22, x, y));
    l.poly([[x0, eave + 1], [xa, ridge], [x0 + ni, top]], (x, y) => tone(r, v + 0.18, x, y));
    l.poly([[x1 + 1, eave + 1], [xb + 1, ridge], [x1 - ni + 1, top]], (x, y) => tone(r, v - 0.3, x, y));
    l.poly([[x0, eave + 1], [x1 + 1, eave + 1], [xb + 1, ridge], [xa, ridge]], (x, y) => tone(r, v - ((y - ridge) / Math.max(1, eave - ridge)) * 0.14, x, y));
    // texture over every facet
    for (let y = top; y <= eave; y++)
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        if (!l.has(x, y)) continue;
        const c = l.col(x, y),
          k = r.indexOf(c);
        if (k < 0) continue;
        const south = y >= ridge;
        if (thatch) {
          // straw laid in vertical streaks, bound in courses
          const s = hash2(x, Math.floor(y / 3), 11);
          if (s < 0.22) l.set(x, y, r[Math.max(0, k - 1)]);
          else if (s > 0.86) l.set(x, y, r[Math.min(r.length - 1, k + 1)]);
          if (south && (y - ridge) % 5 === 4 && hash2(x, y, 2) < 0.7) l.set(x, y, r[Math.max(0, k - 1)]);
        } else if (a === 1) {
          // shingle courses, the joints staggered
          const c3 = (y - top) % 3;
          if (c3 === 0 && (x + y) % 4 !== 0) l.set(x, y, r[Math.max(0, k - 1)]);
          else if (c3 === 1 && (x + ((y / 3) | 0) * 2) % 4 === 0) l.set(x, y, r[Math.min(r.length - 1, k + 1)]);
        } else {
          // slate: tight courses, the odd darker slate
          if ((y - top) % 2 === 0) l.set(x, y, r[Math.max(0, k - 1)]);
          else if ((x + ((y >> 1) & 1) * 2) % 4 === 0) l.set(x, y, r[Math.max(0, k - 1)]);
          if (hash2(x >> 1, y >> 1, 9) < 0.06) l.set(x, y, r[Math.max(0, k - 2)]);
        }
      }
    // the ridge and the hips
    const ridgeC = a === 3 ? GOLD[2] : r[thatch ? 1 : Math.min(r.length - 1, 4)];
    for (let x = xa; x <= xb; x++) l.set(x, ridge, x % 2 && a === 3 ? GOLD[3] : ridgeC);
    if (thatch) for (let x = xa; x <= xb; x++) l.set(x, ridge - 1, (x % 3) === 0 ? THATCH[2] : THATCH[1]);
    l.line(x0, eave, xa, ridge, a === 3 ? GOLD[2] : r[Math.min(r.length - 1, 4)]);
    l.line(x1, eave, xb, ridge, r[1]);
    // the eave: thatch is thick and rounded; tiles end in a dark drip line
    if (thatch) {
      for (let x = x0; x <= x1; x++) {
        l.set(x, eave, THATCH[1]);
        l.set(x, eave + 1, THATCH[0]);
        if (hash2(x, eave, 4) < 0.5) l.set(x, eave + 2, THATCH[1]);
      }
      l.clear(x0, eave + 1);
      l.clear(x1 + 1, eave + 1);
    } else for (let x = x0; x <= x1; x++) l.set(x, eave + 1, r[0]);
  });
  if (a === 3) {
    // gilded finials at the ridge's ends
    finial(p, xa, ridge - 1);
    if (xb !== xa) finial(p, xb, ridge - 1);
  }
}

/**
 * A gable end facing south (the ridge runs north–south): the two roof slopes rising from the eaves at x0 and x1 to
 * the apex, `depth` px deep back toward the north, over a triangular gable wall in the Age's stuff.
 */
export function gableRoof(p: Pix, x0: number, x1: number, eave: number, apex: number, depth: number, a: Age, wall = true) {
  const r = roofRamp(a);
  const cx = (x0 + x1) / 2;
  layer(p, (l) => {
    // west slope (lit), east slope (shaded)
    l.poly([[x0, eave + 1], [cx, apex], [cx, apex - depth], [x0, eave + 1 - depth]], (x, y) => tone(r, 0.72 - ((x - x0) / Math.max(1, cx - x0)) * 0.08, x, y));
    l.poly([[cx, apex], [x1 + 1, eave + 1], [x1 + 1, eave + 1 - depth], [cx, apex - depth]], (x, y) => tone(r, 0.34, x, y));
    for (let y = apex - depth; y <= eave + 1; y++)
      for (let x = x0; x <= x1 + 1; x++) {
        if (!l.has(x, y)) continue;
        const k = r.indexOf(l.col(x, y));
        if (k < 0) continue;
        // courses run along the slope (down-right on the west, down-left on the east)
        const u = x < cx ? y - Math.round((x - x0) * ((eave - apex) / Math.max(1, cx - x0))) : y + Math.round((x - x1) * ((eave - apex) / Math.max(1, x1 - cx)));
        if (a === 0) {
          if (hash2(x, Math.floor(u / 3), 13) < 0.25) l.set(x, y, r[Math.max(0, k - 1)]);
        } else if (((u % (a === 1 ? 3 : 2)) + 3) % 3 === 0) l.set(x, y, r[Math.max(0, k - 1)]);
      }
    // the ridge back from the apex
    for (let y = apex - depth; y <= apex; y++) l.set(Math.round(cx), y, a === 3 ? GOLD[2] : r[a === 0 ? 1 : 4]);
  });
  if (wall)
    layer(p, (l) => {
      // the gable wall, a row inside the verges
      l.poly([[x0 + 2, eave + 1], [cx, apex + 3], [x1 - 1, eave + 1]], (x, y) => (a === 0 ? tone(DAUB, 0.5, x, y) : a === 1 ? tone(LIME, 0.58, x, y) : tone(stoneRamp(a), 0.55, x, y)));
      if (a <= 1) {
        l.line(Math.round(cx), apex + 4, Math.round(cx), eave, TIMBER[1]);
        l.line(x0 + 3, eave, Math.round(cx) - 1, apex + 5, TIMBER[1]);
        l.line(x1 - 2, eave, Math.round(cx) + 1, apex + 5, TIMBER[1]);
      } else {
        // a round window in the gable
        l.set(Math.round(cx), Math.round((apex + eave) / 2) + 1, PANE);
        l.set(Math.round(cx) - 1, Math.round((apex + eave) / 2) + 1, PANE);
      }
    });
  // bargeboards: the verges in timber (thatch has none)
  layer(
    p,
    (l) => {
      const c = a === 0 ? THATCH[1] : a === 3 ? GOLD[2] : TIMBER[2];
      l.line(x0, eave + 1, cx, apex, c);
      l.line(cx, apex, x1 + 1, eave + 1, c);
    },
    null,
  );
  if (a === 3) finial(p, Math.round(cx), apex - 1);
}

/** A gilded finial: a ball on a spike. */
export function finial(p: Pix, x: number, y: number) {
  layer(
    p,
    (l) => {
      l.set(x, y - 3, GOLD[4]);
      l.set(x, y - 2, GOLD[3]);
      l.set(x - 1, y - 1, GOLD[2]);
      l.set(x, y - 1, GOLD[3]);
      l.set(x + 1, y - 1, GOLD[1]);
      l.set(x, y, GOLD[1]);
    },
    null,
  );
}

/** A pyramid or cone cap over a tower x0..x1, its base at `base`, its tip `h` above; Imperious caps are gilded. */
export function spire(p: Pix, x0: number, x1: number, base: number, h: number, a: Age, round = false) {
  const r = roofRamp(a);
  const cx = (x0 + x1 + 1) / 2;
  layer(p, (l) => {
    l.poly([[x0 - 1, base + 1], [x1 + 2, base + 1], [cx, base - h]], (x, y) => {
      const u = (x + 0.5 - (x0 - 1)) / (x1 + 3 - x0);
      const lv = round ? 0.82 - u * 0.62 : u < 0.5 ? 0.74 : 0.36;
      return tone(r, lv - ((base - y) / h) * -0.04, x, y);
    });
    for (let y = base - h + 2; y <= base; y += a === 0 ? 3 : 2)
      for (let x = x0 - 1; x <= x1 + 2; x++) if (l.has(x, y) && hash2(x, y, 3) < 0.6) l.set(x, y, r[Math.max(0, r.indexOf(l.col(x, y)) - 1)]);
    for (let x = x0 - 1; x <= x1 + 2; x++) l.set(x, base + 1, a === 0 ? THATCH[0] : r[0]);
  });
  if (a === 3) finial(p, Math.round(cx - 0.5), base - h - 1);
  else
    layer(
      p,
      (l) => {
        l.set(Math.round(cx - 0.5), base - h - 1, a === 0 ? THATCH[2] : IRON[3]);
        l.set(Math.round(cx - 0.5), base - h - 2, a === 0 ? THATCH[1] : IRON[2]);
      },
      null,
    );
}

/** Merlons along a wall top x..x+w at `y` (the Castle Age and after); a Feudal top gets a timber hoarding instead. */
export function crenels(p: Pix, x: number, y: number, w: number, a: Age) {
  if (a < 1) return;
  layer(p, (l) => {
    if (a === 1) {
      // a timber hoarding: a covered walk of planks
      l.rect(x - 1, y - 3, w + 2, 4, TIMBER[2]);
      for (let i = x; i < x + w; i += 3) l.rect(i, y - 3, 1, 4, TIMBER[1]);
      l.rect(x - 1, y - 4, w + 2, 1, SHINGLE[3]);
      return;
    }
    const r = stoneRamp(a);
    l.rect(x, y - 1, w, 2, r[3]);
    for (let i = x; i < x + w; i += 4) {
      l.rect(i, y - 4, Math.min(2, x + w - i), 3, r[4]);
      l.set(i, y - 4, r[5]);
      if (a === 3 && (i - x) % 8 === 0) l.set(i, y - 4, GOLD[3]);
    }
  });
}

// ---------------------------------------------------------------------------
// openings

/**
 * A door on the south face, centred at cx, its sill at `by`: plank doors under a lintel in the Dim Age, a round
 * arch in rubble in the Feudal, a pointed arch with voussoirs after. `open` leaves the leaves ajar on the dark.
 */
export function door(p: Pix, cx: number, by: number, w: number, h: number, a: Age, open = false) {
  const half = w / 2;
  layer(p, (l) => {
    const arch = a >= 1;
    const spring = by - h + (arch ? Math.round(half) : 0);
    for (let y = by - h; y <= by; y++) {
      let hw = half;
      if (arch && y < spring) {
        const d = (spring - y) / Math.max(1, spring - (by - h));
        hw = a >= 2 ? half * Math.sqrt(Math.max(0, 1 - d * d)) * (1 - d * 0.2) : half * Math.sqrt(Math.max(0, 1 - d * d));
      }
      for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) {
        const u = x - (cx - half);
        const leaf = open && Math.abs(x + 0.5 - cx) < half - 2 ? DARK : tone(TIMBER, 0.62 - Math.abs(x + 0.5 - cx) * 0.04, x, y);
        l.set(x, y, leaf);
        if (!open && ((Math.round(u) % 2 === 0 && u > 0.5 && u < w - 0.5) || Math.abs(x + 0.5 - cx) < 0.6)) l.set(x, y, TIMBER[0]);
      }
    }
    if (!open)
      for (let y = by - h + Math.round(h * 0.4); y < by; y += Math.max(3, Math.round(h / 3))) for (let x = Math.round(cx - half) + 1; x < Math.round(cx + half) - 1; x++) if (l.has(x, y)) l.set(x, y, a === 3 ? GOLD[1] : IRON[2]);
    if (!open && a === 3) l.set(Math.round(cx) + 1, by - Math.round(h * 0.45), GOLD[4]);
  });
  // the surround: a timber lintel, or voussoirs round the arch
  layer(
    p,
    (l) => {
      if (a === 0) {
        l.rect(Math.round(cx - half) - 1, by - h - 1, w + 2, 2, TIMBER[3]);
        l.rect(Math.round(cx - half) - 1, by - h - 1, 1, h + 2, TIMBER[2]);
        l.rect(Math.round(cx + half), by - h - 1, 1, h + 2, TIMBER[1]);
        return;
      }
      const r = stoneRamp(a);
      const spring = by - h + Math.round(half);
      for (let t = 0; t <= 16; t++) {
        const ang = Math.PI * (t / 16);
        const rx = half + 1,
          ry = a >= 2 ? half + 2 : half + 1;
        const x = Math.round(cx - 0.5 - Math.cos(ang) * rx),
          y = Math.round(spring - Math.sin(ang) * ry);
        l.set(x, y, t % 3 === 0 ? r[2] : r[Math.min(r.length - 1, 4)]);
      }
      if (a === 3) l.set(Math.round(cx - 0.5), spring - Math.round(half + 2), GOLD[3]);
    },
    null,
  );
}

/** A window: a shuttered hole (Dim), a square lamplit window (Feudal), an arched window (Castle), a tall lancet with a gilded sill (Imperious). */
export function win(p: Pix, x: number, y: number, a: Age, lit = false) {
  // (a lamp is a point in the dark of the window: a whole pane of lamplight read as a gold shield on the wall)
  layer(p, (l) => {
    if (a === 0) {
      l.rect(x, y, 3, 3, DARK);
      if (lit) l.set(x + 1, y + 1, LAMP);
      // the shutter propped open beside it
      l.rect(x + 3, y, 1, 3, TIMBER[2]);
      return;
    }
    if (a === 1) {
      l.rect(x, y, 3, 4, PANE);
      l.set(x + 1, y + 1, lit ? LAMP_HI : PANE_HI);
      if (lit) l.set(x + 1, y + 2, LAMP);
      l.rect(x - 1, y, 1, 4, TIMBER[2]);
      l.rect(x + 3, y, 1, 4, TIMBER[2]);
      return;
    }
    const h = a === 3 ? 6 : 5;
    l.rect(x, y + 1, 3, h - 1, PANE);
    l.set(x + 1, y, PANE);
    l.set(x + 1, y + 2, lit ? LAMP_HI : PANE_HI);
    if (lit) l.set(x + 1, y + 3, LAMP);
    if (a === 3) l.rect(x - 1, y + h, 5, 1, GOLD[2]);
  });
}

/** An arrow slit with its cross (Castle Age and after; Feudal slits are plain). */
export function slit(p: Pix, x: number, y: number, h = 5, cross = true) {
  layer(
    p,
    (l) => {
      l.rect(x, y, 1, h, DARK);
      if (cross) l.rect(x - 1, y + Math.floor(h / 2), 3, 1, DARK);
    },
    null,
  );
}

// ---------------------------------------------------------------------------
// cloth and fittings

/** A team banner hung from a bar at (x, y): an upright strip with a swallowtail, a gold charge from the Castle Age. */
export function banner(p: Pix, x: number, y: number, h: number, a: Age, w = 4, lit = 0.72) {
  layer(p, (l) => {
    l.rect(x - 1, y, w + 2, 1, a === 3 ? GOLD[2] : TIMBER[2]);
    l.poly([[x, y + 1], [x + w, y + 1], [x + w, y + h], [x + w / 2, y + h - 2], [x, y + h]], (i, j) => tone(TEAM, lit - ((i - x) / w) * 0.25 - ((j - y) / h) * 0.12, i, j));
    // two folds
    for (let j = y + 2; j < y + h - 1; j++) if (l.has(x + Math.floor(w / 2), j)) l.set(x + Math.floor(w / 2), j, TEAM[1]);
    // the device high under the bar, so the cloth below it stays one field of colour (at 40% down it split a
    // short banner into slivers, and the side's colour held no patch that read at 1×)
    if (a >= 2) {
      const cy = y + 3;
      l.set(x + Math.floor(w / 2) - 1, cy, GOLD[3]);
      l.set(x + Math.floor(w / 2), cy - 1, GOLD[4]);
      l.set(x + Math.floor(w / 2), cy + 1, GOLD[2]);
    }
  });
}

/** A standard: a staff from (x, by) up `h`, a banner `w` wide and `fh` long hung from its crossbar to the east. */
export function standard(p: Pix, x: number, by: number, h: number, a: Age, w = 4, fh = 9, lit = 0.72) {
  layer(p, (l) => {
    l.line(x, by, x, by - h, TIMBER[3]);
    l.set(x, by - h - 1, a === 3 ? GOLD[4] : TIMBER[4]);
  });
  banner(p, x + 2, by - h + 1, fh, a, w, lit);
}

/** A pennant on a staff from (x, by) up `h`, flying `w` px east. */
export function pennant(p: Pix, x: number, by: number, h: number, w: number, a: Age = 1) {
  layer(p, (l) => {
    l.line(x, by, x, by - h, TIMBER[3]);
    l.set(x, by - h - 1, a === 3 ? GOLD[4] : TIMBER[4]);
    l.poly([[x + 1, by - h], [x + w + 1, by - h + 1.5], [x + 1, by - h + 3]], (i, j) => tone(TEAM, 0.78 - ((i - x) / w) * 0.3, i, j));
  });
}

/** A chimney stack from `by` up `h` px, in the Age's stuff (a wattle flue with a clay pot in the Dim Age). */
export function chimney(p: Pix, x: number, by: number, w: number, h: number, a: Age) {
  layer(p, (l) => {
    if (a === 0) {
      for (let y = by - h; y <= by; y++) for (let i = x; i < x + w; i++) l.set(i, y, tone(DAUB, 0.62 - (i - x) * 0.1, i, y));
      l.rect(x, by - h, w, 1, DAUB[1]);
      return;
    }
    const r = a === 1 ? RUBBLE : stoneRamp(a);
    for (let y = by - h; y <= by; y++) for (let i = x; i < x + w; i++) l.set(i, y, tone(r, 0.66 - ((i - x) / w) * 0.34, i, y));
    for (let y = by - h + 2; y <= by; y += 3) for (let i = x; i < x + w; i++) if ((i + y) % 3 === 0) l.set(i, y, r[1]);
    l.rect(x - 1, by - h, w + 2, 2, r[a === 3 ? 5 : 4]);
    l.rect(x, by - h - 1, w, 1, DARK);
  });
}

// ---------------------------------------------------------------------------
// towers and fences

/**
 * A square tower, its foot at `by`, `w` wide and `h` tall, in the Age's stuff: a timber watch frame on posts in the
 * Dim Age, rubble in the Feudal, dressed stone with merlons in the Castle, pale stone in the Imperious.
 * Returns the y of its top (where a cap sits).
 */
export function tower(p: Pix, x: number, by: number, w: number, h: number, a: Age, opts: { slits?: boolean; crown?: boolean } = {}) {
  const top = by - h;
  if (a === 0) {
    // four posts, cross-braced, under a boarded platform
    layer(p, (l) => {
      for (const px of [x, x + w - 2]) l.rect(px, top + 4, 2, h - 4, TIMBER[2]);
      for (let y = top + 6; y < by - 3; y += 7) {
        l.line(x + 1, y, x + w - 2, y + 6, TIMBER[1]);
        l.line(x + w - 2, y, x + 1, y + 6, TIMBER[1]);
      }
      l.rect(x, top + 4, 1, h - 4, TIMBER[3]);
    });
    layer(p, (l) => {
      l.rect(x - 1, top, w + 2, 5, TIMBER[2]);
      for (let i = x - 1; i < x + w + 1; i += 2) l.rect(i, top, 1, 5, TIMBER[1]);
      l.rect(x - 1, top, w + 2, 1, TIMBER[4]);
    });
    return top;
  }
  layer(p, (l) => {
    if (a === 1) rubble(l, x, top, w, h, 0.66);
    else ashlar(l, x, top, w, h, stoneRamp(a), 0.64, a === 3);
    // the shaded east third
    for (let y = top; y <= by; y++)
      for (let i = x + Math.round(w * 0.66); i < x + w; i++) {
        const c = l.col(i, y),
          r = stoneRamp(a),
          k = r.indexOf(c);
        if (k > 0) l.set(i, y, r[Math.max(0, k - 2)]);
      }
    speckle(l, x, by - 3, w, 3, stoneRamp(a)[0], 0.3, x);
  });
  if (opts.slits !== false) for (let y = top + 5; y < by - 6; y += 8) slit(p, x + Math.floor(w / 2), y, 4, a >= 2);
  if (opts.crown !== false && a >= 2) crenels(p, x, top, w, a);
  return top;
}

/** A corner turret corbelled out from a wall top at (cx, by), with a cone (the Castle Age's towers at the corners). */
export function bartizan(p: Pix, cx: number, by: number, a: Age, h = 9) {
  const r = stoneRamp(a);
  layer(p, (l) => {
    for (let y = by - h; y <= by; y++) {
      const hw = y > by - 3 ? 3 - (y - (by - 3)) : 3;
      for (let x = cx - hw; x <= cx + hw; x++) l.set(x, y, tone(r, 0.8 - ((x - cx + 3) / 7) * 0.5, x, y));
    }
    l.rect(cx, by - h + 3, 1, 3, DARK);
    if (a === 3) l.rect(cx - 3, by - h + 1, 7, 1, GOLD[2]);
  });
  spire(p, cx - 3, cx + 3, by - h, 7, a, true);
}

/** A stepped buttress against a wall face, its foot at `by`. */
export function buttress(p: Pix, x: number, by: number, h: number, a: Age) {
  const r = stoneRamp(a);
  layer(p, (l) => {
    for (let y = by - h; y <= by; y++) {
      const w = y < by - h * 0.55 ? 2 : 3;
      for (let i = 0; i < w; i++) l.set(x + i, y, tone(r, i === 0 ? 0.78 : 0.48, x + i, y));
    }
    l.set(x, by - h, r[r.length - 1]);
    l.set(x, Math.round(by - h * 0.55), r[r.length - 1]);
  });
}

/** A palisade of sharpened stakes, x0..x1, its foot at `by`, `h` tall: the Dim Age's only wall. */
export function palisade(p: Pix, x0: number, x1: number, by: number, h: number, seed = 1) {
  layer(p, (l) => {
    for (let x = x0; x <= x1; x += 2) {
      const hh = h - Math.round(hash2(x, seed, 2) * 2);
      for (let y = by - hh + 1; y <= by; y++) {
        l.set(x, y, tone(TIMBER, 0.7 - (y - (by - hh)) / (hh * 3), x, y));
        l.set(x + 1, y, TIMBER[1]);
      }
      l.set(x, by - hh, TIMBER[4]);
    }
    // the rail binding them
    for (let x = x0; x <= x1 + 1; x++) l.set(x, by - Math.round(h * 0.4), TIMBER[0]);
  });
}

/** A low fence of posts and two rails. */
export function fence(p: Pix, x0: number, x1: number, by: number) {
  layer(p, (l) => {
    for (let x = x0; x <= x1; x++) {
      l.set(x, by - 3, TIMBER[3]);
      l.set(x, by - 1, TIMBER[2]);
    }
    for (let x = x0; x <= x1; x += 5) l.rect(x, by - 4, 1, 5, TIMBER[2]);
  });
}

// ---------------------------------------------------------------------------
// the yard

/** A patch of trodden ground (or paving from the Castle Age) under the building's front. */
export function apron(p: Pix, x: number, y: number, w: number, h: number, a: Age, seed = 1) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const e = hash2(i, j, seed);
      if (a >= 2) {
        const r = a === 2 ? DRESSED : PALE;
        const joint = j % 3 === 2 || (i + (Math.floor(j / 3) % 2) * 2) % 5 === 0;
        p.set(i, j, joint ? r[0] : e < 0.5 ? r[1] : r[2]);
      } else p.set(i, j, e < 0.18 ? EARTH[0] : e > 0.85 ? EARTH[3] : e > 0.6 ? EARTH[2] : EARTH[1]);
    }
}

export function barrel(p: Pix, x: number, by: number) {
  layer(p, (l) => {
    ball(l, x + 2.5, by - 3, 2.8, 3.4, TIMBER.slice(1), 0.1);
    l.rect(x, by - 5, 6, 1, IRON[2]);
    l.rect(x, by - 2, 6, 1, IRON[1]);
    l.rect(x + 1, by - 7, 4, 1, TIMBER[3]);
  });
}

export function crate(p: Pix, x: number, by: number, s = 5) {
  layer(p, (l) => {
    slab(l, [[x, by - s], [x + s, by - s], [x + s, by], [x, by]], TIMBER.slice(1), 0.6, 0.3);
    l.line(x, by - s, x + s - 1, by - 1, TIMBER[1]);
    l.rect(x, by - s, s, 1, TIMBER[4]);
  });
}

export function sacks(p: Pix, x: number, by: number, n = 3) {
  layer(p, (l) => {
    for (let i = 0; i < n; i++) ball(l, x + 2 + i * 3 - (i > 1 ? 4 : 0), by - 2 - (i > 1 ? 3 : 0), 2.2, 2.2, STRAW, 0);
  });
}

export function hay(p: Pix, x: number, by: number, w = 7) {
  layer(p, (l) => {
    l.ellipse(x + w / 2, by - 3, w / 2, 3.5, (i, j, nx, ny) => tone(STRAW, 0.6 - nx * 0.25 - ny * 0.25 + (hash2(i, j, 4) - 0.5) * 0.2, i, j));
    l.rect(x + 1, by - 3, w - 2, 1, STRAW[0]);
  });
}

export function woodpile(p: Pix, x: number, by: number, w = 8) {
  layer(p, (l) => {
    for (let r = 0; r < 2; r++) for (let i = 0; i < w - r * 2; i += 2) ball(l, x + 1 + i + r, by - 1.5 - r * 2, 1.3, 1.3, [TIMBER[1], TIMBER[3], 0x8a7254], 0);
  });
}

/** A heap of dressed blocks or rubble. */
export function stones(p: Pix, x: number, by: number, a: Age) {
  const r = stoneRamp(a);
  layer(p, (l) => {
    slab(l, [[x, by - 3], [x + 5, by - 3], [x + 5, by], [x, by]], r, 0.62, 0.3);
    slab(l, [[x + 4, by - 3], [x + 8, by - 3], [x + 8, by], [x + 4, by]], r, 0.45, 0.3);
    slab(l, [[x + 2, by - 6], [x + 6, by - 6], [x + 6, by - 3], [x + 2, by - 3]], r, 0.75, 0.3);
  });
}

/** A rack of polearms leaning on a rail. */
export function weaponRack(p: Pix, x: number, by: number, n = 4) {
  layer(p, (l) => {
    l.rect(x - 1, by - 5, n * 2 + 2, 1, TIMBER[2]);
    l.rect(x - 1, by - 1, 1, 2, TIMBER[1]);
    l.rect(x + n * 2, by - 1, 1, 2, TIMBER[1]);
    for (let i = 0; i < n; i++) {
      l.line(x + i * 2, by, x + i * 2 + 1, by - 11, TIMBER[3]);
      l.set(x + i * 2 + 1, by - 12, IRON[3]);
      l.set(x + i * 2 + 1, by - 13, IRON[2]);
    }
  });
}

/** A straw archery butt on a trestle, the target painted on it. */
export function butt(p: Pix, cx: number, by: number) {
  layer(p, (l) => {
    l.line(cx - 3, by, cx - 1, by - 4, TIMBER[2]);
    l.line(cx + 3, by, cx + 1, by - 4, TIMBER[1]);
    l.ellipse(cx, by - 7, 3.6, 3.6, (i, j, nx, ny) => tone(STRAW, 0.7 - nx * 0.3 - ny * 0.3, i, j));
    l.set(cx, by - 7, 0x5a1a10);
    l.set(cx - 1, by - 7, LIME[2]);
    l.set(cx + 1, by - 7, LIME[2]);
    l.set(cx, by - 8, LIME[2]);
    l.set(cx, by - 6, LIME[2]);
    // an arrow in it
    l.line(cx + 1, by - 8, cx + 4, by - 10, TIMBER[4]);
  });
}

/** A hitched or stalled horse's head and neck over a half door, facing out. */
export function horseHead(p: Pix, x: number, by: number, coat = [0x2e2016, 0x48321f, 0x624730, 0x7a5c3e]) {
  layer(p, (l) => {
    l.poly([[x, by], [x + 3, by], [x + 4, by - 5], [x + 2, by - 7], [x, by - 6]], (i, j) => tone(coat, 0.6 - (i - x) * 0.08, i, j));
    l.set(x + 1, by - 7, coat[1]);
    l.set(x + 3, by - 7, coat[1]);
    l.set(x + 1, by - 4, 0x0e0a08);
    l.rect(x + 1, by - 1, 2, 1, coat[3]);
  });
}

/** Light at `v` on any ramp, clamped (for drawers outside the kit). */
export const shade = (r: number[], v: number, x: number, y: number) => tone(r, clamp(v), x, y);
