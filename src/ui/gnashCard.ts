/**
 * The Brotherhood of the Gnash on the console (src/core/Gnash.ts): the Construction Yurt's sidebar on its command card
 * (buy a building, watch it build, place it), packing the Yurt into a Yak, the power cell in the top bar, and the
 * words for their own buildings.
 */
import type { Game } from '../core/Game';
import type { Input } from './Input';
import { hotkeyFor, say, type Cmd } from './HUD';
import type { Building } from '../entities/Building';
import { BUILD_MENU, BUILDING_NAMES, buildingDef, type BuildingKey } from '../core/defs';
import { GNASH, type Slot } from '../core/Gnash';
import { cmdIcon, glyph } from './icons';
import { peopleCells } from './topbar';

const POWER_ICON = `<svg viewBox="0 0 32 32"><path d="M18 2L6 18h8l-3 12 13-17h-8z" fill="#9be05a" stroke="#1e3a14" stroke-width="1.5" stroke-linejoin="round"/><path d="M18 2l-9 13h4z" fill="#d8ffa8"/></svg>`;

// the power cell: made over drawn, red when the defences have gone quiet
peopleCells.horn = (base) => [
  ...base,
  {
    id: 'power',
    icon: POWER_ICON,
    title: 'Power: drawn, out of what your Yurts and Power Drums make. Short, the Tusla Coils and Obelisks fall silent and everything builds at half speed.',
    value: (p, g) => `${g.gnash.power[p.team].used} / ${g.gnash.power[p.team].made}`,
    warn: (p, g) => g.gnash.short(p.team),
  },
];

/** What the Gnash's own buildings do, for the tooltip (undefined: the shared words fit). */
export function gnashDesc(k: BuildingKey): string | undefined {
  const P = GNASH.power;
  const d: Partial<Record<BuildingKey, string>> = {
    hall: `The Construction Yurt. Builds every Gnash building in the sidebar, one at a time; each Yurt you have standing builds one more at once. Each is placed within ${GNASH.reach} tiles of another of yours (a blossom or a Spirit Well is no foothold). Makes ${P.seat} power. Packs into a Mobile Construction Yak. Lose every Yurt and Yak and the Brotherhood builds no more.`,
    farm: `Feeds ${say(buildingDef('horn', 'farm').food)} soldiers (+${buildingDef('horn', 'farm').food ?? 0} supply) and makes ${P.drum} power.`,
    mineworks: `Seeded by a Drudge on a gold vein. The vein pours out as Bitterium on the ground around it, worth a quarter again, and regrows what the Hogvesters strip until the vein is dry. Infantry standing in it are hurt.`,
    refinery: 'Takes the Hogvesters\' Bitterium. Comes with one Hogvester. Researches Bitter Blood.',
    tower: 'The Lookout: sees Stealth Boars, the burrowed and the woods-hidden within its sight, while the power holds. Does not fight.',
    cannontower: `Lightning that leaps through packed ranks. Draws ${P.draw.cannontower} power.`,
    guardtower: `A black stone that charges ${GNASH.charge} s and burns one foe with a violet bolt at long range; a new target or a lapse of power starts the charge over. Draws ${P.draw.guardtower} power.`,
    keep: `The Raven Tower: its radar sees ${GNASH.radar} tiles farther while the power holds. Unlocks the Boar Pens. Draws ${P.draw.keep} power.`,
    castle: `The Temple of Gnash: the Prophet Ruk walks back out of it ${GNASH.back} s after she falls. Keeps the Raven Tower's radar. Draws ${P.draw.castle} power.`,
    chapel: 'The Altar of Blood, once the Boar Pens stand: teaches the Tusk Riders the Stealth Boar\'s oath.',
  };
  return d[k];
}

/** The Gnash's own buildings' lines on the selection card, where gnashDesc opens past it (undefined: its opening fits). */
export function gnashCard(k: BuildingKey): string | undefined {
  const P = GNASH.power;
  const d: Partial<Record<BuildingKey, string>> = {
    hall: `Builds every Gnash building in its sidebar. Makes ${P.seat} power; packs into a Yak.`,
    mineworks: 'Seeded on a gold vein: pours it out as Bitterium for the Hogvesters to strip.',
    tower: 'Sees Stealth Boars, the burrowed and the woods-hidden, while the power holds.',
    guardtower: `Charges ${GNASH.charge} s, then burns one foe with a violet bolt at long range.`,
    chapel: "Teaches the Tusk Riders the Stealth Boar's oath, once the Boar Pens stand.",
  };
  return d[k];
}

/** How far a sidebar building has come, for its button. */
const pct = (s: Slot) => Math.floor(s.progress * 100);
const named = (k: BuildingKey) => (k === 'hall' ? 'the Yak' : BUILDING_NAMES.horn[k]);

/**
 * The Yurt's card. With a menu open: the buildings to buy (and Back). Otherwise its own trains and upgrade stay in the
 * first slots, and these take 3 (basic), 4 (advanced), 5 (place, or cancel what's building) and 7 (pack).
 * Returns true when it filled the whole card.
 */
export function gnashSeatCmds(g: Game, input: Input, b: Building, out: (Cmd | null)[], menu: 'basic' | 'advanced' | null, open: (m: 'basic' | 'advanced' | null) => void): boolean {
  const team = g.localTeam,
    p = g.players[team],
    gn = g.gnash;
  const slots = gn.slots[team],
    full = !gn.free(team),
    busy = gn.yurts(team) > 1 ? 'Every Yurt is busy' : 'The Yurt is busy';
  if (menu) {
    for (let i = 0; i < 9; i++) out[i] = null;
    BUILD_MENU.horn[menu].filter((k) => k !== 'mineworks').forEach((k, i) => {
      const d = buildingDef('horn', k);
      const missing = p.missing(d.requires);
      out[i] = {
        icon: cmdIcon('building', k, 'horn', team),
        title: k === 'hall' ? 'Build a Mobile Construction Yak' : `Build ${BUILDING_NAMES.horn[k]}`,
        key: hotkeyFor(BUILDING_NAMES.horn[k], out),
        cost: d.cost,
        desc: gnashDesc(k) ?? '',
        enabled: !missing.length && !full,
        reason: missing.length ? `Requires ${missing.map((m) => (m in BUILDING_NAMES.horn ? BUILDING_NAMES.horn[m as BuildingKey] : m)).join(', ')}` : full ? busy : undefined,
        run: () => {
          const err = g.issue({ k: 'yurt', b: b.id, key: k });
          if (err) g.hud?.message(err, 'warn');
          open(null);
        },
      };
    });
    out[8] = { icon: glyph('cancel'), title: 'Back', key: 'Escape', enabled: true, run: () => open(null) };
    return true;
  }
  out[3] = { icon: glyph('build'), title: 'Build Basic Structure', key: 'B', enabled: true, desc: 'The Yurt builds it whole; you place it when it is ready. Each Yurt you have standing builds one thing at a time.', run: () => open('basic') };
  out[4] = { icon: glyph('build2'), title: 'Build Advanced Structure', key: 'V', enabled: true, run: () => open('advanced') };
  // what every Yurt has on: the Place or Cancel button says the rest
  const doing = slots.map((s) => `${named(s.key)} ${s.progress >= 1 ? 'ready' : `${pct(s)}%`}`).join(', ');
  const ready = gn.ready(team);
  const last = [...slots].reverse().find((s) => s.progress < 1);
  if (ready) out[5] = { icon: cmdIcon('building', ready, 'horn', team), title: `Place ${BUILDING_NAMES.horn[ready]}`, key: 'G', enabled: true, desc: `Ready. Put it down within ${GNASH.reach} tiles of another of your buildings. The sidebar: ${doing}.`, run: () => input.setMode({ kind: 'build', key: ready }) };
  else if (last) out[5] = { icon: cmdIcon('building', last.key, 'horn', team), title: `Cancel ${named(last.key)} (${pct(last)}%)`, key: 'G', enabled: true, desc: `Building at the Yurts: ${doing}. Cancelled, it is refunded in full.`, run: () => g.issue({ k: 'yurt', b: b.id }) };
  if (!g.companies.packError(b)) out[7] = { icon: glyph('pack'), title: 'Pack into a Yak', key: 'K', enabled: true, desc: 'Packs into a Mobile Construction Yak in five seconds, to deploy anywhere it can stand. The sidebar waits meanwhile.', run: () => g.issue({ k: 'pack', b: b.id }) };
  return false;
}
