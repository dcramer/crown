/**
 * The determinism check's staged game for the map's neutral homages (src/core/Pedlar.ts and its
 * neighbours): both sides march soldiers to the Pedlar's Wagon and buy from it through commands, and a
 * crowd of both stands in a ford until the eel takes some, and two sheep are pestered until they burst. Played once as each side; anything the sim
 * decides from this machine's view shows up as a mismatch.
 */
import type { Game } from './core/Game';
import { moveCmd, orderCmd } from './core/Commands';
import { Unit } from './entities/Unit';
import { tc } from './world/GameMap';
import type { Team } from './core/defs';

export function stageHomages(g: Game) {
  g.sites.pedlar.arrives = 5;
}

export function driveHomages(g: Game) {
  const f = g.frameNo;
  if (f === 20 * 60) wadeIn(g);
  // a sheep is clicked once too often, by each side in turn
  if (f === 25 * 60 || f === 26 * 60) {
    const sheep = g.entities.find((e) => e instanceof Unit && e.key === 'critter' && !e.dead);
    if (sheep) g.apply((f === 25 * 60 ? 0 : 1) as Team, { k: 'pester', s: sheep.id });
  }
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
    g.players[1].gold += 1000;
    g.apply(1, { k: 'buy', p: w.id, w: 'lairbreaker' });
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

/** Fourteen soldiers of both sides stand their ground in the first ford: the eel stirs, then feeds. */
function wadeIn(g: Game) {
  const m = g.map;
  const c = m.crossings.find((k) => k.kind === 'ford');
  if (!c) return;
  const spots: [number, number][] = [];
  for (let z = Math.floor(c.z) - 6; z <= c.z + 6; z++) for (let x = Math.floor(c.x) - 6; x <= c.x + 6; x++) if (g.sites.eel.fordAt(tc(x), tc(z)) >= 0 && m.landFree(x, z)) spots.push([x, z]);
  if (!spots.length) return;
  const band: Unit[][] = [[], []];
  for (let i = 0; i < 14; i++) {
    const t = (i % 2) as Team;
    const [x, z] = spots[(i * 3) % spots.length];
    band[t].push(g.spawnUnit('melee', t, g.players[t].faction, tc(x), tc(z)));
  }
  for (const t of [0, 1] as Team[]) g.apply(t, orderCmd(band[t], { type: 'standGround' }));
}
