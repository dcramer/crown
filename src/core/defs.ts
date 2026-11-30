export type Team = 0 | 1;
export type ArmorType = 'infantry' | 'light' | 'heavy' | 'building';
export type ProjectileKind = 'bullet' | 'shell' | 'rocket' | 'laser';

export interface WeaponDef {
  damage: number;
  range: number;
  cooldown: number;
  projectile: ProjectileKind;
  speed: number;
  splash: number;
  mult: Record<ArmorType, number>;
  sound: 'rifle' | 'mg' | 'cannon' | 'heavyCannon' | 'rocket' | 'laser';
  /** Number of muzzles fired alternately. */
  salvo?: number;
}

export type UnitType = 'trooper' | 'lancer' | 'raider' | 'striker' | 'titan' | 'harvester';
export type BuildingType =
  | 'hq'
  | 'power'
  | 'refinery'
  | 'barracks'
  | 'factory'
  | 'uplink'
  | 'tower'
  | 'cannon';

export interface UnitDef {
  id: UnitType;
  name: string;
  desc: string;
  cost: number;
  buildTime: number;
  hp: number;
  speed: number;
  turnRate: number;
  armor: ArmorType;
  sight: number;
  radius: number;
  weapon?: WeaponDef;
  producer: 'barracks' | 'factory';
  requires: BuildingType[];
  infantry: boolean;
  turret: boolean;
}

export interface BuildingDef {
  id: BuildingType;
  name: string;
  desc: string;
  cost: number;
  buildTime: number;
  hp: number;
  size: [number, number];
  power: number;
  sight: number;
  requires: BuildingType[];
  category: 'structure' | 'defense';
  weapon?: WeaponDef;
  buildable: boolean;
}

const M = (inf: number, light: number, heavy: number, bld: number): Record<ArmorType, number> => ({
  infantry: inf,
  light,
  heavy,
  building: bld,
});

export const UNITS: Record<UnitType, UnitDef> = {
  trooper: {
    id: 'trooper',
    name: 'Rifle Trooper',
    desc: 'Cheap infantry. Strong vs infantry.',
    cost: 100,
    buildTime: 5,
    hp: 70,
    speed: 2.8,
    turnRate: 10,
    armor: 'infantry',
    sight: 14,
    radius: 0.45,
    producer: 'barracks',
    requires: ['barracks'],
    infantry: true,
    turret: false,
    weapon: {
      damage: 9,
      range: 11,
      cooldown: 0.75,
      projectile: 'bullet',
      speed: 0,
      splash: 0,
      mult: M(1, 0.45, 0.2, 0.25),
      sound: 'rifle',
    },
  },
  lancer: {
    id: 'lancer',
    name: 'Lancer',
    desc: 'Rocket infantry. Strong vs vehicles.',
    cost: 300,
    buildTime: 7,
    hp: 55,
    speed: 2.5,
    turnRate: 10,
    armor: 'infantry',
    sight: 15,
    radius: 0.45,
    producer: 'barracks',
    requires: ['barracks'],
    infantry: true,
    turret: false,
    weapon: {
      damage: 42,
      range: 14,
      cooldown: 2.4,
      projectile: 'rocket',
      speed: 28,
      splash: 1.5,
      mult: M(0.3, 1, 1, 0.75),
      sound: 'rocket',
    },
  },
  raider: {
    id: 'raider',
    name: 'Raider',
    desc: 'Fast attack buggy. Shreds infantry.',
    cost: 400,
    buildTime: 8,
    hp: 170,
    speed: 8.5,
    turnRate: 4.5,
    armor: 'light',
    sight: 18,
    radius: 1.0,
    producer: 'factory',
    requires: ['factory'],
    infantry: false,
    turret: true,
    weapon: {
      damage: 9,
      range: 12,
      cooldown: 0.28,
      projectile: 'bullet',
      speed: 0,
      splash: 0,
      mult: M(1.3, 0.6, 0.25, 0.3),
      sound: 'mg',
    },
  },
  striker: {
    id: 'striker',
    name: 'Striker Tank',
    desc: 'Main battle tank. Good all-rounder.',
    cost: 800,
    buildTime: 12,
    hp: 420,
    speed: 5.2,
    turnRate: 2.6,
    armor: 'heavy',
    sight: 16,
    radius: 1.3,
    producer: 'factory',
    requires: ['factory'],
    infantry: false,
    turret: true,
    weapon: {
      damage: 46,
      range: 15,
      cooldown: 1.6,
      projectile: 'shell',
      speed: 70,
      splash: 1.2,
      mult: M(0.5, 1, 1, 0.9),
      sound: 'cannon',
    },
  },
  titan: {
    id: 'titan',
    name: 'Titan Siege Tank',
    desc: 'Heavy twin-cannon tank. Needs Uplink.',
    cost: 1600,
    buildTime: 20,
    hp: 950,
    speed: 3.6,
    turnRate: 1.8,
    armor: 'heavy',
    sight: 17,
    radius: 1.7,
    producer: 'factory',
    requires: ['factory', 'uplink'],
    infantry: false,
    turret: true,
    weapon: {
      damage: 68,
      range: 17,
      cooldown: 2.1,
      projectile: 'shell',
      speed: 75,
      splash: 2,
      mult: M(0.6, 1, 1, 1.1),
      sound: 'heavyCannon',
      salvo: 2,
    },
  },
  harvester: {
    id: 'harvester',
    name: 'Harvester',
    desc: 'Gathers Lumenite crystals for credits.',
    cost: 1400,
    buildTime: 14,
    hp: 650,
    speed: 4,
    turnRate: 2.2,
    armor: 'heavy',
    sight: 10,
    radius: 1.6,
    producer: 'factory',
    requires: ['factory', 'refinery'],
    infantry: false,
    turret: false,
  },
};

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  hq: {
    id: 'hq',
    name: 'Command Center',
    desc: 'Heart of your base. Builds structures.',
    cost: 3000,
    buildTime: 30,
    hp: 2400,
    size: [3, 3],
    power: 20,
    sight: 22,
    requires: [],
    category: 'structure',
    buildable: false,
  },
  power: {
    id: 'power',
    name: 'Fusion Plant',
    desc: 'Generates +100 power.',
    cost: 300,
    buildTime: 7,
    hp: 650,
    size: [2, 2],
    power: 100,
    sight: 8,
    requires: ['hq'],
    category: 'structure',
    buildable: true,
  },
  refinery: {
    id: 'refinery',
    name: 'Refinery',
    desc: 'Processes Lumenite. Includes a Harvester.',
    cost: 2000,
    buildTime: 14,
    hp: 1100,
    size: [3, 3],
    power: -40,
    sight: 10,
    requires: ['power'],
    category: 'structure',
    buildable: true,
  },
  barracks: {
    id: 'barracks',
    name: 'Barracks',
    desc: 'Trains infantry.',
    cost: 300,
    buildTime: 7,
    hp: 700,
    size: [2, 2],
    power: -20,
    sight: 9,
    requires: ['power'],
    category: 'structure',
    buildable: true,
  },
  factory: {
    id: 'factory',
    name: 'War Factory',
    desc: 'Builds vehicles.',
    cost: 2000,
    buildTime: 16,
    hp: 1400,
    size: [3, 3],
    power: -30,
    sight: 10,
    requires: ['refinery'],
    category: 'structure',
    buildable: true,
  },
  uplink: {
    id: 'uplink',
    name: 'Uplink Array',
    desc: 'Enables the tactical map and Titans.',
    cost: 1000,
    buildTime: 11,
    hp: 800,
    size: [2, 2],
    power: -40,
    sight: 14,
    requires: ['refinery'],
    category: 'structure',
    buildable: true,
  },
  tower: {
    id: 'tower',
    name: 'Guard Tower',
    desc: 'Rapid-fire defensive gun.',
    cost: 500,
    buildTime: 7,
    hp: 500,
    size: [1, 1],
    power: -10,
    sight: 15,
    requires: ['barracks'],
    category: 'defense',
    buildable: true,
    weapon: {
      damage: 13,
      range: 14,
      cooldown: 0.3,
      projectile: 'bullet',
      speed: 0,
      splash: 0,
      mult: M(1.2, 0.8, 0.35, 0.3),
      sound: 'mg',
    },
  },
  cannon: {
    id: 'cannon',
    name: 'Prism Lance',
    desc: 'Charged crystal laser. Needs Uplink & power.',
    cost: 1500,
    buildTime: 14,
    hp: 750,
    size: [1, 1],
    power: -60,
    sight: 19,
    requires: ['uplink'],
    category: 'defense',
    buildable: true,
    weapon: {
      damage: 140,
      range: 19,
      cooldown: 3,
      projectile: 'laser',
      speed: 0,
      splash: 1,
      mult: M(1, 1, 0.9, 0.8),
      sound: 'laser',
    },
  },
};

export const TEAM_INFO = [
  { name: 'Aegis Directorate', color: 0x3d8bff, accent: 0x8ad1ff },
  { name: 'Crimson Ascendancy', color: 0xe0303a, accent: 0xff8a5c },
] as const;
