/**
 * The player's key bindings, saved between visits: the field's shortcut keys (the ones listed in
 * ./controls.ts) and, when the command card is set to go by position, its nine slot keys. Keys are
 * KeyboardEvent.code values (where the key sits, not what it prints), so a binding means the same
 * key on any keyboard layout.
 *
 * The camera keys (WASD and the arrows), the group digits and Esc are fixed. Binding a key that
 * another binding holds swaps the two, so no two bindings ever share a key.
 *
 * The Classic preset is WC2's hands: A attacks, S stops, H holds, P patrols, and the camera scrolls on the
 * arrows and the screen edge alone (WASD are the orders' then).
 */

export const ACTIONS = {
  menu: ['Game menu', 'F10'],
  manual: ['Field manual', 'F1'],
  alert: ['Jump to the latest alert', 'Space'],
  idle: ['Next idle worker', 'Period'],
  army: ['Select the army', 'F2'],
  cycle: ['Next unit type in the selection', 'Tab'],
  warTable: ['The war table', 'Backquote'],
  faster: ['Game speed up', 'Equal'],
  slower: ['Game speed down', 'Minus'],
  ping: ['Ping the map (then click; or Alt + click)', 'F3'],
  prodTab: ['Fold or open the production tab', 'F4'],
  pause: ['Pause the game (single player)', 'Pause'],
} as const;
export type Action = keyof typeof ACTIONS;

/** The card's slots in reading order (a 3×3 block beside the camera keys). */
const GRID = ['KeyR', 'KeyT', 'KeyY', 'KeyF', 'KeyG', 'KeyH', 'KeyV', 'KeyB', 'KeyN'];
export type Slot = `slot${number}`;
/** Any binding: a field shortcut or a card slot. */
export type Binding = Action | Slot;

const RESERVED = /^(Key[WASD]|Arrow\w+|Digit\d|Escape|Shift\w*|Control\w*|Alt\w*|Meta\w*|Enter|CapsLock|ContextMenu)$/;
/** Keys that print the same thing as a binding's key, so a numpad + works where = is bound. */
const ALIAS: Record<string, string> = { NumpadAdd: 'Equal', NumpadSubtract: 'Minus', NumpadDecimal: 'Period' };

interface Saved {
  binds: Partial<Record<Binding, string>>;
  /** Command card keys go by slot, not by the first free letter of each command's name. */
  grid: boolean;
  /** WC2's order keys, and no camera on WASD. */
  classic: boolean;
}
const KEY = 'crown.keys.v1';
const saved: Saved = load();

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { binds: {}, grid: false, classic: false, ...(JSON.parse(raw) as Partial<Saved>) };
  } catch {
    // private mode or corrupt data: the defaults
  }
  return { binds: {}, grid: false, classic: false };
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // storage blocked: the bindings still hold for this visit
  }
}

const fallback = (id: Binding) => (id.startsWith('slot') ? GRID[Number(id.slice(4))] : ACTIONS[id as Action][1]);
export const bound = (id: Binding): string => saved.binds[id] ?? fallback(id);
export const slotId = (i: number): Slot => `slot${i}`;
export const gridKeys = () => saved.grid;

export function setGridKeys(on: boolean) {
  saved.grid = on;
  save();
}

export const classicKeys = () => saved.classic;
export function setClassicKeys(on: boolean) {
  saved.classic = on;
  save();
}

/** The unit orders' card keys: Crown's own, or Classic's. */
const ORDERS = {
  crown: { move: 'M', stop: 'X', attack: 'F', patrol: 'P', stand: 'T' },
  classic: { move: 'M', stop: 'S', attack: 'A', patrol: 'P', stand: 'H' },
};
export type Order = keyof typeof ORDERS.crown;
export const orderKey = (o: Order) => ORDERS[saved.classic ? 'classic' : 'crown'][o];
/** The letters the orders hold, which a command's name-letter hotkey skips where it can. */
export const orderLetters = () => Object.values(ORDERS[saved.classic ? 'classic' : 'crown']).join('');
/** The letters that pan the camera: WASD, or none under Classic (the arrows and the edge do). */
export const cameraLetters = () => (saved.classic ? '' : 'WASD');

/** Whether this key press is the binding for `id`. */
export function pressed(e: KeyboardEvent, id: Action) {
  const b = bound(id);
  return e.code === b || ALIAS[e.code] === b;
}

/** Every binding, slots included even while the card goes by name, so switching to slots never makes a clash. */
const ALL: Binding[] = [...(Object.keys(ACTIONS) as Action[]), ...GRID.map((_, i) => slotId(i))];

/**
 * Bind `code` to `id`. A fixed key is refused (the reason comes back); a key another binding holds
 * is swapped, and that binding's id comes back so the dialog can say so.
 */
export function assign(id: Binding, code: string): { ok: false; why: string } | { ok: true; swapped?: Binding } {
  if (RESERVED.test(code)) return { ok: false, why: `${keyLabel(code)} is fixed (camera, groups or Esc)` };
  const old = bound(id);
  const other = ALL.find((o) => o !== id && bound(o) === code);
  saved.binds[id] = code;
  if (other) saved.binds[other] = old;
  save();
  return { ok: true, swapped: other };
}

export function resetKeys() {
  saved.binds = {};
  saved.grid = false;
  saved.classic = false;
  save();
}

/** Letters an action holds: the card's name-letter hotkeys skip them. */
export function letterTaken(ch: string) {
  const code = `Key${ch}`;
  return (Object.keys(ACTIONS) as Action[]).some((a) => bound(a) === code);
}

/** In position mode, each command's key is its slot's (cancel keeps Esc). Returns the same list. */
export function applyGrid<T extends { key: string } | null>(cmds: T[]): T[] {
  if (saved.grid) cmds.forEach((c, i) => c && c.key !== 'Escape' && (c.key = keyLabel(bound(slotId(i)))));
  return cmds;
}

/** The card slot this key press is, in position mode (else -1). */
export function slotPressed(e: KeyboardEvent) {
  if (!saved.grid) return -1;
  for (let i = 0; i < GRID.length; i++) if (bound(slotId(i)) === e.code) return i;
  return -1;
}

const NAMES: Record<string, string> = {
  Space: 'Space',
  Period: '.',
  Comma: ',',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Equal: '=',
  Minus: '-',
  Tab: 'Tab',
  Backspace: 'Bksp',
  Delete: 'Del',
  Insert: 'Ins',
};

/** How a key code is written on a key cap. */
/** A lone stop or comma vanishes in a sentence or on a key button: where there's room, its name. */
const WORDS: Record<string, string> = { '.': 'Full stop', ',': 'Comma', '/': 'Slash', ';': 'Semicolon', "'": 'Quote', '`': 'Backtick', '\\': 'Backslash' };
export const keyWord = (label: string) => WORDS[label] ?? label;

export function keyLabel(code: string) {
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}
