/** Player settings, kept in localStorage so they survive reloads. */
export interface Settings {
  /** Volumes, 0..1. */
  master: number;
  music: number;
  sfx: number;
  voices: number;
  /** Scroll the camera when the pointer touches the screen edge. */
  edgeScroll: boolean;
  /** Camera scroll speed multiplier (keys and edge). */
  scrollSpeed: number;
  /** The in-game chrome's size (console, top bar, tooltips, tips, the HUD's dialogs): 0.85, 1, 1.25 or 1.5, or 0 for Auto (grows with the screen). */
  uiScale: number;
  /** Which health bars the field shows: the selection's, also every wounded one, or all. */
  healthBars: 'selected' | 'damaged' | 'always';
  /** Sides 3–7 wear colours told apart without red and green (read once per page load: pixel/palette.ts). */
  colourBlind: boolean;
}

const KEY = 'crown.settings.v1';
const DEFAULTS: Settings = { master: 0.8, music: 0.6, sfx: 0.8, voices: 0.8, edgeScroll: true, scrollSpeed: 1, uiScale: 0, healthBars: 'selected', colourBlind: false };

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    // private mode or corrupt data: fall back to defaults
  }
  return { ...DEFAULTS };
}

export const settings: Settings = load();
const subs = new Set<() => void>();

export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings[k] = v;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // storage full or blocked: the setting still applies for this visit
  }
  for (const f of subs) f();
}

/** Call `f` whenever a setting changes; returns an unsubscribe. */
export function onSettings(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}
