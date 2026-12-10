/**
 * The Winterfold's Bright Seams (docs/MAP-HOMAGES.md §6): its richest vein in each half pays half again a load, and
 * gives its gold up as fast, so the same vein runs dry sooner. Whoever works it gains alike: a works (Veins.drawGold),
 * a Company stake (Company.income), a Bitter Blossom's field (Gnash.tickFields).
 *
 * A map opts in with `map.seams` (winterfold.ts; hearthmouth.ts, its Hearth floor): a works stands where its vein did, so the tile says which is one.
 */
import type { Game } from './Game';
import type { Building } from '../entities/Building';
import { count, defineUsage } from './usage';

export const SEAM = { yield: 1.5 };

const MINED = defineUsage({ id: 'seams.mined', about: 'gold a side took from Bright Seams', maps: ['winter', 'hearth'], feature: 'seams', after: 20, min: 1000, scenario: 'winter' });

/** What a vein (or the works on it) pays a load against a plain vein's. */
export const seamYield = (g: Game, b: Building) => (g.map.seams.some((s) => s.tx === b.tx && s.tz === b.tz) ? SEAM.yield : 1);

/** Gold a side took from a Bright Seam, for the usage counter. */
export const seamMined = (g: Game, team: number, gold: number) => count(g, team, MINED, gold);
