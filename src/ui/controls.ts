/** The controls, written once: the field manual (F1) and the codex's Controls page both read this. */
import { SPELLS, SPELL_NAMES, type SpellKey } from '../core/defs';
import { bound, classicKeys, keyLabel, keyWord, orderKey, type Action } from './keybinds';

const AUTO = (Object.keys(SPELLS) as SpellKey[]).filter((s) => SPELLS[s].auto).map((s) => SPELL_NAMES[s]);

/** An action's key as the player has it bound (./keybinds.ts), a lone stop by its name. */
const k = (a: Action) => keyWord(keyLabel(bound(a)));

/** Built on each call, so a rebound key shows as bound. */
export const controls = (): { title: string; keys: [string, string][] }[] => [
  {
    title: 'Selecting',
    keys: [
      ['Left click / drag', 'Select units (a box takes the soldiers over the workers)'],
      ['Shift + click', 'Add to or drop from the selection'],
      ['Double click', 'Every one of its kind on screen: soldiers, or barracks to train from together'],
      [`${k('cycle')} / Shift + ${k('cycle')}`, 'Through the unit types in a mixed selection: the command card follows the highlighted type'],
      ['Ctrl + 1-9 / 1-9', 'Assign / recall a group (tap twice to jump to it)'],
      [k('idle'), `Next idle worker (Ctrl + ${k('idle')} for all of them)`],
      [k('army'), 'Select the whole army (tap twice to jump to it)'],
    ],
  },
  {
    title: 'Orders',
    keys: [
      ['Right click', 'Move, attack, follow a friend, raise works on a vein or ley stones, staff works and wells, repair'],
      ['Shift + right click', 'Queue the order after the ones already given; held Shift shows the waypoints'],
      ['Shift + a targeted order', 'Queue it and keep the order open for the next target'],
      [['move', 'stop', 'attack', 'patrol', 'stand'].map((o) => orderKey(o as 'move')).join(' / '), 'Move, Stop, Attack, Patrol, Stand Ground (the command card)'],
      ['Command card', 'Buttons and their hotkeys (shown on each button)'],
      ['Right click a spell', `Let it cast itself on a fitting target in range (the button glows): ${AUTO.slice(0, -1).join(', ')} and ${AUTO.at(-1)}`],
      ['Several barracks', 'Each order goes to the one with the shortest queue; right-click sets every rally point'],
    ],
  },
  {
    title: 'The field',
    keys: [
      [classicKeys() ? 'Arrows, screen edge, middle drag' : 'WASD, arrows, screen edge, middle drag', 'Scroll the map'],
      ['Wheel', 'Zoom'],
      [`Alt + click, or ${k('ping')} then click`, 'Ping the map or the minimap for your allies (three in five seconds)'],
      [k('alert'), 'Jump to the latest alert, an attack or finished work; again for the one before (to the selection when all is quiet)'],
      [k('prodTab'), 'Fold or open the production tab: what is being made, the research under way, the army by kind'],
      [k('warTable') === 'Backtick' ? 'Backtick ` (below Esc)' : k('warTable'), 'The war table'],
      [`${k('faster')} / ${k('slower')}`, 'Game speed'],
      [k('pause'), 'Pause the game, and again to play on (not online)'],
      [`${k('manual')} / ${k('menu')}`, 'Field manual / game menu'],
    ],
  },
];

export function controlsHtml(groups = controls(), heading = 'h3') {
  return groups.map((g) => `<${heading}>${g.title}</${heading}><dl>${g.keys.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`).join('');
}
