/** The Pedlar's Wagon on the command card: its wares as buttons, and where it stands in its round. */
import type { Game } from '../core/Game';
import type { Input } from './Input';
import type { Cmd } from './HUD';
import type { Unit } from '../entities/Unit';
import { WARES, WARE_DESC, WARE_NAMES, type WareKey } from '../core/defs';
import { glyph } from './icons';

const KEYS: Record<WareKey, string> = { farsight: 'F', mending: 'M', stride: 'L' };

export function pedlarCmds(g: Game, input: Input, w: Unit, out: (Cmd | null)[]): (Cmd | null)[] {
  const pd = g.sites.pedlar;
  const team = g.localTeam;
  (Object.keys(WARES) as WareKey[]).forEach((k, i) => {
    const why = pd.refusal(team, k, false);
    const s = pd.left(team, k);
    out[i] = {
      icon: glyph(`ware_${k}`),
      title: `Buy ${WARE_NAMES[k]}`,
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

export function pedlarSide(g: Game): string {
  const pd = g.sites.pedlar;
  if (!pd.trading) return `<div class="carry">On the road to the next village</div>`;
  return `<div class="carry">Trading here for <b>${Math.ceil(pd.tradeUntil - g.time)}</b> more seconds</div>`;
}
