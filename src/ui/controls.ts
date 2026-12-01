/** The controls, written once: the field manual (F1) and the codex's Controls page both read this. */
import { SPELLS, SPELL_NAMES, type SpellKey } from '../core/defs';

const AUTO = (Object.keys(SPELLS) as SpellKey[]).filter((s) => SPELLS[s].auto).map((s) => SPELL_NAMES[s]);

export const CONTROLS: { title: string; keys: [string, string][] }[] = [
  {
    title: 'Selecting',
    keys: [
      ['Left click / drag', 'Select units (a box takes the soldiers over the workers)'],
      ['Shift + click', 'Add to or drop from the selection'],
      ['Double click', 'Every one of its kind on screen: soldiers, or barracks to train from together'],
      ['Tab / Shift + Tab', 'Through the unit types in a mixed selection: the command card follows the highlighted type'],
      ['Ctrl + 1-9 / 1-9', 'Assign / recall a group (tap twice to jump to it)'],
      ['.', 'Next idle worker (Ctrl + . for all of them)'],
      ['F2', 'Select the whole army (tap twice to jump to it)'],
    ],
  },
  {
    title: 'Orders',
    keys: [
      ['Right click', 'Move, attack, follow a friend, raise works on a vein or ley stones, staff works and wells, repair'],
      ['Shift + right click', 'Queue the order after the ones already given; held Shift shows the waypoints'],
      ['Shift + a targeted order', 'Queue it and keep the order open for the next target'],
      ['Command card', 'Buttons and their hotkeys (shown on each button)'],
      ['Right click a spell', `Let it cast itself on a fitting target in range (the button glows): ${AUTO.slice(0, -1).join(', ')} and ${AUTO.at(-1)}`],
      ['Several barracks', 'Each order goes to the one with the shortest queue; right-click sets every rally point'],
    ],
  },
  {
    title: 'The field',
    keys: [
      ['WASD, arrows, screen edge, middle drag', 'Scroll the map'],
      ['Wheel', 'Zoom'],
      ['Space', 'Jump to the latest attack; again for the one before (to the selection when all is quiet)'],
      ['` (below Esc)', 'The war table'],
      ['+ / -', 'Game speed'],
      ['F1 / F10', 'Field manual / game menu'],
    ],
  },
];

export function controlsHtml(groups = CONTROLS, heading = 'h3') {
  return groups.map((g) => `<${heading}>${g.title}</${heading}><dl>${g.keys.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`).join('');
}
