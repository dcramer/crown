/**
 * Old Rowan of the Low Brake, the Thornwild's ultimate (docs/factions/thornwild.md), and the Stoneroot's
 * meal. Rowan's glade walks with him: every Thornwild soldier near him counts as standing in the woods
 * (hidden anywhere, under the forest's rules), and he can call his people home to him through the roots.
 * He is never hidden himself, and fire does him double.
 */
import type { Game } from './Game';
import type { Unit } from '../entities/Unit';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { dcos, dhypot, dsin } from './dmath';

/** The glade's reach (tiles), the recall's delay (s), and how much a Stoneroot mends on a tree. */
export const ROWAN = { glade: 4, recallDelay: 3, feed: 0.4 };
const GREEN: [number, number, number] = [1.2, 4, 0.9];

const recalls = new WeakMap<Game, { rowan: Unit; units: Unit[]; at: number }[]>();

/** Twice a second the glade covers every Thornwild soldier near Rowan; a pending recall lands. */
export function rowanTick(u: Unit, dt: number) {
  const g = u.game;
  if (Math.floor(g.time * 2) !== Math.floor((g.time - dt) * 2))
    for (const e of g.spatial.near(u.pos.x, u.pos.z, ROWAN.glade * TILE + 2)) {
      if (e === u || e.dead || e.kind !== 'unit' || e.team !== u.team) continue;
      const v = e as Unit;
      if (v.woods && v.distTo(u.pos.x, u.pos.z) <= ROWAN.glade * TILE) v.gladeUntil = g.time + 0.6;
    }
  const list = recalls.get(g);
  if (!list) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i];
    if (r.rowan !== u || g.time < r.at) continue;
    list.splice(i, 1);
    rise(g, u, r.units);
  }
}

/** Gather to the Glade: the Thornwild near the mark sink into the ground; they rise around Rowan in a few seconds. */
export function recall(rowan: Unit, x: number, z: number, r: number) {
  const g = rowan.game;
  const units: Unit[] = [];
  for (const e of g.spatial.query(x, z, r + 2)) {
    if (e.dead || e.kind !== 'unit' || e.team !== rowan.team || e === rowan) continue;
    const v = e as Unit;
    if (!v.woods || v.hidden || v.distTo(x, z) > r) continue;
    units.push(v);
    v.command({ type: 'idle' });
    if (g.isVisible(v)) g.fx.magicBurst(v.pos, GREEN, 6);
  }
  if (!units.length) return false;
  let list = recalls.get(g);
  if (!list) recalls.set(g, (list = []));
  list.push({ rowan, units, at: g.time + ROWAN.recallDelay });
  return true;
}

/** They come up out of the ground in rings around him, on open land. */
function rise(g: Game, rowan: Unit, units: Unit[]) {
  let k = 0;
  for (const v of units) {
    if (v.dead || v.hidden) continue;
    for (let tries = 0; tries < 24; tries++, k++) {
      const ring = 2 + Math.floor(k / 10);
      const a = (k % 10) * 0.628 + ring * 0.3;
      const x = rowan.pos.x + dsin(a) * ring * TILE,
        z = rowan.pos.z + dcos(a) * ring * TILE;
      const tx = toTile(x),
        tz = toTile(z);
      if (tx < 1 || tz < 1 || tx >= N - 1 || tz >= N - 1 || !g.map.landFree(tx, tz)) continue;
      v.pos.set(x, g.map.heightAt(x, z), z);
      v.path = [];
      v.flow = null;
      v.command({ type: 'idle' });
      if (g.isVisible(v)) g.fx.magicBurst(v.pos, GREEN, 8);
      k++;
      break;
    }
  }
}

/** A Stoneroot eats the nearest tree within `r` (world units) of the mark and mends. False if there is none. */
export function eatTree(u: Unit, x: number, z: number, r: number) {
  const g = u.game;
  const R = Math.ceil(r / TILE);
  const cx = toTile(x),
    cz = toTile(z);
  let best = -1,
    bd = r;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      const tx = cx + dx,
        tz = cz + dz;
      if (!g.map.hasTree(tx, tz)) continue;
      const d = dhypot(tc(tx) - x, tc(tz) - z);
      if (d <= bd) {
        bd = d;
        best = tz * N + tx;
      }
    }
  if (best < 0) return false;
  g.fellTree(best);
  u.hp = Math.min(u.maxHp, u.hp + u.maxHp * ROWAN.feed);
  if (g.isVisible(u)) g.fx.magicBurst(u.pos, GREEN, 14);
  return true;
}

/** Is a Thornwild soldier under Rowan's walking glade? */
export const inGlade = (u: Unit) => u.gladeUntil > u.game.time;
