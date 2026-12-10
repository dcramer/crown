/** A Hireling Post on the command card: its band to hire, and when this side may hire again (core/Hirelings.ts). */
import type { Game } from '../core/Game';
import type { Cmd } from './HUD';
import type { Building } from '../entities/Building';
import type { Team } from '../core/defs';
import { HIRE, hireAgainAt, hireRefusal } from '../core/Hirelings';
import { cmdIcon } from './icons';

export function postCmds(g: Game, b: Building, out: (Cmd | null)[]): (Cmd | null)[] {
  const team = g.localTeam as Team;
  const why = hireRefusal(g, team, b, false);
  out[0] = {
    icon: cmdIcon('unit', 'troll', g.players[team].faction, team),
    title: 'Hire a troll and two wargs',
    key: 'H',
    cost: HIRE.cost,
    desc: `They sign on here and fight for you. Then the post is empty for ${HIRE.again} seconds, whichever post you hired at.`,
    enabled: !why,
    reason: why ?? undefined,
    run: () => {
      const err = g.issue({ k: 'hire', b: b.id });
      if (err) g.hud?.message(err, 'warn');
    },
  };
  return out;
}

export function postSide(g: Game): string {
  const at = hireAgainAt(g, g.localTeam as Team);
  return at > g.time ? `<div class="blurb">Your hirelings are out: more in <b>${Math.ceil(at - g.time)}</b> seconds.</div>` : `<div class="blurb">Hirelings wait here for a soldier of yours to strike a bargain.</div>`;
}
