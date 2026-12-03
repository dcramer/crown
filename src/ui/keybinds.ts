/**
 * The player's key bindings, saved between visits: the field's shortcut keys (the ones listed in
 * ./controls.ts) and, when the command card is set to go by position, its nine slot keys. Keys are
 * KeyboardEvent.code values (where the key sits, not what it prints), so a binding means the same
 * key on any keyboard layout.
 *
 * The camera keys (WASD and the arrows), the group digits and Esc are fixed. Binding a key that
 * another binding holds swaps the two, so no two bindings ever share a key.
 *
 * The default is every modern RTS's hands (StarCraft II, Warcraft III, Age of Empires IV): A attacks, S stops,
 * H holds, P patrols, M moves, and the camera scrolls on the arrows, the screen edge and a middle drag. The WASD
 * preset puts the camera on WASD instead and moves the orders off it (F attacks, X stops, T holds).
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
  /** The camera on WASD, the orders moved off it. */
  wasd: boolean;
}
const KEY = 'crown.keys.v2';
/** Before the standard keys were the default: its bindings carry over, its preset doesn't (it couldn't tell a choice from the old default). */
const OLD = 'crown.keys.v1';
const saved: Saved = load();

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { binds: {}, grid: false, wasd: false, ...(JSON.parse(raw) as Partial<Saved>) };
    const old = localStorage.getItem(OLD);
    if (old) {
      const { binds = {}, grid = false } = JSON.parse(old) as Partial<Saved>;
      return { binds, grid, wasd: false };
    }
  } catch {
    // private mode or corrupt data: the defaults
  }
  return { binds: {}, grid: false, wasd: false };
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

export const wasdKeys = () => saved.wasd;
export function setWasdKeys(on: boolean) {
  saved.wasd = on;
  save();
}

/** The unit orders' card keys: the standard's, or the WASD preset's. */
const ORDERS = {
  standard: { move: 'M', stop: 'S', attack: 'A', patrol: 'P', stand: 'H' },
  wasd: { move: 'M', stop: 'X', attack: 'F', patrol: 'P', stand: 'T' },
};
export type Order = keyof typeof ORDERS.standard;
export const orderKey = (o: Order) => ORDERS[saved.wasd ? 'wasd' : 'standard'][o];
/** The letters the orders hold, which a command's name-letter hotkey skips where it can. */
export const orderLetters = () => Object.values(ORDERS[saved.wasd ? 'wasd' : 'standard']).join('');
/** The letters that pan the camera: none by default (the arrows, the edge and a middle drag do), or WASD. */
export const cameraLetters = () => (saved.wasd ? 'WASD' : '');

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
  if (RESERVED.test(code)) return { ok: false, why: `${keyLabel(code)} is fixed (orders or camera, groups or Esc)` };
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
  saved.wasd = false;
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
