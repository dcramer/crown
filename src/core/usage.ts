/**
 * Usage counters (docs/BALANCE.md, "The AI has to play the feature"): how often each side used a people's mechanic
 * or a map's feature. AI-vs-AI balance is only as good as the AI's use of what's on the map, so tools/ai-report.mjs
 * prints every counter that applies to an AI side and fails one that stays below its floor.
 *
 * A module registers its counters once, at load, and counts them in sim code where the thing happens:
 *
 *   export const STONE_HELD = defineUsage({ id: 'stones.held', about: 'seconds a Muster Stone is held', map: 'winter', feature: 'stones' });
 *   ...
 *   count(g, team, STONE_HELD);          // or count(g, team, STONE_HELD, seconds)
 *
 * The counts are a record for the tools: the sim never reads them, so they can't change a game.
 */
import type { Faction, UnitKey } from './defs';
import type { MapId } from '../world/maps';

export interface UsageDef {
  /** `<thing>.<verb>`, e.g. `ruins.taken`, `larvae.spent`. */
  id: string;
  /** What one count is, in a few words. */
  about: string;
  /** Only sides of this people count it (a people mechanic); absent, every side. */
  people?: Faction;
  /** Only these maps have it (a map feature); absent, every map. */
  maps?: MapId[];
  /** The map feature it belongs to (`MapInfo.features`): not judged in a game that switched it off. */
  feature?: string;
  /** Judged only in games at least this many game minutes long (the quick gate plays 12). Default 0. Past 12, a people's counter is judged only in its people's home scenario (src/scenarios.ts `homeOf`). */
  after?: number;
  /** The mean count per side per game the AI must reach. Default 1: on average, once a game. Never 0: the gate rejects a floor that judges nothing. */
  min?: number;
  /** The champion or ultimate this counter measures: the gate lists every one a people can raise that no counter names. */
  unit?: UnitKey;
  /** Judged only in this tools/ai-report.mjs scenario's games (one built to show it, e.g. `wonder`). */
  scenario?: string;
}

export const USAGE: UsageDef[] = [];

/** Register a counter (once per id); returns its id for `count`. */
export function defineUsage(d: UsageDef): string {
  if (!USAGE.some((x) => x.id === d.id)) USAGE.push(d);
  return d.id;
}

const counts = new WeakMap<object, Map<string, number>[]>();

/** Count `n` of a registered counter for a side. */
export function count(game: object, team: number, id: string, n = 1) {
  let per = counts.get(game);
  if (!per) counts.set(game, (per = []));
  const m = (per[team] ??= new Map());
  m.set(id, (m.get(id) ?? 0) + n);
}

/** A side's counts, every registered counter that applies to it (zero included), for the tools. */
export function usageOf(game: object, team: number, faction: Faction, map: MapId | undefined, featuresOff: readonly string[] = []): Record<string, number> {
  const m = counts.get(game)?.[team];
  const out: Record<string, number> = {};
  for (const d of USAGE) if (applies(d, faction, map, featuresOff)) out[d.id] = m?.get(d.id) ?? 0;
  return out;
}

export const applies = (d: UsageDef, faction: Faction, map: MapId | undefined, featuresOff: readonly string[] = []) =>
  (!d.people || d.people === faction) && (!d.maps || (map !== undefined && d.maps.includes(map))) && !(d.feature && featuresOff.includes(d.feature));
