/**
 * The Brotherhood of the Gnash's production kit (docs/factions/ART-BIBLE.md §2): their ramps and the shapes their
 * people, beasts and engines are built from, drawn the way the approved style frames are (`frames/gnash.ts`): lit
 * forms in banded ramps with an ordered dither, each mass on its own inked layer.
 *
 * A horde that found an industry and lashed it to its beasts: soot-black hide and tarred timber, tarnished bronze with
 * one lit edge, bone, and Bitterium's sick yellow-green in every lamp, breech and seam. Team colour (the placeholder
 * ramp, swapped at bake time) is a trim on a man (a tabard, a band, a wrap) and a banner on a beast or a building: a
 * Gnash army painted in it head to foot was one red blob.
 */
import { Pix, hash2 } from '../Pix';
import { TEAM_KEY, type Ramp } from '../palette';
import { tone } from '../frames/kit';

export { ball, column, slab, bar, speckle, tone } from '../frames/kit';

/** Units ink with the doll kit's black (mwUnits' outline pass keys on it). */
export const UNIT_INK = 0x171717;
export const TEAM: Ramp = TEAM_KEY;
/**
 * The team ramp without its darkest and lightest steps: a Gnash man's dye sits darker than the bone, fur and bronze beside it, so
 * it marks him without being the lightest thing on him (the pale steps made each man's trim the brightest thing in a
 * packed line, and the line one red field).
 */
export const DYE: Ramp = TEAM_KEY.slice(1, 5);

/** Soot-black hide and tarred timber: the people's black. */
export const SOOT = [0x181412, 0x2a201c, 0x3c302a, 0x524238, 0x6a5848];
/** Tarnished bronze: plates, bands, tubes, helms. */
export const BRONZE = [0x2e2212, 0x4a3618, 0x6a4f22, 0x8c6c32, 0xb08e4a];
/** The hot end of polished bronze, past the ramp: the Tankard's shoulder and lip, the glint on a shield's boss. */
export const HOT = [0xe4c070, 0xfff2c8];
/** Bone and tusk. */
export const BONE = [0x4a4030, 0x6e6248, 0x948666, 0xb8aa86, 0xd4c8a4];
/** Beasts' wool and hide: boar, yak, mammoth. */
export const HIDE = [0x1a120c, 0x2c1e14, 0x42301f, 0x5a432c, 0x735a3c];
/** War boars: bristled grey-brown, a step cooler than the wool so a rider's coat parts from his mount. */
export const BOAR = [0x1a1410, 0x2c221c, 0x40322a, 0x564438, 0x6e5a4a];
/**
 * Bitterium, the one magic: hue ~92°, yellower than any team green. A step brighter than looks right raw (ART-BIBLE
 * production fix 3): the screen grade takes about a third off greens and pulls them toward 108°, and the frames'
 * crystal came out dull. The two light steps glow at night on buildings (lighting.ts's MAGIC band starts at 90°).
 */
export const BITTER = [0x2a4a1c, 0x46802a, 0x78d034, 0xaaff5a, 0xf4ffe6];
/** Tuskborn skin: an ashen umber, never green (green is the crystal's), never red enough to read as team. */
export const SKIN = [0x4a3a2c, 0x6e5a46, 0x927a60, 0xb49a7a, 0xccb494];
/**
 * A wolf pelt over the shoulders: a pale, cool fur, lighter than the coat under it, so each man in a packed line keeps
 * a light top of his own and the team dye below it reads as his trim, not as one red field across the army.
 */
export const FUR = [0x302c28, 0x4e4840, 0x726a5e, 0x988e7e, 0xbab09c];
/** Grey hair and the old's braids. */
export const GREY = [0x3a3634, 0x5a5450, 0x7e7872, 0xa49e96, 0xc4beb4];
/** The Borrowed Dead's flesh: grave-grey with a cold cast. */
export const DEAD = [0x262628, 0x3c3c40, 0x56565a, 0x727276, 0x908e8e];
/** Field stone (the coil's cairn). */
export const STONE = [0x2a2622, 0x3c3630, 0x504840, 0x665c50, 0x7c7262];
/** The Obelisk's violet charge: colder and darker than the Rimeswarm's, the only violet the Gnash own. */
export const VIOLET = [0x2e1e4a, 0x4a2a6a, 0x7c529b, 0xa87ad0, 0xe0c8ff];
/** Leather straps and belts. */
export const STRAP = [0x1e1410, 0x30221a, 0x463224, 0x5e4630];
/** Fire, real orange (a fuse, a rocket's tail). */
export const FIRE = [0x8a6018, 0xd09030, 0xf0b448, 0xfce0a0];
/** The dark inside a mouth, a tube's bore, an eye socket. */
export const HOLLOW = 0x0c0806;

/** Draw on a fresh layer of `p`'s size, ring it in `ink`, and stack it on. */
export function layer(p: Pix, f: (l: Pix) => void, ink: number | null = UNIT_INK) {
  const l = new Pix(p.w, p.h);
  f(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/**
 * A curved horn or tusk from (x0, y0) bowing through (x1, y1) to the tip (x2, y2), `w` thick at the root and tapering,
 * lit on its upper edge; `bands` (0..1 along it) are bronze rings.
 */
export function tusk(l: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, bands: number[] = [], r: Ramp = BONE) {
  const n = Math.max(12, Math.ceil((Math.abs(x2 - x0) + Math.abs(y2 - y0)) * 2));
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * x1 + t * t * x2,
      y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    const rr = Math.max(0.5, w * (1 - t * 0.75));
    const band = bands.some((b) => Math.abs(t - b) < 0.05);
    for (let yy = Math.floor(y - rr); yy <= y + rr; yy++)
      for (let xx = Math.floor(x - rr); xx <= x + rr; xx++) {
        const dx = xx + 0.5 - x,
          dy = yy + 0.5 - y;
        if (dx * dx + dy * dy > rr * rr) continue;
        l.set(xx, yy, band ? BRONZE[dy < 0 ? 4 : 2] : r[Math.min(r.length - 1, dy < -rr * 0.3 ? 4 : dy < rr * 0.3 ? 3 : 2)]);
      }
  }
}

/** A Bitterium shard from (x, by) up `h` px, `w` wide at its foot, leaning `lean`: lit left face, dark right, a glint. */
export function shard(l: Pix, x: number, by: number, h: number, w: number, lean = 0) {
  for (let j = 0; j < h; j++) {
    const t = j / h;
    const half = Math.max(0.5, (w / 2) * (1 - t));
    const cx = x + lean * t;
    for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) l.set(i, by - j, i < cx - 0.5 ? BITTER[3] : i < cx + 0.5 ? BITTER[2] : BITTER[1]);
  }
  l.set(Math.round(x + lean), by - h + 1, BITTER[4]);
}

/** A riveted bronze plate: a lit top edge, a dark foot, rivets every `every` px along its top. */
export function plate(l: Pix, x: number, y: number, w: number, h: number, every = 3) {
  l.rect(x, y, w, h, (px, py) => (py === y ? BRONZE[4] : py === y + h - 1 ? BRONZE[1] : px === x ? BRONZE[3] : BRONZE[2]));
  if (h > 2) for (let i = x + 1; i < x + w - 1; i += every) l.set(i, y + 1, BRONZE[0]);
}

/** Matted shag hanging from a body's edge: uneven locks `len` px long down from row `y` between x0 and x1. */
export function shag(l: Pix, x0: number, x1: number, y: number, len: number, r: Ramp, seed = 1) {
  for (let x = Math.round(x0); x <= Math.round(x1); x++) {
    const n = Math.max(1, Math.round(len * (0.55 + hash2(x, 3, seed) * 0.6)));
    for (let k = 0; k < n; k++) if (k > 0 || l.has(x, y)) l.set(x, y + k, k >= n - 1 ? r[0] : tone(r, 0.42 - k * 0.06, x, y + k));
  }
}
