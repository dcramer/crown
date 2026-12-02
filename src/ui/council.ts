/**
 * The War Council's shared parts, laid out alike by the home screen (./title.ts) and the online room
 * (./Lobby.ts): the mode and the seat count over the seats in their team boxes, the map column at the right
 * (its preview, layout and the match options), and the ‹ › cycler every choice is made with (docs/LOBBY.md).
 */
import { TEAM_CSS } from '../pixel/palette';

export type CycleKey = 'mode' | 'map' | 'n' | 'speed' | 'together' | 'lock' | 'delay' | 'who' | 'f' | 'team';

/** The map preview's size in art pixels. */
export const MAP = 160;

// ---------------------------------------------------------------------------
// a cycler: one field, its value between ‹ and ›

export const cycler = (k: CycleKey, label: string) =>
  `<div class="fe-cycle" data-k="${k}"><button class="prev" tabindex="-1" aria-label="Previous">‹</button><button class="val" aria-label="${label}"></button><button class="next" tabindex="-1" aria-label="Next">›</button></div>`;
/** Set a cycler's value; a fixed one shows its value with no arrows (your own seat, a map's only count). */
export function setCycler(host: HTMLElement, k: CycleKey, html: string, live: boolean) {
  const c = host.querySelector<HTMLElement>(`.fe-cycle[data-k="${k}"]`)!;
  const v = c.querySelector<HTMLButtonElement>('.val')!;
  if (v.innerHTML !== html) v.innerHTML = html;
  c.classList.toggle('fixed', !live);
  v.tabIndex = live ? 0 : -1;
}

// ---------------------------------------------------------------------------
// the body

const OPTS: [CycleKey, string, string][] = [
  ['speed', 'Speed', 'Game speed'],
  ['together', 'Teams together', 'Allies take neighbouring halls, or the teams alternate round the map'],
  ['lock', 'Lock teams', 'Only the host moves people between teams'],
  ['delay', 'Watch delay', 'How far behind the battle the watchers see it, so none can scout for a friend'],
];

export const councilBody = (left = '') => `
  <div class="fe-body">
    <div class="fe-left">
      <div class="fe-grid fe-mapsel"><span class="lbl">Mode</span>${cycler('mode', 'The game mode')}<span class="lbl">Players</span>${cycler('n', 'How many play')}</div>
      <div class="fe-well"></div>
      ${left}
    </div>
    <div class="fe-mapcol">
      ${cycler('map', 'The map')}
      <figure class="fe-map"><canvas width="${MAP}" height="${MAP}"></canvas></figure>
      <p class="fe-cap"></p>
      <div class="fe-layout"><span class="lbl">Layout</span><b></b><button class="sec reroll" title="Lay out the veins, villages and lairs afresh (the land stays)">Reroll</button></div>
      <div class="fe-grid fe-opts">${OPTS.map(([k, name, tip]) => `<div class="fe-opt" data-o="${k}" title="${tip}"><span class="lbl">${name}</span>${cycler(k, name)}</div>`).join('')}</div>
    </div>
  </div>`;

/** Show a match option (or hide it, where it means nothing), with its value. */
export function setOpt(host: HTMLElement, k: CycleKey, html: string, live: boolean, shown = true) {
  const o = host.querySelector<HTMLElement>(`.fe-opt[data-o="${k}"]`)!;
  o.hidden = !shown;
  if (shown) setCycler(o, k, html, live);
}

// ---------------------------------------------------------------------------
// the seats, in their team boxes

export interface SeatView {
  i: number;
  /** Its side (its colour, and its hall in the preview), -1 when it sits out. */
  side: number;
  who: string;
  whoLive: boolean;
  f: string;
  fLive: boolean;
  /** A custom split's team picker. */
  team?: string;
  teamLive?: boolean;
  /** Online: where the seat stands (host, ready, not yet), or a Sit button (html). */
  state?: string;
  me?: boolean;
  tip?: string;
}
export interface BoxView {
  key: string;
  /** Its heading (html). */
  title: string;
  seats: SeatView[];
}

/**
 * Draw the boxes into `well`. The rows are rebuilt only when the boxes' shape changes (a mode, a seat count, a
 * seat moving team), and the focused control is found again after, so the keys keep their place.
 */
export function renderBoxes(well: HTMLElement, boxes: BoxView[], o: { team: boolean; state: boolean }) {
  const shape = `${+o.team}${+o.state}|${boxes.map((b) => `${b.key}:${b.seats.map((s) => s.i)}`).join('|')}`;
  if (well.dataset.shape !== shape) {
    const at = document.activeElement?.closest<HTMLElement>('.fe-seat .fe-cycle');
    const was = at && well.contains(at) ? { i: at.closest<HTMLElement>('.fe-seat')!.dataset.i, k: at.dataset.k } : null;
    well.dataset.shape = shape;
    well.classList.toggle('teams', o.team);
    well.classList.toggle('states', o.state);
    const cols = `<div class="fe-grid fe-cols"><span></span><span>Who</span><span>People</span>${o.team ? '<span>Team</span>' : ''}${o.state ? '<span></span>' : ''}</div>`;
    well.innerHTML =
      cols +
      boxes
        .map(
          (b) =>
            `<section class="fe-box" data-box="${b.key}"><header class="fe-box-head"></header>${b.seats
              .map(
                (s) =>
                  `<div class="fe-grid fe-seat" data-i="${s.i}"><i class="chip"></i>${cycler('who', `Who sits in seat ${s.i + 1}`)}${cycler('f', `Seat ${s.i + 1}'s people`)}${o.team ? cycler('team', `Seat ${s.i + 1}'s team`) : ''}${o.state ? '<span class="state"></span>' : ''}</div>`,
              )
              .join('')}</section>`,
        )
        .join('');
    if (was) well.querySelector<HTMLElement>(`.fe-seat[data-i="${was.i}"] .fe-cycle[data-k="${was.k}"] .val`)?.focus({ preventScroll: true });
  }
  for (const b of boxes) {
    const box = well.querySelector<HTMLElement>(`.fe-box[data-box="${b.key}"]`)!;
    box.querySelector('.fe-box-head')!.innerHTML = `<span>${b.title}</span>`;
    for (const s of b.seats) {
      const row = box.querySelector<HTMLElement>(`.fe-seat[data-i="${s.i}"]`)!;
      row.classList.toggle('closed', s.side < 0);
      row.classList.toggle('me', !!s.me);
      row.querySelector<HTMLElement>('.chip')!.style.background = s.side < 0 ? 'transparent' : TEAM_CSS[s.side];
      row.title = s.tip ?? '';
      setCycler(row, 'who', s.who, s.whoLive);
      setCycler(row, 'f', s.f, s.fLive);
      if (o.team) setCycler(row, 'team', s.team ?? '', !!s.teamLive);
      const st = row.querySelector<HTMLElement>('.state');
      if (st && st.innerHTML !== (s.state ?? '')) st.innerHTML = s.state ?? '';
    }
  }
}

/** The seat indices in each team's box: a preset's two halves, free for all's one box, a custom split's teams. */
export function boxesOf(per: number | undefined, ffa: boolean, n: number, team: (i: number) => number): { key: string; title: string; seats: number[] }[] {
  const all = Array.from({ length: n }, (_, i) => i);
  if (per)
    return [1, 2].map((t) => ({ key: String(t), title: `Team <span class="num">${t}</span>`, seats: all.filter((i) => team(i) === t) }));
  if (ffa) return [{ key: 'ffa', title: 'Every side for itself', seats: all }];
  const teams = [...new Set(all.map(team))].sort((a, b) => a - b);
  return teams.map((t) => ({ key: String(t), title: `Team <span class="num">${t}</span>`, seats: all.filter((i) => team(i) === t) }));
}
