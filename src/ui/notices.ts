/**
 * Per-people parody lines for notices and the end screen (docs/PARODY-BACKLOG.md #1, #2, #4, #6, #14).
 * Presentation only: these read game state and never write it, and variants are picked with
 * Math.random, never srand(), so a line one player sees can't change the other's sim.
 */
import { BUILDING_NAMES, UNIT_NAMES, type Faction } from '../core/defs';

const pick = <T>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];

/** #1: what a people's workers say when a building is finished. They all say it. They hate that. */
const WORK_DONE: Record<Faction, readonly string[]> = {
  crown: ["It's finished, my lord.", 'Work complete. As ever.', 'Done, my lord. The Villeins would like a word.'],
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
    wild: `The wood can feed no more. Grow more ${b.farm}s.`,
    well: `The grid can keep no more. Raise a ${b.leywell} or a ${b.hall}.`,
    rime: `The Overmaw can carry no more of us. Hatch more ${UNIT_NAMES.rime.scout}s.`,
    coin: `No more stew, boss. Pitch another ${b.farm}.`,
  };
  return `Not enough supply. ${line[f]}`;
}

/** What to make for more supply, said short where a queue waits on it ("Build a House"). */
export function supplyRemedy(f: Faction) {
  const b = BUILDING_NAMES[f];
  const line: Record<Faction, string> = {
    crown: `Build a ${b.farm}`,
    horn: `Buy a ${b.farm}`,
    wild: `Grow a ${b.farm}`,
    well: `Raise a ${b.leywell}`,
    rime: `Hatch an ${UNIT_NAMES.rime.scout}`,
    coin: `Pitch a ${b.farm}`,
  };
  return line[f];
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

/**
 * "Not enough gold", the genre's most-heard line, with a people's aside: at most one in 20 seconds,
 * so the plain notice stays the one you read a hundred times.
 */
const BROKE: Record<Faction, { gold: readonly string[]; oil: readonly string[] }> = {
  crown: { gold: ['The coffers are bare, my lord.', 'Begging your pardon, my lord: the treasury is empty.'], oil: ['The Monks are still at their prayers.'] },
  horn: { gold: ['Raid someone.', 'Take it from them.'], oil: ['The spirits want more.'] },
  wild: { gold: ["The wood can't help you there.", 'Gold does not grow. We checked.'], oil: ['The wellspring is low. It will rise.'] },
  well: { gold: ['Measure twice, spend once.', 'The ledger does not balance.'], oil: ['Pressure is low.'] },
  rime: { gold: ['We will wait for it.', 'Patience.'], oil: ['The cold is gathering. Wait.'] },
  coin: { gold: ['Not on credit, boss.', 'Cash first, boss.'], oil: ['No aether on the books, boss.'] },
};
let brokeAt = -1e9;

export function notEnough(f: Faction, lack: 'gold' | 'oil') {
  const plain = `Not enough ${lack === 'oil' ? 'aether' : lack}`;
  const now = performance.now();
  if (now - brokeAt < 20000) return plain;
  brokeAt = now;
  return `${plain}. ${pick(BROKE[f][lack])}`;
}

/** A farm lost: the supply it kept, said plainly. */
export const destroyed = (name: string, feeds: number) => (feeds > 0 ? `${name} destroyed. ${feeds === 4 ? 'Four' : feeds} go hungry.` : `${name} destroyed`);

/** The forge's tiers ("+1") do exactly what they say. */
const FORGED = /^(melee|armor|ranged)[12]$/;
export const researched = (key: string, name: string) => `Research complete: ${name}${FORGED.test(key) ? '. As advertised.' : ''}`;

/** A seat upgraded in place: scaffolding went up round the hall and nobody left. */
export const upgraded = (name: string, seat: boolean) => `Upgrade complete: ${name}${seat ? '. Nobody moved out.' : ''}`;

/** Floating gold: once a match, when the treasury has sat full for a minute. */
const HOARD: Record<Faction, string> = {
  crown: 'The treasury is full, my lord. Gold buys nothing in a vault.',
  horn: 'Gold piles up. Spend it.',
  wild: 'The gold sits. It does not grow there either.',
  well: 'The treasury is at pressure. Release some.',
  rime: 'We hold much gold. Even we would spend it.',
  coin: 'Boss, money in a chest earns nothing.',
};
const HOARD_GOLD = 4000;
const HOARD_FOR = 60;
let hoard = { game: null as object | null, since: -1, said: false };

/** Called from the HUD's tick: reads the local purse, never writes it. */
export function watchHoard(game: object, f: Faction, gold: number, time: number, say: (text: string) => void) {
  if (hoard.game !== game) hoard = { game, since: -1, said: false };
  if (hoard.said) return;
  if (gold < HOARD_GOLD) return void (hoard.since = -1);
  if (hoard.since < 0) hoard.since = time;
  else if (time - hoard.since > HOARD_FOR) {
    hoard.said = true;
    say(HOARD[f]);
  }
}
