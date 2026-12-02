/**
 * Game modes: how a match's seats split into sides (docs/LOBBY.md). A mode picks the maps it may play (MapInfo
 * `min`, `max`, `sides`, `ffa`), how many sit, and each seat's team, and so its alliance id
 * (GameOptions.alliances). The home screen's War Council (src/ui/title.ts) and the online room
 * (src/net/session.ts, src/ui/Lobby.ts) both read it, so a local skirmish and a room set up alike.
 */
import { MAPS, type MapInfo } from './maps';

export type ModeId = '1v1' | '2v2' | '3v3' | '4v4' | 'teams' | 'ffa';
export interface Mode {
  id: ModeId;
  name: string;
  /** A preset: this many a side, two sides, the first `per` seats against the rest. */
  per?: number;
}

export const MODES: readonly Mode[] = [
  { id: '1v1', name: '1 v 1', per: 1 },
  { id: '2v2', name: '2 v 2', per: 2 },
  { id: '3v3', name: '3 v 3', per: 3 },
  { id: '4v4', name: '4 v 4', per: 4 },
  { id: 'teams', name: 'Custom teams' },
  { id: 'ffa', name: 'Free for all' },
];
export const modeById = (id: string | undefined): Mode => MODES.find((m) => m.id === id) ?? MODES[0];

/** Alliance ids: a team is TEAM_BASE + its number, shared; a seat on its own is its own seat index. */
export const TEAM_BASE = 100;
/** Teams a custom split may use (2v2v2v2 on eight seats). */
export const MAX_TEAMS = 4;

/**
 * Whether `mode` may play map `m`. A preset needs a map that holds its seats and splits them in two (a team
 * map of two sides, or an any-way map such as the Ring); free for all needs a map made for sides on their
 * own; custom teams takes any map of three seats or more that isn't made for every side alone.
 */
export function fits(mode: Mode, m: MapInfo): boolean {
  if (mode.per) {
    const n = mode.per * 2;
    if (n < m.min || n > m.max) return false;
    return mode.per === 1 || m.sides === 2 || (!m.sides && !m.ffa);
  }
  if (mode.id === 'ffa') return !m.sides && m.max > 2;
  return m.max > 2 && !m.ffa;
}

/** The maps `mode` plays, a preset's own team maps first (the any-way Ring after them). */
export const mapsFor = (mode: Mode) => MAPS.filter((m) => fits(mode, m)).sort((a, b) => (mode.per ? +!a.sides - +!b.sides : 0));

/** A mode's or team's name with its digits in the reading face (Cinzel's numerals read as letters). */
export const numbered = (name: string) => name.replace(/\d/g, '<span class="num">$&</span>');

/** How many may sit: a preset's own count, else the map's range (three or more). */
export function seatRange(mode: Mode, m: MapInfo): [number, number] {
  if (mode.per) return [mode.per * 2, mode.per * 2];
  return [Math.max(3, m.min), m.max];
}

/** A custom split's opening team for seat `i` of `n`: the map's own sides in seat order, else halves. */
export const defaultTeam = (m: MapInfo, i: number, n: number) => 1 + Math.floor((i * (m.sides ?? 2)) / Math.max(1, n));

/** Seat `i`'s team (0: on its own). `chosen` is a custom split's pick for the seat (0 for its default). */
export function teamOf(mode: Mode, m: MapInfo, i: number, n: number, chosen = 0): number {
  if (mode.per) return i < mode.per ? 1 : 2;
  if (mode.id === 'ffa') return 0;
  return chosen >= 1 && chosen <= MAX_TEAMS ? chosen : defaultTeam(m, i, n);
}

export const allianceOf = (team: number, i: number) => (team ? TEAM_BASE + team : i);

/**
 * The order the seats that play take the map's halls in: side 0 first. Teams together (or a map whose halls
 * split into fixed sides) seats each team in a run of neighbouring halls; apart, the teams alternate round
 * the map (A B A B), every hall flanked by foes. Stable, so the order is known in the lobby before the start.
 */
export function sideOrder(m: MapInfo, together: boolean, seats: { i: number; team: number }[]): number[] {
  const byTeam = [...seats].sort((a, b) => a.team - b.team);
  const teams = [...new Set(byTeam.map((s) => s.team))];
  if (together || m.sides || teams.length < 2 || teams.includes(0)) return byTeam.map((s) => s.i);
  const runs = teams.map((t) => byTeam.filter((s) => s.team === t));
  const out: number[] = [];
  for (let k = 0; out.length < seats.length; k++) for (const r of runs) if (r[k]) out.push(r[k].i);
  return out;
}
