/** A Wayside Altar on the command card: this side's Favour, its three calls, and how near it is to earning one (core/Altars.ts). */
import type { Game } from '../core/Game';
import type { Input } from './Input';
import type { Cmd } from './HUD';
import type { Team } from '../core/defs';
import { ALTAR, FAVOURS, favourOf, favourRefusal, type FavourKind } from '../core/Altars';
import { glyph } from './icons';

const KEYS: Record<FavourKind, string> = { reveal: 'F', mend: 'M', bolt: 'T' };
const GLYPH: Record<FavourKind, string> = { reveal: 'ware_farsight', mend: 'heal', bolt: 'callstorm' };

export function altarCmds(g: Game, input: Input, out: (Cmd | null)[]): (Cmd | null)[] {
  const team = g.localTeam as Team;
  const why = favourRefusal(g, team);
  (Object.keys(FAVOURS) as FavourKind[]).forEach((k, i) => {
    out[i] = {
      icon: glyph(GLYPH[k]),
      title: `Call ${FAVOURS[k].name}`,
      key: KEYS[k],
      desc: `${FAVOURS[k].desc} One Favour a game: calling it spends it.`,
      enabled: !why,
      reason: why ?? undefined,
      run: () => {
        if (k === 'bolt') return input.setMode({ kind: 'favour' });
        const err = g.issue({ k: 'favour', f: k });
        if (err) g.hud?.message(err, 'warn');
      },
    };
  });
  return out;
}

export function altarSide(g: Game): string {
  const f = favourOf(g, g.localTeam as Team);
  if (f.state === 'ready') return `<div class="blurb">The altars answer us: <b>a Favour waits</b> to be called.</div>`;
  if (f.state === 'used') return `<div class="blurb">Our Favour is spent.</div>`;
  return `<div class="blurb">Held <b>${Math.floor(f.held)}</b> of ${ALTAR.hold} seconds toward our Favour.</div>`;
}
