/**
 * The codex: every people, unit, building, spell, research, monster and site of the Vale, and the
 * world's lore, in one shell dialog. Modelled on slag's /codex (docs/FROM-SLAG.md): sections down
 * the side, a grid of cards drawn with the game's own sprites, and a close-up with the numbers.
 *
 * Nothing here is written twice. Names, stats, costs and who-trains-what come from defs.ts (through
 * unitDef / buildingDef, so a people's overrides show); rules lines are the HUD's own tooltips;
 * flavour and lore are read from docs/lore/ at build time (./lore.ts).
 *
 * Keys: arrows browse, Enter or a click opens, Q / E change section, 1-3 change people, Esc closes.
 * Every entry has a permalink by registry key (`units/crown/cavalry`); on the main menu the URL hash
 * follows the open entry, so a link opens the codex at it.
 */
import {
  ALL_FACTIONS,
  BUILD_MENU,
  BUILDING_NAMES,
  buildingDef,
  type BuildingKey,
  costString,
  type Cost,
  type Faction,
  FACTION_SPELLS,
  FACTIONS,
  NEUTRAL,
  type Side,
  PALADIN_NAMES,
  RANGER_NAMES,
  RESEARCH,
  RESEARCH_NAMES,
  type ResearchKey,
  RIDER_SPELL,
  SPELL_DESC,
  SPELL_NAMES,
  type SpellKey,
  SPELLS,
  UNIT_DESC,
  unitDesc,
  UNIT_NAMES,
  ARMOUR_NAMES,
  DAMAGE_NAMES,
  againstText,
  unitDef,
  type UnitKey,
} from '../core/defs';
import { buildingDesc, researchDesc } from './HUD';
import { researchGlyph } from './icons';
import { cmdIcon, glyph } from './icons';
import { pushLayer } from './layer';
import { hashDialog } from '../shell';
import { flavour, peopleLore, places, researchFlavour, worldSections } from './lore';
import { controls, controlsHtml } from './controls';

export type CodexSection = 'peoples' | 'units' | 'buildings' | 'spells' | 'research' | 'wilds' | 'sites' | 'vale' | 'world' | 'controls';

/** Where to open: a section, a people for the per-people sections, and an entry's key. */
export interface CodexTarget {
  section?: CodexSection;
  faction?: Faction;
  key?: string;
}

interface Entry {
  key: string;
  title: string;
  /** Small line under the title in the close-up. */
  sub?: string;
  /** Card art: a lazily painted data URL. */
  icon?: () => string;
  /** Close-up art, larger. */
  art?: () => string;
  /** The close-up's body, HTML. */
  body: () => string;
}

/** The peoples' count in words, for the blurb. */
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

const SECTIONS: { id: CodexSection; title: string; blurb: string; perPeople?: boolean }[] = [
  { id: 'peoples', title: 'Peoples', blurb: `${COUNT[ALL_FACTIONS.length]} peoples, one Vale, and nobody willing to share it.` },
  { id: 'units', title: 'Units', blurb: 'Everyone who can be trained, woken or sworn.', perPeople: true },
  { id: 'buildings', title: 'Buildings', blurb: 'What a worker can raise, and what it becomes.', perPeople: true },
  { id: 'spells', title: 'Spells', blurb: 'Aether, spent.', perPeople: true },
  { id: 'research', title: 'Research', blurb: 'Better blades, longer bows, new spells.', perPeople: true },
  { id: 'wilds', title: 'The Wilds', blurb: 'What lives in the Vale and belongs to no one.' },
  { id: 'sites', title: 'Sites', blurb: 'Places on the map worth fighting over.' },
  { id: 'vale', title: 'The Vale', blurb: 'The Sundered Vale, by name.' },
  { id: 'world', title: 'The World', blurb: 'The Kiln, the ley, the gods and the Cold.' },
  { id: 'controls', title: 'Controls', blurb: 'Every key and click a commander needs.' },
];

/** The parked navy stays out of the codex until it sails again. */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TEAM: Record<Faction, Side> = { crown: 0, horn: 1, wild: 0, well: 0, rime: 0, coin: 0 };
const link = (section: CodexSection, f: Faction | null, key: string, text: string) =>
  `<a class="cx-link" data-go="${section}/${f ?? '-'}/${key}">${esc(text)}</a>`;
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const time = (s: number) => `${Math.round(s)} s`;

function costText(c: Cost) {
  const s = costString(c);
  return s || 'Free';
}

function stats(rows: [string, string | number | undefined | false][]) {
  return `<dl class="cx-stats">${rows
    .filter(([, v]) => v !== undefined && v !== false && v !== '')
    .map(([k, v]) => `<dt>${k}</dt><dd>${typeof v === 'number' ? num(v) : v}</dd>`)
    .join('')}</dl>`;
}

const flav = (s: string | undefined) => (s ? `<p class="cx-flavour">${esc(s)}</p>` : '');
const rule = (s: string | undefined, beside?: string) => (s && s.trim() && s !== beside ? `<p class="cx-rule">${esc(s.trim())}</p>` : '');

/** A requirement's name and link: a building, or a research. */
function reqLink(f: Faction, k: string) {
  if (k in RESEARCH && !(k in BUILDING_NAMES[f])) return link('research', f, k, RESEARCH_NAMES[f][k as ResearchKey]);
  return link('buildings', f, k, BUILDING_NAMES[f][k as BuildingKey]);
}
const reqs = (f: Faction, r: readonly string[]) => (r.length ? r.map((k) => reqLink(f, k)).join(', ') : undefined);

// ---------------------------------------------------------------------------
// What each people has

/** A people's buildings in build-menu order, with the hall's upgrades and the towers' after their base. */
function peopleBuildings(f: Faction): BuildingKey[] {
  const out: BuildingKey[] = [];
  const add = (k: BuildingKey) => {
    if (out.includes(k)) return;
    out.push(k);
    for (const u of buildingDef(f, k).upgradesTo ?? []) add(u);
  };
  // the seat of power first: it is where every game starts
  for (const k of ['hall', ...BUILD_MENU[f].basic, ...BUILD_MENU[f].advanced] as BuildingKey[]) add(k);
  if (f === 'wild') add('thicket');
  return out;
}

/** Units a people can field: whatever its buildings train, then the tribute wagon and any summons. */
function peopleUnits(f: Faction): UnitKey[] {
  const out: UnitKey[] = [];
  for (const b of peopleBuildings(f)) for (const u of buildingDef(f, b).trains ?? []) if (!out.includes(u)) out.push(u);
  out.push('wagon');
  if (f === 'wild') out.push('treant', 'ancient', 'bear');
  return out;
}

/** Where a people trains a unit (the first of its buildings that does). */
function trainedAt(f: Faction, k: UnitKey): BuildingKey | undefined {
  return peopleBuildings(f).find((b) => buildingDef(f, b).trains?.includes(k));
}

const rides = (f: Faction) => peopleBuildings(f).includes('chapel');

function peopleSpells(f: Faction): SpellKey[] {
  const out = [...FACTION_SPELLS[f]];
  // riders learn their spell at the chapel: a people without one has no rider spell
  const ride = rides(f) ? RIDER_SPELL[f] : undefined;
  if (ride && !out.includes(ride)) out.push(ride);
  if (f === 'wild') out.push('awaken', 'detonate', 'eattree', 'starfell');
  if (f === 'well') out.push('sluice', 'callstorm');
  return out;
}

/** Who casts a spell, by name. */
function casters(f: Faction, s: SpellKey) {
  const who: string[] = [];
  if (FACTION_SPELLS[f].includes(s)) who.push(link('units', f, 'caster', UNIT_NAMES[f].caster));
  if (rides(f) && RIDER_SPELL[f] === s) who.push(link('research', f, 'paladin', PALADIN_NAMES[f] ?? RESEARCH_NAMES[f].paladin));
  if (s === 'awaken') who.push(link('units', f, 'warden', UNIT_NAMES[f].warden));
  if (s === 'detonate') who.push(link('units', f, 'worker', UNIT_NAMES[f].worker));
  if (s === 'eattree') who.push(link('units', f, 'siege', UNIT_NAMES[f].siege), link('units', f, 'ancient', UNIT_NAMES[f].ancient));
  if (s === 'starfell') who.push(link('units', f, 'priestess', UNIT_NAMES[f].priestess));
  if (s === 'sluice' || s === 'callstorm') who.push(link('units', f, 'councillor', UNIT_NAMES[f].councillor));
  return who.join(', ');
}

// ---------------------------------------------------------------------------
// Entries

function unitEntry(f: Faction | null, k: UnitKey): Entry {
  const owner = f ?? 'crown';
  const d = unitDef(owner, k);
  const name = UNIT_NAMES[owner][k];
  const at = f ? trainedAt(f, k) : undefined;
  const dmg = d.basic || d.piercing ? `${d.basic} + ${d.piercing} piercing${d.splash ? `, ${d.splash}-tile splash` : ''}` : undefined;
  const hits = d.basic || d.piercing ? [d.hitsGround && 'ground', d.hitsAir && 'air'].filter(Boolean).join(' and ') : undefined;
  const variants: string[] = [];
  if (f && k === 'ranged') variants.push(`<p class="cx-variant">With ${link('research', f, 'ranger', RESEARCH_NAMES[f].ranger)} they become <em>${esc(RANGER_NAMES[f])}</em>. ${esc(flavour('unit', f, 'ranged+ranger') ?? '')}</p>`);
  if (f && k === 'cavalry' && PALADIN_NAMES[f]) variants.push(`<p class="cx-variant">With ${link('research', f, 'paladin', RESEARCH_NAMES[f].paladin)} they become <em>${esc(PALADIN_NAMES[f]!)}</em>. ${esc(flavour('unit', f, 'cavalry+paladin') ?? '')}</p>`);
  if (f === 'wild' && k === 'melee') variants.push(`<p class="cx-variant">Once the seat is a ${link('buildings', f, 'keep', BUILDING_NAMES[f].keep)}, they take bear shape in two seconds and back: the ${link('units', f, 'bear', UNIT_NAMES[f].bear)}.</p>`);
  const fl = flavour('unit', f ?? 'any', k);
  const team: Side = f ? TEAM[f] : NEUTRAL;
  return {
    key: k,
    title: name,
    sub: f ? `${FACTIONS[f].short}${at ? ` · trained at ${BUILDING_NAMES[f][at]}` : ''}` : d.monster ? 'Monster' : 'Of the Vale',
    icon: () => cmdIcon('unit', k, owner, team, 'lg'),
    art: () => cmdIcon('unit', k, owner, team, 'xl'),
    body: () =>
      flav(fl) +
      rule(f ? unitDesc(f, k) : UNIT_DESC[k], fl) +
      variants.join('') +
      stats([
        ['Health', d.hp],
        ['Armour', `${d.armor}, ${ARMOUR_NAMES[d.armourClass]}`],
        ['Damage', dmg && `${dmg}, ${DAMAGE_NAMES[d.damageKind]}`],
        ['Counters', dmg && againstText(d.damageKind)],
        ['Hits', hits],
        ['Range', d.range > 1 ? `${d.range} tiles${d.minRange ? ` (not within ${d.minRange})` : ''}` : d.basic ? 'Melee' : undefined],
        ['Sight', `${d.sight} tiles`],
        ['Speed', `${d.speed.toFixed(1)} tiles/s`],
        ['Aether', d.mana],
        ['Lives', d.lifetime ? `${d.lifetime} s` : undefined],
        ['Cost', f && at ? costText(d.cost) : undefined],
        ['Trains in', f && at ? time(d.time) : undefined],
        ['Supply', f && at ? d.food : undefined],
        ['Trained at', f && at ? link('buildings', f, at, BUILDING_NAMES[f][at]) : undefined],
        ['Requires', f ? reqs(f, d.requires) : undefined],
        ['Spells', f && d.spells?.length ? d.spells.map((s) => link('spells', f, s, SPELL_NAMES[s])).join(', ') : undefined],
        ['Traits', [d.hero && 'only one at a time', d.detector && 'sees hidden', d.explodes && 'single use', d.domain === 'air' && 'flies'].filter(Boolean).join(', ') || undefined],
      ]),
  };
}

function buildingEntry(f: Faction | null, k: BuildingKey): Entry {
  const owner = f ?? 'crown';
  const d = buildingDef(owner, k);
  const fl = flavour('building', f ?? 'any', k);
  const w = d.weapon;
  const team: Side = f ? TEAM[f] : NEUTRAL;
  const yields = [d.yields?.gold && `${d.yields.gold} gold/s`, d.yields?.oil && `${d.yields.oil} aether/s`].filter(Boolean).join(', ');
  const crew = d.crew ? `up to ${d.crew}, each +${[d.crewYield?.gold && `${d.crewYield.gold} gold/s`, d.crewYield?.oil && `${d.crewYield.oil} aether/s`].filter(Boolean).join(', ')}` : undefined;
  return {
    key: k,
    title: BUILDING_NAMES[owner][k],
    sub: f ? `${FACTIONS[f].short}${d.tier ? ` · tier ${d.tier}` : ''}` : 'Site of the Vale',
    icon: () => cmdIcon('building', k, owner, team, 'lg'),
    art: () => cmdIcon('building', k, owner, team, 'xl'),
    body: () =>
      flav(fl) +
      rule(buildingDesc(k, owner), fl) +
      stats([
        ['Health', d.hp],
        ['Armour', `${d.armor}, Fortified`],
        ['Size', `${d.size} × ${d.size}`],
        ['Cost', f && d.buildable ? costText(d.cost) : f && (d.cost.gold || d.cost.oil) ? `${costText(d.cost)} (upgrade)` : undefined],
        ['Builds in', f && (d.buildable || d.cost.gold) ? time(d.time) : undefined],
        ['Supply', d.food ? `+${d.food}` : undefined],
        ['Yields', yields || undefined],
        ['Crew', crew],
        ['Weapon', w ? `${w.basic} + ${w.piercing} piercing, ${DAMAGE_NAMES[w.kind]}, range ${w.range}, ${w.hitsAir ? 'hits air' : 'ground only'}` : undefined],
        ['Counters', w ? againstText(w.kind) : undefined],
        ['Requires', f ? reqs(f, d.requires) : undefined],
        ['Trains', f && d.trains?.length ? d.trains.map((u) => link('units', f, u, UNIT_NAMES[f][u])).join(', ') : undefined],
        ['Researches', f && d.researches?.length ? d.researches.map((r) => link('research', f, r, RESEARCH_NAMES[f][r])).join(', ') : undefined],
        ['Upgrades to', f && d.upgradesTo?.length ? d.upgradesTo.map((u) => link('buildings', f, u, BUILDING_NAMES[f][u])).join(', ') : undefined],
      ]),
  };
}

function spellEntry(f: Faction, s: SpellKey): Entry {
  const d = SPELLS[s];
  return {
    key: s,
    title: SPELL_NAMES[s],
    sub: FACTIONS[f].short,
    icon: () => glyph(s),
    art: () => glyph(s),
    body: () =>
      flav(SPELL_DESC[s]) +
      stats([
        ['Cast by', casters(f, s)],
        ['Aether', d.mana],
        ['Range', `${d.range} tiles`],
        ['Area', d.radius ? `${d.radius} tiles` : undefined],
        ['Target', { unit: 'a unit', enemy: 'an enemy', ally: 'an ally', ground: 'the ground' }[d.target]],
        ['Learned by', d.requires ? link('research', f, d.requires, RESEARCH_NAMES[f][d.requires]) : 'known from the start'],
        ['Autocast', d.auto ? 'right-click its button to let it cast itself' : undefined],
      ]),
  };
}

function researchEntry(f: Faction, r: ResearchKey): Entry {
  const d = RESEARCH[r];
  const level = /2$/.test(r) ? 2 : /1$/.test(r) ? 1 : undefined;
  const teaches = (Object.keys(SPELLS) as SpellKey[]).filter((s) => SPELLS[s].requires === r && peopleSpells(f).includes(s));
  return {
    key: r,
    title: RESEARCH_NAMES[f][r],
    sub: `${FACTIONS[f].short} · at the ${BUILDING_NAMES[f][d.at]}`,
    icon: () => glyph(researchGlyph(r, f), level),
    art: () => glyph(researchGlyph(r, f), level),
    body: () =>
      flav(researchFlavour(r)) +
      rule(researchDesc(r, f), researchFlavour(r)) +
      stats([
        ['Cost', costText(d.cost)],
        ['Takes', time(d.time)],
        ['Researched at', link('buildings', f, d.at, BUILDING_NAMES[f][d.at])],
        ['Requires', reqs(f, d.requires)],
        ['Teaches', teaches.length ? teaches.map((s) => link('spells', f, s, SPELL_NAMES[s])).join(', ') : undefined],
      ]),
  };
}

function entries(section: CodexSection, f: Faction): Entry[] {
  switch (section) {
    case 'peoples':
      return ALL_FACTIONS.map(
        (p): Entry => ({
          key: p,
          title: FACTIONS[p].name,
          sub: `${UNIT_NAMES[p].melee} · ${UNIT_NAMES[p].cavalry} · ${UNIT_NAMES[p].caster}`,
          icon: () => cmdIcon('unit', 'cavalry', p, TEAM[p], 'lg'),
          art: () => cmdIcon('building', 'castle', p, TEAM[p], 'xl'),
          body: () => {
            const l = peopleLore(p);
            return (
              (l.motto ? `<blockquote>${l.motto}</blockquote>` : '') +
              `<p class="cx-rule">Browse their ${link('units', p, 'melee', 'units')}, ${link('buildings', p, 'hall', 'buildings')} and ${link('spells', p, FACTION_SPELLS[p][0], 'spells')}.</p>` +
              `<div class="cx-prose">${l.html}</div>`
            );
          },
        }),
      );
    case 'units':
      return peopleUnits(f).map((k) => unitEntry(f, k));
    case 'buildings':
      return peopleBuildings(f).map((k) => buildingEntry(f, k));
    case 'spells':
      return peopleSpells(f).map((s) => spellEntry(f, s));
    case 'research':
      return (Object.keys(RESEARCH) as ResearchKey[]).filter((r) => !/^(ship|hull)/.test(r)).map((r) => researchEntry(f, r));
    case 'wilds':
      return [...(['troll', 'warg', 'critter'] as UnitKey[]).map((k) => unitEntry(null, k)), buildingEntry(null, 'lair')];
    case 'sites':
      return (['goldmine', 'leystone', 'village', 'relic', 'crate', 'bridge', 'watchstone', 'rocks', 'shrine', 'spring', 'pool', 'wallow', 'wreck', 'door', 'post', 'muster', 'altar'] as BuildingKey[]).map((k) => buildingEntry(null, k));
    case 'vale':
      return places().map((p, i) => ({ key: String(i), title: p.name, sub: p.place, body: () => flav(p.flavour) }));
    case 'world':
      return worldSections().map((s, i) => ({ key: String(i), title: s.title, body: () => `<div class="cx-prose">${s.html}</div>` }));
    case 'controls':
      return controls().map((c, i) => ({ key: String(i), title: c.title, sub: `${c.keys.length} controls`, body: () => `<div class="cx-prose">${controlsHtml([c], 'h4')}</div>` }));
  }
}

// ---------------------------------------------------------------------------
// The dialog

let current: { close: () => void; go: (t: CodexTarget) => void } | null = null;

/** `section/faction/key`, as a codex permalink names an entry (`-` where there is no people). */
export function parseCodexLink(s: string): CodexTarget {
  const [section, f, key] = s.split('/');
  const sec = SECTIONS.find((x) => x.id === section)?.id;
  return { section: sec, faction: ALL_FACTIONS.includes(f as Faction) ? (f as Faction) : undefined, key: key || undefined };
}

/**
 * Open the codex (one at a time; a second call retargets the open one). `permalink` keeps the
 * URL hash on the open entry, for the main menu; in a game the URL is left alone.
 */
export function openCodex(target: CodexTarget = {}, opts: { permalink?: boolean; faction?: Faction; onClose?: () => void } = {}) {
  if (current) {
    current.go(target);
    return current;
  }
  let section: CodexSection = target.section ?? 'peoples';
  let faction: Faction = target.faction ?? opts.faction ?? 'crown';
  let list: Entry[] = [];
  let active = 0;
  /** The URL names this codex already (its hash entry is made). */
  let linked = false;

  const el = document.createElement('div');
  el.className = 'modal shell-modal codex';
  el.innerHTML = `<div class="panel wide">
    <div class="cx-top"><h2>Codex</h2><div class="cx-peoples" role="tablist">${ALL_FACTIONS.map((p, i) => `<button data-f="${p}" title="${FACTIONS[p].name} (${i + 1})">${FACTIONS[p].short}</button>`).join('')}</div></div>
    <div class="cx-frame">
      <nav class="cx-index">${SECTIONS.map((s) => `<button data-s="${s.id}">${s.title}</button>`).join('')}</nav>
      <div class="cx-cards well"><p class="cx-blurb"></p><div class="cx-grid"></div></div>
      <article class="cx-detail well"></article>
    </div>
    <div class="cx-foot"><span class="cx-keys">Arrows browse · Q / E section · 1–${ALL_FACTIONS.length} people · Esc close</span><button class="close primary">Done</button></div>
  </div>`;
  document.body.appendChild(el);
  const grid = el.querySelector<HTMLElement>('.cx-grid')!;
  const detail = el.querySelector<HTMLElement>('.cx-detail')!;
  const blurb = el.querySelector<HTMLElement>('.cx-blurb')!;

  const perPeople = () => !!SECTIONS.find((s) => s.id === section)!.perPeople;
  const linkOf = () => `${section}/${perPeople() ? faction : '-'}/${list[active]?.key ?? ''}`;

  const show = (i: number, scroll = true) => {
    if (!list.length) return;
    active = Math.max(0, Math.min(list.length - 1, i));
    const e = list[active];
    grid.querySelectorAll<HTMLElement>('.cx-card').forEach((c, j) => c.classList.toggle('on', j === active));
    const card = grid.children[active] as HTMLElement | undefined;
    if (scroll) card?.scrollIntoView({ block: 'nearest' });
    let art = '';
    try {
      art = e.art ? `<img class="cx-art" src="${e.art()}" alt=""/>` : '';
    } catch {
      art = '';
    }
    detail.innerHTML = `<header>${art}<div><h3>${esc(e.title)}</h3>${e.sub ? `<p class="cx-sub">${esc(e.sub)}</p>` : ''}</div></header>${e.body()}`;
    detail.scrollTop = 0;
    if (opts.permalink) (linked ? hashDialog.set : hashDialog.open)(`#codex/${linkOf()}`);
    linked = !!opts.permalink;
  };

  const render = (key?: string) => {
    const meta = SECTIONS.find((s) => s.id === section)!;
    el.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => b.classList.toggle('sel', b.dataset.s === section));
    el.querySelectorAll<HTMLElement>('[data-f]').forEach((b) => b.classList.toggle('sel', b.dataset.f === faction));
    el.querySelector<HTMLElement>('.cx-peoples')!.classList.toggle('off', !meta.perPeople);
    el.classList.toggle('prose', section === 'world' || section === 'vale' || section === 'controls');
    el.classList.toggle('peoples', section === 'peoples');
    blurb.textContent = meta.blurb;
    list = entries(section, faction);
    grid.innerHTML = list
      .map((e, i) => {
        let img = '';
        try {
          img = e.icon ? `<img src="${e.icon()}" alt=""/>` : '';
        } catch {
          img = '';
        }
        return `<button class="cx-card${e.icon ? '' : ' text'}" data-i="${i}">${img}<span>${esc(e.title)}</span></button>`;
      })
      .join('');
    const at = key ? list.findIndex((e) => e.key === key) : 0;
    show(at < 0 ? 0 : at);
  };

  const go = (t: CodexTarget) => {
    if (t.section) section = t.section;
    if (t.faction) faction = t.faction;
    render(t.key);
  };

  el.querySelector('.cx-index')!.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-s]');
    if (b) go({ section: b.dataset.s as CodexSection });
  });
  el.querySelector('.cx-peoples')!.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-f]');
    if (b) go({ faction: b.dataset.f as Faction, key: list[active]?.key });
  });
  grid.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.cx-card');
    if (b) show(Number(b.dataset.i), false);
  });
  detail.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-go]');
    if (a) go(parseCodexLink(a.dataset.go!));
  });

  /** Cards per row, read from the layout, so up and down move by a row. */
  const perRow = () => {
    const cards = [...grid.children] as HTMLElement[];
    if (cards.length < 2) return 1;
    const top = cards[0].offsetTop;
    const n = cards.findIndex((c) => c.offsetTop !== top);
    return n < 0 ? cards.length : n;
  };
  const close = () => {
    el.remove();
    pop();
    current = null;
    if (opts.permalink) hashDialog.close('#codex');
    opts.onClose?.();
  };
  // the layer stack keeps every other key from the game behind (./layer.ts)
  const keys = (e: KeyboardEvent) => {
    const k = e.key;
    const idx = SECTIONS.findIndex((s) => s.id === section);
    let used = true;
    if (k === 'ArrowRight') show(active + 1);
    else if (k === 'ArrowLeft') show(active - 1);
    else if (k === 'ArrowDown') show(active + perRow());
    else if (k === 'ArrowUp') show(active - perRow());
    else if (k === 'q' || k === 'Q' || k === 'PageUp') go({ section: SECTIONS[(idx + SECTIONS.length - 1) % SECTIONS.length].id });
    else if (k === 'e' || k === 'E' || k === 'PageDown') go({ section: SECTIONS[(idx + 1) % SECTIONS.length].id });
    else if (k >= '1' && k <= String(ALL_FACTIONS.length) && perPeople()) go({ faction: ALL_FACTIONS[Number(k) - 1], key: list[active]?.key });
    else used = false;
    return used;
  };
  const pop = pushLayer({ el, back: close, pauses: true, key: keys });
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;

  go({ section, faction, key: target.key });
  current = { close, go };
  return current;
}
