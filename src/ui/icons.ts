import { FACTION_SPELLS, RIDER_SPELL, tableOf, type Faction, type Make, type ResearchKey, type UnitKey, type Side } from '../core/defs';
import { portraitCanvas } from '../pixel/sprites';
import { grade } from '../pixel/palette';
import { crop, upscale } from './fine';
import { unitBust } from '../pixel/busts';

const cache = new Map<string, string>();

/** Pixel portrait: the sprite itself, cropped and enlarged by whole pixels. */
export function portrait(kind: 'unit' | 'building', key: string, faction: Faction, team: Side): string {
  const id = `${kind}:${key}:${faction}:${team}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const src = portraitCanvas(kind, key, faction, team);
  const ctx = src.getContext('2d')!;
  const d = ctx.getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width,
    y0 = src.height,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++)
      if (d[(y * src.width + x) * 4 + 3] > 0 && !(d[(y * src.width + x) * 4] < 16 && d[(y * src.width + x) * 4 + 1] < 16 && (x + y) % 2 === 0 && kind === 'building')) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  const bw = x1 - x0 + 1,
    bh = y1 - y0 + 1;
  const OW = 160,
    OH = 100;
  let s = Math.floor(Math.min((OW - 8) / bw, (OH - 6) / bh));
  const out = document.createElement('canvas');
  out.width = OW;
  out.height = OH;
  const o = out.getContext('2d')!;
  o.imageSmoothingEnabled = false;
  if (s >= 1) o.drawImage(src, x0, y0, bw, bh, Math.round((OW - bw * s) / 2), Math.round((OH - bh * s) / 2), bw * s, bh * s);
  else {
    const k = Math.min((OW - 4) / bw, (OH - 4) / bh);
    s = k;
    o.drawImage(src, x0, y0, bw, bh, Math.round((OW - bw * k) / 2), Math.round((OH - bh * k) / 2), Math.round(bw * k), Math.round(bh * k));
  }
  const od = o.getImageData(0, 0, OW, OH);
  for (let k = 0; k < OW * OH; k++) {
    if (!od.data[k * 4 + 3]) continue;
    const [r, g, b] = grade(od.data[k * 4], od.data[k * 4 + 1], od.data[k * 4 + 2]);
    od.data[k * 4] = r;
    od.data[k * 4 + 1] = g;
    od.data[k * 4 + 2] = b;
  }
  o.putImageData(od, 0, 0);
  const url = out.toDataURL('image/png');
  cache.set(id, url);
  return url;
}

/**
 * HUD art, drawn at whole-number scales only.
 *
 * - Units use one fixed scale per box, so every unit icon in a row has the same pixel size and true
 *   relative sizes. A unit too tall for the box at that scale (a mounted knight) drops a whole scale
 *   until it fits, cropping at most a few pixels off the top; units stand on the box's floor.
 * - Buildings use the largest scale at which the whole building fits, allowing a small crop (about
 *   a sixth on buttons, a quarter in the portrait) so a slightly-too-big building doubles instead
 *   of sitting at 1×. If even 1× is too big, it is shrunk smoothly.
 *
 * | size | box     | unit scale | used for                       |
 * | `lg` | 64×64   | 3×         | command buttons, chips, roster |
 * | `xl` | 112×104 | 4×         | the selection portrait         |
 * | `sm` | 32×32   | 2×         | production list, cargo         |
 *
 * CSS shows these at their own size, never stretched.
 */
const iconCache = new Map<string, string>();
const ICON: Record<'lg' | 'xl' | 'sm', { w: number; h: number; unit: number }> = {
  // smoothed by Scale3x/2x (fine.ts): 3× and 4× read finer than the field's 2× (4× and 6× by
  // nearest neighbour read chunkier than the world itself)
  lg: { w: 64, h: 64, unit: 3 },
  xl: { w: 112, h: 104, unit: 4 },
  sm: { w: 32, h: 32, unit: 2 },
};
export function cmdIcon(kind: 'unit' | 'building', key: string, make: Make, team: Side, size: 'lg' | 'xl' | 'sm' = 'lg', look = 0): string {
  const faction = tableOf(make);
  const id = `${kind}:${key}:${faction}:${team}:${size}:${look}`;
  const hit = iconCache.get(id);
  if (hit) return hit;
  // a unit with a bust (src/pixel/busts.ts: every doll, flyer and siege engine) shows it, at 1×, 2× or 3×
  // through Scale2x/3x: a head and shoulders reads where an enlarged field sprite was a blur of armour
  const bust = kind === 'unit' ? unitBust(faction, key as UnitKey, team, look) : null;
  if (bust) {
    const box = ICON[size];
    const k = size === 'sm' ? 1 : size === 'lg' ? 2 : 3;
    const art = upscale(bust[0].toCanvas(team), k);
    const out = document.createElement('canvas');
    out.width = box.w;
    out.height = box.h;
    const o = out.getContext('2d')!;
    o.drawImage(art, Math.round((box.w - art.width) / 2), box.h - art.height);
    gradeCanvas(out);
    const url = out.toDataURL('image/png');
    iconCache.set(id, url);
    return url;
  }
  const src = portraitCanvas(kind, key, faction, team);
  const d = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width,
    y0 = src.height,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      const k = (y * src.width + x) * 4;
      // skip buildings' dithered ground shadow (dark checkerboard pixels)
      if (!d[k + 3] || (kind === 'building' && d[k] < 16 && d[k + 1] < 16 && (x + y) % 2 === 0)) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  const box = ICON[size];
  const W = box.w,
    H = box.h;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  if (x1 >= 0) {
    const bw = x1 - x0 + 1,
      bh = y1 - y0 + 1;
    const o = out.getContext('2d')!;
    let s: number;
    // a unit too tall for the box (a rider and his mount) steps down a whole scale rather than lose its legs and horse
    if (kind === 'unit') for (s = box.unit; s > 1 && bh * s > H * 1.08; s--);
    else {
      // the portrait can lose a little more of a tall building's roof and yard than a button can
      const slack = size === 'xl' ? 1.34 : 1.18;
      // at most 2× on buttons, so a one-tile wall isn't drawn in pixels twice the size of its neighbours'; a small
      // one (a wall, a plinth) that fits whole at 3× takes it, the scale the units' busts already show at
      const cap = size !== 'lg' ? 99 : bw * 3 <= W && bh * 3 <= H ? 3 : 2;
      s = Math.min(cap, Math.floor(Math.min((W * slack) / bw, (H * slack) / bh)));
      if (s < 1) s = Math.min(W / bw, H / bh);
      // a tall building (a tower, a spire, a stalk) too tall for the button at 2× was a sliver at 1×: it takes 2×
      // where its width allows, and loses its foot rather than its roof
      else if (size === 'lg' && s === 1 && bh > bw * 1.6 && bw * 2 <= W * 1.05) s = 2;
    }
    o.imageSmoothingEnabled = s < 1;
    const dw = Math.round(bw * s),
      dh = Math.round(bh * s);
    const dx = Math.round((W - dw) / 2);
    // units: on the floor when they fit, else keep the head (top 2px margin); buildings: centred
    const dy = kind === 'unit' || dh > H ? (dh <= H - 2 ? H - dh - 2 : 2) : Math.round((H - dh) / 2);
    // whole scales go through Scale2x/3x (src/ui/fine.ts): the HUD reads a step finer than the world
    if (s >= 2 && Number.isInteger(s)) o.drawImage(upscale(crop(src, x0, y0, bw, bh), s), dx, dy);
    else o.drawImage(src, x0, y0, bw, bh, dx, dy, dw, dh);
    const od = o.getImageData(0, 0, W, H);
    for (let i = 0; i < W * H; i++) {
      if (!od.data[i * 4 + 3]) continue;
      const [r, g, b] = grade(od.data[i * 4], od.data[i * 4 + 1], od.data[i * 4 + 2]);
      od.data[i * 4] = r;
      od.data[i * 4 + 1] = g;
      od.data[i * 4 + 2] = b;
    }
    o.putImageData(od, 0, 0);
  }
  const url = out.toDataURL('image/png');
  iconCache.set(id, url);
  return url;
}

// ---------------------------------------------------------------------------
// Command glyphs (SVG)

const metal = (id: string) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfcac0"/><stop offset=".45" stop-color="#8e949a"/><stop offset="1" stop-color="#44494f"/></linearGradient>`;
const goldG = (id: string) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8c07a"/><stop offset=".5" stop-color="#a87e3a"/><stop offset="1" stop-color="#5e4216"/></linearGradient>`;
const woodG = (id: string) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3a1c"/><stop offset=".5" stop-color="#a5713e"/><stop offset="1" stop-color="#5a3a1c"/></linearGradient>`;

/** A rolled scroll with a wax seal in `seal`, and `mark` (its effect) drawn over the top right. */
const scroll = (seal: string, mark: string) =>
  `<path d="M10 30h34v22H10z" fill="#d8ccaa" stroke="#3a2a18" stroke-width="2"/><ellipse cx="10" cy="41" rx="5" ry="11" fill="#b8a880" stroke="#3a2a18" stroke-width="2"/><ellipse cx="44" cy="41" rx="5" ry="11" fill="#c8bc96" stroke="#3a2a18" stroke-width="2"/><path d="M16 36h22M16 42h18M16 48h20" stroke="#8a7a5a" stroke-width="2"/><circle cx="27" cy="54" r="6" fill="${seal}" stroke="#1a1410" stroke-width="2"/>${mark}`;

/** The Rimeswarm's gradients: chitin, bone plate, ice, rime, the Mouth's light, earth, the cocoon's rime. */
const swarmG =
  '<linearGradient id="sc" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#6e6290"/><stop offset=".5" stop-color="#3c3352"/><stop offset="1" stop-color="#1c1826"/></linearGradient>' +
  '<linearGradient id="sp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cac9d2"/><stop offset="1" stop-color="#6a6874"/></linearGradient>' +
  '<linearGradient id="si" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d2dee4"/><stop offset=".5" stop-color="#a6b6c0"/><stop offset=".55" stop-color="#7a8a96"/><stop offset="1" stop-color="#4e5a66"/></linearGradient>' +
  '<linearGradient id="sr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8b2b8"/><stop offset="1" stop-color="#5e6a74"/></linearGradient>' +
  '<radialGradient id="sg" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#e0c8ff"/><stop offset=".5" stop-color="#b080ff"/><stop offset="1" stop-color="#4a2a8a"/></radialGradient>' +
  '<linearGradient id="sl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#b080ff"/><stop offset=".6" stop-color="#7a4ad0"/><stop offset="1" stop-color="#2a1648" stop-opacity="0"/></linearGradient>' +
  '<linearGradient id="sd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a5440"/><stop offset="1" stop-color="#2a2018"/></linearGradient>' +
  '<radialGradient id="sk" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d2dee4"/><stop offset=".5" stop-color="#909ca4"/><stop offset="1" stop-color="#4c5866"/></radialGradient>';
/** A Maw's lip at `y`: a ragged crust of rime round a dark throat with the Mouth's light deep in it. */
const lip = (y: number) =>
  `<ellipse cx="32" cy="${y}" rx="30" ry="10" fill="url(#sr)" stroke="#120e18" stroke-width="2"/><ellipse cx="32" cy="${y - 1}" rx="18" ry="5.5" fill="#0e0c14" stroke="#5e3a4c" stroke-width="2.5"/><ellipse cx="32" cy="${y - 1}" rx="9" ry="2.5" fill="url(#sg)"/><path d="M16 ${y - 2}l2 4M24 ${y - 6}l1 4M40 ${y - 6}l-1 4M48 ${y - 2}l-2 4" stroke="#d2dee4" stroke-width="2" stroke-linecap="round"/>`;
/** A fat grub at (x, y), 20 long, curled: bone segments lit along the back, creases between them, a sinew head; `flip` faces it left, `k` scales it. */
const grub = (x: number, y: number, flip: number, k = 1) =>
  `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k}) translate(${flip ? -20 : 0} 0)" fill="none" stroke-linecap="round"><path d="M2 11Q3 3 10 3T18 9" stroke="#120e18" stroke-width="9"/><path d="M2 11Q3 3 10 3T18 9" stroke="#8e8c98" stroke-width="6"/><path d="M3 9Q4 3 10 2.5T16 6" stroke="#cac9d2" stroke-width="2.5"/><path d="M5 3.5l1.5 5M9 1.5l0.5 5.5M13 2l-0.8 5.5" stroke="#5a5866" stroke-width="1.3"/><circle cx="18" cy="9.5" r="3" fill="#5e3a4c" stroke="#120e18" stroke-width="1.5"/><circle cx="18.6" cy="9" r="1" fill="#b080ff" stroke="none"/></g>`;

const G: Record<string, string> = {
  // an armoured sabaton striding, plates and a gilt spur, with motion chevrons behind it
  move: `<defs>${metal('m')}${goldG('g')}</defs><path d="M4 30l8-6 0 12zM10 22l8-6 0 12z" fill="#c8b070" opacity=".75"/><path d="M28 6h14v22l4 6 12 4c3 1 4 4 4 7v5H24l-4-6V14c0-5 3-8 8-8z" fill="url(#m)" stroke="#16181c" stroke-width="2"/><path d="M26 18h16M26 26h17M30 34l14 0M44 38l6 2" stroke="#3a3e46" stroke-width="2" fill="none"/><path d="M30 10h8" stroke="#eef0f2" stroke-width="2"/><path d="M22 50h40" stroke="#16181c" stroke-width="3"/><circle cx="20" cy="42" r="4" fill="url(#g)" stroke="#2a1c08" stroke-width="1.5"/>`,
  stop: `<defs>${metal('m')}${goldG('g')}</defs><path d="M32 6l20 7v14c0 13-9 22-20 27-11-5-20-14-20-27V13z" fill="url(#m)" stroke="#222" stroke-width="1.5"/><path d="M32 12l14 5v10c0 9-6 16-14 20z" fill="#3a5584" opacity=".85"/><path d="M32 6v48" stroke="url(#g)" stroke-width="3"/>`,
  attack: `<defs>${metal('m')}${goldG('g')}</defs><path d="M46 6l12 0 0 12-26 26-8-8z" fill="url(#m)" stroke="#222" stroke-width="1.5"/><path d="M18 34l12 12" stroke="url(#g)" stroke-width="6" stroke-linecap="round"/><path d="M10 54l12-12" stroke="#5a3a1c" stroke-width="6" stroke-linecap="round"/><circle cx="9" cy="55" r="4" fill="url(#g)"/>`,
  patrol: `<defs>${goldG('g')}</defs><path d="M12 24a20 20 0 0 1 36-6" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round"/><path d="M44 10l8 9-11 3z" fill="url(#g)"/><path d="M52 40a20 20 0 0 1-36 6" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round"/><path d="M20 54l-8-9 11-3z" fill="url(#g)"/>`,
  // a banner planted fast: pale ash pole driven between stones, a swallowtail standard with a gilt bar
  stand: `<defs>${goldG('g')}<linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0402e"/><stop offset="1" stop-color="#6a1810"/></linearGradient></defs><path d="M18 6v46" stroke="#1e140a" stroke-width="7" stroke-linecap="round"/><path d="M18 6v46" stroke="#c8a870" stroke-width="3.5" stroke-linecap="round"/><circle cx="18" cy="6" r="4" fill="url(#g)" stroke="#2a1c08" stroke-width="1.5"/><path d="M21 10h32l-7 10 7 10H21z" fill="url(#r)" stroke="#2a0a06" stroke-width="2"/><path d="M21 17h27" stroke="url(#g)" stroke-width="3"/><path d="M6 56c2-5 7-7 12-7s10 2 12 7z" fill="#6a6258" stroke="#1e1a16" stroke-width="2"/><path d="M10 54l4-2M22 52l4 2" stroke="#9a9286" stroke-width="2"/>`,
  harvest: `<defs>${metal('m')}${woodG('w')}</defs><path d="M14 54L44 18" stroke="url(#w)" stroke-width="5" stroke-linecap="round"/><path d="M30 8c12-2 22 4 26 14-8-6-18-8-28-4z" fill="url(#m)" stroke="#222" stroke-width="1.2"/><path d="M50 54L26 26" stroke="url(#w)" stroke-width="5" stroke-linecap="round"/><path d="M18 18l10-6 6 10-10 6z" fill="url(#m)" stroke="#222" stroke-width="1.2"/>`,
  return: `<defs>${goldG('g')}</defs><path d="M20 22c-8 6-10 18-6 26 3 6 10 8 18 8s15-2 18-8c4-8 2-20-6-26z" fill="#8b6239" stroke="#3a2412" stroke-width="2"/><path d="M22 22c2-6 18-6 20 0" fill="none" stroke="#3a2412" stroke-width="3"/><circle cx="32" cy="38" r="7" fill="url(#g)" stroke="#5a3a10"/><path d="M28 38h8" stroke="#5a3a10" stroke-width="2"/>`,
  // the Town Sentry's bell: bronze, swinging, its clapper out and the ring of it either side
  bell: `<defs>${goldG('g')}</defs><path d="M30 4h4v6h-4z" fill="#3a2a18"/><path d="M32 8c-10 0-14 8-14 18v12l-6 8h40l-6-8V26c0-10-4-18-14-18z" fill="url(#g)" stroke="#2a1a08" stroke-width="2.5"/><path d="M24 22c0-6 3-9 7-10" fill="none" stroke="#f0dca0" stroke-width="3" stroke-linecap="round"/><path d="M12 46h40" stroke="#5e4216" stroke-width="3"/><circle cx="32" cy="52" r="5" fill="#5e4216" stroke="#2a1a08" stroke-width="2"/><g fill="none" stroke="#f0dca0" stroke-width="3" stroke-linecap="round"><path d="M8 22c-3 4-3 10 0 14M56 22c3 4 3 10 0 14"/><path d="M3 18c-5 7-5 15 0 22M61 18c5 7 5 15 0 22" opacity=".6"/></g>`,
  repair: `<defs>${metal('m')}${woodG('w')}</defs><path d="M18 52l20-24" stroke="url(#w)" stroke-width="6" stroke-linecap="round"/><path d="M30 14l16-6 10 10-6 16-6-4-10-10z" fill="url(#m)" stroke="#222" stroke-width="1.5"/>`,
  build: `<defs>${metal('m')}${woodG('w')}</defs><rect x="8" y="38" width="48" height="8" fill="url(#w)" stroke="#3a2412"/><rect x="12" y="28" width="40" height="8" fill="url(#w)" stroke="#3a2412"/><path d="M40 6l12 4-4 10-12-4z" fill="url(#m)" stroke="#222"/><path d="M42 14L30 30" stroke="#5a3a1c" stroke-width="4" stroke-linecap="round"/>`,
  build2: `<defs>${metal('m')}${goldG('g')}</defs><path d="M12 56V24h8v-8h6v8h12v-8h6v8h8v32z" fill="url(#m)" stroke="#222" stroke-width="1.5"/><path d="M28 56V42a4 4 0 0 1 8 0v14z" fill="#222"/><path d="M32 4v12" stroke="#444" stroke-width="2"/><path d="M33 4h12l-4 4 4 4H33z" fill="#b8282a"/>`,
  // muted and square-cut like the pixel HUD: a bright rounded red X on a wooden disc was the loudest thing on screen
  cancel: `<g shape-rendering="crispEdges"><rect x="10" y="10" width="44" height="44" fill="#2a2018" stroke="#0e0c0a" stroke-width="3"/><path d="M18 18L46 46M46 18L18 46" stroke="#0e0c0a" stroke-width="10"/><path d="M18 18L46 46M46 18L18 46" stroke="#8a2a1e" stroke-width="6"/><path d="M19 17L47 45" stroke="#b04a34" stroke-width="2"/></g>`,
  ground: `<circle cx="32" cy="32" r="22" fill="none" stroke="#e03a2a" stroke-width="5"/><circle cx="32" cy="32" r="10" fill="none" stroke="#e03a2a" stroke-width="4"/><path d="M32 2v14M32 48v14M2 32h14M48 32h14" stroke="#ffb0a0" stroke-width="3"/>`,
  rally: `<ellipse cx="26" cy="55" rx="16" ry="5" fill="none" stroke="#ffe9a8" stroke-width="3"/><path d="M20 55V7" stroke="#2a1606" stroke-width="8" stroke-linecap="round"/><path d="M20 55V7" stroke="#d3a061" stroke-width="4" stroke-linecap="round"/><path d="M23 8h34l-9 11 9 11H23z" fill="#e8c560" stroke="#2a1606" stroke-width="3" stroke-linejoin="round"/><path d="M26 12h22l-6 7 6 7H26z" fill="#c04a2a"/>`,
  fireball: `<defs><radialGradient id="f" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#fff6c0"/><stop offset=".4" stop-color="#ffb030"/><stop offset="1" stop-color="#c02a08"/></radialGradient></defs><path d="M34 58c-12 0-20-8-20-18 0-12 10-14 10-26 6 4 8 10 8 14 4-6 4-14 2-22 12 8 20 20 20 32 0 12-8 20-20 20z" fill="url(#f)"/>`,
  blizzard: `<g stroke="#bfe8ff" stroke-width="4" stroke-linecap="round"><path d="M32 6v52M9 19l46 26M9 45l46-26"/><path d="M32 14l-6-6M32 14l6-6M32 50l-6 6M32 50l6 6" /></g><circle cx="32" cy="32" r="5" fill="#fff"/>`,
  polymorph: `<circle cx="30" cy="34" r="16" fill="#f2f0ea" stroke="#999" stroke-width="2"/><circle cx="20" cy="28" r="8" fill="#f8f8f4"/><circle cx="40" cy="28" r="8" fill="#f8f8f4"/><ellipse cx="48" cy="30" rx="8" ry="7" fill="#2a2420"/><circle cx="51" cy="28" r="1.5" fill="#fff"/><path d="M22 48v8M36 48v8" stroke="#2a2420" stroke-width="4"/><path d="M8 10l4 4M14 6l2 6M6 18l6 0" stroke="#d18aff" stroke-width="3" stroke-linecap="round"/>`,
  bloodrage: `<path d="M32 6c10 14 18 22 18 32a18 18 0 0 1-36 0c0-10 8-18 18-32z" fill="#c0181a" stroke="#4a0808" stroke-width="2"/><path d="M26 36c0 6 4 10 8 10" stroke="#ff8a7a" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  // Kesk's Loan: a bony hand clawing up out of a fresh grave, Kesk's coin held up in it, the grave-light green behind
  kesksloan: `<defs>${goldG('g')}<radialGradient id="kl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#d8ff90"/><stop offset=".6" stop-color="#7ad030" stop-opacity=".7"/><stop offset="1" stop-color="#2a5a10" stop-opacity="0"/></radialGradient></defs><circle cx="34" cy="22" r="20" fill="url(#kl)"/><path d="M4 60c4-10 14-14 28-14s24 4 28 14z" fill="#5a4026" stroke="#1e140a" stroke-width="2.5"/><path d="M14 52l4-3M44 50l5 2M30 54h6" stroke="#2e2010" stroke-width="2.5" stroke-linecap="round"/><path d="M26 50l2-16-6-8c-1-3 2-5 4-3l4 5V18c0-3 4-3 4 0v8-12c0-3 4-3 4 0v12-9c0-3 4-3 4 0v11l2-4c1-3 5-2 4 1l-4 11-2 16z" fill="#cabd98" stroke="#241e12" stroke-width="2.4" stroke-linejoin="round"/><path d="M30 38h10M30 43h10M30 22v4M34 20v4M38 22v4" stroke="#6e6450" stroke-width="2"/><circle cx="36" cy="12" r="9" fill="url(#g)" stroke="#3a2808" stroke-width="2.5"/><path d="M33 9l6 6M39 9l-6 6" stroke="#5e4216" stroke-width="2.5"/>`,
  // Kesk's Flies: a sickly cloud, a swarm of fat flies on pale wings boiling out of it
  plague: `<defs><radialGradient id="pc" cx=".5" cy=".55" r=".55"><stop offset="0" stop-color="#e4e890"/><stop offset=".55" stop-color="#a8b848"/><stop offset="1" stop-color="#4a5a18"/></radialGradient></defs><path d="M10 44c-6-2-6-12 2-14 0-10 12-14 18-8 6-8 20-6 22 4 8 0 10 12 2 16-4 6-38 8-44 2z" fill="url(#pc)" stroke="#1e2408" stroke-width="2.5"/>${[[16, 12], [36, 8], [53, 16], [10, 54], [32, 58], [54, 52]].map(([x, y]) => `<path d="M${x} ${y}l-7-5M${x} ${y}l7-5" stroke="#9aaab4" stroke-width="4" stroke-linecap="round"/><ellipse cx="${x}" cy="${y + 1}" rx="3.5" ry="4.5" fill="#141408" stroke="#2a3010" stroke-width="1"/>`).join('')}`,
  melee: `<defs>${metal('m')}${goldG('g')}</defs><path d="M30 4h4l2 36h-8z" fill="url(#m)" stroke="#222"/><rect x="20" y="40" width="24" height="5" fill="url(#g)"/><path d="M32 45v12" stroke="#5a3a1c" stroke-width="5"/>`,
  armor: `<defs>${metal('m')}</defs><path d="M32 6l20 7v14c0 13-9 22-20 27-11-5-20-14-20-27V13z" fill="url(#m)" stroke="#222" stroke-width="1.5"/><path d="M24 26h16M24 34h16" stroke="#555" stroke-width="3"/>`,
  ranged: `<defs>${metal('m')}${woodG('w')}</defs><path d="M10 54L50 14" stroke="url(#w)" stroke-width="3"/><path d="M50 14l-12 2 10 10z" fill="url(#m)" stroke="#222"/><path d="M12 52l-4-10M12 52l10 4" stroke="#ddd" stroke-width="3"/>`,
  ranger: `<defs>${woodG('w')}</defs><path d="M18 6c22 10 22 42 0 52" fill="none" stroke="url(#w)" stroke-width="5"/><path d="M18 6v52" stroke="#ddd" stroke-width="1.5"/><ellipse cx="42" cy="32" rx="12" ry="7" fill="#fff" stroke="#222" stroke-width="2"/><circle cx="42" cy="32" r="4" fill="#2a6a2a"/>`,
  siege: `<defs>${metal('m')}</defs><circle cx="38" cy="38" r="16" fill="url(#m)" stroke="#222" stroke-width="2"/><path d="M6 20l14 6M8 30l12 2M10 12l12 10" stroke="#ffb030" stroke-width="3" stroke-linecap="round"/>`,
  ship: `<defs>${metal('m')}</defs><rect x="8" y="26" width="36" height="12" rx="6" fill="url(#m)" stroke="#222" stroke-width="2"/><path d="M44 32h12" stroke="#333" stroke-width="6"/><path d="M50 22l8-6M52 32h8M50 42l8 6" stroke="#ffb030" stroke-width="3" stroke-linecap="round"/>`,
  bomb: `<circle cx="28" cy="38" r="18" fill="#2a2420" stroke="#000" stroke-width="2"/><circle cx="22" cy="32" r="5" fill="#6a5a50"/><path d="M38 24l8-8" stroke="#8a6a3a" stroke-width="4"/><path d="M46 16l4-6M48 18l8-2M46 14l2-8" stroke="#ffb030" stroke-width="3" stroke-linecap="round"/>`,
  heal: `<defs><radialGradient id="hl" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fffbe0"/><stop offset=".6" stop-color="#ffd860"/><stop offset="1" stop-color="#a07010"/></radialGradient></defs><circle cx="32" cy="32" r="26" fill="url(#hl)" opacity=".35"/><path d="M26 10h12v16h16v12H38v16H26V38H10V26h16z" fill="url(#hl)" stroke="#7a5010" stroke-width="2"/>`,
  // the Monk's Hymn of Turning: a halo over an open hymnal, two notes rising
  convert: `<defs>${goldG('g')}</defs><circle cx="32" cy="17" r="12" fill="none" stroke="#2a1808" stroke-width="7"/><circle cx="32" cy="17" r="12" fill="none" stroke="url(#g)" stroke-width="3.5"/><path d="M5 40c9-5 19-5 27 1c8-6 18-6 27-1v18c-9-4-19-4-27 2c-8-6-18-6-27-2z" fill="#e2d6b6" stroke="#2a1c10" stroke-width="2.5"/><path d="M32 41v19" stroke="#2a1c10" stroke-width="2"/><path d="M10 46c6-3 11-3 17 0M10 51c6-3 11-3 17 0M37 46c6-3 11-3 17 0M37 51c6-3 11-3 17 0" fill="none" stroke="#7a6248" stroke-width="2"/><g stroke="#2a1808" stroke-width="2"><path d="M14 33V20l6 3" fill="none"/><path d="M53 29V16l6 3" fill="none"/><ellipse cx="11" cy="33" rx="4" ry="3" fill="#ffe6a0"/><ellipse cx="50" cy="29" rx="4" ry="3" fill="#ffe6a0"/></g>`,
  // Dame Isolde's Breaching Charge: a banded powder keg, its fuse lit
  breach: `<defs>${woodG('w')}</defs><rect x="14" y="24" width="32" height="34" rx="7" fill="url(#w)" stroke="#1e140a" stroke-width="2.5"/><path d="M14 33h32M14 49h32" stroke="#3a3430" stroke-width="3.5"/><path d="M14 33h32M14 49h32" stroke="#7a746c" stroke-width="1"/><path d="M30 24c0-8 5-10 10-15" fill="none" stroke="#2a1c10" stroke-width="3"/><circle cx="42" cy="8" r="6" fill="#ff9a30" opacity=".45"/><path d="M42 2l1.6 4.4L48 8l-4.4 1.6L42 14l-1.6-4.4L36 8l4.4-1.6z" fill="#fff0a0" stroke="#a04010" stroke-width="1"/>`,
  // the Prophet's Blood Drum: a war drum with a blood-red head, two sticks raised
  blooddrum: `<defs>${woodG('w')}</defs><path d="M10 30v16c0 6 10 10 22 10s22-4 22-10V30" fill="url(#w)" stroke="#1e140a" stroke-width="2.5"/><path d="M11 34l9 19M22 38l7 18M35 38l7 17M46 35l6 13" stroke="#3a2010" stroke-width="2"/><ellipse cx="32" cy="30" rx="22" ry="8" fill="#7a1c14" stroke="#1e140a" stroke-width="2.5"/><ellipse cx="32" cy="29" rx="14" ry="4.5" fill="#a8302a"/><path d="M12 6l15 20M52 6L37 26" stroke="#1e140a" stroke-width="7" stroke-linecap="round"/><path d="M12 6l15 20M52 6L37 26" stroke="#d8c8a0" stroke-width="3.5" stroke-linecap="round"/>`,
  runes: `<circle cx="32" cy="32" r="24" fill="none" stroke="#ff5a3a" stroke-width="4"/><path d="M32 12l-8 40M32 12l8 40M20 30h24" stroke="#ffb090" stroke-width="4" stroke-linecap="round"/>`,
  entangle: `<g fill="none" stroke-linecap="round"><path d="M10 58c4-14 14-14 12-28s10-16 8-26" stroke="#5a4028" stroke-width="6"/><path d="M54 58c-6-12-16-10-14-24s-8-14-4-28" stroke="#6a4c30" stroke-width="5"/><path d="M14 40c10-2 26 6 36-4M18 24c8 4 22 0 28 8" stroke="#7a9a40" stroke-width="3"/></g><g fill="#c8d870"><path d="M22 22l4-3-1 5zM40 36l4 1-3 3zM30 48l-4 2 1-4z"/></g>`,
  thicket: `<g stroke="#2a1c10" stroke-width="1.5"><path d="M6 58l6-26 6 26zM18 58l7-34 7 34zM32 58l7-30 7 30zM44 58l7-24 7 24z" fill="#7a9a3a"/><path d="M12 36l3 22M25 28l3 30M39 32l3 26M51 38l3 20" stroke="#a8c860" stroke-width="2"/></g><g stroke="#c8b080" stroke-width="2" stroke-linecap="round"><path d="M12 40l-4-3M25 34l4-3M25 46l-4-2M39 38l4-3M51 44l4-2M39 50l-4-2"/></g>`,
  wildgrowth: `<defs><radialGradient id="wg" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#e8ffb0"/><stop offset=".55" stop-color="#7ab040"/><stop offset="1" stop-color="#2a4a18"/></radialGradient></defs><circle cx="32" cy="34" r="24" fill="url(#wg)" opacity=".4"/><path d="M32 58V30" stroke="#5a4028" stroke-width="4"/><path d="M32 34c-14 0-20-10-18-22 12 0 18 8 18 22zM32 30c12 0 18-8 16-18-10 0-16 6-16 18z" fill="url(#wg)" stroke="#1e3010" stroke-width="2"/>`,
  // the Wellwrought's: a warding skin, a draw of aether, a pull to the centre, a storm called, a jet of ley
  ward: `<path d="M32 6l22 8v16c0 14-10 24-22 28C20 54 10 44 10 30V14z" fill="#2e5a3e" stroke="#0e1e14" stroke-width="3"/><path d="M32 14l14 5v11c0 9-6 16-14 19-8-3-14-10-14-19V19z" fill="none" stroke="#5adcb0" stroke-width="3"/>`,
  siphon: `<path d="M12 12c10 10 30 10 40 0" fill="none" stroke="#5adcb0" stroke-width="4"/><path d="M32 18v28" stroke="#5adcb0" stroke-width="5"/><path d="M22 40l10 12 10-12z" fill="#5adcb0" stroke="#0e2a20" stroke-width="2"/><circle cx="32" cy="58" r="4" fill="#a8f4d8"/>`,
  undertow: `<g fill="none" stroke-linecap="round"><path d="M32 32m-22 0a22 22 0 1 1 44 0" stroke="#2aa880" stroke-width="4"/><path d="M32 32m-14 0a14 14 0 1 1 28 0" stroke="#5adcb0" stroke-width="4"/><path d="M32 32m-6 0a6 6 0 1 1 12 0" stroke="#a8f4d8" stroke-width="4"/></g><path d="M8 36l6-6 6 6M44 36l6-6 6 6" fill="none" stroke="#a8f4d8" stroke-width="3"/>`,
  callstorm: `<path d="M14 30c-6 0-8-10 0-12 0-8 12-12 18-6 6-6 18-2 16 6 8 2 6 12-2 12z" fill="#3a3f4a" stroke="#14161c" stroke-width="2"/><path d="M34 30l-8 14h8l-6 14 16-20h-8l6-8z" fill="#5adcb0" stroke="#0e2a20" stroke-width="2"/>`,
  sluice: `<path d="M8 22h14v20H8z" fill="#7e6640" stroke="#2a1e10" stroke-width="2"/><path d="M22 26h36v12H22z" fill="#5adcb0"/><path d="M22 29h36v6H22z" fill="#a8f4d8"/><path d="M56 22l6 10-6 10" fill="none" stroke="#a8f4d8" stroke-width="3"/>`,
  awaken: `<path d="M22 60V34c-8-2-14-10-12-20 6 6 10 6 12 2-4-6-2-12 4-14 0 6 4 8 6 8 2-4 6-6 10-4-4 4-2 8 2 10 4-2 8 0 10 4-6 2-8 8-12 12v32z" fill="#5a4630" stroke="#1e140a" stroke-width="2"/><circle cx="28" cy="30" r="3" fill="#c8f070"/><circle cx="38" cy="30" r="3" fill="#c8f070"/><path d="M27 40q6 4 12 0" stroke="#1e140a" stroke-width="2.5" fill="none"/>`,
  // the Pedlar's wares: a rolled scroll on its wax seal, the mark of what it does beside it
  ware_farsight: scroll('#4a6a9a', `<circle cx="46" cy="18" r="9" fill="#e8e0c8" stroke="#222" stroke-width="2"/><circle cx="46" cy="18" r="4" fill="#3a5a8a"/>`),
  ware_mending: scroll('#4a7a3a', `<path d="M42 8h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#a8d070" stroke="#1e3010" stroke-width="2"/>`),
  ware_stride: scroll('#8a6a2a', `<path d="M38 6h10v14l10 4v8H36z" fill="#7a5434" stroke="#2a1606" stroke-width="2"/><path d="M28 14h6M26 22h8M28 30h6" stroke="#e8c560" stroke-width="3" stroke-linecap="round"/>`),
  stealwarmth: `<defs><radialGradient id="sw" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#ffe0a0"/><stop offset=".5" stop-color="#e07020"/><stop offset="1" stop-color="#7a2a08"/></radialGradient></defs><path d="M14 58V34c0-4 6-4 6 0v-8c0-4 6-4 6 0v-4c0-4 6-4 6 0v4c0-4 6-4 6 0v14l4-4c3-3 7 1 5 4L36 58z" fill="#a6a5b0" stroke="#1e1a28" stroke-width="2"/><path d="M26 24C30 16 40 18 44 12" stroke="#b080ff" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="47" cy="13" r="10" fill="url(#sw)"/>`,
  whiteout: `<g fill="#dfe6ea" stroke="#77838c" stroke-width="2"><circle cx="20" cy="36" r="12"/><circle cx="36" cy="28" r="15"/><circle cx="46" cy="40" r="11"/><path d="M10 44h46v8H10z" stroke="none"/></g><path d="M14 30c8-6 20 4 30-2M18 44c10 4 22-4 32 2" stroke="#9ca8b0" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="30" cy="38" r="3" fill="#7a4ad0"/><circle cx="40" cy="38" r="3" fill="#7a4ad0"/>`,
  opensky: `<rect x="6" y="6" width="52" height="20" fill="#1e1a28"/><path d="M8 18l10-6 6 6 8-10 6 8 8-6 10 6" fill="none" stroke="#e0c8ff" stroke-width="3" stroke-linejoin="bevel"/><path d="M18 18l-6 40M32 14v44M46 18l6 40" stroke="#b080ff" stroke-width="4" opacity=".8"/><path d="M25 16l-3 42M39 16l3 42" stroke="#7a4ad0" stroke-width="2"/>`,
  longwinter: `<g stroke="#dae6ec" stroke-width="5" stroke-linecap="round"><path d="M32 4v56M8 18l48 28M8 46l48-28"/></g><g stroke="#56646e" stroke-width="2" stroke-linecap="round"><path d="M32 12l-6-6M32 12l6-6M32 52l-6 6M32 52l6 6M14 22l-8 0M50 42l8 0M14 42l-8 0M50 22l8 0"/></g><circle cx="32" cy="32" r="7" fill="#b080ff" stroke="#302842" stroke-width="2"/>`,
  // the Mouth's Hand: a great pale hand walking on its fingers under a split sky
  hand: `<path d="M8 6l10 10M56 6L46 16" stroke="#8f8ac8" stroke-width="3" stroke-linecap="round"/><path d="M20 22c0-6 24-6 24 0v8c0 4-2 6-4 8l-2 18h-4l-1-16-2 16h-4l-1-16-2 16h-4l-2-18c-2-2-4-4-4-8z" fill="#d8dce6" stroke="#2a2838" stroke-width="2" stroke-linejoin="round"/><path d="M44 28l8 8-2 4-8-6" fill="#c8ccd8" stroke="#2a2838" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="26" r="2.5" fill="#6a5aa8"/>`,
  // the Rimeswarm (Swarm.ts; docs/factions/ART-BIBLE.md §1): violet chitin under bone plate, ice for every point, the
  // Mouth's light deep in every hollow, a crust of rime under all of it
  // a Maw's lip, its throat lit from below, three fat grubs wriggling on the crust
  larvae: `<defs>${swarmG}</defs>${lip(52)}${grub(2, 42, 0, 1.35)}${grub(20, 30, 1, 1.35)}${grub(38, 43, 1, 1.35)}`,
  // the throat heaving: the Mouth's light thrown up out of the lip, three grubs flung out with it
  spawnlarvae: `<defs>${swarmG}</defs><path d="M32 46L20 6h24z" fill="url(#sl)" opacity=".85"/><path d="M32 44l-5-30h10z" fill="#e0c8ff" opacity=".7"/>${lip(52)}${grub(4, 40, 1)}${grub(40, 38, 0)}${grub(42, 18, 1, 0.75)}${grub(8, 16, 0, 0.7)}`,
  // a Rime Tumour: a pale growth on the frost, banded in plate, a violet pore at its crown, frost veins running out
  tumour: `<defs>${swarmG}</defs><ellipse cx="32" cy="52" rx="28" ry="9" fill="url(#sr)" stroke="#120e18" stroke-width="2"/><path d="M8 52l-4 2M14 56l-6 4M50 56l8 4M56 51l5 1M32 61v-4" stroke="#2e3440" stroke-width="2.5"/><path d="M14 52c-2-14 6-30 18-34 12 4 20 20 18 34z" fill="url(#sc)" stroke="#120e18" stroke-width="2.5"/><path d="M17 40c8-5 22-5 30 0M16 47c9-4 23-4 32 0" fill="none" stroke="url(#sp)" stroke-width="5"/><path d="M18 38c8-4 20-4 28 0" fill="none" stroke="#cac9d2" stroke-width="1.5"/><ellipse cx="32" cy="24" rx="6" ry="4" fill="#0e0c14" stroke="#7a5062" stroke-width="2"/><ellipse cx="32" cy="24.5" rx="3" ry="2" fill="url(#sg)"/><path d="M20 30l-3-7M44 30l3-7" stroke="url(#si)" stroke-width="3" stroke-linecap="round"/>`,
  // Consume: a Rimeling unravelling into three violet threads drawn up into the Defroster's light
  consume: `<defs>${swarmG}</defs><circle cx="46" cy="16" r="12" fill="url(#sl)" opacity=".55"/><g fill="none" stroke-linecap="round"><path d="M18 46C16 30 30 22 42 18" stroke="#4a2a8a" stroke-width="6"/><path d="M18 46C16 30 30 22 42 18" stroke="#b080ff" stroke-width="2.5"/><path d="M24 48C30 36 36 30 46 20" stroke="#4a2a8a" stroke-width="5"/><path d="M24 48C30 36 36 30 46 20" stroke="#e0c8ff" stroke-width="2"/><path d="M28 52C38 46 44 36 48 22" stroke="#4a2a8a" stroke-width="5"/><path d="M28 52C38 46 44 36 48 22" stroke="#b080ff" stroke-width="2"/></g><circle cx="46" cy="16" r="6" fill="url(#sg)" stroke="#2a1648" stroke-width="2"/><path d="M6 58c0-8 6-14 14-14s12 6 12 14z" fill="url(#sc)" stroke="#120e18" stroke-width="2.5"/><path d="M10 50c4-3 12-3 16 0" fill="none" stroke="url(#sp)" stroke-width="3"/><path d="M10 46l-4-10 6 6M28 46l4-10-6 6" fill="url(#si)" stroke="#120e18" stroke-width="1.5" stroke-linejoin="round"/><circle cx="16" cy="54" r="1.8" fill="#e0c8ff"/><g fill="#7a4ad0"><circle cx="34" cy="44" r="2"/><circle cx="12" cy="40" r="1.5"/><circle cx="38" cy="52" r="1.5"/></g>`,
  // the cocoon: an egg of rime bound in violet veins, split at the crown, an ice claw and the Mouth's light inside
  morph: `<defs>${swarmG}</defs><ellipse cx="32" cy="58" rx="20" ry="4" fill="#2e3440"/><path d="M32 6c14 4 22 18 20 32-2 12-10 20-20 22-10-2-18-10-20-22C10 24 18 10 32 6z" fill="url(#sk)" stroke="#120e18" stroke-width="2.5"/><path d="M16 22c10 6 22 6 32 0M13 34c12 6 26 6 38 0M15 46c10 5 24 5 34 0" fill="none" stroke="#4a3e66" stroke-width="3"/><path d="M17 21c10 5 20 5 30 0" fill="none" stroke="#8e84b8" stroke-width="1.2"/><path d="M24 10l5 8 4-6 3 8 5-6" fill="#0e0c14" stroke="#120e18" stroke-width="2" stroke-linejoin="bevel"/><path d="M28 18l2 10 4-9z" fill="url(#sg)"/><path d="M36 6l6-6 0 10-5 6z" fill="url(#si)" stroke="#120e18" stroke-width="1.5" stroke-linejoin="round"/><circle cx="31" cy="34" r="4" fill="#7a4ad0" opacity=".55"/>`,
  // Burrow: a back of plated chitin going under the crust, ice spines up through it, clods thrown up round it
  burrow: `<defs>${swarmG}</defs><path d="M2 46c6-4 14-6 20-4 4-12 16-14 24-6 6-2 14 0 16 6v14H2z" fill="url(#sd)" stroke="#120e18" stroke-width="2"/><path d="M14 48c2-12 12-20 22-20s18 8 20 20z" fill="url(#sc)" stroke="#120e18" stroke-width="2.5"/><path d="M20 44c6-8 22-8 30 0M24 38c4-5 14-5 20 0" fill="none" stroke="url(#sp)" stroke-width="4"/><path d="M2 48c8-2 18 4 26 0s20-4 34 0" fill="none" stroke="url(#sr)" stroke-width="4"/><path d="M22 34l-6-20 10 16zM34 28l0-22 6 20zM46 34l8-18-2 20z" fill="url(#si)" stroke="#120e18" stroke-width="1.5" stroke-linejoin="round"/><g fill="#5a4632" stroke="#120e18" stroke-width="1.5"><circle cx="8" cy="30" r="3"/><circle cx="58" cy="28" r="2.5"/><circle cx="12" cy="18" r="2"/></g><path d="M50 12l3 3M56 18l2-3" stroke="#a8b2b8" stroke-width="2.5" stroke-linecap="round"/>`,
  // the Speaker's Slap: an open palm and the sting of it
  slap: `<path d="M18 50l-6-22c-1-4 4-5 5-1l4 12V14c0-4 5-4 5 0v18-22c0-4 5-4 5 0v22-20c0-4 5-4 5 0v20-14c0-4 5-4 5 0v22c0 8-4 14-12 14h-6c-3 0-4-1-5-4z" fill="#d8dce6" stroke="#2a2838" stroke-width="2" stroke-linejoin="round"/><path d="M50 18l8-4M52 28l9 0M50 38l8 4" stroke="#e8c060" stroke-width="3" stroke-linecap="round"/>`,
  hull: `<defs>${woodG('w')}${metal('m')}</defs><path d="M6 30h52l-8 18H14z" fill="url(#w)" stroke="#3a2412" stroke-width="2"/><path d="M10 38h44" stroke="url(#m)" stroke-width="4"/><path d="M30 6v24M30 8l16 14H30" fill="#eee" stroke="#555"/>`,
  // the Free Companies: a priced tag, a coin purse, a sealed writ, two coins, iron spikes, a packed bundle
  appraise: `<path d="M10 30L30 10h20v20L30 50z" fill="#b08848" stroke="#2a1c10" stroke-width="2.5"/><circle cx="42" cy="18" r="4" fill="#2a1c10"/><path d="M22 34h12M26 28h12" stroke="#5a3a18" stroke-width="3"/>`,
  paywounded: `<path d="M18 22c-8 8-10 30 14 32 24-2 22-24 14-32z" fill="#6a4a2a" stroke="#1e140a" stroke-width="2.5"/><path d="M22 22l10-10 10 10" fill="none" stroke="#1e140a" stroke-width="3"/><circle cx="32" cy="38" r="7" fill="#d8b040" stroke="#5a4010" stroke-width="2"/><path d="M48 12v12M42 18h12" stroke="#e8e0c0" stroke-width="4"/>`,
  writ: `<rect x="12" y="8" width="34" height="46" rx="3" fill="#cfc2a0" stroke="#2a1c10" stroke-width="2.5"/><path d="M18 18h22M18 26h22M18 34h14" stroke="#5a4a30" stroke-width="3"/><circle cx="42" cy="48" r="8" fill="#a83020" stroke="#3a0a08" stroke-width="2"/>`,
  doublepay: `<circle cx="24" cy="36" r="14" fill="#c8a040" stroke="#4a3010" stroke-width="2.5"/><circle cx="40" cy="26" r="14" fill="#e0bc58" stroke="#4a3010" stroke-width="2.5"/><path d="M36 20h8M36 26h8M36 32h8" stroke="#6a4a14" stroke-width="2.5"/>`,
  // the Company of Zeroes (ART-BIBLE §6): a shell coming down on the slant, smoking, onto a burst
  barrage: `<path d="M6 6l24 24" stroke="#5a564e" stroke-width="10" stroke-linecap="round" opacity=".55"/><path d="M8 8l22 22" stroke="#b4aea2" stroke-width="5" stroke-linecap="round"/><path d="M36 50l-6 10 10-6 8 8-1-11 11-2-10-5 4-10-9 6-4-9-2 10z" fill="#e0a040" stroke="#4a2a0a" stroke-width="2" stroke-linejoin="round"/><circle cx="34" cy="34" r="9" fill="#2e3438" stroke="#0e0c0a" stroke-width="2.5"/><circle cx="31" cy="31" r="3" fill="#8a9296"/><path d="M40 28l4-4" stroke="#ffd870" stroke-width="3" stroke-linecap="round"/>`,
  // the white flag carried at a run: the squad falls back
  retreat: `<path d="M4 30h12M2 38h10M6 46h10" stroke="#c8c0a8" stroke-width="3" stroke-linecap="round"/><path d="M22 60L36 6" stroke="#1e140a" stroke-width="7" stroke-linecap="round"/><path d="M22 60L36 6" stroke="#a5713e" stroke-width="3.5" stroke-linecap="round"/><path d="M36 8c8 4 14-2 24 2l-4 22c-9-4-15 2-25-2z" fill="#ece6d4" stroke="#2a2418" stroke-width="2.5" stroke-linejoin="round"/><path d="M38 18c7 3 12-2 19 1M36 26c7 3 12-2 19 1" fill="none" stroke="#b4ac98" stroke-width="2"/>`,
  // the purse strapped shut: no man bought back till it's let go
  hold: `<path d="M14 30c-6 8-6 22 2 28h32c8-6 8-20 2-28z" fill="#6e4c2a" stroke="#20140c" stroke-width="2.5"/><path d="M22 30c-2-6 0-12 4-14h12c4 2 6 8 4 14" fill="#5a3e22" stroke="#20140c" stroke-width="2.5"/><circle cx="26" cy="12" r="5" fill="#c49a38" stroke="#4a3010" stroke-width="2"/><circle cx="38" cy="10" r="5" fill="#e0c060" stroke="#4a3010" stroke-width="2"/><path d="M8 40h48" stroke="#20140c" stroke-width="8"/><path d="M8 40h48" stroke="#9a7a4a" stroke-width="4"/><rect x="26" y="34" width="12" height="12" fill="#c49a38" stroke="#20140c" stroke-width="2.5"/><path d="M30 40h4" stroke="#20140c" stroke-width="2"/>`,
  // a Contract: the scroll under a madder seal, the company's coin struck over it
  contract: scroll('#7a3a2a', `<circle cx="46" cy="18" r="12" fill="#c49a38" stroke="#4a3010" stroke-width="2.5"/><ellipse cx="46" cy="18" rx="4" ry="6" fill="none" stroke="#6e4c10" stroke-width="3"/>`),
  callin: `<path d="M10 54V14l20 8-20 8" fill="#b08848" stroke="#2a1c10" stroke-width="2.5"/><path d="M10 14v44" stroke="#3a2a1a" stroke-width="4"/><g fill="#5a4632" stroke="#1e140a" stroke-width="2"><circle cx="40" cy="44" r="9"/><circle cx="52" cy="36" r="6"/></g><path d="M34 40l12 8M48 32l8 8" stroke="#c8c0a8" stroke-width="2"/>`,
  skill: `<path d="M32 6l7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 24l17-2z" fill="#d8b040" stroke="#4a3010" stroke-width="2.5"/>`,
  charge: `<path d="M6 44c10-2 16-12 26-14l14-14 6 6-12 14c-2 10-12 16-14 26z" fill="#6a5440" stroke="#1e140a" stroke-width="2.5"/><path d="M40 10l14-4-4 14" fill="none" stroke="#c8c8cc" stroke-width="3.5"/>`,
  watch: `<g stroke="#1e140a" stroke-width="2.5"><path d="M8 30h26" stroke="#5a4632" stroke-width="5"/><path d="M30 18c6 4 6 20 0 24" fill="none" stroke="#9a9aa0" stroke-width="4"/></g><circle cx="48" cy="20" r="7" fill="#c8a040" stroke="#4a3010" stroke-width="2"/><path d="M42 40l14 14M56 40L42 54" stroke="#c8c8cc" stroke-width="3"/>`,
  last: `<rect x="14" y="8" width="36" height="48" rx="3" fill="#cfc2a0" stroke="#2a1c10" stroke-width="2.5"/><path d="M20 18h24M20 26h24M20 34h16" stroke="#5a4a30" stroke-width="3"/><path d="M22 46l8 6 14-14" fill="none" stroke="#a83020" stroke-width="4"/>`,
  // the Night Elms (ART-BIBLE §3: moonlight is lavender-silver): stars falling slant out of the night onto the ground
  starfell: `<path d="M16 8a11 11 0 1 0 12 17a9 9 0 1 1-12-17z" fill="#e6e0fa" stroke="#302650" stroke-width="2"/><g stroke-linecap="round"><path d="M56 4L36 40" stroke="#4c3e82" stroke-width="7"/><path d="M56 4L36 40" stroke="#b4a6ea" stroke-width="3"/><path d="M44 10L24 50" stroke="#4c3e82" stroke-width="6"/><path d="M44 10L24 50" stroke="#8070c4" stroke-width="2.5"/><path d="M62 22L48 50" stroke="#4c3e82" stroke-width="5"/><path d="M62 22L48 50" stroke="#b4a6ea" stroke-width="2"/></g><circle cx="36" cy="40" r="5" fill="#f4f0ff" stroke="#4c3e82" stroke-width="2"/><circle cx="24" cy="50" r="4" fill="#e6e0fa" stroke="#4c3e82" stroke-width="2"/><circle cx="48" cy="50" r="3.5" fill="#e6e0fa" stroke="#4c3e82" stroke-width="2"/><path d="M8 58h52" stroke="#2e241a" stroke-width="5"/>`,
  // the Whisp bursting: a white-lavender star of light
  detonate: `<defs><radialGradient id="dt" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#e6e0fa"/><stop offset="1" stop-color="#8070c4"/></radialGradient></defs><path d="M32 2l6 18 18-8-10 16 16 6-18 4 8 18-16-10-4 16-4-16-16 10 8-18-18-4 16-6-10-16 18 8z" fill="url(#dt)" stroke="#4c3e82" stroke-width="2"/><circle cx="32" cy="32" r="7" fill="#ffffff"/>`,
  // an ancient eating a tree: a night-leaf crown with a bite out of it, leaves flying
  eattree: `<defs><mask id="bt"><rect width="64" height="64" fill="#fff"/><circle cx="50" cy="14" r="10" fill="#000"/><circle cx="54" cy="28" r="7" fill="#000"/></mask></defs><path d="M27 60V36h10v24z" fill="#544434" stroke="#1e1812" stroke-width="2"/><g mask="url(#bt)"><circle cx="32" cy="24" r="20" fill="#4a5862" stroke="#1c2026" stroke-width="2"/><circle cx="26" cy="18" r="7" fill="#627078"/></g><path d="M56 6l4-3M60 18l3 1M52 40l4 3" stroke="#627078" stroke-width="3" stroke-linecap="round"/>`,
  // the Druid of the Clause into bear shape and back: a bear's head under the leaf hood; the hooded druid
  bearshape: `<circle cx="15" cy="16" r="8" fill="#3c2e24" stroke="#1a1412" stroke-width="2"/><circle cx="49" cy="16" r="8" fill="#3c2e24" stroke="#1a1412" stroke-width="2"/><ellipse cx="32" cy="34" rx="22" ry="20" fill="#524032" stroke="#1a1412" stroke-width="2"/><ellipse cx="32" cy="45" rx="11" ry="8" fill="#7a6854"/><ellipse cx="32" cy="40" rx="4.5" ry="3" fill="#101010"/><circle cx="22" cy="30" r="2.5" fill="#e6e0fa"/><circle cx="42" cy="30" r="2.5" fill="#e6e0fa"/><path d="M12 22q20-18 40 0q-20-8-40 0z" fill="#4a5862" stroke="#1c2026" stroke-width="2"/><path d="M24 12l2-6 3 6M34 11l3-7 2 7" fill="#627078"/>`,
  druidshape: `<path d="M32 6c14 0 22 12 22 26v26H10V32C10 18 18 6 32 6z" fill="#36424c" stroke="#1c2026" stroke-width="2"/><path d="M20 30q12-10 24 0v18H20z" fill="#1c2026"/><ellipse cx="32" cy="38" rx="6" ry="7" fill="#948682"/><path d="M26 36h4M34 36h4" stroke="#302650" stroke-width="2"/><path d="M14 14l-4-8 8 4M50 14l4-8-8 4M32 6v-4" stroke="#627078" stroke-width="3" stroke-linecap="round"/><path d="M44 58l14-40" stroke="#a09484" stroke-width="3"/><path d="M58 18l-4-6M58 18l2-7M58 18l5-3" stroke="#c4baa0" stroke-width="2"/>`,
  pack: `<path d="M8 40l24-28 24 28z" fill="#8a7e64" stroke="#2a1c10" stroke-width="2.5"/><rect x="10" y="40" width="44" height="8" fill="#5a4632" stroke="#2a1c10" stroke-width="2"/><circle cx="18" cy="52" r="6" fill="#3a2a1a" stroke="#1a1008" stroke-width="2"/><circle cx="46" cy="52" r="6" fill="#3a2a1a" stroke="#1a1008" stroke-width="2"/><path d="M32 12v-6M32 6h10l-4 3 4 3H32" fill="#b08848" stroke="#2a1c10" stroke-width="1.5"/>`,
  // ---- the stat strip (src/ui/selCard.ts): an armour class, a damage kind, and the plain stats, baked small (STAT_PX) ----
  // Light: a quilted leather jerkin, sleeveless, laced at the throat
  'arm-light': `<defs><linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8a868"/><stop offset=".55" stop-color="#9a6a38"/><stop offset="1" stop-color="#5a3a1c"/></linearGradient></defs><path d="M14 12l10-5q8 7 16 0l10 5 4 14-6 2v28H16V28l-6-2z" fill="url(#l)" stroke="#24160a" stroke-width="3" stroke-linejoin="round"/><path d="M24 20v34M40 20v34M16 38h32" stroke="#4a2c12" stroke-width="3.5"/><path d="M27 9l5 9 5-9" fill="none" stroke="#f0dcb0" stroke-width="3"/>`,
  // Mail: a long-sleeved hauberk to the knee, its rings a dark stipple on grey steel
  'arm-mail': `<defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2e4e6"/><stop offset=".5" stop-color="#9aa0a8"/><stop offset="1" stop-color="#4c525a"/></linearGradient><pattern id="r" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="url(#m)"/><circle cx="3" cy="3" r="1.6" fill="#2a2e34"/></pattern></defs><path d="M20 6h24l14 12 2 20-8 2-2-14v32l4 4H12l4-4V26l-2 14-8-2 2-20z" fill="url(#r)" stroke="#16181c" stroke-width="3" stroke-linejoin="round"/><path d="M24 6q8 8 16 0" fill="none" stroke="#f4f4f0" stroke-width="3"/><path d="M18 46h28" stroke="#c8a050" stroke-width="4"/>`,
  // Plate: a great helm, its eye slit and breaths dark, a gilt ridge down the face
  'arm-plate': `<defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a4a6a"/><stop offset=".35" stop-color="#c8d6f0"/><stop offset=".6" stop-color="#7a8cb4"/><stop offset="1" stop-color="#2a3450"/></linearGradient></defs><path d="M14 20q0-15 18-15t18 15v30q0 9-9 9H23q-9 0-9-9z" fill="url(#p)" stroke="#121620" stroke-width="3"/><rect x="16" y="25" width="32" height="6" fill="#0c0e14"/><path d="M32 6v19M32 31v25" stroke="#e4ecf8" stroke-width="3"/><circle cx="23" cy="42" r="2" fill="#0c0e14"/><circle cx="23" cy="49" r="2" fill="#0c0e14"/><circle cx="41" cy="42" r="2" fill="#0c0e14"/><circle cx="41" cy="49" r="2" fill="#0c0e14"/>`,
  // Fortified: a stone tower's crown, crenellated, coursed, with its door
  'arm-fortified': `<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8cfbc"/><stop offset=".5" stop-color="#9a907e"/><stop offset="1" stop-color="#57503f"/></linearGradient></defs><path d="M8 22V10h10v6h8v-6h12v6h8v-6h10v12l-4 4v32H12V26z" fill="url(#f)" stroke="#1c1810" stroke-width="3" stroke-linejoin="round"/><path d="M12 34h40M12 46h40M24 26v8M40 26v8M32 34v12M20 46v12M44 46v12" stroke="#3e372a" stroke-width="2.5"/><path d="M26 58V50q6-6 12 0v8z" fill="#1a140c"/>`,
  // Blade: a straight sword, steel and gilt, point up and right
  'dmg-blade': `<defs>${metal('b')}${goldG('h')}</defs><g transform="rotate(45 32 32)"><path d="M28 42V12l4-9 4 9v30z" fill="url(#b)" stroke="#16181c" stroke-width="2.5"/><path d="M32 6v34" stroke="#f4f4f0" stroke-width="2"/><rect x="17" y="41" width="30" height="7" rx="2" fill="url(#h)" stroke="#2a1c08" stroke-width="2.5"/><rect x="28.5" y="48" width="7" height="10" fill="#6a2a1c" stroke="#24100a" stroke-width="2"/><circle cx="32" cy="61" r="4.5" fill="url(#h)" stroke="#2a1c08" stroke-width="2"/></g>`,
  // Pierce: an arrow in flight, a steel bodkin and green fletching
  'dmg-pierce': `<defs>${metal('a')}</defs><g transform="rotate(45 32 32)"><rect x="29" y="14" width="6" height="40" fill="#a87a44" stroke="#2a1a0a" stroke-width="2"/><path d="M32 1l9 16h-18z" fill="url(#a)" stroke="#16181c" stroke-width="2.5"/><path d="M29 44l-9 8v10l9-8zM35 44l9 8v10l-9-8z" fill="#7ab850" stroke="#1c2a10" stroke-width="2.5"/></g>`,
  // Siege: a stone shot trailing fire
  'dmg-siege': `<defs><radialGradient id="s" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#d8d0c0"/><stop offset=".5" stop-color="#7a7266"/><stop offset="1" stop-color="#2a2620"/></radialGradient></defs><path d="M6 56l18-26 10 10zM4 44l18-20 6 8zM18 60l12-22 8 8z" fill="#f08a2a" stroke="#5a1e08" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 50l12-16 6 6z" fill="#ffd860"/><circle cx="40" cy="24" r="17" fill="url(#s)" stroke="#16120c" stroke-width="3"/><path d="M34 16l6 4M44 30l5-2" stroke="#2a2620" stroke-width="2.5"/>`,
  // Ley: a four-pointed star of aether, white at the heart
  'dmg-ley': `<defs><radialGradient id="v" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#d8b8ff"/><stop offset=".7" stop-color="#9a5af0"/><stop offset="1" stop-color="#4a2090"/></radialGradient></defs><path d="M32 2l7 23 23 7-23 7-7 23-7-23-23-7 23-7z" fill="url(#v)" stroke="#22104a" stroke-width="3" stroke-linejoin="round"/><circle cx="52" cy="12" r="3.5" fill="#d8b8ff"/><circle cx="12" cy="52" r="3" fill="#b080ff"/>`,
  // Range: a butt's rings, an arrow home in the gold
  'st-range': `<circle cx="30" cy="34" r="25" fill="#e8dcc0" stroke="#2a2014" stroke-width="3"/><circle cx="30" cy="34" r="17" fill="#b8402a"/><circle cx="30" cy="34" r="9" fill="#e8c860"/><path d="M30 34L58 6" stroke="#6a4420" stroke-width="5"/><path d="M52 4l10 2-2 10z" fill="#e8e0c8" stroke="#2a2014" stroke-width="2"/>`,
  // Sight: an open eye
  'st-sight': `<path d="M2 32q30-30 60 0-30 30-60 0z" fill="#eae4d6" stroke="#1a1814" stroke-width="3.5"/><circle cx="32" cy="32" r="13" fill="#3aa0c8" stroke="#10303e" stroke-width="2.5"/><circle cx="32" cy="32" r="6" fill="#0c1014"/><circle cx="27" cy="27" r="3" fill="#ffffff"/>`,
  // Speed: a riding boot, a wing at its heel
  'st-speed': `<path d="M4 22q12-4 18 6-8 2-18-6zM2 32q12-2 18 8-10 0-18-8z" fill="#f0ece0" stroke="#3a3830" stroke-width="2.5" stroke-linejoin="round"/><path d="M26 4h18v30l14 8q4 2 4 8v6H22l-2-8 6-6z" fill="#8a5a2e" stroke="#24160a" stroke-width="3" stroke-linejoin="round"/><path d="M26 12h18" stroke="#c89858" stroke-width="4"/><path d="M22 56h40" stroke="#24160a" stroke-width="4"/>`,
  // Supply: the top bar's basket of fruit, drawn at the strip's size
  'st-supply': `<path d="M8 28h48l-6 28H14z" fill="#8a5a2a" stroke="#2a1608" stroke-width="3" stroke-linejoin="round"/><path d="M12 38h40M14 47h36" stroke="#5a3616" stroke-width="2.5"/><circle cx="22" cy="23" r="9" fill="#d8402a" stroke="#4a1208" stroke-width="2.5"/><circle cx="38" cy="21" r="10" fill="#e6b830" stroke="#5a400a" stroke-width="2.5"/><path d="M30 18q4-12 16-12" stroke="#4a8a2a" stroke-width="4" fill="none"/>`,
};

const baked = new Map<string, string>();

/** Turn the painted SVG glyphs into 64px pixel art (posterized, graded, ink-outlined), the icon box's own size. */
export async function bakeGlyphs(gently = false): Promise<void> {
  const jobs: (() => Promise<void>)[] = [];
  for (const name of Object.keys(G))
    for (const level of name in STAT_ACCENT ? [0] : [0, 1, 2, 3])
      jobs.push(
        () => new Promise<void>((res) => {
          const img = new Image();
          img.onload = () => {
            // baked at the icon box's full 64px: the HUD runs a pixel scale finer than the world (a stat at its slot's)
            const N = name in STAT_ACCENT ? STAT_PX : 64;
            const c = document.createElement('canvas');
            c.width = c.height = N;
            const ctx = c.getContext('2d')!;
            ctx.drawImage(img, 0, 0, N, N);
            const d = ctx.getImageData(0, 0, N, N);
            const a = d.data;
            for (let k = 0; k < N * N; k++) {
              if (a[k * 4 + 3] < 110) {
                a[k * 4 + 3] = 0;
                continue;
              }
              a[k * 4 + 3] = 255;
              for (let ch = 0; ch < 3; ch++) a[k * 4 + ch] = Math.min(255, Math.round(a[k * 4 + ch] / 40) * 40);
              // through the same grade as the unit and building icons beside them (raw white steel and
              // bright gold read as placeholders on the card)
              const [r, g, bl] = grade(a[k * 4], a[k * 4 + 1], a[k * 4 + 2]);
              a[k * 4] = r;
              a[k * 4 + 1] = g;
              a[k * 4 + 2] = bl;
            }
            // 1px ink outline around the silhouette
            const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && a[(y * N + x) * 4 + 3] === 255;
            const ink: number[] = [];
            for (let y = 0; y < N; y++)
              for (let x = 0; x < N; x++) if (!solid(x, y) && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) ink.push(y * N + x);
            for (const k of ink) {
              a[k * 4] = a[k * 4 + 1] = a[k * 4 + 2] = 23;
              a[k * 4 + 3] = 255;
            }
            backlight(a, N, STAT_ACCENT[name]);
            ctx.putImageData(d, 0, 0);
            baked.set(`${name}:${level}`, c.toDataURL());
            res();
          };
          img.onerror = () => res();
          img.src = svgGlyph(name, level || undefined);
        }),
      );
  // gently, one at a time (behind the title): all at once, their SVGs rasterise in one long task that stalls a frame
  if (gently) for (const job of jobs) await job();
  else await Promise.all(jobs.map((job) => job()));
}

/**
 * SC2's single-read icon on a dark slot: a glyph whose body sits near the plate's value (Kesk's Flies' green,
 * a dark drum) is lifted to a readable middle value, and a stepped disc of its own accent (its most vivid
 * colour, gold for plain steel) lights the slot behind it, so each spell reads by colour as well as shape.
 */
function backlight(a: Uint8ClampedArray, N: number, accent?: [number, number, number]) {
  let sum = 0,
    n = 0;
  const vivid: [number, number, number, number][] = [];
  for (let k = 0; k < N * N; k++) {
    if (a[k * 4 + 3] !== 255) continue;
    const r = a[k * 4],
      g = a[k * 4 + 1],
      b = a[k * 4 + 2];
    if (r === 23 && g === 23 && b === 23) continue;
    sum += r * 0.3 + g * 0.59 + b * 0.11;
    n++;
    const mx = Math.max(r, g, b);
    vivid.push([mx ? ((mx - Math.min(r, g, b)) / mx) * mx : 0, r, g, b]);
  }
  if (!n) return;
  const gain = Math.min(1.7, Math.max(1, 118 / (sum / n)));
  if (gain > 1)
    for (let k = 0; k < N * N; k++)
      if (a[k * 4 + 3] === 255 && !(a[k * 4] === 23 && a[k * 4 + 1] === 23 && a[k * 4 + 2] === 23))
        for (let ch = 0; ch < 3; ch++) a[k * 4 + ch] = Math.min(255, a[k * 4 + ch] * gain);
  vivid.sort((p, q) => q[0] - p[0]);
  const top = vivid.slice(0, Math.max(1, Math.round(vivid.length * 0.15)));
  let [r, g, b] = [0, 0, 0];
  for (const p of top) (r += p[1]), (g += p[2]), (b += p[3]);
  [r, g, b] = [r / top.length, g / top.length, b / top.length];
  const mx = Math.max(r, g, b);
  // steel and bone have no colour of their own: they take the HUD's gold
  if (accent) [r, g, b] = accent;
  else if (!mx || (mx - Math.min(r, g, b)) / mx < 0.28) [r, g, b] = [224, 184, 96];
  else [r, g, b] = [r, g, b].map((c) => Math.min(255, (c * 230) / mx));
  const ringA = [0.4, 0.26, 0.13];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4;
      if (a[k + 3]) continue;
      const d = (Math.hypot(x - (N - 1) / 2, y - (N - 1) / 2) * 64) / N;
      const ring = d < 13 ? 0 : d < 21 ? 1 : d < 29 ? 2 : 3;
      if (ring > 2) continue;
      a[k] = r;
      a[k + 1] = g;
      a[k + 2] = b;
      a[k + 3] = ringA[ring] * 255;
    }
}

/** A stat glyph's size: baked at its slot's own size, one baked pixel a screen pixel, rather than a 64 shrunk. */
export const STAT_PX = 28;
/**
 * The stat glyphs, each with the colour it is known by behind it: armour classes and damage kinds told apart by
 * colour as well as shape (two of each sit side by side on a card), the plain stats in the HUD's gold.
 */
const STAT_ACCENT: Record<string, [number, number, number]> = {
  'arm-light': [214, 156, 80],
  'arm-mail': [176, 190, 210],
  'arm-plate': [96, 146, 240],
  'arm-fortified': [150, 132, 100],
  'dmg-blade': [232, 72, 60],
  'dmg-pierce': [120, 200, 84],
  'dmg-siege': [246, 140, 40],
  'dmg-ley': [176, 112, 255],
  'st-range': [224, 184, 96],
  'st-sight': [96, 196, 232],
  'st-speed': [224, 184, 96],
  'st-supply': [224, 184, 96],
};

/** Every glyph's name (tools/audit/icon-sheet.mjs draws them all). */
export const glyphNames = () => Object.keys(G);

export function glyph(name: string, level?: number): string {
  return baked.get(`${name}:${level ?? 0}`) ?? svgGlyph(name, level);
}

function svgGlyph(name: string, level?: number): string {
  const body = G[name] ?? G.move;
  const pips = level ? [...Array(level)].map((_, i) => `<rect x="${4 + i * 9}" y="54" width="7" height="7" fill="#ffd86a" stroke="#5a3a10"/>`).join('') : '';
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}${pips}</svg>`)}`;
}

/** The world grade, applied to finished HUD art so it sits with the field it stands for. */
export function gradeCanvas(c: HTMLCanvasElement) {
  const ctx = c.getContext('2d')!;
  const id = ctx.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [r, g, b] = grade(d[i], d[i + 1], d[i + 2]);
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  ctx.putImageData(id, 0, 0);
}

/** A research's glyph name: the kit it betters, or the spell it teaches. */
export function researchGlyph(k: ResearchKey, f: Faction) {
  if (k === 'bitterblood') return 'armor';
  if (k === 'exactor2') return 'harvest';
  if (k.startsWith('melee')) return 'melee';
  if (k.startsWith('armor')) return 'armor';
  if (k.startsWith('ranged')) return 'ranged';
  if (k === 'ranger') return 'ranger';
  if (k.startsWith('siege')) return 'siege';
  if (k === 'paladin') return RIDER_SPELL[f] ?? 'skill';
  return FACTION_SPELLS[f][k === 'spell2' ? 1 : 2];
}

/** What a building is making, as an icon: the unit, the building it becomes, or the research's glyph. */
export function jobIcon(q: { kind: 'unit' | 'research' | 'upgrade'; key: string }, f: Make, team: Side, size: 'sm' | 'lg' = 'sm', look = 0) {
  return q.kind === 'research' ? glyph(researchGlyph(q.key as ResearchKey, tableOf(f as Faction))) : cmdIcon(q.kind === 'unit' ? 'unit' : 'building', q.key, f, team, size, look);
}
