/**
 * The help the guided first game gives the player, as simulation: topping up the treasury, a few
 * veterans for the lair, a crumbling lair, an early dusk. `src/ui/Tutorial.ts` asks for each through a
 * `tutorial` command, so the game stays a function of its seed and commands. Honoured only in a
 * tutorial game, so a forged command can't hand anyone gold in a real match.
 */
import type { Game } from './Game';
import type { Team } from './defs';
import { Building } from '../entities/Building';
import * as THREE from 'three';

export type TutorialAid = 'purse' | 'veterans' | 'weaken' | 'dusk';

export function tutorialAid(g: Game, team: Team, a: TutorialAid, n = 0, b?: number) {
  if (!g.opts.tutorial || g.opts.online) return;
  const p = g.players[team];
  switch (a) {
    case 'purse':
      // enough gold for what the next step asks for, so no step waits on income
      p.gold = Math.max(p.gold, n);
      return;
    case 'veterans': {
      // three riders and three foot soldiers ride out from the hall toward the lair
      const hall = p.buildings.find((x) => !x.dead && (x.key === 'hall' || x.key === 'keep' || x.key === 'castle'));
      if (!hall) return;
      const lair = b === undefined ? null : g.entityById(b);
      const toward = lair ? lair.pos : new THREE.Vector3(hall.cx, 0, hall.cz - 20);
      for (const k of ['cavalry', 'cavalry', 'cavalry', 'melee', 'melee', 'melee'] as const) {
        const s = g.freeTileNear(hall, 'land', toward);
        if (s) g.spawnUnit(k, team, p.faction, s.x, s.z);
      }
      if (team === g.localTeam) g.sound.play('ready');
      return;
    }
    case 'weaken': {
      // the first lair is old and crumbling: it falls in a minute, not five
      const lair = b === undefined ? null : g.entityById(b);
      if (lair instanceof Building && lair.key === 'lair' && !lair.dead) lair.hp = Math.min(lair.hp, Math.round(lair.maxHp * 0.3));
      return;
    }
    case 'dusk': {
      // on to late dusk, so night falls within seconds; too near dawn and it waits for the next dusk
      const D = (g.constructor as typeof Game).DAY;
      const cycle = D.day + D.dusk + D.night + D.dawn;
      const t = g.time % cycle;
      const want = D.day + D.dusk * 0.6;
      if (t < want) g.time += want - t;
      else if (t >= D.day + D.dusk + D.night - 20) g.time += cycle - t + want;
      return;
    }
  }
}
