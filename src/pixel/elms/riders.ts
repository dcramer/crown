/**
 * The Night Elms' riders on their pale great-cats (ART-BIBLE §3): the Hauntress, a low hooded rider with leaf sprigs
 * swept back, a team cloak and saddle cloth, a three-crescent moon glaive raised; and the Priestess of the Gloam on a
 * larger white cat, sitting upright with a bow drawn under a disc of moonlight. The cats are pale ash, striped dark, long
 * and low, ears and muzzle drawn to read at 1× (the frames' production fix); the riders a step bigger and paler than
 * in the frame, so they hold against the cloak.
 *
 * Painted in "rig" units: x forward from the cat's middle, y up from the ground, `s` px per unit.
 */
import { Pix } from '../Pix';
import { ASH, LEATHER, MOON, SKIN, TEAM, ball, bar, crescent, fray, glaive, slab, sprig } from './kit';
import { BOB, part, type Ask, type Painter } from './rig';
import type { Ramp } from '../palette';

/** The Priestess's deep hood, moss: the darkest thing on her, so she reads over the pale cat (night violet was the Rimeswarm's). */
const GLOAM = [0x393a28, 0x55563e, 0x6d6e55, 0x87876e, 0xa2a288];
/**
 * Moon-silver: the Priestess's bow, the trim on her saddle, and the Hauntress's glaive blades (in the moon's lavender
 * they sat a ΔE of 12–18 from every step of a blue side's cloak, teamcheck: the cloak read as more glaive). Neutral, cold.
 */
const SILVER = [0x515457, 0x7b7e81, 0xa2a6a9, 0xc4c8cb, 0xdde0e3];

interface Rider {
  /** Pixels per rig unit. */
  s: number;
  w: number;
  h: number;
  foot: number;
  hood: Ramp;
  /** The rider's weapon: the glaive (Hauntress) or the bow (Priestess). */
  arms: 'glaive' | 'bow';
  /** The cat's size over the Hauntress's. */
  cat: number;
}

// (the hood is the cloak's, in team colour: in grey felt only the cloak's wedge carried her side, a sliver head-on)
const HAUNTRESS: Rider = { s: 1, w: 38, h: 36, foot: 33, hood: TEAM, arms: 'glaive', cat: 1 };
const PRIESTESS: Rider = { s: 1.22, w: 46, h: 44, foot: 41, hood: GLOAM, arms: 'bow', cat: 1.06 };

/** A leg from (x0, y0) down to the paw at (x1, y1): `w` thick, a broad paw at its foot. */
function leg(l: Pix, X: (x: number) => number, Y: (y: number) => number, x0: number, y0: number, x1: number, y1: number, w: number, c: Ramp, lit: number) {
  bar(l, Math.round(X(x0) - w / 2), Math.round(Y(y0)), Math.round(X(x1) - w / 2), Math.round(Y(y1)) - 1, w, c[lit]);
  // the lit front edge of the leg
  l.line(Math.round(X(x0) + w / 2 - 1), Math.round(Y(y0)), Math.round(X(x1) + w / 2 - 1), Math.round(Y(y1)) - 1, c[Math.min(c.length - 1, lit + 1)]);
  l.rect(Math.round(X(x1) - w / 2), Math.round(Y(y1)) - 1, w + 1, 1, c[Math.min(c.length - 1, lit + 1)]);
}

/** The great-cat and its rider in profile, facing right. */
function side(r: Rider, a: Ask): Pix {
  const p = new Pix(r.w, r.h);
  // the attack moves the cat, not only her arm: it gathers back on its haunches, lunges with a forepaw raised, settles
  const st = a.act === 'attack' ? a.i : -1;
  const s = r.s,
    ox = r.w / 2 - 1 + (st === 0 ? -1 : st === 1 ? 1.5 : st === 2 ? 0.8 : 0),
    k = r.cat;
  const X = (x: number) => ox + x * s,
    Y = (y: number) => r.foot - y * s;
  const walking = a.act === 'walk';
  const ph = (a.i * Math.PI) / 2;
  const bob = walking ? BOB[a.i] * 0.5 : 0;
  // the prowl: the near and far legs of each pair in opposite phase, the fore and hind pairs half a stride apart
  const reach = walking ? 2.6 : 1.6;
  const foot = (base: number, phase: number) => ({ x: base + Math.sin(phase) * reach, y: walking && Math.cos(phase) > 0.3 ? 1 : 0 });
  const hindN = foot(-7.5 * k, ph),
    hindF = foot(-6 * k, ph + Math.PI),
    foreN = st === 1 ? { x: 6.5 * k + 3, y: 2.4 } : foot(6.5 * k, ph + Math.PI),
    foreF = foot(8 * k, ph);
  const by = 8.4 * k - bob + (st === 0 ? -1 : st === 1 ? 0.8 : 0);
  // the tail: long, low, curling up at its dark tip
  part(p, (l) => {
    const n = 18;
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const x = -10 * k - t * 6 * k,
        y = by + 1 - Math.sin(t * 2.6) * 3 + t * t * 7 + (walking ? Math.sin(ph + t * 3) * 0.6 : 0);
      // (thick and ringed: a thin grey line was a rat's)
      const c = t > 0.78 ? ASH[0] : j % 4 === 2 ? ASH[0] : ASH[3];
      l.set(Math.round(X(x)), Math.round(Y(y)), c);
      l.set(Math.round(X(x)), Math.round(Y(y)) + 1, t > 0.78 || j % 4 === 2 ? ASH[0] : ASH[2]);
      l.set(Math.round(X(x)) + 1, Math.round(Y(y)) + 1, t > 0.78 ? ASH[0] : ASH[1]);
    }
  });
  // the far legs, in shade
  part(p, (l) => {
    leg(l, X, Y, -6 * k, by - 2, hindF.x, hindF.y, 2, ASH, 0);
    leg(l, X, Y, 7.5 * k, by - 2, foreF.x, foreF.y, 2, ASH, 1);
  });
  // the cat in one mass with its near legs (no ink seam across the flank): haunch, a long barrel and high shoulders,
  // pale belly, dark stripes slanting down from the spine
  part(p, (l) => {
    ball(l, X(-7 * k), Y(by + 0.2), 4.3 * s * k, 4.1 * s * k, ASH, -0.06);
    ball(l, X(-0.5 * k), Y(by), 8 * s * k, 3.5 * s * k, ASH, -0.06);
    ball(l, X(6.5 * k), Y(by + 0.6), 4.3 * s * k, 4.4 * s * k, ASH, 0);
    for (let x = Math.round(X(-5 * k)); x <= X(5 * k); x++) {
      const y = Math.round(Y(by - 3 * k));
      if (l.has(x, y) && l.has(x, y - 1)) l.set(x, y, ASH[3]);
    }
    for (const sx of [-9.5, -6.5, -3.5, -0.5, 2.5, 5.5, 8]) {
      const x0 = Math.round(X(sx * k)),
        top = Math.round(Y(by + 3.4 * k + (sx > 5 ? 0.8 : 0)));
      for (let j = 0; j < 3; j++) {
        const x = x0 - (j > 0 ? 1 : 0),
          y = top + j + 1;
        if (l.has(x, y)) l.set(x, y, j === 2 ? ASH[1] : ASH[0]);
      }
    }
    leg(l, X, Y, -7.5 * k, by - 1.5, hindN.x, hindN.y, Math.round(2.4 * s), ASH, 2);
    leg(l, X, Y, 6.2 * k, by - 2, foreN.x, foreN.y, Math.round(2.4 * s), ASH, 3);
    // fur tufts along the back and the ruff (a smooth back was a pale stone's outline; every fourth pixel, not a row of spines)
    fray(l, { every: 4, seed: 11, sides: 't', long: 0 });
  });
  // the saddle cloth: team colour down the flank, a pale trim at its hem
  part(p, (l) => {
    // (a hand deeper than the frame's: at 1× a shallow cloth was a red line on a white cat)
    slab(l, [[X(-4 * k), Y(by + 3.6 * k)], [X(4.5 * k), Y(by + 3.8 * k)], [X(4.5 * k), Y(by - 0.6)], [X(0.5 * k), Y(by - 1.6)], [X(-4 * k), Y(by - 0.6)]], TEAM, 0.62, 0.35);
    for (let x = Math.round(X(-4 * k)); x <= X(4.5 * k); x += 2) {
      const y = Math.round(Y(by - 1.1));
      if (l.has(x, y - 1)) l.set(x, y - 1, r.arms === 'bow' ? SILVER[3] : MOON[3]);
    }
  });
  rider(p, r, a, X, Y, by + 2.8 * k);
  // the head: broad and round, low and forward, ears up and dark-tipped, a short pale muzzle, a dark nose, a moonlit
  // eye under a dark brow (a long head read as a rat, a square one as a dog)
  part(p, (l) => {
    const hx = 11.2 * k,
      hy = by + 2.4 * k;
    ball(l, X(hx - 0.4 * k), Y(hy - 0.6), 3.4 * s * k, 2.6 * s * k, ASH, -0.04);
    ball(l, X(hx), Y(hy), 3.6 * s * k, 3.3 * s * k, ASH, 0.12);
    ball(l, X(hx + 2.5 * k), Y(hy - 1.1), 1.9 * s * k, 1.6 * s * k, ASH, 0.36);
    // ears: tall triangles, dark-tipped, the near one lit
    for (const [ex, c] of [[-2, ASH[2]], [0.2, ASH[3]]] as const) {
      const x = Math.round(X(hx + ex * k)),
        y = Math.round(Y(hy + 3 * k));
      l.set(x, y, c);
      l.set(x + 1, y, ASH[1]);
      l.set(x, y - 1, c);
      l.set(x, y - 2, ASH[0]);
    }
    const nx = Math.round(X(hx + 4 * k)),
      ny = Math.round(Y(hy - 0.4));
    l.set(nx, ny, ASH[0]);
    l.set(nx - 1, ny + 2, ASH[1]);
    l.set(nx - 2, ny + 2, ASH[1]);
    const ex = Math.round(X(hx + 1.3 * k)),
      ey = Math.round(Y(hy + 0.6));
    // (the eye a step under the crescent on its brow: the people's mark is the palest thing on the head)
    l.set(ex, ey, MOON[3]);
    l.set(ex - 1, ey - 1, ASH[0]);
    l.set(ex, ey - 1, ASH[0]);
    // a stripe on the cheek
    l.set(ex - 2, ey + 1, ASH[0]);
    l.set(ex - 2, ey + 2, ASH[1]);
    // the people's crescent on its forehead, over the eye
    crescent(l, ex - 3, ey - 2, 3, true);
  });
  return p;
}

/**
 * The rider in profile, as the style frame has her: low over the cat's neck, a compact body, the team cloak a wedge
 * streaming back, the hood a step bigger and paler than the frame's (production fix 4), tines swept back, the weapon
 * held up before her. Nothing of hers hangs down the cat's flank: there the cat must read.
 */
function rider(p: Pix, r: Rider, a: Ask, X: (x: number) => number, Y: (y: number) => number, hip: number) {
  const st = a.act === 'attack' ? a.i : -1;
  const rip = a.act === 'walk' ? [0, 1, 0, -1][a.i] * 0.5 : st === 1 ? -0.8 : 0;
  // (the Priestess sits upright, head over her hips; the Hauntress rides low and forward)
  const hd = r.arms === 'bow' ? { x: 3.4, y: hip + 7.2 } : { x: 5.2, y: hip + 6.2 };
  part(p, (l) => {
    slab(l, [[X(1), Y(hip + 5.2)], [X(4), Y(hip + 4.4)], [X(-0.6), Y(hip)], [X(-8.4), Y(hip - 0.4 + rip)], [X(-5), Y(hip + 3 + rip)]], TEAM, 0.66, 0.4);
    l.line(Math.round(X(1)), Math.round(Y(hip + 5.2)), Math.round(X(-5)), Math.round(Y(hip + 3 + rip)), TEAM[4]);
    // the cloak's trailing edge torn in leaf points
    fray(l, { every: 2, seed: 4, sides: 'b' });
  });
  part(p, (l) => {
    slab(l, r.arms === 'bow' ? [[X(1.4), Y(hip + 5.8)], [X(4.8), Y(hip + 5.8)], [X(4.4), Y(hip)], [X(1), Y(hip)]] : [[X(2), Y(hip + 5.4)], [X(5.4), Y(hip + 4.4)], [X(4.4), Y(hip)], [X(0.8), Y(hip)]], LEATHER, 0.7, 0.3);
    // a pale sash across it
    l.line(Math.round(X(1.6)), Math.round(Y(hip + 1)), Math.round(X(4.6)), Math.round(Y(hip + 4)), r.hood[3]);
  });
  part(p, (l) => {
    if (r.arms === 'bow') moonDisc(l, X(hd.x - 0.6), Y(hd.y + 1.6), 3.4);
    ball(l, X(hd.x), Y(hd.y), 2.5 * r.s, 2.4 * r.s, r.hood, 0.12);
    const fx = Math.round(X(hd.x + 1.5)),
      fy = Math.round(Y(hd.y - 0.4));
    l.set(fx, fy, SKIN[3]);
    l.set(fx - 1, fy, SKIN[2]);
    l.set(fx, fy + 1, SKIN[1]);
    l.set(fx - 1, fy - 1, r.hood[0]);
    l.set(fx, fy - 1, r.hood[0]);
    // leaf sprigs swept back off the hood (antlers are the Warden's alone)
    sprig(l, Math.round(X(hd.x - 1.6)), Math.round(Y(hd.y + 1.6)), -1, -1, r.s > 1.1 ? 3 : 2);
    sprig(l, Math.round(X(hd.x - 2.4)), Math.round(Y(hd.y + 0.4)), -1, 0, 2);
    // the Hauntress wears the people's crescent on her brow (the Priestess has her moon disc)
    if (r.arms === 'glaive') crescent(l, fx - 3, fy - 2, 3);
  });
  part(p, (l) => {
    const sh = { x: 4.4, y: hip + 3.8 };
    if (r.arms === 'glaive') {
      // up before her as she rides; wound back over her head, flung forward, followed through low
      const hand = st === 0 ? { x: 1.6, y: hip + 9 } : st === 1 ? { x: 10, y: hip + 4.6 } : st === 2 ? { x: 9, y: hip + 1.4 } : { x: 8.6, y: hip + 7.6 };
      bar(l, Math.round(X(sh.x)), Math.round(Y(sh.y)), Math.round(X(hand.x)), Math.round(Y(hand.y)), 2, LEATHER[3]);
      const g = st === 0 ? { x: -1.4, y: hand.y + 2.4 } : st === 1 ? { x: 12.8, y: hand.y + 1.6 } : st === 2 ? null : { x: hand.x + 2, y: hand.y + 4 };
      if (g) glaive(l, X(g.x), Y(g.y), 4 * r.s, a.i * 0.9 + (a.act === 'walk' ? 0.5 : 0), LEATHER[3], SILVER[2]);
      if (st === 1)
        for (let t = 0; t <= 1; t += 0.07) {
          const x = Math.round(X(1 + t * 11)),
            y = Math.round(Y(hip + 12 - Math.sin(t * Math.PI) * 1.5 - t * 6));
          if (!l.has(x, y)) l.set(x, y, t > 0.6 ? MOON[3] : MOON[2]);
        }
    } else {
      // the bow held up before her, drawn on the attack
      const draw = st === 0 ? 1.5 : st === 1 ? 3 : 1.8;
      const bx = sh.x + 4.2,
        by = sh.y + 2;
      for (let t = -1; t <= 1; t += 0.06) l.set(Math.round(X(bx + (1 - t * t) * 1.6)), Math.round(Y(by + t * 4.6)), SILVER[Math.abs(t) > 0.8 ? 4 : 2]);
      l.line(Math.round(X(bx)), Math.round(Y(by + 4.6)), Math.round(X(bx - draw)), Math.round(Y(by)), SILVER[4]);
      l.line(Math.round(X(bx - draw)), Math.round(Y(by)), Math.round(X(bx)), Math.round(Y(by - 4.6)), SILVER[4]);
      bar(l, Math.round(X(sh.x)), Math.round(Y(sh.y)), Math.round(X(bx)), Math.round(Y(by)), 2, LEATHER[3]);
      if (st !== 2) l.line(Math.round(X(bx - draw)), Math.round(Y(by)), Math.round(X(bx + 2.5)), Math.round(Y(by)), MOON[3]);
    }
  });
}

/** Head-on (`back` false) or from behind: the cat's broad face and forelegs, or its rump and curled tail, the rider over it. */
function frontBack(r: Rider, a: Ask, back: boolean): Pix {
  const p = new Pix(r.w, r.h);
  const s = r.s,
    k = r.cat,
    ox = r.w / 2;
  const X = (x: number) => ox + x * s,
    Y = (y: number) => r.foot - y * s;
  const walking = a.act === 'walk';
  // the attack: the cat crouches, rears with its forepaws off the ground as she strikes, settles
  const st = a.act === 'attack' ? a.i : -1;
  const lift = (side: number) => (walking && ((a.i === 1 && side < 0) || (a.i === 3 && side > 0)) ? 1 : st === 1 ? 1.4 : 0);
  const by = 8.4 * k - (walking ? BOB[a.i] * 0.5 : 0) + (st === 0 ? -1.2 : st === 1 ? 1.2 : st === 2 ? 0.4 : 0);
  // the far pair of legs, short and in shade, inside the near ones
  part(p, (l) => {
    for (const sd of [-1, 1]) leg(l, X, Y, sd * 2.4 * k, by - 2, sd * 2.6 * k, lift(-sd) * 0.6, 2, ASH, 0);
  });
  // the body, foreshortened: a broad chest (or rump) and the barrel behind it, the near legs in the same mass, planted
  // wide (a great-cat's stance: narrower, head-on she stood on a robed figure's outline)
  part(p, (l) => {
    ball(l, X(0), Y(by + 0.8), 7.4 * s * k, 4.8 * s * k, ASH, -0.06);
    for (const sx of [-4, -2, 2, 4]) {
      const x = Math.round(X(sx * k));
      const y = Math.round(Y(by + 4.8 * k));
      for (let j = 1; j < 3; j++) if (l.has(x, y + j) && l.has(x, y + j - 1)) l.set(x + (sx > 0 ? j - 1 : 1 - j), y + j, ASH[0]);
    }
    for (const sd of [-1, 1]) leg(l, X, Y, sd * 4.8 * k, by - 1.2, sd * 5.6 * k, lift(sd), Math.round(2.6 * s), ASH, sd < 0 ? 3 : 2);
    fray(l, { every: 4, seed: 11, sides: 'lr', long: 0 });
  });
  // the saddle cloth on both flanks
  part(p, (l) => {
    for (const sd of [-1, 1])
      slab(l, [[X(sd * 3.4 * k), Y(by + 4.4 * k)], [X(sd * 7.4 * k), Y(by + 2.8 * k)], [X(sd * 7.8 * k), Y(by - 1.2)], [X(sd * 4.6 * k), Y(by - 0.6)]], TEAM, sd < 0 ? 0.68 : 0.45, 0.3);
  });
  if (back)
    // the tail, up the middle and curling over at its dark tip
    part(p, (l) => {
      for (let j = 0; j <= 12; j++) {
        const t = j / 12;
        const x = Math.round(X(0.4 + Math.sin(t * 3) * 1.6 + (walking ? Math.sin(a.i * 1.6) * 0.5 : 0))),
          y = Math.round(Y(by + 1 - t * 8.6));
        l.set(x, y, t > 0.75 ? ASH[0] : ASH[2]);
        l.set(x + 1, y, t > 0.75 ? ASH[0] : ASH[1]);
      }
    });
  riderFB(p, r, a, X, Y, by + 4.4 * k, back);
  if (!back)
    // the head, big and low over the chest, under the rider's hands: ears, a striped brow, moonlit eyes, a pale muzzle
    part(p, (l) => {
      const hy = by + 1.8 * k;
      ball(l, X(0), Y(hy), 4.4 * s * k, 3.7 * s * k, ASH, 0.02);
      for (const sd of [-1, 1]) {
        const ex = Math.round(X(sd * 3.2 * k) - (sd > 0 ? 1 : 0)),
          ey = Math.round(Y(hy + 3.6 * k));
        l.set(ex, ey, ASH[3]);
        l.set(ex + sd, ey, ASH[2]);
        l.set(ex, ey - 1, ASH[2]);
        l.set(ex, ey - 2, ASH[0]);
        // the cheek's stripes
        l.set(Math.round(X(sd * 3.6 * k) - (sd > 0 ? 1 : 0)), Math.round(Y(hy - 0.4)), ASH[0]);
        l.set(Math.round(X(sd * 3.8 * k) - (sd > 0 ? 1 : 0)), Math.round(Y(hy - 1.4)), ASH[0]);
        l.set(Math.round(X(sd * 1.7 * k) - (sd > 0 ? 1 : 0)), Math.round(Y(hy + 0.7)), MOON[3]);
        l.set(Math.round(X(sd * 2.7 * k) - (sd > 0 ? 1 : 0)), Math.round(Y(hy + 0.2)), ASH[0]);
      }
      // the people's crescent on its forehead, where the brow's stripes were
      crescent(l, Math.round(X(0)) - 2, Math.round(Y(hy + 2.6)), 4, true);
      ball(l, X(0), Y(hy - 1.7), 2.2 * s * k, 1.5 * s * k, ASH, 0.38);
      l.set(Math.round(X(0) - 1), Math.round(Y(hy - 1)), ASH[0]);
      l.set(Math.round(X(0)), Math.round(Y(hy - 1)), ASH[0]);
      l.set(Math.round(X(0) - 1), Math.round(Y(hy - 2.6)), ASH[1]);
      l.set(Math.round(X(0)), Math.round(Y(hy - 2.6)), ASH[1]);
    });
  return p;
}

/** The rider head-on or from behind: the hood, the cloak spread at the shoulders, the weapon raised to one side. */
function riderFB(p: Pix, r: Rider, a: Ask, X: (x: number) => number, Y: (y: number) => number, hip: number, back: boolean) {
  const st = a.act === 'attack' ? a.i : -1;
  const sh = hip + 5;
  // the cloak: from behind it is the biggest thing on her, a team mass from the shoulders down over the cat's back
  part(p, (l) => {
    if (back) slab(l, [[X(-3.4), Y(sh + 1)], [X(3.4), Y(sh + 1)], [X(5), Y(hip - 2)], [X(0), Y(hip - 2.8)], [X(-5), Y(hip - 2)]], TEAM, 0.62, 0.4);
    // (spread past the shoulders and down to the saddle: head-on the cloak was two slivers)
    else for (const sd of [-1, 1]) slab(l, [[X(sd * 2.6), Y(sh + 0.8)], [X(sd * 5.2), Y(sh - 0.6)], [X(sd * 6), Y(hip - 1.6)], [X(sd * 2.8), Y(hip - 0.8)]], TEAM, sd < 0 ? 0.7 : 0.48, 0.3);
  });
  if (!back)
    part(p, (l) => {
      slab(l, [[X(-2.8), Y(sh + 0.8)], [X(2.8), Y(sh + 0.8)], [X(2.2), Y(hip)], [X(-2.2), Y(hip)]], LEATHER, 0.64, 0.3);
      l.line(Math.round(X(-2)), Math.round(Y(sh)), Math.round(X(1.6)), Math.round(Y(hip + 0.6)), r.hood[3]);
    });
  part(p, (l) => {
    if (r.arms === 'bow') moonDisc(l, X(0) - 0.5, Y(sh + 3.4), 4);
    ball(l, X(0), Y(sh + 2.8), 2.8 * r.s, 2.6 * r.s, r.hood, 0.14);
    for (const sd of [-1, 1]) sprig(l, Math.round(X(sd * 2) - (sd > 0 ? 1 : 0)), Math.round(Y(sh + 4.4)), sd, -1, 2);
    if (!back) {
      const fy = Math.round(Y(sh + 2.4));
      l.set(Math.round(X(0) - 1), fy, SKIN[3]);
      l.set(Math.round(X(0)), fy, SKIN[2]);
      l.set(Math.round(X(0) - 1), fy + 1, SKIN[2]);
      l.set(Math.round(X(0)), fy + 1, SKIN[1]);
      l.set(Math.round(X(0) - 1), fy - 1, r.hood[0]);
      l.set(Math.round(X(0)), fy - 1, r.hood[0]);
      // the Hauntress's crescent on her brow, its bowl the shadow over her face
      if (r.arms === 'glaive') crescent(l, Math.round(X(0)) - 2, fy - 2, 4);
    }
  });
  part(p, (l) => {
    const sd = back ? 1 : -1;
    if (r.arms === 'glaive') {
      // wound up over her head, flung forward, followed through low
      const hand = st === 0 ? { x: sd * 2.2, y: sh + 6.4 } : st === 1 ? { x: sd * 1, y: sh - 1 } : st === 2 ? { x: sd * 2, y: hip } : { x: sd * 4.6, y: sh + 4 };
      bar(l, Math.round(X(sd * 2.8)), Math.round(Y(sh)), Math.round(X(hand.x)), Math.round(Y(hand.y)), 2, LEATHER[3]);
      if (st !== 2) glaive(l, X(st === 1 ? 0 : st === 0 ? sd * 3 : sd * 5.6), Y(st === 1 ? sh - 1.5 : hand.y + 2.8), 3.5 * r.s, a.i * 0.9, LEATHER[3], SILVER[2]);
    } else {
      // raised and drawn to the cheek, loosed with a flash of moonlight, lowered
      const bx = sd * (st === 0 || st === 1 ? 5 : 3.8),
        byy = sh + 1 + (st === 0 ? 2 : st === 1 ? 1.4 : st === 2 ? -1.6 : 0);
      for (let t = -1; t <= 1; t += 0.08) l.set(Math.round(X(bx + sd * (1 - t * t) * 1.1)), Math.round(Y(byy + t * 4.6)), SILVER[Math.abs(t) > 0.8 ? 4 : 2]);
      if (st === 0 || st < 0) {
        const nx = Math.round(X(sd * 1.2)),
          ny = Math.round(Y(byy));
        l.line(Math.round(X(bx)), Math.round(Y(byy + 4.6)), nx, ny, SILVER[4]);
        l.line(nx, ny, Math.round(X(bx)), Math.round(Y(byy - 4.6)), SILVER[4]);
        l.line(nx, ny, Math.round(X(bx + sd * 2)), ny, MOON[3]);
      } else l.line(Math.round(X(bx)), Math.round(Y(byy + 4.6)), Math.round(X(bx)), Math.round(Y(byy - 4.6)), SILVER[4]);
      bar(l, Math.round(X(sd * 2.6)), Math.round(Y(sh)), Math.round(X(bx)), Math.round(Y(byy)), 2, LEATHER[3]);
      if (st === 1)
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 1], [-2, -1]] as const) l.set(Math.round(X(bx + sd * 1.4)) + dx, Math.round(Y(byy)) + dy, Math.abs(dx) + Math.abs(dy) > 1 ? MOON[3] : MOON[4]);
    }
  });
}

/**
 * The Priestess's moon: a full disc of moonlight standing behind her hood, `r` px round (cx, cy), lit on its upper
 * left and a step dimmer at its heart. From behind and at a distance it is what tells her from the Hauntress.
 * Moonlight's own ramp (one colour across the people), never the lavender heart.
 */
function moonDisc(l: Pix, cx: number, cy: number, r: number) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x + 0.5 - cx,
        dy = y + 0.5 - cy,
        d = Math.hypot(dx, dy);
      if (d > r + 0.2) continue;
      l.set(x, y, d < r - 1.2 ? MOON[3] : dx + dy < 0 ? MOON[4] : MOON[2]);
    }
}

function painter(r: Rider): Painter {
  return { w: r.w, h: r.h, foot: r.foot, beast: true, paint: (a) => (a.view === 'side' ? side(r, a) : frontBack(r, a, a.view === 'up')) };
}

export const hauntress = painter(HAUNTRESS);
export const priestess = painter(PRIESTESS);
