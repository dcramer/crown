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
}

const KEY = 'crown.settings.v1';
const DEFAULTS: Settings = { master: 0.8, music: 0.6, sfx: 0.8, voices: 0.8, edgeScroll: true, scrollSpeed: 1 };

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
