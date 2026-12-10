/**
 * The determinism check's staged game for the map's neutral homages (src/core/Pedlar.ts and its
 * neighbours): both sides march soldiers to the Pedlar's Wagon and buy from it through commands, and a
 * crowd of both stands in a ford until the eel takes some, two sheep are pestered until they burst, and
 * both sides send hurt soldiers to take the Wellwright ruins (one contested) and to fight at the Mending Springs, and a
 * band of each stands at a Fold Door, to come out of the other among the other side's. Played once as each side; anything the sim
 * decides from this machine's view shows up as a mismatch.
 */
import type { Game } from './core/Game';
import { moveCmd, orderCmd } from './core/Commands';
import { Unit } from './entities/Unit';
import { Building } from './entities/Building';
import { tc } from './world/GameMap';
import type { Team } from './core/defs';

export function stageHomages(g: Game) {
  g.sites.pedlar.arrives = 5;
}

export function driveHomages(g: Game) {
  const f = g.frameNo;
  if (f === 20 * 60) wadeIn(g);
  if (f === 30 * 60) takeRuins(g);
  if (f === 32 * 60) drinkAtSprings(g);
  if (f === 34 * 60) foldThrough(g);
  // a sheep is clicked once too often, by each side in turn
  if (f === 25 * 60 || f === 26 * 60) {
    const sheep = g.entities.find((e) => e instanceof Unit && e.key === 'critter' && !e.dead);
    if (sheep) g.apply((f === 25 * 60 ? 0 : 1) as Team, { k: 'pester', s: sheep.id });
  }
  const pd = g.sites.pedlar;
  const w = pd.wagons[0]?.unit;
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

/** Hurt soldiers of both sides meet at each Mending Spring and fight in its water: it mends them all. At a Still Pool,
 * spent casters meet instead. */
/** A band of each side stands at a Fold Door, side 0's at the first, side 1's at the second: each comes out among the other. */
function foldThrough(g: Game) {
  const doors = g.entities.filter((e): e is Building => e instanceof Building && e.key === 'door' && !e.dead);
  doors.forEach((d, t) => {
    for (let k = 0; k < 3; k++) g.spawnUnit(k ? 'melee' : 'ranged', t as Team, g.players[t].faction, d.cx - 2 + k * 2, d.cz + 2 * 2);
  });
}

export function drinkAtSprings(g: Game) {
  for (const b of g.entities) {
    if (!(b instanceof Building) || (b.key !== 'spring' && b.key !== 'pool')) continue;
    for (const t of [0, 1] as Team[])
      for (let k = 0; k < 3; k++) {
        const u = g.spawnUnit(b.key === 'pool' ? (k ? 'caster' : 'melee') : k ? 'melee' : 'ranged', t, g.players[t].faction, b.cx + (t ? 4 : -4), b.cz - 2 + k * 2);
        u.hp = Math.ceil(u.maxHp / 2);
        u.mana = 0;
      }
  }
}

/** Side 0 takes one ruin of each kind, hurt (so the Mending House has work); side 1 contests the first. */
export function takeRuins(g: Game) {
  const all = g.entities.filter((e): e is Building => e instanceof Building && !!e.def.capturable && e.key !== 'village');
  const sites = all.filter((r, i) => all.findIndex((o) => o.key === r.key) === i);
  sites.forEach((r, i) => {
    for (let k = 0; k < 3; k++) {
      const u = g.spawnUnit('melee', 0, g.players[0].faction, r.cx - 3 + k * 1.5, r.cz + r.size + 1.5);
      u.hp = Math.ceil(u.maxHp / 3);
    }
    if (i === 0) for (let k = 0; k < 2; k++) g.spawnUnit('melee', 1, g.players[1].faction, r.cx - 2 + k * 1.5, r.cz - r.size - 1.5);
  });
}
