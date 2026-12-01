/**
 * Per-people parody lines for notices and the end screen (docs/PARODY-BACKLOG.md #1, #2, #4, #6, #14).
 * Presentation only: these read game state and never write it, and variants are picked with
 * Math.random, never srand(), so a line one player sees can't change the other's sim.
 */
import { BUILDING_NAMES, type Faction } from '../core/defs';

const pick = <T>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];

/** #1: what a people's workers say when a building is finished. They all say it. They hate that. */
const WORK_DONE: Record<Faction, readonly string[]> = {
  crown: ["It's finished, my lord.", 'Work complete. As ever.', 'Done, my lord. The serfs would like a word.'],
  horn: ['Done. What next?', 'It stands.', 'Work done. Still a drudge.'],
  wild: ['It has grown.', 'It has taken root.', 'It grew. We watched.'],
  well: ['Laid true.', 'Within tolerance.', 'Built properly. For once.'],
  rime: ['It is done. We waited.', 'It stands. It is cold.', 'Done. Slowly.'],
  coin: ['Done and billed.', "Built, boss. That's extra.", 'Finished. Invoice to follow.'],
};

export const workDone = (f: Faction, name: string) => `${name} complete: "${pick(WORK_DONE[f])}"`;

/** #2: the supply cap, in each people's own words; the remedy always names the real building. */
export function lowSupply(f: Faction) {
  const b = BUILDING_NAMES[f];
  const line: Record<Faction, string> = {
    crown: `The men are hungry, my lord. More ${b.farm}s.`,
    horn: `The pens are empty. Dig more ${b.farm}s.`,
    wild: `The bowers are bare. Plant more ${b.farm}s.`,
    well: `The grid can keep no more. Raise a ${b.leywell} or a ${b.hall}.`,
    rime: `The Mouth can keep no more of us. Raise a ${b.farm}.`,
    coin: `No more stew, boss. Pitch another ${b.farm}.`,
  };
  return `Not enough supply. ${line[f]}`;
}

/** #4: the herald, on the third alarm in a minute, is tired too. */
const STILL_ATTACKED = ['Yes. Still under attack.', 'Under attack. Again.', 'The herald notes, once more, an attack.'];

export const attackNotice = (building: boolean, repeat: number) =>
  repeat >= 2 ? pick(STILL_ATTACKED) : building ? 'Our town is under attack' : 'Our soldiers are under attack';

/** #6: the one prerequisite nobody can justify (the seat's last tier wants the archery yard). */
export const shrug = (upgradeTo: string, missing: readonly string[]) => (upgradeTo === 'castle' && missing.includes('mill') ? '. Nobody knows why.' : '');

/** #8: the first blow from a rival player before minute four. */
export const RUSH = 'That was quick.';

/** #16: the Hard computer's mines really do pay more; the end screen admits it. */
export const hadHelp = (bonus: number) => (bonus >= 1.3 ? `They had help: the Hard computer gathers ${Math.round((bonus - 1) * 100)}% more.` : '');

/** #14: the beaten side's last word on the end screen. */
const GG: Record<Faction, string> = {
  crown: 'Good war.',
  horn: 'Good meat.',
  wild: 'Well grown.',
  well: 'Good flow.',
  rime: 'We will wait.',
  coin: 'Good business.',
};

export const lastWord = (f: Faction, people: string) => `${people}: "${GG[f]}"`;
