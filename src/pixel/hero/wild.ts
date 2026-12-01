/**
 * Thornwild buildings (docs/lore/THORNWILD.md): grown, not built. A seat of power is a great oak
 * with a doorway in its roots; the rest are woven-branch bowers under turf and moss, each told
 * apart by what stands in its yard (antler racks, a moonwell, mushrooms, a yew, a stump anvil).
 * Team colour is cloth streamers tied in the branches. Ink-outlined like the other peoples'
 * buildings, so all three read at the same weight.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row, `S` its width.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';
import { crown } from '../trees';

const INK = 0x171717;
const BARK = [0x2e261e, 0x4a3c2e, 0x665240, 0x806a52];
const ROOT = [0x3a3026, 0x56483a, 0x70604e];
const OAK = [0x26321e, 0x384a2a, 0x4e6438, 0x687e48];
const OAK_OLD = [0x2a3020, 0x3e4630, 0x56603e, 0x707a50];
const YEW = [0x1e2a20, 0x2c3c2c, 0x3e523a, 0x546a48];
const MOSS = [0x4a5a36, 0x5a6c42, 0x6e8050];
const WEAVE = [0x3e3226, 0x5a4a38, 0x786450, 0x927c62];
const STONE = [0x4a4a46, 0x66665e, 0x86847a, 0xa4a094];
const BONE = [0x8e8674, 0xb0a890, 0xcec6aa];
// Warm colours stay under the team swap's red test (r > 1.45 g turns cyan for the blue player)
const GLOW = [0x8a6424, 0xc89434, 0xf0c050, 0xffe090];
const SAP = [0x3e6a26, 0x6a9a36, 0xa6d05a, 0xdcf49a];
const MOON = [0x2c3a4e, 0x45607a, 0x6e94b0, 0xb0d4e8];
const FUNGUS = [0x5a3e34, 0x7a5644, 0x9a7058, 0xbe9070];
// bilberries: blue-purple (red berries would trip the team swap)
const BERRY = [0x4a3e6a, 0x6a5a8a, 0x8a7aaa];
// trodden earth a step lighter than the meadow's shadows, so a yard never reads as a hole
const EARTH = [0x5a4a36, 0x6e5c44, 0x806c52];
// team placeholder ramp (swapped for the owner's colours at bake time)
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];

function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void, emitters?: Hero['emitters']): Hero {
  return {
    top,
    emitters,
    draw: () => {
      const S = size * 16;
      const p = new Pix(S, S + top);
      fn(p, top, S);
      return p;
    },
  };
}

/** Draw on a fresh layer, outline it in ink, and stack it onto `p`. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

// ---------------------------------------------------------------------------
// parts

/**
 * The yard. Drawn nowhere now: the terrain already tramples earth round every building, and a
 * painted disc read as a dark hole after weathering and the grade. Kept so callers read as intent.
 */
function yard(p: Pix, F: number, S: number, seed: number) {
  if (p) return;
  layer(
    p,
    (q) => {
      for (let y = F + 2; y < F + S; y++)
        for (let x = 1; x < S - 1; x++) {
          const ex = (x - S / 2) / (S / 2 - 1),
            ey = (y - F - S / 2) / (S / 2 - 1);
          if (ex * ex + ey * ey > 1.05 + (hash2(x >> 2, y >> 2, seed) - 0.5) * 0.25) continue;
          // calm trodden earth with a few moss clumps (busy mottling read as camouflage)
          const h = hash2(x >> 2, y >> 2, seed + 1);
          const g = hash2(x >> 1, y >> 1, seed + 2);
          q.set(x, y, h < 0.12 ? MOSS[1] : g < 0.08 ? EARTH[0] : g > 0.94 ? EARTH[2] : EARTH[1]);
        }
    },
    false,
  );
}

/** A gnarled trunk with buttress roots spreading over the ground; a doorway glows in its base. */
function bigTrunk(p: Pix, cx: number, foot: number, w: number, h: number, door: boolean) {
  layer(p, (q) => {
    // roots: four buttresses splaying out at the foot
    for (const [dx, len] of [
      [-1, w * 0.9],
      [1, w * 0.9],
      [-0.4, w * 0.6],
      [0.5, w * 0.7],
    ]) {
      const x0 = cx + dx * w * 0.35;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const x = Math.round(x0 + dx * i);
        const y = Math.round(foot - 3 + t * 4);
        const th = Math.max(1, Math.round(4 * (1 - t)));
        for (let k = 0; k < th; k++) q.set(x, y - k, ROOT[k === th - 1 ? 2 : 1]);
      }
    }
    // the trunk: lit on its left, furrowed
    for (let y = foot - h; y <= foot - 2; y++) {
      const flare = Math.max(0, (y - (foot - 8)) * 0.6);
      const half = w / 2 + flare;
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        const u = (x - (cx - half)) / (half * 2);
        let k = u < 0.25 ? 3 : u > 0.72 ? 1 : 2;
        if ((x + Math.floor(y / 5)) % 4 === 0) k = Math.max(0, k - 1);
        q.set(x, y, BARK[k]);
      }
    }
  });
  if (door) {
    // a pointed hollow in the roots, firelit within
    layer(p, (q) => {
      const dh = Math.round(h * 0.42),
        dw = Math.max(4, Math.round(w * 0.36));
      for (let j = 0; j < dh; j++) {
        const y = foot - 2 - j;
        const half = j > dh - 4 ? (dh - j) * (dw / 8) : dw / 2;
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) q.set(x, y, j < 2 ? GLOW[1] : j < dh * 0.5 ? GLOW[0] : 0x24180e);
      }
      q.set(Math.round(cx), foot - 3, GLOW[3]);
    });
  }
}

/** A canopy of clumps over a trunk, ink-outlined. `clumps` are [x, y, r]. */
function canopy(p: Pix, clumps: [number, number, number][], ramp: number[], seed: number) {
  layer(p, (q) => crown(q, clumps, ramp, seed));
}

/** Team streamers hanging from a branch at (x, y), `n` long. */
function streamer(p: Pix, x: number, y: number, n: number) {
  for (let j = 0; j < n; j++) {
    const sway = j > 2 ? (j & 2 ? 1 : 0) : 0;
    p.set(x + sway, y + j, TK[j === 0 ? 4 : j < n - 1 ? 2 : 1]);
    if (j < n - 2) p.set(x + 1 + sway, y + j, TK[3]);
  }
}

/** A woven-branch bower: a low dome of wattle under a turf-and-moss cap, a dark doorway. */
function bower(p: Pix, x: number, y: number, w: number, h: number, seed: number) {
  layer(p, (q) => {
    const cx = x + w / 2;
    for (let j = 0; j < h; j++) {
      const t = j / (h - 1);
      const half = (w / 2) * Math.sqrt(Math.max(0.05, 1 - (1 - t) * (1 - t) * 0.9));
      for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) {
        const u = (i - (cx - half)) / (half * 2);
        // wattle: horizontal withies, every other band offset, lit on the left
        const band = (j + (Math.floor(i / 3) & 1)) % 3 === 0;
        let k = u < 0.3 ? 3 : u > 0.72 ? 1 : 2;
        if (band) k = Math.max(0, k - 1);
        q.set(i, y + j, WEAVE[k]);
      }
    }
  });
  // the turf cap over the top third, a ragged edge of moss hanging down
  layer(p, (q) => {
    const cx = x + w / 2;
    const ch = Math.round(h * 0.45);
    for (let j = 0; j < ch; j++) {
      const t = j / (h - 1);
      const half = (w / 2) * Math.sqrt(Math.max(0.05, 1 - (1 - t) * (1 - t) * 0.9)) + 1;
      for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) {
        if (j === ch - 1 && hash2(i, seed, 3) < 0.4) continue;
        const u = (i - (cx - half)) / (half * 2);
        q.set(i, y + j - 1, MOSS[j === 0 || u < 0.3 ? 2 : u > 0.7 ? 0 : 1]);
      }
    }
  });
  // doorway
  layer(p, (q) => {
    const dx = Math.round(x + w / 2 - 2),
      dh = Math.max(4, Math.round(h * 0.4));
    q.rect(dx, y + h - dh, 4, dh, 0x1c140c);
    q.rect(dx + 1, y + h - dh - 1, 2, 1, 0x1c140c);
  });
}

/** An antler rack: a pole frame hung with shed antlers. */
function antlerRack(p: Pix, x: number, y: number, w: number) {
  layer(p, (q) => {
    q.rect(x, y - 9, 1, 10, BARK[1]);
    q.rect(x + w - 1, y - 9, 1, 10, BARK[1]);
    q.rect(x, y - 9, w, 1, BARK[2]);
    for (let i = 2; i < w - 2; i += 4) {
      q.set(i + x, y - 8, BONE[2]);
      q.set(i + x - 1, y - 7, BONE[1]);
      q.set(i + x + 1, y - 7, BONE[1]);
      q.set(i + x, y - 6, BONE[1]);
      q.set(i + x - 1, y - 5, BONE[0]);
    }
  });
}

/** A ring of standing stones around (cx, cy). */
function stoneRing(p: Pix, cx: number, cy: number, rx: number, ry: number, n: number, h: number) {
  const stones: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    stones.push([Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)]);
  }
  stones.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of stones)
    layer(p, (q) => {
      q.rect(x - 1, y - h, 3, h, STONE[2]);
      q.rect(x - 1, y - h, 1, h, STONE[3]);
      q.rect(x + 1, y - h + 1, 1, h - 1, STONE[1]);
      q.set(x, y - h - 1, STONE[2]);
    });
}

/** A pool: dark water with a lit rim and a glowing heart. */
function pool(p: Pix, cx: number, cy: number, rx: number, ry: number, ramp: number[]) {
  layer(p, (q) => {
    q.ellipse(cx, cy, rx, ry, (_x, _y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      return ny < -0.7 ? STONE[2] : d < 0.35 ? ramp[3] : d < 0.65 ? ramp[2] : ramp[1];
    });
  });
}

/** A mushroom: stem and a spotted cap. */
function mushroom(p: Pix, x: number, y: number, r: number) {
  layer(p, (q) => {
    q.rect(x - 1, y - r - 1, 2, r + 1, BONE[1]);
    q.ellipse(x, y - r - 1, r + 1, Math.max(1.5, r * 0.6), (_x, _y, nx, ny) => (ny < -0.3 ? FUNGUS[3] : nx > 0.4 ? FUNGUS[1] : FUNGUS[2]));
  });
  p.set(x - 1, y - r - 2, BONE[2]);
}

/** A thorn bush: a dark mass bristling with pale thorns. */
function thornBush(p: Pix, cx: number, cy: number, r: number, seed: number) {
  layer(p, (q) => {
    q.ellipse(cx, cy, r, r * 0.75, (x, y, nx, ny) => (ny + nx * 0.5 < -0.5 ? OAK[2] : hash2(x, y, seed) < 0.15 ? OAK[0] : OAK[1]));
    for (let i = 0; i < r * 2; i++) {
      const a = hash2(i, seed, 2) * Math.PI * 2;
      q.set(Math.round(cx + Math.cos(a) * (r + 1)), Math.round(cy + Math.sin(a) * (r * 0.75 + 1)), BONE[1]);
    }
  });
}

/** A woven-branch fence along a row. */
function wattleFence(p: Pix, x0: number, x1: number, y: number) {
  layer(p, (q) => {
    for (let x = x0; x <= x1; x += 4) q.rect(x, y - 5, 1, 6, BARK[1]);
    for (let x = x0; x <= x1; x++) {
      q.set(x, y - 4 + ((x >> 1) & 1), WEAVE[2]);
      q.set(x, y - 2 + (((x >> 1) + 1) & 1), WEAVE[1]);
    }
  });
}

// ---------------------------------------------------------------------------
// buildings

/** The seat of power: Heart Oak, Elder Oak, Mother Tree (growing with each tier). */
function seat(tier: 0 | 1 | 2) {
  return (p: Pix, F: number, S: number) => {
    yard(p, F, S, 11 + tier);
    const cx = S / 2,
      foot = F + S - 6;
    const tw = 12 + tier * 3,
      th = 30 + tier * 6;
    bigTrunk(p, cx, foot, tw, th, true);
    const top = foot - th;
    const R = 13 + tier * 2;
    const clumps: [number, number, number][] = [
      [cx, top - 4, R],
      [cx - R * 0.9, top + 2, R * 0.75],
      [cx + R * 0.9, top + 2, R * 0.75],
      [cx - R * 0.5, top - R * 0.6, R * 0.6],
      [cx + R * 0.55, top - R * 0.55, R * 0.6],
    ];
    if (tier >= 1)
      clumps.push(
        [cx - R * 1.5, top + 8, R * 0.5],
        [cx + R * 1.5, top + 8, R * 0.5],
      );
    canopy(p, clumps, tier === 2 ? OAK_OLD : OAK, 60 + tier);
    // lantern hollows in the trunk, streamers from the lowest boughs
    for (let i = 0; i < tier; i++) {
      const lx = Math.round(cx + (i ? 3 : -4)),
        ly = foot - th + 10 + i * 7;
      p.set(lx, ly, GLOW[2]);
      p.set(lx, ly + 1, GLOW[1]);
    }
    streamer(p, Math.round(cx - R * 1.1), top + 10, 7 + tier);
    streamer(p, Math.round(cx + R * 1.0), top + 9, 6 + tier);
    if (tier === 2) {
      streamer(p, Math.round(cx - R * 0.2), top + 12, 6);
      stoneRing(p, cx, foot - 1, S / 2 - 4, 4, 6, 6);
    }
  };
}

/** Berry Bower (farm): rows of bramble bushes heavy with dark berries before a little bower. */
function berryBower(variant: number) {
  return (p: Pix, F: number, S: number) => {
    yard(p, F, S, 21 + variant);
    bower(p, variant === 1 ? 2 : 14, F - 2, 16, 12, 22 + variant);
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 3; c++) {
        const x = 5 + c * 11 + (r & 1) * 4,
          y = F + 16 + r * 8;
        layer(p, (q) => q.ellipse(x, y, 4, 3, (xx, yy, nx, ny) => (ny + nx * 0.4 < -0.4 ? OAK[3] : ny > 0.5 ? OAK[1] : hash2(xx, yy, 7) < 0.15 ? OAK[1] : OAK[2])));
        for (let k = 0; k < 4; k++) p.set(x - 2 + ((k * 3) % 5), y - 1 + (k & 1), BERRY[k & 1 ? 2 : 1]);
      }
    streamer(p, variant === 1 ? 26 : 6, F - 4, 6);
  };
}

/** Hunting Lodge (barracks): a long bower, antler rack, a hide on a drying frame. */
function lodge(p: Pix, F: number, S: number) {
  yard(p, F, S, 31);
  bower(p, 6, F - 6, 30, 22, 32);
  antlerRack(p, 2, F + 30, 12);
  layer(p, (q) => {
    // hide stretched on a frame
    q.rect(34, F + 14, 1, 16, BARK[1]);
    q.rect(45, F + 14, 1, 16, BARK[1]);
    q.rect(35, F + 16, 10, 9, WEAVE[2]);
    q.rect(36, F + 17, 8, 7, 0x7a6a52);
  });
  streamer(p, 38, F - 3, 7);
}

/** Bowyer's Glade (mill): a dark yew, staves drying, a target of woven straw. */
function bowyer(p: Pix, F: number, S: number) {
  yard(p, F, S, 41);
  bigTrunk(p, 14, F + 30, 6, 16, false);
  canopy(p, [[14, F + 4, 11], [7, F + 9, 7], [21, F + 9, 7], [14, F - 4, 7]], YEW, 42);
  bower(p, 26, F + 4, 18, 14, 43);
  layer(p, (q) => {
    // a bundle of staves leaning on a rail
    for (let i = 0; i < 5; i++) q.line(24 + i * 2, F + 40, 28 + i * 2, F + 24, BARK[2 + (i & 1)]);
    q.rect(23, F + 30, 14, 1, BARK[1]);
  });
  streamer(p, 3, F + 6, 6);
}

/** Thornwright (smith): a stump anvil, racks of thorned clubs, a smoking bower. */
function thornwright(p: Pix, F: number, S: number) {
  yard(p, F, S, 51);
  bower(p, 4, F - 2, 26, 18, 52);
  layer(p, (q) => {
    // stump anvil with a heated thorn on it
    q.ellipse(36, F + 30, 6, 3, BARK[2]);
    q.rect(31, F + 30, 11, 6, BARK[1]);
    q.rect(31, F + 30, 3, 6, BARK[2]);
  });
  p.set(35, F + 29, GLOW[2]);
  p.set(36, F + 29, GLOW[3]);
  layer(p, (q) => {
    // club rack
    q.rect(2, F + 26, 14, 1, BARK[2]);
    for (let i = 0; i < 3; i++) {
      q.rect(4 + i * 4, F + 22, 2, 14, BARK[1]);
      q.set(3 + i * 4, F + 23, BONE[1]);
      q.set(6 + i * 4, F + 25, BONE[1]);
    }
  });
  streamer(p, 28, F - 1, 6);
}

/** Elk Paddock (stables): a wattle-fenced run, a shelter bower, antlers on the gate. */
function paddock(p: Pix, F: number, S: number) {
  yard(p, F, S, 61);
  bower(p, 2, F - 4, 22, 16, 62);
  wattleFence(p, 2, S - 3, F + 40);
  wattleFence(p, 26, S - 3, F + 18);
  layer(p, (q) => {
    // the gate posts with antlers on top
    for (const x of [26, S - 4]) {
      q.rect(x, F + 12, 2, 8, BARK[1]);
      q.set(x - 1, F + 11, BONE[2]);
      q.set(x + 2, F + 11, BONE[2]);
      q.set(x - 2, F + 10, BONE[1]);
      q.set(x + 3, F + 10, BONE[1]);
    }
  });
  streamer(p, 20, F - 2, 6);
}

/** Moonwell Circle (arcane): standing stones around a glowing pool. */
function moonwell(p: Pix, F: number, S: number) {
  yard(p, F, S, 71);
  stoneRing(p, S / 2, F + S / 2 + 4, 17, 9, 7, 12);
  pool(p, S / 2, F + S / 2 + 4, 9, 5, MOON);
  streamer(p, 6, F + 10, 6);
}

/** Moth Hollow (aviary): a vast hollow stump hung with glowing cocoons. */
function mothHollow(p: Pix, F: number, S: number) {
  yard(p, F, S, 81);
  layer(p, (q) => {
    q.ellipse(S / 2, F + 14, 17, 6, BARK[3]);
    q.rect(S / 2 - 17, F + 14, 35, 22, BARK[2]);
    q.rect(S / 2 + 6, F + 14, 12, 22, BARK[1]);
  });
  layer(p, (q) => q.ellipse(S / 2, F + 14, 13, 4, 0x1a120c));
  for (const [x, y] of [
    [10, F + 22],
    [20, F + 26],
    [30, F + 21],
    [38, F + 27],
  ])
    layer(p, (q) => {
      q.rect(x, y - 4, 1, 4, BONE[0]);
      q.ellipse(x, y + 1, 2, 3, (_x, _y, _nx, ny) => (ny < 0 ? GLOW[3] : GLOW[2]));
    });
  streamer(p, 6, F + 12, 6);
}

/** Briar Ward (tower): a twisted spire of thorned wood, a watcher's nest at the top. */
function briarWard(level: number) {
  return (p: Pix, F: number, S: number) => {
    yard(p, F, S, 91);
    const cx = S / 2;
    layer(p, (q) => {
      for (let y = F - 20; y < F + S - 4; y++) {
        const t = (y - (F - 20)) / (S + 16);
        const half = 2 + t * 5;
        const sw = Math.sin(y * 0.25) * 1.5;
        for (let x = Math.round(cx + sw - half); x <= Math.round(cx + sw + half); x++) {
          const u = (x - (cx + sw - half)) / (half * 2);
          q.set(x, y, BARK[u < 0.3 ? 3 : u > 0.7 ? 1 : 2]);
        }
        if (y % 4 === 0) {
          q.set(Math.round(cx + sw - half - 1), y, BONE[1]);
          q.set(Math.round(cx + sw + half + 1), y + 2, BONE[1]);
        }
      }
    });
    // the nest: a woven platform with a hood of thorns
    layer(p, (q) => {
      q.ellipse(cx, F - 20, 9, 3, WEAVE[2]);
      for (let i = -8; i <= 8; i += 3) q.line(cx + i, F - 21, cx + i * 1.3, F - 27 - (level > 0 ? 3 : 0), BARK[2]);
    });
    if (level === 2) {
      p.set(cx, F - 23, GLOW[3]);
      p.set(cx - 1, F - 23, GLOW[2]);
    } else if (level === 1) {
      p.set(cx, F - 23, SAP[3]);
      p.set(cx + 1, F - 23, SAP[2]);
    }
    streamer(p, cx + 6, F - 18, 6);
    thornBush(p, 6, F + S - 6, 4, 92);
    thornBush(p, S - 6, F + S - 5, 4, 93);
  };
}

/** Rot Garden (workshop): a ring of great mushrooms around a mound of rot. */
function rotGarden(p: Pix, F: number, S: number) {
  yard(p, F, S, 101);
  layer(p, (q) => q.ellipse(S / 2, F + S / 2 + 4, 12, 6, (x, y) => (hash2(x, y, 102) < 0.3 ? 0x2a2014 : 0x3a2e1e)));
  for (const [x, y, r] of [
    [10, F + 22, 6],
    [36, F + 20, 7],
    [22, F + 14, 9],
    [16, F + 38, 4],
    [34, F + 38, 5],
  ] as [number, number, number][])
    mushroom(p, x, y + r + 4, r);
  streamer(p, 42, F + 4, 6);
}

/** Hart's Ring (chapel): a ring of shed antlers on stakes around a standing stone. */
function hartsRing(p: Pix, F: number, S: number) {
  yard(p, F, S, 111);
  layer(p, (q) => {
    q.rect(S / 2 - 3, F + 6, 7, 24, STONE[2]);
    q.rect(S / 2 - 3, F + 6, 2, 24, STONE[3]);
    q.rect(S / 2 + 2, F + 8, 2, 22, STONE[1]);
  });
  p.set(S / 2, F + 14, SAP[3]);
  p.set(S / 2, F + 15, SAP[2]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.round(S / 2 + Math.cos(a) * 18),
      y = Math.round(F + S / 2 + 6 + Math.sin(a) * 9);
    layer(p, (q) => {
      q.rect(x, y - 6, 1, 7, BARK[1]);
      q.set(x - 1, y - 7, BONE[2]);
      q.set(x + 1, y - 7, BONE[2]);
      q.set(x - 2, y - 8, BONE[1]);
      q.set(x + 2, y - 8, BONE[1]);
    });
  }
  streamer(p, S / 2 + 6, F + 6, 7);
}

/** Generic grown hall for rarely seen buildings (the parked navy's yards and works). */
function grownHall(seed: number) {
  return (p: Pix, F: number, S: number) => {
    yard(p, F, S, seed);
    bower(p, 6, F - 4, S - 12, Math.round(S * 0.5), seed + 1);
    thornBush(p, 6, F + S - 6, 4, seed + 2);
    streamer(p, S - 8, F - 4, 6);
  };
}

/** Grove (planted beside a vein or ley stones): young trees ringing a glowing stump. */
function grove(p: Pix, F: number, S: number) {
  yard(p, F, S, 121);
  layer(p, (q) => {
    q.ellipse(S / 2, F + S / 2 + 4, 5, 2, BARK[3]);
    q.rect(S / 2 - 5, F + S / 2 + 4, 11, 4, BARK[2]);
  });
  p.set(S / 2, F + S / 2 + 3, SAP[3]);
  for (const [x, y] of [
    [6, F + 12],
    [26, F + 10],
    [8, F + 28],
    [26, F + 28],
  ]) {
    layer(p, (q) => q.rect(x, y, 2, 6, BARK[2]));
    canopy(p, [[x + 1, y - 2, 5]], OAK, x + y);
  }
  streamer(p, 16, F + 2, 5);
}

/** Thicket: a short-lived knot of briars. */
function thicket(p: Pix, F: number, S: number) {
  thornBush(p, S / 2, F + S / 2 + 1, 6, 131);
  thornBush(p, S / 2 - 3, F + S / 2 - 3, 4, 132);
}

export const WILD_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 28, seat(0), [{ x: 32, y: 50, kind: 'smoke' }]),
  keep: hero(4, 38, seat(1), [{ x: 32, y: 56, kind: 'smoke' }]),
  castle: hero(4, 48, seat(2), [{ x: 32, y: 66, kind: 'magic' }]),
  barracks: hero(3, 10, lodge),
  mill: hero(3, 14, bowyer),
  smith: hero(3, 8, thornwright, [{ x: 14, y: 8, kind: 'smoke' }]),
  stables: hero(3, 8, paddock),
  arcane: hero(3, 12, moonwell, [{ x: 24, y: 34, kind: 'magic' }]),
  aviary: hero(3, 6, mothHollow, [{ x: 24, y: 18, kind: 'magic' }]),
  tower: hero(2, 30, briarWard(0)),
  guardtower: hero(2, 34, briarWard(1)),
  cannontower: hero(2, 34, briarWard(2)),
  workshop: hero(3, 6, rotGarden),
  chapel: hero(3, 8, hartsRing, [{ x: 24, y: 22, kind: 'magic' }]),
  shipyard: hero(3, 8, grownHall(141)),
  refinery: hero(3, 8, grownHall(151)),
  foundry: hero(3, 8, grownHall(161)),
  oilrig: hero(3, 8, grownHall(171)),
  grove: hero(2, 8, grove, [{ x: 16, y: 26, kind: 'magic' }]),
  thicket: hero(1, 4, thicket),
};

/** Berry Bower farm, in three plot variants. */
export function wildFarm(variant: number): Pix {
  const v = ((variant % 3) + 3) % 3;
  const p = new Pix(32, 32 + 10);
  berryBower(v)(p, 10, 32);
  return p;
}

/** A Thornwild building site: a mound of turned earth with a sapling planted in it (they grow, not build). */
export function wildSite(size: number, top: number, grown = 0): Pix {
  const S = size * 16;
  const p = new Pix(S, S + top);
  const F = top;
  layer(p, (q) => q.ellipse(S / 2, F + S / 2 + 2, S / 2 - 3, S / 3, (x, y, nx, ny) => (ny < -0.4 ? EARTH[2] : hash2(x >> 1, y >> 1, 5) < 0.2 ? EARTH[0] : EARTH[1])));
  // the sapling (a planted seed) or a young tree (half grown), so the stage reads at a glance
  const k = grown ? 1 + size * 0.35 : 1;
  const tH = Math.round(8 * k),
    base = F + S / 2 + 1;
  layer(p, (q) => q.rect(S / 2 - (grown ? 1 : 0), base - tH, grown ? 2 : 1, tH + 1, BARK[3]));
  canopy(p, [[S / 2, base - tH - 3 * k, 4 * k], [S / 2 - 3 * k, base - tH, 3 * k], [S / 2 + 3 * k, base - tH, 3 * k]], OAK, 9);
  // a ring of marker stones
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    const x = Math.round(S / 2 + Math.cos(a) * (S / 2 - 5)),
      y = Math.round(F + S / 2 + 2 + Math.sin(a) * (S / 3 - 2));
    layer(p, (q) => q.rect(x - 1, y - 2, 3, 2, STONE[2]));
  }
  return p;
}

/**
 * Bramble Hedge (wall), one tile with links to its neighbours (1 N, 2 E, 4 S, 8 W): a clipped
 * knot of thorny hedge over the tile, running out along each link.
 */
export function wildWall(links: number, wallTop: number): Pix {
  const p = new Pix(16, 16 + wallTop);
  const by = wallTop + 12;
  const blob = (cx: number, cy: number, rx: number, ry: number, seed: number) =>
    layer(p, (q) => {
      q.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => (ny + nx * 0.4 < -0.45 ? OAK[3] : ny > 0.45 ? OAK[0] : hash2(x, y, seed) < 0.18 ? OAK[0] : OAK[2]));
      for (let i = 0; i < 4; i++) q.set(Math.round(cx + (hash2(i, seed, 1) - 0.5) * rx * 2), Math.round(cy - ry + hash2(i, seed, 2) * ry), BONE[1]);
    });
  if (links & 1) blob(8, by - 9, 5, 5, 1);
  if (links & 8) blob(3, by - 4, 5, 5, 8);
  if (links & 2) blob(13, by - 4, 5, 5, 2);
  blob(8, by - 4, 6, 6, 3);
  if (links & 4) blob(8, by + 1, 5, 4, 4);
  return p;
}
