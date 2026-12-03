/**
 * The Shrunken Colony crawling (the Rimeswarm's `camp`, Companies.ts CRAWL): the rooted colony's plated bulb pulled up
 * onto six ice claws and hauling itself over the rime, its crown of spines swept back and the Mouth's eye looking out
 * ahead. Rooting again is the building's own growth (hero/rime.ts halfRaised), so the two read as one thing.
 */
import { Pix } from './Pix';
import { fallen, flipX, teamed, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';
import { CHITIN, GLOW, HOLLOW, SINEW, TEAM, UNIT_INK, blade, eye, layer, limb, shell } from './rimeKit';

const CELL = 34;
type View = 'down' | 'side' | 'up';

const ink = (p: Pix, f: (l: Pix) => void) => layer(p, f, UNIT_INK);

/** One frame: `i` the step of the crawl (0..3), legs moving in two tripods. */
function colony(view: View, i: number): Pix {
  const p = new Pix(CELL, CELL);
  const step = [0, 1, 0, -1][i & 3];
  const bob = i & 1 ? 1 : 0;
  const foot = 30;
  const by = 19 + bob;
  if (view === 'side') {
    // the far legs, a step darker; the crown's far spines
    ink(p, (l) => {
      for (const [k, x] of [[0, 12], [1, 18], [2, 24]] as const) {
        const s = (k & 1 ? 1 : -1) * step,
          d = k - 1;
        // splayed like a crab's: the knee up by the shell, the claw far out on the ground
        limb(l, x, by + 1, x + d * 3 + s, by - 2, 2.2, 1.8, CHITIN, -0.12);
        blade(l, x + d * 3 + s, by - 2, x + d * 5 + s, by + 3, x + d * 6 + s * 2, foot - 2, 1.3);
      }
    });
    ink(p, (l) => {
      blade(l, 12, by - 5, 8, by - 11, 4, by - 15, 1.6, true);
      blade(l, 16, by - 6, 13, by - 13, 11, by - 18, 1.8, true);
    });
    // the membrane torn between the swept spines
    ink(p, (l) => {
      for (let x = 6; x <= 12; x++) for (let y = by - 13 + Math.round((x - 6) * 0.9); y <= by - 7; y++) if ((x + y) % 7) l.set(x, y, TEAM[y < by - 10 ? 4 : 3]);
    });
    // the bulb, slung low and long, banded in plate
    ink(p, (l) => shell(l, 17, by, 11, 6.5, { bands: 4, plate: 0.34, dir: -1, seed: 3 }));
    // the eye ahead, in a hollow under the brow
    ink(p, (l) => {
      l.ellipse(26, by, 2.6, 2.2, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 ? SINEW[1] : HOLLOW));
      eye(l, 27, by, true);
    });
    ink(p, (l) => {
      blade(l, 20, by - 5, 18, by - 12, 15, by - 17, 1.8, true);
      blade(l, 24, by - 4, 23, by - 9, 21, by - 13, 1.4, true);
    });
    // the near legs, clawing forward
    ink(p, (l) => {
      for (const [k, x] of [[0, 10], [1, 16], [2, 22]] as const) {
        const s = (k & 1 ? -1 : 1) * step,
          d = k - 1;
        limb(l, x, by + 3, x + d * 3 + s, by, 2.8, 2.2, CHITIN);
        blade(l, x + d * 3 + s, by, x + d * 5 + s, by + 5, x + d * 7 + s * 2, foot, 1.6);
      }
    });
  } else {
    const front = view === 'down';
    const cx = 17;
    ink(p, (l) => {
      for (const sd of [-1, 1])
        for (let k = 0; k < 3; k++) {
          const s = (k & 1 ? 1 : -1) * step * sd;
          const x0 = cx + sd * (6 + k * 2),
            y0 = by + 1 + (k - 1) * 2;
          limb(l, x0, y0, x0 + sd * 4, y0 + 3 + s, 2.4, 1.8, CHITIN);
          blade(l, x0 + sd * 4, y0 + 3 + s, x0 + sd * 6, y0 + 7 + s, x0 + sd * 6 + s, foot - (k === 1 ? 1 : 3) + s, 1.4);
        }
    });
    // the crown of spines rising off its back (behind the bulb seen head-on, over it from behind)
    const crown = (l: Pix) => {
      for (const [dx, h] of [[-6, 7], [-3, 10], [0, 12], [3, 10], [6, 7]] as const) blade(l, cx + dx, by - 4, cx + dx * 1.2, by - 4 - h * 0.6, cx + dx * 1.5, by - 4 - h, 1.6, true);
    };
    if (front) ink(p, crown);
    ink(p, (l) => shell(l, cx, by, 10, 7, { bands: 3, plate: 0.34, seed: 5 }));
    if (front) {
      ink(p, (l) => {
        l.ellipse(cx, by + 1, 3, 2.4, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 ? SINEW[1] : HOLLOW));
        eye(l, cx, by + 1, true);
        l.set(cx - 1, by + 1, GLOW[2]);
      });
    } else {
      ink(p, crown);
      ink(p, (l) => {
        for (let x = cx - 4; x <= cx + 4; x++) for (let y = by - 8; y <= by - 5; y++) if ((x + y) % 5) l.set(x, y, TEAM[y === by - 8 ? 4 : 3]);
      });
    }
  }
  return p;
}

const VIEW8: View[] = ['down', 'side', 'side', 'side', 'up', 'side', 'side', 'side'];

/** The crawling colony's frames (idle, crawl ×4, die ×3; 8 facings): it has no blow to strike. */
export function colonyFrames(team: number): MWFrames {
  const sets: FrameSet[] = [
    { action: 'idle', n: 1 },
    { action: 'walk', n: 4 },
    { action: 'die', n: 3 },
  ];
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const fx = (p: Pix) => teamed(dir > 4 ? flipX(p) : p, team);
    const walk = [0, 1, 2, 3].map((i) => fx(colony(VIEW8[dir], i)));
    const body = walk[0];
    frames.push([body, ...walk, tint(body, 0.92, 14), tint(fallen(body, CELL - 3), 0.85), tint(fallen(body, CELL - 3, true), 0.76)]);
  }
  return { frames, w: CELL, h: CELL, ax: CELL / 2, ay: CELL - 3, sets };
}
