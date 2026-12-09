// The generated art's one processing step: PixelLab's downloads (tools/gen-art/<people>/raw/, from the calls in
// <people>/prompts.json) -> the sheets the game loads (public/gen/<people>/<id>.png + meta.json, pixel/genArt.ts).
//
// Units: each facing's idle (the character's rotation, or an edited start frame in raw/<unit>/start/<dir>.png) and
// its walk, attack and death clips, laid out as our sheet is (8 rows S, SE, E, NE, N, NW, W, SW; the west half
// mirrored from the east) at twice our cell, each facing placed so its idle stands where ours does (feet on our foot
// row, centred on our figure), walk and attack held on that foot row. Buildings: the finished look, standing on
// our sprite's foot row at twice its canvas. Every pixel is snapped to the colours of our own sprite (the kit's
// palette, tools/gen-art/export.mjs) and the prompts' magenta keyed to the team placeholder (TEAM_KEY).
//   PEOPLE=horn node tools/gen-art/process.mjs [id ...]   (PEOPLE defaults to crown)
import { chromium } from "playwright-core";
import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";

const here = new URL(".", import.meta.url).pathname;
const people = process.env.PEOPLE ?? "crown";
const OURS = `${here}${people}/ours`,
  RAW = `${here}${people}/raw`,
  OUT = `${here}../../public/gen/${people}`;
mkdirSync(OUT, { recursive: true });
const prompts = JSON.parse(
  readFileSync(`${here}${people}/prompts.json`, "utf8"),
);
const ours = JSON.parse(readFileSync(`${OURS}/meta.json`, "utf8"));
const only = process.argv.slice(2);
const url = (p) =>
  "data:image/png;base64," + readFileSync(p).toString("base64");
const DIRS = ["south", "south-east", "east", "north-east", "north"];

// what each asset brings to the page: our sprite (side 1 and side 0: where they differ is team paint) and its takes
const jobs = [];
for (const [id, p] of Object.entries(prompts.units)) {
  if (only.length && !only.includes(id)) continue;
  const dir = `${RAW}/${id}`;
  const clip = (action, d) => {
    const name = p.anims[action];
    const f = `${dir}/animations/${name}/${d}`;
    if (!existsSync(f)) return null;
    const fr = readdirSync(f)
      .filter((n) => n.endsWith(".png"))
      .sort();
    // `hold`: these frames (by file, 0 the start pose) show the next one instead, the last the one before (a streak
    // drawn in one frame of a blow that's otherwise good)
    for (const i of p.hold?.[`${action}/${d}`] ?? []) fr[i] = fr[i + 1] ?? fr[i - 1];
    return fr.map((n) => url(`${f}/${n}`));
  };
  jobs.push({
    kind: "unit",
    id,
    meta: ours.units[id],
    dye: p.dye ?? prompts.dye ?? [280, 335],
    // `teamUp`: lift the look's team paint this many steps (an edit that drew its cross on the dye's dark steps, where the line's sits mid)
    teamUp: p.teamUp ?? 0,
    // `islands`: a stride keeps only the figure (the Sapper's walk throws arcs; others' lance tips and halos are islands too, and his blow lets go of the barrow)
    islands: !!p.islands,
    // `halo`: pieces floating over the figure's head are kept, pale or not (the Defroster's icicle ring)
    halo: !!p.halo,
    // `rubble`: in a blow, loose pieces under this many texels go (the Mountain Gaunt's throw scatters pebbles at its feet)
    rubble: p.rubble ?? 20,
    // `ley` (a people's): the take's glowing slots onto our ley ramp, which lights after dusk (the Council's wrought;
    // unitBatch.ts uLey); `enamel` (a people's, `false` on a unit to keep its paint as drawn): each plate bevelled in a
    // bronze rim and struck with the lozenge (hero/well.ts enamel()); `plate` [w, h] (a unit's): its biggest plate cut
    // to that box at 2×, the rest stone (the Mech Mason's had grown over its block's front)
    ley: prompts.ley ?? null,
    enamel: p.enamel === false ? null : (prompts.enamel ?? null),
    plate: p.plate ?? null,
    lens: !!p.lens,
    plates: p.plates ?? null,
    grow: p.grow ?? false,
    slotTake: !!p.slotTake,
    // `ice` (a people's, or a unit's): the share of chroma an icy cyan-blue body tint keeps (hue 160–235), so seat 7's
    // teal reads off the Rimeswarm's frost (teamcheck ΔE)
    ice: p.ice ?? prompts.ice ?? null,
    // `widen` (a unit's): its team paint grown this many texels onto the dark body beside it, never onto the outline or
    // a pale strut, each new texel its neighbour's step (the Hydrolisk's crest, drawn two texels wide, under the owner's 10%)
    widen: p.widen ?? 0,
    // `crest` [w, d] (or one per facing, S to N): a stripe w wide painted over the hood's crown from the frame's topmost
    // team texel, down d texels or to the first light one (the Defroster's band run brow to nape, which the edit drew as
    // a dot from the front); `down`: the team paint grown straight down this many texels onto the dark under it (the
    // Hand's cuff rim, drawn one texel thin). Both skip the outline and anything lit, and shade by the robe's own values
    crest: p.crest ?? null,
    down: p.down ?? 0,
    // `values` (a people's): each frame's greys and creams rank-matched to ours, darkened only, at this share of ours
    // (the Rimeswarm's frost and bone came back paler than ours, and its owner keeps it the darkest thing at night)
    values: p.values ?? prompts.values ?? null,
    ours: url(`${OURS}/${id}.png`),
    ours0: url(`${OURS}/${id}-t0.png`),
    dirs: DIRS.map((d) => ({
      idle: url(
        existsSync(`${dir}/start/${d}.png`)
          ? `${dir}/start/${d}.png`
          : `${dir}/rotations/${d}.png`,
      ),
      walk: clip("walk", d),
      attack: clip("attack", d),
      die: clip("die", d),
    })),
  });
}
for (const [id, p] of Object.entries(prompts.buildings)) {
  if ((only.length && !only.includes(id)) || !existsSync(`${RAW}/${id}.png`))
    continue;
  jobs.push({
    kind: "building",
    id,
    meta: ours.buildings[id],
    ours: url(`${OURS}/${id}.png`),
    ours0: url(`${OURS}/${id}-t0.png`),
    take: url(`${RAW}/${id}.png`),
    dye: p.dye ?? prompts.dye ?? [280, 335],
    foot: p.foot ?? true,
    trim: p.trim ?? 0,
    fill: !!p.fill,
    shade: p.shade ?? false,
    lift: p.lift ?? 0,
    panes: p.panes ?? null,
    tint: prompts.tint ?? 0.5,
    enamel: prompts.enamel ?? null,
    // `lighten` (a people's): the greys matched to ours both ways, at our own step (the world's sites came back darker
    // than ours throughout, where the peoples' takes drift pale); `teamUp` as a unit's
    lighten: p.lighten ?? prompts.lighten ?? false,
    teamUp: p.teamUp ?? 0,
    paint: p.paint ?? null,
    facets: p.facets ?? 0,
    seams: !!p.seams,
    // `values: false` (a building's): no value matching (the relic's pale violet shaft is no stone)
    values: p.values ?? true,
  });
}

const b = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
});
const page = await b.newPage();
await page.setContent("<html></html>");
const metaPath = `${OUT}/meta.json`;
const meta = existsSync(metaPath)
  ? JSON.parse(readFileSync(metaPath, "utf8"))
  : { units: {}, buildings: {} };
for (const job of jobs) {
  const r = await page.evaluate(run, job);
  writeFileSync(
    `${OUT}/${job.id}.png`,
    Buffer.from(r.png.split(",")[1], "base64"),
  );
  meta[job.kind === "unit" ? "units" : "buildings"][job.id] = r.meta;
  console.log(job.id, JSON.stringify(r.report));
}
writeFileSync(metaPath, JSON.stringify(meta, null, 1));
await b.close();

/** In the page: one asset's sheet. Pixels are [r, g, b, a] in ImageData. */
async function run(job) {
  const load = async (src) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const x = c.getContext("2d");
    x.drawImage(im, 0, 0);
    return x.getImageData(0, 0, c.width, c.height);
  };
  const blank = (w, h) => new ImageData(w, h);
  const at = (im, x, y) => (y * im.width + x) * 4;
  // TEAM_KEY's six steps (#ff00f0..f5), darkest first; the prompts' magentas are keyed onto them step for step
  const KEY = [0, 1, 2, 3, 4, 5].map((i) => [255, 0, 240 + i]);
  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  // (`dye`, a look's hue range in prompts.json, where an edit drifted the cross off magenta, crimson the Imperious line's)
  const [h0, h1] = job.dye ?? [280, 335];
  const magenta = (r, g, b) => {
    const mx = Math.max(r, g, b),
      mn = Math.min(r, g, b);
    if (mx < 60 || (mx - mn) / mx < 0.45) return false;
    const h =
      mx === r
        ? (((g - b) / (mx - mn)) * 60 + 360) % 360
        : mx === b
          ? ((r - g) / (mx - mn)) * 60 + 240
          : 0;
    return h > h0 && h < h1;
  };

  // our palette: every colour of our sprite that isn't team paint (side 1 against side 0)
  const o1 = await load(job.ours),
    o0 = await load(job.ours0);
  const pal = new Map();
  for (let i = 0; i < o1.data.length; i += 4)
    if (
      o1.data[i + 3] &&
      o1.data[i] === o0.data[i] &&
      o1.data[i + 1] === o0.data[i + 1] &&
      o1.data[i + 2] === o0.data[i + 2]
    )
      pal.set((o1.data[i] << 16) | (o1.data[i + 1] << 8) | o1.data[i + 2], [
        o1.data[i],
        o1.data[i + 1],
        o1.data[i + 2],
      ]);
  const P = [...pal.values()];
  // a grey stays among our greys: a pale warm stone highlight snapped to our one gilt colour speckles a wall with gold
  const sat = (r, g, b) =>
    (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, r, g, b);
  const PG = P.filter((q) => sat(q[0], q[1], q[2]) < 0.4);
  const memo = new Map();
  const nearest = (r, g, b) => {
    const k = (r << 16) | (g << 8) | b;
    let c = memo.get(k);
    if (c) return c;
    let best = 1e12;
    for (const q of sat(r, g, b) < 0.32 && PG.length ? PG : P) {
      const rm = (r + q[0]) / 2,
        dr = r - q[0],
        dg = g - q[1],
        db = b - q[2];
      const d =
        (2 + rm / 256) * dr * dr +
        4 * dg * dg +
        (2 + (255 - rm) / 256) * db * db;
      if (d < best) ((best = d), (c = q));
    }
    memo.set(k, c);
    return c;
  };
  // snap a take to our colours, its magenta to the placeholder: each magenta to the step of the nearest of the six the
  // prompts' palettes carry (dark to light), so a cross painted #d800c8 is the dye's middle step in every take
  const MAG = [0x500048, 0x800074, 0xb000a0, 0xd800c8, 0xf030e0, 0xff80f4].map(
    (v) => [v >> 16, (v >> 8) & 255, v & 255],
  );
  const step = (r, g, b) => {
    let best = 0,
      bd = 1e12;
    MAG.forEach((q, i) => {
      const d = (r - q[0]) ** 2 + (g - q[1]) ** 2 + (b - q[2]) ** 2;
      if (d < bd) ((bd = d), (best = i));
    });
    return best;
  };
  // A building's stone, plaster and slate (its greys and creams, not its gold, wood or dye) take our sprite's values:
  // each grey pixel's rank among the take's greys gives the value at that rank among ours (or its own, if darker), so
  // a broad wall lands on our wall's step, not the highlight's, and no more of the take is near-white than of ours. Takes drift pale and
  // cream (the late Ages most); a per-sheet darkening chased that one sheet at a time. Greyed too: a cream kept warm
  // snaps to tan rather than the Empire's stone, and lights like a lamp under the night grade. (`tint` in a people's
  // prompts.json: how much of a grey's tint it keeps; the Gnash's hide keeps all of its tan.)
  const stony = (d, i) => {
    const mx = Math.max(d[i], d[i + 1], d[i + 2]),
      mn = Math.min(d[i], d[i + 1], d[i + 2]);
    return (
      d[i + 3] > 127 &&
      mx &&
      (mx - mn) / mx < 0.3 &&
      !magenta(d[i], d[i + 1], d[i + 2])
    );
  };
  // `facets` (a building's): the take's single-texel speckle on stone, which reads as sandpaper at play size, taken
  // into the facet round it (each grey's value the median of its 3×3 stone, so a run two texels wide holds), and a
  // fleck of gold with fewer than two gold neighbours given to the stone, so the gold left runs in seams
  const facets = (im, passes) => {
    const { width: w, height: h } = im,
      d = im.data;
    const gold = (s, i) => s[i + 3] && s[i] > 120 && s[i] - s[i + 2] > 70 && s[i + 1] > s[i + 2] + 30 && s[i] >= s[i + 1];
    for (let pass = 0; pass < passes; pass++) {
      const s = new Uint8ClampedArray(d);
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          if (!s[i + 3]) continue;
          const g = gold(s, i);
          let n = 0;
          const near = [];
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const j = i + (dy * w + dx) * 4;
              if (gold(s, j)) n++;
              else if (stony(s, j)) near.push(j);
            }
          if (g ? n - 1 >= 2 : !stony(s, i)) continue;
          if (near.length < 5) continue;
          near.sort((a, b) => luma(s[a], s[a + 1], s[a + 2]) - luma(s[b], s[b + 1], s[b + 2]));
          const m = near[near.length >> 1];
          if (g) {
            for (let c = 0; c < 3; c++) d[i + c] = s[m + c];
            continue;
          }
          const k = luma(s[m], s[m + 1], s[m + 2]) - luma(s[i], s[i + 1], s[i + 2]);
          for (let c = 0; c < 3; c++) d[i + c] = s[i + c] + k;
        }
    }
  };
  // a unit's frame, its values matched to ours where the people asks (`values`)
  const loadV = async (src) => {
    const im = await load(src);
    if (job.values) matchValues(im, job.values);
    return im;
  };
  const matchValues = (im, step = 0.9) => {
    const d = im.data,
      od = o1.data,
      ours = [],
      take = [];
    for (let i = 0; i < od.length; i += 4)
      if (stony(od, i) && od[i] === o0.data[i])
        ours.push(luma(od[i], od[i + 1], od[i + 2]));
    for (let i = 0; i < d.length; i += 4) if (stony(d, i)) take.push(i);
    if (!ours.length || !take.length) return;
    ours.sort((x, y) => x - y);
    const L = take.map((i) => luma(d[i], d[i + 1], d[i + 2]));
    const order = take.map((_, k) => k).sort((x, y) => L[x] - L[y]);
    order.forEach((k, rank) => {
      const i = take[k],
        l = L[k],
        // (a step under ours: fine 2× grain over a broad wall reads paler than our 1× blocks at the same mean; and
        // darkened only, so a slit or a doorway the take drew darker than ours stays dark)
        to = (job.lighten ? (x) => x : (x) => Math.min(l, x))(
          step *
            ours[
              Math.min(
                ours.length - 1,
                Math.floor((rank / take.length) * ours.length),
              )
            ],
        );
      for (let c = 0; c < 3; c++)
        d[i + c] = Math.max(
          0,
          Math.min(255, Math.round(to + (d[i + c] - l) * (job.tint ?? 1))),
        );
    });
  };
  // a slot's light: bright, and green-cyan well clear of the verdigris (whose highlight stops near g 160)
  const LEY = job.ley && job.ley.map((v) => [v >> 16, (v >> 8) & 255, v & 255]);
  const glow = (r, g, b) => LEY && g >= 195 && g - r >= 30 && b - r >= 10;
  const snap = (im, up = 0) => {
    const out = blank(im.width, im.height),
      d = im.data;
    let team = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] <= 127) continue;
      const c = magenta(d[i], d[i + 1], d[i + 2])
        ? (team++, KEY[Math.min(5, step(d[i], d[i + 1], d[i + 2]) + up)])
        : glow(d[i], d[i + 1], d[i + 2])
          ? LEY[luma(d[i], d[i + 1], d[i + 2]) > 222 ? 1 : 0]
          : nearest(d[i], d[i + 1], d[i + 2]);
      out.data.set([c[0], c[1], c[2], 255], i);
    }
    return { im: out, team };
  };
  // the figure: its largest 8-connected cluster; specks, pale puffs and grey dust apart from it (v3 draws smoke and swooshes) go
  const clean = (im, least = 6) => {
    const w = im.width,
      h = im.height,
      seen = new Uint8Array(w * h),
      comps = [];
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || !im.data[s * 4 + 3]) continue;
      const st = [s],
        comp = [];
      seen[s] = 1;
      while (st.length) {
        const q = st.pop();
        comp.push(q);
        const x = q % w,
          y = (q / w) | 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const X = x + dx,
              Y = y + dy,
              n = Y * w + X;
            if (
              X >= 0 &&
              Y >= 0 &&
              X < w &&
              Y < h &&
              !seen[n] &&
              im.data[n * 4 + 3]
            )
              ((seen[n] = 1), st.push(n));
          }
      }
      comps.push(comp);
    }
    comps.sort((a, b) => b.length - a.length);
    // (`halo`: a piece floating over the head is the look's own, the Defroster's icicle ring)
    const top = comps.length && Math.min(...comps[0].map((q) => (q / w) | 0));
    const overHead = (comp) =>
      job.halo && Math.max(...comp.map((q) => (q / w) | 0)) <= top + 4;
    let dropped = 0;
    for (const comp of comps.slice(1)) {
      const share = (f) =>
        comp.filter((q) =>
          f(im.data[q * 4], im.data[q * 4 + 1], im.data[q * 4 + 2]),
        ).length / comp.length;
      const pale = share((r, g, b) => luma(r, g, b) > 150);
      const dust = share(
        (r, g, b) =>
          luma(r, g, b) > 50 && Math.max(r, g, b) - Math.min(r, g, b) < 16,
      ); // grey puffs off the feet
      // a piece a quarter the figure's size is part of it, come loose by a texel (a Hogvester's grey iron sledge off its chain)
      const big = comp.length * 4 >= comps[0].length;
      if (overHead(comp) && comp.length >= 6) continue;
      if (comp.length < least || (!big && (pale > 0.5 || dust > 0.5)))
        for (const q of comp) ((im.data[q * 4 + 3] = 0), dropped++);
    }
    return dropped;
  };
  const bbox = (im) => {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < im.height; y++)
      for (let x = 0; x < im.width; x++)
        if (im.data[at(im, x, y) + 3])
          ((x0 = Math.min(x0, x)),
            (y0 = Math.min(y0, y)),
            (x1 = Math.max(x1, x)),
            (y1 = Math.max(y1, y)));
    return x1 < 0 ? null : { x0, y0, x1, y1 };
  };
  const blit = (dst, src, ox, oy, flip = false) => {
    for (let y = 0; y < src.height; y++)
      for (let x = 0; x < src.width; x++) {
        const s = at(src, flip ? src.width - 1 - x : x, y);
        if (!src.data[s + 3]) continue;
        const X = ox + x,
          Y = oy + y;
        if (X >= 0 && Y >= 0 && X < dst.width && Y < dst.height)
          dst.data.set(src.data.subarray(s, s + 4), at(dst, X, Y));
      }
  };
  const crop = (im, x0, y0, w, h) => {
    const out = blank(w, h);
    blit(out, im, -x0, -y0);
    return out;
  };
  // our sheet with its team paint (where side 1 differs from side 0) back on the placeholder, darkest to lightest, for
  // the sets the takes don't draw
  const own = (() => {
    const out = blank(o1.width, o1.height),
      d = o1.data,
      tc = new Map();
    out.data.set(d);
    for (let i = 0; i < d.length; i += 4)
      if (
        d[i + 3] &&
        (d[i] !== o0.data[i] ||
          d[i + 1] !== o0.data[i + 1] ||
          d[i + 2] !== o0.data[i + 2])
      )
        tc.set(
          (d[i] << 16) | (d[i + 1] << 8) | d[i + 2],
          luma(d[i], d[i + 1], d[i + 2]),
        );
    const ranked = [...tc.entries()]
      .sort((x, y) => x[1] - y[1])
      .map((e) => e[0]);
    for (let i = 0; i < d.length; i += 4) {
      const r = ranked.indexOf((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (
        d[i + 3] &&
        tc.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) &&
        (d[i] !== o0.data[i] ||
          d[i + 1] !== o0.data[i + 1] ||
          d[i + 2] !== o0.data[i + 2])
      )
        out.data.set(
          KEY[
            Math.min(5, Math.floor((r / Math.max(1, ranked.length - 1)) * 5.99))
          ],
          i,
        );
    }
    return out;
  })();
  const doubled = (im) => {
    const out = blank(im.width * 2, im.height * 2);
    for (let y = 0; y < out.height; y++)
      for (let x = 0; x < out.width; x++)
        out.data.set(
          im.data.subarray(at(im, x >> 1, y >> 1), at(im, x >> 1, y >> 1) + 4),
          at(out, x, y),
        );
    return out;
  };
  const sheet = (cells, w, h) => {
    const c = document.createElement("canvas");
    c.width = w * cells[0].length;
    c.height = h * cells.length;
    const x = c.getContext("2d");
    cells.forEach((row, r) =>
      row.forEach((im, i) => x.putImageData(im, i * w, r * h)),
    );
    return c.toDataURL("image/png");
  };

  /** Our sprite's windows: the bounding boxes of its glass (lighting.ts PANE's two colours), 4-connected. */
  const ourPanes = (im) => {
    const { width: w, height: h, data: d } = im,
      glass = (j) =>
        d[j * 4 + 3] &&
        ((d[j * 4] === 0x3a &&
          d[j * 4 + 1] === 0x3a &&
          d[j * 4 + 2] === 0x52) ||
          (d[j * 4] === 0x5a &&
            d[j * 4 + 1] === 0x5a &&
            d[j * 4 + 2] === 0x78)),
      seen = new Uint8Array(w * h),
      out = [];
    for (let j = 0; j < w * h; j++) {
      if (seen[j] || !glass(j)) continue;
      let [x0, y0, x1, y1] = [w, h, 0, 0];
      const st = [j];
      seen[j] = 1;
      while (st.length) {
        const k = st.pop(),
          x = k % w,
          y = (k / w) | 0;
        ((x0 = Math.min(x0, x)),
          (y0 = Math.min(y0, y)),
          (x1 = Math.max(x1, x)),
          (y1 = Math.max(y1, y)));
        for (const n of [k - 1, k + 1, k - w, k + w])
          if (
            n >= 0 &&
            n < w * h &&
            Math.abs((n % w) - x) <= 1 &&
            !seen[n] &&
            glass(n)
          )
            ((seen[n] = 1), st.push(n));
      }
      out.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
    }
    return out;
  };
  const isKey = (d, i) =>
    d[i] === 255 && d[i + 1] === 0 && d[i + 2] >= 240 && d[i + 2] <= 245;
  const keyStep = (im, x, y) => im.data[at(im, x, y) + 2] - 240;
  // each plate (a 4-connected run of team paint) of a placed frame, largest first
  const plates = (im) => {
    const w = im.width,
      seen = new Uint8Array(w * im.height),
      out = [];
    for (let s = 0; s < seen.length; s++) {
      if (seen[s] || !isKey(im.data, s * 4)) continue;
      const st = [s],
        px = [];
      seen[s] = 1;
      while (st.length) {
        const q = st.pop();
        px.push(q);
        for (const n of [q - 1, q + 1, q - w, q + w])
          if (
            n >= 0 &&
            n < seen.length &&
            Math.abs((n % w) - (q % w)) <= 1 &&
            !seen[n] &&
            isKey(im.data, n * 4)
          )
            ((seen[n] = 1), st.push(n));
      }
      const xs = px.map((q) => q % w),
        ys = px.map((q) => (q / w) | 0);
      out.push({
        px,
        x0: Math.min(...xs),
        x1: Math.max(...xs),
        y0: Math.min(...ys),
        y1: Math.max(...ys),
      });
    }
    return out.sort((a, b) => b.px.length - a.px.length);
  };
  // `plate`: the biggest plate cut to a w×h box about its middle; what it gives up takes the stone beside it, mirrored
  // out from the plate's edge on the same row (or above it), else the frame's commonest stone
  const clamp = (im, [bw, bh], p = plates(im)[0], grow = false) => {
    if (!p || (!grow && p.x1 - p.x0 < bw && p.y1 - p.y0 < bh)) return;
    const w = im.width,
      bx0 = Math.round((p.x0 + p.x1 + 1 - bw) / 2),
      by0 = grow ? p.y0 : Math.round((p.y0 + p.y1 + 1 - bh) / 2); // (grown down and out, never up into the slot)
    const tally = new Map();
    for (let i = 0; i < im.data.length; i += 4)
      if (
        im.data[i + 3] &&
        !isKey(im.data, i) &&
        sat(im.data[i], im.data[i + 1], im.data[i + 2]) < 0.3
      ) {
        const k = (im.data[i] << 16) | (im.data[i + 1] << 8) | im.data[i + 2];
        tally.set(k, (tally.get(k) ?? 0) + 1);
      }
    const common =
      [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0x888888;
    const stone = (x, y) => {
      const i = at(im, x, y);
      return x >= 0 &&
        y >= 0 &&
        x < w &&
        y < im.height &&
        im.data[i + 3] &&
        !isKey(im.data, i) &&
        !glow(im.data[i], im.data[i + 1], im.data[i + 2])
        ? im.data.slice(i, i + 4)
        : null;
    };
    const src = im.data.slice();
    const was = { data: src, width: w, height: im.height };
    const stoneWas = (x, y) => {
      const i = at(was, x, y);
      return x >= 0 &&
        y >= 0 &&
        x < w &&
        y < im.height &&
        src[i + 3] &&
        !isKey(src, i) &&
        !glow(src[i], src[i + 1], src[i + 2])
        ? src.slice(i, i + 4)
        : null;
    };
    // the box, where the plate reaches, painted solid (a take's plate is ragged: a square one is a badge)
    for (
      let y = grow ? by0 : Math.max(by0, p.y0);
      y < (grow ? by0 + bh : Math.min(by0 + bh, p.y1 + 1));
      y++
    )
      for (
        let x = grow ? bx0 : Math.max(bx0, p.x0);
        x < (grow ? bx0 + bw : Math.min(bx0 + bw, p.x1 + 1));
        x++
      ) {
        if (x < 0 || y < 0 || x >= w || y >= im.height) continue;
        const i = at(im, x, y);
        // (a grown plate is solid: the take's dark lines across it go too, but for the box's own edge)
        const inner =
          grow && x > bx0 && x < bx0 + bw - 1 && y > by0 && y < by0 + bh - 1;
        if (
          src[i + 3] &&
          !isKey(src, i) &&
          (inner || luma(src[i], src[i + 1], src[i + 2]) > 40) &&
          !glow(src[i], src[i + 1], src[i + 2])
        )
          im.data.set([255, 0, 242, 255], i);
      }
    for (const q of p.px) {
      const x = q % w,
        y = (q / w) | 0;
      if (x >= bx0 && x < bx0 + bw && y >= by0 && y < by0 + bh) continue;
      const c = stoneWas(2 * p.x0 - 1 - x, y) ??
        stoneWas(2 * p.x1 + 1 - x, y) ??
        stoneWas(x, 2 * p.y0 - 1 - y) ??
        stone(x - 1, y) ?? [
          common >> 16,
          (common >> 8) & 255,
          common & 255,
          255,
        ];
      im.data.set(c, q * 4);
    }
  };
  // `enamel` [rim, lit rim] (hero/well.ts enamel(), at 2×): each plate's edge a bronze rim lit along its top and left,
  // the enamel inside lit along its top and left over the take's own steps (no darker than the middle), and a plate
  // with room (5 by 3 inside at 1×) struck with the Council's lozenge: an outline a step down round a lit boss
  const enamel = (im) => {
    const [RIM, RIM_LIT] = job.enamel.map((v) => [
      v >> 16,
      (v >> 8) & 255,
      v & 255,
      255,
    ]);
    const k = (n) => [255, 0, 240 + n, 255];
    const w = im.width;
    for (const p of plates(im)) {
      if (p.px.length < 12 || p.x1 - p.x0 < 3 || p.y1 - p.y0 < 3) continue;
      const inP = new Set(p.px);
      const rim = new Set(),
        lit = new Set();
      for (const q of p.px) {
        const up = !inP.has(q - w),
          left = q % w === 0 || !inP.has(q - 1),
          down = !inP.has(q + w),
          right = (q + 1) % w === 0 || !inP.has(q + 1);
        if (up || left || down || right) rim.add(q);
        if (up || left) lit.add(q);
      }
      const inner = p.px.filter((q) => !rim.has(q));
      for (const q of p.px) {
        const x = q % w,
          y = (q / w) | 0;
        if (rim.has(q)) im.data.set(lit.has(q) ? RIM_LIT : RIM, q * 4);
        else
          im.data.set(
            k(
              rim.has(q - w) || rim.has(q - 1)
                ? 3
                : Math.max(2, Math.min(3, keyStep(im, x, y))),
            ),
            q * 4,
          );
      }
      // the lozenge, at 2× (an outline two texels thick round a boss), on a plate square enough to be one
      const xs = inner.map((q) => q % w),
        ys = inner.map((q) => (q / w) | 0);
      if (!inner.length) continue;
      const ix0 = Math.min(...xs),
        ix1 = Math.max(...xs),
        iy0 = Math.min(...ys),
        iy1 = Math.max(...ys),
        iw = ix1 - ix0 + 1,
        ih = iy1 - iy0 + 1;
      if (iw < 10 || ih < 6 || inner.length < 0.75 * iw * ih) continue;
      const R = ih >= 10 && iw >= 10 ? 4 : 2,
        cx = ix0 + Math.floor((iw - 1) / 2),
        cy =
          R === 4
            ? iy0 + Math.min(4, Math.floor((ih - 1) / 2))
            : iy0 + Math.floor((ih - 1) / 2);
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          const m = Math.abs(dx) + Math.abs(dy),
            q = (cy + dy) * w + cx + dx;
          if (!inner.includes(q)) continue;
          if (m <= 1) im.data.set(k(3), q * 4);
          else if (m >= R - 1 && m <= R) im.data.set(k(1), q * 4);
        }
    }
  };

  if (job.kind === "building") {
    const m = job.meta,
      W = m.w * 2,
      H = m.h * 2;
    const take = await load(job.take);
    if (job.values) matchValues(take, job.lighten ? 1 : 0.9);
    const { im, team } = snap(take, job.teamUp);
    // `paint` (a building's): what the edit keyed as team paint drawn in this colour instead, lit on its top steps
    // (a lair's eyes are ours in red whoever is near: hero/sites.ts)
    if (job.paint)
      for (let i = 0; i < im.data.length; i += 4)
        if (im.data[i + 3] && magenta(im.data[i], im.data[i + 1], im.data[i + 2]))
          im.data.set(job.paint[im.data[i + 2] >= 0xf4 ? 1 : 0], i);
    clean(im);
    if (job.facets) facets(im, job.facets);
    // `trim` (a building's): a pad the edit drew under the foot, cut at its neck, this many rows up from the take's
    // bottom (the Shrine of the Hand's oval of dirt, the yurts' flared mat: lit, so the dark-run cut below misses them)
    // (...then every hole the outside can't reach, which the take's background removal punched round its paint, grown
    // shut from its rim: team where most of the rim is, else the rim's darkest)
    if (job.fill) {
      const w = im.width,
        h = im.height,
        d = im.data,
        out = new Uint8Array(w * h),
        st = [];
      for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
      for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
      while (st.length) {
        const q = st.pop();
        if (out[q] || d[q * 4 + 3]) continue;
        out[q] = 1;
        const x = q % w;
        if (x > 0) st.push(q - 1);
        if (x < w - 1) st.push(q + 1);
        if (q >= w) st.push(q - w);
        if (q < w * (h - 1)) st.push(q + w);
      }
      for (let left = true; left;) {
        left = false;
        const src = d.slice();
        for (let q = 0; q < w * h; q++) {
          if (out[q] || src[q * 4 + 3]) continue;
          const rim = [q - 1, q + 1, q - w, q + w].filter(
            (n) => n >= 0 && n < w * h && src[n * 4 + 3],
          );
          if (!rim.length) {
            left = true;
            continue;
          }
          const ks = rim.filter((n) => isKey(src, n * 4));
          const pick =
            ks.length * 2 >= rim.length
              ? ks[0]
              : rim
                  .filter((n) => !isKey(src, n * 4))
                  .sort(
                    (a, b) =>
                      luma(src[a * 4], src[a * 4 + 1], src[a * 4 + 2]) -
                      luma(src[b * 4], src[b * 4 + 1], src[b * 4 + 2]),
                  )[0];
          d.set(
            [src[pick * 4], src[pick * 4 + 1], src[pick * 4 + 2], 255],
            q * 4,
          );
        }
      }
    }
    // `shade` (a building's): its biggest team field re-stepped as hung cloth: seams along its top and bottom, a lit
    // top edge and a shadowed hem, two folds, its right side in shadow (the Hand of Gnash's band, which the edit drew
    // as one flat step: a sticker on the roof)
    if (job.shade) {
      const w = im.width,
        d = im.data,
        seen = new Uint8Array(w * im.height);
      let best = [];
      const fields = [];
      for (let q = 0; q < seen.length; q++) {
        if (seen[q] || !isKey(d, q * 4)) continue;
        const comp = [],
          st = [q];
        seen[q] = 1;
        while (st.length) {
          const c = st.pop();
          comp.push(c);
          for (const n of [c - 1, c + 1, c - w, c + w])
            if (
              n >= 0 &&
              n < seen.length &&
              Math.abs((n % w) - (c % w)) <= 1 &&
              !seen[n] &&
              isKey(d, n * 4)
            )
              ((seen[n] = 1), st.push(n));
        }
        if (comp.length > best.length) best = comp;
        if (comp.length >= 20) fields.push(comp);
      }
      // (`"barrels"`: every field a barrel, the Watch Wagon's water casks: a stave line every third column, lit on its
      // left, shadowed on its right, two hoops a step darker still)
      if (job.shade === "barrels")
        for (const comp of fields) {
          const xs = comp.map((q) => q % w),
            ys = comp.map((q) => (q / w) | 0),
            bx0 = Math.min(...xs),
            bx1 = Math.max(...xs),
            by0 = Math.min(...ys),
            by1 = Math.max(...ys),
            bw = Math.max(1, bx1 - bx0),
            bh = Math.max(1, by1 - by0);
          for (const q of comp) {
            const u = ((q % w) - bx0) / bw,
              v = (((q / w) | 0) - by0) / bh,
              hoop = Math.abs(v - 0.22) < 0.07 || Math.abs(v - 0.78) < 0.07,
              stave = ((q % w) - bx0) % 3 === 2;
            const step = hoop ? 1 : u < 0.2 ? 5 : u > 0.8 ? 2 : u > 0.6 ? 3 : 4;
            d.set(
              [255, 0, 240 + (hoop ? 1 : Math.max(2, step - (stave ? 1 : 0))), 255],
              q * 4,
            );
          }
        }
      if (job.shade !== "barrels") {
        const xs = best.map((q) => q % w),
          ys = best.map((q) => (q / w) | 0),
          x0 = Math.min(...xs),
          x1 = Math.max(...xs),
          y0 = Math.min(...ys),
          y1 = Math.max(...ys),
          inField = new Set(best);
        // (steps on the key, 2 to 5: seams 2; the row under the top seam lit 5; the hem above the bottom seam 3; two folds
        // down it, a lit ridge 5 beside a valley 3; the body 4, a step darker on its right quarter)
        const W = Math.max(1, x1 - x0);
        for (const q of best) {
          const x = q % w,
            u = (x - x0) / W,
            top = !inField.has(q - w),
            bottom = !inField.has(q + w),
            fold = [1 / 3, 2 / 3]
              .map((f) => x - (x0 + Math.round(f * W)))
              .find((o) => o >= -1 && o <= 1);
          const step =
            top || bottom
              ? 2
              : !inField.has(q - 2 * w)
                ? 5
                : !inField.has(q + 2 * w)
                  ? 3
                  : fold === -1
                    ? 5
                    : fold !== undefined
                      ? 3
                      : u > 0.75
                        ? 3
                        : 4;
          d.set([255, 0, 240 + step, 255], q * 4);
        }
      }
    }
    if (job.trim) {
      const tb = bbox(im);
      for (let y = tb.y1 - job.trim + 1; y <= tb.y1; y++)
        for (let x = 0; x < im.width; x++) im.data[at(im, x, y) + 3] = 0;
    }
    // a one-texel ink line round the outer silhouette, as ours has (a take's edge is often lit stone against the ground)
    const ink = P.reduce((a, q) =>
      luma(q[0], q[1], q[2]) < luma(a[0], a[1], a[2]) ? q : a,
    );
    // `fill` (a building's): specks and pinholes in a team field (an edit that textured its cloth) take the field's step, twice over,
    // and a lone team texel goes back to the ink (the Hand of Gnash's band, the Refinery's hood)
    if (job.fill)
      for (let pass = 0; pass < 2; pass++) {
        const d = im.data,
          w = im.width,
          src = d.slice();
        for (let y = 1; y < im.height - 1; y++)
          for (let x = 1; x < w - 1; x++) {
            const i = (y * w + x) * 4;
            const ks = [];
            for (let ey = -1; ey <= 1; ey++)
              for (let ex = -1; ex <= 1; ex++)
                if ((ex || ey) && isKey(src, i + (ey * w + ex) * 4))
                  ks.push(src[i + (ey * w + ex) * 4 + 2]);
            // (a pinhole needs fewer: one inside the silhouette, opaque on both sides across or down)
            const hole =
              !src[i + 3] &&
              ((src[i - 4 + 3] && src[i + 4 + 3]) ||
                (src[i - w * 4 + 3] && src[i + w * 4 + 3]));
            if (!isKey(src, i) && (ks.length >= 5 || (hole && ks.length >= 3)))
              d.set([255, 0, ks.sort((a, b) => a - b)[ks.length >> 1], 255], i);
            else if (src[i + 3] && isKey(src, i) && ks.length === 0)
              d.set([ink[0], ink[1], ink[2], 255], i);
          }
      }
    const edge = [];
    for (let y = 0; y < im.height; y++)
      for (let x = 0; x < im.width; x++) {
        const i = at(im, x, y);
        if (!im.data[i + 3] || isKey(im.data, i)) continue;
        const open = (X, Y) =>
          X < 0 ||
          Y < 0 ||
          X >= im.width ||
          Y >= im.height ||
          !im.data[at(im, X, Y) + 3];
        if (
          open(x - 1, y) ||
          open(x + 1, y) ||
          open(x, y - 1) ||
          open(x, y + 1)
        )
          edge.push(i);
      }
    for (const i of edge) im.data.set([ink[0], ink[1], ink[2], 255], i);
    // No pad under the foot: a building meets its yard with one texel of contact (lighting.ts castShadow draws it).
    // Per column, a run of dark texels (under our ramp's second step) more than a texel deep above the bottom ink is a
    // mat the edit copied from an old footing; it is cut and its top re-inked. A run deeper than 12 is a doorway or a
    // hearth's mouth and stays; `foot: "mask"` keeps a building's dark foot (a stone ring, a plinth) and cuts only what
    // lies past ours (below), `foot: false` neither
    let pad = 0;
    if (job.foot === true) {
      // (our ramp's second step: the building's own values, the quarter darkest of them)
      const ls = [];
      for (let i = 0; i < o1.data.length; i += 4)
        if (o1.data[i + 3] && !isKey(o1.data, i))
          ls.push(luma(o1.data[i], o1.data[i + 1], o1.data[i + 2]));
      ls.sort((a, b) => a - b);
      const dark = ls[Math.floor(ls.length / 4)];
      for (let x = 0; x < im.width; x++) {
        let yb = -1;
        for (let y = im.height - 1; y >= 0 && yb < 0; y--)
          if (im.data[at(im, x, y) + 3]) yb = y;
        if (yb < 0) continue;
        let n = 1;
        while (yb - n >= 0) {
          const i = at(im, x, yb - n);
          if (
            !im.data[i + 3] ||
            isKey(im.data, i) ||
            luma(im.data[i], im.data[i + 1], im.data[i + 2]) > dark + 1
          )
            break;
          n++;
        }
        if (n < 3 || n > 12) continue;
        for (let y = yb - n + 2; y <= yb; y++)
          ((im.data[at(im, x, y) + 3] = 0), pad++);
        im.data.set([ink[0], ink[1], ink[2], 255], at(im, x, yb - n + 1));
      }
    }
    const g = bbox(im),
      ob = bbox(o1);
    // standing on our sprite's foot row, centred on its footprint (`lift` raises art drawn with ground under it)
    const out = blank(W, H),
      dx = Math.round(W / 2 - (g.x0 + g.x1 + 1) / 2),
      dy = ob.y1 * 2 + 1 - g.y1 + job.lift;
    blit(out, im, dx, dy);
    // `seams` (a vein's): the take's gold kept only within a texel of our own seams, so it runs in our bands rather
    // than salted over the whole face; a fleck outside them is given the stone round it
    if (job.seams) {
      const gold = (s, i) => s[i + 3] && s[i] > 120 && s[i] - s[i + 2] > 70 && s[i + 1] > s[i + 2] + 30 && s[i] >= s[i + 1];
      const s = new Uint8ClampedArray(out.data),
        d = out.data;
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const i = (y * W + x) * 4;
          if (!gold(s, i)) continue;
          let ours = false;
          for (let ey = -1; ey <= 1 && !ours; ey++)
            for (let ex = -1; ex <= 1 && !ours; ex++) {
              const X = (x >> 1) + ex,
                Y = (y >> 1) + ey;
              ours = X >= 0 && Y >= 0 && X < o1.width && Y < o1.height && gold(o1.data, at(o1, X, Y));
            }
          if (ours) continue;
          const near = [];
          for (let r = 1; r <= 3 && near.length < 3; r++)
            for (let dy = -r; dy <= r; dy++)
              for (let dx = -r; dx <= r; dx++) {
                const X = x + dx,
                  Y = y + dy;
                if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
                const j = (Y * W + X) * 4;
                if (stony(s, j) && !gold(s, j)) near.push(j);
              }
          if (!near.length) continue;
          near.sort((a, b) => luma(s[a], s[a + 1], s[a + 2]) - luma(s[b], s[b + 1], s[b + 2]));
          const m = near[near.length >> 1];
          for (let c = 0; c < 3; c++) d[i + c] = s[m + c];
        }
    }
    // ...and nothing the take drew past our own foot: in the bottom six texels (1×), a texel where ours (doubled, a
    // texel of slack) is empty is cut and the edge it leaves re-inked. Ours carries the footing (the art director's)
    if (job.foot !== false) {
      const oy1 = (ob.y1 + 1) * 2,
        ours = (x, y) => {
          for (let ey = -1; ey <= 1; ey++)
            for (let ex = -1; ex <= 1; ex++) {
              const X = (x >> 1) + ex,
                Y = (y >> 1) + ey;
              if (
                X >= 0 &&
                Y >= 0 &&
                X < o1.width &&
                Y < o1.height &&
                o1.data[at(o1, X, Y) + 3]
              )
                return true;
            }
          return false;
        },
        cut = new Set();
      for (let y = Math.max(0, oy1 - 12); y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (out.data[i + 3] && !isKey(out.data, i) && !ours(x, y))
            ((out.data[i + 3] = 0), cut.add(y * W + x), pad++);
        }
      for (const q of cut)
        for (const n of [q - 1, q + 1, q - W, q + W])
          if (n >= 0 && n < W * H && out.data[n * 4 + 3] && !cut.has(n))
            out.data.set([ink[0], ink[1], ink[2], 255], n * 4);
    }
    // A take's windows snap to dark stone and never glow at night, so they are re-leaded in our glass, a diamond
    // lattice, and light as ours do (lighting.ts PANE): the panes a building lists (prompts.json, x y w h on the sheet,
    // for a take drawn fresh), else our own sprite's, doubled (a take redrawn from ours keeps our layout)
    const panes =
      job.panes ??
      ourPanes(o1).map(([x, y, w, h]) => [
        x * 2 + dx,
        y * 2 + dy,
        w * 2,
        h * 2,
      ]);
    for (const [x0, y0, w, h] of panes)
      for (let y = y0; y < y0 + h; y++)
        for (let x = x0; x < x0 + w; x++) {
          const i = (y * W + x) * 4,
            lead = (x + y) % 3 === 0 || (x - y + 99) % 3 === 0;
          if (out.data[i + 3] > 127 && !isKey(out.data, i))
            [out.data[i], out.data[i + 1], out.data[i + 2]] = lead
              ? [0x3a, 0x3a, 0x52]
              : [0x5a, 0x5a, 0x78];
        }
    // (the Council's plates are enamel, as its units' are: hero/well.ts enamel())
    if (job.enamel) enamel(out);
    return {
      png: sheet([[out]], W, H),
      meta: { w: W, h: H },
      report: {
        team,
        pad,
        panes: panes.length,
        px: [g.x1 - g.x0 + 1, g.y1 - g.y0 + 1],
        ours: [ob.x1 - ob.x0 + 1, ob.y1 - ob.y0 + 1],
      },
    };
  }

  // what unitBatch.ts lights after dusk on a ley sheet (uLey): a bright sea-green
  const lit = (r, g, b) => g > 153 && g > r + 51 && b > r + 25 && b < g - 20;
  // our frame's slot (1×): its biggest run of ley (lit, or the hot core), as a box
  const slotOf = (o) => {
    const w = o.width,
      on = (i) =>
        o.data[i + 3] &&
        (lit(o.data[i], o.data[i + 1], o.data[i + 2]) ||
          (o.data[i] === LEY[1][0] &&
            o.data[i + 1] === LEY[1][1] &&
            o.data[i + 2] === LEY[1][2]));
    const seen = new Uint8Array(w * o.height);
    let best = null;
    for (let s = 0; s < seen.length; s++) {
      if (seen[s] || !on(s * 4)) continue;
      const st = [s],
        px = [];
      seen[s] = 1;
      while (st.length) {
        const q = st.pop();
        px.push(q);
        for (const n of [q - 1, q + 1, q - w, q + w])
          if (
            n >= 0 &&
            n < seen.length &&
            Math.abs((n % w) - (q % w)) <= 1 &&
            !seen[n] &&
            on(n * 4)
          )
            ((seen[n] = 1), st.push(n));
      }
      if (!best || px.length > best.length) best = px;
    }
    if (!best) return null;
    const xs = best.map((q) => q % w),
      ys = best.map((q) => (q / w) | 0);
    return {
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      y0: Math.min(...ys),
      y1: Math.max(...ys),
    };
  };
  // `ley`: one slot per frame, ours' box at 2× (so as long and as tall as ours: DISTINCTNESS 2 rows by 5 at 1×), on the
  // take's own slot where it drew one near ours, else where ours is; LEY[3] round a LEY[4] core, on the body only. At
  // rest nothing else is lit (a take's glints and seams go a step dark); a blow keeps its light
  const stampSlot = (im, o, rest) => {
    // (`slotTake`: the take's own slot, where ours sits elsewhere: the sapper's is on its skirt, the take's on its pod)
    const t = job.slotTake && slotOf(im),
      w = im.width,
      s = t
        ? { x0: t.x0 / 2, x1: (t.x1 - 1) / 2, y0: t.y0 / 2, y1: (t.y1 - 1) / 2 }
        : slotOf(o);
    let box = null;
    if (s) {
      // (a wrought's at least 5 by 2 at 1×; a `lens`, the Ingeneer's, is as ours is)
      const sw = Math.max(job.lens ? 0 : 10, (s.x1 - s.x0 + 1) * 2),
        sh = Math.max(job.lens ? 0 : 4, (s.y1 - s.y0 + 1) * 2);
      let cx = Math.round(s.x0 + s.x1 + 1),
        cy = Math.round(s.y0 + s.y1 + 1);
      // the take's lit texels near ours: their middle
      let n = 0,
        tx = 0,
        ty = 0;
      for (let y = Math.max(0, cy - 8); y < Math.min(im.height, cy + 8); y++)
        for (let x = Math.max(0, cx - 10); x < Math.min(w, cx + 10); x++) {
          const i = at(im, x, y);
          if (im.data[i + 3] && lit(im.data[i], im.data[i + 1], im.data[i + 2]))
            (n++, (tx += x), (ty += y));
        }
      if (n >= 4)
        ((cx = Math.round(tx / n + 0.5)), (cy = Math.round(ty / n + 0.5)));
      box = { x0: cx - (sw >> 1), y0: cy - (sh >> 1), w: sw, h: sh };
    }
    for (let y = 0; y < im.height; y++)
      for (let x = 0; x < w; x++) {
        const i = at(im, x, y);
        if (!im.data[i + 3]) continue;
        const inBox =
          box &&
          x >= box.x0 &&
          x < box.x0 + box.w &&
          y >= box.y0 &&
          y < box.y0 + box.h;
        if (inBox && !isKey(im.data, i)) {
          const core =
            y > box.y0 &&
            y < box.y0 + box.h - 1 &&
            x > box.x0 + 1 &&
            x < box.x0 + box.w - 2;
          im.data.set([...LEY[core ? 1 : 0], 255], i);
        } else if (rest && lit(im.data[i], im.data[i + 1], im.data[i + 2]))
          im.data.set(DIM, i);
      }
  };
  const DIM = [0x2e, 0x7a, 0x5c, 255];
  // `grow`: the biggest plate is grown to `plate` (down and out from its top), where a take's falls under the 8% floor
  const finish = (im, o, rest, r) => {
    // (`grow: "union"`: the plates' pieces taken as one, for a band broken by legs: the sapper's skirt)
    const union = (ps) =>
      ps.length && {
        x0: Math.min(...ps.map((p) => p.x0)),
        x1: Math.max(...ps.map((p) => p.x1)),
        y0: Math.min(...ps.map((p) => p.y0)),
        y1: Math.max(...ps.map((p) => p.y1)),
        px: ps.flatMap((p) => p.px),
      };
    // (`plate` may be one box per facing, S to N: the Parcival's front is small, its flank long)
    if (job.plate)
      clamp(
        im,
        Array.isArray(job.plate[0]) ? job.plate[r] : job.plate,
        job.grow === "union"
          ? union(plates(im).filter((p) => p.px.length >= 6))
          : undefined,
        !!job.grow,
      );
    // `plates`: the plates top to bottom, each made that box (grown or cut) about its middle (the Ingeneer's two badges)
    if (job.plates) {
      const ps = plates(im)
        .filter((p) => p.px.length >= 6)
        .sort((a, b) => a.y0 - b.y0);
      job.plates.forEach((box, i) => ps[i] && clamp(im, box, ps[i], true));
    }
    if (LEY && o) stampSlot(im, o, rest);
    if (job.enamel) enamel(im);
    if (job.crest)
      crest(im, Array.isArray(job.crest[0]) ? job.crest[r] : job.crest);
    if (job.down) down(im, job.down);
    for (let n = 0; n < job.widen; n++) widen(im);
    if (job.ice != null) frost(im);
    return im;
  };
  // (a robe texel's step on the key: its luma over the dark range, the darkest two steps left to the shadow side)
  const robeKey = (d, i) =>
    KEY[
      Math.max(
        1,
        Math.min(
          5,
          1 + Math.floor(Math.min(luma(d[i], d[i + 1], d[i + 2]), 110) / 25),
        ),
      )
    ];
  const inner = (d, w, h, x, y) =>
    x > 0 &&
    y > 0 &&
    x < w - 1 &&
    y < h - 1 &&
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].every(([a, b]) => d[((y + b) * w + x + a) * 4 + 3] > 127);
  const crest = (im, [cw, cd]) => {
    const d = im.data,
      w = im.width,
      h = im.height;
    let tx = -1,
      ty = -1;
    for (let y = 0; y < h && ty < 0; y++)
      for (let x = 0; x < w; x++)
        if (d[(y * w + x) * 4 + 3] > 127 && isKey(d, (y * w + x) * 4))
          ((tx = x), (ty = y));
    if (ty < 0) return;
    for (let x = tx - (cw >> 1); x < tx - (cw >> 1) + cw; x++) {
      // (from the tip's row down past the halo and any gap to the hood's first dark texel)
      let y = ty;
      const dark = (i) =>
        d[i + 3] > 127 && (isKey(d, i) || luma(d[i], d[i + 1], d[i + 2]) <= 90);
      while (y < ty + cd && !dark((y * w + x) * 4)) y++;
      for (let n = 0; n < cd && y < h; n++, y++) {
        const i = (y * w + x) * 4;
        if (
          !(d[i + 3] > 127) ||
          (!isKey(d, i) && luma(d[i], d[i + 1], d[i + 2]) > 90)
        )
          break;
        if (!isKey(d, i) && inner(d, w, h, x, y))
          d.set([...robeKey(d, i), 255], i);
      }
    }
  };
  const down = (im, n) => {
    const d = im.data,
      w = im.width,
      h = im.height,
      src = d.slice(),
      b = bbox(im),
      low = b.y1 - ((b.y1 - b.y0) >> 3); // (not the paint at the look's foot: the Hand's cuff mouth seen from behind)
    for (let y = 0; y < low; y++)
      for (let x = 0; x < w; x++) {
        if (!(src[(y * w + x) * 4 + 3] > 127) || !isKey(src, (y * w + x) * 4))
          continue;
        for (let k = 1; k <= n && y + k < h; k++) {
          const i = ((y + k) * w + x) * 4;
          if (isKey(src, i)) break;
          if (!(src[i + 3] > 127) || !inner(src, w, h, x, y + k)) break;
          d.set([src[(y * w + x) * 4], 0, src[(y * w + x) * 4 + 2], 255], i);
        }
      }
  };
  const widen = (im) => {
    const d = im.data,
      w = im.width,
      h = im.height,
      src = d.slice();
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        if (
          src[i + 3] <= 127 ||
          isKey(src, i) ||
          luma(src[i], src[i + 1], src[i + 2]) > 90
        )
          continue;
        const nb = [i - 4, i + 4, i - w * 4, i + w * 4];
        if (nb.some((j) => src[j + 3] <= 127)) continue;
        const k = nb.find((j) => isKey(src, j));
        if (k !== undefined) d.set([src[k], src[k + 1], src[k + 2], 255], i);
      }
  };
  const frost = (im) => {
    const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      if (d[i + 3] <= 127 || (r === 255 && g === 0)) continue;
      const mx = Math.max(r, g, b),
        mn = Math.min(r, g, b);
      if (mx - mn < 12) continue;
      const h =
        mx === r
          ? (((g - b) / (mx - mn)) * 60 + 360) % 360
          : mx === g
            ? ((b - r) / (mx - mn)) * 60 + 120
            : ((r - g) / (mx - mn)) * 60 + 240;
      if (h < 160 || h > 235) continue;
      const l = luma(r, g, b);
      for (let c = 0; c < 3; c++)
        d[i + c] = Math.round(l + (d[i + c] - l) * job.ice);
    }
  };

  // a unit: rows S, SE, E, NE, N drawn, NW, W, SW mirrored; idle 1 | walk 4 | attack 4 | die 3 (| our other sets, doubled)
  const m = job.meta,
    fw = m.w,
    fh = m.h,
    W = fw * 2,
    H = fh * 2;
  const sets = m.sets.map((s) => (s.action === "idle" ? { ...s, n: 1 } : s));
  const col0 = {};
  let c = 0;
  for (const s of m.sets) ((col0[s.action] = c), (c += s.n));
  const report = {};
  const rows = [];
  for (let r = 0; r < 5; r++) {
    const D = job.dirs[r];
    const ours = crop(o1, 0, r * fh, fw, fh),
      ob = bbox(ours);
    const { im: idle0 } = snap(await loadV(D.idle), job.teamUp);
    clean(idle0);
    const gb = bbox(idle0);
    // where this facing's takes sit in the cell: the idle's feet on our foot row, centred on our figure
    const dx = Math.round(ob.x0 + ob.x1 + 1 - (gb.x0 + gb.x1 + 1) / 2),
      dy = ob.y1 * 2 + 1 - gb.y1;
    const foot = gb.y1 + dy;
    // (ox, oy): a clip's canvas against the idle's (v3 stores clips on a larger canvas, the start pose as frame 0)
    const place = (im, hold, ox = 0, oy = 0) => {
      const out = blank(W, H),
        b = bbox(im);
      blit(out, im, dx + ox, hold && b ? foot - b.y1 : dy + oy);
      return out;
    };
    const row = [];
    for (const s of sets) {
      if (s.action === "idle")
        row.push(finish(place(idle0, false), ours, true, r));
      else if (["walk", "attack", "die"].includes(s.action) && D[s.action]) {
        const fr = D[s.action];
        const { im: f0 } = snap(await loadV(fr[0]), job.teamUp);
        clean(f0);
        const fb = bbox(f0),
          ox = Math.round((gb.x0 + gb.x1 - fb.x0 - fb.x1) / 2),
          oy = gb.y1 - fb.y1;
        // a v3 clip keeps its start pose as frame 0: walk and attack take the four after it, the death its last three
        const pick =
          s.action === "die"
            ? [fr.length - 3, fr.length - 2, fr.length - 1]
            : [1, 2, 3, 4].map((i) => Math.min(fr.length - 1, i));
        let fx = 0;
        // (a set longer than the take, the Overlorn's eight-frame drift, shows each frame in turn for as long)
        for (const i of Array.from(
          { length: s.n },
          (_, j) => pick[Math.floor((j * Math.min(s.n, pick.length)) / s.n)],
        )) {
          const { im } = snap(await loadV(fr[i]), job.teamUp);
          fx += clean(
            im,
            s.action === "die"
              ? 6
              : job.islands && s.action === "walk"
                ? Infinity
                : s.action === "attack"
                  ? job.rubble
                  : 20,
          ); // loose arrows and rings in a stride or a shot go (the game shoots its own)
          row.push(
            finish(
              place(im, s.action !== "die", ox, oy),
              s.action === "die"
                ? null
                : crop(
                    o1,
                    (col0[s.action] +
                      Math.min(
                        pick.indexOf(i),
                        (m.sets.find((t) => t.action === s.action)?.n ?? 1) - 1,
                      )) *
                      fw,
                    r * fh,
                    fw,
                    fh,
                  ),
              s.action === "walk",
              r,
            ),
          );
        }
        report[`${s.action} ${r}`] = fx;
      } else
        for (let i = 0; i < s.n; i++) {
          // a set the takes didn't draw (or a missing clip): ours, doubled, on the same cell
          const mine = crop(
            own,
            (col0[s.action] + (s.action === "idle" ? 0 : i)) * fw,
            r * fh,
            fw,
            fh,
          );
          row.push(doubled(mine));
          report[`${s.action} ${r}`] = "ours";
        }
    }
    rows.push(row);
  }
  // NW, W, SW: NE, E, SE mirrored
  for (const k of [3, 2, 1])
    rows.push(
      rows[k].map((im) => {
        const out = blank(W, H);
        blit(out, im, 0, 0, true);
        return out;
      }),
    );
  return {
    png: sheet(rows, W, H),
    meta: {
      key: m.key ?? job.id,
      variant: m.variant,
      fw: W,
      fh: H,
      cols: rows[0].length,
      rows: 8,
      sets,
    },
    report,
  };
}
