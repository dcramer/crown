/**
 * Weathering for painted buildings (docs/ART-DIRECTION.md: "everything is worn"):
 *
 * - Whole roofs painted in the team colour (the art pack's convention) become dark slate for the
 *   Lionguard and tarred hide for the Tuskborn. Each roof keeps a team-painted ridge, and small
 *   team pieces (banners, pennants, trims) keep their colour, so ownership still reads.
 * - Mud and grime rise from the foot of every wall; soot streaks run down from the eaves.
 * - Moss creeps over the lowest stones.
 * - Pale stone darkens to weathered granite; no plaster stays pure white.
 * - Bright yellow timber and planks go grey-brown.
 *
 * Works on finished, team-coloured art, so it applies to pack recipes and hand-drawn heroes alike.
 */
import { Pix, hash2 } from './Pix';
import { type Faction, NEUTRAL } from '../core/defs';

const hsv = (c: number): [number, number, number] => {
  const r = ((c >> 16) & 255) / 255,
    g = ((c >> 8) & 255) / 255,
    b = (c & 255) / 255;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn;
  let h = 0;
  if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(((h / 6) % 1) + 1) % 1, mx ? d / mx : 0, mx];
};
const scale = (c: number, k: number, tint = 0, t = 0) => {
  // the team placeholder (Pix TEAM_KEY) is swapped later: shading it would leave plain magenta
  if ((c & 0xfffff0) === 0xff00f0) return 0x1000000 | c;
  const ch = (sh: number) => {
    const v = ((c >> sh) & 255) * k;
    return Math.max(0, Math.min(255, Math.round(v + (((tint >> sh) & 255) - v) * t)));
  };
  return 0x1000000 | (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** Is this pixel the team colour (pack cyan for team 0, pack red for team 1)? */
export function isTeam(c: number, team: number) {
  const [h, s, v] = hsv(c);
  if (s < 0.35 || v < 0.2) return false;
  return team === 0 ? h > 0.47 && h < 0.62 : h < 0.025 || h > 0.96;
}

const SLATE = [0x1c1f26, 0x272b34, 0x333843, 0x404651, 0x4e5560];
const TAR = [0x1e1612, 0x2a1f18, 0x372a20, 0x46352a, 0x564234];
const MUD = 0x3a3024;
const SOOT = 0x15120f;
const MOSS = [0x2e3a24, 0x3c4a2e];

export function weather(src: Pix, f: Faction, team: number, seed = 0): Pix {
  const p = src.clone();
  const W = p.w,
    H = p.h;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : p.px[y * W + x]);

  // 1. team-coloured roofs → slate or tar, keeping a team ridge; small team pieces stay
  const seen = new Uint8Array(W * H);
  const roofs = new Uint8Array(W * H);
  // (neutral sites have no team paint to strip, but weather like everything else)
  for (let i = 0; i < W * H && team !== NEUTRAL; i++) {
    if (seen[i] || !p.px[i] || !isTeam(p.px[i] & 0xffffff, team)) continue;
    const comp: number[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop()!;
      comp.push(j);
      const x = j % W,
        y = (j / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (seen[k] || !p.px[k] || !isTeam(p.px[k] & 0xffffff, team)) continue;
        seen[k] = 1;
        stack.push(k);
      }
    }
    if (comp.length < 36) continue;
    const set = new Set(comp);
    const ramp = f === 'crown' ? SLATE : TAR;
    for (const j of comp) {
      const x = j % W,
        y = (j / W) | 0;
      // the ridge: the roof's top edge keeps its team paint; a Tuskborn hide roof keeps its hem
      // instead (along a dome's curved top the kept edge broke into a dashed line, like stitching)
      if (f === 'horn' ? !set.has(j + W) && !set.has(j + W - 1) && !set.has(j + W + 1) : !set.has(j - W) && y > 0) continue;
      const v = hsv(p.px[j] & 0xffffff)[2];
      const idx = Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length * 1.1 - 0.4 + (hash2(x, y, 9 + seed) - 0.5) * 0.6)));
      p.px[j] = 0x1000000 | ramp[idx];
      roofs[j] = 1;
    }
  }

  // 2. no pure white (plaster and highlights become bone); bright yellow timber and planks
  // weather to grey-brown, keeping their light-to-dark order
  for (let i = 0; i < W * H; i++) {
    const c = p.px[i];
    if (!c || roofs[i]) continue;
    const [h, s, v] = hsv(c & 0xffffff);
    if (v > 0.86 && s < 0.18) p.px[i] = scale(c & 0xffffff, 0.72, 0x9a9488, 0.3);
    // pale dressed stone darkens to weathered granite
    else if (s < 0.16 && v > 0.5) p.px[i] = scale(c & 0xffffff, 0.8, 0x5a5e66, 0.18);
    // (strongly saturated warm pixels are lamplight and forge glow, not timber: they keep)
    else if (h > 0.04 && h < 0.15 && s > 0.28 && s < 0.7 && v > 0.42 && v < 0.97) p.px[i] = scale(c & 0xffffff, 0.74, 0x6a6052, 0.35);
  }

  // 2b. the light falls from the upper left: every stone or plaster mass turns its right-hand
  // corner into shade and catches the light down its left (front-on facades never showed it)
  const edge = (x: number, y: number) => {
    const c = at(x, y);
    return !c || (c & 0xffffff) === 0x171717;
  };
  const src2 = p.px.slice();
  for (let i = 0; i < W * H; i++) {
    const c = src2[i];
    if (!c || roofs[i] || (c & 0xfffff0) === 0xff00f0) continue;
    const [, s, v] = hsv(c & 0xffffff);
    if (s > 0.25 || v < 0.25) continue;
    const x = i % W,
      y = (i / W) | 0;
    if (edge(x + 1, y)) p.px[i] = scale(c & 0xffffff, 0.72);
    else if (edge(x + 2, y)) p.px[i] = scale(c & 0xffffff, 0.84);
    else if (edge(x - 1, y)) p.px[i] = scale(c & 0xffffff, 1.12);
  }

  // 3. soot streaks from the eaves: a few columns darken for a stretch below each roof's lower edge
  for (let x = 0; x < W; x++) {
    if (hash2(x, seed, 31) > 0.3) continue;
    let y = H - 1;
    while (y > 0 && !roofs[y * W + x]) y--;
    if (y <= 0) continue;
    const len = 3 + Math.floor(hash2(x, seed, 32) * 7);
    for (let k = 1; k <= len; k++) {
      const j = (y + k) * W + x;
      if (y + k >= H || !p.px[j] || roofs[j]) continue;
      if ((x + y + k) % 2 === 0 || k < len / 2) p.px[j] = scale(p.px[j] & 0xffffff, 0.72, SOOT, 0.2);
    }
  }

  // 4. mud and grime rising from the foot of each column, dithered; moss on the low stones
  for (let x = 0; x < W; x++) {
    let foot = H - 1;
    while (foot > 0 && !at(x, foot)) foot--;
    if (foot <= 0) continue;
    const rise = 5 + Math.floor(hash2(x >> 1, seed, 33) * 6);
    for (let k = 0; k < rise; k++) {
      const y = foot - k;
      const j = y * W + x;
      const c = p.px[j];
      if (!c || roofs[j]) continue;
      const t = 1 - k / rise;
      const d = (hash2(x, y, 34 + seed) + ((x + y) & 1) * 0.25) / 1.25;
      if (d < t * 0.9) p.px[j] = scale(c & 0xffffff, 0.78, MUD, 0.35 * t);
      const [, s, v] = hsv(c & 0xffffff);
      if (f === 'crown' && s < 0.2 && v > 0.3 && v < 0.85 && k > 1 && hash2(x, y, 35 + seed) < 0.07) p.px[j] = 0x1000000 | MOSS[(x + y) & 1];
    }
  }

  // 5. stains: a few dark blotches on large walls
  for (let n = 0; n < 4; n++) {
    const cx = Math.floor(hash2(n, seed, 40) * W),
      cy = Math.floor(H * (0.35 + hash2(n, seed, 41) * 0.5)),
      r = 2 + hash2(n, seed, 42) * 3;
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const j = y * W + x;
        if (x < 0 || y < 0 || x >= W || y >= H || !p.px[j] || roofs[j]) continue;
        const dd = Math.hypot(x - cx, y - cy) / r;
        if (dd < 1 && hash2(x, y, 43 + seed) > dd) p.px[j] = scale(p.px[j] & 0xffffff, 0.86, SOOT, 0.1);
      }
  }
  // nothing in the world is pure black: neutral near-blacks (the art's ink, and colours a darkening
  // pass multiplied toward zero) become the direction's deep warm brown-black
  for (let i = 0; i < W * H; i++) {
    const c = p.px[i] & 0xffffff;
    if (!p.px[i]) continue;
    const r = c >> 16,
      g = (c >> 8) & 255,
      b = c & 255;
    if (r < 0x22 && g < 0x22 && b < 0x24 && Math.abs(r - b) < 8) p.px[i] = 0x1000000 | 0x221a14;
  }
  return p;
}

/**
 * Sails and big banners: a team-coloured area of 40+ pixels becomes weathered canvas, keeping a
 * team stripe down its middle and its edge pixels, so a fleet reads by trim, not by slabs of colour.
 */
export function sailcloth(src: Pix, team: number): Pix {
  if (team === NEUTRAL) return src;
  const p = src.clone();
  const W = p.w,
    H = p.h;
  const CANVAS = [0x4a463e, 0x67625a, 0x8a8474, 0xa49e8a];
  const seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || !p.px[i] || !isTeam(p.px[i] & 0xffffff, team)) continue;
    const comp: number[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop()!;
      comp.push(j);
      const x = j % W,
        y = (j / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (seen[k] || !p.px[k] || !isTeam(p.px[k] & 0xffffff, team)) continue;
        seen[k] = 1;
        stack.push(k);
      }
    }
    if (comp.length < 40) continue;
    let x0 = W,
      x1 = 0;
    for (const j of comp) {
      x0 = Math.min(x0, j % W);
      x1 = Math.max(x1, j % W);
    }
    const mid = (x0 + x1) / 2;
    const set = new Set(comp);
    for (const j of comp) {
      const x = j % W,
        y = (j / W) | 0;
      // a two-pixel team stripe down the middle, and the bottom hem
      if (Math.abs(x + 0.5 - mid) <= 1 || !set.has(j + W)) continue;
      const v = hsv(p.px[j] & 0xffffff)[2];
      const idx = Math.max(0, Math.min(CANVAS.length - 1, Math.floor(v * CANVAS.length * 1.05 - 0.3 + (hash2(x, y >> 1, 77) - 0.5) * 0.5)));
      p.px[j] = 0x1000000 | CANVAS[idx];
    }
  }
  return p;
}
