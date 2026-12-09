// What the generated art covers: the Empire's looks and its buildings in each Age they show.
// (`variant`: the look play draws, Looks.ts unitVariant / empireUnits.ts EMPIRE_LOOKS: the Militia is the melee's look 0,
// the Archer the ranged's look 1; `id` names the sheet, the key alone for a unit's first look)
const looks = (key, ns) => ns.map((n, i) => ({ id: i ? `${key}-${n}` : key, key, variant: n ? String(n) : '' }));
// (the Trebuchet and the wall stay ours this round, the Empire owner's ruling)
export const ROSTER = {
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
