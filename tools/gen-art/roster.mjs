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

// the Company of Zeroes: each man of each squad (`m0`…, render/companyLook.ts), the crewed guns (`gun`, the Powder Cart's
// `gun0` limbered and `gun1` set), the singles, and the Camp Wagon bare, with its seat and its cook pot (`seat`, `cook`);
// the prone, rising and crouching poses are drawn from the standing man (genArt.ts); the Pavise stays ours
const men = (key, n) => Array.from({ length: n }, (_, i) => ({ id: `${key}-m${i}`, key, variant: `m${i}` }));
const coin = {
  units: [
    ...men('worker', 3),
    ...men('melee', 5),
    ...men('ranged', 3),
    ...men('ribald', 2),
    { id: 'ribald-gun', key: 'ribald', variant: 'gun' },
    ...men('siege', 2),
    { id: 'siege-gun0', key: 'siege', variant: 'gun0' },
    { id: 'siege-gun1', key: 'siege', variant: 'gun1' },
    ...men('sapper', 2),
    ...men('cavalry', 2),
    ...['caster', 'captain', 'lairbreaker', 'shearman', 'air', 'scout', 'camp'].map((key) => ({ id: key, key, variant: '' })),
    { id: 'camp-seat', key: 'camp', variant: 'seat' },
    { id: 'camp-cook', key: 'camp', variant: 'cook' },
  ],
  buildings: ['hall', 'keep', 'castle', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'workshop', 'tower', 'farm', 'mineworks'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
};

// the world's creatures and sites (no people's: `neutral` in defs.ts, drawn from the Empire's table). At 4× a site's
// state (a held Watching Stone, a Rockfall's cracks, a Bright Seam, a market, a den's grade) is drawn as its own look,
// inpainted where ours changes (genArt.ts `genSiteDrawn`); `v` is links, `stage` a vein running thin or worked out
const neutral = {
  units: ['critter', 'troll', 'warg', 'pedlar'].map((key) => ({ id: key, key, variant: '' })),
  buildings: [
    ...['goldmine', 'village', 'pumphouse', 'watchfire', 'mendinghouse', 'leystone', 'watchstone', 'rocks', 'bridge', 'lair', 'crate', 'relic'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
    { id: 'goldmine-1', key: 'goldmine', age: 0, v: 1 },
    { id: 'goldmine-0-thin', key: 'goldmine', age: 0, stage: 'thin' },
    { id: 'goldmine-0-spent', key: 'goldmine', age: 0, stage: 'spent' },
    { id: 'watchstone-1', key: 'watchstone', age: 0, v: 1 },
    { id: 'rocks-1', key: 'rocks', age: 0, v: 1 },
    { id: 'rocks-2', key: 'rocks', age: 0, v: 2 },
    { id: 'goldmine-1-thin', key: 'goldmine', age: 0, v: 1, stage: 'thin' },
    { id: 'village-1', key: 'village', age: 0, v: 1 },
    ...[1, 2].map((v) => ({ id: `lair-${v}`, key: 'lair', age: 0, v })),
    // the map features drawn by hand (hero/neutral.ts), each state its own look: a shrine's relic on it (16) and held (1);
    // a wreck a golem (1) or a trebuchet, picked over (2); a ley site in the shallows a Black Seep
    ...['derrick', 'infirmary', 'spring', 'pool', 'wallow', 'door', 'post', 'muster', 'altar'].map((key) => ({ id: `${key}-0`, key, age: 0 })),
    ...[0, 1, 16, 17].map((v) => ({ id: `shrine-${v}`, key: 'shrine', age: 0, v })),
    ...[0, 1, 2, 3].map((v) => ({ id: `wreck-${v}`, key: 'wreck', age: 0, v })),
    { id: 'leystone-1', key: 'leystone', age: 0, v: 1 },
  ],
};

export const ROSTERS = { crown, horn, wild, well, rime, coin, neutral };
