/**
 * The Wayside Altars (docs/MAP-HOMAGES.md, the Crowned Ring's Age of Mythology lean: the god powers). A low stone table
 * between each pair of neighbours. A side that holds altars a minute in all (standing soldiers by one with no foe
 * there) earns one Favour for the game, and calls it when it likes: the whole realm seen for a while, its army mended,
 * or lightning on a spot. Every side may earn one; none earns two. Calling is the `favour` command.
 *
 * A map opts in with `map.altars` (realm.ts); Game.setup raises an `altar` on each. All sim state, kept per game.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import type { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { N, TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';
import { dhypot } from './dmath';

export type FavourKind = 'reveal' | 'mend' | 'bolt';

/** Seconds held to earn a Favour, the tiles a holder stands within, and what each Favour does. */
export const ALTAR = { hold: 60, reach: 3, reveal: 20, mend: 0.5, bolt: { r: 3, unit: 120, building: 200 } };

export const FAVOURS: Record<FavourKind, { name: string; desc: string }> = {
  reveal: { name: 'Far Sight', desc: `The whole realm laid bare to us for ${ALTAR.reveal} seconds.` },
  mend: { name: 'Mending', desc: `Every soldier of ours mended by half their strength, wherever they stand.` },
  bolt: { name: 'Thunder', desc: `Lightning on a spot: ${ALTAR.bolt.unit} to every foe within ${ALTAR.bolt.r} tiles, ${ALTAR.bolt.building} to their buildings.` },
};

const EARNED = defineUsage({ id: 'altars.earned', about: 'Favours a side earned at the Wayside Altars', maps: ['ring'], feature: 'altars', after: 15, min: 0.5, scenario: 'altars' });

interface Altars {
  altars: Building[];
  /** Seconds each side has held altars, toward its Favour. */
  held: Map<Team, number>;
  /** Each side's Favour: earned and waiting, or called. */
  favour: Map<Team, 'ready' | 'used'>;
}
const states = new WeakMap<Game, Altars>();

export function raiseAltars(g: Game) {
  if (!g.map.altars.length) return;
  states.set(g, { altars: g.map.altars.map((a) => g.spawnBuilding('altar', NEUTRAL, 'neutral', a.tx, a.tz, true)), held: new Map(), favour: new Map() });
}

/** A side's Favour (null: not earned), and how long it has held toward it. Reads only: the HUD calls it. */
export function favourOf(g: Game, team: Team): { state: 'ready' | 'used' | null; held: number } {
  const st = states.get(g);
  return { state: st?.favour.get(team) ?? null, held: st?.held.get(team) ?? 0 };
}

export const isAltar = (g: Game, b: Building) => !!states.get(g)?.altars.includes(b);

const by: Team[] = [];
/** Each economy tick: every side with soldiers alone at an altar holds it, toward its Favour. */
export function altarsTick(g: Game, step: number) {
  const st = states.get(g);
  if (!st) return;
  by.length = 0;
  for (const a of st.altars) {
    let who: Team | null = null,
      contested = false;
    for (const e of g.spatial.query(a.cx, a.cz, (a.size / 2 + ALTAR.reach + 1) * TILE)) {
      if (!(e instanceof Unit) || e.dead || e.team === NEUTRAL || e.isWorker || e.domain === 'air' || a.distTo(e.pos.x, e.pos.z) > ALTAR.reach * TILE) continue;
      if (who === null) who = e.team as Team;
      else if (!g.allied(who, e.team)) contested = true;
    }
    if (who !== null && !contested && !by.includes(who)) by.push(who);
  }
  for (const t of by) {
    if (st.favour.has(t)) continue;
    const held = (st.held.get(t) ?? 0) + step;
    st.held.set(t, held);
    if (held >= ALTAR.hold) {
      st.favour.set(t, 'ready');
      count(g, t, EARNED);
      g.notify(t, 'A Wayside Altar answers us: we have a Favour to call (select an altar)', 'good');
    }
  }
}

/** Why this side can't call a Favour now, or null. Reads only. */
export function favourRefusal(g: Game, team: Team): string | null {
  const f = states.get(g)?.favour.get(team);
  if (!f) return `Hold the Wayside Altars ${ALTAR.hold} seconds to earn a Favour`;
  if (f === 'used') return 'Our Favour is spent';
  return null;
}

/** The `favour` command: this side calls its Favour (`x`,`z`: where the Thunder falls). */
export function callFavour(g: Game, team: Team, kind: FavourKind, x = 0, z = 0): string | null {
  const st = states.get(g);
  if (!st) return null;
  const no = favourRefusal(g, team);
  if (no) return no;
  st.favour.set(team, 'used');
  if (kind === 'reveal') g.sites.sights.push({ team, x: (N / 2) * TILE, z: (N / 2) * TILE, r: N * 0.71, until: g.time + ALTAR.reveal });
  else if (kind === 'mend') {
    for (const u of g.players[team].units) {
      if (u.dead || u.hidden) continue;
      u.hp = Math.min(u.maxHp, u.hp + u.maxHp * ALTAR.mend);
      g.fx.magicBurst(u.pos.clone().setY(1), [0.5, 1.4, 0.6], 4);
    }
  } else {
    const R = ALTAR.bolt.r * TILE;
    const hit = g.spatial.query(x, z, R + 3 * TILE).filter((e) => !e.dead && e.team !== NEUTRAL && !g.allied(e.team, team));
    for (const e of hit) {
      const isUnit = e instanceof Unit;
      if (isUnit ? dhypot(e.pos.x - x, e.pos.z - z) > R : (e as Building).distTo(x, z) > R) continue;
      e.damage(isUnit ? ALTAR.bolt.unit : ALTAR.bolt.building, null);
    }
    g.fx.stormBolt({ x, y: g.map.heightAt(x, z), z });
    g.sound.play('thunder', { x, y: 0, z });
  }
  for (const t of g.teams()) g.notify(t, t === team ? `Our Favour is called: ${FAVOURS[kind].name}` : `A foe calls a Favour of the altars: ${FAVOURS[kind].name}`, t === team || g.allied(t, team) ? 'good' : 'bad');
  return null;
}
