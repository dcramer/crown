// What the generated art covers, by people: the Empire's looks and its buildings in each Age they show; the Gnash's
// looks (the Rocket Spotter, the Hogvester's sledge empty and part full) and buildings (each Power Drum rig: `v`, links).
// (`variant`: the look play draws, Looks.ts unitVariant / empireUnits.ts EMPIRE_LOOKS: the Militia is the melee's look 0,
// the Archer the ranged's look 1; `id` names the sheet, the key alone for a unit's first look)
const looks = (key, ns) => ns.map((n, i) => ({ id: i ? `${key}-${n}` : key, key, variant: n ? String(n) : '' }));
// (the Trebuchet and the wall stay ours this round, the Empire owner's ruling)
const crown = {
  units: [
    { id: 'worker', key: 'worker', variant: '' },
    ...looks('melee', [0, 1, 2, 3]),
    ...looks('ranged', [1, 2, 3, 4]),
    { id: 'longbow', key: 'longbow', variant: '' },
    ...looks('caster', [0, 1, 2, 3]),
    ...looks('cavalry', [1, 2, 3, 4]),
    { id: 'lionknight', key: 'lionknight', variant: '' },
    { id: 'sapper', key: 'sapper', variant: '' },
  ],
  // each building in the Ages it can stand in (a Town Sentry built in a later Age stays a Town Sentry)
  buildings: [
    ...[
      ['hall', 0],
      ['keep', 1],
      ['castle', 2],
      ['farm', 0, 3],
      ['barracks', 0],
      ['mill', 1],
      ['smith', 1],
      ['stables', 1],
      ['arcane', 1],
      ['workshop', 1],
      ['chapel', 2],
      ['mineworks', 0],
      ['leywell', 0],
      ['tower', 1],
      ['guardtower', 1],
      ['cannontower', 1],
      ['fortress', 1],
      ['wonder', 2],
    ].flatMap(([key, from, v]) => [0, 1, 2, 3].filter((a) => a >= from).map((age) => ({ id: `${key}-${age}`, key, age, ...(v ? { v } : {}) }))),
  ],
};

const horn = {
  units: [
    ...['worker', 'melee', 'ranged', 'caster', 'sapper', 'oldtusk', 'borrowed', 'cavalry', 'siege', 'tusker', 'hogvester', 'tankard', 'camp', 'air', 'scout'].map((key) => ({ id: key, key, variant: '' })),
    { id: 'ranged-spotter', key: 'ranged', variant: 'spotter' },
    { id: 'hogvester-sledge0', key: 'hogvester', variant: 'sledge0' },
    { id: 'hogvester-sledge1', key: 'hogvester', variant: 'sledge1' },
  ],
  buildings: [
    ...['hall', 'keep', 'castle', 'barracks', 'refinery', 'mineworks', 'mill', 'smith', 'leywell', 'tower', 'cannontower', 'stables', 'arcane', 'aviary', 'workshop', 'chapel', 'guardtower'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
    ...[0, 1, 2, 3].map((v) => ({ id: `farm-${v}`, key: 'farm', age: 0, v })),
  ],
};

// the Night Elms: the Druid of the Clause in bear shape is its own key; an uprooted ancient walks as its building's tree
// (`variant` the building, Looks.ts unitVariant); the Moonwell's waning pools and the Bramble Hedge stay ours this round
const wild = {
  units: [
    ...['worker', 'melee', 'bear', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'scout', 'warden', 'priestess', 'treant'].map((key) => ({ id: key, key, variant: '' })),
    ...['hall', 'keep', 'castle', 'barracks', 'arcane', 'aviary', 'tower'].map((v) => ({ id: `ancient-${v}`, key: 'ancient', variant: v })),
  ],
  buildings: ['hall', 'keep', 'castle', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'chapel', 'tower', 'mineworks', 'leywell', 'farm'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
};

// the Supreme Council: every bot, Ashlar's suit and the Colossus; each building, the Mass Exactor also as its Mark II
// (`v` 1, Looks.ts linksOf); the Coping Wall and the Colossus's site stay ours this round
const well = {
  units: ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'golem', 'air', 'scout', 'sapper', 'councillor', 'colossus'].map((key) => ({ id: key, key, variant: '' })),
  buildings: [
    ...['hall', 'keep', 'castle', 'conduit', 'leywell', 'mineworks', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'workshop', 'wardstone', 'tower'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
    { id: 'mineworks-1', key: 'mineworks', age: 0, v: 1 },
  ],
};

// the Rimeswarm: every beast, the Drain also hauling (HAUL, Carry.ts), Hild and the Overmaw's Hand; each building and
// the Rime Tumour; the Ice Wall, larvae and cocoons stay ours this round
const rime = {
  units: [
    ...['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'scout', 'sapper', 'wearer', 'hild', 'hand'].map((key) => ({ id: key, key, variant: '' })),
    { id: 'worker-haul', key: 'worker', variant: 'haul' },
  ],
  buildings: ['hall', 'keep', 'castle', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'workshop', 'tower', 'mineworks', 'tumour'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
};

// (the Company's buildings first: its looks wait on the coordinator's call on its squads' men; the Pavise stays ours)
const coin = {
  units: [],
  buildings: ['hall', 'keep', 'castle', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'workshop', 'tower', 'farm', 'mineworks'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
};

export const ROSTERS = { crown, horn, wild, well, rime, coin };
