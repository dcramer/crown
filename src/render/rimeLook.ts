/**
 * The Shrunken Colony between its two looks, from plain sim state (Looks.ts calls in a line each). Pulling up
 * (`packAt`, Companies CRAWL) it heaves, tearing earth and rime, and shrinks back to its half-grown frame before
 * the crawler stands up out of it; rooting again (Companies `settingUp`) it grows on from that frame, never from
 * the bare egg-mass site, so neither change pops.
 */
import type { Game } from '../core/Game';
import { CRAWL } from '../core/Companies';
import { TILE } from '../world/GameMap';
import { PPU } from './Renderer';
import type { Building } from '../entities/Building';
import type { Effects } from '../fx/Effects';
import type { Stage } from '../pixel/mwBuildings';

const crawls = (b: Building) => b.faction === 'rime' && b.key === 'tower';
const at = { x: 0, y: 0, z: 0 };

/** The Colony's stage while it pulls up or roots, or null to leave the stage to the building. */
export function colonyStage(g: Game, b: Building): Stage | null {
  if (!crawls(b)) return null;
  if (b.packAt >= 0) return g.time - b.packAt < CRAWL.pack * 0.5 ? 'built' : 'frame';
  if (g.companies.settingUp(b) && !b.built) return b.progress < 0.6 ? 'frame' : 'built';
  return null;
}

/** Earth and rime thrown up round a Colony tearing loose or digging in; a heave while it pulls up. */
export function colonyFx(g: Game, fx: Effects, b: Building, body: { position: { x: number } }, dt: number) {
  if (!crawls(b) || (b.packAt < 0 && !g.companies.settingUp(b))) return;
  const r = (b.size * TILE) / 2;
  const n = dt * (4 + b.size * 2);
  for (let k = n; k > 0; k--)
    if (Math.random() < k) {
      fx.rootEarth(b.cx, b.cz, r);
      const a = Math.random() * Math.PI;
      at.x = b.cx + Math.cos(a) * r * 0.8;
      at.z = b.cz + Math.sin(a) * r * 0.8;
      at.y = g.map.heightAt(at.x, at.z) + 0.3;
      fx.rimeMotes(at, 2);
    }
  // (a pixel either way, a few times a second, as the claws tear free)
  if (b.packAt >= 0) body.position.x = Math.round(Math.sin(g.time * 18)) / PPU;
}
