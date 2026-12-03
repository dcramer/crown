/**
 * The sheep that had enough: click the same sheep ten times in a few seconds and it bursts in a puff of
 * wool. It harms no one. A `pester` command, so every machine in a match sees the same sheep go.
 */
import type { Game } from './Game';
import type { Team } from './defs';
import { Unit } from '../entities/Unit';

export function pester(g: Game, team: Team, id: number) {
  const u = g.entityById(id);
  if (!(u instanceof Unit) || u.key !== 'critter' || u.dead) return;
  g.fx.strip('wool', u.pos.x, u.pos.z);
  g.sound.play('baa', u.pos);
  g.sound.play('thud', u.pos);
  u.hp = 0;
  u.dead = true;
  g.onDeath(u, null);
  u.dispose();
  g.notify(team, 'That sheep had had enough', 'info');
}
