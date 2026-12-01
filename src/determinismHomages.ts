/**
 * The determinism check's staged game for the map's neutral homages (src/core/Pedlar.ts and its
 * neighbours): both sides march soldiers to the Pedlar's Wagon and buy from it through commands. Played
 * once as each side; anything the sim decides from this machine's view shows up as a mismatch.
 */
import type { Game } from './core/Game';
import { moveCmd } from './core/Commands';
import type { Team } from './core/defs';

export function stageHomages(g: Game) {
  g.sites.pedlar.arrives = 5;
}

export function driveHomages(g: Game) {
  const f = g.frameNo;
  const pd = g.sites.pedlar;
  const w = pd.wagon;
  if (!w) return;
  const sides: Team[] = [0, 1];
  // a band from each side turns up at the wagon, hurt
  if (f === 8 * 60)
    for (const t of sides)
      for (let i = 0; i < 6; i++) {
        const u = g.spawnUnit(i % 2 ? 'ranged' : 'melee', t, g.players[t].faction, w.pos.x + (t ? 6 : -6) + (i % 3), w.pos.z + Math.floor(i / 3) * 2);
        u.hp = Math.ceil(u.maxHp * 0.3);
      }
  if (f === 10 * 60) {
    g.apply(0, { k: 'buy', p: w.id, w: 'mending' });
    g.apply(1, { k: 'buy', p: w.id, w: 'stride' });
    const s = g.map.starts[1];
    g.apply(0, { k: 'buy', p: w.id, w: 'farsight', x: s.tx * 2, z: s.tz * 2 });
  }
  // then the two bands go at each other, one of them quicker for the scroll
  if (f === 11 * 60)
    for (const t of sides) {
      const mine = g.players[t].units.filter((u) => !u.dead && !u.isWorker && u.pos.distanceTo(w.pos) < 30);
      g.apply(t, moveCmd(mine, w.pos.x + (t ? -20 : 20), w.pos.z + 10, 'attackMove'));
    }
}
