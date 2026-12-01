/**
 * The AI and the map's neutral homages (the Pedlar's Wagon, the Wellwright ruins, the eel): small,
 * self-contained habits called once per think from AI.ts. Owned by the map-homages work; the balance
 * session owns AI.ts itself.
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { PEDLAR_REACH, WARES, isSeat } from '../core/defs';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { Building } from '../entities/Building';

export function useNeutrals(g: Game, p: Player) {
  pedlar(g, p);
  eel(g, p);
  ruins(g, p);
}

const nextRuin = new WeakMap<Player, number>();

/**
 * Every so often three idle soldiers go to take a Wellwright ruin on our side of the map that we don't
 * hold. They stand there until something else needs them: holding is presence, like a village.
 */
function ruins(g: Game, p: Player) {
  if (g.time < (nextRuin.get(p) ?? 150)) return;
  nextRuin.set(p, g.time + 20);
  const seat = p.buildings.find((b) => !b.dead && isSeat(b.key));
  const foe = g.foes(p.team)[0];
  const foeSeat = foe === undefined ? null : g.players[foe].buildings.find((b) => !b.dead && isSeat(b.key));
  if (!seat) return;
  const want = g.entities
    .filter((e): e is Building => e instanceof Building && !!e.def.capturable && e.key !== 'village' && !e.dead && !g.allied(e.team, p.team))
    .filter((r) => !foeSeat || r.distTo(seat.cx, seat.cz) < r.distTo(foeSeat.cx, foeSeat.cz))
    .sort((a, b) => a.distTo(seat.cx, seat.cz) - b.distTo(seat.cx, seat.cz))[0];
  if (!want) return;
  // someone already on the way
  if (p.units.some((u) => !u.dead && u.order.type === 'move' && want.distTo(u.order.x, u.order.z) < 6)) return;
  const idle = p.units.filter((u) => !u.dead && !u.hidden && !u.isWorker && u.domain === 'land' && u.order.type === 'idle' && u.def.basic + u.def.piercing > 0);
  if (idle.length < 6) return;
  for (const u of idle.sort((a, b) => a.distTo(want.cx, want.cz) - b.distTo(want.cx, want.cz)).slice(0, 3)) u.command({ type: 'move', x: want.cx + 2, z: want.cz + want.size + 2 });
}

/** When a ford ripples, everyone of ours standing in it heads for the nearer bank. */
function eel(g: Game, p: Player) {
  const eel = g.sites.eel;
  for (const u of p.units) {
    if (u.dead || u.hidden || u.domain !== 'land') continue;
    const f = eel.fordAt(u.pos.x, u.pos.z);
    if (f < 0 || !eel.stirring(f)) continue;
    // already crossing toward a bank: let it go on
    if (u.order.type === 'move' && eel.fordAt(u.order.x, u.order.z) < 0) continue;
    const b = eel.bank(f, u.pos.x, u.pos.z);
    u.command({ type: 'move', x: b.x, z: b.z });
  }
}

/** A battered army that passes the pedlar buys a mending, if the treasury can spare it. */
function pedlar(g: Game, p: Player) {
  const pd = g.sites.pedlar;
  const w = pd.wagon;
  if (!w || !pd.trading || p.gold < WARES.mending.cost.gold + 600) return;
  const R = PEDLAR_REACH.ware * TILE;
  let n = 0,
    hurt = 0;
  for (const u of p.units) {
    if (u.dead || u.hidden || u.isWorker || dhypot(u.pos.x - w.pos.x, u.pos.z - w.pos.z) > R) continue;
    n++;
    hurt += 1 - u.hp / u.maxHp;
  }
  if (n >= 4 && hurt / n > 0.35 && !pd.refusal(p.team, 'mending')) pd.buy(p.team, w.id, 'mending');
  // a rich side takes on a lairbreaker while the Vale still has lairs to break
  else if (p.gold > 2500 && g.entities.some((e) => e instanceof Building && e.key === 'lair' && !e.dead) && !pd.refusal(p.team, 'lairbreaker')) pd.buy(p.team, w.id, 'lairbreaker');
}
