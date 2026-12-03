/**
 * The Brotherhood of the Gnash's HUD busts (src/pixel/busts.ts): head and shoulders at 32×32, drawn natively in the
 * kit's ramps, about two and a half times the map sprite. A Tuskborn face is broad and low, a heavy jaw with two
 * tusks up from it, small sunk eyes under one brow; every bust carries Bitterium somewhere (a shard, a lens, a lit
 * breech), and the team hide is the broadest flat colour on it. Riders show the beast's head under them, the beasts
 * their own head. Two frames: at rest, and the breath (everything a pixel up).
 */
import type { UnitKey } from '../../core/defs';
import { Pix, hash2 } from '../Pix';
import type { Ramp } from '../palette';
import { BITTER, BOAR, BONE, BRONZE, DEAD, FIRE, FUR, GREY, HIDE, HOLLOW, SKIN, SOOT, STONE, STRAP, TEAM, UNIT_INK, ball, column, shard, slab, tone, tusk } from './kit';

const S = 32;
const r = Math.round;
type Draw = (l: Pix) => void;

/** One mass on its own inked layer, so overlapping masses keep a contour (the kit's rule). */
function part(p: Pix, fn: Draw, ink: number | null = UNIT_INK) {
  const l = new Pix(S, S);
  fn(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/** Mirror a continuous x about the head's axis. */
const mx = (cx: number, x: number) => 2 * cx - x;

// ---------------------------------------------------------------------------
// bodies

/** Squat Tuskborn shoulders from row `top` down past the frame: barely any neck, a barrel chest, lit from the upper left. */
function torso(l: Pix, cx: number, top: number, half: number, c: Ramp) {
  for (let y = top; y < S; y++) {
    const t = y - top;
    const w = half * Math.min(1, 0.5 + t * 0.17);
    for (let x = r(cx - w); x < r(cx + w); x++) {
      const nx = (x + 0.5 - cx) / w;
      l.set(x, y, tone(c, 0.56 - nx * 0.3 - nx * nx * 0.12 + (t < 2 ? 0.12 : 0) - t * 0.012, x, y));
    }
  }
}

/** The team hide (or a pelt, in `R`) across the shoulders: a mantle with a ragged hem, lit like the shoulders under it. */
function mantle(l: Pix, cx: number, top: number, half: number, deep: number, seed = 1, R: Ramp = TEAM) {
  for (let y = top - 1; y < S; y++) {
    const t = y - top + 1;
    const w = half * Math.min(1, 0.5 + t * 0.17) + 0.6;
    for (let x = r(cx - w); x < r(cx + w); x++) {
      const nx = (x + 0.5 - cx) / w;
      // the hem dips at the middle and frays
      const hem = deep - Math.abs(nx) * 2.5 + ((x * 7 + seed) % 3 === 0 ? 1 : 0);
      if (t > hem + Math.abs(nx) * 3) continue;
      l.set(x, y, tone(R, 0.7 - nx * 0.3 - t * 0.03 + (t < 2 ? 0.08 : 0), x, y));
    }
  }
}

/** A team strip down the chest from under the chin (tabard or sash). */
function tabard(l: Pix, cx: number, top: number, w: number) {
  slab(l, [[cx - w / 2, top], [cx + w / 2, top], [cx + w / 2 + 1, S], [cx - w / 2 - 1, S]], TEAM, 0.66, 0.3);
}

/** A skin fist: a 3×3 knuckled block. */
function fist(l: Pix, x: number, y: number, sk: Ramp = SKIN) {
  l.rect(x, y, 3, 3, sk[2]);
  l.set(x, y, sk[3]);
  l.set(x + 1, y, sk[3]);
  l.set(x + 2, y + 2, sk[1]);
  l.set(x + 1, y + 1, sk[1]);
}

// ---------------------------------------------------------------------------
// heads: (cx, ey) is the eye line, cx on a pixel boundary so the face is symmetric

type Gear = 'helm' | 'cap' | 'hood' | 'braids' | 'bare' | 'dead';

interface Face {
  gear: Gear;
  sk: Ramp;
  /** Tusks: full, long and banded (the old), or broken stubs (the dead). */
  tusks: 'full' | 'long' | 'stub';
  /** The eye's colour (the dead's are lit by Kesk). */
  eye?: number;
}

/** Skull and jaw: the jaw wider than the brow, the Tuskborn's broad low face. */
function skull(l: Pix, cx: number, ey: number, sk: Ramp) {
  slab(l, [[cx - 5, ey - 1], [cx - 9.5, ey - 3], [cx - 5, ey + 2.5]], sk, 0.72);
  slab(l, [[cx + 5, ey - 1], [cx + 9.5, ey - 3], [cx + 5, ey + 2.5]], sk, 0.34);
  ball(l, cx, ey + 4, 6.6, 4.4, sk, -0.22);
  ball(l, cx, ey - 2, 6.2, 6.2, sk, 0, (_x, y) => y > ey + 1);
}

/**
 * The face, pixel by pixel (a face is a few dozen pixels, and lit ellipses lost the eyes): one heavy brow over sunk
 * eyes with a glint, a flat boar's snout, a wide lipless mouth and an underbite. Columns mirror about the boundary cx.
 */
function features(l: Pix, cx: number, ey: number, f: Face) {
  const sk = f.sk;
  const m = (x: number) => 2 * cx - 1 - x;
  const both = (x: number, y: number, c: number, cr = c) => {
    l.set(x, y, c);
    l.set(m(x), y, cr);
  };
  // the brow: a lit ridge, a furrow at the middle, then its shadow
  for (let x = cx - 6; x < cx; x++) both(x, ey - 2, x === cx - 1 ? sk[2] : sk[3], x === cx - 1 ? sk[1] : sk[2]);
  for (let x = cx - 6; x < cx; x++) both(x, ey - 1, sk[0]);
  // the eyes in their sockets, lit from the left
  both(cx - 5, ey, sk[1], sk[0]);
  both(cx - 2, ey, sk[1], sk[1]);
  const eye = f.eye ?? HOLLOW;
  both(cx - 4, ey, f.eye ? BITTER[4] : BONE[4], f.eye ? BITTER[4] : BONE[3]);
  both(cx - 3, ey, eye);
  // the snout: a lit bridge, a broad flat end, two nostrils
  both(cx - 1, ey + 1, sk[3], sk[2]);
  both(cx - 2, ey + 2, sk[3], sk[2]);
  both(cx - 1, ey + 2, sk[4] ?? sk[3], sk[3]);
  both(cx - 2, ey + 3, sk[0]);
  both(cx - 1, ey + 3, sk[2], sk[1]);
  // cheekbones, and their shadow
  l.set(cx - 5, ey + 2, sk[3]);
  l.set(m(cx - 5), ey + 2, sk[1]);
  // the mouth, wide and grim, and the jutting lower lip
  for (let x = cx - 2; x < cx; x++) both(x, ey + 5, HOLLOW);
  both(cx - 2, ey + 6, sk[3], sk[2]);
  both(cx - 1, ey + 6, sk[3], sk[2]);
}

/**
 * Tusks from the lower lip's corners, curving out and up past the lip to the snout: two pixels thick at the root,
 * the brightest bone, on a layer of their own so the ink rings them (bone is as pale as Tuskborn skin, and an un-inked
 * tusk vanished at 1×). The old's are longer and bronze-banded, the dead's broken stumps.
 */
function tusks(l: Pix, cx: number, ey: number, kind: Face['tusks']) {
  const m = (x: number) => 2 * cx - 1 - x;
  // (dx, dy, shade) on the lit side, root to tip; −1 is a bronze band. The far tusk mirrors it a step darker.
  const T: [number, number, number][] =
    kind === 'stub'
      ? [[-4, 6, 3], [-3, 6, 2], [-4, 5, 4]]
      : kind === 'long'
        ? [[-4, 6, 3], [-3, 6, 2], [-4, 5, 4], [-3, 5, 2], [-5, 4, 4], [-4, 4, 2], [-5, 3, -1], [-6, 2, 4], [-6, 1, 4], [-7, 0, 3]]
        : [[-4, 6, 3], [-3, 6, 2], [-4, 5, 4], [-3, 5, 2], [-5, 4, 4], [-4, 4, 2], [-5, 3, 4], [-6, 2, 3]];
  for (const s of [0, 1])
    for (const [dx, dy, k] of T) l.set(s ? m(cx + dx) : cx + dx, ey + dy, k < 0 ? BRONZE[s ? 2 : 4] : BONE[Math.max(1, k - s)]);
}

/** The head and its gear, each on its own layer. */
function face(p: Pix, cx: number, ey: number, f: Face) {
  if (f.gear === 'hood') return hooded(p, cx, ey, f);
  if (f.gear === 'braids') part(p, (l) => braidsBack(l, cx, ey));
  // hair, bands and marks on the skin share the face's layer (an inked layer of their own ringed them in black);
  // a helm or cap is a thing of its own and gets its own ring
  const worn = f.gear === 'helm' || f.gear === 'cap';
  part(p, (l) => {
    skull(l, cx, ey, f.sk);
    features(l, cx, ey, f);
    if (!worn) gear(l, cx, ey, f);
  });
  part(p, (l) => tusks(l, cx, ey, f.tusks));
  if (worn) part(p, (l) => gear(l, cx, ey, f));
}

function gear(l: Pix, cx: number, ey: number, f: Face) {
  switch (f.gear) {
    case 'helm': {
      // a tarnished bronze bowl down to the brow, a brim, a crest of black boar bristle
      ball(l, cx, ey - 3.4, 7.4, 6.4, BRONZE, 0.1, (_x, y) => y > ey - 3);
      for (let x = cx - 8; x < cx + 8; x++) {
        l.set(x, ey - 3, x < cx - 2 ? BRONZE[4] : BRONZE[3]);
        l.set(x, ey - 2, BRONZE[1]);
      }
      for (let x = cx - 6; x < cx + 6; x += 3) l.set(x, ey - 5, BRONZE[0]);
      for (let x = cx - 2; x < cx + 2; x++) {
        const h = 4 + ((x * 5) % 3);
        for (let j = 0; j < h; j++) l.set(x, ey - 9 - j, j === h - 1 ? SOOT[3] : SOOT[x < cx ? 2 : 1]);
      }
      break;
    }
    case 'cap': {
      // a leather cap, goggles pushed up on the brow, the lenses Bitterium-green
      ball(l, cx, ey - 3, 6.8, 5.6, HIDE, 0.2, (_x, y) => y > ey - 3);
      for (let x = cx - 7; x < cx + 7; x++) l.set(x, ey - 3, SOOT[1]);
      for (const s of [-1, 1]) {
        const gx = s < 0 ? cx - 3.5 : mx(cx, cx - 3.5);
        l.ellipse(gx, ey - 3.5, 2.4, 2.2, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.35 ? (ny < -0.1 && nx < 0.1 ? BITTER[4] : s < 0 ? BITTER[3] : BITTER[2]) : ny < 0 ? BRONZE[4] : BRONZE[2]));
      }
      break;
    }
    case 'braids': {
      // a ragged white mane, parted, falling either side of her face to the braids
      // (in flat bands of light, no dither: dithered grey read as grit at 1×)
      l.ellipse(cx, ey - 2.4, 8.4, 7.2, (x, y, nx, ny) => {
        const side = Math.abs(x + 0.5 - cx);
        // the face shows through, and the side locks end in points over the braids
        if ((y >= ey - 3 && side < 5.5) || y > ey + 3 - (hash2(x, 0, 9) < 0.5 ? 1 : 0)) return null;
        const v = -0.55 * nx - 0.62 * ny + 0.56 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        return GREY[v > 0.75 ? 4 : v > 0.35 ? 3 : v > 0 ? 2 : 1];
      });
      for (let y = ey - 9; y < ey - 3; y++) if (l.has(cx, y)) l.set(cx, y, GREY[0]);
      for (const [x, y] of [[cx - 3, ey - 7], [cx - 4, ey - 5], [cx - 6, ey - 3], [cx + 2, ey - 7], [cx + 4, ey - 5], [cx + 5, ey - 2], [cx - 6, ey + 1], [cx + 6, ey + 1]] as const) if (l.has(x, y)) l.set(x, y, GREY[1]);
      // the prophet's circlet: bronze, a Bitterium stone at the brow
      for (let x = cx - 5; x < cx + 5; x++) l.set(x, ey - 4, x < cx - 2 ? BRONZE[4] : BRONZE[2]);
      l.rect(cx - 1, ey - 5, 2, 2, BITTER[3]);
      l.set(cx - 1, ey - 5, BITTER[4]);
      // the old's wrinkles: crow's feet and the lines down from the snout
      l.set(cx - 6, ey + 1, SKIN[1]);
      l.set(cx + 5, ey + 1, SKIN[0]);
      l.set(cx - 4, ey + 3, SKIN[1]);
      l.set(cx + 3, ey + 4, SKIN[1]);
      break;
    }
    case 'bare': {
      // shaved, a soot band round the brow (the Drudge's sweatband)
      for (let x = cx - 6; x < cx + 6; x++) {
        l.set(x, ey - 4, SOOT[x < cx ? 3 : 2]);
        l.set(x, ey - 3, SOOT[1]);
      }
      // the knot's tails at the temple
      l.set(cx + 6, ey - 4, SOOT[2]);
      l.set(cx + 7, ey - 3, SOOT[1]);
      break;
    }
    case 'dead': {
      // a team rag drawn over the skull like a shroud (as the map sprite wears it), Kesk's coin tied on its brow, the
      // face sunk and stitched
      ball(l, cx, ey - 3.4, 7.2, 6.2, TEAM, 0.1, (_x, y) => y > ey - 3);
      for (let x = cx - 7; x < cx + 7; x++) l.set(x, ey - 3, TEAM[1]);
      l.ellipse(cx, ey - 4.5, 2, 2, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.3 ? BRONZE[2] : ny < 0 && nx < 0.3 ? BRONZE[4] : BRONZE[3]));
      l.set(cx - 1, ey - 5, BRONZE[4]);
      l.set(cx - 5, ey + 2, DEAD[0]);
      l.set(cx + 4, ey + 2, DEAD[0]);
      // the jaw hangs: a dark mouth
      for (let x = cx - 2; x < cx + 2; x++) l.set(x, ey + 6, HOLLOW);
      break;
    }
  }
}

/** Ruk's braids, hanging from the temples over the mantle to bone beads. */
function braidsBack(l: Pix, cx: number, ey: number) {
  for (const s of [-1, 1]) {
    const bx = s < 0 ? cx - 9 : cx + 7;
    // plaited: three-row links, each lit at its top and turned the other way from the last
    const lit = s < 0 ? 0 : 1;
    for (let y = ey; y < ey + 15; y++) {
      const k = (y - ey) % 3,
        flip = Math.floor((y - ey) / 3) & 1;
      const a = [GREY[4 - lit], GREY[3 - lit], GREY[1]][k],
        b = [GREY[2], GREY[3 - lit], GREY[2 - lit]][k];
      l.set(bx + flip, y, a);
      l.set(bx + 1 - flip, y, b);
    }
    l.rect(bx, ey + 15, 2, 1, BRONZE[3]);
    l.rect(bx, ey + 16, 2, 2, BONE[4]);
    l.set(bx + 1, ey + 17, BONE[2]);
  }
}

/** The Blackened Hand's deep peaked hood, a bone mask in its shadow, the eyes lit green behind it. */
function hooded(p: Pix, cx: number, ey: number, f: Face) {
  part(p, (l) => {
    ball(l, cx, ey + 1, 8.6, 9.6, SOOT, 0.12);
    slab(l, [[cx - 4, ey - 6], [cx + 1, ey - 13], [cx + 3, ey - 6]], SOOT, 0.55);
    // the hood's mouth: shadow
    l.ellipse(cx, ey + 3, 5.4, 6.6, (_x, y) => (y < ey - 1 ? SOOT[0] : HOLLOW));
  });
  part(p, (l) => {
    // the mask, a skull's front carved from bone, the tusks out under it
    ball(l, cx, ey + 1, 4.4, 5, BONE, 0.04);
    for (const x of [cx - 3, cx + 1]) {
      l.rect(x, ey, 2, 2, HOLLOW);
      l.set(x + (x < cx ? 0 : 1), ey, f.eye ?? BITTER[3]);
    }
    l.set(cx - 1, ey + 3, HOLLOW);
    l.set(cx, ey + 3, HOLLOW);
    for (let x = cx - 2; x < cx + 2; x++) l.set(x, ey + 5, BONE[0]);
    // a crack down from the brow
    l.set(cx + 2, ey - 3, BONE[0]);
    l.set(cx + 2, ey - 2, BONE[1]);
  });
  part(p, (l) => tusks(l, cx, ey + 1, f.tusks));
}

// ---------------------------------------------------------------------------
// props

/** A Bitterium shard, the kit's, with a few loose motes of its light. */
function crystal(l: Pix, x: number, by: number, h: number, w: number, lean = 0) {
  shard(l, x, by, h, w, lean);
}

/** A keg of Bitterium charge, tarred and bronze-bound, a green slot, the fuse spitting fire. */
function keg(l: Pix, x: number, y: number, w: number, h: number) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const nx = (i + 0.5) / w - 0.5;
      const band = j === 1 || j === h - 2;
      l.set(x + i, y + j, band ? BRONZE[nx < -0.2 ? 4 : nx > 0.3 ? 1 : 3] : tone(SOOT, 0.75 - nx * 0.9 - Math.abs(nx) * 0.3, x + i, y + j));
    }
  l.rect(x + (w >> 1) - 1, y + (h >> 1) - 1, 3, 2, BITTER[2]);
  l.set(x + (w >> 1) - 1, y + (h >> 1) - 1, BITTER[4]);
  l.set(x + (w >> 1), y + (h >> 1) - 1, BITTER[3]);
}

/** A boar's head, front on, filling the frame's foot: bristled brow, a bronze chamfron, the snout and its tusks. */
function boarHead(p: Pix, cx: number, cy: number, armour: boolean) {
  part(p, (l) => {
    // ears up and out, the near one lit
    for (const sx of [-1, 1]) slab(l, [[cx + sx * 3, cy - 4], [cx + sx * 9, cy - 8], [cx + sx * 8, cy - 1]], BOAR, sx < 0 ? 0.75 : 0.35);
    for (const sx of [-1, 1]) l.set(cx + sx * 6 - (sx > 0 ? 1 : 0), cy - 5, BOAR[0]);
    ball(l, cx, cy, 8, 6, BOAR, 0.32);
    // the bristle crest down the brow: a ragged mane of spikes off the skull, lit at the tips
    for (let x = cx - 3; x < cx + 3; x++) {
      const h = [1, 3, 2, 3, 2, 1][x - cx + 3];
      for (let y = cy - 6 - h; y < cy - 3; y++) l.set(x, y, y === cy - 6 - h ? BOAR[x < cx ? 4 : 3] : x < cx ? BOAR[1] : BOAR[0]);
    }
    // small mean eyes set wide under a dark brow, a glint in each
    for (const ex of [cx - 6, cx + 4]) {
      l.set(ex, cy - 2, BOAR[0]);
      l.set(ex + 1, cy - 2, BOAR[0]);
      l.set(ex, cy - 1, ex < cx ? BONE[4] : HOLLOW);
      l.set(ex + 1, cy - 1, ex < cx ? HOLLOW : BONE[3]);
    }
  });
  if (armour)
    part(p, (l) => {
      // the chamfron: a bronze plate on the brow between the eyes, riveted, the crest through it
      l.rect(cx - 3, cy - 3, 6, 3, (x, y) => (y === cy - 3 ? BRONZE[x < cx ? 4 : 3] : x === cx - 3 ? BRONZE[3] : y === cy - 1 ? BRONZE[1] : BRONZE[2]));
      l.set(cx - 2, cy - 2, BRONZE[4]);
      l.set(cx + 1, cy - 2, BRONZE[4]);
    });
  part(p, (l) => {
    // the snout: a broad pale disc, two big nostrils
    ball(l, cx, cy + 4, 4.8, 3.2, SKIN, 0.16);
    l.rect(cx - 3, cy + 4, 2, 2, HOLLOW);
    l.rect(cx + 1, cy + 4, 2, 2, HOLLOW);
    l.set(cx - 2, cy + 4, SKIN[1]);
    l.set(cx + 2, cy + 4, SKIN[0]);
  });
  part(p, (l) => {
    // the great tusks out of the snout's sides, sweeping out and up past the eyes
    for (const sx of [-1, 1]) {
      const x = (d: number) => (sx < 0 ? cx - d : mx(cx, cx - d));
      tusk(l, x(4.4), cy + 5.6, x(10.4), cy + 5.4, x(9.6), cy - 2.6, 1.6, [0.3], sx < 0 ? BONE : BONE.map((_c, i) => BONE[Math.max(0, i - 1)]));
    }
  });
}

// ---------------------------------------------------------------------------
// the roster

const COAT = HIDE;
const ROBE = SOOT;

const PAINT: Partial<Record<UnitKey, (p: Pix) => void>> = {
  // the Drudge: hunched under his seed sack, Bitterium poking from its mouth, a mending mallet on the other shoulder
  worker: (p) => {
    const cx = 16,
      ey = 15;
    part(p, (l) => {
      ball(l, 6, 15, 5.6, 5.2, HIDE, 0.25);
      l.line(3, 11, 9, 11, STRAP[0]);
    });
    part(p, (l) => {
      crystal(l, 4, 11, 5, 3, -0.6);
      crystal(l, 7, 11, 6, 3, 0.4);
    });
    part(p, (l) => {
      l.line(27, 31, 24, 12, BONE[1]);
      l.line(28, 31, 25, 12, BONE[2]);
      l.rect(22, 8, 6, 4, (x, y) => (y === 8 ? BRONZE[4] : x === 22 ? BRONZE[3] : y === 11 ? BRONZE[1] : BRONZE[2]));
    });
    part(p, (l) => torso(l, cx, 21, 14, COAT));
    part(p, (l) => {
      // the team rag knotted at the throat
      slab(l, [[cx - 6, 21], [cx + 6, 21], [cx + 1, 28], [cx - 1, 28]], TEAM, 0.68, 0.35);
      slab(l, [[cx + 1, 25], [cx + 4, 25], [cx + 4, 31], [cx + 2, 30]], TEAM, 0.45);
      l.line(5, 22, 11, 31, STRAP[2]);
      fist(l, 23, 24);
    });
    face(p, cx, ey, { gear: 'bare', sk: SKIN, tusks: 'full' });
  },
  // the Prophet Ruk: old and broad, white braids over a great team mantle, her staff's bronze claw holding a shard
  oldtusk: (p) => {
    const cx = 14,
      ey = 12;
    part(p, (l) => {
      l.rect(26, 10, 1, 23, BONE[3]);
      l.rect(27, 10, 1, 23, BONE[1]);
      for (let y = 14; y < 32; y += 5) l.rect(26, y, 2, 1, STRAP[2]);
      // the claw: three bronze fingers round the shard
      l.line(23, 3, 25, 10, BRONZE[3]);
      l.line(30, 3, 28, 10, BRONZE[2]);
      l.rect(25, 9, 4, 2, BRONZE[2]);
      l.set(25, 9, BRONZE[4]);
    });
    part(p, (l) => {
      crystal(l, 26.5, 9, 9, 5);
      crystal(l, 24.5, 8, 4, 2, -0.8);
    });
    part(p, (l) => torso(l, cx, 20, 15, ROBE));
    part(p, (l) => {
      mantle(l, cx, 20, 15, 7, 2);
      // a bone clasp at the throat and a string of teeth
      l.rect(cx - 1, 21, 2, 2, BONE[4]);
      l.set(cx, 22, BONE[2]);
      for (let i = -5; i <= 5; i += 2) l.set(cx + i, 26 + (Math.abs(i) < 3 ? 1 : 0) - (Math.abs(i) > 4 ? 1 : 0), BONE[4]);
      // her hand on the staff
      fist(l, 25, 22);
    });
    face(p, cx, ey, { gear: 'braids', sk: SKIN, tusks: 'long' });
  },
  // the Conscript: a bronze bowl helm under a bristle crest, pauldrons, the team cape and tabard, cleaver up, shield to the fore
  melee: (p) => {
    const cx = 15,
      ey = 13;
    part(p, (l) => {
      l.line(5, 31, 4, 16, STRAP[3]);
      // the cleaver: a broad blade raised, its edge bright, a hole through its spine
      slab(l, [[1, 9], [5, 2], [8, 4], [8, 16], [2, 16]], BRONZE, 0.6, 0.35);
      l.line(1, 9, 1, 15, BONE[4]);
      l.line(2, 7, 4, 3, BONE[4]);
      l.set(6, 6, HOLLOW);
    });
    part(p, (l) => torso(l, cx, 21, 14, STONE));
    part(p, (l) => {
      tabard(l, cx, 23, 7);
      slab(l, [[cx - 14, 26], [cx - 12, 21], [cx - 6, 21], [cx - 6, 24]], BRONZE, 0.72, 0.4);
      slab(l, [[cx + 6, 24], [cx + 6, 21], [cx + 12, 21], [cx + 14, 26]], BRONZE, 0.42, 0.4);
      for (const x of [cx - 10, cx - 8, cx + 7, cx + 9]) l.set(x, 22, BRONZE[0]);
      fist(l, 3, 16);
    });
    part(p, (l) => {
      // the shield: soot hide on a bronze rim, a boss, the fist daubed in bone
      l.ellipse(27, 27, 5.6, 6.4, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.66 ? (ny < 0 || nx < -0.4 ? BRONZE[4] : BRONZE[2]) : nx < -0.1 ? SOOT[3] : SOOT[2]));
      l.rect(26, 26, 2, 2, BRONZE[4]);
      l.set(27, 27, BRONZE[2]);
      l.set(25, 24, BONE[3]);
      l.set(26, 24, BONE[3]);
      l.set(28, 23, BONE[3]);
    });
    face(p, cx, ey, { gear: 'helm', sk: SKIN, tusks: 'full' });
  },
  // the Rocket Shoulder: cap and green goggles, the tube on his shoulder, its mouth at us with the warhead's bone nose
  ranged: (p) => {
    const cx = 17,
      ey = 13;
    part(p, (l) => torso(l, cx, 21, 14, COAT));
    // (the wolf pelt, as on the field; his side is the band on the tube)
    part(p, (l) => mantle(l, cx, 21, 14, 5, 3, FUR));
    face(p, cx, ey, { gear: 'cap', sk: SKIN, tusks: 'full' });
    part(p, (l) => {
      // the tube, foreshortened: its band and the bell mouth
      l.ellipse(6, 19, 5.4, 5.4, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.38 ? HOLLOW : ny < -0.2 || nx < -0.4 ? BRONZE[4] : nx > 0.4 ? BRONZE[1] : BRONZE[3]));
      ball(l, 6.5, 19.5, 2, 2, BONE, 0.15);
      l.set(6, 19, BONE[4]);
    });
    part(p, (l) => {
      l.rect(9, 25, 4, 7, BRONZE[2]);
      l.line(9, 25, 9, 31, BRONZE[4]);
      l.rect(9, 27, 4, 3, (x) => TEAM[x === 9 ? 4 : x === 12 ? 2 : 3]);
      fist(l, 11, 25);
    });
  },
  // the Blackened Hand: a deep hood, a bone mask, the dipped hand raised and flaring, a censer swinging on her staff
  caster: (p) => {
    const cx = 15,
      ey = 12;
    part(p, (l) => {
      column(l, 26.5, 4, 33, 0.8, BONE, 0);
      l.line(26, 4, 29, 4, BONE[2]);
      l.set(29, 5, STRAP[2]);
    });
    part(p, (l) => {
      ball(l, 29, 9, 2.6, 2.4, BRONZE, 0.05);
      l.set(28, 9, BITTER[4]);
      l.set(30, 9, BITTER[3]);
      l.set(29, 10, BITTER[2]);
    });
    part(p, (l) => {
      for (const [x, y] of [[28, 5], [30, 3], [29, 1], [31, 0]] as const) l.set(x, y, GREY[1]);
    }, null);
    part(p, (l) => torso(l, cx, 21, 13, ROBE));
    part(p, (l) => tabard(l, cx, 22, 7));
    face(p, cx, ey, { gear: 'hood', sk: SKIN, tusks: 'full' });
    part(p, (l) => {
      // the blackened hand, open, and the green fire in its palm
      l.line(3, 31, 4, 22, SOOT[2]);
      l.line(4, 31, 5, 22, SOOT[3]);
      l.rect(3, 18, 4, 4, SOOT[0]);
      for (const x of [3, 4, 5, 6]) l.set(x, 17 - (x & 1), SOOT[1]);
    });
    part(p, (l) => {
      crystal(l, 5, 16, 5, 3, 0.3);
      l.set(2, 13, BITTER[3]);
      l.set(7, 11, BITTER[2]);
    }, null);
  },
  // the Sabotusk: cap and goggles, a team scarf, the keg hugged to his chest, its fuse lit
  sapper: (p) => {
    const cx = 16,
      ey = 13;
    part(p, (l) => torso(l, cx, 21, 13, COAT));
    part(p, (l) => {
      slab(l, [[cx - 7, 20], [cx + 7, 20], [cx + 6, 23], [cx - 6, 23]], TEAM, 0.7, 0.2);
      slab(l, [[cx + 3, 22], [cx + 6, 22], [cx + 8, 28], [cx + 5, 28]], TEAM, 0.5);
    });
    face(p, cx, ey, { gear: 'cap', sk: SKIN, tusks: 'full' });
    part(p, (l) => keg(l, cx - 5, 24, 10, 8));
    part(p, (l) => {
      fist(l, cx - 8, 26);
      fist(l, cx + 5, 26);
    });
    part(p, (l) => {
      l.line(cx + 3, 23, cx + 6, 20, STRAP[2]);
      l.set(cx + 7, 19, FIRE[3]);
      l.set(cx + 8, 18, FIRE[2]);
      l.set(cx + 6, 18, FIRE[1]);
      l.set(cx + 8, 20, FIRE[1]);
    }, null);
  },
  // the Borrowed Dead: grave-grey, Kesk's coin on the brow, eyes lit, tusks broken, a rag of the team on one shoulder
  borrowed: (p) => {
    const cx = 15,
      ey = 13;
    part(p, (l) => torso(l, cx, 21, 13, SOOT));
    part(p, (l) => {
      slab(l, [[cx - 12, 23], [cx - 3, 21], [cx - 4, 31], [cx - 7, 28], [cx - 10, 31]], TEAM, 0.55, 0.3);
      // the coat torn open: ribs of grey
      for (let y = 24; y < 31; y += 2) l.line(cx + 1, y, cx + 4, y, DEAD[3]);
      l.line(cx, 22, cx, 31, HOLLOW);
    });
    face(p, cx, ey, { gear: 'dead', sk: DEAD, tusks: 'stub', eye: BITTER[3] });
    part(p, (l) => {
      // a hand reaching up, claws out
      l.line(28, 31, 26, 24, DEAD[2]);
      l.line(29, 31, 27, 24, DEAD[1]);
      l.rect(25, 21, 3, 3, DEAD[2]);
      for (const x of [25, 26, 27]) l.set(x, 20 - (x === 26 ? 1 : 0), DEAD[3]);
    });
  },
  // the Tusk Rider: a Conscript up top with his glaive, the war boar's armoured head under him
  cavalry: (p) => {
    const cx = 16,
      ey = 7;
    part(p, (l) => {
      l.line(3, 31, 3, 6, STRAP[3]);
      l.rect(2, 7, 3, 1, BRONZE[3]);
    });
    part(p, (l) => crystal(l, 3, 7, 7, 4));
    part(p, (l) => torso(l, cx, 14, 10, SOOT));
    part(p, (l) => {
      tabard(l, cx, 15, 6);
      for (const sx of [-1, 1]) slab(l, [[cx + sx * 10, 18], [cx + sx * 9, 14], [cx + sx * 5, 14], [cx + sx * 5, 16]], BRONZE, sx < 0 ? 0.72 : 0.42, 0.4);
      fist(l, 2, 16);
    });
    face(p, cx, ey, { gear: 'helm', sk: SKIN, tusks: 'full' });
    // the team hide over the boar's shoulders, his seat
    part(p, (l) => slab(l, [[0, 17], [32, 17], [32, 32], [0, 32]], TEAM, 0.5, 0.4));
    boarHead(p, cx, 25, true);
  },
  // the Hogtillery: the gun's bronze mouth at us, the gunner in green goggles behind its sight, the cradle hung with team hide
  siege: (p) => {
    const cx = 21,
      ey = 10;
    part(p, (l) => torso(l, cx, 18, 10, COAT));
    face(p, cx, ey, { gear: 'cap', sk: SKIN, tusks: 'full' });
    part(p, (l) => {
      // the cradle's timber and its team hide
      l.rect(0, 25, 32, 2, (x) => (x < 10 ? STRAP[3] : STRAP[2]));
      slab(l, [[1, 27], [31, 27], [30, 32], [2, 32]], TEAM, 0.6, 0.3);
      for (let x = 4; x < 30; x += 6) l.set(x, 29, BONE[3]);
    });
    part(p, (l) => {
      // the barrel, foreshortened to its muzzle ring and a lit green breech band
      l.ellipse(11, 19, 8, 7.6, (_x, _y, nx, ny) => {
        const d = nx * nx + ny * ny;
        return d < 0.3 ? HOLLOW : d < 0.5 ? BRONZE[1] : ny < -0.25 || nx < -0.5 ? BRONZE[4] : nx > 0.5 || ny > 0.6 ? BRONZE[1] : BRONZE[3];
      });
      for (const [x, y] of [[11, 11], [4, 19], [18, 19], [11, 26]] as const) l.set(x, y, BRONZE[0]);
    });
    part(p, (l) => {
      // the sight on the barrel's crown, its lamp Bitterium-lit
      l.rect(9, 9, 4, 3, BRONZE[2]);
      l.set(9, 9, BRONZE[4]);
      l.rect(10, 10, 2, 1, BITTER[3]);
      l.set(10, 10, BITTER[4]);
    });
  },
  // the Mammoth Tusker: the beast's head, wool to the cheeks, four bronze-banded tusks, team drapes, the howdah's
  // spiked rim and its twin Bitterium tubes over the brow
  tusker: (p) => {
    const cx = 16;
    part(p, (l) => {
      slab(l, [[0, 8], [7, 7], [7, 24], [3, 22], [0, 25]], TEAM, 0.6, 0.35);
      slab(l, [[25, 7], [32, 8], [32, 25], [29, 22], [25, 24]], TEAM, 0.4, 0.35);
      l.rect(2, 13, 2, 2, BONE[3]);
      l.set(3, 14, BONE[1]);
    });
    part(p, (l) => {
      // the howdah's rim on the crown of the head, spiked, its twin tubes up at the corners, mouths lit
      for (const [x0, x1] of [[6, 9], [26, 23]] as const) {
        const d = x0 < x1 ? 1 : -1;
        l.line(x0, 0, x1, 5, BRONZE[3]);
        l.line(x0 + d, 0, x1 + d, 5, BRONZE[2]);
        l.set(x0, 0, BITTER[4]);
        l.set(x0 + d, 0, BITTER[3]);
      }
      l.rect(8, 3, 16, 3, (x, y) => (y === 3 ? BRONZE[4] : y === 5 ? BRONZE[1] : x < 12 ? BRONZE[3] : BRONZE[2]));
      for (let x = 9; x < 24; x += 3) l.set(x, 2, BONE[4]);
    });
    part(p, (l) => {
      // small woolly ears behind the head
      for (const sx of [-1, 1]) slab(l, [[cx + sx * 8, 9], [cx + sx * 13, 12], [cx + sx * 12, 19], [cx + sx * 8, 18]], HIDE, sx < 0 ? 0.55 : 0.3);
    });
    part(p, (l) => {
      // the great tusks sweep down and out from behind the trunk and curl up
      for (const sx of [-1, 1]) {
        const x = (d: number) => (sx < 0 ? cx - d : mx(cx, cx - d));
        tusk(l, x(2.4), 21, x(14), 34, x(13.4), 14, 1.9, [0.3, 0.55], sx < 0 ? BONE : BONE.map((_c, i) => BONE[Math.max(0, i - 1)]));
      }
    });
    part(p, (l) => {
      // the high domed head, wool in long strands
      ball(l, cx, 13, 9.6, 9.6, HIDE, 0.18);
      for (let x = cx - 8; x < cx + 8; x++) for (let y = 9; y < 22; y++) if (l.has(x, y) && hash2(x, y >> 2, 4) < 0.2) l.set(x, y, HIDE[1]);
      for (const ex of [cx - 7, cx + 5]) {
        l.set(ex, 13, HIDE[0]);
        l.set(ex + 1, 13, HIDE[0]);
        l.set(ex, 14, ex < cx ? BONE[3] : HOLLOW);
        l.set(ex + 1, 14, ex < cx ? HOLLOW : BONE[2]);
      }
    });
    part(p, (l) => column(l, cx, 17, 33, (t) => 3.4 - t * 1.2, HIDE, 0.25));
    part(p, (l) => {
      for (let y = 19; y < 32; y += 3) l.line(cx - 2, y, cx + 1, y, HIDE[1]);
    }, null);
  },
  // the Porca: a war-sow's face under a team hide cap, her bronze fan pods spinning green, a rocket rack slung below
  air: (p) => {
    const cx = 16;
    part(p, (l) => {
      for (const s of [-1, 1]) l.line(s < 0 ? 6 : 25, 11, s < 0 ? 10 : 21, 16, BRONZE[2]);
    });
    for (const px of [5.5, 26.5])
      part(p, (l) => {
        l.ellipse(px, 8, 5, 5, (x, y, nx, ny) => {
          const d = nx * nx + ny * ny;
          if (d > 0.55) return ny < -0.2 || nx < -0.5 ? BRONZE[4] : BRONZE[2];
          // the blades blurred into a disc, the core lit
          return d < 0.12 ? BITTER[4] : (x + y) % 3 === 0 ? BITTER[1] : BITTER[2];
        });
      });
    part(p, (l) => {
      for (const s of [-1, 1]) slab(l, [[cx + s * 4, 12], [cx + s * 10, 10], [cx + s * 8, 17]], SKIN, s < 0 ? 0.6 : 0.4);
      ball(l, cx, 19, 8.6, 7.6, SKIN, 0.16);
    });
    part(p, (l) => {
      ball(l, cx, 14, 8, 4.6, TEAM, 0.1, (_x, y) => y > 15);
      for (let x = cx - 7; x < cx + 8; x += 3) l.set(x, 15, STRAP[1]);
    });
    part(p, (l) => {
      // small eyes under the cap's shadow, a glint in each
      for (const ex of [cx - 6, cx + 4]) {
        l.set(ex, 17, SKIN[0]);
        l.set(ex + 1, 17, SKIN[0]);
        l.set(ex, 18, ex < cx ? BONE[4] : HOLLOW);
        l.set(ex + 1, 18, ex < cx ? HOLLOW : BONE[3]);
      }
      // the snout, a broad disc a step paler, and her little tusks
      ball(l, cx, 23, 4.6, 3.2, SKIN, 0.3);
      l.rect(cx - 3, 23, 2, 2, HOLLOW);
      l.rect(cx + 1, 23, 2, 2, HOLLOW);
      for (const s of [-1, 1]) {
        const x = s < 0 ? cx - 6 : cx + 5;
        l.set(x, 25, BONE[s < 0 ? 4 : 3]);
        l.set(x, 24, BONE[s < 0 ? 4 : 2]);
        l.set(x + (s < 0 ? -1 : 1), 23, BONE[s < 0 ? 3 : 2]);
      }
      l.line(cx - 3, 27, cx + 2, 27, SKIN[0]);
    });
    part(p, (l) => {
      // the belly plate and the rack of rockets under it, green-nosed
      l.rect(7, 28, 18, 2, (x, y) => (y === 28 ? BRONZE[4] : x < 12 ? BRONZE[3] : BRONZE[2]));
      for (let x = 8; x < 25; x += 3) {
        l.set(x, 30, BRONZE[1]);
        l.set(x, 31, BITTER[3]);
      }
    });
  },
  // the Recon Bladder: the spotter in his basket with the spyglass to one goggle, the stitched bladder over him
  scout: (p) => {
    const cx = 15,
      ey = 17;
    part(p, (l) => {
      ball(l, 16, -6, 18, 12, BONE, 0.05);
      // the team hide stitched over its belly, and veins
      slab(l, [[11, 0], [21, 0], [20, 5], [12, 5]], TEAM, 0.62, 0.2);
      for (let x = 11; x < 21; x += 2) l.set(x, 5, STRAP[1]);
      l.line(4, 1, 7, 4, BONE[1]);
      l.line(26, 2, 24, 4, BONE[0]);
    });
    part(p, (l) => {
      l.line(5, 5, 3, 25, STRAP[1]);
      l.line(27, 5, 29, 25, STRAP[1]);
    }, null);
    part(p, (l) => torso(l, cx, 25, 11, COAT));
    face(p, cx, ey, { gear: 'cap', sk: SKIN, tusks: 'full' });
    part(p, (l) => {
      // the spyglass up to his left eye, foreshortened at us: its tube down to his fist, the lens Bitterium-ground
      l.rect(cx + 3, ey + 2, 3, 4, (x) => (x === cx + 3 ? BRONZE[4] : BRONZE[2]));
      fist(l, cx + 3, ey + 5);
      l.ellipse(cx + 3, ey, 3.2, 3.2, (_x, _y, nx, ny) => {
        const d = nx * nx + ny * ny;
        return d < 0.35 ? (ny < -0.1 && nx < 0.2 ? BITTER[4] : BITTER[2]) : ny < -0.2 || nx < -0.4 ? BRONZE[4] : BRONZE[2];
      });
    });
    part(p, (l) => {
      // the basket's rim
      l.rect(0, 27, 32, 5, (x, y) => (y === 27 ? STRAP[3] : (x + (y >> 1)) % 4 === 0 ? STRAP[0] : STRAP[2]));
      l.rect(0, 29, 32, 1, BRONZE[2]);
    });
  },
  // the Hogvester: the boar in harness, its sledge's crib of Bitterium heaped up behind its head
  hogvester: (p) => {
    part(p, (l) => {
      l.rect(3, 9, 26, 6, (x, y) => (y === 9 ? GREY[4] : x < 8 ? GREY[3] : y > 12 ? GREY[1] : GREY[2]));
      for (let x = 5; x < 28; x += 4) l.set(x, 11, GREY[0]);
    });
    part(p, (l) => {
      for (const [x, h, w, lean] of [[6, 6, 4, -0.8], [10, 9, 4, -0.3], [14, 11, 5, 0], [19, 8, 4, 0.4], [23, 7, 4, 0.8], [26, 5, 3, 1]] as const) crystal(l, x, 9, h, w, lean);
    });
    part(p, (l) => {
      slab(l, [[0, 17], [8, 16], [8, 32], [0, 32]], TEAM, 0.6, 0.3);
      slab(l, [[24, 16], [32, 17], [32, 32], [24, 32]], TEAM, 0.42, 0.3);
    });
    boarHead(p, 16, 22, false);
  },
};

const cache = new Map<UnitKey, Pix[] | null>();

/** The breath: everything a pixel up, the foot row held so the bust stays seated. */
function breathe(p: Pix): Pix {
  const q = new Pix(S, S);
  q.px.set(p.px.subarray(S));
  q.px.set(p.px.subarray((S - 1) * S), (S - 1) * S);
  return q;
}

/** Rest and a breath for a unit, or null where it has no bust of its own. */
export function gnashBust(key: UnitKey): Pix[] | null {
  let out = cache.get(key);
  if (out !== undefined) return out;
  const paint = PAINT[key];
  out = null;
  if (paint) {
    const p = new Pix(S, S);
    paint(p);
    out = [p, breathe(p)];
  }
  cache.set(key, out);
  return out;
}
