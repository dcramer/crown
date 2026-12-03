/**
 * The determinism check's staged game for the Brotherhood of the Gnash (src/core/Gnash.ts): Lionguard foot march
 * through the Bitterium field round the home blossom (the burn) while the Hogvesters work it; an Obelisk stands
 * short of power (silent, the queues at half speed) until the Yurt buys a Power Drum and puts it down; a Drudge takes a
 * broken Lionguard barracks; a Stealth Boar strikes from hiding; a Temple goes up (its radar reaches) and the Prophet
 * Ruk falls and walks back out of it; the Obelisk charges at the foot once lit; a wild field the map laid stings the
 * foot that cross it and regrows. Every player action is a command. Played once as each side.
 */
import type { Game } from './core/Game';
import { moveCmd, orderCmd } from './core/Commands';
import type { Building } from './entities/Building';
import type { BuildingKey, Team } from './core/defs';

const G = 0 as Team;
const own = (g: Game, key: string) => g.players[G].buildings.find((b) => !b.dead && b.key === key);

/** A free spot for `key` near (tx,tz) where `team` may place it, rings outward. */
function spot(g: Game, team: Team, key: BuildingKey, tx: number, tz: number, reach = (_x: number, _z: number) => true): [number, number] | null {
  for (let r = 2; r < 14; r++)
    for (let dz = -r; dz <= r; dz++)
      for (const dx of [-r, r]) if (g.canPlace(team, key, tx + dx, tz + dz) && reach(tx + dx, tz + dz)) return [tx + dx, tz + dz];
  return null;
}

export const gnashStage = {
  setup(g: Game) {
    const p = g.players[G];
    p.gold += 6000;
    p.oil += 400;
    const hall = own(g, 'hall')!;
    // a Lionguard barracks near the Yurt, broken, for a Drudge to take
    const at = spot(g, 1, 'barracks', hall.tx + 10, hall.tz - 6);
    if (at) g.spawnBuilding('barracks', 1, 'crown', at[0], at[1], true).hp *= 0.4;
    // an Obelisk draws more than the seat makes: the side starts short
    const ob = spot(g, G, 'guardtower', hall.tx - 4, hall.tz + 6);
    if (ob) g.spawnBuilding('guardtower', G, 'horn', ob[0], ob[1], true);
    // a second Yurt: a second sidebar slot
    const y2 = spot(g, G, 'hall', hall.tx + 8, hall.tz + 8);
    if (y2) g.spawnBuilding('hall', G, 'horn', y2[0], y2[1], true);
    // the Prophet, a Stealth Boar and a few Conscripts by the seat
    g.spawnUnit('oldtusk', G, 'horn', hall.cx + 8, hall.cz + 2);
    p.researched.add('paladin');
    g.spawnUnit('cavalry', G, 'horn', hall.cx + 9, hall.cz - 3);
    for (let i = 0; i < 4; i++) g.spawnUnit('melee', G, 'horn', hall.cx + 6 + i * 1.5, hall.cz + 5);
    // Lionguard foot by the blossom, to walk through its field
    const blossom = own(g, 'mineworks')!;
    // a wild field on their road
    g.gnash.wild(blossom.tx + 8, blossom.tz + 1, 1500);
    for (let i = 0; i < 8; i++) g.spawnUnit(i % 2 ? 'ranged' : 'melee', 1, 'crown', blossom.cx + 14 + (i % 4) * 1.5, blossom.cz + Math.floor(i / 4) * 1.5);
  },
  drive(g: Game) {
    const p = g.players[G];
    const hall = own(g, 'hall');
    if (!hall) return;
    const blossom = own(g, 'mineworks');
    const f = g.frameNo;
    // the Lionguard foot cross the field toward the Yurt
    if (f === 30 && blossom) g.apply(1, moveCmd(g.players[1].units.filter((u) => !u.dead && !u.isWorker), blossom.cx, blossom.cz, 'move'));
    if (f === 400) g.apply(1, moveCmd(g.players[1].units.filter((u) => !u.dead && !u.isWorker), hall.cx, hall.cz, 'attackMove'));
    // the sidebar: a Drum to light the Obelisk (built at half speed while short)
    if (f === 60) g.apply(G, { k: 'yurt', b: hall.id, key: 'farm' });
    // and the Lookout beside it at the second Yurt, to see the Stealth Boar's kind
    if (f === 61) g.apply(G, { k: 'yurt', b: hall.id, key: 'tower' });
    const ready = g.gnash.ready(G);
    if (ready && f % 30 === 0) {
      const at = spot(g, G, ready, hall.tx + 2, hall.tz + 2, (x, z) => g.gnash.inReach(G, ready, x, z));
      if (at) g.apply(G, { k: 'place', tx: at[0], tz: at[1], key: ready });
    }
    // the refinery researches Bitter Blood (at half speed while short)
    const refinery = own(g, 'refinery');
    if (f === 90 && refinery) g.apply(G, { k: 'queue', b: refinery.id, kind: 'research', key: 'bitterblood' });
    // a Drudge to the broken barracks
    const taken = g.players[1].buildings.find((b): b is Building => !b.dead && b.key === 'barracks');
    const drudge = p.units.find((u) => !u.dead && u.isWorker && u.order.type === 'idle');
    if (f === 120 && taken && drudge) g.apply(G, orderCmd([drudge], { type: 'repair', target: taken }));
    // the boar goes for the foot; the Prophet falls at 20 s and walks back out 90 s later
    const boar = p.units.find((u) => !u.dead && u.key === 'cavalry');
    const foe = g.players[1].units.find((u) => !u.dead && !u.isWorker);
    if (f === 600 && boar && foe) g.apply(G, orderCmd([boar], { type: 'attack', target: foe }));
    // the Temple stands before she falls (staged, as the setup's buildings are)
    if (f === 1100 && !own(g, 'castle')) {
      const t = spot(g, G, 'castle', hall.tx - 10, hall.tz - 4);
      if (t) g.spawnBuilding('castle', G, 'horn', t[0], t[1], true);
    }
    const ruk = p.units.find((u) => !u.dead && u.key === 'oldtusk');
    if (f === 1200 && ruk) ruk.damage(ruk.hp + 1, null);
  },
};
