/**
 * The Brotherhood's beasts on the shared rig (elms/rig.ts), with what the rig doesn't draw for them: an idle of their
 * own (a boar snorting and flicking its tail rather than the folk's breath; an engine is left out of the breath
 * altogether) and a first frame of their death painted rather than squashed from the walk (a boar going down onto its
 * folded forelegs, the rider's arms thrown up: buckled from the walk, it opened on the pose at rest).
 */
import type { Pix } from '../Pix';
import { flipX, teamed } from '../mw';
import { turned } from '../flyers';
import type { MWFrames } from '../mwUnits';
import { rigFrames, type Ask, type Painter } from '../elms/rig';

export interface Beast extends Painter {
  /** Its idle, `n` frames painted (asked as the walk's frame i). */
  rest?: { n: number; paint: (a: Ask) => Pix };
  /** The first frame of its death. */
  fall?: (a: Ask) => Pix;
}

// (the rig's facings: head-on, the three to the right, from behind, the three to the left)
const DIR8: ('down' | 'right' | 'up' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/** Every frame of a Gnash painter in the rig's layout, its own idle and fall put in. */
export function gnashRig(p: Beast, team: number): MWFrames {
  const m = rigFrames(p, team);
  const { rest, fall } = p;
  if (!rest && !fall) return m;
  const dieAt = m.sets.slice(0, m.sets.findIndex((s) => s.action === 'die')).reduce((n, s) => n + s.n, 0);
  const frames = m.frames.map((row, dir) => {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const turn = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const fx = (q: Pix) => {
      const r = p.beast && turn ? turned(q, turn) : q;
      return teamed(D === 'left' ? flipX(r) : r, team);
    };
    const ask = (i: number): Ask => ({ view, act: 'walk', i, turn });
    const out = [...row];
    if (fall) out[dieAt] = fx(fall(ask(0)));
    return rest ? [...Array.from({ length: rest.n }, (_, i) => fx(rest.paint(ask(i)))), ...out.slice(1)] : out;
  });
  return { ...m, frames, sets: rest ? m.sets.map((s) => (s.action === 'idle' ? { ...s, n: rest.n } : s)) : m.sets };
}
