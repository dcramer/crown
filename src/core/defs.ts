import { srand } from './rng';
// Game data for Crown.
// Two mirrored factions (as in the classic) with distinct names, art and spells.

export type Team = 0 | 1;
export type Faction = 'crown' | 'horn';
export type Domain = 'land' | 'air' | 'sea';

/**
 * Gold flows from mine works, taxes and village tribute; `oil` is the aether resource (from ley wells:
 * the navy's oil economy is parked). Lumber is retired: legacy lumber prices fold into gold at half rate.
 */
export interface Cost {
  gold: number;
  lumber: number;
  oil: number;
}
const C = (gold: number, lumber = 0, oil = 0): Cost => ({ gold: gold + Math.round((lumber * 0.5) / 25) * 25, lumber: 0, oil });

export type UnitKey =
  | 'worker'
  | 'melee'
  | 'ranged'
  | 'cavalry'
  | 'siege'
  | 'caster'
  | 'air'
  | 'tanker'
  | 'destroyer'
  | 'transport'
  | 'battleship'
  | 'sapper'
  | 'scout'
  | 'submarine'
  | 'critter'
  | 'wagon'
  | 'troll'
  | 'warg';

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
  | 'shipyard'
  | 'oilrig'
  | 'tower'
  | 'guardtower'
  | 'cannontower'
  | 'wall'
  | 'workshop'
  | 'chapel'
  | 'refinery'
  | 'foundry'
  | 'goldmine'
  | 'oilpatch'
  | 'mineworks'
  | 'leywell'
  | 'leystone'
  | 'village'
  | 'crate'
  | 'relic'
  | 'lair'
  | 'bridge';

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
  | 'ship1'
  | 'ship2'
  | 'hull1'
  | 'hull2'
  | 'spell2'
  | 'spell3'
  | 'paladin';

export type SpellKey = 'fireball' | 'blizzard' | 'polymorph' | 'hexbolt' | 'bloodrage' | 'plague' | 'heal' | 'runes';

export type ProjectileKind = 'none' | 'arrow' | 'spear' | 'boulder' | 'skull' | 'bolt' | 'cannon' | 'fire';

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
  producer: BuildingKey;
  requires: (BuildingKey | ResearchKey)[];
  projectile: ProjectileKind;
  splash?: number; // tiles
  hitsAir: boolean;
  hitsGround: boolean;
  radius: number; // world units
  mana?: number;
  spells?: SpellKey[];
  worker?: boolean;
  tanker?: boolean;
  capacity?: number;
  minRange?: number;
  /** Suicide unit: explodes for `basic` damage in `splash` tiles. */
  explodes?: boolean;
  /** Neutral monster: hostile to every player (lair guards). */
  monster?: boolean;
  /** Can only be seen by enemy scouts/towers. */
  stealth?: boolean;
  /** Sees stealthed units. */
  detector?: boolean;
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
  accepts?: ('gold' | 'lumber' | 'oil')[];
  /** land/coast: open ground; oil: on a seep; mine: on a gold vein; ley: on ley stones. */
  placement: 'land' | 'coast' | 'oil' | 'mine' | 'ley';
  /** Income while standing and complete, per second. */
  yields?: { gold?: number; oil?: number };
  /** Workers who can staff it, and what each adds to the yield. */
  crew?: number;
  crewYield?: { gold?: number; oil?: number };
  /** Neutral site that changes hands by presence rather than being destroyed. */
  capturable?: boolean;
  /** A pickup: the first unit to reach it claims a boon. */
  pickup?: 'crate' | 'relic';
  /** A monster lair: hostile to every player, drops a relic when razed. */
  monster?: boolean;
  tier?: number;
  weapon?: { basic: number; piercing: number; range: number; cooldown: number; projectile: ProjectileKind; hitsAir: boolean; splash?: number };
  buildable: boolean;
}

export interface ResearchDef {
  key: ResearchKey;
  cost: Cost;
  time: number;
  at: BuildingKey;
  requires: (BuildingKey | ResearchKey)[];
}

export interface SpellDef {
  key: SpellKey;
  mana: number;
  range: number; // tiles
  target: 'unit' | 'enemy' | 'ally' | 'ground';
  requires?: ResearchKey;
  radius?: number;
}

// time scale knob: Red Alert pacing wants quick production (20-35 minute games)
const T = 0.75;

export const UNITS: Record<UnitKey, UnitDef> = {
  worker: { key: 'worker', domain: 'land', hp: 30, armor: 0, basic: 3, piercing: 2, range: 1, sight: 4, speed: 1.45, cooldown: 1.2, cost: C(400), time: 16 * T, food: 1, producer: 'hall', requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.42, worker: true },
  melee: { key: 'melee', domain: 'land', hp: 60, armor: 2, basic: 6, piercing: 3, range: 1, sight: 4, speed: 1.45, cooldown: 1.0, cost: C(450), time: 20 * T, food: 1, producer: 'barracks', requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.45 },
  ranged: { key: 'ranged', domain: 'land', hp: 40, armor: 0, basic: 3, piercing: 6, range: 4, sight: 5, speed: 1.45, cooldown: 1.25, cost: C(375, 50), time: 21 * T, food: 1, producer: 'barracks', requires: ['mill'], projectile: 'arrow', hitsAir: true, hitsGround: true, radius: 0.42 },
  cavalry: { key: 'cavalry', domain: 'land', hp: 90, armor: 4, basic: 8, piercing: 4, range: 1, sight: 4, speed: 2.1, cooldown: 1.0, cost: C(600, 100, 40), time: 28 * T, food: 1, producer: 'barracks', requires: ['stables'], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.65 },
  siege: { key: 'siege', domain: 'land', hp: 110, armor: 0, basic: 80, piercing: 0, range: 8, minRange: 1, sight: 9, speed: 0.75, cooldown: 4.5, cost: C(700, 300, 60), time: 38 * T, food: 1, producer: 'barracks', requires: ['smith'], projectile: 'boulder', splash: 1.2, hitsAir: false, hitsGround: true, radius: 0.9 },
  caster: { key: 'caster', domain: 'land', hp: 60, armor: 0, basic: 0, piercing: 9, range: 2, sight: 9, speed: 1.3, cooldown: 1.3, cost: C(900, 0, 150), time: 36 * T, food: 1, producer: 'arcane', requires: [], projectile: 'bolt', hitsAir: true, hitsGround: true, radius: 0.42, mana: 255 },
  air: { key: 'air', domain: 'air', hp: 100, armor: 5, basic: 16, piercing: 0, range: 4, sight: 6, speed: 2.3, cooldown: 1.6, cost: C(1800, 0, 250), time: 45 * T, food: 1, producer: 'aviary', requires: [], projectile: 'fire', hitsAir: true, hitsGround: true, radius: 1.3 },
  tanker: { key: 'tanker', domain: 'sea', hp: 90, armor: 10, basic: 0, piercing: 0, range: 0, sight: 4, speed: 1.4, cooldown: 1, cost: C(400, 200), time: 20 * T, food: 1, producer: 'shipyard', requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 1.3, tanker: true },
  destroyer: { key: 'destroyer', domain: 'sea', hp: 100, armor: 10, basic: 35, piercing: 0, range: 4, sight: 8, speed: 1.8, cooldown: 2.2, cost: C(700, 350, 700), time: 30 * T, food: 1, producer: 'shipyard', requires: [], projectile: 'cannon', hitsAir: true, hitsGround: true, radius: 1.5 },
  transport: { key: 'transport', domain: 'sea', hp: 150, armor: 0, basic: 0, piercing: 0, range: 0, sight: 4, speed: 1.5, cooldown: 1, cost: C(600, 200, 500), time: 25 * T, food: 1, producer: 'shipyard', requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 1.6, capacity: 6 },
  battleship: { key: 'battleship', domain: 'sea', hp: 150, armor: 15, basic: 130, piercing: 0, range: 6, sight: 8, speed: 1.1, cooldown: 4.5, cost: C(1000, 500, 1000), time: 45 * T, food: 1, producer: 'shipyard', requires: ['keep', 'foundry'], projectile: 'cannon', splash: 1, hitsAir: false, hitsGround: true, radius: 2.0 },
  sapper: { key: 'sapper', domain: 'land', hp: 40, armor: 0, basic: 400, piercing: 0, range: 1, sight: 4, speed: 1.6, cooldown: 1, cost: C(700, 250), time: 25 * T, food: 1, producer: 'workshop', requires: [], projectile: 'none', splash: 1.3, hitsAir: false, hitsGround: true, radius: 0.42, explodes: true },
  scout: { key: 'scout', domain: 'air', hp: 150, armor: 2, basic: 0, piercing: 0, range: 0, sight: 9, speed: 3.0, cooldown: 1, cost: C(500, 100), time: 20 * T, food: 1, producer: 'workshop', requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 1.2, detector: true },
  submarine: { key: 'submarine', domain: 'sea', hp: 60, armor: 0, basic: 50, piercing: 0, range: 4, sight: 5, speed: 1.3, cooldown: 3.2, cost: C(800, 150, 800), time: 35 * T, food: 1, producer: 'shipyard', requires: ['workshop'], projectile: 'cannon', hitsAir: false, hitsGround: true, radius: 1.3, stealth: true },
  troll: { key: 'troll', domain: 'land', hp: 240, armor: 4, basic: 15, piercing: 3, range: 1, sight: 5, speed: 1.2, cooldown: 1.6, cost: C(0), time: 1, food: 0, producer: 'hall', requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.8, monster: true },
  warg: { key: 'warg', domain: 'land', hp: 75, armor: 1, basic: 7, piercing: 2, range: 1, sight: 6, speed: 2.4, cooldown: 0.9, cost: C(0), time: 1, food: 0, producer: 'hall', requires: [], projectile: 'none', hitsAir: false, hitsGround: true, radius: 0.6, monster: true },
  wagon: { key: 'wagon', domain: 'land', hp: 160, armor: 4, basic: 0, piercing: 0, range: 0, sight: 3, speed: 1.1, cooldown: 1, cost: C(0), time: 1, food: 0, producer: 'village', requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.7 },
  critter: { key: 'critter', domain: 'land', hp: 5, armor: 0, basic: 0, piercing: 0, range: 0, sight: 2, speed: 0.6, cooldown: 1, cost: C(0), time: 1, food: 0, producer: 'hall', requires: [], projectile: 'none', hitsAir: false, hitsGround: false, radius: 0.45 },
};

const W = (basic: number, piercing: number, range: number, cooldown: number, projectile: ProjectileKind, hitsAir: boolean, splash?: number) => ({ basic, piercing, range, cooldown, projectile, hitsAir, splash });

export const BUILDINGS: Record<BuildingKey, BuildingDef> = {
  hall: { key: 'hall', size: 4, hp: 1200, armor: 20, cost: C(1200, 800), time: 70 * T, sight: 10, food: 4, requires: [], trains: ['worker'], upgradesTo: ['keep'], accepts: ['gold', 'lumber', 'oil'], placement: 'land', tier: 1, buildable: true },
  keep: { key: 'keep', size: 4, hp: 1400, armor: 20, cost: C(2000, 1000, 200), time: 80 * T, sight: 11, food: 4, requires: ['barracks'], trains: ['worker'], upgradesTo: ['castle'], accepts: ['gold', 'lumber', 'oil'], placement: 'land', tier: 2, buildable: false },
  castle: { key: 'castle', size: 4, hp: 1600, armor: 20, cost: C(2500, 1200, 500), time: 100 * T, sight: 12, food: 4, requires: ['stables', 'smith', 'mill'], trains: ['worker'], accepts: ['gold', 'lumber', 'oil'], placement: 'land', tier: 3, buildable: false },
  farm: { key: 'farm', size: 2, hp: 400, armor: 20, cost: C(500, 250), time: 25 * T, sight: 3, food: 4, requires: [], placement: 'land', buildable: true },
  barracks: { key: 'barracks', size: 3, hp: 800, armor: 20, cost: C(700, 450), time: 40 * T, sight: 3, requires: [], trains: ['melee', 'ranged', 'cavalry', 'siege'], placement: 'land', buildable: true },
  mill: { key: 'mill', size: 3, hp: 600, armor: 20, cost: C(600, 450), time: 35 * T, sight: 3, requires: [], researches: ['ranged1', 'ranged2', 'ranger'], accepts: ['lumber'], placement: 'land', buildable: true },
  smith: { key: 'smith', size: 3, hp: 775, armor: 20, cost: C(800, 450), time: 40 * T, sight: 3, requires: [], researches: ['melee1', 'melee2', 'armor1', 'armor2', 'siege1', 'siege2'], placement: 'land', buildable: true },
  stables: { key: 'stables', size: 3, hp: 500, armor: 20, cost: C(1000, 300), time: 40 * T, sight: 3, requires: ['keep'], placement: 'land', buildable: true },
  arcane: { key: 'arcane', size: 3, hp: 500, armor: 20, cost: C(1000, 200), time: 45 * T, sight: 3, requires: ['castle'], trains: ['caster'], researches: ['spell2', 'spell3'], placement: 'land', buildable: true },
  aviary: { key: 'aviary', size: 3, hp: 500, armor: 20, cost: C(1000, 400), time: 45 * T, sight: 3, requires: ['castle'], trains: ['air'], placement: 'land', buildable: true },
  shipyard: { key: 'shipyard', size: 3, hp: 1100, armor: 20, cost: C(800, 450), time: 40 * T, sight: 3, requires: [], trains: ['tanker', 'destroyer', 'transport', 'battleship', 'submarine'], accepts: ['oil', 'lumber'], placement: 'coast', buildable: true },
  oilrig: { key: 'oilrig', size: 3, hp: 650, armor: 20, cost: C(700, 450), time: 35 * T, sight: 3, requires: ['shipyard'], placement: 'oil', buildable: true },
  tower: { key: 'tower', size: 2, hp: 100, armor: 20, cost: C(550, 200), time: 25 * T, sight: 9, requires: [], upgradesTo: ['guardtower', 'cannontower'], placement: 'land', buildable: true },
  guardtower: { key: 'guardtower', size: 2, hp: 130, armor: 20, cost: C(500, 150), time: 25 * T, sight: 9, requires: ['mill'], placement: 'land', buildable: false, weapon: W(4, 12, 6, 1.0, 'arrow', true) },
  cannontower: { key: 'cannontower', size: 2, hp: 160, armor: 20, cost: C(1000, 300), time: 30 * T, sight: 9, requires: ['smith'], placement: 'land', buildable: false, weapon: W(50, 0, 7, 4.0, 'cannon', false, 0.8) },
  wall: { key: 'wall', size: 1, hp: 60, armor: 20, cost: C(100, 10), time: 6 * T, sight: 1, requires: ['barracks'], placement: 'land', buildable: true },
  workshop: { key: 'workshop', size: 3, hp: 500, armor: 20, cost: C(1000, 400), time: 40 * T, sight: 3, requires: ['keep'], trains: ['scout', 'sapper'], placement: 'land', buildable: true },
  chapel: { key: 'chapel', size: 3, hp: 700, armor: 20, cost: C(900, 500), time: 45 * T, sight: 3, requires: ['castle'], researches: ['paladin'], placement: 'land', buildable: true },
  refinery: { key: 'refinery', size: 3, hp: 600, armor: 20, cost: C(800, 350, 200), time: 40 * T, sight: 3, requires: ['shipyard'], accepts: ['oil'], placement: 'coast', buildable: true },
  foundry: { key: 'foundry', size: 3, hp: 750, armor: 20, cost: C(700, 400, 400), time: 45 * T, sight: 3, requires: ['shipyard'], researches: ['ship1', 'ship2', 'hull1', 'hull2'], placement: 'coast', buildable: true },
  goldmine: { key: 'goldmine', size: 3, hp: 25500, armor: 20, cost: C(0), time: 1, sight: 1, requires: [], placement: 'land', buildable: false },
  oilpatch: { key: 'oilpatch', size: 3, hp: 1, armor: 0, cost: C(0), time: 1, sight: 1, requires: [], placement: 'oil', buildable: false },
  mineworks: { key: 'mineworks', size: 3, hp: 900, armor: 20, cost: C(700), time: 30, sight: 4, requires: [], placement: 'mine', buildable: true, yields: { gold: 5 }, crew: 4, crewYield: { gold: 3 } },
  leywell: { key: 'leywell', size: 2, hp: 500, armor: 20, cost: C(500), time: 25, sight: 3, requires: [], placement: 'ley', buildable: true, yields: { oil: 0.6 }, crew: 2, crewYield: { oil: 0.4 } },
  leystone: { key: 'leystone', size: 2, hp: 1, armor: 0, cost: C(0), time: 1, sight: 1, requires: [], placement: 'ley', buildable: false },
  crate: { key: 'crate', size: 1, hp: 1, armor: 0, cost: C(0), time: 1, sight: 1, requires: [], placement: 'land', buildable: false, pickup: 'crate' },
  relic: { key: 'relic', size: 1, hp: 1, armor: 0, cost: C(0), time: 1, sight: 2, requires: [], placement: 'land', buildable: false, pickup: 'relic' },
  bridge: { key: 'bridge', size: 1, hp: 600, armor: 10, cost: C(1200), time: 1, sight: 1, requires: [], placement: 'land', buildable: false },
  lair: { key: 'lair', size: 3, hp: 1400, armor: 10, cost: C(0), time: 1, sight: 7, requires: [], placement: 'land', buildable: false, monster: true },
  village: { key: 'village', size: 3, hp: 1000, armor: 20, cost: C(0), time: 1, sight: 5, food: 6, requires: [], placement: 'land', buildable: false, capturable: true },
};

// Pacing (20-35 minute games): a winning army finishes a base quickly and nobody marches forever.
for (const b of Object.values(BUILDINGS)) if (!['goldmine', 'oilpatch', 'lair', 'village', 'bridge', 'crate', 'relic', 'leystone'].includes(b.key)) b.hp = Math.round(b.hp * 0.7);
for (const u of Object.values(UNITS)) u.speed *= 1.15;

// Fix up upgrade costs for halls/towers: their cost is the upgrade price.
BUILDINGS.tower.trains = undefined;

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
  ship1: { key: 'ship1', cost: C(700, 100, 1000), time: 50, at: 'foundry', requires: [] },
  ship2: { key: 'ship2', cost: C(2000, 250, 3000), time: 60, at: 'foundry', requires: ['ship1', 'keep'] },
  hull1: { key: 'hull1', cost: C(500, 500), time: 50, at: 'foundry', requires: [] },
  hull2: { key: 'hull2', cost: C(1500, 900), time: 60, at: 'foundry', requires: ['hull1', 'keep'] },
  spell2: { key: 'spell2', cost: C(1600, 0, 300), time: 50, at: 'arcane', requires: [] },
  spell3: { key: 'spell3', cost: C(2000, 0, 400), time: 60, at: 'arcane', requires: [] },
  paladin: { key: 'paladin', cost: C(800, 0, 200), time: 60, at: 'chapel', requires: ['stables'] },
};

export const SPELLS: Record<SpellKey, SpellDef> = {
  fireball: { key: 'fireball', mana: 100, range: 8, target: 'ground', radius: 1.5 },
  blizzard: { key: 'blizzard', mana: 125, range: 9, target: 'ground', requires: 'spell2', radius: 2.2 },
  polymorph: { key: 'polymorph', mana: 200, range: 8, target: 'enemy', requires: 'spell3' },
  hexbolt: { key: 'hexbolt', mana: 100, range: 8, target: 'enemy' },
  bloodrage: { key: 'bloodrage', mana: 50, range: 7, target: 'ally', requires: 'spell2' },
  plague: { key: 'plague', mana: 150, range: 8, target: 'ground', requires: 'spell3', radius: 2.2 },
  heal: { key: 'heal', mana: 40, range: 6, target: 'ally', requires: 'paladin' },
  runes: { key: 'runes', mana: 75, range: 6, target: 'ground', requires: 'paladin', radius: 1.5 },
};

/** Spells cavalry learn from the chapel research. */
export const RIDER_SPELL: Record<Faction, SpellKey> = { crown: 'heal', horn: 'runes' };
export const PALADIN_NAMES: Record<Faction, string> = { crown: 'Paladin', horn: 'Bloodsworn Rider' };

export const FACTION_SPELLS: Record<Faction, SpellKey[]> = {
  crown: ['fireball', 'blizzard', 'polymorph'],
  horn: ['hexbolt', 'bloodrage', 'plague'],
};

// ---------------------------------------------------------------------------
// Names & flavour

export const FACTIONS: Record<Faction, { name: string; short: string; color: number; accent: number; voice: { pitch: number; rate: number } }> = {
  crown: { name: 'The Lionguard', short: 'Lionguard', color: 0x2f62d8, accent: 0xe8c560, voice: { pitch: 1.0, rate: 1.0 } },
  horn: { name: 'The Tuskborn', short: 'Tuskborn', color: 0xc22424, accent: 0xd9a35e, voice: { pitch: 0.3, rate: 0.85 } },
};

export const UNIT_NAMES: Record<Faction, Record<UnitKey, string>> = {
  crown: { worker: 'Serf', melee: 'Halberdier', ranged: 'Longbowman', cavalry: 'Knight', siege: 'Mangonel', caster: 'Magus', air: 'Skyhawk Rider', tanker: 'Oil Barge', destroyer: 'Cutter', transport: 'Cog', battleship: 'Galleon', sapper: 'Powder Sapper', scout: 'Ornithopter', submarine: 'Nautilus', critter: 'Sheep', wagon: 'Tribute Wagon', troll: 'Hill Troll', warg: 'Warg' },
  horn: { worker: 'Drudge', melee: 'Marauder', ranged: 'Spearhurler', cavalry: 'Tusk Rider', siege: 'Skullflinger', caster: 'Hexer', air: 'Ember Drake', tanker: 'Oil Hauler', destroyer: 'Longship', transport: 'War Raft', battleship: 'Dreadhulk', sapper: 'Blastkin', scout: 'Skull Balloon', submarine: 'Snapjaw Turtle', critter: 'Sheep', wagon: 'Tribute Cart', troll: 'Hill Troll', warg: 'Warg' },
};

export const RANGER_NAMES: Record<Faction, string> = { crown: 'Warden', horn: 'Trapper' };

export const BUILDING_NAMES: Record<Faction, Record<BuildingKey, string>> = {
  crown: { hall: 'Town Hall', keep: 'Keep', castle: 'Castle', wall: 'Stone Wall', workshop: "Tinker's Workshop", chapel: 'Chapel of Light', refinery: 'Oil Refinery', foundry: 'Foundry', farm: 'Farm', barracks: 'Barracks', mill: 'Fletchery', smith: 'Smithy', stables: 'Stables', arcane: 'Arcanum', aviary: 'Eyrie', shipyard: 'Shipyard', oilrig: 'Oil Rig', tower: 'Watchtower', guardtower: 'Guard Tower', cannontower: 'Cannon Tower', goldmine: 'Gold Vein', oilpatch: 'Oil Seep', mineworks: 'Mine Works', leywell: 'Ley Well', leystone: 'Ley Stones', village: 'Village', crate: 'Treasure Chest', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge' },
  horn: { hall: 'Great Hall', keep: 'Stronghold', castle: 'Citadel', wall: 'Palisade', workshop: 'Alchemist Den', chapel: 'Altar of Blood', refinery: 'Tar Pits', foundry: 'Ironworks', farm: 'Goat Pen', barracks: 'War Camp', mill: 'Spear Yard', smith: 'Bloodforge', stables: 'Boar Pens', arcane: 'Hex Altar', aviary: 'Drake Roost', shipyard: 'Dockyard', oilrig: 'Oil Derrick', tower: 'Lookout', guardtower: 'Spear Tower', cannontower: 'Brazier Tower', goldmine: 'Gold Vein', oilpatch: 'Oil Seep', mineworks: 'Gold Pit', leywell: 'Spirit Stones', leystone: 'Ley Stones', village: 'Village', crate: 'Treasure Chest', relic: 'Relic', lair: 'Monster Lair', bridge: 'Bridge' },
};

export const RESEARCH_NAMES: Record<Faction, Record<ResearchKey, string>> = {
  crown: { melee1: 'Tempered Blades', melee2: 'Masterwork Blades', armor1: 'Chain Mail', armor2: 'Plate Armor', ranged1: 'Bodkin Arrows', ranged2: 'Broadhead Arrows', ranger: 'Warden Training', siege1: 'Iron-Shod Stones', siege2: 'Firepots', ship1: 'Bronze Cannons', ship2: 'Iron Cannons', hull1: 'Oak Hulls', hull2: 'Iron Plating', spell2: 'Blizzard', spell3: 'Polymorph', paladin: 'Paladin Order' },
  horn: { melee1: 'Bloodied Axes', melee2: 'Cleaving Axes', armor1: 'Hide Armor', armor2: 'Bone Plate', ranged1: 'Barbed Spears', ranged2: 'Serrated Spears', ranger: 'Trapper Training', siege1: 'Spiked Skulls', siege2: 'Burning Skulls', ship1: 'Heavy Rams', ship2: 'Fire Throwers', hull1: 'Tarred Hulls', hull2: 'Iron Hulls', spell2: 'Bloodrage', spell3: 'Plague Swarm', paladin: 'Blood Oath' },
};

export const SPELL_NAMES: Record<SpellKey, string> = {
  fireball: 'Fireball',
  blizzard: 'Blizzard',
  polymorph: 'Polymorph',
  hexbolt: 'Hex Bolt',
  bloodrage: 'Bloodrage',
  plague: 'Plague Swarm',
  heal: 'Holy Light',
  runes: 'Rune Trap',
};

export const SPELL_DESC: Record<SpellKey, string> = {
  fireball: 'Hurls an exploding ball of fire.',
  blizzard: 'Calls down shards of ice over an area.',
  polymorph: 'Turns an enemy into a harmless sheep.',
  hexbolt: 'A bolt of dark magic that withers its target.',
  bloodrage: 'Doubles an ally’s damage and speeds it for a time.',
  plague: 'A cloud of stinging flies that wounds all within it.',
  heal: 'Restores 40 health to an ally and 25 to up to four wounded allies beside it.',
  runes: 'Lays hidden runes that explode beneath enemies.',
};

export const UNIT_DESC: Record<UnitKey, string> = {
  worker: 'Builds and repairs, and staffs mine works and ley wells to raise their yield.',
  melee: 'Sturdy front-line infantry.',
  ranged: 'Strikes from afar. Can hit flying units.',
  cavalry: 'Fast, heavily armoured cavalry.',
  siege: 'Devastating against buildings. Cannot hit air.',
  caster: 'Wields spells. Requires mana.',
  air: 'Flies over terrain. Breathes fire.',
  tanker: 'Builds oil platforms and hauls oil.',
  destroyer: 'Fast warship. Can hit flying units.',
  transport: 'Carries up to six land units across water.',
  battleship: 'Heavily armoured ship with long-range guns. Needs a Foundry.',
  sapper: 'Carries a powder keg. Explodes, wrecking walls and buildings.',
  scout: 'Fast unarmed flyer. Spots hidden submarines.',
  submarine: 'Hidden beneath the waves. Only scouts and towers can see it.',
  critter: 'Baa.',
  wagon: 'Carries a village’s tribute to the nearest hall. Easy prey for raiders.',
  troll: 'A hulking brute guarding its lair. Hits hard, heals nothing.',
  warg: 'A swift hunting beast that runs with the trolls.',
};

export const VOICE: Record<Faction, { select: string[]; ack: string[]; ready: string; workDone: string; attacked: string; lowFood: string; built: string }> = {
  crown: {
    select: ['Yes, my lord?', 'Your command?', 'Ready to serve.', 'At your service.'],
    ack: ['As you wish.', 'Right away.', 'For the crown!', 'Moving out.', 'By your will.'],
    ready: 'Ready for duty.',
    workDone: 'Work complete!',
    attacked: 'We are under attack!',
    lowFood: 'We need more farms.',
    built: 'Construction complete.',
  },
  horn: {
    select: ['Hrrm?', 'What you want?', 'Yes, chief?', 'Yes, warlord.'],
    ack: ['Grrah!', 'It is done.', 'For the warband!', 'We go.', 'Hrrah!'],
    ready: 'Ready to smash.',
    workDone: 'Work is done!',
    attacked: 'We are attacked!',
    lowFood: 'Need more goat pens.',
    built: 'Building finished.',
  },
};

export function unitName(f: Faction, k: UnitKey, researched?: Set<ResearchKey>) {
  if (k === 'ranged' && researched?.has('ranger')) return RANGER_NAMES[f];
  if (k === 'cavalry' && researched?.has('paladin')) return PALADIN_NAMES[f];
  return UNIT_NAMES[f][k];
}

export function costString(c: Cost) {
  const parts: string[] = [];
  if (c.gold) parts.push(`${c.gold} gold`);
  if (c.lumber) parts.push(`${c.lumber} lumber`);
  if (c.oil) parts.push(`${c.oil} oil`);
  return parts.join(', ');
}

/** Classic damage formula: max(basic - armor, 0) + piercing, then 50-100%. */
export function rollDamage(basic: number, piercing: number, armor: number) {
  const full = Math.max(basic - armor, 0) + piercing;
  return Math.max(1, Math.round(full * (0.5 + srand() * 0.5)));
}
