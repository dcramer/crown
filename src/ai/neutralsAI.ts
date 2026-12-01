/**
 * The AI and the map's neutral homages (the Pedlar's Wagon, the eel): small, self-contained habits called
 * once per think from AI.ts. Owned by the map-homages work.
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { PEDLAR_REACH, WARES } from '../core/defs';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { Building } from '../entities/Building';

/** (The Wellwright ruins are army objectives: Army.ts sends a squad to take them.) */
export function useNeutrals(g: Game, p: Player) {
  pedlar(g, p);
  eel(g, p);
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
