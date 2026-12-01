/**
 * The AI and the map's neutral homages (the Pedlar's Wagon, and later the ruins and the eel): small,
 * self-contained habits called once per think from AI.ts. Owned by the map-homages work; the balance
 * session owns AI.ts itself.
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { PEDLAR_REACH, WARES } from '../core/defs';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';

export function useNeutrals(g: Game, p: Player) {
  pedlar(g, p);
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
}
