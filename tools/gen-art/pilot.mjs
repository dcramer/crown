// What the generated-art pilot covers: the Empire's three line units and three buildings in each Age they show.
export const PILOT = {
  // (`variant`: the look play draws, Looks.ts unitVariant: the Militia is the melee's look 0, the Archer the ranged's look 1)
  units: [
    { key: 'worker', variant: '' },
    { key: 'melee', variant: '' },
    { key: 'ranged', variant: '1' },
  ],
  buildings: [
    { id: 'hall-0', key: 'hall', age: 0 },
    { id: 'hall-1', key: 'hall', age: 1 },
    { id: 'keep-2', key: 'keep', age: 2 },
    { id: 'castle-3', key: 'castle', age: 3 },
    ...[0, 1, 2, 3].flatMap((age) => [
      { id: `barracks-${age}`, key: 'barracks', age },
      { id: `farm-${age}`, key: 'farm', age, v: 3 },
    ]),
  ],
};
