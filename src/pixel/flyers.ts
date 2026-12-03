/**
 * The air units, drawn procedurally: a winged mount with a rider, wings spread and beating through
 * the walk frames (the art pack's dragons read as lumps with folded wings at this size). One body
 * plan, told apart by wing, head and tail: the Lionguard's grey hawk (splayed primaries, a hooked
 * beak, a fanned tail), the Tuskborn's drake (scalloped bat wings, a long horned neck, a barbed tail),
 * the Night Elms' Hippogriff (no rider: an eagle's head and talons on a grey horse's body, hooves and a horse's
 * tail, see hippoSide()), the Wellwrought's Kite Engine (a canvas diamond on bronze spars, see kite()), and the Rimebound's Rime
 * Wraith (a frost spirit, see wraith()).
 *
 * Drawn on a 32px cell like the other mounts, ink-outlined, then shrunk to three-quarters with the
 * rest (mwUnits.ts). Team colour is the saddle cloth, the rider's plume and a patch on the wing.
 */
import type { Faction } from '../core/defs';
import { Pix } from './Pix';
import { R } from './doll';
import { buckle, flipX, teamed, tint } from './mw';
import { FRAMES, type MWFrames } from './mwUnits';

const C = 32;
/** Padding round the 32px drawing (tails, jaws and wingtips ran off its edges and lost their outline). */
const PAD = 2; // (36 px: the shrink to three-quarters wants a multiple of four)
/**
 * The 36px cell drawn `k` times finer: every shape is rasterised at the larger size, so a flyer shown bigger
 * than the infantry keeps one-pixel lines and even pixels (a nearest-neighbour stretch by 1.4 doubled every
 * third row and column, and a blind review counted the stutter as pixel errors). Coordinates stay the 32px
 * drawing's; a lone set() covers the cell's footprint, one or two pixels.
 */
class Fine extends Pix {
  private raw = 0;
  constructor(readonly k: number) {
    super(Math.round((C + PAD * 2) * k), Math.round((C + PAD * 2) * k));
  }
  /** A drawing coordinate's canvas position. */
  private at(v: number) {
    return (v + PAD) * this.k;
  }
  private inRaw(f: () => void) {
    this.raw++;
    f();
    this.raw--;
  }
  private back<T extends unknown[]>(c: number | ((x: number, y: number, ...r: T) => number | null)) {
    const k = this.k;
    return typeof c === 'number' ? c : (x: number, y: number, ...r: T) => c(Math.floor(x / k) - PAD, Math.floor(y / k) - PAD, ...r);
  }
  override set(x: number, y: number, c: number) {
    if (this.raw) return super.set(x, y, c);
    const X = (x | 0) + PAD,
      Y = (y | 0) + PAD,
      k = this.k;
    this.inRaw(() => {
      for (let j = Math.round(Y * k); j < Math.round((Y + 1) * k); j++) for (let i = Math.round(X * k); i < Math.round((X + 1) * k); i++) super.set(i, j, c);
    });
  }
  override rect(x: number, y: number, w: number, h: number, c: number | ((x: number, y: number) => number | null)) {
    if (this.raw) return super.rect(x, y, w, h, c);
    const x0 = Math.round(this.at(x | 0)),
      y0 = Math.round(this.at(y | 0));
    this.inRaw(() => super.rect(x0, y0, Math.round(this.at((x + w) | 0)) - x0, Math.round(this.at((y + h) | 0)) - y0, this.back(c)));
  }
  override line(x0: number, y0: number, x1: number, y1: number, c: number) {
    if (this.raw) return super.line(x0, y0, x1, y1, c);
    const q = (v: number) => Math.floor(this.at(Math.round(v) + 0.5));
    this.inRaw(() => super.line(q(x0), q(y0), q(x1), q(y1), c));
  }
  override ellipse(cx: number, cy: number, rx: number, ry: number, c: number | ((x: number, y: number, nx: number, ny: number) => number | null)) {
    if (this.raw) return super.ellipse(cx, cy, rx, ry, c);
    this.inRaw(() => super.ellipse(this.at(cx), this.at(cy), rx * this.k, ry * this.k, this.back(c)));
  }
  override poly(pts: [number, number][], c: number | ((x: number, y: number) => number | null)) {
    if (this.raw) return super.poly(pts, c);
    this.inRaw(() => super.poly(pts.map(([x, y]) => [this.at(x), this.at(y)]), this.back(c)));
  }
  override outline(c?: number, soft?: number) {
    this.inRaw(() => super.outline(c, soft));
  }
}
/** The fineness flyerFrames is drawing at (the painters below take it from here rather than each a parameter). */
let FINE = 1;
const canvas = (): Pix => new Fine(FINE);
const INK = 0x171717;
type Kind = { body: number[]; wing: number[]; head: number[]; beak: number[]; belly: number[]; edge?: number; style?: 'feather' | 'leather' | 'moth' | 'kite' | 'griffin' | 'wraith' };
// warm ramps stay under the red→team swap's test (r ≤ 1.45 g), so no feather turns team colour
const KIND: Partial<Record<Faction, Kind>> = {
  // (a tawny belly: grey on grey, the hawk vanished over the hall's stone)
  // (the wings a step lighter: dark, the Skyhawk sank into the woods it flies over)
  crown: { body: [0x3a3428, 0x5a5040, 0x7e7258, 0xa09474], wing: [0x4a4436, 0x6a6250, 0x8a8068, 0xaaa084], head: R.bone, beak: [0x6a5424, 0x9a7c34], belly: [0x8a6a40, 0xa88450], style: 'feather' },
  // the Ember Drake's membranes rust-brown over a belly glowing amber like banked coals (all hide-brown, it
  // was a brown smear over the pines; any redder and the team-0 swap turns it cyan as team paint)
  horn: { body: [0x3a2a1c, 0x54402c, 0x6e563c, 0x8a6e4e], wing: [0x2e1c14, 0x4e2c1c, 0x6e4c2c, 0x8e6438], head: [0x3a2a1c, 0x54402c, 0x6e563c, 0x8a6e4e], beak: R.bone, belly: [0xb07a34, 0xd89a44], edge: 0xd89a44, style: 'leather' },
  // the Hippogriff: a dappled grey horse under tawny-brown eagle's wings, a pale eagle's head and an amber beak
  // (grey body, brown wings, white head: the Skyhawk is the other way round, brown under grey with a rider)
  wild: { style: 'griffin', body: [0x4a4a46, 0x6c6a64, 0x8e8c84, 0xb0ada2], wing: [0x3a3026, 0x5e4e3a, 0x857056, 0xb0a084], head: R.bone, beak: [0x6a5424, 0x9a7c34], belly: [0xa29c8c, 0xc0baa8] },
  // the Wellwrought's Kite Engine: limestone-cream canvas on bronze spars (body), a wrought pilot slung beneath
  well: { style: 'kite', body: [0x4a3420, 0x6e4e2c, 0x94703c, 0xb8925a], wing: [0x5e5848, 0x7e7662, 0x9e957c, 0xbab094], head: [0x4a3420, 0x6e4e2c, 0x94703c, 0xb8925a], beak: R.bone, belly: [0x948a72, 0xb8ad90] },
  // the Free Companies' Hired Drake: a dun-grey drake on a bat's wing, its saddle patched with the cloth of
  // every side it has flown for (PATCHES)
  // a slate-blue hired beast over darker wings (in one grey-brown, body and wings were a muddy tangle, and
  // every other people's flyer is tan, rust, green or violet)
  coin: { style: 'leather', body: [0x343c44, 0x4e5862, 0x6c7884, 0x8c98a4], wing: [0x22262c, 0x343a42, 0x4a525c, 0x646e78], head: [0x343c44, 0x4e5862, 0x6c7884, 0x8c98a4], beak: R.bone, belly: [0x9ca4ac, 0xbcc2c8] },
  // the Rimebound's frost drake: bone-grey hide, frost-violet wings (low saturation, past the team hues)
  // the Rime Wraith: no mount, a frost spirit (see wraith()): bone-white robe, frost-violet sleeves, ice talons
  // and icicle crown (head), and a black hollow where the face should be
  rime: { style: 'wraith', body: [0x5e5a66, 0x86828e, 0xaaa6b2, 0xc8c4ce], wing: [0x2c2840, 0x443e60, 0x5e5880, 0x7a74a0], head: [0x8a9aa6, 0xaabac4, 0xc8d6de, 0xe2eef2], beak: R.bone, belly: [0xaaa6b2, 0xc8c4ce] },
};

/** Old sides' cloth on a sellsword drake's saddle, muted (ochre, slate, moss), never a live team's colour. */
const PATCHES = [0x8a7434, 0x56606a, 0x4e5a3a];

/** Wing tip height (relative to the back) for a beat phase 0..3: raised, level, swept down, level. */
// (raised to -9, not -12: at its top the far wing was a 1px stalk for one frame, which read as a twitch)
const BEAT = [-9, -4, 6, -3];

/** Profile wing tips per beat: raised high, still high at the hover, swept down under the belly, rising. */
const PROFILE_FAR: ((cy: number) => [number, number])[] = [(cy) => [12, cy - 15], (cy) => [10, cy - 12], (cy) => [11, cy + 2], (cy) => [10, cy - 10]];
const PROFILE_NEAR: ((cy: number) => [number, number])[] = [(cy) => [9, cy - 14], (cy) => [6, cy - 10], (cy) => [8, cy + 6], (cy) => [6, cy - 8]];

/** A broad wing: shoulder (front root), tip, trailing root; lit leading edge, a dark rib, a pale fringe. */
function wingPoly(p: Pix, root: [number, number], tip: [number, number], back: [number, number], k: Kind, dark = false) {
  const w = dark ? k.wing.map((c) => c) : k.wing;
  // the moth: two pairs of rounded wings, fore and hind, not a pointed blade
  if (k.style === 'moth') {
    const fx = Math.round((root[0] + tip[0]) / 2),
      fy = Math.round((root[1] + tip[1]) / 2);
    const rx = Math.max(3, Math.abs(tip[0] - root[0]) / 2 + 1),
      ry = Math.min(5, Math.max(2.5, Math.abs(tip[1] - root[1]) / 2 + 1.5));
    // the hind pair dark and low, the fore pair lit with a pale eye-spot: two tones, so it is two wings
    p.ellipse(Math.round((root[0] + back[0]) / 2), Math.round((root[1] + back[1]) / 2) + 2, rx * 0.65, ry * 0.75, w[0]);
    p.ellipse(fx, fy, rx, ry, dark ? w[1] : w[2]);
    if (!dark) {
      p.ellipse(fx, fy - 1, rx - 1, ry - 1.5, w[3]);
      p.rect(fx, fy, 2, 2, R.bone[2]);
      p.set(fx, fy, INK);
      p.set(Math.round((root[0] + fx) / 2), Math.round((root[1] + fy) / 2) + 1, R.team[2]);
    }
    return;
  }
  // the drake: a bat's wing, dark membrane between pale finger spars, the trailing edge cut into deep
  // scallops between the finger tips (a straight edge read as the hawk's blade in another colour)
  if (k.style === 'leather') {
    const L = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const out = (q: [number, number], m: number): [number, number] => [root[0] + (q[0] - root[0]) * m, root[1] + (q[1] - root[1]) * m];
    const f2 = out(L(tip, back, 0.4), 1.1),
      f3 = out(L(tip, back, 0.75), 1.05);
    const dip = (a: [number, number], b: [number, number]) => out(L(a, b, 0.5), 0.62);
    const edge: [number, number][] = [root, tip, dip(tip, f2), f2, dip(f2, f3), f3, dip(f3, back), back];
    // (the membrane a shade darker than the spars over it: a shade apart, at play size the ribs vanished and
    // the wing was a slab)
    p.poly(edge.map(([x, y]) => [Math.round(x), Math.round(y)] as [number, number]), dark ? w[0] : w[1]);
    // the leading spar in bone, the fingers a shade of the hide (all in bone they read as bare sticks)
    for (const f of [f2, f3]) p.line(root[0], root[1], Math.round(f[0]), Math.round(f[1]), dark ? w[2] : w[3]);
    // (the Ember Drake's leading spar glows amber from every side, the near wing's only: in bone, side on it was
    // a brown lizard; on every spar and a second glow line besides, a campfire)
    p.line(root[0], root[1], tip[0], tip[1], k.edge && !dark ? k.edge : dark ? w[3] : R.bone[1]);
    // a clawed thumb at the wrist
    if (!dark) p.set(Math.round(L(root, tip, 0.45)[0]), Math.round(L(root, tip, 0.45)[1]) - 1, R.bone[2]);
    // team colour on the membrane by the body
    // (two-thirds of the inner membrane: at half, a flyer carried 4-6% team colour and read as whoever's army
    // was under it)
    if (!dark) p.poly([root, out(L(root, f2, 0.68), 1), out(L(root, f3, 0.68), 1)].map(([x, y]) => [Math.round(x), Math.round(y)] as [number, number]), R.team[1]);
    return;
  }
  // the hawk: a long blade ending in three splayed primaries with gaps between them
  if (k.style === 'feather' || k.style === 'griffin') {
    const dx = Math.sign(tip[0] - root[0]) || 1;
    const mid: [number, number] = [Math.round((tip[0] + back[0]) / 2), Math.round((tip[1] + back[1]) / 2) + (tip[1] < root[1] ? 2 : -2)];
    const hand: [number, number] = [tip[0] - dx * 4, tip[1] + (tip[1] < root[1] ? 2 : 0)];
    p.poly([root, hand, mid, back], dark ? w[0] : w[1]);
    p.line(root[0], root[1], hand[0], hand[1], dark ? w[1] : w[3]);
    p.line(root[0], root[1] + 1, hand[0], hand[1] + 1, dark ? w[0] : w[2]);
    // the primaries: three dark fingers fanning from the hand, a pixel apart
    for (let i = 0; i < 3; i++) p.line(hand[0], hand[1] + i, tip[0] + dx * (i === 0 ? 0 : -i), tip[1] + i * 2, dark ? w[0] : i ? w[0] : w[1]);
    // barred underwing
    if (!dark) for (let t = 0.3; t < 0.8; t += 0.25) p.set(Math.round(root[0] + (mid[0] - root[0]) * t), Math.round(root[1] + (mid[1] - root[1]) * t), w[3]);
    if (!dark) {
      const bx = Math.round(root[0] + (hand[0] - root[0]) * 0.3),
        by = Math.round(root[1] + (hand[1] - root[1]) * 0.3);
      p.line(bx, by + 1, bx + Math.sign(back[0] - root[0]) * 2, by + 3, R.team[2]);
      p.line(bx + 1, by + 1, bx + 1 + Math.sign(back[0] - root[0]) * 2, by + 3, R.team[1]);
      p.line(bx + 2, by, bx + 2 + Math.sign(back[0] - root[0]) * 2, by + 2, R.team[2]);
    }
    return;
  }
  const mid: [number, number] = [Math.round((tip[0] + back[0]) / 2), Math.round((tip[1] + back[1]) / 2) + (tip[1] < root[1] ? 3 : -3)];
  p.poly([root, tip, mid, back], dark ? w[0] : w[1]);
  // a doubled leading edge, so a wing seen level is still 2px thick (at 1px it flickered to nothing)
  p.line(root[0], root[1], tip[0], tip[1], dark ? w[1] : w[3]);
  p.line(root[0], root[1] + 1, tip[0], tip[1] + 1, dark ? w[0] : w[2]);
  p.line(root[0], root[1], mid[0], mid[1], w[0]);
  p.line(tip[0], tip[1], mid[0], mid[1], dark ? w[1] : w[2]);
  // a team band across the inner wing: the side reads from above, not just from the rider's plume
  if (!dark) {
    const bx = Math.round(root[0] + (tip[0] - root[0]) * 0.35),
      by = Math.round(root[1] + (tip[1] - root[1]) * 0.35);
    p.line(bx, by, bx + Math.sign(back[0] - root[0]) * 2, by + 2, R.team[2]);
    p.line(bx + 1, by, bx + 1 + Math.sign(back[0] - root[0]) * 2, by + 2, R.team[1]);
  }
}

/** Profile, facing right. */
function side(k: Kind, f: Faction, beat: number, lunge: number): Pix {
  const p = canvas();
  const cy = 18;
  // far wing first, a shade darker
  // the moth side on holds its two pairs up in a V over the back (spread level, it read as a brown lump)
  const moth = k.style === 'moth';
  const mb = [-2, 0, 2, 0][beat];
  const mothWing = (near: boolean) => {
    const m = (pts: [number, number][]): [number, number][] => pts.map(([x, y]) => [near ? x : 32 - x, y < cy - 4 ? y + mb : y]);
    p.poly(m([[14, cy - 1], [8, cy - 6], [4, cy - 3], [9, cy + 1]]), k.wing[0]);
    p.poly(m([[15, cy - 2], [12, cy - 13], [8, cy - 15], [4, cy - 12], [8, cy - 5]]), k.wing[near ? 2 : 1]);
    if (!near) return;
    p.poly(m([[13, cy - 4], [11, cy - 12], [8, cy - 13], [6, cy - 11], [9, cy - 6]]), k.wing[3]);
    p.rect(8, cy - 11 + mb, 2, 2, R.bone[2]);
    p.set(8, cy - 11 + mb, INK);
    p.set(12, cy - 5, R.team[2]);
  };
  if (moth) mothWing(false);
  // side on, the wings rise over the back through the beat, the far one a little ahead and higher (swept
  // back along the body, a drake in profile read as a wingless lizard or a fish)
  // (rooted a pixel deeper in the shoulder: at 17 the drake's far wing came loose from its body side-on)
  else wingPoly(p, [16, cy - 1], PROFILE_FAR[beat](cy), [12, cy + 1], k, true);
  // tail: the hawk's fan, the drake's long barbed lash, the moth's stub of abdomen
  if (k.style === 'feather') {
    for (let i = 0; i < 3; i++) p.line(9, cy + 1, 2, cy - 1 + i * 2, k.wing[2 - (i & 1)]);
  } else if (k.style === 'moth') {
    p.ellipse(8, cy + 1, 3, 1.8, k.body[1]);
  } else {
    p.line(9, cy, 4, cy + 2, k.body[1]);
    p.line(9, cy + 1, 4, cy + 3, k.body[0]);
    p.line(4, cy + 2, 1, cy + 1, k.body[1]);
    // the drake's barb in bone
    p.poly([[0, cy - 1], [3, cy + 1], [0, cy + 3]], R.bone[1]);
  }
  // body: lit back, pale belly
  p.ellipse(15, cy, k.style === 'feather' ? 6 : 7, 4, k.body[2]);
  p.ellipse(15, cy - 2, 6, 1.6, k.body[3]);
  p.ellipse(15, cy + 2.5, 5, 1.3, k.belly[0]);
  if (k.style === 'feather') for (let x = 12; x <= 18; x += 2) p.set(x, cy + 2, k.belly[1]); // barred breast
  // tucked legs (talons on the hawk)
  p.rect(13, cy + 3, 1, 2, k.body[0]);
  p.rect(17, cy + 3, 1, 2, k.body[0]);
  if (k.style === 'feather') p.set(18, cy + 5, k.beak[1]);
  // the head, lunging forward on the strike: the hawk's sits on the shoulders, the drake's rides a long
  // raised neck, the moth's is a round knob under feathered antennae
  if (k.style === 'feather') {
    const hx = 23 + lunge,
      hy = cy - 3 + Math.round(lunge / 2);
    p.rect(19, cy - 3, hx - 19, 4, k.body[2]);
    p.ellipse(hx, hy, 2.5, 2.2, k.head[2]);
    p.set(hx - 1, hy - 1, k.head[3]);
    p.set(hx + 1, hy - 1, INK);
    // a hooked amber beak
    p.rect(hx + 2, hy - 1, 2, 2, k.beak[1]);
    p.set(hx + 4, hy, k.beak[1]);
    p.set(hx + 4, hy + 1, k.beak[0]);
  } else if (k.style === 'moth') {
    const hx = 22 + lunge,
      hy = cy - 1;
    p.ellipse(hx, hy, 2, 2, k.head[2]);
    p.set(hx + 1, hy - 1, INK);
    // (pale, so they read against the far wing behind them)
    p.line(hx, hy - 2, hx + 3, hy - 6, R.bone[1]);
    p.line(hx + 1, hy - 2, hx + 5, hy - 5, R.bone[0]);
  } else {
    const hx = 28 + lunge,
      hy = cy - 7 + Math.round(lunge / 2);
    p.line(20, cy - 1, 24, cy - 5, k.body[2]);
    p.line(20, cy, 25, cy - 4, k.body[1]);
    p.line(24, cy - 5, hx - 2, hy, k.body[2]);
    p.line(25, cy - 4, hx - 2, hy + 1, k.body[1]);
    // (a neck pixel bridging into the head, and the head a touch wider: the shrink took a column between
    // them and, facing east, the head flew loose ahead of the drake)
    p.rect(hx - 3, hy, 2, 2, k.body[2]);
    p.ellipse(hx, hy, 3, 1.9, k.head[2]);
    p.set(hx - 1, hy - 1, k.head[3]);
    p.set(hx, hy - 1, INK);
    p.rect(hx + 2, hy, 2, 2, k.head[1]);
    p.set(hx + 3, hy + 1, k.beak[1]);
    p.line(hx - 1, hy - 2, hx - 4, hy - 4, R.bone[1]); // horns swept back from the brow
  }
  // the rider: a team saddle cloth and a small dark helm with a team plume (a tall pale helm was the
  // brightest thing on the sprite and read as a spike, not a rider)
  p.rect(13, cy - 4, 5, 2, R.team[2]);
  p.rect(13, cy - 4, 5, 1, R.team[3]);
  p.rect(14, cy - 7, 3, 3, R.steel[1]);
  p.set(14, cy - 7, R.steel[3]);
  p.set(15, cy - 8, R.team[2]);
  // near wing over the body
  if (moth) mothWing(true);
  else wingPoly(p, [18, cy - 2], PROFILE_NEAR[beat](cy), [12, cy], k);
  // the sellsword's kit: a bedroll behind the saddle, a crossbow slung across him, saddlebags hanging under
  // the belly
  if (f === 'coin') {
    p.rect(10, cy - 5, 3, 2, R.cloth[2]);
    p.set(10, cy - 5, R.cloth[3]);
    p.line(13, cy - 9, 18, cy - 5, R.wood[2]);
    p.line(15, cy - 8, 17, cy - 9, R.steel[2]);
    p.rect(12, cy + 3, 3, 3, R.leather[1]);
    p.rect(16, cy + 3, 2, 3, R.leather[2]);
    // (the old sides' cloth patched onto the bedroll: on a pole of pennants, behind wings risen over the back,
    // the hired drake was a grey muddle round a post)
    PATCHES.forEach((c, i) => p.set(10 + i, cy - 5 + (i & 1), c));
  }
  p.outline(INK);
  return p;
}

/** Head-on (down) or from behind (up): wings spread either side, beating. */
function front(k: Kind, f: Faction, beat: number, back: boolean): Pix {
  const p = canvas();
  const cy = 18,
    cx = 16;
  const t = BEAT[beat];
  // tips raised (a dihedral) and the span short of the cell, so a flight in line leaves gaps between wings
  // (the drake's trailing root sits far out and low, so the membrane has depth to scallop)
  const lea = k.style === 'leather';
  for (const s of [-1, 1]) wingPoly(p, [cx + s * 3, cy - 1], [cx + s * 13, cy - 3 + Math.round(t * 0.7)], [cx + s * (lea ? 8 : 5), cy + (lea ? 6 : 3)], k);
  p.ellipse(cx, cy + 1, 4, 4.5, k.body[2]);
  p.ellipse(cx - 1, cy - 1, 2.5, 2.5, k.body[3]);
  // from behind, the tail; head-on, the head comes toward the camera, so it sits below the body
  if (back) {
    // a fanned tail of five split feathers (a solid wedge read as a goblet's stem)
    if (k.style === 'feather') for (let i = -2; i <= 2; i++) p.line(cx, cy + 4, cx + i * 2, cy + 9 - Math.abs(i), k.wing[2 + (i & 1)]);
    else if (k.style === 'moth') p.ellipse(cx, cy + 6, 1.5, 2.5, k.body[1]); // the short abdomen
    else {
      p.line(cx, cy + 5, cx, cy + 9, k.body[1]); // a long tail with a barb
      p.poly([[cx - 2, cy + 9], [cx + 3, cy + 9], [cx, cy + 12]], R.bone[1]);
    }
  } else if (k.style === 'feather') {
    p.ellipse(cx, cy + 5, 2.5, 2, k.head[2]);
    p.set(cx - 1, cy + 4, INK);
    p.set(cx + 1, cy + 4, INK);
    p.rect(cx - 1, cy + 6, 2, 2, k.beak[1]); // a hooked amber beak
    p.set(cx, cy + 8, k.beak[0]);
    for (let x = cx - 2; x <= cx + 2; x += 2) p.set(x, cy + 2, k.belly[1]);
  } else if (k.style === 'moth') {
    p.ellipse(cx, cy + 5, 2.5, 2, k.head[2]);
    p.set(cx - 1, cy + 5, INK);
    p.set(cx + 1, cy + 5, INK);
    // feathered antennae splayed forward
    p.line(cx - 1, cy + 6, cx - 4, cy + 9, k.wing[3]);
    p.line(cx + 1, cy + 6, cx + 4, cy + 9, k.wing[3]);
  } else {
    // a long neck reaching forward and a big horned head with a bony snout (a short neck and small head left
    // the drakes a bat's or a moth's outline)
    p.rect(cx - 1, cy + 4, 3, 4, k.body[2]);
    p.ellipse(cx, cy + 9, 3.2, 2.4, k.head[2]);
    p.set(cx - 1, cy + 8, INK);
    p.set(cx + 1, cy + 8, INK);
    p.rect(cx - 1, cy + 11, 3, 2, k.head[1]);
    p.line(cx - 2, cy + 7, cx - 5, cy + 4, R.bone[1]);
    p.line(cx + 2, cy + 7, cx + 5, cy + 4, R.bone[1]);
  }
  // each people's flyer gets one mark of its own outline (head-on, five flyers were one chevron in five tints):
  // the Skyhawk's rider couches a lance upright, the Hired Drake hangs heavy saddlebags
  if (f === 'crown') {
    p.line(cx + 2, cy - (back ? 6 : 5), cx + 4, cy - (back ? 15 : 14), R.bone[2]);
    p.set(cx + 4, cy - (back ? 16 : 15), R.team[2]);
  }
  // rider: a small dark helm over a team chest block
  p.rect(cx - 2, cy + (back ? -2 : 0), 4, 2, R.team[2]);
  if (f === 'coin') {
    PATCHES.forEach((c, i) => p.set(cx - 2 + i * 2, cy + (back ? 0 : 2), c));
    // saddlebags slung either flank, the hired beast's own outline (with the Ember Drake's leather wings and
    // nothing else, the two drakes differed only in colour)
    for (const s of [-1, 1]) {
      p.rect(cx + s * 5 - 2, cy + 2, 4, 6, 0x6a5030);
      p.rect(cx + s * 5 - 2, cy + 2, 4, 1, 0x9a7a44);
      p.set(cx + s * 5 - (s < 0 ? 1 : 0), cy + 4, 0x2a2018);
    }
  }
  p.rect(cx - 1, cy - (back ? 5 : 4), 3, 2, R.team[2]);
  p.rect(cx - 1, cy - (back ? 7 : 6), 3, 2, R.steel[1]);
  p.set(cx - 1, cy - (back ? 7 : 6), R.steel[3]);
  p.set(cx, cy - (back ? 8 : 7), R.team[2]);
  p.outline(INK);
  return p;
}

/** The Hippogriff's horse tail, a grey a step under the dappled coat, and its dark hooves. */
const MANE = [0x4a4642, 0x66625c];
const HOOF = 0x2a2622;

/**
 * The Hippogriff side on, facing right: no rider (a Skyhawk with a different coat was the first draft's
 * risk), so the beast is the silhouette. An eagle's front, a white head on a feathered neck with a hooked
 * amber beak and taloned forelegs tucked under the breast; a horse's back half, a dappled grey barrel, hind
 * legs trailing with dark hooves and a long horse's tail streaming behind. Team colour is the saddle cloth
 * and the bars on the near wing.
 */
function hippoSide(k: Kind, beat: number, lunge: number): Pix {
  const p = canvas();
  const cy = 18;
  wingPoly(p, [16, cy - 1], PROFILE_FAR[beat](cy), [12, cy + 1], k, true);
  // the tail: a horse's, one long grey hank off the rump falling behind, swinging with the beat; the hind legs
  // hanging in the coat's grey, ending in dark hooves. Filled shapes, not lines: drawn fine, side-by-side 1px
  // lines were inked apart into a striped fan that read as an eagle's tail
  const sw = [0, 1, 2, 1][beat];
  p.poly([[8, cy - 2], [4, cy - 2], [1, cy + 3 + sw], [0, cy + 6 + sw], [3, cy + 5 + sw], [5, cy + 1], [8, cy]], MANE[1]);
  p.poly([[4, cy - 1], [1, cy + 4 + sw], [0, cy + 6 + sw], [2, cy + 5 + sw]], MANE[0]);
  p.poly([[9, cy + 1], [11, cy + 1], [10, cy + 6], [8, cy + 6]], k.body[0]);
  p.rect(8, cy + 6, 2, 1, HOOF);
  p.poly([[12, cy + 1], [14, cy + 1], [13, cy + 6], [11, cy + 6]], k.body[1]);
  p.rect(11, cy + 6, 2, 1, HOOF);
  // the barrel: a horse's, longer and deeper than the hawk's, lit along the back, pale under, dappled
  p.ellipse(14, cy, 7.5, 3.6, k.body[2]);
  p.ellipse(13, cy - 2, 6, 1.4, k.body[3]);
  p.ellipse(13, cy + 2.4, 5, 1.2, k.belly[0]);
  for (const [x, y] of [[10, cy], [13, cy + 1], [16, cy - 1]]) p.set(x, y, k.body[3]);
  // the eagle's breast: white feathers from the shoulder forward
  p.ellipse(20, cy, 3, 3.2, k.head[1]);
  p.ellipse(20, cy - 1, 2, 2, k.head[2]);
  // taloned forelegs tucked under the breast, amber claws forward
  p.line(18, cy + 2, 19, cy + 5, k.head[0]);
  p.line(20, cy + 2, 22, cy + 5, k.head[1]);
  p.rect(22, cy + 5, 2, 1, k.beak[1]);
  p.set(20, cy + 6, k.beak[0]);
  // a feathered neck up to the head, lunging forward on the strike
  const hx = 25 + lunge,
    hy = cy - 6 + Math.round(lunge / 2);
  p.line(20, cy - 2, hx - 2, hy + 1, k.head[2]);
  p.line(21, cy - 1, hx - 1, hy + 2, k.head[1]);
  p.line(19, cy - 2, hx - 3, hy, k.head[2]);
  // the head: white, a dark eye under a heavy brow, a crest swept back, and a big hooked beak
  p.ellipse(hx, hy, 2.8, 2.3, k.head[2]);
  p.set(hx - 1, hy - 1, k.head[3]);
  p.set(hx + 1, hy - 1, INK);
  p.set(hx, hy - 2, k.head[1]);
  p.line(hx - 2, hy - 1, hx - 5, hy - 2, k.head[1]);
  p.set(hx - 4, hy - 1, k.head[0]);
  p.rect(hx + 2, hy - 1, 3, 2, k.beak[1]);
  p.set(hx + 5, hy, k.beak[1]);
  p.set(hx + 5, hy + 1, k.beak[0]);
  p.set(hx + 4, hy + 1, k.beak[0]);
  // the saddle cloth: no rider, but a side's beast all the same
  p.rect(11, cy - 4, 6, 2, R.team[2]);
  p.rect(11, cy - 4, 6, 1, R.team[3]);
  p.rect(11, cy - 2, 1, 2, R.team[1]);
  p.rect(16, cy - 2, 1, 2, R.team[1]);
  wingPoly(p, [18, cy - 2], PROFILE_NEAR[beat](cy), [12, cy], k);
  p.outline(INK);
  return p;
}

/** The Hippogriff head-on (the eagle's head and talons under the breast) or from behind (rump, hooves and tail). */
function hippoFront(k: Kind, beat: number, back: boolean): Pix {
  const p = canvas();
  const cy = 18,
    cx = 16;
  const t = BEAT[beat];
  for (const s of [-1, 1]) wingPoly(p, [cx + s * 3, cy - 1], [cx + s * 13, cy - 3 + Math.round(t * 0.7)], [cx + s * 5, cy + 3], k);
  p.ellipse(cx, cy + 1, 4, 4.5, k.body[2]);
  p.ellipse(cx - 1, cy - 1, 2.5, 2.5, k.body[3]);
  if (back) {
    // the saddle cloth over the back, the white head peering over it, and the horse's end toward us
    p.ellipse(cx, cy - 4, 2.3, 2, k.head[2]);
    p.set(cx, cy - 6, k.head[1]);
    p.rect(cx - 3, cy - 2, 6, 2, R.team[2]);
    p.rect(cx - 3, cy - 2, 6, 1, R.team[3]);
    for (const s of [-1, 1]) {
      p.poly([[cx + s * 3 - 1, cy + 4], [cx + s * 3 + 1, cy + 4], [cx + s * 5 + 1, cy + 9], [cx + s * 5 - 1, cy + 9]], k.body[0]);
      p.rect(cx + s * 5 - 1, cy + 9, 2, 1, HOOF);
    }
    const sw = [0, 1, 0, -1][beat];
    p.poly([[cx - 1, cy + 4], [cx + 2, cy + 4], [cx + 2 + sw, cy + 11], [cx - 1 + sw, cy + 11]], MANE[1]);
  } else {
    // the saddle cloth behind, the white breast and head toward us, beak hooked down, talons either side
    p.rect(cx - 3, cy - 3, 6, 2, R.team[2]);
    p.rect(cx - 3, cy - 3, 6, 1, R.team[3]);
    p.ellipse(cx, cy + 2, 3.2, 2.6, k.head[1]);
    for (const s of [-1, 1]) {
      p.line(cx + s * 3, cy + 3, cx + s * 4, cy + 7, k.head[0]);
      p.rect(cx + s * 4 - (s < 0 ? 1 : 0), cy + 8, 2, 1, k.beak[1]);
    }
    p.ellipse(cx, cy + 5, 2.8, 2.4, k.head[2]);
    p.set(cx - 1, cy + 4, INK);
    p.set(cx + 1, cy + 4, INK);
    p.rect(cx - 1, cy + 6, 2, 2, k.beak[1]);
    p.set(cx, cy + 8, k.beak[0]);
  }
  p.outline(INK);
  return p;
}

/**
 * The Kite Engine: a diamond of canvas on two crossed spars, a team ribbon streaming from the tail and
 * the pilot slung under the crossing. Head-on (or from behind) the full diamond; side on, foreshortened
 * and leaning into the wind. The beat ripples the ribbon and lifts the kite a pixel.
 */
function kite(k: Kind, beat: number, view: 'front' | 'side', back: boolean): Pix {
  const p = canvas();
  const lift = [0, -1, 0, 1][beat];
  const side = view === 'side';
  // top, right, bottom, left points of the diamond, and the spar crossing
  const T: [number, number] = side ? [19, 3 + lift] : [16, 2 + lift];
  const Rt: [number, number] = side ? [24, 11 + lift] : [28, 10 + lift];
  const B: [number, number] = side ? [13, 22 + lift] : [16, 22 + lift];
  const L: [number, number] = side ? [9, 10 + lift] : [4, 10 + lift];
  const X: [number, number] = side ? [17, 10 + lift] : [16, 10 + lift];
  // the team ribbon first, behind the canvas: a wave of bows down and back from the tail
  const wave = [0, 1, 0, -1];
  for (let i = 0; i < 5; i++) {
    const y = B[1] + 1 + i;
    const x = B[0] - (side ? i + 1 : 0) + wave[(i + beat) % 4];
    if (y >= C - 1) break;
    p.set(x, y, R.team[2]);
    if (i % 2) p.set(x + 1, y, R.team[1]);
  }
  // four canvas panels in two tones, lit top-left
  p.poly([T, X, L], k.wing[back ? 1 : 3]);
  p.poly([T, Rt, X], k.wing[2]);
  p.poly([L, X, B], k.wing[1]);
  p.poly([X, Rt, B], k.wing[back ? 2 : 0]);
  // a team-dyed band across the upper panels, so the side reads from above
  p.line(Math.round((T[0] + L[0]) / 2), Math.round((T[1] + L[1]) / 2), Math.round((T[0] + Rt[0]) / 2), Math.round((T[1] + Rt[1]) / 2), R.team[2]);
  // the spars in bronze, and a bronze rim along the leading edges
  p.line(T[0], T[1], B[0], B[1], k.body[2]);
  // the crosspiece bowed back like a real kite's, its middle a couple of pixels above the tips (straight,
  // the kite read as a plain diamond at 1×)
  const bow: [number, number] = [X[0], X[1] - 2];
  p.line(L[0], L[1], bow[0], bow[1], k.body[1]);
  p.line(bow[0], bow[1], Rt[0], Rt[1], k.body[1]);
  p.line(L[0], L[1] + 1, bow[0], bow[1] + 1, k.body[0]);
  p.line(bow[0], bow[1] + 1, Rt[0], Rt[1] + 1, k.body[0]);
  p.line(T[0], T[1], L[0], L[1], k.body[3]);
  p.line(T[0], T[1], Rt[0], Rt[1], k.body[2]);
  // the pilot slung under the crossing on a short line: a bronze cap over a team chest
  if (!back) {
    const px = X[0] + (side ? 1 : 0),
      py = X[1] + 3;
    p.line(X[0], X[1], px, py - 1, k.body[0]);
    p.rect(px - 1, py, 3, 2, k.body[2]);
    p.set(px - 1, py, k.body[3]);
    p.rect(px - 1, py + 2, 3, 2, R.team[2]);
    p.set(px, py + 4, k.body[1]);
  }
  p.outline(INK);
  return p;
}

/**
 * A profile turned a quarter toward the camera (tilt 1: the head dips, nearer) or away (-1: the head
 * rises), foreshortened a tenth: the three side facings each way were one frame. Sampled from the
 * destination back, so the shear leaves no holes.
 */
export function turned(src: Pix, tilt: number): Pix {
  const out = new Pix(src.w, src.h);
  const cx = src.w / 2;
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const sx = Math.round(cx + (x - cx) / 0.9);
      const sy = y - Math.round((sx - cx) * 0.2 * tilt);
      if (sx < 0 || sy < 0 || sx >= src.w || sy >= src.h) continue;
      const v = src.px[sy * src.w + sx];
      if (v) out.px[y * src.w + x] = v;
    }
  return out;
}

/**
 * The Rime Wraith (docs/factions/rimebound.md): not a winged mount but a frost spirit. A hood under an
 * icicle crown over a black hollow where a face should be, frost-violet sleeves spread like wings with ice
 * talons, a bone-white robe narrowing to tattered wisps instead of legs, the team band across its chest.
 * Head-on or from behind it hangs upright; side on it leans into its flight with the wisps trailing.
 * The beat lifts and drops the sleeves and ripples the wisps.
 */
function wraith(k: Kind, beat: number, view: 'front' | 'side', back: boolean): Pix {
  const p = canvas();
  const arm = [-2, 0, 2, 0][beat],
    wv = [0, 1, 0, -1][beat];
  const HOLLOW = 0x0c0a10;
  if (view === 'front') {
    const cx = 16;
    // sleeves spread wide, the far edge darker
    for (const sd of [-1, 1]) {
      p.poly([[cx + sd * 4, 11], [cx + sd * 13, 13 + arm], [cx + sd * 12, 16 + arm], [cx + sd * 5, 16]], k.wing[back ? 1 : 2]);
      p.line(cx + sd * 4, 11, cx + sd * 13, 13 + arm, k.wing[3]);
      if (!back) for (let i = 0; i < 3; i++) p.set(cx + sd * (11 + i), 17 + arm + (i & 1), k.head[3]);
    }
    // the robe, narrowing to wisps
    p.poly([[cx - 5, 11], [cx + 5, 11], [cx + 4, 21], [cx, 23], [cx - 4, 21]], k.body[2]);
    p.poly([[cx - 5, 11], [cx - 1, 11], [cx - 2, 21], [cx - 4, 21]], k.body[3]);
    // tattered: wisps of uneven length, tapering (four even 1px lines drawn fine read as a rake)
    for (const [i, l] of [[-3, 4], [-1, 7], [1, 5], [3, 3]] as const) p.poly([[cx + i - 1, 20], [cx + i + 1, 20], [cx + i + (i < 0 ? -1 : 1) + (l & 1 ? wv : 0), 21 + l]], k.body[l > 4 ? 1 : 2]);
    // folds down the robe, and the team a sash across it (a 9x2 slab of team colour on a flat robe was the
    // most cartoon-like thing in a battle review)
    for (const fx of [-2, 1, 3]) p.line(cx + fx, 15, cx + fx + (fx > 0 ? 1 : -1), 21, k.body[1]);
    p.line(cx - 4, 13, cx + 4, 15, R.team[2]);
    // the hood, its crown, the hollow
    p.ellipse(cx, 8, 4, 4, k.wing[1]);
    p.ellipse(cx - 1, 7, 2.5, 2.5, k.wing[2]);
    if (!back) p.ellipse(cx, 9, 2, 2.4, HOLLOW);
    for (const [x0, y0, x1, y1] of [[cx - 3, 5, cx - 4, 2], [cx, 4, cx, 1], [cx + 3, 5, cx + 4, 2]]) p.line(x0, y0, x1, y1, k.head[3]);
  } else {
    // side on (facing right): leaning into the flight, the wisps trailing behind
    p.poly([[18, 11], [21, 12], [28, 16 + arm], [26, 18 + arm], [19, 16]], k.wing[2]);
    p.line(21, 12, 28, 16 + arm, k.wing[3]);
    for (let i = 0; i < 3; i++) p.set(27 + (i & 1), 18 + arm + i, k.head[3]);
    p.poly([[14, 11], [22, 11], [20, 19], [12, 23], [10, 21]], k.body[2]);
    p.poly([[14, 11], [17, 11], [13, 21], [10, 21]], k.body[3]);
    // (tapered tatters: three 1px lines trailing at a slant broke into rows of dashes, a torn sprite)
    for (let i = 0; i < 3; i++) p.poly([[12 - i * 2, 19 + i], [13 - i * 2, 22 + i], [3 - i + wv, 23 + i * 2 + (i === 1 ? wv : 0)]], k.body[i === 1 ? 2 : 1]);
    for (const [x0, x1] of [[16, 13], [19, 16]]) p.line(x0, 14, x1, 20, k.body[1]);
    p.line(14, 13, 20, 14, R.team[2]);
    p.ellipse(19, 8, 4, 4, k.wing[1]);
    p.ellipse(18, 7, 2.5, 2.5, k.wing[2]);
    p.ellipse(21, 9, 1.6, 2.2, HOLLOW);
    for (const [x0, y0, x1, y1] of [[16, 5, 14, 2], [19, 4, 19, 1], [21, 5, 23, 2]]) p.line(x0, y0, x1, y1, k.head[3]);
  }
  p.outline(INK);
  return p;
}

const DIR8: ('down' | 'right' | 'up' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/** Brought down: squashed flat onto the ground line, not turned on end (a turned flyer stood up like a bush). */
export function downed(src: Pix, pool: boolean, bellyUp = false, foot = src.h - 4): Pix {
  const out = new Pix(src.w, src.h);
  // (the splats' brown-maroon, so a team ring parts from it by hue)
  if (pool) out.ellipse(src.w / 2, foot, 9, 2.2, 0x4a1c14);
  // `bellyUp`: a beast crashed onto its back, pale belly up and rider under it (squashed upright, a dead
  // drake looked like a live one landed)
  let y0 = src.h;
  for (let i = 0; i < src.px.length && y0 === src.h; i++) if (src.px[i]) y0 = Math.floor(i / src.w);
  // each squashed pixel keeps a body colour from the rows folded into it, ink only where there is nothing else,
  // and the heap is inked round again (the last row in won, and alternate ink rows striped a fallen flyer into
  // a grey and red bar that battle reviews took for a render glitch)
  const body = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const v = src.px[y * src.w + x];
      if (!v) continue;
      const ny = bellyUp ? foot - 1 - Math.round((y - y0) * 0.35) : foot - Math.round((src.h - 1 - y) * 0.35);
      if (ny < 0 || ny >= src.h) continue;
      const c = v & 0xffffff,
        at = ny * src.w + x;
      if (c !== INK || !body.px[at]) body.px[at] = c | 0x1000000;
    }
  for (let i = 0; i < body.px.length; i++) if ((body.px[i] & 0xffffff) === INK) body.px[i] = 0;
  body.outline(INK);
  for (let i = 0; i < body.px.length; i++) if (body.px[i]) out.px[i] = body.px[i];
  return tint(out, pool ? 0.76 : 0.85);
}

/** `fine`: drawn that many times finer (and larger), see Fine. */
export function flyerFrames(f: Faction, team: number, fine = 1): MWFrames {
  FINE = fine;
  const cell = (v: number) => Math.round(v * fine);
  // (factions without their own flyer art take the hawk)
  const k = KIND[f] ?? KIND.crown!;
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const draw = (beat: number, lunge = 0) => {
      // the diagonals: 1 and 7 come toward the camera, 3 and 5 go away. They are the head-on (or
      // from-behind) view leaning into the turn: the profile sheared onto a diagonal put the far wing over the
      // body, and every drake was a tangle at a glance on the facing units hold until they first turn
      // (beasts show their profile on the diagonals, unsheared: neck, horned head and tail are what make a
      // drake, and head-on every drake was one moth; the kite and the wraith keep their head-on shapes)
      const diag = dir % 4 !== 0 && dir % 4 !== 2 && (k.style === 'kite' || k.style === 'wraith');
      const ud = D === 'down' || D === 'up' || diag;
      const away = D === 'up' || dir === 3 || dir === 5;
      let p = k.style === 'kite' ? kite(k, beat, ud ? 'front' : 'side', away) : k.style === 'wraith' ? wraith(k, beat, ud ? 'front' : 'side', away) : k.style === 'griffin' ? (ud ? hippoFront(k, beat, away) : hippoSide(k, beat, lunge)) : ud ? front(k, f, beat, away) : side(k, f, beat, lunge);
      // (not sheared into the turn: a slanted pixel sprite broke its outline into jags, and a blind test read
      // every flyer as a noisy, broken blob)
      return teamed(D === 'left' ? flipX(p) : p, team);
    };
    const hover = draw(1);
    const row: Pix[] = [];
    for (const s of FRAMES)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'idle') row.push(hover);
        else if (s.action === 'walk') row.push(draw(i % 4));
        else if (s.action === 'attack') row.push(draw([1, 0, 2, 2][i], [0, 0, 2, 1][i]));
        // struck: it tips nose-down and drops, then crashes
        else {
          // (the frame is already mirrored for the left facings, so the nose dips the other way)
          const b = buckle(hover, 0.8);
          const tip = D === 'down' || D === 'up' ? b : turned(b, D === 'left' ? -1 : 1);
          row.push(i === 0 ? tint(tip, 0.92, 14) : downed(hover, i === 2, true, cell(C - 4 + PAD)));
        }
      }
    frames.push(row);
  }
  FINE = 1;
  return { frames, w: cell(C + PAD * 2), h: cell(C + PAD * 2), ax: cell(C / 2 + PAD), ay: cell(C - 4 + PAD), sets: [...FRAMES] };
}
