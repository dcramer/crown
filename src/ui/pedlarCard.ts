/** The Pedlar's Wagon on the command card: its wares as buttons, and where it stands in its round. */
import type { Game } from '../core/Game';
import type { Input } from './Input';
import type { Cmd } from './HUD';
import type { Unit } from '../entities/Unit';
import { WARES, WARE_DESC, WARE_NAMES, type WareKey } from '../core/defs';
import { cmdIcon, glyph } from './icons';

const KEYS: Record<WareKey, string> = { farsight: 'F', mending: 'M', stride: 'L', lairbreaker: 'H' };

export function pedlarCmds(g: Game, input: Input, w: Unit, out: (Cmd | null)[]): (Cmd | null)[] {
  const pd = g.sites.pedlar;
  const team = g.localTeam;
  (Object.keys(WARES) as WareKey[]).forEach((k, i) => {
    const why = pd.refusal(team, k, false, w);
    const s = pd.left(team, k);
    const hire = WARES[k].hire;
    out[i] = {
      icon: hire ? cmdIcon('unit', hire.unit, hire.faction, team) : glyph(`ware_${k}`),
      title: hire ? `Hire a ${WARE_NAMES[k]}` : `Buy ${WARE_NAMES[k]}`,
      key: KEYS[k],
      cost: WARES[k].cost,
      desc: `${WARE_DESC[k]} In stock: ${s.n}.`,
      enabled: !why,
      reason: why ?? undefined,
      run: () => {
        if (WARES[k].ground) return input.setMode({ kind: 'scroll', pedlar: w.id, ware: k });
        const err = g.issue({ k: 'buy', p: w.id, w: k });
        if (err) g.hud?.message(err, 'warn');
      },
    };
  });
  return out;
}

export function pedlarSide(g: Game, w: Unit): string {
  const pd = g.sites.pedlar;
  if (!pd.tradingAt(w)) return `<div class="blurb">On the road to the next village.</div>`;
  return `<div class="blurb">Trading here for <b>${Math.ceil(pd.untilAt(w) - g.time)}</b> more seconds.</div>`;
}
