/**
 * The room screen for a networked match (`/?room=<CODE>`): the second half of the home screen's War Council
 * (src/ui/title.ts), in its board, seat rows, ‹ › selectors and parchment map, which it borrows rather than
 * copies. The seats are the session's slots (src/net/session.ts): the host seats the computer, opens or
 * closes seats and rerolls the layout; each player picks their own people and team; up to four watch.
 * Everyone who opens the same link is in the same room, as in slag; the first to arrive hosts.
 */
import { ALL_FACTIONS, FACTIONS, type Faction } from '../core/defs';
import { MAX_OBSERVERS, TEAM_BASE, type LobbyState, type NetSession, type Slot } from '../net/session';
import { ROOM_ALPHABET } from '../net/signal-protocol';
import { TEAM_CSS } from '../pixel/palette';
import { mapFor } from '../world/maps';
import { mapLayout } from '../world/GameMap';
import { MAP, cycler, drawSeats, getArt, scales, setCycler, valeBase, type CycleKey } from './title';
import { pushLayer } from './layer';
import { shell } from '../shell';
import { touchOnly, WATCH_ONLY } from './touch';


/** A fresh room code: five characters players can read out to each other. */
export function newRoomCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join('');
}

export function playerName(): string {
  let n = localStorage.getItem('crown.name');
  if (!n) {
    n = `Lord ${['Aldric', 'Brann', 'Cedric', 'Dunmore', 'Edda', 'Fenwick', 'Garrow', 'Hale'][Math.floor(Math.random() * 8)]}`;
    localStorage.setItem('crown.name', n);
  }
  return n;
}

const STATUS: Record<string, string> = {
  connecting: 'Finding the room…',
  open: 'Connected',
  reconnecting: 'Reconnecting…',
  closed: 'Disconnected',
  unavailable: 'Online play is unavailable',
};

export class Lobby {
  readonly el: HTMLDivElement;
  private state: LobbyState | null = null;
  private pop: () => void;
  private mapKey = '';
  private mapBase: HTMLCanvasElement | null = null;
  private starts: { tx: number; tz: number }[] = [];
  private life = new AbortController();

  /** `leave` backs out to the title (the Leave button, or Esc). */
  constructor(
    private session: NetSession,
    private leave: () => void = () => shell.toTitle(),
  ) {
    this.el = document.createElement('div');
    this.el.className = 'fe room';
    this.el.setAttribute('style', getArt().vars);
    // the board is up at once, before the signaling server answers
    this.el.innerHTML = `<div class="fe-shade"></div>
      <main class="fe-board">
        <header class="fe-head"><h2>War Council</h2><span class="fe-status">Room <b class="code">${esc(session.room)}</b> · Finding the room…</span></header>
        <div class="fe-body">
          <div class="fe-left">
            <div class="fe-well">
              <div class="fe-grid fe-cols"><span></span><span>Who</span><span>People</span><span>Team</span></div>
              ${Array.from({ length: 8 }, (_, i) => `<div class="fe-grid fe-seat" data-slot="${i}" hidden><i class="chip"></i>${cycler('who', `Who sits in seat ${i + 1}`)}${cycler('f', `Seat ${i + 1}'s people`)}${cycler('team', `Seat ${i + 1}'s team`)}</div>`).join('')}
            </div>
            <p class="fe-watchers"><span></span><button class="sec" data-a="watch">Watch instead</button></p>
            <p class="fe-watchnote" hidden></p>
          </div>
          <div class="fe-mapcol">
            <h4 class="fe-maptitle"></h4>
            <figure class="fe-map"><canvas width="${MAP}" height="${MAP}"></canvas></figure>
            <p class="fe-cap"></p>
            <div class="fe-layout"><span class="lbl">Layout</span><b></b><button class="sec reroll" title="Lay out the veins, villages and lairs afresh (the land stays)">Reroll</button></div>
          </div>
        </div>
        <footer class="fe-foot fe-room-foot">
          <span class="lbl">Your name</span><input data-a="name" maxlength="24" spellcheck="false" aria-label="Your name"/>
          <span class="lbl">Invite</span><input data-a="link" readonly aria-label="Invite link"/><button class="sec" data-a="copy">Copy</button>
          <button class="sec" data-a="leave">Leave</button><button class="go start" disabled>Start Battle</button>
        </footer>
      </main>`;
    document.body.appendChild(this.el);
    const rescale = () => {
      const { u, px } = scales();
      this.el.style.setProperty('--u', `${u}px`);
      this.el.style.setProperty('--px', `${px}px`);
    };
    rescale();
    addEventListener('resize', rescale, { signal: this.life.signal });
    this.$('[data-a=leave]').onclick = () => this.leave();
    this.$('[data-a=copy]').onclick = () => void navigator.clipboard?.writeText(this.$<HTMLInputElement>('[data-a=link]').value);
    this.$('[data-a=watch]').onclick = () => this.state && session.watch(!this.state.watching);
    this.$('.start').onclick = () => session.start();
    this.$('.reroll').onclick = () => session.setLayout(1 + Math.floor(Math.random() * 9999));
    const name = this.$<HTMLInputElement>('[data-a=name]');
    name.value = playerName();
    name.onchange = () => {
      const n = name.value.trim().slice(0, 24);
      if (!n) return;
      localStorage.setItem('crown.name', n);
      session.rename(n);
    };
    this.$('.fe-well').addEventListener('click', (e) => {
      const t = e.target as Element;
      const c = t.closest<HTMLElement>('.fe-cycle');
      const row = t.closest<HTMLElement>('.fe-seat[data-slot]');
      if (c && row && !c.classList.contains('fixed')) this.step(Number(row.dataset.slot), c.dataset.k as CycleKey, t.closest('.prev') ? -1 : 1);
    });
    this.pop = pushLayer({ el: this.el, back: () => this.leave(), dismiss: () => this.close() });
    session.onLobby = (s) => this.render(s);
  }

  private $<T extends HTMLElement = HTMLElement>(sel: string) {
    return this.el.querySelector<T>(sel)!;
  }

  /** The ‹ › selectors: who sits in a seat (the host's call), their people and their team. */
  private step(i: number, k: CycleKey, d: number) {
    const s = this.state;
    const sl = s?.slots[i];
    if (!s || !sl) return;
    const mine = sl.kind === 'human' && sl.peer === s.self;
    const cycle = <T>(list: readonly T[], at: T) => list[(list.indexOf(at) + d + list.length) % list.length];
    if (k === 'who' && s.isHost && sl.kind !== 'human') {
      const next = cycle(WHO, sl.kind === 'ai' ? sl.ai : sl.kind);
      this.session.setSlot(i, next === 'open' || next === 'closed' ? { kind: next } : { kind: 'ai', ai: next });
    } else if (k === 'f' && (sl.kind === 'human' || sl.kind === 'ai')) {
      const f = cycle(ALL_FACTIONS, sl.faction);
      if (mine) this.session.pick(f);
      else if (s.isHost && sl.kind === 'ai') this.session.setSlot(i, { faction: f });
    } else if (k === 'team' && (sl.kind === 'human' || sl.kind === 'ai') && (mine || s.isHost)) {
      const team = cycle([0, 1, 2, 3, 4], sl.alliance >= TEAM_BASE ? sl.alliance - TEAM_BASE : 0);
      const alliance = team ? TEAM_BASE + team : i;
      if (mine) this.session.pick({ alliance });
      else this.session.setSlot(i, { alliance });
    }
  }

  /** A phone or tablet watches (./touch.ts): it gives up the seat the room hands it, once. */
  private readonly watchOnly = touchOnly();
  private askedToWatch = false;

  private render(s: LobbyState) {
    this.state = s;
    if (this.watchOnly) {
      if (s.status === 'open' && !s.watching && !this.askedToWatch && s.slots.length) {
        this.askedToWatch = true;
        this.session.watch(true);
      }
      const note = this.$('.fe-watchnote');
      note.hidden = false;
      note.textContent = s.watching || s.observers.length < MAX_OBSERVERS ? WATCH_ONLY : `${WATCH_ONLY} This room has no place left to watch from.`;
      this.$('[data-a=watch]').hidden = true;
      this.el.classList.add('watch-only');
    }
    const why = s.refused ?? (s.status === 'unavailable' ? `${STATUS.unavailable}${s.detail === 'unconfigured' ? ': this server has no signaling store set up' : s.detail ? ` (${s.detail})` : ''}` : '');
    const link = `${location.origin}${location.pathname}?room=${s.room}${new URLSearchParams(location.search).get('net') === 'bc' ? '&net=bc' : ''}`;
    this.$<HTMLInputElement>('[data-a=link]').value = link;
    // the seats: every filled slot, then (for the host) one closed slot after them to add another
    const lastFilled = s.slots.reduce((m, sl, i) => (sl.kind !== 'closed' ? i : m), 0);
    let side = 0;
    this.el.querySelectorAll<HTMLElement>('.fe-seat[data-slot]').forEach((row) => {
      const i = Number(row.dataset.slot);
      const sl: Slot | undefined = s.slots[i];
      row.hidden = !sl || (sl.kind === 'closed' && !(s.isHost && i === lastFilled + 1));
      if (!sl) return;
      const filled = sl.kind === 'human' || sl.kind === 'ai';
      const mine = sl.kind === 'human' && sl.peer === s.self;
      row.classList.toggle('closed', sl.kind === 'closed');
      row.classList.toggle('me', mine);
      row.querySelector<HTMLElement>('.chip')!.style.background = filled ? TEAM_CSS[side++] : 'transparent';
      // a person's seat shows their name (the column is narrow); who hosts and who you are go in the tooltip
      const who = sl.kind === 'human' ? esc(sl.name) : sl.kind === 'ai' ? WHO_NAME[sl.ai] : sl.kind === 'closed' ? '+ Add a seat' : WHO_NAME.open;
      setCycler(row, 'who', who, s.isHost && sl.kind !== 'human');
      row.title = sl.kind === 'human' ? [sl.name, i === 0 ? 'the host' : '', mine ? 'you' : ''].filter(Boolean).join(', ') : '';
      setCycler(row, 'f', filled ? FACTIONS[sl.faction].short : sl.kind === 'open' ? 'Their choice' : '', mine || (s.isHost && sl.kind === 'ai'));
      setCycler(row, 'team', filled ? (sl.alliance >= TEAM_BASE ? `Team <span class="num">${sl.alliance - TEAM_BASE}</span>` : 'No team') : '', filled && (mine || s.isHost));
    });
    this.$('.fe-watchers span').textContent = s.observers.length
      ? `Watching (${s.observers.length} of ${MAX_OBSERVERS}): ${s.observers.map((o) => (o.peer === s.self ? `${o.name} (you)` : o.name)).join(', ')}`
      : `Up to ${MAX_OBSERVERS} may watch`;
    this.$('[data-a=watch]').textContent = s.watching ? 'Take a seat' : 'Watch instead';
    // the host's map if it holds the seats, else the one they call for, with the host's layout
    const n = s.seats.length;
    const map = mapFor(Math.max(2, n), s.map);
    this.$('.fe-maptitle').textContent = map.name;
    this.$('.fe-cap').textContent = map.blurb;
    this.$('.fe-layout b').textContent = `#${s.layout}`;
    this.$('.reroll').hidden = !s.isHost;
    const key = `${map.id}:${n}:${s.layout}`;
    if (key !== this.mapKey) {
      this.mapKey = key;
      const m = mapLayout(s.layout, Math.max(2, n), map.id);
      this.starts = m.starts;
      this.mapBase = valeBase(m);
    }
    drawSeats(this.$<HTMLCanvasElement>('.fe-map canvas'), this.mapBase!, this.starts, n);
    // the head says where the room stands; Start is the host's
    const ready = s.ready === true;
    const where = why || (s.status !== 'open' ? STATUS[s.status] : s.isHost ? (ready ? `${n} sides on ${map.name}` : String(s.ready)) : s.watching ? 'You are watching: the host will start the battle' : 'The host will start the battle');
    this.$('.fe-status').innerHTML = `Room <b class="code">${esc(s.room)}</b> · ${esc(where)}`;
    const go = this.$<HTMLButtonElement>('.start');
    go.hidden = !s.isHost;
    go.disabled = !ready;
  }

  close() {
    this.life.abort();
    this.el.remove();
    this.pop();
  }
}

/** Who may sit in a slot that isn't a person's, in the order the host's ‹ › walks them. */
const WHO = ['open', 'closed', 'easy', 'normal', 'hard'] as const;
const WHO_NAME: Record<(typeof WHO)[number], string> = { open: 'Open seat', closed: 'Closed', easy: 'Easy AI', normal: 'Normal AI', hard: 'Hard AI' };

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
