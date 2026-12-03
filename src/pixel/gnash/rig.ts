/**
 * The Brotherhood's beasts on the shared rig (elms/rig.ts), with the first frame of their death painted rather than
 * squashed from the walk: a boar going down onto its folded forelegs, the rider's arms thrown up (buckled from the
 * walk, it opened on the pose at rest). Their idles are the rig's own (`idle`).
 */
import type { Pix } from '../Pix';
import { flipX, teamed } from '../mw';
import { turned } from '../flyers';
import type { MWFrames } from '../mwUnits';
import { rigFrames, type Ask, type Painter } from '../elms/rig';

export interface Beast extends Painter {
  /** The first frame of its death. */
  fall?: (a: Ask) => Pix;
}

// (the rig's facings: head-on, the three to the right, from behind, the three to the left)
const DIR8: ('down' | 'right' | 'up' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/** Every frame of a Gnash painter in the rig's layout, its own fall put in. */
export function gnashRig(p: Beast, team: number): MWFrames {
  const m = rigFrames(p, team);
  const { fall } = p;
  if (!fall) return m;
  const dieAt = m.sets.slice(0, m.sets.findIndex((s) => s.action === 'die')).reduce((n, s) => n + s.n, 0);
  const frames = m.frames.map((row, dir) => {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const turn = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const r = fall({ view, act: 'walk', i: 0, turn });
    const t = p.beast && turn ? turned(r, turn) : r;
    const out = [...row];
    out[dieAt] = teamed(D === 'left' ? flipX(t) : t, team);
    return out;
  });
  return { ...m, frames };
}
