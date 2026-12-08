/**
 * The selection card's readouts (docs/HUD-AUDIT.md round 6): a unit's or building's numbers as framed stats, its
 * place in the counter web as tags, and a mixed group's well, which speaks for the kind the card follows (SC2's)
 * rather than summing health and damage over kinds that share nothing.
 */
import { ARMOUR_CLASSES, ARMOUR_NAMES, COUNTER, DAMAGE_NAMES, type ArmourClass, type DamageKind, type Side } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { statGlyph } from './hudArt';
import { cmdIcon } from './icons';
import { hpColor } from './fieldBars';

/** One framed stat: its glyph, its name (where the card has room) and its value. */
export function stat(glyphName: string, label: string, v: string | number) {
  return `<span class="st" title="${label}"><i style="background-image:url(${statGlyph(glyphName)})"></i><em>${label.split(' (')[0]}</em><b>${v}</b></span>`;
}

/**
 * The numbers a player compares: what it hits for, how far, how hard it is to hurt, how far it sees, how fast it
 * goes. `brief` (a group's well, beside its tags) leaves out the sight: four fit two by two.
 */
export function statsOf(e: Entity, brief = false) {
  if (e instanceof Unit) {
    if (e.key === 'critter') return '';
    const s = e.stats;
    const hi = s.basic + s.piercing,
      lo = Math.max(1, Math.round(hi * 0.5));
    return `<div class="stats">${hi ? stat('damage', 'Damage', `${lo}-${hi}`) : ''}${stat('armour', `Armour (${ARMOUR_NAMES[e.def.armourClass]})`, s.armor)}${hi ? stat('range', 'Range', s.range) : ''}${brief ? '' : stat('sight', 'Sight', s.sight)}${stat('speed', 'Speed', Math.round(e.def.speed * 7))}</div>`;
  }
  const b = e as Building;
  const w = b.def.weapon;
  // (its footprint is a builder's question, answered by the ghost and the codex: it was a number to compare with nothing)
  return `<div class="stats">${w ? stat('damage', 'Damage', `${Math.round((w.basic + w.piercing) / 2)}-${w.basic + w.piercing}`) : ''}${stat('armour', 'Armour (Fortified)', b.def.armor)}${w ? stat('range', 'Range', w.range) : ''}${brief ? '' : stat('sight', 'Sight', b.def.sight)}${b.def.food ? stat('supply', 'Supply', `+${b.def.food}`) : ''}</div>`;
}

/** Where it sits in the counter web, as tags read at a glance: its armour, its damage, what that is strong and weak against. */
export function counterTags(armour: ArmourClass, kind: DamageKind | null) {
  const row = kind ? COUNTER[kind] : null;
  const vs = (pick: (m: number) => boolean) => (row ? ARMOUR_CLASSES.filter((c) => pick(row[c])).map((c) => ARMOUR_NAMES[c]) : []);
  const up = vs((m) => m > 1),
    dn = vs((m) => m < 1);
  return `<div class="ctr"><span class="ctr-ar" title="Its armour: what hurts it most is in the codex">${ARMOUR_NAMES[armour]} armour</span>${
    kind
      ? `<span class="ctr-dk" title="Its damage">${DAMAGE_NAMES[kind]}</span>${up.length ? `<span class="ctr-up" title="Strong against ${up.join(' and ')}">▲ ${up.join(', ')}</span>` : ''}${dn.length ? `<span class="ctr-dn" title="Weak against ${dn.join(' and ')}">▼ ${dn.join(', ')}</span>` : ''}`
      : ''
  }</div>`;
}

export const unitTags = (u: Unit) => counterTags(u.def.armourClass, u.def.basic + u.def.piercing ? u.def.damageKind : null);
export const buildingTags = (b: Building) => counterTags('fortified', b.def.weapon?.kind ?? null);

/**
 * A mixed group's well: the kind the card follows (Tab moves it on), else the biggest, with its count, the kind's
 * own pooled health, and one of them's numbers. The chips beside it are the group; the well says what this kind is.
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
  const tags = rep instanceof Unit ? unitTags(rep) : buildingTags(rep as Building);
  return `<div class="group-sum kind-well"><img class="kw-face" src="${cmdIcon(rep instanceof Building ? 'building' : 'unit', (rep as Unit).key, rep.faction, rep.team as Side)}" alt=""/><div class="kw-who"><b>${kind.length} ${rep.name}</b><div class="bar hp kw-hp"><i style="width:${f * 100}%;background:${hpColor(f)}"></i><span>${Math.ceil(hp)} / ${max}</span></div>${tags}</div>${statsOf(rep, true)}</div>`;
}
