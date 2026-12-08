/**
 * The selection card's readouts (docs/HUD-AUDIT.md rounds 6 and 7): a unit's or building's numbers as a strip of
 * glyph and value (WC3's and SC2's), each slot's meaning on hover (statTip.ts), and a mixed group's well, which
 * speaks for the kind the card follows rather than summing health and damage over kinds that share nothing.
 * The armour slot's glyph is its class and the attack slot's its damage kind, so the counter web reads from the
 * strip itself; what each is strong and weak against is in its tooltip.
 */
import { ARMOUR_CLASSES, ARMOUR_NAMES, COUNTER, DAMAGE_KINDS, DAMAGE_NAMES, type ArmourClass, type DamageKind, type Side, type UnitDef } from '../core/defs';
import type { UnitStats } from '../core/Player';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { cmdIcon, glyph } from './icons';
import { hpColor } from './fieldBars';

/** Text for an attribute (a tooltip's HTML rides in `data-tip`). */
export const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** One slot of the strip: its glyph and its number, its meaning on hover. */
function slot(icon: string, v: string | number, tip: string) {
  return `<span class="st" data-tip="${attr(tip)}"><i style="background-image:url(${glyph(icon)})"></i><b>${v}</b></span>`;
}

const pct = (m: number) => `${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%`;
/** Each class or kind with its multiplier, the biggest first: "Plate +35%, Fortified +15%". */
const list = (xs: [string, number][]) => xs.sort((a, b) => Math.abs(b[1] - 1) - Math.abs(a[1] - 1)).map(([n, m]) => `${n} ${pct(m)}`).join(', ');

function armourTip(cls: ArmourClass, armour: number) {
  const hurt: [string, number][] = [],
    shrug: [string, number][] = [];
  for (const k of DAMAGE_KINDS) {
    const m = COUNTER[k][cls];
    if (m > 1) hurt.push([DAMAGE_NAMES[k], m]);
    else if (m < 1) shrug.push([DAMAGE_NAMES[k], m]);
  }
  const takes = armour > 0 ? `Takes ${armour} off every blow's plain damage; piercing goes through.` : 'Nothing to take off a blow: every point lands.';
  return `<b>${ARMOUR_NAMES[cls]} armour · ${armour}</b><span>${takes}</span>${hurt.length ? `<span class="dn">Hurt most by ${list(hurt)}</span>` : ''}${shrug.length ? `<span class="up">Shrugs off ${list(shrug)}</span>` : ''}${hurt.length || shrug.length ? '' : '<span>Every kind of damage bites it alike.</span>'}`;
}

/** What an attack is: what it does, how often, how far, and what it is for. */
interface Attack {
  kind: DamageKind;
  basic: number;
  piercing: number;
  range: number;
  minRange?: number;
  cooldown: number;
  hitsAir: boolean;
  hitsGround: boolean;
  splash?: number;
  explodes?: boolean;
  bounces?: number;
}

const blow = (a: Attack) => {
  const hi = a.basic + a.piercing;
  return `${Math.max(1, Math.round(hi * 0.5))}-${hi}`;
};

function attackTip(a: Attack) {
  const strong: [string, number][] = [],
    weak: [string, number][] = [];
  for (const c of ARMOUR_CLASSES) {
    const m = COUNTER[a.kind][c];
    if (m > 1) strong.push([ARMOUR_NAMES[c], m]);
    else if (m < 1) weak.push([ARMOUR_NAMES[c], m]);
  }
  const reach = a.explodes ? 'Bursts once, on contact' : `${a.range > 1 ? `Range ${a.range}${a.minRange ? `, not within ${a.minRange}` : ''}` : 'Melee'} · a blow every ${+a.cooldown.toFixed(2)} s`;
  const hits = a.hitsAir && a.hitsGround ? 'Hits fliers and the ground' : a.hitsAir ? 'Hits fliers only' : 'Hits the ground only';
  const extra = [a.piercing ? `${a.piercing} of it pierces armour` : '', a.splash ? `Splashes ${a.splash} tiles` : '', a.bounces ? `Leaps on to ${a.bounces} more` : ''].filter(Boolean).join(' · ');
  return `<b>${DAMAGE_NAMES[a.kind]} damage · ${blow(a)}</b><span>${reach}</span>${extra ? `<span>${extra}</span>` : ''}${strong.length ? `<span class="up">Strong against ${list(strong)}</span>` : ''}${weak.length ? `<span class="dn">Weak against ${list(weak)}</span>` : ''}<span>${hits}</span>`;
}

const attackSlot = (a: Attack) => slot(`dmg-${a.kind}`, blow(a), attackTip(a));
const armourSlot = (cls: ArmourClass, armour: number) => slot(`arm-${cls}`, armour, armourTip(cls, armour));
const rangeSlot = (a: Attack) => slot('st-range', a.range, `<b>Range · ${a.range} ${a.range === 1 ? 'tile' : 'tiles'}</b>${a.range > 1 ? '' : '<span>Melee: it strikes what stands beside it</span>'}${a.minRange ? `<span>Cannot hit a foe within ${a.minRange}</span>` : ''}`);
const sightSlot = (sight: number) => slot('st-sight', sight, `<b>Sight · ${sight} tiles</b><span>The night shortens it</span>`);
const speedSlot = (speed: number) => slot('st-speed', Math.round(speed * 7), `<b>Speed · ${Math.round(speed * 7)}</b><span>${speed.toFixed(1)} tiles a second</span>`);
const supplySlot = (food: number) => slot('st-supply', `+${food}`, `<b>Supply · +${food}</b><span>Feeds ${food} more of your soldiers</span>`);

/**
 * A unit's strip from its def and its side's upgraded numbers: attack, armour, range, sight, speed. `brief` (a
 * group's well, the train button's tooltip) leaves out the sight: four sit two by two.
 */
export function unitStrip(d: UnitDef, s: UnitStats, armour = s.armor, brief = false) {
  const a: Attack | null = s.basic + s.piercing ? { kind: d.damageKind, basic: s.basic, piercing: s.piercing, range: s.range, minRange: d.minRange, cooldown: d.cooldown, hitsAir: d.hitsAir, hitsGround: d.hitsGround, splash: d.splash, explodes: d.explodes, bounces: d.bounces } : null;
  return `<div class="stats">${a ? attackSlot(a) : ''}${armourSlot(d.armourClass, armour)}${a && !a.explodes ? rangeSlot(a) : ''}${brief ? '' : sightSlot(s.sight)}${speedSlot(d.speed)}${d.feeds ? supplySlot(d.feeds) : ''}</div>`;
}

/** The numbers a player compares, as the strip: a unit's from its side's upgrades, a building's from its def. */
export function statsOf(e: Entity, brief = false) {
  if (e instanceof Unit) return e.key === 'critter' ? '' : unitStrip(e.def, e.stats, e.armor, brief);
  const b = e as Building;
  const w = b.def.weapon;
  // (its footprint is a builder's question, answered by the ghost and the codex: it was a number to compare with nothing)
  const a: Attack | null = w ? { kind: w.kind, basic: w.basic, piercing: w.piercing, range: w.range, cooldown: w.cooldown, hitsAir: w.hitsAir, hitsGround: true, splash: w.splash } : null;
  return `<div class="stats">${a ? attackSlot(a) : ''}${armourSlot('fortified', b.def.armor)}${a ? rangeSlot(a) : ''}${brief ? '' : sightSlot(b.def.sight)}${b.def.food ? supplySlot(b.def.food) : ''}</div>`;
}

/**
 * A mixed group's well: the kind the card follows (Tab moves it on), else the biggest, with its count, the kind's
 * own pooled health, and one of them's strip. The chips beside it are the group; the well says what this kind is.
 */
export function kindWell(sel: Entity[], active: string | null) {
  const kindOf = (e: Entity) => `${e instanceof Building ? 'b' : 'u'}:${e.faction}:${(e as Unit).key}`;
  const counts = new Map<string, Entity[]>();
  for (const e of sel) {
    const k = kindOf(e);
    if (!counts.has(k)) counts.set(k, []);
    counts.get(k)!.push(e);
  }
  const lit = active ? [...counts.values()].find((es) => es[0] instanceof Unit && (es[0] as Unit).key === active) : undefined;
  const kind = lit ?? [...counts.values()].sort((a, b) => b.length - a.length)[0];
  const rep = kind[0];
  let hp = 0,
    max = 0;
  for (const e of kind) (hp += e.hp), (max += e.maxHp);
  const f = max ? hp / max : 0;
  return `<div class="group-sum kind-well"><img class="kw-face" src="${cmdIcon(rep instanceof Building ? 'building' : 'unit', (rep as Unit).key, rep.faction, rep.team as Side)}" alt=""/><div class="kw-who"><b>${kind.length} ${rep.name}</b><div class="bar hp kw-hp"><i style="width:${f * 100}%;background:${hpColor(f)}"></i><span>${Math.ceil(hp)} / ${max}</span></div></div>${statsOf(rep, true)}</div>`;
}

/** Where a unit sits in the counter web, for the train button's tooltip (a tooltip has no tooltips of its own). */
export function counterNote(d: UnitDef) {
  const vs = (pick: (m: number) => boolean) => list(ARMOUR_CLASSES.filter((c) => pick(COUNTER[d.damageKind][c])).map((c) => [ARMOUR_NAMES[c], COUNTER[d.damageKind][c]]));
  const armed = d.basic + d.piercing > 0;
  const up = armed ? vs((m) => m > 1) : '',
    dn = armed ? vs((m) => m < 1) : '',
    hurt = list(DAMAGE_KINDS.filter((k) => COUNTER[k][d.armourClass] > 1).map((k) => [DAMAGE_NAMES[k], COUNTER[k][d.armourClass]]));
  const parts = [up && `<span class="up">Strong against ${up}</span>`, dn && `<span class="dn">Weak against ${dn}</span>`, hurt && `<span class="dn">Hurt most by ${hurt}</span>`].filter(Boolean);
  return parts.length ? `<div class="web">${parts.join('')}</div>` : '';
}
