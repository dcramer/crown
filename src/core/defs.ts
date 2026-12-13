import { srand } from './rng';
// Game data for Crown.
// Six peoples share unit and building keys; each differs by the per-faction overrides below
// (FACTION_UNITS, FACTION_BUILDINGS) and by its own rules module (Lionguard.ts, Tuskborn.ts, Wild.ts, Well.ts, …).

/** A player's side: up to eight in a match. */
export type Team = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** The side of everything nobody plays: monsters, critters, mines, villages, crates, bridges. */
export const NEUTRAL = 8 as const;
/** Who owns an entity: a player's side, or nobody. */
export type Side = Team | typeof NEUTRAL;
/** The most sides a match can hold. */
export const MAX_SIDES = 8;
export type Faction = 'crown' | 'horn' | 'wild' | 'well' | 'rime' | 'coin';
export const ALL_FACTIONS: Faction[] = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
/** What an entity is made by: a people, or no one's (lair beasts, critters, veins, crates, relics, villages, the Pedlar). */
export type Make = Faction | 'neutral';
/** The people whose tables a make reads its names, art and stature from: no one's things read the Lionguard's (every people holds the same Relic, Troll and Sheep). */
export const tableOf = (f: Make): Faction => (f === 'neutral' ? 'crown' : f);
export type Domain = 'land' | 'air';

/**
 * Gold flows from mine works, taxes and village tribute; `oil` is the aether resource (from ley wells; the
 * navy and its oil are retired). Lumber is retired too: `C` folds a legacy lumber price into gold at half rate.
 */
export interface Cost {
  gold: number;
  oil: number;
}
const C = (gold: number, lumber = 0, oil = 0): Cost => ({ gold: gold + Math.round((lumber * 0.5) / 25) * 25, oil });

export type UnitKey =
  | 'worker'
  | 'melee'
  | 'ranged'
  | 'cavalry'
  | 'siege'
  | 'caster'
  | 'air'
  | 'sapper'
  | 'scout'
  | 'critter'
  | 'wagon'
  | 'troll'
  | 'warg'
  /** The Thornwild hero, the Green Warden. */
  | 'warden'
  /** A tree the Green Warden has woken: fights for a short time. */
  | 'treant'
  /** Wellwrought: the Cistern Golem, a walking power node. */
  | 'golem'
  /** The Wellwrought champion, Councillor Ashlar. */
  | 'councillor'
  /** Wellwrought: a slow construct that fills with aether at ley stones and storm pools and walks it home. */
  /** Free Companies: an elite monster hunter. */
  | 'lairbreaker'
  /** Free Companies champion, Captain Nell Fourteen-Shares. */
  | 'captain'
  /** Free Companies: a building packed up into a camp wagon (see Companies.ts). */
  | 'camp'
  /** The Rimeswarm's Glacialisk: an Unfired wearing a dead troll. */
  | 'wearer'
  /** The Rimeswarm's queen, Hild, Queen of Shards. */
  | 'hild'
  /** The Rimeswarm's ultimate: the Overmaw's Hand, called down over a Shrunken Colony (Rime.ts). */
  | 'hand'
  /** The Lionguard champion, Dame Isolde Varrow, the Lion Knight (Lionguard.ts). */
  | 'lionknight'
  /** The Tuskborn champion, Grandmother Ruk Ninewinters, the Old Tusk (Tuskborn.ts). */
  | 'oldtusk'
  /** The Tuskborn's ultimate: the Great Tusker, a war mammoth (Tuskborn.ts). */
  | 'tusker'
  /** The Lionguard's ultimate: the Colossus of Saint Oswy, once its site is raised (Lionguard.ts). */
  | 'colossus'
  /** The Gnash: the dead a Blackened Hand borrows back for a while (Kesk's Loan, Tuskborn.ts). */
  | 'borrowed'
  /** Night Elms: an ancient uprooted to walk, carrying its building's work (Wild.ts, Companies' pack and unpack). */
  | 'ancient'
  /** The Night Elms' ultimate: the Priestess of the Gloam, who calls Starfell (Wild.ts). */
  | 'priestess'
  | 'bear'
  /** A wild boar at a Boar Wallow (Wallows.ts): it keeps to its mud until struck, and pays its killer gold. */
  | 'boar'
  /** The Company of Zeroes: a Ribald Gun team, whose volleys pin infantry (Company.ts). */
  | 'ribald'
  /** The Company of Zeroes: the Shearman, an ox-drawn war wagon; its men take cover beside it (Company.ts). */
  | 'shearman'

  /** The neutral Pedlar's Wagon: sells scrolls and hirelings to any side (src/core/Pedlar.ts). */
  | 'pedlar'
  /** The Brotherhood of the Gnash's harvester: hauls Bitterium from a field to a Refinery (Gnash.ts). */
  | 'hogvester'
  /** The Empire of Ages' Longbowman, trained at the Castle. */
  | 'longbow'
  /** The Gnash's Flame Tankard: a bronze tankard of burning Bitterium on two wheels, two Conscripts pushing (Nod's flame tank). */
  | 'tankard';

export type BuildingKey =
  | 'hall'
  | 'keep'
  | 'castle'
  | 'farm'
  | 'barracks'
  | 'mill'
  | 'smith'
  | 'stables'
  | 'arcane'
  | 'aviary'
  | 'tower'
  | 'guardtower'
  | 'cannontower'
  | 'wall'
  | 'workshop'
  | 'chapel'
  | 'goldmine'
  | 'mineworks'
  /** The Gnash: takes the Hogvesters' Bitterium, trains them (Gnash.ts). */
  | 'refinery'
  | 'leywell'
  | 'leystone'
  | 'village'
  | 'crate'
  | 'relic'
  | 'lair'
  | 'bridge'
  /** Thornwild: a druid's short-lived wall of thorns. */
  | 'thicket'
  /** Rimeswarm: a creep spreader Hild lays on her rime (Swarm.ts). */
  | 'tumour'
  /** Empire of Ages: stand it five minutes and win (Wonder.ts). */
  | 'wonder'
  /** The Empire of Ages' Castle: a fortress that shoots and trains Longbowmen. */
  | 'fortress'
  /** Wellwrought: a 1×1 node that carries power on from the hall and the wells. */
  | 'conduit'
  /** The Supreme Council's Ward Generator: a dome that soaks blows from range, fed Energy. */
  | 'wardstone'
  /** Lionguard: the Colossus of Saint Oswy's site; raised by Serfs together, it gets up and walks (Lionguard.ts). */
  | 'colossus'
  /** Wellwright ruins (Sites.ts): neutral, taken by presence like villages, each with a small boon. */
  | 'pumphouse'
  | 'watchfire'
  | 'mendinghouse'
  /** The Cinderwaste's tech buildings (docs/MAP-HOMAGES.md): its Pumphouse and Mending House re-dressed, the Derrick paying gold. */
  | 'derrick'
  | 'infirmary'
  /** The Winterfold's homage (docs/MAP-HOMAGES.md §6): a stone at a gate that gives its holder sight (Stones.ts). */
  | 'watchstone'
  /** A heap of boulders shutting a slot until someone breaks it (Rockfall.ts). */
  | 'rocks'
  /** A plinth holding a relic: the Moot's Age of Empires homage (Shrines.ts). */
  | 'shrine'
  /** A basin that mends anyone standing at it: the Vale's Warcraft homage (Springs.ts). */
  | 'spring'
  | 'pool'
  /** A Boar Wallow's mud pit (Wallows.ts). */
  | 'wallow'
  | 'wreck'
  | 'door'
  | 'post'
  | 'muster'
  | 'altar';

export type ResearchKey =
  | 'melee1'
  | 'melee2'
  | 'armor1'
  | 'armor2'
  | 'ranged1'
  | 'ranged2'
  | 'ranger'
  | 'siege1'
  | 'siege2'
  | 'spell2'
  | 'spell3'
  | 'paladin'
  /** Rimeswarm: any of their ground units may burrow (Swarm.ts). */
  | 'burrow'
  /** Empire of Ages: the Feudal Age, researched at the Town Sentry; the Castle and Imperious Ages come with its tiers (Lionguard.ts). */
  | 'feudal'
  | 'castleage'
  | 'imperiousage'
  /** Empire of Ages: Gloom, the Villeins' health (their Loom), at any Town Sentry (Lionguard.ts). */
  | 'gloom'
  /** Free Companies: not researched but earned, by razing a lair (trolls and wargs for hire). */
  | 'brood'
  /** The Gnash: their own stop taking harm from Bitterium (Gnash.ts). */
  | 'bitterblood'
  /** The Council: one Mass Exactor's Mark II (a `local` research: Well.ts markExactor). */
  | 'exactor2';

export type SpellKey = 'starfell' | 'detonate' | 'eattree' | 'convert' | 'kesksloan' | 'breach' | 'blooddrum' | 'fireball' | 'blizzard' | 'polymorph' | 'bloodrage' | 'plague' | 'heal' | 'runes' | 'entangle' | 'thicket' | 'wildgrowth' | 'awaken' | 'appraise' | 'paywounded' | 'writ' | 'doublepay' | 'stealwarmth' | 'whiteout' | 'opensky' | 'longwinter' | 'charge' | 'watch' | 'last' | 'ward' | 'siphon' | 'undertow' | 'callstorm' | 'sluice' | 'spawnlarvae' | 'tumour' | 'consume';

export type ProjectileKind = 'none' | 'arrow' | 'spear' | 'boulder' | 'skull' | 'bolt' | 'cannon' | 'fire';

// ---------------------------------------------------------------------------
// The counter web (docs/COUNTERS.md): what a unit wears, what its weapon does, and how hard each
// kind of damage bites each kind of armour. `Pierce` is the arrow kind; it has nothing to do with the
// armour-ignoring `piercing` stat.
export type ArmourClass = 'light' | 'mail' | 'plate' | 'fortified';
export type DamageKind = 'blade' | 'pierce' | 'siege' | 'ley';
export const ARMOUR_CLASSES: ArmourClass[] = ['light', 'mail', 'plate', 'fortified'];
export const DAMAGE_KINDS: DamageKind[] = ['blade', 'pierce', 'siege', 'ley'];
export const ARMOUR_NAMES: Record<ArmourClass, string> = { light: 'Light', mail: 'Mail', plate: 'Plate', fortified: 'Fortified' };
export const DAMAGE_NAMES: Record<DamageKind, string> = { blade: 'Blade', pierce: 'Pierce', siege: 'Siege', ley: 'Ley' };
/** Damage multiplier by kind, then by the target's armour class. */
export const COUNTER: Record<DamageKind, Record<ArmourClass, number>> = {
  blade: { light: 1.15, mail: 1, plate: 1, fortified: 1 },
  pierce: { light: 1.15, mail: 1, plate: 0.7, fortified: 0.8 },
  siege: { light: 1, mail: 1, plate: 1.15, fortified: 1.4 },
  ley: { light: 1, mail: 1, plate: 1.35, fortified: 1 },
};
/** Where each shared unit sits in the web; a people's own placements are FACTION_UNITS overrides. */
const UNIT_CLASS: Record<UnitKey, [ArmourClass, DamageKind]> = {
  worker: ['light', 'blade'],
  melee: ['mail', 'blade'],
  ranged: ['light', 'pierce'],
  longbow: ['light', 'pierce'],
  // a bronze tankard pushed by two Conscripts; its gout bites the lightly clad
  tankard: ['plate', 'blade'],
  cavalry: ['plate', 'blade'],
  siege: ['light', 'siege'],
  caster: ['light', 'ley'],
  air: ['light', 'ley'],
  sapper: ['light', 'siege'],
  scout: ['light', 'pierce'],
  critter: ['light', 'blade'],
  wagon: ['mail', 'blade'],
  troll: ['plate', 'blade'],
  warg: ['light', 'blade'],
  boar: ['mail', 'blade'],
  warden: ['plate', 'blade'],
  treant: ['plate', 'blade'],
  lairbreaker: ['plate', 'blade'],
  captain: ['plate', 'blade'],
  camp: ['mail', 'blade'],
  wearer: ['mail', 'blade'],
  hild: ['mail', 'blade'],
  // the Lion Knight rides in plate; the Old Tusk wears hide and bone
  lionknight: ['plate', 'blade'],
  oldtusk: ['mail', 'blade'],
  tusker: ['plate', 'siege'],
  colossus: ['fortified', 'siege'],
  borrowed: ['light', 'blade'],
  ancient: ['fortified', 'blade'],
  priestess: ['mail', 'pierce'],
  bear: ['plate', 'blade'],
  hand: ['mail', 'siege'],
  golem: ['plate', 'siege'],
  councillor: ['mail', 'ley'],
  pedlar: ['fortified', 'blade'],
  hogvester: ['plate', 'blade'],
  ribald: ['light', 'pierce'],
  shearman: ['plate', 'siege'],
};
const classed = (us: Record<UnitKey, Omit<UnitDef, 'armourClass' | 'damageKind'>>) => {
  const out = {} as Record<UnitKey, UnitDef>;
  for (const k in us) out[k as UnitKey] = { ...us[k as UnitKey], armourClass: UNIT_CLASS[k as UnitKey][0], damageKind: UNIT_CLASS[k as UnitKey][1] };
  return out;
};

/** What the scouted foe fields, weighted (say by unit count or cost): the AI fills one in. */
export interface Census {
  armour: Record<ArmourClass, number>;
  damage: Record<DamageKind, number>;
}
/**
 * How well a unit fares against a census: what its weapon does to the foe's armour over what the
 * foe's weapons do to its own. 1 is even; 2 is a hard counter.
 */
export function counterValue(d: UnitDef, seen: Census) {
  let dealt = 0,
    nA = 0,
    taken = 0,
    nD = 0;
  for (const c of ARMOUR_CLASSES) {
    dealt += COUNTER[d.damageKind][c] * seen.armour[c];
    nA += seen.armour[c];
  }
  for (const k of DAMAGE_KINDS) {
    taken += COUNTER[k][d.armourClass] * seen.damage[k];
    nD += seen.damage[k];
  }
  return (nA ? dealt / nA : 1) / (nD ? taken / nD : 1);
}
/** "strong against Light and Mail, weak against Plate": what a damage kind is good and bad for. */
export function againstText(kind: DamageKind) {
  const row = COUNTER[kind];
  const names = (pick: (m: number) => boolean) => ARMOUR_CLASSES.filter((c) => pick(row[c])).map((c) => ARMOUR_NAMES[c]).join(' and ');
  const strong = names((m) => m > 1),
    weak = names((m) => m < 1);
  return [strong && `strong against ${strong}`, weak && `weak against ${weak}`].filter(Boolean).join(', ');
}

export interface UnitDef {
  key: UnitKey;
  domain: Domain;
  hp: number;
  armor: number;
  basic: number;
  piercing: number;
  range: number; // tiles
  sight: number; // tiles
  speed: number; // tiles per second
  cooldown: number;
  cost: Cost;
  time: number;
  food: number;
  requires: (BuildingKey | ResearchKey)[];
  projectile: ProjectileKind;
  splash?: number; // tiles
  hitsAir: boolean;
  hitsGround: boolean;
  radius: number; // world units (a man's is about 0.21: units stand at half the field's scale since 2026-12-09)
  mana?: number;
  spells?: SpellKey[];
  worker?: boolean;
  minRange?: number;
  /** Suicide unit: explodes for `basic` damage in `splash` tiles. */
  explodes?: boolean;
  /** Neutral monster: hostile to every player (lair guards). */
  monster?: boolean;
  /** Sees stealthed units. */
  detector?: boolean;
  /** Only one may live (or be in training) at a time. */
  hero?: boolean;
  /** Summoned: crumbles after this many seconds. */
  lifetime?: number;
  /** Free Companies: shoots while moving (the Outrider). */
  mobileFire?: boolean;
  /** Must stand still this many seconds before it fires (the Powder Cart, the Trebuchet). */
  unlimber?: number;
  /** Once unlimbered, takes this many seconds to pack up where it stands before it rolls (the Trebuchet). */
  pack?: number;
  /** Free Companies: armour its shots ignore (the Arbalest). */
  pierceArmor?: number;
  /** Free Companies: double damage to monsters, champions and summoned things (the Lairbreaker). */
  hunter?: boolean;
  /** The Company of Zeroes: trained and fought as a squad of this many men; the cost is the squad's (Company.ts). */
  squad?: number;
  /** The Rimeswarm: this many hatch from one larva, and the price is theirs together (Rimelings, two). */
  hatch?: number;
  /** The Company of Zeroes: its volleys suppress infantry, and pin them if kept up (the Ribald Gun). */
  suppresses?: boolean;
  /** The Company of Zeroes: its strike lights a petard on its mark and it runs (the Petardier, Company.ts). */
  petard?: boolean;
  /** Rimeswarm: supply this unit gives while it lives (the Overlorn). */
  feeds?: number;
  /** Rimeswarm: strikes only while burrowed, a line of spines through its target (the Lurcher). */
  burrowStrike?: boolean;
  /** Rimeswarm: its blow leaps on to this many more foes, a third as hard each time (the Mutelisk). */
  bounces?: number;
  /** The counter web: what it wears and what its weapon does (docs/COUNTERS.md). */
  armourClass: ArmourClass;
  damageKind: DamageKind;
}

export interface BuildingDef {
  key: BuildingKey;
  size: number; // tiles (square)
  hp: number;
  armor: number;
  cost: Cost;
  time: number;
  sight: number;
  food?: number;
  requires: (BuildingKey | ResearchKey)[];
  trains?: UnitKey[];
  researches?: ResearchKey[];
  upgradesTo?: BuildingKey[];
  /** land/coast: open ground; oil: on a seep; mine: on a gold vein; ley: on ley stones. */
  placement: 'land' | 'mine' | 'ley';
  /** Income while standing and complete, per second. */
  yields?: { gold?: number; oil?: number };
  /** A seat of power (town hall and its upgrades): the economy's tax and the tribute's destination. */
  seat?: boolean;
  /** Gold per second it levies while standing: once per side, from its best seat (Game.economy). */
  tax?: number;
  /** Workers who can staff it, and what each adds to the yield. */
  crew?: number;
  crewYield?: { gold?: number; oil?: number };
  /** Neutral site that changes hands by presence rather than being destroyed. */
  capturable?: boolean;
  /** A pickup: the first unit to reach it claims a boon. */
  pickup?: 'crate' | 'relic';
  /** A monster lair: hostile to every player, drops a relic when razed. */
  monster?: boolean;
  /** Neutral and broken only when ordered (a Rockfall): no one fights it unbidden. */
  breakable?: boolean;
  /** Sees what hides within its sight while it stands rooted and its side's power is on (Game.detected). */
  detector?: boolean;
  /** Hidden from a foe until one of its detectors sees it, like a concealed unit (Game.detected): the Rime Tumour. */
  veiled?: boolean;
  tier?: number;
  weapon?: { basic: number; piercing: number; range: number; cooldown: number; projectile: ProjectileKind; hitsAir: boolean; splash?: number; kind: DamageKind };
  buildable: boolean;
}

export interface ResearchDef {
  key: ResearchKey;
  cost: Cost;
  time: number;
  at: BuildingKey;
  requires: (BuildingKey | ResearchKey)[];
  /** It improves the one building that ran it, not the side (each Mass Exactor's Mark II). */
  local?: true;
}

export interface SpellDef {
  key: SpellKey;
  mana: number;
  range: number; // tiles
  target: 'unit' | 'enemy' | 'ally' | 'ground';
  requires?: ResearchKey;
  radius?: number;
  /** Can be set to cast by itself (right-click its button). */
  auto?: true;
}

// time scale knob: Red Alert pacing wants quick production (20-35 minute games)
const T = 0.75;

export const UNITS: Record<UnitKey, UnitDef> = classed({
  worker: { key: 'worker', domain: 'land', hp: 30, armor: 0, basic: 3, piercing: 2, range: 1, sight: 4, speed: 1.45, cooldown: 1.2, cost: C(400), time: 16 * T, food: 1, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.21, worker: true },
  melee: { key: 'melee', domain: 'land', hp: 60, armor: 2, basic: 6, piercing: 3, range: 1, sight: 4, speed: 1.45, cooldown: 1.0, cost: C(450), time: 20 * T, food: 1, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.225 },
  ranged: { key: 'ranged', domain: 'land', hp: 40, armor: 0, basic: 3, piercing: 6, range: 4, sight: 5, speed: 1.45, cooldown: 1.25, cost: C(375, 50), time: 21 * T, food: 1, requires: ['mill'], projectile: 'arrow', hitsAir: true, hitsGround: true, radius: 0.21 },
  cavalry: { key: 'cavalry', domain: 'land', hp: 90, armor: 4, basic: 8, piercing: 4, range: 1, sight: 4, speed: 2.1, cooldown: 1.0, cost: C(600, 100, 40), time: 28 * T, food: 1, requires: ['stables'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.325 },
  siege: { key: 'siege', domain: 'land', hp: 110, armor: 0, basic: 80, piercing: 0, range: 8, minRange: 1, sight: 9, speed: 0.75, cooldown: 4.5, cost: C(700, 300, 60), time: 38 * T, food: 1, requires: ['smith'], projectile: 'boulder', splash: 1.2, hitsAir: false, hitsGround: true, radius: 0.45 },
  caster: { key: 'caster', domain: 'land', hp: 60, armor: 0, basic: 0, piercing: 9, range: 2, sight: 9, speed: 1.3, cooldown: 1.3, cost: C(900, 0, 150), time: 36 * T, food: 1, requires: [], projectile: 'bolt', hitsAir: true, hitsGround: true, radius: 0.21, mana: 255 },
  air: { key: 'air', domain: 'air', hp: 100, armor: 5, basic: 16, piercing: 0, range: 4, sight: 6, speed: 2.3, cooldown: 1.6, cost: C(1800, 0, 250), time: 45 * T, food: 1, requires: [], projectile: 'fire', hitsAir: true, hitsGround: true, radius: 0.65 },
  sapper: { key: 'sapper', domain: 'land', hp: 40, armor: 0, basic: 400, piercing: 0, range: 1, sight: 4, speed: 1.6, cooldown: 1, cost: C(700, 250), time: 25 * T, food: 1, requires: [], projectile: 'none', splash: 1.3, hitsAir: false, hitsGround: true, radius: 0.21, explodes: true },
  scout: { key: 'scout', domain: 'air', hp: 150, armor: 2, basic: 0, piercing: 0, range: 0, sight: 9, speed: 3.0, cooldown: 1, cost: C(500, 100), time: 20 * T, food: 1, requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.6, detector: true },
  troll: { key: 'troll', domain: 'land', hp: 240, armor: 4, basic: 15, piercing: 3, range: 1, sight: 5, speed: 1.2, cooldown: 1.6, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.4, monster: true },
  warg: { key: 'warg', domain: 'land', hp: 75, armor: 1, basic: 7, piercing: 2, range: 1, sight: 6, speed: 2.4, cooldown: 0.9, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.3, monster: true },
  boar: { key: 'boar', domain: 'land', hp: 220, armor: 2, basic: 10, piercing: 2, range: 1, sight: 4, speed: 1.9, cooldown: 1.2, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.3, monster: true },
  wagon: { key: 'wagon', domain: 'land', hp: 160, armor: 4, basic: 0, piercing: 0, range: 0, sight: 3, speed: 1.1, cooldown: 1, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.35 },
  // the Green Warden (Thornwild hero) and the trees she wakes
  warden: { key: 'warden', domain: 'land', hp: 380, armor: 4, basic: 12, piercing: 5, range: 1, sight: 7, speed: 1.55, cooldown: 1.0, cost: C(900, 0, 100), time: 40 * T, food: 1, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.25, mana: 200, hero: true },
  treant: { key: 'treant', domain: 'land', hp: 190, armor: 3, basic: 13, piercing: 3, range: 1, sight: 5, speed: 1.0, cooldown: 1.5, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.35, lifetime: 30 },
  // the Wellwrought's Cistern Golem and their champion, Councillor Ashlar
  golem: { key: 'golem', domain: 'land', hp: 600, armor: 8, basic: 16, piercing: 4, range: 1, sight: 6, speed: 0.8, cooldown: 1.6, cost: C(700, 0, 300), time: 50 * T, food: 3, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.425 },
  // Ashlar starts the game on the field in her command suit and builds like an Ingeneer, only faster; re-woken at the Council Seat
  councillor: { key: 'councillor', domain: 'land', hp: 900, armor: 5, basic: 3, piercing: 5, range: 4, sight: 8, speed: 1.05, cooldown: 1.4, cost: C(1500, 0, 400), time: 40 * T, food: 1, requires: ['castle'], projectile: 'bolt', hitsAir: true, hitsGround: true, radius: 0.25, mana: 200, hero: true, worker: true },
  // the Free Companies' own: the Lairbreaker, Captain Nell, and a camp packed into a wagon
  lairbreaker: { key: 'lairbreaker', domain: 'land', hp: 160, armor: 3, basic: 11, piercing: 4, range: 1, sight: 6, speed: 1.5, cooldown: 1.1, cost: C(850, 0, 50), time: 32 * T, food: 1, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.25, hunter: true },
  captain: { key: 'captain', domain: 'land', hp: 340, armor: 4, basic: 13, piercing: 5, range: 1, sight: 7, speed: 2.1, cooldown: 1.0, cost: C(900, 0, 100), time: 40 * T, food: 1, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.325, mana: 200, hero: true },
  camp: { key: 'camp', domain: 'land', hp: 300, armor: 5, basic: 0, piercing: 0, range: 0, sight: 4, speed: 0.9, cooldown: 1, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.425 },
  // the Rimeswarm's Glacialisk and their champion
  wearer: { key: 'wearer', domain: 'land', hp: 500, armor: 4, basic: 14, piercing: 4, range: 1, sight: 5, speed: 0.85, cooldown: 1.6, cost: C(900), time: 40 * T, food: 2, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.425 },
  // its grasp is its blow: every 5 s it takes a foe whole (150 hp or less) or tears 80 from it (Rime.hit)
  hand: { key: 'hand', domain: 'land', hp: 1400, armor: 4, basic: 1, piercing: 0, range: 1, sight: 6, speed: 0.9, cooldown: 5, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.55 },
  hild: { key: 'hild', domain: 'land', hp: 420, armor: 4, basic: 10, piercing: 6, range: 1, sight: 7, speed: 1.35, cooldown: 1.1, cost: C(900, 0, 60), time: 40 * T, food: 1, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.25, mana: 200, hero: true, spells: ['longwinter', 'spawnlarvae', 'tumour'] },
  // the Lionguard's and the Tuskborn's champions (docs/factions): a mounted commando and a night-fury elder
  lionknight: { key: 'lionknight', domain: 'land', hp: 420, armor: 6, basic: 12, piercing: 4, range: 1, sight: 7, speed: 2.1, cooldown: 1.0, cost: C(900, 0, 100), time: 40 * T, food: 1, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.325, mana: 200, hero: true, spells: ['breach'] },
  oldtusk: { key: 'oldtusk', domain: 'land', hp: 460, armor: 3, basic: 14, piercing: 4, range: 1, sight: 7, speed: 1.4, cooldown: 1.1, cost: C(900, 0, 60), time: 40 * T, food: 1, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.275, mana: 200, hero: true, spells: ['blooddrum'] },
  // the Tuskborn's ultimate: tramples foot soldiers, mends itself, drums the warband on, and panics in fire (Tuskborn.ts)
  tusker: { key: 'tusker', domain: 'land', hp: 1800, armor: 6, basic: 30, piercing: 10, range: 1, sight: 7, speed: 0.87, cooldown: 2.0, cost: C(2400, 0, 400), time: 60 * T, food: 2, requires: ['castle'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.6, hero: true },
  // the Lionguard's ultimate, walking once its site is raised: slow, huge, mends those around it; fords only
  colossus: { key: 'colossus', domain: 'land', hp: 3000, armor: 10, basic: 40, piercing: 10, range: 1, sight: 9, speed: 0.48, cooldown: 2.5, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.8, hero: true },
  borrowed: { key: 'borrowed', domain: 'land', hp: 50, armor: 0, basic: 6, piercing: 2, range: 1, sight: 4, speed: 1.0, cooldown: 1.1, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.21, lifetime: 40 },
  // the Night Elms: an uprooted ancient (its health is its building's) and their ultimate, a mounted archer
  ancient: { key: 'ancient', domain: 'land', hp: 800, armor: 5, basic: 18, piercing: 4, range: 1, sight: 6, speed: 0.6, cooldown: 1.8, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.6, mana: 100, spells: ['eattree'] },
  priestess: { key: 'priestess', domain: 'land', hp: 750, armor: 4, basic: 9, piercing: 7, range: 5, sight: 9, speed: 2.0, cooldown: 1.1, cost: C(2000, 0, 500), time: 60 * T, food: 2, requires: [], projectile: 'arrow', hitsAir: true, hitsGround: true, radius: 0.325, mana: 200, hero: true, spells: ['starfell'] },
  // a Druid of the Clause in bear shape (Elms.shift): never trained, only shifted into once the seat is a Tree of Aches
  bear: { key: 'bear', domain: 'land', hp: 115, armor: 4, basic: 9, piercing: 3, range: 1, sight: 4, speed: 1.25, cooldown: 1.1, cost: C(0), time: 1, food: 1, requires: ['keep'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.3 },
  pedlar: { key: 'pedlar', domain: 'land', hp: 400, armor: 20, basic: 0, piercing: 0, range: 0, sight: 4, speed: 1.3, cooldown: 1, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.375 },
  // the Gnash's harvester: a boar-drawn iron sledge, slow and hard to kill (Gnash.ts)
  hogvester: { key: 'hogvester', domain: 'land', hp: 420, armor: 5, basic: 0, piercing: 0, range: 0, sight: 5, speed: 0.95, cooldown: 1, cost: C(700), time: 28 * T, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.4 },
  longbow: { key: 'longbow', domain: 'land', hp: 45, armor: 0, basic: 2, piercing: 7, range: 6, sight: 8, speed: 1.4, cooldown: 1.4, cost: C(450, 50), time: 24 * T, food: 1, requires: [], projectile: 'arrow', hitsAir: true, hitsGround: true, radius: 0.21 },
  // the Gnash's close assault: a short gout of burning Bitterium over everyone packed round its target (Combat.launch)
  tankard: { key: 'tankard', domain: 'land', hp: 260, armor: 4, basic: 16, piercing: 4, range: 2, sight: 6, speed: 1.1, cooldown: 1.5, cost: C(850, 0, 60), time: 34 * T, food: 2, requires: ['keep'], projectile: 'fire', splash: 1, hitsAir: false, hitsGround: true, radius: 0.425 },
  // the Company of Zeroes' gun team: a quick volley that keeps heads down (Company.ts)
  ribald: { key: 'ribald', domain: 'land', hp: 40, armor: 0, basic: 2, piercing: 3, range: 6, sight: 7, speed: 1.2, cooldown: 0.6, cost: C(650), time: 26 * T, food: 1, requires: ['mill'], projectile: 'arrow', hitsAir: false, hitsGround: true, radius: 0.21, suppresses: true },
  // the Shearman (Company of Heroes' Sherman): a plank-armoured war wagon with a swivel gun, numbers provisional
  shearman: { key: 'shearman', domain: 'land', hp: 360, armor: 6, basic: 12, piercing: 4, range: 5, sight: 7, speed: 1.0, cooldown: 2.0, cost: C(1300, 0, 100), time: 40 * T, food: 3, requires: ['workshop', 'keep'], projectile: 'cannon', splash: 0.5, hitsAir: false, hitsGround: true, radius: 0.475 },
  critter: { key: 'critter', domain: 'land', hp: 5, armor: 0, basic: 0, piercing: 0, range: 0, sight: 2, speed: 0.6, cooldown: 1, cost: C(0), time: 1, food: 0, requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.225 },
});

// buildings are all Fortified; a tower's weapon names its damage kind (Pierce unless said)
const W = (basic: number, piercing: number, range: number, cooldown: number, projectile: ProjectileKind, hitsAir: boolean, splash?: number, kind: DamageKind = 'pierce') => ({ basic, piercing, range, cooldown, projectile, hitsAir, splash, kind });

export const BUILDINGS: Record<BuildingKey, BuildingDef> = {
  hall: { key: 'hall', size: 4, seat: true, tax: 8, hp: 1200, armor: 20, cost: C(1200, 800), time: 70 * T, sight: 10, food: 4, requires: [], trains: ['worker'], upgradesTo: ['keep'], placement: 'land', tier: 1, buildable: true },
  keep: { key: 'keep', size: 4, seat: true, tax: 8, hp: 1400, armor: 20, cost: C(2000, 1000, 200), time: 80 * T, sight: 11, food: 4, requires: ['barracks'], trains: ['worker'], upgradesTo: ['castle'], placement: 'land', tier: 2, buildable: false },
  castle: { key: 'castle', size: 4, seat: true, tax: 8, hp: 1600, armor: 20, cost: C(2500, 1200, 500), time: 100 * T, sight: 12, food: 4, requires: ['stables', 'smith', 'mill'], trains: ['worker'], placement: 'land', tier: 3, buildable: false },
  farm: { key: 'farm', size: 2, hp: 400, armor: 20, cost: C(500, 250), time: 25 * T, sight: 3, food: 4, requires: [], placement: 'land', buildable: true },
  barracks: { key: 'barracks', size: 3, hp: 800, armor: 20, cost: C(700, 450), time: 40 * T, sight: 3, requires: [], trains: ['melee', 'ranged', 'cavalry', 'siege'], placement: 'land', buildable: true },
  mill: { key: 'mill', size: 3, hp: 600, armor: 20, cost: C(600, 450), time: 35 * T, sight: 3, requires: [], researches: ['ranged1', 'ranged2', 'ranger'], placement: 'land', buildable: true },
  smith: { key: 'smith', size: 3, hp: 775, armor: 20, cost: C(800, 450), time: 40 * T, sight: 3, requires: [], researches: ['melee1', 'melee2', 'armor1', 'armor2', 'siege1', 'siege2'], placement: 'land', buildable: true },
  stables: { key: 'stables', size: 3, hp: 500, armor: 20, cost: C(1000, 300), time: 40 * T, sight: 3, requires: ['keep'], placement: 'land', buildable: true },
  arcane: { key: 'arcane', size: 3, hp: 500, armor: 20, cost: C(1000, 200), time: 45 * T, sight: 3, requires: ['castle'], trains: ['caster'], researches: ['spell2', 'spell3'], placement: 'land', buildable: true },
  aviary: { key: 'aviary', size: 3, hp: 500, armor: 20, cost: C(1000, 400), time: 45 * T, sight: 3, requires: ['castle'], trains: ['air'], placement: 'land', buildable: true },
  tower: { key: 'tower', size: 2, hp: 100, armor: 20, cost: C(550, 200), time: 25 * T, sight: 9, requires: [], upgradesTo: ['guardtower', 'cannontower'], placement: 'land', buildable: true },
  guardtower: { key: 'guardtower', size: 2, hp: 130, armor: 20, cost: C(500, 150), time: 25 * T, sight: 9, requires: ['mill'], placement: 'land', buildable: false, weapon: W(4, 12, 6, 1.0, 'arrow', true) },
  cannontower: { key: 'cannontower', size: 2, hp: 160, armor: 20, cost: C(1000, 300), time: 30 * T, sight: 9, requires: ['smith'], placement: 'land', buildable: false, weapon: W(50, 0, 7, 4.0, 'cannon', false, 0.8, 'siege') },
  wall: { key: 'wall', size: 1, hp: 60, armor: 20, cost: C(100, 10), time: 6 * T, sight: 1, requires: ['barracks'], placement: 'land', buildable: true },
  workshop: { key: 'workshop', size: 3, hp: 500, armor: 20, cost: C(1000, 400), time: 40 * T, sight: 3, requires: ['keep'], trains: ['scout', 'sapper'], placement: 'land', buildable: true },
  chapel: { key: 'chapel', size: 3, hp: 700, armor: 20, cost: C(900, 500), time: 45 * T, sight: 3, requires: ['castle'], researches: ['paladin'], placement: 'land', buildable: true },
  goldmine: { key: 'goldmine', size: 3, hp: 25500, armor: 20, cost: C(0), time: 1, sight: 1, requires: [], placement: 'land', buildable: false },
  refinery: { key: 'refinery', size: 3, hp: 900, armor: 20, cost: C(1400), time: 40 * T, sight: 4, requires: [], trains: ['hogvester'], researches: ['bitterblood'], placement: 'land', buildable: false },
  mineworks: { key: 'mineworks', size: 3, hp: 900, armor: 20, cost: C(700), time: 30, sight: 4, requires: [], placement: 'mine', buildable: true, yields: { gold: 7 }, crew: 4, crewYield: { gold: 4 } },
  leywell: { key: 'leywell', size: 2, hp: 500, armor: 20, cost: C(500), time: 25, sight: 3, requires: [], placement: 'ley', buildable: true, yields: { oil: 0.6 }, crew: 2, crewYield: { oil: 0.4 } },
  leystone: { key: 'leystone', size: 2, hp: 1, armor: 0, cost: C(0), time: 1, sight: 1, requires: [], placement: 'ley', buildable: false },
  crate: { key: 'crate', size: 1, hp: 1, armor: 0, cost: C(0), time: 1, sight: 1, requires: [], placement: 'land', buildable: false, pickup: 'crate' },
  relic: { key: 'relic', size: 1, hp: 1, armor: 0, cost: C(0), time: 1, sight: 2, requires: [], placement: 'land', buildable: false, pickup: 'relic' },
  bridge: { key: 'bridge', size: 1, hp: 600, armor: 10, cost: C(1200), time: 1, sight: 1, requires: [], placement: 'land', buildable: false },
  lair: { key: 'lair', size: 3, hp: 1400, armor: 10, cost: C(0), time: 1, sight: 7, requires: [], placement: 'land', buildable: false, monster: true },
  thicket: { key: 'thicket', size: 1, hp: 90, armor: 6, cost: C(0), time: 1, sight: 1, requires: [], placement: 'land', buildable: false },
  // (veiled once the AIs bring a detector against it: without one, none can play against a hidden tumour; ai-design lands the two together)
  tumour: { key: 'tumour', size: 1, hp: 80, armor: 6, cost: C(0), time: 1, sight: 4, requires: [], placement: 'land', buildable: false },
  conduit: { key: 'conduit', size: 1, hp: 170, armor: 10, cost: C(150), time: 10 * T, sight: 9, requires: [], placement: 'land', buildable: true },
  wardstone: { key: 'wardstone', size: 2, hp: 300, armor: 20, cost: C(600, 0, 50), time: 30 * T, sight: 5, requires: ['barracks'], placement: 'land', buildable: true },
  // (hp 4286 is 3000 after the pacing pass; the site stays at a quarter of it until it rises)
  fortress: { key: 'fortress', size: 4, hp: 2400, armor: 20, cost: C(1400, 300), time: 75 * T, sight: 10, requires: ['keep'], trains: ['longbow'], placement: 'land', buildable: true, weapon: W(4, 10, 7, 1.2, 'arrow', true) },
  wonder: { key: 'wonder', size: 4, hp: 3000, armor: 20, cost: C(4000, 0, 1000), time: 240, sight: 8, requires: ['castle'], placement: 'land', buildable: true },
  colossus: { key: 'colossus', size: 3, hp: 4286, armor: 20, cost: C(3000, 0, 600), time: 180, sight: 6, requires: ['castle', 'chapel'], placement: 'land', buildable: true },
  village: { key: 'village', size: 3, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 5, food: 6, requires: [], placement: 'land', buildable: false, capturable: true },
  pumphouse: { key: 'pumphouse', size: 2, hp: 800, armor: 20, cost: C(0), time: 1, sight: 4, requires: [], placement: 'land', buildable: false, capturable: true, yields: { oil: 0.4 } },
  watchfire: { key: 'watchfire', size: 2, hp: 800, armor: 20, cost: C(0), time: 1, sight: 14, requires: [], placement: 'land', buildable: false, capturable: true },
  mendinghouse: { key: 'mendinghouse', size: 2, hp: 800, armor: 20, cost: C(0), time: 1, sight: 4, requires: [], placement: 'land', buildable: false, capturable: true },
  derrick: { key: 'derrick', size: 2, hp: 800, armor: 20, cost: C(0), time: 1, sight: 4, requires: [], placement: 'land', buildable: false, capturable: true, yields: { gold: 4 } },
  infirmary: { key: 'infirmary', size: 2, hp: 800, armor: 20, cost: C(0), time: 1, sight: 4, requires: [], placement: 'land', buildable: false, capturable: true },
  watchstone: { key: 'watchstone', size: 1, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  rocks: { key: 'rocks', size: 4, hp: 2000, armor: 10, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false, breakable: true },
  shrine: { key: 'shrine', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  spring: { key: 'spring', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  pool: { key: 'pool', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  wallow: { key: 'wallow', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  wreck: { key: 'wreck', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  door: { key: 'door', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  post: { key: 'post', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
  muster: { key: 'muster', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 4, requires: [], placement: 'land', buildable: false, capturable: true },
  altar: { key: 'altar', size: 2, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 0, requires: [], placement: 'land', buildable: false },
};

/** The Wellwright ruins by the kind the map gives them (GameMap.ruins), and what the Mending House does. */
export const RUINS: BuildingKey[] = ['pumphouse', 'watchfire', 'mendinghouse'];
/** The same by kind on a map dressed for its tech buildings (`GameMap.tech`): the Infirmary mends as the Mending House does. */
export const TECH: BuildingKey[] = ['derrick', 'watchfire', 'infirmary'];
export const MENDING = { reach: 5, hp: 2 };

// Pacing (20-35 minute games): a winning army finishes a base quickly and nobody marches forever.
for (const b of Object.values(BUILDINGS)) if (!['goldmine', 'lair', 'village', 'bridge', 'crate', 'relic', 'leystone', 'thicket', 'pumphouse', 'watchfire', 'mendinghouse', 'derrick', 'infirmary', 'watchstone', 'rocks', 'shrine', 'spring', 'pool', 'wallow', 'wreck', 'door', 'post', 'muster', 'altar'].includes(b.key)) b.hp = Math.round(b.hp * 0.7);
/** The pacing pass on a unit's stats (also applied to each people's overrides, see `unitDef`). */
function paceUnit<U extends Partial<UnitDef>>(u: U): U {
  if (u.speed !== undefined) u.speed *= 1.15;
  // fights resolve faster: the side that wins a battle can finish the job before the next wave forms
  if (u.basic !== undefined) u.basic = Math.round(u.basic * 1.3);
  if (u.piercing !== undefined) u.piercing = Math.round(u.piercing * 1.3);
  return u;
}
for (const u of Object.values(UNITS)) paceUnit(u);

// Fix up upgrade costs for halls/towers: their cost is the upgrade price.
BUILDINGS.tower.trains = undefined;

// ---------------------------------------------------------------------------
// Per-faction differences. Factions share unit and building keys (so the tech tree, HUD and AI
// stay one system); a faction's own stats, costs and rosters are overrides merged on top.
// Values are written before the pacing pass above (building hp ×0.7; unit speed ×1.15, damage ×1.3),
// which is applied to overridden fields the same way.

type UnitOverride = Partial<Omit<UnitDef, 'key'>>;
type BuildingOverride = Partial<Omit<BuildingDef, 'key'>>;

/** What a Rimeswarm Maw hatches from its larvae (the Lurcher and the Brineling are morphed instead). */
export const SWARM_HATCH: UnitKey[] = ['worker', 'scout', 'melee', 'ranged', 'siege', 'caster', 'air', 'wearer', 'hild'];

const FACTION_UNITS: Partial<Record<Make, Partial<Record<UnitKey, UnitOverride>>>> = {
  // The Lionguard: sturdier and longer-ranged, but slower; armoured by day (Sun's Watch) (docs/factions/lionguard.md).
  // Costs stay near the shared ones: the AI's tier-up starves on dearer soldiers.
  crown: {
    melee: { hp: 80, speed: 1.3 },
    // Scout Cavalry ride from the Feudal Age
    cavalry: { speed: 1.95, requires: ['feudal'] },
    // the Trebuchet: unpacks before it throws and packs up before it rolls, outranges every tower, and wants the Castle Age
    siege: { speed: 0.65, range: 11, minRange: 3, unlimber: 4, pack: 4, requires: ['keep', 'smith'] },
    // the Empire has no air (decision 17): its towers are its eyes
    scout: { detector: false },
  },
  // The Gnash: quick to raise, heavier boars, frailer bodies (docs/factions/tuskborn.md); the Rocket Shoulder breaks
  // armour, a slow heavy shot from further out (about the shared damage a second, all of it through armour)
  horn: {
    // the Conscript at 330, not 360 (balance round 10: the Company's Triflemen out-shot a 360 line, horn–coin 34–62)
    melee: { hp: 66, armor: 1, time: 18 * T, armourClass: 'light', cost: C(330) },
    ranged: { hp: 45, range: 5, piercing: 10, cooldown: 1.8 },
    cavalry: { hp: 100, armor: 3 },
    siege: { range: 7, splash: 1.6 },
  },
  // The Thornwild: bark-skinned and quick, a little cheaper; a hardier siege beast
  wild: {
    melee: { armor: 3, speed: 1.55, cost: C(400) },
    ranged: { hp: 45, cost: C(315, 50) },
    cavalry: { hp: 100, speed: 2.3, cost: C(550, 100, 40), armourClass: 'mail' },
    // the Whisp can spend itself in a Detonate (Wild.ts)
    worker: { spells: ['detonate'] },
    // the Mountain Gaunt can eat a tree to mend (Wild.ts)
    siege: { hp: 150, armor: 2, basic: 70, range: 7, speed: 0.8, armourClass: 'plate', mana: 100, spells: ['eattree'] },
    caster: { piercing: 7, range: 3 },
    // the Hippogriff: claws for fliers only, quicker and cheaper than a drake, and it waits on the Tree of Grudges
    air: { hp: 90, armor: 2, basic: 14, piercing: 4, range: 1.5, sight: 7, speed: 2.6, cooldown: 1.2, cost: C(900, 0, 100), requires: ['castle'], projectile: 'none', hitsGround: false, radius: 0.5, armourClass: 'light', damageKind: 'blade' },
  },
  // The Wellwrought: very few, very tough stone machines, half the gold and a lot of aether
  // (src/core/Well.ts). Ingeneers are apprentices, not wrought: they take no supply.
  well: {
    worker: { food: 0 },
    melee: { hp: 115, armor: 5, basic: 7, speed: 1.1, cost: C(375, 0, 80), armourClass: 'plate' },
    // the Lobber: mobile artillery, lobbing scalding shells over the line (the recast kept its price and health; its splash
    // is the Council's lever: 0.6 in balance round 9, its top killer of every people)
    ranged: { hp: 70, armor: 2, basic: 3, piercing: 6, range: 6, minRange: 2, cooldown: 2.0, projectile: 'boulder', splash: 0.6, hitsAir: false, cost: C(320, 0, 70), damageKind: 'ley' },
    cavalry: { hp: 110, armor: 1, basic: 4, piercing: 6, range: 3, speed: 2.2, projectile: 'bolt', hitsAir: true, cost: C(340, 0, 90), requires: ['stables'], armourClass: 'mail', damageKind: 'pierce' },
    siege: { hp: 160, armor: 4, basic: 22, piercing: 6, range: 8, minRange: 0, sight: 9, speed: 0.8, cooldown: 1.5, projectile: 'bolt', splash: 0, cost: C(400, 0, 160) },
    caster: { hp: 80, armor: 1, range: 3, cost: C(450, 0, 200) },
    // the Torcher: a bomber, fire on the ground below and nothing for fliers
    air: { hitsAir: false, splash: 1 },
  },
  // The Company of Zeroes: squads bought whole and refilled man by man (Company.ts); they earn chevrons by killing
  // (Companies.ts). A squad's price is the whole squad's; supply is a man's. As in Company of Heroes: infantry
  // come as squads (the Pikeneers the melee squad, the Triflemen a handgun squad), crewed weapons as teams of two
  // or three, mounted men in pairs, and vehicles, flyers and officers alone.
  coin: {
    worker: { speed: 1.6, cost: C(450), squad: 3 },
    melee: { hp: 24, basic: 2, piercing: 3, range: 4.5, cooldown: 1.4, projectile: 'arrow', hitsAir: true, damageKind: 'pierce', cost: C(1000), squad: 5 },
    ranged: { hp: 24, basic: 2, piercing: 6, range: 5, cooldown: 2.2, cost: C(860), pierceArmor: 3, squad: 3 },
    ribald: { squad: 3, hp: 22, piercing: 1, cooldown: 1.1, cost: C(750) },
    cavalry: { hp: 60, armor: 1, basic: 3, piercing: 5, range: 4, speed: 2.5, cooldown: 1.2, projectile: 'arrow', hitsAir: true, cost: C(900, 0, 40), mobileFire: true, armourClass: 'light', damageKind: 'pierce', squad: 2 },
    // (a gun and its crew: two men, each half the old cart's weight and toughness, one barrage between them)
    siege: { hp: 60, basic: 40, speed: 1.3, cost: C(1000, 0, 60), projectile: 'cannon', unlimber: 2, splash: 0.7, squad: 2 },
    // the Hired Drake strafes: its blows keep heads down; the Petardier lights a petard and runs (Company.ts)
    air: { suppresses: true },
    // (a sapper team of two, each with half the old petard)
    sapper: { explodes: false, petard: true, cooldown: 20, basic: 200, squad: 2 },
    // the brood, hired with the Lairbreaker Contract
    troll: { monster: false, cost: C(800), time: 30 * T, food: 2, requires: ['brood'] },
    warg: { monster: false, cost: C(350), time: 16 * T, food: 1, requires: ['brood'] },
  },
  // The Rimebound: slow and patient; their blows chill (Rime.ts). Rimelings come two to a larva.
  // the Rimeswarm (docs/factions/rimebound.md): every unit hatches from a Maw's larvae (Swarm.ts), so each
  // asks for its tech building rather than being trained at it
  rime: {
    worker: { speed: 1.3 },
    // Rimelings hatch two to a larva: the price is the pair's
    melee: { hatch: 2, hp: 25, armor: 1, basic: 3, piercing: 2, speed: 2.3, cooldown: 0.8, radius: 0.21, cost: C(550), requires: ['barracks'], armourClass: 'light' },
    // the Hydrolisk: the longest reach on the ground, and frail
    ranged: { hp: 34, range: 6, sight: 7 },
    // the Lurcher: morphed from a Hydrolisk; strikes only burrowed, a line of spines (Swarm.ts); upgraded as a shooter
    cavalry: { hp: 120, armor: 1, basic: 7, piercing: 7, range: 5, sight: 7, speed: 2.0, cooldown: 2.0, radius: 0.275, cost: C(700, 0, 50), requires: ['stables'], burrowStrike: true, armourClass: 'mail', damageKind: 'pierce' },
    caster: { cost: C(900, 0, 60), requires: ['arcane'] },
    // the Mutelisk: a blow that leaps on to two more foes, a third as hard each time (Swarm.ts)
    air: { requires: ['aviary'], bounces: 2 },
    // the Overlorn: a slow floating sac that carries their supply; only an Oversneer sees the hidden
    // a little cheaper per supply than a farm, since it can be shot down
    scout: { hp: 200, armor: 1, speed: 0.9, sight: 8, food: 0, feeds: 8, detector: false, cost: C(800) },
    // the Brineling: a Rimeling morphed to burst
    sapper: { hp: 35, basic: 120, splash: 1.5, speed: 2.4, cost: C(375), requires: ['barracks'] },
    wearer: { requires: ['keep', 'workshop'], cost: C(900) },
    // the Cold Maw: a crawling mouth that eats buildings (a quarter of its bite against the living)
    siege: { hp: 160, armor: 2, basic: 0, piercing: 26, range: 1, minRange: 0, splash: 0, sight: 5, speed: 0.7, cooldown: 1.0, projectile: 'none', requires: ['workshop'], cost: C(650), armourClass: 'mail', damageKind: 'blade' },
  },
};

const FACTION_BUILDINGS: Partial<Record<Make, Partial<Record<BuildingKey, BuildingOverride>>>> = {
  // The Lionguard build in stone (docs/factions/lionguard.md)
  crown: {
    barracks: { trains: ['melee', 'ranged', 'cavalry', 'siege'] },
    chapel: { trains: undefined },
    // the Town Sentry: it shoots, more for every Villein rung inside it (crew), and the Feudal Age is learned there
    hall: { trains: ['worker', 'lionknight'], researches: ['feudal', 'gloom'], crew: 10, weapon: W(3, 6, 6, 2.0, 'arrow', true) },
    keep: { trains: ['worker', 'lionknight'], researches: ['gloom'], crew: 10, weapon: W(3, 6, 6, 2.0, 'arrow', true), requires: ['barracks', 'feudal'] },
    castle: { trains: ['worker', 'lionknight'], researches: ['gloom'], crew: 10, weapon: W(3, 6, 6, 2.0, 'arrow', true) },
    mill: { requires: ['feudal'] },
    // the Monastery comes with the Castle Age, and teaches its Monks Shepherding (they mend without it)
    arcane: { requires: ['keep'], researches: ['spell3'] },
    // no air (the Watch Tower watches the sky): the Siege Workshop makes Powder Sappers only, and there is no Eyrie
    workshop: { trains: ['sapper'] },
    aviary: { trains: undefined, buildable: false },
    // a House feeds five
    farm: { food: 5 },
    smith: { requires: ['feudal'] },
    // the Watch, Guard and Bombard towers see what hides: the Empire's detectors
    tower: { requires: ['feudal'], detector: true },
    guardtower: { detector: true },
    cannontower: { detector: true },
    wall: { hp: 90 },
    // the Mining Camp is a drop site beside a vein, not a works on it: Villeins carry the gold to it (Carry.ts)
    mineworks: { size: 2, placement: 'land', cost: C(300), time: 20, yields: undefined, crew: undefined, crewYield: undefined },
  },
  // The Brotherhood of the Gnash (Gnash.ts): the Construction Yurt builds everything from its sidebar, Power Drums feed the
  // defences, a Drudge seeds a Bitter Blossom on a vein (no crew, no yield: its gold pours out as crystal) and Hogvesters haul it
  horn: {
    // the Boar Pens raise the Flame Tankard once the Raven Tower (the keep) stands, the Mammoth Tusker once the Temple stands, and
    // open the Altar (the Stealth Boar's oath)
    stables: { trains: ['tankard', 'tusker'] },
    chapel: { requires: ['stables'] },
    hall: { trains: ['worker', 'oldtusk'] },
    keep: { trains: ['worker', 'oldtusk'] },
    castle: { trains: ['worker', 'oldtusk'] },
    mineworks: { cost: C(300), time: 12, hp: 500, yields: undefined, crew: undefined, crewYield: undefined },
    refinery: { size: 3, hp: 900, cost: C(1400), time: 40 * T, sight: 4, requires: [], trains: ['hogvester'], researches: ['bitterblood'], placement: 'land' },
    // the Lookout, the guard post: the Gnash's one detector, off the sidebar whole (the Coil and the Obelisk are bought
    // whole too, so it upgrades to neither), and blind while the drums are short
    tower: { detector: true, upgradesTo: [] },
    // the Tusla Coil and the Obelisk of Night go up whole from the sidebar, and draw power
    cannontower: { cost: C(1500, 0, 50), time: 40 * T, requires: ['barracks'], buildable: true, weapon: W(12, 10, 6, 2.2, 'none', false, undefined, 'ley') },
    guardtower: { cost: C(1600, 0, 100), time: 45 * T, sight: 10, requires: ['keep'], buildable: true, weapon: W(60, 20, 8, 3.5, 'bolt', false, undefined, 'ley') },
  },
  wild: {
    hall: { trains: ['worker', 'warden'] },
    keep: { trains: ['worker', 'warden'] },
    castle: { trains: ['worker', 'warden', 'priestess'] },
    // the Ancient of Wynd raises the Night Owl from the Tree of Aches (there is no workshop), the Hippogriff later
    aviary: { trains: ['scout', 'air'], requires: ['keep'] },
    // the Entangled Vein: the Whisps draw from inside it, so it yields more on its own (nobody walks a load). 8, not round
    // 9's 10: once their AI saved for Hauntresses (9ad3aabb) they won 66–69% at 10, and 56% at 8.5
    mineworks: { yields: { gold: 8 } },
    // the Moonwell: more supply than a farm, and a store that mends their own nearby (Elms.ts)
    farm: { food: 6 },
    // the Briar Ward: a living defence that strikes with roots and holds what it hits
    tower: { hp: 260, armor: 12, cost: C(600, 150), time: 30 * T, sight: 8, requires: ['barracks'], upgradesTo: [], weapon: W(5, 4, 5, 2.0, 'none', false, undefined, 'blade') },
  },
  // the Wellwrought: supply from the hall and the wells (no farms); everything else sits on the grid
  well: {
    hall: { food: 6, trains: ['worker'] },
    keep: { food: 6, trains: ['worker'] },
    castle: { food: 6, trains: ['worker', 'councillor'] },
    // the Mass Exactor runs by itself: no crew, and less than a full crew would bring, since it costs no workers
    // (at 23, a full crew's, the Council earned 40–70% more than anyone: balance round, 2026-12-02)
    mineworks: { crew: 0, yields: { gold: 15 }, researches: ['exactor2'] },
    // raised by Ingeneers alone: no chapel to bless it
    colossus: { requires: ['castle'] },
    // a Cistern sees its whole field (GRID.cover), or the field's far half can't be built on (a conduit,
    // sight 9, sees as far as it links)
    leywell: { food: 8, sight: 7 },
    workshop: { trains: ['golem', 'scout', 'sapper'] },
    // the Spillgate: a beam that spends a drop of aether a shot
    tower: { hp: 320, armor: 15, cost: C(450, 0, 50), time: 30 * T, sight: 9, requires: ['barracks'], upgradesTo: [], weapon: W(16, 6, 8, 1.6, 'bolt', true, undefined, 'ley') },
    // the Coping Wall carries power like a conduit
    wall: { hp: 110, cost: C(100) },
  },
  // the Company of Zeroes: the camp packs up and moves (Companies.ts); no works or wells, their income is stakes
  // linked home (Company.ts); a Cook Tent feeds a squad and a half
  coin: {
    hall: { trains: ['worker', 'captain'] },
    keep: { trains: ['worker', 'captain'] },
    castle: { trains: ['worker', 'captain'] },
    farm: { food: 6 },
    barracks: { trains: ['melee', 'ranged', 'ribald', 'cavalry', 'siege', 'lairbreaker', 'warg', 'troll'] },
    // the Powder Store: the Shearman rolls out of it
    workshop: { trains: ['scout', 'sapper', 'shearman'] },
    // the Watch Wagon: an arrow tower from the start, no upgrades
    tower: { hp: 200, armor: 10, cost: C(650), time: 25 * T, sight: 8, requires: ['barracks'], upgradesTo: [], weapon: W(4, 10, 6, 1.2, 'arrow', true) },
    // the Pavise: a big shield a Pikeneer plants for cover (Company.ts)
    wall: { hp: 120, cost: C(75), time: 4 * T, requires: [] },
  },
  rime: {
    // every unit hatches at a Maw (Swarm.ts); the other buildings are tech and train nothing
    // (a Maw is how the swarm takes a vein, its Drains carry to it: Carry.ts; dear as a seat, cheap as a camp it isn't)
    hall: { food: 6, trains: [...SWARM_HATCH], cost: C(1100) },
    // their aether is the Thinning's (spells and deaths), so tiers are paid in gold
    keep: { food: 6, trains: [...SWARM_HATCH], researches: ['burrow'], cost: C(2700) },
    castle: { food: 6, trains: [...SWARM_HATCH], researches: ['burrow'], cost: C(4000) },
    barracks: { trains: undefined },
    stables: { trains: undefined },
    arcane: { trains: undefined },
    // the Mute Spire comes with the Lairmaw, as the spire with the lair
    aviary: { trains: undefined, requires: ['keep'] },
    workshop: { trains: undefined },
    // the Rime Spire: spreads rime and fires a chilling bolt (no upgrades)
    // the Shrunken Colony sees what hides while rooted
    tower: { hp: 300, armor: 15, cost: C(750), time: 30 * T, sight: 9, requires: ['barracks'], upgradesTo: [], weapon: W(6, 8, 6, 1.6, 'bolt', true, undefined, 'ley'), detector: true },
    // the Ice Wall: cheap, and it weeps in a ley storm
    wall: { cost: C(40), time: 4 * T },
  },
};

const unitCache = new Map<string, UnitDef>();
/** A faction's version of a unit. */
export function unitDef(f: Make, k: UnitKey): UnitDef {
  const id = f + k;
  let d = unitCache.get(id);
  if (!d) {
    const o = FACTION_UNITS[f]?.[k];
    d = o ? { ...UNITS[k], ...paceUnit({ ...o }) } : UNITS[k];
    unitCache.set(id, d);
  }
  return d;
}
const buildingCache = new Map<string, BuildingDef>();
/** A faction's version of a building. */
export function buildingDef(f: Make, k: BuildingKey): BuildingDef {
  const id = f + k;
  let d = buildingCache.get(id);
  if (!d) {
    const o = FACTION_BUILDINGS[f]?.[k];
    d = o ? { ...BUILDINGS[k], ...o, ...(o.hp !== undefined ? { hp: Math.round(o.hp * 0.7) } : {}) } : BUILDINGS[k];
    buildingCache.set(id, d);
  }
  return d;
}

/** Forest walkers: Thornwild land units pass through woods (slowed) and hide in them. */
export function walksWoods(f: Make, k: UnitKey) {
  // (an uprooted ancient is the wood, and a druid in bear shape too big for it: they walk the open ground and never hide)
  return f === 'wild' && UNITS[k].domain === 'land' && k !== 'wagon' && k !== 'critter' && k !== 'ancient' && k !== 'bear';
}

/** Structures a worker of this faction can raise (basic, then advanced). */
export const BUILD_MENU: Record<Faction, { basic: BuildingKey[]; advanced: BuildingKey[] }> = {
  // (eight a card at most: the ninth slot is Cancel, and a ninth basic building, the wall, never showed)
  crown: { basic: ['mineworks', 'leywell', 'farm', 'barracks', 'mill', 'smith', 'tower', 'wall'], advanced: ['hall', 'stables', 'arcane', 'workshop', 'chapel', 'fortress', 'wonder'] },
  horn: { basic: ['mineworks', 'farm', 'refinery', 'barracks', 'mill', 'smith', 'leywell', 'tower', 'cannontower'], advanced: ['hall', 'stables', 'arcane', 'aviary', 'workshop', 'chapel', 'guardtower'] },
  // no workshop: the Night Owl comes from the Ancient of Wynd
  wild: { basic: ['mineworks', 'leywell', 'farm', 'barracks', 'mill', 'smith', 'tower'], advanced: ['hall', 'stables', 'arcane', 'aviary', 'chapel', 'wall'] },
  // the Supreme Council: the Ward Generator and the Galvanic Colossus came over from the Lionguard (docs/factions/wellwrought.md)
  well: { basic: ['mineworks', 'leywell', 'conduit', 'barracks', 'mill', 'smith', 'tower', 'wall'], advanced: ['hall', 'stables', 'arcane', 'aviary', 'workshop', 'wardstone', 'colossus'] },
  // no ley wells (the Thinning feeds them) and no chapel
  // no Cairns: Overlorns carry their supply; a Maw is a basic building, as it's their only factory
  rime: { basic: ['hall', 'barracks', 'mill', 'smith', 'tower', 'wall'], advanced: ['stables', 'arcane', 'aviary', 'workshop'] },
  // no works or wells: stakes (Company.ts)
  coin: { basic: ['farm', 'barracks', 'mill', 'smith', 'tower', 'wall'], advanced: ['hall', 'stables', 'arcane', 'aviary', 'workshop'] },
};

/**
 * The Rimeswarm's morphs (Swarm.ts): a unit spins an icy cocoon and comes out as another, for the difference.
 * `seer` turns an Overlorn into an Oversneer (a detector) and keeps its key.
 */
export const MORPHS: Partial<Record<UnitKey, { into: UnitKey; cost: Cost; time: number; requires: (BuildingKey | ResearchKey)[]; seer?: true }>> = {
  melee: { into: 'sapper', cost: C(150), time: 8, requires: ['barracks'] },
  ranged: { into: 'cavalry', cost: C(400, 0, 50), time: 18, requires: ['stables'] },
  scout: { into: 'scout', cost: C(150, 0, 25), time: 12, requires: ['keep'], seer: true },
};

/**
 * The Wellwrought's Refine (docs/factions/wellwrought.md): a Cistern set to refine turns gold into aether at a
 * deliberately poor rate, so gold is never dead and aether stays the scarce thing. Per Cistern, per second.
 */
/** A refining Cistern's gold in and aether out a second: the rate is the price, the size is how much gold it can turn (two Cisterns take a third of a grown economy's gold). */
export const REFINE = { gold: 20, aether: 5 };


/**
 * Veins run dry (Veins.ts, DESIGN-v2 "Veins run dry"). A hall's own vein holds `home` gold: a full works (23 a
 * game second) empties it in about 22 game minutes, 15 real ones at Normal (tempo.ts). Every other vein holds its
 * map richness times `scale`, so a natural (35-45k) holds 27-35k and a rich, guarded one (55-70k) 42-54k: the
 * prizes are out there. `warn` is the gold left when the owner hears the works is running thin (two minutes).
 */
export const VEIN = { home: 30000, scale: 0.77, warn: 2800 };

/** Gloom: what a Villein gains (Lionguard.ts `gloom`, Player.upgraded). */
export const GLOOM = { hp: 15, armor: 1 };

export const RESEARCH: Record<ResearchKey, ResearchDef> = {
  melee1: { key: 'melee1', cost: C(800), time: 40, at: 'smith', requires: [] },
  melee2: { key: 'melee2', cost: C(1800, 0, 250), time: 50, at: 'smith', requires: ['melee1'] },
  armor1: { key: 'armor1', cost: C(300, 300), time: 40, at: 'smith', requires: [] },
  armor2: { key: 'armor2', cost: C(900, 500, 200), time: 50, at: 'smith', requires: ['armor1'] },
  siege1: { key: 'siege1', cost: C(1500), time: 50, at: 'smith', requires: ['keep'] },
  siege2: { key: 'siege2', cost: C(3000, 0, 400), time: 60, at: 'smith', requires: ['siege1', 'castle'] },
  ranged1: { key: 'ranged1', cost: C(300, 300), time: 40, at: 'mill', requires: [] },
  ranged2: { key: 'ranged2', cost: C(900, 500, 200), time: 50, at: 'mill', requires: ['ranged1'] },
  ranger: { key: 'ranger', cost: C(1500), time: 50, at: 'mill', requires: ['keep'] },
  spell2: { key: 'spell2', cost: C(1600, 0, 300), time: 50, at: 'arcane', requires: [] },
  spell3: { key: 'spell3', cost: C(2000, 0, 400), time: 60, at: 'arcane', requires: [] },
  paladin: { key: 'paladin', cost: C(800, 0, 200), time: 60, at: 'chapel', requires: ['stables'] },
  burrow: { key: 'burrow', cost: C(900, 0, 100), time: 50, at: 'keep', requires: ['keep'] },
  // two buildings of the Dim Age before the Feudal; the later Ages are the Town Sentry's tiers, never queued
  feudal: { key: 'feudal', cost: C(800), time: 50, at: 'hall', requires: ['barracks', 'farm'] },
  castleage: { key: 'castleage', cost: C(0), time: 1, at: 'keep', requires: [] },
  imperiousage: { key: 'imperiousage', cost: C(0), time: 1, at: 'castle', requires: [] },
  // one Villein's price
  gloom: { key: 'gloom', cost: C(400), time: 25, at: 'hall', requires: [] },
  // no building researches it: a Free Company earns it by razing a lair (Companies.ts)
  brood: { key: 'brood', cost: C(0), time: 1, at: 'barracks', requires: [] },
  bitterblood: { key: 'bitterblood', cost: C(700), time: 45, at: 'refinery', requires: [] },
  exactor2: { key: 'exactor2', cost: C(800), time: 40, at: 'mineworks', requires: ['keep'], local: true },
};

export const SPELLS: Record<SpellKey, SpellDef> = {
  fireball: { key: 'fireball', mana: 100, range: 8, target: 'ground', radius: 1.5 },
  blizzard: { key: 'blizzard', mana: 125, range: 9, target: 'ground', requires: 'spell2', radius: 2.2 },
  polymorph: { key: 'polymorph', mana: 200, range: 8, target: 'enemy', requires: 'spell3' },
  bloodrage: { key: 'bloodrage', mana: 50, range: 7, target: 'ally', requires: 'spell2', auto: true },
  plague: { key: 'plague', mana: 150, range: 8, target: 'ground', requires: 'spell3', radius: 2.2 },
  heal: { key: 'heal', mana: 40, range: 6, target: 'ally', requires: 'paladin', auto: true },
  runes: { key: 'runes', mana: 75, range: 6, target: 'ground', requires: 'paladin', radius: 1.5 },
  entangle: { key: 'entangle', mana: 70, range: 8, target: 'ground', radius: 1.8 },
  thicket: { key: 'thicket', mana: 80, range: 9, target: 'ground', requires: 'spell2', radius: 1.4 },
  wildgrowth: { key: 'wildgrowth', mana: 110, range: 7, target: 'ground', requires: 'spell3', radius: 2.4 },
  awaken: { key: 'awaken', mana: 100, range: 7, target: 'ground', radius: 4 },
  ward: { key: 'ward', mana: 60, range: 7, target: 'ground', radius: 1.5 },
  siphon: { key: 'siphon', mana: 20, range: 7, target: 'ground', requires: 'spell2', radius: 2 },
  undertow: { key: 'undertow', mana: 110, range: 7, target: 'ground', requires: 'spell3', radius: 2.5 },
  callstorm: { key: 'callstorm', mana: 0, range: 999, target: 'ground' },
  sluice: { key: 'sluice', mana: 60, range: 6, target: 'ground' },
  appraise: { key: 'appraise', mana: 50, range: 8, target: 'enemy' },
  paywounded: { key: 'paywounded', mana: 30, range: 6, target: 'ground', requires: 'spell2', radius: 2 },
  writ: { key: 'writ', mana: 120, range: 6, target: 'enemy', requires: 'spell3' },
  doublepay: { key: 'doublepay', mana: 100, range: 99, target: 'ground', radius: 5 },
  charge: { key: 'charge', mana: 60, range: 6, target: 'enemy' },
  watch: { key: 'watch', mana: 120, range: 99, target: 'ground' },
  last: { key: 'last', mana: 150, range: 99, target: 'ground', radius: 5 },
  stealwarmth: { key: 'stealwarmth', mana: 50, range: 6, target: 'enemy' },
  whiteout: { key: 'whiteout', mana: 90, range: 8, target: 'ground', requires: 'spell2', radius: 3 },
  opensky: { key: 'opensky', mana: 120, range: 8, target: 'ground', requires: 'spell3', radius: 2 },
  longwinter: { key: 'longwinter', mana: 100, range: 3, target: 'ground', radius: 3 },
  spawnlarvae: { key: 'spawnlarvae', mana: 50, range: 3, target: 'ground', radius: 3 },
  tumour: { key: 'tumour', mana: 25, range: 6, target: 'ground' },
  consume: { key: 'consume', mana: 0, range: 2, target: 'ally' },
  breach: { key: 'breach', mana: 60, range: 3, target: 'ground', radius: 1.5 },
  kesksloan: { key: 'kesksloan', mana: 100, range: 8, target: 'ground', radius: 2.5 },
  convert: { key: 'convert', mana: 150, range: 5, target: 'enemy' },
  // the Priestess's channel and the Whisp's burst both centre on the caster, wherever the mark is put
  starfell: { key: 'starfell', mana: 150, range: 99, target: 'ground', radius: 7 },
  detonate: { key: 'detonate', mana: 0, range: 99, target: 'ground', radius: 2 },
  eattree: { key: 'eattree', mana: 60, range: 2, target: 'ground', radius: 1.5 },
  blooddrum: { key: 'blooddrum', mana: 100, range: 4, target: 'ground', radius: 4 },
};

/** Spells cavalry learn from the chapel research. */
/** The rider upgrade learned at a Chapel, and the spell it brings: only the peoples who raise one. */
export const RIDER_SPELL: Partial<Record<Faction, SpellKey>> = { crown: 'heal', horn: 'runes', wild: 'entangle' };
export const PALADIN_NAMES: Partial<Record<Faction, string>> = { crown: 'Paladin', horn: 'Stealth Boar', wild: 'Wild Hunter' };

export const FACTION_SPELLS: Record<Faction, SpellKey[]> = {
  // the Monk: the Hymn of Turning, Sun's Mercy once the Paladin Order is known, and Shepherding
  crown: ['convert', 'heal', 'polymorph'],
  horn: ['kesksloan', 'bloodrage', 'plague'],
  wild: ['entangle', 'thicket', 'wildgrowth'],
  well: ['ward', 'siphon', 'undertow'],
  rime: ['stealwarmth', 'whiteout', 'opensky'],
  coin: ['appraise', 'paywounded', 'writ'],
};

/** What each side opens a match with: gold, and aether (the `oil` slot). */
export const START = { gold: 2000, oil: 100 };
/** The match setup's Purse (GameOptions.purse): the opening purse as a share of START. */
export const PURSES = { low: { name: 'Low', x: 0.5 }, default: { name: 'Default', x: 1 }, high: { name: 'High', x: 3 } } as const;
export type Purse = keyof typeof PURSES;
export const PURSE_KEYS = Object.keys(PURSES) as Purse[];

// ---------------------------------------------------------------------------
// Names & flavour

export const FACTIONS: Record<Faction, { name: string; short: string; color: number; accent: number; voice: { pitch: number; rate: number } }> = {
  crown: { name: 'The Empire of Ages', short: 'Empire', color: 0x2f62d8, accent: 0xe8c560, voice: { pitch: 1.0, rate: 1.0 } },
  horn: { name: 'The Brotherhood of the Gnash', short: 'Gnash', color: 0xc22424, accent: 0xd9a35e, voice: { pitch: 0.3, rate: 0.85 } },
  wild: { name: 'The Night Elms', short: 'Night Elms', color: 0x3f7a3a, accent: 0xa8c070, voice: { pitch: 1.25, rate: 0.9 } },
  well: { name: 'The Supreme Council', short: 'Council', color: 0x2f9c8f, accent: 0xd8d0b8, voice: { pitch: 0.8, rate: 0.95 } },
  rime: { name: 'The Rimeswarm', short: 'Rimeswarm', color: 0x8f8ac8, accent: 0xe6f0f5, voice: { pitch: 0.7, rate: 0.75 } },
  coin: { name: 'The Company of Zeroes', short: 'Company', color: 0xc8802a, accent: 0x6a4a2a, voice: { pitch: 1.1, rate: 1.1 } },
};

export const UNIT_NAMES: Record<Faction, Record<UnitKey, string>> = {
  crown: { worker: 'Villein', melee: 'Militia', ranged: 'Archer', cavalry: 'Scout Cavalry', siege: 'Trebuchet', caster: 'Monk', air: 'Skyhawk Rider', sapper: 'Powder Sapper', scout: 'Ornithopter', critter: 'Sheep', wagon: 'Tribute Wagon', troll: 'Hill Troll', warg: 'Warg', boar: 'Wild Boar', warden: 'Green Warden', treant: 'Woken Oak', lairbreaker: 'Lairbreaker', captain: 'Captain Nell Fourteen-Shares', camp: 'Camp Wagon', wearer: 'Glacialisk', hild: 'Hild, Queen of Shards', lionknight: 'Dame Isolde, the Maid of Wendmere', oldtusk: 'The Old Tusk', tusker: 'Great Tusker', colossus: 'Galvanic Colossus', borrowed: 'Borrowed Dead', ancient: 'Uprooted Ancient', priestess: 'Priestess of the Gloam', bear: 'Bear of the Clause', hand: "The Overmaw's Hand", pedlar: "Pedlar's Wagon", golem: 'Fat Golem', councillor: 'Supreme Councillor Ashlar', hogvester: 'Hogvester', ribald: 'Ribald Gun Team', shearman: 'Shearman', longbow: 'Longbowman', tankard: 'Flame Tankard' },
  horn: { worker: 'Drudge', melee: 'Conscript', ranged: 'Rocket Shoulder', cavalry: 'Tusk Rider', siege: 'Hogtillery', caster: 'Blackened Hand', air: 'Porca', sapper: 'Sabotusk', scout: 'Recon Bladder', critter: 'Sheep', wagon: 'Tribute Cart', troll: 'Hill Troll', warg: 'Warg', boar: 'Wild Boar', warden: 'Green Warden', treant: 'Woken Oak', lairbreaker: 'Lairbreaker', captain: 'Captain Nell Fourteen-Shares', camp: 'Mobile Construction Yak', wearer: 'Glacialisk', hild: 'Hild, Queen of Shards', lionknight: 'Dame Isolde, the Maid of Wendmere', oldtusk: 'The Prophet Ruk', tusker: 'Mammoth Tusker', colossus: 'Galvanic Colossus', borrowed: 'Borrowed Dead', ancient: 'Uprooted Ancient', priestess: 'Priestess of the Gloam', bear: 'Bear of the Clause', hand: "The Overmaw's Hand", pedlar: "Pedlar's Wagon", golem: 'Fat Golem', councillor: 'Supreme Councillor Ashlar', hogvester: 'Hogvester', ribald: 'Ribald Gun Team', shearman: 'Shearman', longbow: 'Longbowman', tankard: 'Flame Tankard' },
  wild: { worker: 'Whisp', melee: 'Druid of the Clause', ranged: 'Sentinel', cavalry: 'Hauntress', siege: 'Mountain Gaunt', caster: 'Druid of the Talion', air: 'Hippogriff', sapper: 'Sapper', scout: 'Night Owl', critter: 'Sheep', wagon: 'Tribute Wagon', troll: 'Hill Troll', warg: 'Warg', boar: 'Wild Boar', warden: 'Green Warden', treant: 'Woken Oak', lairbreaker: 'Lairbreaker', captain: 'Captain Nell Fourteen-Shares', camp: 'Camp Wagon', wearer: 'Glacialisk', hild: 'Hild, Queen of Shards', lionknight: 'Dame Isolde, the Maid of Wendmere', oldtusk: 'The Old Tusk', tusker: 'Great Tusker', colossus: 'Galvanic Colossus', borrowed: 'Borrowed Dead', ancient: 'Uprooted Ancient', priestess: 'Priestess of the Gloam', bear: 'Bear of the Clause', hand: "The Overmaw's Hand", pedlar: "Pedlar's Wagon", golem: 'Fat Golem', councillor: 'Supreme Councillor Ashlar', hogvester: 'Hogvester', ribald: 'Ribald Gun Team', shearman: 'Shearman', longbow: 'Longbowman', tankard: 'Flame Tankard' },
  well: { worker: 'Ingeneer', melee: 'Mech Mason', ranged: 'Lobber', cavalry: 'Mangoose', siege: 'Parcival', caster: 'Parishield', air: 'Torcher', sapper: 'Fire Beadle', scout: 'Humming Kite', critter: 'Sheep', wagon: 'Tribute Wagon', troll: 'Hill Troll', warg: 'Warg', boar: 'Wild Boar', warden: 'Green Warden', treant: 'Woken Oak', lairbreaker: 'Lairbreaker', captain: 'Captain Nell Fourteen-Shares', camp: 'Camp Wagon', wearer: 'Glacialisk', hild: 'Hild, Queen of Shards', lionknight: 'Dame Isolde, the Maid of Wendmere', oldtusk: 'The Old Tusk', tusker: 'Great Tusker', colossus: 'Galvanic Colossus', borrowed: 'Borrowed Dead', ancient: 'Uprooted Ancient', priestess: 'Priestess of the Gloam', bear: 'Bear of the Clause', hand: "The Overmaw's Hand", pedlar: "Pedlar's Wagon", golem: 'Fat Golem', councillor: 'Supreme Councillor Ashlar', hogvester: 'Hogvester', ribald: 'Ribald Gun Team', shearman: 'Shearman', longbow: 'Longbowman', tankard: 'Flame Tankard' },
  rime: { worker: 'Drain', melee: 'Rimeling', ranged: 'Hydrolisk', cavalry: 'Lurcher', siege: 'Cold Maw', caster: 'Defroster', air: 'Mutelisk', sapper: 'Brineling', scout: 'Overlorn', critter: 'Sheep', wagon: 'Tribute Wagon', troll: 'Hill Troll', warg: 'Warg', boar: 'Wild Boar', warden: 'Green Warden', treant: 'Woken Oak', lairbreaker: 'Lairbreaker', captain: 'Captain Nell Fourteen-Shares', camp: 'Camp Wagon', wearer: 'Glacialisk', hild: 'Hild, Queen of Shards', lionknight: 'Dame Isolde, the Maid of Wendmere', oldtusk: 'The Old Tusk', tusker: 'Great Tusker', colossus: 'Galvanic Colossus', borrowed: 'Borrowed Dead', ancient: 'Uprooted Ancient', priestess: 'Priestess of the Gloam', bear: 'Bear of the Clause', hand: "The Overmaw's Hand", pedlar: "Pedlar's Wagon", golem: 'Fat Golem', councillor: 'Supreme Councillor Ashlar', hogvester: 'Hogvester', ribald: 'Ribald Gun Team', shearman: 'Shearman', longbow: 'Longbowman', tankard: 'Flame Tankard' },
  coin: { worker: 'Pikeneers', melee: 'Triflemen', ranged: 'Arbalest Team', cavalry: 'Outrider', siege: 'Powder Cart', caster: 'Tallyman', air: 'Hired Drake', sapper: 'Petardier', scout: 'Spyglass Balloon', critter: 'Sheep', wagon: 'Tribute Wagon', troll: 'Hill Troll', warg: 'Warg', boar: 'Wild Boar', warden: 'Green Warden', treant: 'Woken Oak', lairbreaker: 'Lairbreaker', captain: 'Captain Nell Fourteen-Shares', camp: 'Camp Wagon', wearer: 'Glacialisk', hild: 'Hild, Queen of Shards', lionknight: 'Dame Isolde, the Maid of Wendmere', oldtusk: 'The Old Tusk', tusker: 'Great Tusker', colossus: 'Galvanic Colossus', borrowed: 'Borrowed Dead', ancient: 'Uprooted Ancient', priestess: 'Priestess of the Gloam', bear: 'Bear of the Clause', hand: "The Overmaw's Hand", pedlar: "Pedlar's Wagon", golem: 'Fat Golem', councillor: 'Supreme Councillor Ashlar', hogvester: 'Hogvester', ribald: 'Ribald Gun Team', shearman: 'Shearman', longbow: 'Longbowman', tankard: 'Flame Tankard' },
};

/** A wall's name before the Feudal Age, where its people raise timber first (the Empire's palisade). */
export const PALISADE_NAMES: Partial<Record<Faction, string>> = { crown: 'Palisade Wall' };
export const RANGER_NAMES: Record<Faction, string> = { crown: 'Crossbowman', horn: 'Rocket Spotter', wild: 'Glade Stalker', well: 'Long Lobber', rime: 'Spined Hydrolisk', coin: 'Arbalest Team' };

/** Is this building a seat of power (hall, keep, castle)? */
export const isSeat = (k: BuildingKey) => !!BUILDINGS[k].seat;
/** Gold a tribute wagon carries from a village to its lord's hall. */
export const TRIBUTE = 400;
/** The share of shots fired up onto higher ground that miss (fliers aim true and are never uphill). */
export const UPHILL_MISS = 0.25;

export const BUILDING_NAMES: Record<Faction, Record<BuildingKey, string>> = {
  crown: { hall: 'Town Sentry', keep: 'Castle-Age Town Sentry', castle: 'Imperious Town Sentry', wall: 'Stone Wall', workshop: 'Siege Workshop', chapel: 'Chapel', farm: 'House', barracks: 'Barracks', mill: 'Archery Range', smith: 'Blacksmith', stables: 'Stables', arcane: 'Monastery', aviary: 'Eyrie', tower: 'Watch Tower', guardtower: 'Guard Tower', cannontower: 'Bombard Tower', goldmine: 'Gold Vein', mineworks: 'Mining Camp', leywell: 'Ley Well', leystone: 'Ley Stones', village: 'Village', crate: 'Strongbox', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge', thicket: 'Thicket', tumour: 'Rime Tumour', wonder: 'Wonder', pumphouse: 'Pumphouse', watchfire: 'Old Watchfire', mendinghouse: 'Mending House', derrick: 'Tar Derrick', infirmary: 'Field Infirmary', watchstone: 'Watching Stone', rocks: 'Rockfall', shrine: 'Relic Shrine', spring: 'Mending Spring', pool: 'Still Pool', wallow: 'Boar Wallow', wreck: 'Old Wreck', door: 'Fold Door', post: 'Hireling Post', muster: 'Muster Stone', altar: 'Wayside Altar', conduit: 'Conduit', wardstone: 'Wardstone', colossus: 'Galvanic Colossus', refinery: 'Bitterium Refinery', fortress: 'Castle' },
  horn: { hall: 'Construction Yurt', keep: 'Raven Tower', castle: 'Temple of Gnash', wall: 'Palisade', workshop: 'Alchemist Den', chapel: 'Altar of Blood', farm: 'Power Drum', barracks: 'Hand of Gnash', mill: 'Rocket Pit', smith: 'Bloodforge', stables: 'Boar Pens', arcane: 'Shrine of the Hand', aviary: 'Hellipad', tower: 'Lookout', guardtower: 'Obelisk of Night', cannontower: 'Tusla Coil', goldmine: 'Gold Vein', mineworks: 'Bitter Blossom', leywell: 'Spirit Well', leystone: 'Ley Stones', village: 'Village', crate: 'Strongbox', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge', thicket: 'Thicket', tumour: 'Rime Tumour', wonder: 'Wonder', pumphouse: 'Pumphouse', watchfire: 'Old Watchfire', mendinghouse: 'Mending House', derrick: 'Tar Derrick', infirmary: 'Field Infirmary', watchstone: 'Watching Stone', rocks: 'Rockfall', shrine: 'Relic Shrine', spring: 'Mending Spring', pool: 'Still Pool', wallow: 'Boar Wallow', wreck: 'Old Wreck', door: 'Fold Door', post: 'Hireling Post', muster: 'Muster Stone', altar: 'Wayside Altar', conduit: 'Conduit', wardstone: 'Wardstone', colossus: 'Galvanic Colossus', refinery: 'Bitterium Refinery', fortress: 'Castle' },
  wild: { hall: 'Tree of Strife', keep: 'Tree of Aches', castle: 'Tree of Grudges', wall: 'Bramble Hedge', workshop: 'Workshop', chapel: 'Altar of Elderly', farm: 'Moonwell', barracks: 'Ancient of Woes', mill: "Bowyer's Glade", smith: "Haunter's Hall", stables: 'Nightsabre Den', arcane: 'Ancient of Lure', aviary: 'Ancient of Wynd', tower: 'Ancient Prosecutor', guardtower: 'Ancient Prosecutor', cannontower: 'Ancient Prosecutor', goldmine: 'Gold Vein', mineworks: 'Entangled Vein', leywell: 'Wellspring', leystone: 'Ley Stones', village: 'Village', crate: 'Strongbox', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge', thicket: 'Thicket', tumour: 'Rime Tumour', wonder: 'Wonder', pumphouse: 'Pumphouse', watchfire: 'Old Watchfire', mendinghouse: 'Mending House', derrick: 'Tar Derrick', infirmary: 'Field Infirmary', watchstone: 'Watching Stone', rocks: 'Rockfall', shrine: 'Relic Shrine', spring: 'Mending Spring', pool: 'Still Pool', wallow: 'Boar Wallow', wreck: 'Old Wreck', door: 'Fold Door', post: 'Hireling Post', muster: 'Muster Stone', altar: 'Wayside Altar', conduit: 'Conduit', wardstone: 'Wardstone', colossus: 'Galvanic Colossus', refinery: 'Bitterium Refinery', fortress: 'Castle' },
  well: { hall: 'Wellhouse', keep: 'Wellhouse Mark II', castle: 'Wellhouse Mark III', wall: 'Coping Wall', workshop: 'Golem Pit', chapel: 'Chapel', farm: 'Farm', barracks: 'Wrighting Floor', mill: "Mason's Lodge", smith: 'Bronze Kiln', stables: 'Walker Gantry', arcane: 'Undrunk Cloister', aviary: 'Kite Loft', tower: 'Spillgate', guardtower: 'Spillgate', cannontower: 'Spillgate', goldmine: 'Gold Vein', mineworks: 'Mass Exactor', leywell: 'Cistern', leystone: 'Ley Stones', village: 'Village', crate: 'Strongbox', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge', thicket: 'Thicket', tumour: 'Rime Tumour', wonder: 'Wonder', pumphouse: 'Pumphouse', watchfire: 'Old Watchfire', mendinghouse: 'Mending House', derrick: 'Tar Derrick', infirmary: 'Field Infirmary', watchstone: 'Watching Stone', rocks: 'Rockfall', shrine: 'Relic Shrine', spring: 'Mending Spring', pool: 'Still Pool', wallow: 'Boar Wallow', wreck: 'Old Wreck', door: 'Fold Door', post: 'Hireling Post', muster: 'Muster Stone', altar: 'Wayside Altar', conduit: 'Conduit', wardstone: 'Ward Generator', colossus: 'Galvanic Colossus', refinery: 'Bitterium Refinery', fortress: 'Castle' },
  rime: { hall: 'Hatchmaw', keep: 'Lairmaw', castle: 'Hivemaw', wall: 'Ice Wall', workshop: 'Maw Pit', chapel: 'Chapel', farm: 'Farm', barracks: 'Spawning Floe', mill: 'Hydrolisk Den', smith: 'Devolution Chamber', stables: 'Lurcher Den', arcane: 'Defroster Mound', aviary: 'Mute Spire', tower: 'Shrunken Colony', guardtower: 'Shrunken Colony', cannontower: 'Shrunken Colony', goldmine: 'Gold Vein', mineworks: 'Frost Pit', leywell: 'Ley Well', leystone: 'Ley Stones', village: 'Village', crate: 'Strongbox', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge', thicket: 'Thicket', tumour: 'Rime Tumour', wonder: 'Wonder', pumphouse: 'Pumphouse', watchfire: 'Old Watchfire', mendinghouse: 'Mending House', derrick: 'Tar Derrick', infirmary: 'Field Infirmary', watchstone: 'Watching Stone', rocks: 'Rockfall', shrine: 'Relic Shrine', spring: 'Mending Spring', pool: 'Still Pool', wallow: 'Boar Wallow', wreck: 'Old Wreck', door: 'Fold Door', post: 'Hireling Post', muster: 'Muster Stone', altar: 'Wayside Altar', conduit: 'Conduit', wardstone: 'Wardstone', colossus: 'Galvanic Colossus', refinery: 'Bitterium Refinery', fortress: 'Castle' },
  coin: { hall: 'HQ Camp', keep: 'Fortified Camp', castle: 'Counting House', wall: 'Pavise', workshop: 'Powder Store', chapel: 'Chapel', farm: 'Cook Tent', barracks: 'Muster Post', mill: 'Bolt Yard', smith: "Armourer's Wagon", stables: 'Remount Lines', arcane: 'Tallyhouse', aviary: 'Drake Pens', tower: 'Watch Wagon', guardtower: 'Watch Wagon', cannontower: 'Watch Wagon', goldmine: 'Gold Vein', mineworks: 'Claim', leywell: 'Ley Tap', leystone: 'Ley Stones', village: 'Village', crate: 'Strongbox', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge', thicket: 'Thicket', tumour: 'Rime Tumour', wonder: 'Wonder', pumphouse: 'Pumphouse', watchfire: 'Old Watchfire', mendinghouse: 'Mending House', derrick: 'Tar Derrick', infirmary: 'Field Infirmary', watchstone: 'Watching Stone', rocks: 'Rockfall', shrine: 'Relic Shrine', spring: 'Mending Spring', pool: 'Still Pool', wallow: 'Boar Wallow', wreck: 'Old Wreck', door: 'Fold Door', post: 'Hireling Post', muster: 'Muster Stone', altar: 'Wayside Altar', conduit: 'Conduit', wardstone: 'Wardstone', colossus: 'Galvanic Colossus', refinery: 'Bitterium Refinery', fortress: 'Castle' },
};

export const RESEARCH_NAMES: Record<Faction, Record<ResearchKey, string>> = {
  crown: { brood: 'Hired Brood', burrow: 'Burrow', feudal: 'Feudal Age', castleage: 'Castle Age', imperiousage: 'Imperious Age', gloom: 'Gloom', melee1: 'Tempered Blades', melee2: 'Masterwork Blades', armor1: 'Chain Mail', armor2: 'Plate Armour', ranged1: 'Bodkin Arrows', ranged2: 'Broadhead Arrows', ranger: 'Crossbows', siege1: 'Iron-Shod Stones', siege2: 'Firepots', spell2: "Sun's Mercy", spell3: 'Shepherding', paladin: 'Paladin Order', bitterblood: 'Bitter Blood', exactor2: 'Mark II Exactor' },
  horn: { brood: 'Hired Brood', burrow: 'Burrow', feudal: 'Feudal Age', castleage: 'Castle Age', imperiousage: 'Imperious Age', gloom: 'Gloom', melee1: 'Bloodied Axes', melee2: 'Cleaving Axes', armor1: 'Hide Armour', armor2: 'Bone Plate', ranged1: 'Bitter Powder', ranged2: 'Twice-Packed Rockets', ranger: 'Spotter Training', siege1: 'Heavier Shells', siege2: 'Bitterium Shells', spell2: 'Bloodrage', spell3: "Kesk's Flies", paladin: 'Stealth Boars', bitterblood: 'Bitter Blood', exactor2: 'Mark II Exactor' },
  wild: { brood: 'Hired Brood', burrow: 'Burrow', feudal: 'Feudal Age', castleage: 'Castle Age', imperiousage: 'Imperious Age', gloom: 'Gloom', melee1: 'Thorned Clubs', melee2: 'Ironwood Clubs', armor1: 'Bark Hide', armor2: 'Heartwood Mail', ranged1: 'Thorn Arrows', ranged2: 'Barbed Thorns', ranger: 'Stalker Training', siege1: 'Heavier Stones', siege2: 'Burning Sap', spell2: 'Thicket', spell3: 'Wild Growth', paladin: 'The Wild Hunt', bitterblood: 'Bitter Blood', exactor2: 'Mark II Exactor' },
  well: { brood: 'Hired Brood', burrow: 'Burrow', feudal: 'Feudal Age', castleage: 'Castle Age', imperiousage: 'Imperious Age', gloom: 'Gloom', melee1: 'Bronze Fists', melee2: 'Ashlar Fists', armor1: 'Dressed Stone', armor2: 'Bonded Stone', ranged1: 'Hotter Shells', ranged2: 'Scalding Shells', ranger: 'Long Barrels', siege1: 'Ground Lenses', siege2: 'True Lenses', spell2: 'Siphon', spell3: 'Undertow', paladin: 'Walker Gantry', bitterblood: 'Bitter Blood', exactor2: 'Mark II Exactor' },
  rime: { brood: 'Hired Brood', burrow: 'Burrow', feudal: 'Feudal Age', castleage: 'Castle Age', imperiousage: 'Imperious Age', gloom: 'Gloom', melee1: 'Rimed Claws', melee2: 'Black Ice Claws', armor1: 'Hoarfrost Hides', armor2: 'Glacier Carapace', ranged1: 'Ice-Tipped Spines', ranged2: 'Shard Spines', ranger: 'Frozen Spines', siege1: 'Deeper Maws', siege2: 'Hungering Maws', spell2: 'Whiteout', spell3: 'Open the Sky', paladin: 'Grave Hunt', bitterblood: 'Bitter Blood', exactor2: 'Mark II Exactor' },
  coin: { brood: 'Hired Brood', burrow: 'Burrow', feudal: 'Feudal Age', castleage: 'Castle Age', imperiousage: 'Imperious Age', gloom: 'Gloom', melee1: 'Whetted Steel', melee2: 'Lairbreaker Steel', armor1: 'Patched Mail', armor2: 'Captured Plate', ranged1: 'Steel Bolts', ranged2: 'Bodkin Bolts', ranger: "Bolt-Hunter's Cut", siege1: 'Corned Powder', siege2: 'Double Charges', spell2: 'Pay the Wounded', spell3: 'Writ of Seizure', paladin: 'Paladin Order', bitterblood: 'Bitter Blood', exactor2: 'Mark II Exactor' },
};

export const SPELL_NAMES: Record<SpellKey, string> = {
  fireball: "Ashby's Fire",
  blizzard: 'Frostfall',
  polymorph: 'Shepherding',
  bloodrage: 'Bloodrage',
  plague: "Kesk's Flies",
  heal: "Sun's Mercy",
  runes: 'Rune Trap',
  entangle: 'Entangle',
  thicket: 'Thicket',
  wildgrowth: 'Wild Growth',
  awaken: 'Wake the Wood',
  ward: 'Ward',
  siphon: 'Siphon',
  undertow: 'Undertow',
  callstorm: 'Call the Storm',
  sluice: 'Sluice Lance',
  appraise: 'Appraise',
  paywounded: 'Pay the Wounded',
  writ: 'Writ of Seizure',
  doublepay: 'Double Pay',
  charge: 'Mounted Charge',
  watch: 'Hire Watch',
  last: 'Last Contract',
  stealwarmth: 'Steal Warmth',
  whiteout: 'Whiteout',
  opensky: 'Open the Sky',
  longwinter: 'Long Winter',
  spawnlarvae: 'Spawn Larvae',
  tumour: 'Rime Tumour',
  consume: 'Consume',
  breach: 'Breaching Charge',
  kesksloan: "Kesk's Loan",
  convert: 'Hymn of Turning',
  starfell: 'Starfell',
  detonate: 'Detonate',
  eattree: 'Eat a Tree',
  blooddrum: 'Blood Drum',
};

export const SPELL_DESC: Record<SpellKey, string> = {
  fireball: "The Arcanum's standard fireball, as Provost Ashby wrote it down: it bursts and burns all near it.",
  blizzard: 'Calls down shards of ice over an area.',
  polymorph: 'Turns an enemy into a sheep: the cheapest shape aether can hold.',
  bloodrage: 'Blood offered to the Red Mother comes back hot: an ally deals double damage and moves faster for a time.',
  plague: 'Kesk sends his flies: a stinging cloud that wounds all within it.',
  heal: 'Restores 40 health to an ally and 25 to up to four wounded allies beside it.',
  runes: 'Lays hidden runes that burst beneath enemies.',
  entangle: 'Roots burst from the ground and hold every foe in the area for four seconds.',
  thicket: 'Grows a wall of thorns that blocks a path or a bridge for half a minute.',
  wildgrowth: 'Green light mends every ally in the area over six seconds.',
  awaken: 'The trees around the target wake and fight for thirty seconds.',
  ward: 'A skin of bound aether over every ally in the area: it soaks the next 60 damage each.',
  siphon: "Draws up to 50 aether from every foe caster in the area into the Parishield's own store.",
  undertow: 'A pull like a sluice opening: every foe in the area is dragged to its centre.',
  callstorm: 'Ashlar opens the old valves: the next ley storm breaks in twenty seconds. Once every eight minutes.',
  sluice: 'A two-tile jet of raw ley, five tiles long: 400 to everything on the ground in it, friend or foe. Twenty seconds to build pressure again.',
  appraise: 'The tallyman puts a price on a foe: for 15 seconds it takes a quarter more damage and its bounty pays double.',
  paywounded: 'Spends 150 gold to mend every ally within two tiles by 50.',
  writ: 'Seizes an enemy building under 30% health, unless it is a seat of power. It is yours now; the paperwork says so.',
  doublepay: 'For a while (longer with each rank), allies within five tiles of the captain attack 30% faster and earn double bounty.',
  charge: 'The captain rides down a foe up to six tiles off and stuns it.',
  watch: "Arbalests answer the captain's whistle and fight for 45 seconds.",
  last: 'For ten seconds, nothing that fights within five tiles of the captain can fall below 1 health.',
  stealwarmth: 'Draws the warmth out of a foe (30 damage) and gives it to the wounded beside the singer.',
  whiteout: 'A white cloud for twelve seconds: nobody inside sees out or is seen, and towers inside fall silent.',
  opensky: 'The sky splits for six seconds: every foe beneath, walls and all, takes 15 a second down to its last breath but never past it, and the swarm beneath is mended.',
  longwinter: 'Every foe within three tiles of Hild is frozen solid for three seconds.',
  starfell: 'The Night Elms\' ultimate. Stars fall on every foe within seven tiles of the Priestess: about 45 damage every one and a half seconds, for up to 25 seconds. Starfell strikes units only, never buildings, and goes through armour. She cannot move while they fall, and 150 damage breaks it. The sky darkens for everyone first.',
  detonate: 'The Whisp bursts. Every foe within two tiles loses its aether, and summoned things nearby go home. The Whisp is spent.',
  eattree: 'Eats a tree beside it and mends four-tenths of its wounds. The tree does not grow back.',
  spawnlarvae: 'Three more larvae wriggle out of the Maw beside Hild, over and above its own three.',
  tumour: 'Lays a Rime Tumour on her own rime: it spreads rime five tiles about it, so the swarm can build and fight further out.',
  consume: 'Eats one of their own Rimelings for fifty mana.',
  convert: 'The Monk sings at one foe for six seconds. If nothing breaks the hymn, the foe knows the words by the end and comes over. Champions, beasts, machines and the summoned do not listen.',
  kesksloan: 'Up to four of the fresh dead near the mark, friend or foe, get up and fight for the caster for forty seconds. Kesk lends; Kesk collects.',
  breach: 'Dame Isolde sets a keg of powder against an enemy building. Three seconds later it is a smaller building.',
  blooddrum: "The Prophet beats the Red Mother's drum: every ally within four tiles of her rages for six seconds.",
};

export const UNIT_DESC: Record<UnitKey, string> = {
  worker: 'Builds and repairs, and staffs mine works and ley wells to raise their yield. Answers every order. Every one.',
  melee: 'Sturdy front-line infantry. Comes in dozens; leaves in dozens.',
  ranged: 'Strikes from afar, and can hit fliers. Will walk backwards all day if asked.',
  longbow: 'Trained only at a Castle: outranges every archer in the Vale, and says so. Can hit fliers.',
  cavalry: 'Fast, heavily armoured riders. They decide fights by arriving in them.',
  siege: 'Wrecks buildings from long range. Cannot hit fliers, or anyone standing right next to it.',
  caster: 'Spends aether on battle-spells. Fragile. Always just short of the aether for the good one.',
  air: 'Flies over everything. Breathes fire. Ignores walls, which the masons take personally.',
  sapper: 'Bursts against the enemy, wrecking walls and buildings. Single use.',
  scout: 'Fast unarmed flier. Sees what hides. Does not fight; do not ask it to.',
  critter: 'Baa.',
  wagon: "Carries a village's tribute to the nearest hall. Easy prey for raiders.",
  troll: 'Hill earth and old blood, risen to guard a lair. Hits hard, heals nothing.',
  warg: 'A wolf that drank from a sour pool. Swift, and runs with the trolls.',
  boar: 'Wallows in its mud and wants nothing from anyone. Strike it and it wants a great deal. Its hide fetches gold.',
  warden: 'Champion. Wakes the trees around her to fight. Only one may walk the land.',
  treant: 'A tree woken to fight. Goes back to sleep after thirty seconds, a little annoyed.',
  golem: 'A walking factory of stone and bronze: it builds Mech Masons, Lobbers and Mangooses as it goes, powers the buildings near it, and tops up the Parishields around it.',
  councillor: 'Champion. The last of the Undrunk council, in an armoured command suit: builds four times as fast as an Ingeneer, mends the wrought near her, fires the Sluice Lance, and can call the next ley storm early. When the suit falls it shatters, and her grid goes dark for a minute and a half.',
  lairbreaker: 'An elite monster hunter. Double damage to monsters, champions and summoned things. Trained with a chevron.',
  captain: 'Champion, and the only one who levels: kills near her teach her a skill at every level, and she carries what her company finds. Comes back to the camp ninety seconds after she falls. Only one may walk the land.',
  camp: 'A building packed for the road. Unpack it anywhere it can stand. Still counts as alive.',
  wearer: 'A hulk the Maws hatch, plated in ice and grown huge on the Overmaw\'s cold. Slow, vast, and hard to put down.',
  hand: 'A great pale hand risen on its torn wrist. Every five seconds it takes a foe. It stands only on rime, and a ley storm burns it.',
  hild: 'Champion. Lays Rime Tumours and spawns larvae at a Maw; Long Winter freezes every foe around her. Only one may walk the land.',
  lionknight: "Champion. Dame Isolde Varrow, the throne's Lion. Her blows carry through to the soldier beside, and her powder brings down walls. Only one may ride.",
  ancient: 'An ancient uprooted to walk and fight. Slow, and fire takes it twice as fast. It roots again anywhere, and its work picks up where it stopped.',
  priestess: 'Ultimate. The Priestess of the Gloam rides a pale great-cat and shoots from the saddle. She calls Starfell. Only one may ride at a time.',
  bear: 'A Druid of the Clause in bear shape: a thicker hide and a heavier paw, but slower, and too big to hide in the woods or the shade. Shifts back in two seconds.',
  borrowed: "The dead, back for one more fight on Kesk's credit. Forty seconds, then the debt is paid.",
  colossus: 'A walking bronze giant with a ley core. Slow, vast, too heavy for any bridge; its claws lift light foes and crush them, and walls are pebbles to it.',
  tusker: "The Mammoth Tusker, Tarrag the Mammoth-Wife's war mammoth. It walks through foot soldiers rather than round them, mends itself when left alone, and its drum lifts every blow nearby. Mind the fire. It does.",
  oldtusk: 'Champion. The Prophet Ruk, who taught the clans to eat the bitter crystal. Her drum sets every warrior near her raging. Comes back to the seat ninety seconds after she falls: she has died eleven times, and disputes all of them.',
  tankard: 'A bronze tankard of burning Bitterium on two wheels, two Conscripts shoving it from behind. It closes in and pours fire over the target and everyone packed round it. Slow and short-reached: shoot it before it arrives.',
  hogvester: 'A boar-drawn iron sledge. Fills at a Bitterium field and hauls the crystal to a Refinery. Everybody hunts them, so they are built like a wall.',
  pedlar: 'Sells scrolls and lairbreakers to anyone with a soldier alongside. Nobody robs a pedlar twice.',
  ribald: 'A cart of many small barrels that all go off at once. Its volleys keep infantry down: half pace, half a blow, and pinned if it keeps up.',
  shearman: "A war wagon of planks and oxen with a swivel gun on top. The Company's men beside it are in cover; volleys don't pin it.",
};

/** A people's own word on a shared slot, where the shared one would mislead (the Rimeswarm's hatchlings). */
export const FACTION_UNIT_DESC: Partial<Record<Faction, Partial<Record<UnitKey, string>>>> = {
  crown: { worker: 'Builds, repairs, and carries gold by the sack from a vein to a Mining Camp. Staffs ley wells. Answers every order. Every one.' },
  // the Construction Yurt builds the rest from its sidebar (Gnash.ts)
  horn: { worker: 'Raises nothing but Bitter Blossoms on gold veins. Repairs, and takes a foe building below half its health by walking in, spent on it.' },
  coin: {
    worker: 'A squad of three. Builds, plants Pavises, and stakes a vein, ley stones, a village or a ruin by standing there ten seconds.',
    melee: 'A squad of five handguns, paid a trifle each. Bought back man by man beside any camp building, Nell or a Tallyman.',
    ranged: 'A squad of three heavy crossbows that punch through armour.',
    cavalry: 'A pair of horse archers who shoot on the move, and stake a site or pull a foe\'s flag in a fraction of the time. No rider spell.',
    siege: 'A team of two. Unlimbers to fire. Its Barrage lobs four shells round any spot fourteen tiles off, seen or not: 60 Munitions, every 45 seconds.',
    caster: 'Prices foes, pays the wounded and seizes broken buildings. A squad beside one buys back its men there.',
    air: 'Strafes: its blows keep infantry\'s heads down, half pace and half a blow.',
    sapper: 'A team of two. Each lights a petard on a building, four seconds on the fuse, and runs home. Hits buildings half again as hard. Each petard is 40 Munitions.',
    scout: 'Floats. Hung over a stake that links home, it makes an observation post: the stake pays half again as much.',
  },
  wild: {
    worker: 'Builds, and staffs Entangled Veins and Wellsprings. Resting in a tree, it draws a little aether without felling it. Can Detonate.',
    melee: 'Quick, and hides in the woods and the shade. Takes bear shape in two seconds once the seat is a Tree of Aches.',
    cavalry: 'Fast. Her glaive leaps from its mark to two foes beside it, weaker each time. Catches it, mostly.',
    air: 'Strikes fliers only, and hard: the wood\'s answer to whatever comes over the trees.',
  },
  rime: {
    worker: 'Builds by becoming the building: a Drain that raises something is spent on it. Staffs Frost Pits.',
    melee: 'Hatch two to a larva. Quick, frail, and never alone. Morphs into a Brineling.',
    ranged: 'Spits ice spines from afar, and can hit fliers. Morphs into a Lurcher.',
    cavalry: 'Strikes only burrowed: a line of ice spines through its target and two tiles on. Comes up to move.',
    scout: 'Floats, slowly, carrying eight of their supply. Lose it, lose them. Morphs into an Oversneer, which sees what hides.',
    sapper: 'A Rimeling grown round with brine. Rolls into the enemy and bursts.',
    air: 'Flies silent over everything. Ignores walls.',
    caster: 'Drains warmth, raises a swarm-cloud nobody sees through, and splits the sky.',
    siege: 'A crawling jaw the Maws hatch. Eats walls; bites the living a quarter as hard.',
  },
  well: {
    ranged: 'Mobile artillery: lobs scalding shells over the line, splashing where they land. Cannot hit fliers, or a foe at its feet.',
    cavalry: 'The fast bot. Its bolt-thrower hits fliers and the ground alike.',
    siege: 'The armoured assault bot. Its ley cannon hits harder the longer it holds one target.',
    caster: 'The mobile shield: Wards the allies around it, Siphons aether out of foe casters, and drags foes together with an Undertow.',
    air: 'A bomber: drops burning aether on the ground below. Cannot fight fliers.',
    scout: 'A small kite that reads the ley from above. Sees what hides.',
    sapper: 'A bronze beetle with a cistern built to fail. Walks to the wall and bursts.',
  },
};

export const unitDesc = (f: Faction, k: UnitKey) => FACTION_UNIT_DESC[f]?.[k] ?? UNIT_DESC[k];

/** How long the selection card's line may run: two lines of the narrowest card (1366×768). */
export const CARD_BUDGET = 88;
/**
 * The selection card's line from a description: as many of its opening sentences as fit the budget, never cut
 * mid-sentence (the whole is the card's tooltip). Null when even the first won't fit, or it is a bare
 * "Champion.": such a description needs a short line of its own beside it (UNIT_CARD).
 */
export function cardLine(text: string, budget = CARD_BUDGET): string | null {
  let out = '';
  for (const s of text.split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z"“‘(])/)) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > budget) break;
    out = next;
  }
  return out && !/^(Champion|Ultimate)\.$/.test(out) ? out : null;
}
/** Short card lines where a description's opening runs past the card or says too little there (cardLine), keyed as unitDesc is. */
const UNIT_CARD: Partial<Record<UnitKey, string>> = {
  siege: 'Wrecks buildings from long range. Cannot hit fliers, or anyone right beside it.',
  golem: 'A walking factory: builds as it goes, powers what stands near it, tops up Parishields.',
  councillor: 'Champion. The last Undrunk councillor, armoured: builds fast, fires the Sluice Lance.',
  captain: 'Champion, the only one who levels. Back at the camp ninety seconds after she falls.',
  hild: 'Champion. Lays Rime Tumours; Long Winter freezes every foe around her.',
  lionknight: 'Champion. Her blows carry to the soldier beside, and her powder brings down walls.',
  oldtusk: 'Champion. Her drum sets every warrior near her raging; she comes back when she falls.',
  tusker: 'Walks through foot soldiers, mends itself left alone; its drum lifts every blow nearby.',
  colossus: 'A bronze giant, too heavy for bridges. Crushes light foes; walls are pebbles to it.',
  bear: 'A Druid in bear shape: thicker hide, heavier paw, slower. Shifts back in two seconds.',
  hogvester: 'A boar-drawn sledge that hauls Bitterium to a Refinery. Built like a wall.',
  tankard: 'Pours burning Bitterium over its target and all packed round it. Slow: shoot it first.',
  ribald: 'Its volleys keep infantry down: half pace, half a blow, and pinned if it keeps up.',
  shearman: "A war wagon with a swivel gun. The Company's men beside it are in cover.",
};
const FACTION_UNIT_CARD: Partial<Record<Faction, Partial<Record<UnitKey, string>>>> = {
  well: { caster: 'The mobile shield: Wards allies, Siphons foe casters, drags foes together.' },
  coin: {
    worker: 'A squad of three. Builds, plants Pavises, and stakes a site by standing there.',
    cavalry: 'Two horse archers who shoot on the move, and stake a site in a fraction of the time.',
    siege: 'A team of two. Unlimbers to fire; its Barrage shells any spot fourteen tiles off.',
    sapper: 'A team of two. Each lights a petard on a building and runs home.',
    scout: 'Floats. Hung over a stake that links home, it makes the stake pay half again.',
  },
};
/** A unit's line on the selection card (its description, or its own short line where that runs long). */
export const unitCard = (f: Faction, k: UnitKey) =>
  FACTION_UNIT_CARD[f]?.[k] ?? (FACTION_UNIT_DESC[f]?.[k] ? cardLine(FACTION_UNIT_DESC[f]![k]!) : (UNIT_CARD[k] ?? cardLine(UNIT_DESC[k]))) ?? unitDesc(f, k);

// ---------------------------------------------------------------------------
// The Pedlar's Wagon (src/core/Pedlar.ts): wares any side may buy while it trades at a village.

export type WareKey = 'farsight' | 'mending' | 'stride' | 'lairbreaker';

export interface WareDef {
  key: WareKey;
  cost: Cost;
  /** How many each side may buy before it sells out, and the seconds until one more comes in. */
  stock: number;
  restock: number;
  /** A ware read over a spot the buyer picks; the rest act around the wagon. */
  ground?: boolean;
  /** A hireling rather than a scroll: this unit signs on beside the wagon, in its own people's make. */
  hire?: { unit: UnitKey; faction: Faction };
}

export const WARES: Record<WareKey, WareDef> = {
  farsight: { key: 'farsight', cost: C(150), stock: 2, restock: 60, ground: true },
  mending: { key: 'mending', cost: C(300, 0, 25), stock: 1, restock: 90 },
  stride: { key: 'stride', cost: C(200), stock: 1, restock: 60 },
  lairbreaker: { key: 'lairbreaker', cost: C(950), stock: 1, restock: 150, hire: { unit: 'lairbreaker', faction: 'coin' } },
};

/** Reach (tiles) of a ware read at the wagon, and of a soldier who can trade with it. */
export const PEDLAR_REACH = { ware: 10, trade: 6 };

export const WARE_NAMES: Record<WareKey, string> = {
  farsight: 'Scroll of Far Sight',
  mending: 'Scroll of Mending',
  stride: 'Scroll of the Long Road',
  lairbreaker: 'Lairbreaker',
};

export const WARE_DESC: Record<WareKey, string> = {
  farsight: 'Shows 12 tiles around a spot you choose for 20 seconds. The ink is still wet.',
  mending: 'Your soldiers within 10 tiles of the wagon regain half their health. Smells of camphor.',
  stride: 'Your soldiers within 10 tiles of the wagon move 40% faster for 20 seconds. Read it walking.',
  lairbreaker: 'A lairbreaker signs on with you: double damage to monsters, champions and summoned things. Paid up front.',
};

/** One line for the end screen, by the player's people. */
export const ENDINGS: Record<Faction, { victory: string; defeat: string }> = {
  crown: { victory: "The Vale is the Crown's. The Chapel is already arguing over who gets the wells.", defeat: 'The Lion banner comes down over the Vale. Wendmere will hear of it by spring.' },
  horn: { victory: 'The Vale glows green from end to end. The Prophet says this was the plan all along.', defeat: 'The Brotherhood scatters. The crystal keeps growing without them.' },
  wild: { victory: "The wood closes over the Vale. In a hundred years, nobody will know there was a war.", defeat: 'The woods burn. The Hush will remember this for a very long time.' },
  well: { victory: 'The wells are sealed and drawn properly at last. Flow is good.', defeat: 'The wrought stop walking. Someone will build a well wrong again.' },
  rime: { victory: 'The Vale is white and quiet. We were patient.', defeat: 'The rime melts off the Vale. We will wait.' },
  coin: { victory: "The Vale is taken. It's for sale, boss, at a fair price.", defeat: "The companies pack up by sunset. Nobody's paying for this one." },
};

/** Ages an Empire side has reached past the Dim (0 to 3): its lines rename and step up with each (Player.upgraded). */
export const ageSteps = (r: ReadonlySet<ResearchKey>) => (r.has('feudal') ? 1 : 0) + (r.has('castleage') ? 1 : 0) + (r.has('imperiousage') ? 1 : 0);

export function unitName(make: Make, k: UnitKey, researched?: Set<ResearchKey>) {
  const f = tableOf(make);
  // the Empire's lines take a new name with every Age
  if (f === 'crown' && k === 'melee') return researched?.has('imperiousage') ? 'Longer Swordsman' : researched?.has('castleage') ? 'Long Swordsman' : researched?.has('feudal') ? 'Man-at-Arms' : 'Militia';
  if (f === 'crown' && k === 'cavalry' && !researched?.has('paladin')) return researched?.has('imperiousage') ? 'Cavalierish' : researched?.has('castleage') ? 'Knight' : 'Scout Cavalry';
  if (k === 'ranged' && researched?.has('ranger')) return RANGER_NAMES[f];
  if (k === 'cavalry' && researched?.has('paladin') && PALADIN_NAMES[f]) return PALADIN_NAMES[f];
  return UNIT_NAMES[f][k];
}

export function buildingName(make: Make, k: BuildingKey, researched?: Set<ResearchKey>) {
  const f = tableOf(make);
  if (k === 'wall' && researched && PALISADE_NAMES[f] && !ageSteps(researched)) return PALISADE_NAMES[f]!;
  return BUILDING_NAMES[f][k];
}

export function costString(c: Cost) {
  const parts: string[] = [];
  if (c.gold) parts.push(`${c.gold} gold`);
  if (c.oil) parts.push(`${c.oil} aether`);
  return parts.join(', ');
}

/** Classic damage formula: max(basic - armor, 0) + piercing, times the counter web's `mul`, then 50-100%. */
export function rollDamage(basic: number, piercing: number, armor: number, mul = 1) {
  const full = (Math.max(basic - armor, 0) + piercing) * mul;
  return Math.max(1, Math.round(full * (0.5 + srand() * 0.5)));
}
