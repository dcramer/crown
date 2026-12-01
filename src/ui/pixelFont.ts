/**
 * A 5×7 bitmap font (capitals, digits, and lowercase with 2-row descenders) so HUD and dialog
 * text sits on the same pixel grid as the art. Text nodes
 * inside marked HUD containers are swapped for crisp, cached <img> renderings.
 */
const G: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
  ',': ['..', '..', '..', '..', '..', '.#', '#.'],
  ':': ['.', '#', '.', '.', '.', '#', '.'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '-': ['....', '....', '....', '####', '....', '....', '....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  "'": ['#', '#', '.', '.', '.', '.', '.'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '×': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  '·': ['.', '.', '.', '#', '.', '.', '.'],
  '—': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '…': ['.....', '.....', '.....', '.....', '.....', '.....', '#.#.#'],
  ';': ['..', '..', '.#', '..', '..', '.#', '#.'],
  '=': ['....', '....', '####', '....', '####', '....', '....'],
  '"': ['#.#', '#.#', '...', '...', '...', '...', '...'],
  '[': ['##', '#.', '#.', '#.', '#.', '#.', '##'],
  ']': ['##', '.#', '.#', '.#', '.#', '.#', '##'],
  '<': ['...#', '..#.', '.#..', '#...', '.#..', '..#.', '...#'],
  '>': ['#...', '.#..', '..#.', '...#', '..#.', '.#..', '#...'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['....', '....', '.###', '#...', '#...', '#...', '.###'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  f: ['..##', '.#..', '####', '.#..', '.#..', '.#..', '.#..'],
  g: ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  j: ['..#', '...', '..#', '..#', '..#', '..#', '..#', '#.#', '.#.'],
  k: ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
  l: ['##', '.#', '.#', '.#', '.#', '.#', '.#'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'],
  q: ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '....#'],
  r: ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
  s: ['....', '....', '.###', '#...', '.##.', '...#', '###.'],
  t: ['.#..', '.#..', '####', '.#..', '.#..', '.#..', '..##'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  F1: [],
};

const cache = new Map<string, string>();

/** Render text as a crisp pixel-font image (data URL), `scale` screen pixels per font pixel. */
/**
 * The title logo as pixel art: the 5×7 glyphs at a large scale, filled with a 4-step gold ramp
 * by row (lit top → deep base), a 1px dark outline and a 1px drop shadow, all on the pixel grid.
 */
export function pixelLogo(text: string, scale = 12): { url: string; w: number; h: number } {
  const s = text.toUpperCase();
  const widths = [...s].map((ch) => (G[ch] ?? G['?'])[0].length);
  const gw = widths.reduce((a, b) => a + b + 1, 0) + 3;
  const gh = 7 + 4;
  const on = new Uint8Array(gw * gh);
  let x = 2;
  [...s].forEach((ch, i) => {
    (G[ch] ?? G['?']).forEach((row, y) => {
      for (let gx = 0; gx < row.length; gx++) if (row[gx] === '#') on[(y + 2) * gw + x + gx] = 1;
    });
    x += widths[i] + 1;
  });
  const RAMP = ['#fff2b8', '#f6d064', '#e8b445', '#d0962c', '#b47a1e', '#8e5a12', '#6e420a'];
  const c = document.createElement('canvas');
  c.width = gw * scale;
  c.height = gh * scale;
  const ctx = c.getContext('2d')!;
  const at = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < gw && yy < gh && on[yy * gw + xx] === 1;
  // drop shadow, then outline, then the ramped fill
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  for (let yy = 0; yy < gh; yy++) for (let xx = 0; xx < gw; xx++) if (at(xx - 1, yy - 1) || at(xx, yy - 1) || at(xx - 1, yy)) ctx.fillRect(xx * scale + scale / 3, yy * scale + scale / 3, scale, scale);
  ctx.fillStyle = '#2a1606';
  for (let yy = 0; yy < gh; yy++)
    for (let xx = 0; xx < gw; xx++) if (!at(xx, yy) && (at(xx - 1, yy) || at(xx + 1, yy) || at(xx, yy - 1) || at(xx, yy + 1))) ctx.fillRect(xx * scale, yy * scale, scale, scale);
  for (let yy = 0; yy < gh; yy++)
    for (let xx = 0; xx < gw; xx++)
      if (at(xx, yy)) {
        ctx.fillStyle = RAMP[Math.max(0, Math.min(RAMP.length - 1, yy - 2))];
        ctx.fillRect(xx * scale, yy * scale, scale, scale);
        // a lit pixel on each glyph's top-left edge for bevel
        if (yy <= 4 && !at(xx - 1, yy) && !at(xx, yy - 1)) {
          ctx.fillStyle = '#fffbe0';
          ctx.fillRect(xx * scale, yy * scale, scale / 3, scale / 3);
        }
      }
  return { url: c.toDataURL(), w: c.width, h: c.height };
}

export function pixelText(text: string, color: string, scale = 2): { url: string; w: number; h: number } {
  // mixed case: glyphs with no lowercase form fall back to their capital
  const s = [...text].map((ch) => (G[ch] ? ch : ch.toUpperCase())).join('');
  const key = `${s}|${color}|${scale}`;
  const widths = [...s].map((ch) => (G[ch] ?? G['?'])[0].length);
  const w = widths.reduce((a, b) => a + b + 1, 0) + 1;
  // 7 rows above the baseline, 2 for descenders, a row of margin and the shadow
  const h = 11;
  let url = cache.get(key);
  if (!url) {
    const c = document.createElement('canvas');
    c.width = w * scale;
    c.height = h * scale;
    const ctx = c.getContext('2d')!;
    // dark text (e.g. on gold buttons) gets a light emboss; light text a black drop shadow
    const m = color.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255];
    const lum = 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2];
    const shadow = lum < 110 ? 'rgba(255,240,200,0.45)' : 'rgba(0,0,0,0.85)';
    let x = 1;
    [...s].forEach((ch, i) => {
      const g = G[ch] ?? G['?'];
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass === 0 ? shadow : color;
        g.forEach((row, y) => {
          for (let gx = 0; gx < row.length; gx++) if (row[gx] === '#') ctx.fillRect((x + gx + (pass ? 0 : 1)) * scale, (1 + y + (pass ? 0 : 1)) * scale, scale, scale);
        });
      }
      x += widths[i] + 1;
    });
    url = c.toDataURL();
    cache.set(key, url);
  }
  return { url, w: w * scale, h: h * scale };
}

// everything in game (HUD, game menu, manual, end screen) is pixel text; the title screen keeps Cinzel / Alegreya Sans
const SEL = '.topbar, .console, .messages, .tip, .cmd, .status, .modal, .text-layer';

/** Swap HUD text for pixel-font images, now and whenever the HUD rewrites itself. */
export function pixelizeHud(root: HTMLElement) {
  const convert = (el: Element) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n.textContent ?? '').trim()) nodes.push(n as Text);
    for (const t of nodes) {
      const parent = t.parentElement;
      if (!parent || parent.closest('.pxt')) continue;
      const style = getComputedStyle(parent);
      // resource counters get the big 3x digits; everything else 2x so it fits its panel
      const scale = parent.closest('h1') ? 6 : parent.closest('h2') || parent.closest('.go') ? 3 : 2;
      // one image per word, so long lines still wrap like text
      const span = document.createElement('span');
      span.className = 'pxt';
      const raw = t.textContent!;
      // keep the gap to a neighbouring element ("Food <b>2 / 4</b>")
      span.innerHTML =
        (/^\s/.test(raw) ? ' ' : '') +
        raw
          .trim()
          .split(/\s+/)
          .map((word) => {
            const img = pixelText(word, style.color, scale);
            return `<img src="${img.url}" width="${img.w}" height="${img.h}" alt="${word.replace(/"/g, '')}"/>`;
          })
          .join(' ') +
        (/\s$/.test(raw) ? ' ' : '');
      t.replaceWith(span);
    }
  };
  const run = () => root.querySelectorAll(SEL).forEach(convert);
  run();
  // Convert in the observer callback itself (a microtask, before the next paint), and only the
  // elements that changed: a rAF delay let the plain text show for a frame on every HUD update.
  new MutationObserver((recs) => {
    const seen = new Set<Element>();
    const visit = (el: Element) => {
      if (seen.has(el)) return;
      seen.add(el);
      convert(el);
    };
    for (const r of recs) {
      const el = r.target.nodeType === 1 ? (r.target as Element) : r.target.parentElement;
      if (el && el.closest(SEL)) visit(el);
      // whole panels appended outside any marked region (e.g. the console added to the HUD root)
      for (const n of r.addedNodes)
        if (n.nodeType === 1) {
          const ne = n as Element;
          if (ne.matches(SEL)) visit(ne);
          else ne.querySelectorAll(SEL).forEach(visit);
        }
    }
  }).observe(root, { subtree: true, childList: true, characterData: true });
}
