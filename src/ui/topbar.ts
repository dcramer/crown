/**
 * The top bar's resource cells. Every people shows gold, aether and supply by default; a people whose
 * economy differs renames a cell, swaps its icon, or adds its own, through `peopleCells`:
 *
 *   peopleCells.well = (base) => [...base, { id: 'power', icon: POWER_SVG, title: 'Power: …', value: (p) => `${p.power}` }];
 *   peopleCells.coin = (base) => base.map((c) => (c.id === 'oil' ? { ...c, title: 'Coin: …' } : c));
 *
 * A cell's `value` is read every frame and written only when it changes, so keep it a cheap read of
 * the player (no scans). `warn` lights the value red (supply at the cap), `blocked` pulses the whole
 * cell (something is waiting on it). The cells are rebuilt when the side shown changes people.
 */
import { WONDER, wonderClocks } from '../core/Wonder';
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import type { Faction } from '../core/defs';

export const RES_ICON = {
  gold: `<svg viewBox="0 0 32 32"><defs><radialGradient id="rg" cx=".4" cy=".35"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#f2c24a"/><stop offset="1" stop-color="#8a5a14"/></radialGradient></defs><ellipse cx="16" cy="22" rx="12" ry="6" fill="url(#rg)" stroke="#5a3a0a"/><ellipse cx="13" cy="15" rx="8" ry="4.5" fill="url(#rg)" stroke="#5a3a0a"/><ellipse cx="20" cy="11" rx="6" ry="3.5" fill="url(#rg)" stroke="#5a3a0a"/></svg>`,
  // the oil slot carries aether: a violet ley crystal
  oil: `<svg viewBox="0 0 32 32"><path d="M16 2l7 11-7 17-7-17z" fill="#7c529b" stroke="#2e1a42" stroke-width="1.5"/><path d="M16 2l7 11-7 3z" fill="#c8a8ff"/><path d="M16 2l-7 11 7 3z" fill="#9c70b8"/><path d="M16 16l7-3-7 17z" fill="#5f3a7c"/><circle cx="14" cy="9" r="1.3" fill="#fff"/></svg>`,
  food: `<svg viewBox="0 0 32 32"><path d="M6 14h20l-2 12H8z" fill="#8a5a2a" stroke="#3a2210"/><circle cx="12" cy="12" r="4" fill="#d8402a"/><circle cx="19" cy="11" r="4.5" fill="#e6b830"/><path d="M15 10c2-4 6-5 8-4" stroke="#4a8a2a" stroke-width="2" fill="none"/></svg>`,
};

/** The Thinning: a split in a pale sky. */
const THIN_ICON = `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#c8ccdc" stroke="#2a2838" stroke-width="2"/><path d="M14 5l4 7-3 4 4 6-3 6" fill="none" stroke="#5a3a9a" stroke-width="3" stroke-linejoin="round"/></svg>`;

export interface ResCell {
  /** A stable id: the cell's class is `res res-<id>`, and tests find it by that. */
  id: string;
  /** Inline SVG (or an <img>) drawn 18 px square. */
  icon: string;
  /** The hover title: what it is and where it comes from. */
  title: string;
  value(p: Player, g: Game): string;
  /** The value in red (out of it, at the cap). */
  warn?(p: Player, g: Game): boolean;
}

const amount = (n: number, per: number) => `${Math.floor(n).toLocaleString()} +${Math.round(per)}`;

/** What every people shows unless it says otherwise. */
const BASE_CELLS: readonly ResCell[] = [
  { id: 'gold', icon: RES_ICON.gold, title: 'Gold, from mine works, hall tolls and village tribute (per second)', value: (p) => amount(p.gold, p.income.gold) },
  { id: 'oil', icon: RES_ICON.oil, title: 'Aether, raw magic drawn from ley wells (per second)', value: (p) => amount(p.oil, p.income.oil) },
  { id: 'food', icon: RES_ICON.food, title: 'Supply: soldiers fed, out of soldiers you can feed', value: (p) => `${p.foodUsed} / ${p.foodCap}`, warn: (p) => p.foodUsed >= p.foodCap },
];

/** A people's own cells, given the base ones (faction-homages owns these entries). */
export const peopleCells: Partial<Record<Faction, (base: readonly ResCell[]) => ResCell[]>> = {};

// the Supreme Council measure the world in Mass and Energy (docs/factions/wellwrought.md)
// they spend as they earn (Flow.ts): each cell shows what comes in and what the rising work draws, red while stalling
const flowing = (n: number, per: number, drain: number) => `${Math.floor(n).toLocaleString()} +${Math.round(per)} −${Math.round(drain)}`;
peopleCells.well = (base) =>
  base.map((c) =>
    c.id === 'gold'
      ? { ...c, title: 'Mass: gold from Mass Exactors, hall tolls and village tribute; spent as it is earned, by everything rising (per second)', value: (p, g) => flowing(p.gold, p.income.gold, g.flow.drain[p.team].gold), warn: (p, g) => g.flow.ratio[p.team] < 0.99 }
      : c.id === 'oil'
        ? { ...c, title: 'Energy: aether from Cisterns and refining; spent as it is earned (per second)', value: (p, g) => flowing(p.oil, p.income.oil, g.flow.drain[p.team].oil), warn: (p, g) => g.flow.ratio[p.team] < 0.99 }
        : c,
  );

// the Company of Zeroes count Manpower and Munitions, and the Renown their call-ins cost (docs/factions/free-companies.md)
const RENOWN_ICON = `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#c49a38" stroke="#3a2808" stroke-width="2"/><circle cx="16" cy="16" r="10" fill="none" stroke="#9a7020" stroke-width="1.5"/><path d="M9 21l7-7 7 7" fill="none" stroke="#3a2808" stroke-width="5" stroke-linejoin="miter"/><path d="M9 21l7-7 7 7" fill="none" stroke="#e0c060" stroke-width="2.5" stroke-linejoin="miter"/><path d="M8 11a9 9 0 0 1 7-4" fill="none" stroke="#f0dc90" stroke-width="1.5"/></svg>`;
peopleCells.coin = (base) => [
  ...base.map((c) =>
    c.id === 'gold' ? { ...c, title: 'Manpower: gold from stakes that link home, the HQ toll, tribute and bounty (per second)' } : c.id === 'oil' ? { ...c, title: 'Munitions: aether from staked ley stones (per second)' } : c,
  ),
  { id: 'renown', icon: RENOWN_ICON, title: "Renown: earned by kills, spent on the signed Contract's call-in", value: (p, g) => `${Math.floor(g.companies.company.renown[p.team])}` },
];

/** A wonder's spire, for its clock. */
const WONDER_ICON = '<svg viewBox="0 0 18 18" width="18" height="18"><path d="M9 1l2 5h-4zM6 6h6v10H6zM3 11h3v5H3zM12 11h3v5h-3z" fill="#e0c890" stroke="#4e3a1c"/></svg>';

/** Cells every player sees while some side plays a people (the Rimeswarm's Thinning, the Empire's Wonder clock). */
const sharedCells = (g: Game): ResCell[] => [...thinCell(g), ...wonderCell(g)];

const wonderCell = (g: Game): ResCell[] =>
  g.players.some((p) => p.faction === 'crown')
    ? [
        {
          id: 'wonder',
          icon: WONDER_ICON,
          title: `A Wonder that stands ${WONDER.hold / 60} minutes (${WONDER.wide / 60} with more than two sides) wins the war for its side. Raze it first.`,
          value: (_p, g) => {
            const c = wonderClocks(g)[0];
            return c ? `${Math.floor(c.left / 60)}:${String(Math.floor(c.left % 60)).padStart(2, '0')}` : '—';
          },
          warn: (p, g) => wonderClocks(g).some((c) => !g.allied(c.team, p.team)),
        },
      ]
    : [];

const thinCell = (g: Game): ResCell[] =>
  g.rime.active
    ? [
        {
          id: 'thin',
          icon: THIN_ICON,
          title: "The Thinning: the Rimeswarm's favour, fed by every spell cast and every death on their rime. At 100 they can call the Overmaw's Hand.",
          value: (_p, g) =>
            g.players
              .filter((q) => q.faction === 'rime')
              .map((q) => `${Math.floor(g.rime.favour[q.team])}/100`)
              .join(' · '),
        },
      ]
    : [];

export function resourceCells(f: Faction, g: Game): ResCell[] {
  return [...(peopleCells[f]?.(BASE_CELLS) ?? BASE_CELLS), ...sharedCells(g)];
}
