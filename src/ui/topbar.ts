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
import { MUSTER, resolveOf, shortOfStones } from '../core/Muster';
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { BUILDING_NAMES, tableOf, type Faction } from '../core/defs';
import { lowSupply } from './notices';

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
  /** Lines under the title on hover (income a minute, who works it); read only while hovered. */
  detail?(p: Player, g: Game): string[];
}

const amount = (n: number, per: number) => `${Math.floor(n).toLocaleString()} +${Math.round(per)}`;

/** A resource's hover lines: what comes in a minute, and the works and crews that draw it. */
const works = (p: Player, k: 'mineworks' | 'leywell', per: number): string[] => {
  let n = 0,
    crew = 0;
  for (const b of p.buildings)
    if (!b.dead && b.built && b.key === k) {
      n++;
      crew += b.inside;
    }
  const name = BUILDING_NAMES[tableOf(p.faction)][k];
  return [`+${Math.round(per * 60).toLocaleString()} a minute`, n ? `${crew} worker${crew === 1 ? '' : 's'} in ${n} ${name}${n === 1 ? '' : 's'}` : `No ${name} yet`];
};

/** What every people shows unless it says otherwise. */
const BASE_CELLS: readonly ResCell[] = [
  { id: 'gold', icon: RES_ICON.gold, title: 'Gold, from mine works, hall tolls and village tribute (per second)', value: (p) => amount(p.gold, p.income.gold), detail: (p) => works(p, 'mineworks', p.income.gold) },
  { id: 'oil', icon: RES_ICON.oil, title: 'Aether, raw magic drawn from ley wells (per second)', value: (p) => amount(p.oil, p.income.oil), detail: (p) => works(p, 'leywell', p.income.oil) },
  {
    id: 'food',
    icon: RES_ICON.food,
    title: 'Supply: soldiers fed, out of soldiers you can feed',
    value: (p) => `${p.foodUsed} / ${p.foodCap}`,
    warn: (p) => p.foodUsed >= p.foodCap,
    detail: (p) => [p.foodUsed >= p.foodCap ? lowSupply(p.faction) : `Room for ${p.foodCap - p.foodUsed} more`],
  },
];

/** A people's own cells, given the base ones (faction-homages owns these entries). */
export const peopleCells: Partial<Record<Faction, (base: readonly ResCell[]) => ResCell[]>> = {};

// the Supreme Council measure the world in Mass and Energy (docs/factions/wellwrought.md): a dressed limestone block
// on a bronze strap, and a bolt of their sea-green ley (ART-BIBLE §4)
const MASS_ICON = `<svg viewBox="0 0 32 32"><path d="M16 4l12 6-12 6-12-6z" fill="#aca28a"/><path d="M4 10l12 6v13L4 23z" fill="#787060"/><path d="M28 10l-12 6v13l12-6z" fill="#5e5848"/><path d="M4 16l12 6 12-6" fill="none" stroke="#ae8a52" stroke-width="2.6"/><path d="M4 16l12 6 12-6" fill="none" stroke="#caa86c" stroke-width="1"/><path d="M10 7l12 6" stroke="#928a72" stroke-width="1"/><path d="M16 4l12 6v13l-12 6-12-6V10z M4 10l12 6 12-6 M16 16v13" fill="none" stroke="#2e2b25" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const ENERGY_ICON = `<svg viewBox="0 0 32 32"><path d="M19 2L6 18h8l-4 12 16-18h-9l4-10z" fill="#52b088" stroke="#1c4a3a" stroke-width="1.8" stroke-linejoin="round"/><path d="M18 5l-9 11h7l-2 7 8-10h-7z" fill="#96e0bc"/><path d="M16 9l-4 5h3" fill="none" stroke="#d4f8e6" stroke-width="1.4"/></svg>`;
// they spend as they earn (Flow.ts): each cell shows what comes in and what the rising work draws, red while stalling
const flowing = (n: number, per: number, drain: number) => `${Math.floor(n).toLocaleString()} +${Math.round(per)} −${Math.round(drain)}`;
peopleCells.well = (base) =>
  base.map((c) =>
    c.id === 'gold'
      ? { ...c, icon: MASS_ICON, title: 'Mass: gold from Mass Exactors, hall tolls and village tribute; spent as it is earned, by everything rising (per second)', value: (p, g) => flowing(p.gold, p.income.gold, g.flow.drain[p.team].gold), warn: (p, g) => g.flow.ratio[p.team] < 0.99 }
      : c.id === 'oil'
        ? { ...c, icon: ENERGY_ICON, title: 'Energy: aether from Cisterns and refining; spent as it is earned (per second)', value: (p, g) => flowing(p.oil, p.income.oil, g.flow.drain[p.team].oil), warn: (p, g) => g.flow.ratio[p.team] < 0.99 }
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

/** A wonder's clock: a stepped wonder under its spire, a dial on its face with the hand running down. */
const WONDER_ICON = `<svg viewBox="0 0 32 32"><path d="M2 29h28v-3H2z M5 26h22v-4H5z" fill="#a8905c" stroke="#3a2a12" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 22V10h14v12z" fill="#e0c890" stroke="#3a2a12" stroke-width="1.4"/><path d="M12 10l4-8 4 8z" fill="#c8a860" stroke="#3a2a12" stroke-width="1.4" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.6" fill="#f4ecd0" stroke="#3a2a12" stroke-width="1.4"/><path d="M16 16v-3.2M16 16l2.4 1.4" stroke="#3a2a12" stroke-width="1.4" stroke-linecap="round"/><path d="M10 11h12" stroke="#f4e4b0" stroke-width="1"/></svg>`;

/** Cells every player sees while some side plays a people (the Rimeswarm's Thinning, the Empire's Wonder clock). */
const sharedCells = (g: Game): ResCell[] => [...thinCell(g), ...wonderCell(g), ...musterCell(g)];

/** The Muster's Resolve (Muster.ts): ours first, then each foe's. */
const RESOLVE_ICON = `<svg viewBox="0 0 32 32"><path d="M5 29V9l3-5 3 5v20z M13 29V6l3-4 3 4v23z M21 29V11l3-4 3 4v18z" fill="#8a8476" stroke="#2a2620" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 6v12" stroke="#c4bca8" stroke-width="1.4"/><path d="M2 29h28" stroke="#4a3a22" stroke-width="2.4"/></svg>`;
const musterCell = (g: Game): ResCell[] =>
  resolveOf(g)
    ? [
        {
          id: 'resolve',
          icon: RESOLVE_ICON,
          title: `Resolve, ours then the foe's: once the harvest is in, a side holding fewer Muster Stones than its foes loses ${MUSTER.bleed} a second for each stone short. At none, it is beaten.`,
          value: (p, g) => {
            const r = resolveOf(g)!,
              a = g.alliance[p.team];
            return [a, ...[...r.keys()].filter((k) => k !== a)].map((k) => Math.ceil(r.get(k) ?? 0)).join(' · ');
          },
          warn: (p, g) => g.time >= MUSTER.from && shortOfStones(g, g.alliance[p.team]),
        },
      ]
    : [];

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
