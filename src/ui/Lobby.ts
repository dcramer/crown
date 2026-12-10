/**
 * The room screen for a networked match (`/?room=<CODE>`): the War Council (./council.ts, as the home screen
 * lays it out) for a room. The seats are the session's slots (src/net/session.ts) in their team boxes: the host
 * sets the mode, map, seat count and options, seats the computer, opens or closes seats and rerolls the layout;
 * each player picks their own people (and, in a custom split, their team), takes an open seat with Sit, and says
 * when they're ready; whoever finds no seat watches, up to MAX_OBSERVERS. Everyone who opens the same link is in
 * the same room, as in slag; the first to arrive hosts. docs/LOBBY.md has the design.
 */
import { ALL_FACTIONS, FACTIONS, PURSES, PURSE_KEYS } from '../core/defs';
import { SPEEDS } from '../core/tempo';
import { DELAYS, MAX_OBSERVERS, TEAM_BASE, type LobbyState, type NetSession, type RoomSettings, type Slot } from '../net/session';
import { ROOM_ALPHABET } from '../net/signal-protocol';
import { mapById } from '../world/maps';
import { mapLayout } from '../world/GameMap';
import { MAX_TEAMS, MODES, mapsFor, modeById, numbered, seatRange } from '../world/modes';
import { drawSeats, getArt, scales, valeBase } from './title';
import { boxesOf, councilBody, mapFacts, placeRules, renderBoxes, setCycler, setOpt, type CycleKey, type SeatView } from './council';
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
        ${councilBody(`<section class="fe-watchers"><header class="fe-box-head"><span></span><button class="sec" data-a="watch">Watch instead</button></header><p class="names"></p></section><p class="fe-watchnote" hidden></p>`)}
        <footer class="fe-foot fe-room-foot">
          <span class="lbl">Your name</span><input data-a="name" maxlength="24" spellcheck="false" aria-label="Your name"/>
          <button class="sec" data-a="copy">Copy Invite</button><button class="sec" data-a="leave">Leave</button><button class="go ready" hidden>Ready</button><button class="go start" disabled>Start Battle</button>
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
    this.$('[data-a=copy]').onclick = () => {
      const link = this.$('[data-a=copy]').title;
      if (navigator.clipboard) void navigator.clipboard.writeText(link);
      else prompt('Send your friends this link', link);
    };
    this.$('[data-a=watch]').onclick = () => this.state && session.watch(!this.state.watching);
    this.$('.start').onclick = () => session.start();
    this.$('.ready').onclick = () => {
      const me = this.mine();
      if (me) session.ready(!me.ready);
    };
    this.$('.reroll').onclick = () => session.setLayout(1 + Math.floor(Math.random() * 9999));
    const name = this.$<HTMLInputElement>('[data-a=name]');
    name.value = playerName();
    name.onchange = () => {
      const n = name.value.trim().slice(0, 24);
      if (!n) return;
      localStorage.setItem('crown.name', n);
      session.rename(n);
    };
    this.$('.fe-body').addEventListener('click', (e) => {
      const t = e.target as Element;
      const sit = t.closest<HTMLElement>('[data-sit]');
      if (sit) return session.sit(Number(sit.dataset.sit));
      const c = t.closest<HTMLElement>('.fe-cycle');
      if (!c || c.classList.contains('fixed')) return;
      const row = c.closest<HTMLElement>('.fe-seat[data-i]');
      this.step(row ? Number(row.dataset.i) : -1, c.dataset.k as CycleKey, t.closest('.prev') ? -1 : 1);
    });
    this.pop = pushLayer({ el: this.el, back: () => this.leave(), dismiss: () => this.close() });
    session.onLobby = (s) => this.render(s);
  }

  private $<T extends HTMLElement = HTMLElement>(sel: string) {
    return this.el.querySelector<T>(sel)!;
  }

  private mine() {
    const s = this.state;
    return s?.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === s.self);
  }

  /** The ‹ › selectors: the host's settings and who sits in a seat; anyone's own people and (custom) team. */
  private step(i: number, k: CycleKey, d: number) {
    const s = this.state;
    if (!s) return;
    const cycle = <T>(list: readonly T[], at: T) => list[(list.indexOf(at) + d + list.length) % list.length];
    const set = s.settings;
    if (i < 0) {
      if (!s.isHost) return;
      const change: Partial<RoomSettings> =
        k === 'mode' ? { mode: cycle(MODES, modeById(set.mode)).id }
        : k === 'map' ? { map: cycle(mapsFor(modeById(set.mode)).map((m) => m.id), set.map) }
        : k === 'n' ? { n: set.n + d }
        : k === 'speed' ? { speed: (set.speed + d + SPEEDS.length) % SPEEDS.length }
        : k === 'purse' ? { purse: cycle(PURSE_KEYS, set.purse) }
        : k === 'together' ? { together: !set.together }
        : k === 'lock' ? { lock: !set.lock }
        : k === 'delay' ? { delay: cycle(DELAYS, set.delay) }
        : k === 'listed' ? { listed: !set.listed }
        : {};
      if (k === 'n') {
        const [lo, hi] = seatRange(modeById(set.mode), mapById(set.map)!);
        change.n = lo + ((set.n - lo + d + (hi - lo + 1)) % (hi - lo + 1));
      }
      return this.session.setSettings(change);
    }
    const sl = s.slots[i];
    if (!sl) return;
    const mine = sl.kind === 'human' && sl.peer === s.self;
    if (k === 'who' && s.isHost && sl.kind !== 'human') {
      const next = cycle(WHO, sl.kind === 'ai' ? sl.ai : sl.kind);
      this.session.setSlot(i, next === 'open' || next === 'closed' ? { kind: next } : { kind: 'ai', ai: next });
    } else if (k === 'f' && (sl.kind === 'human' || sl.kind === 'ai')) {
      const f = cycle(ALL_FACTIONS, sl.faction);
      if (mine) this.session.pick(f);
      else if (s.isHost && sl.kind === 'ai') this.session.setSlot(i, { faction: f });
    } else if (k === 'team') {
      const team = cycle(TEAMS, teamNo(sl.alliance));
      const alliance = TEAM_BASE + team;
      if (mine && !s.isHost) this.session.pick({ alliance });
      else if (s.isHost) this.session.setSlot(i, { alliance });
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
    this.$('[data-a=copy]').title = link;
    const set = s.settings;
    const md = modeById(set.mode);
    const map = mapById(set.map) ?? mapsFor(md)[0];
    const [lo, hi] = seatRange(md, map);
    const host = s.isHost;
    // the settings: the host's to change, everyone's to see
    setCycler(this.$('.fe-mapsel'), 'mode', numbered(md.name), host);
    setCycler(this.$('.fe-mapsel'), 'n', `<span class="num">${set.n}</span>`, host && lo < hi);
    setCycler(this.$('.fe-mapcol'), 'map', map.name, host && mapsFor(md).length > 1);
    const teams = (md.per ?? 2) > 1 && md.id !== 'ffa';
    const col = this.$('.fe-rules');
    setOpt(col, 'speed', SPEEDS[set.speed]?.name ?? 'Normal', host);
    setOpt(col, 'purse', PURSES[set.purse]?.name ?? 'Default', host);
    setOpt(col, 'together', set.together ? 'Yes' : 'Apart', host, teams && !map.sides);
    setOpt(col, 'lock', set.lock ? 'Yes' : 'No', host, teams);
    setOpt(col, 'delay', set.delay ? `${set.delay / 60} min` : 'None', host);
    setOpt(col, 'listed', set.listed ? 'Open Games' : 'Invite only', host);
    // the seats, in their boxes: side colours in the order the halls are taken
    const order = s.seats.map((x) => s.slots.findIndex((sl) => (sl.kind === 'human' || sl.kind === 'ai') && sl.peer === x.peer));
    const me = this.mine();
    const seated = !!me || s.watching;
    const custom = md.id === 'teams';
    const seat = (i: number): SeatView => {
      const sl = s.slots[i];
      const filled = sl.kind === 'human' || sl.kind === 'ai';
      const mine = sl.kind === 'human' && sl.peer === s.self;
      const team = teamNo(sl.alliance);
      // an open seat offers itself to anyone in the room not in it (locked teams: only on their own team)
      const canSit = sl.kind === 'open' && seated && !this.watchOnly && (!set.lock || host || !me || md.id === 'ffa' || teamNo(me.alliance) === team);
      const state = sl.kind === 'human' ? (sl.peer === hostPeer(s) ? '<span class="host">Host</span>' : sl.ready ? '<span class="ok">Ready</span>' : '<span class="wait">Not ready</span>') : canSit ? `<button class="sec sit" data-sit="${i}">Sit</button>` : '';
      return {
        i,
        side: order.indexOf(i),
        who: sl.kind === 'human' ? esc(sl.name) : sl.kind === 'ai' ? WHO_NAME[sl.ai] : WHO_NAME[sl.kind],
        whoLive: host && sl.kind !== 'human',
        f: filled ? FACTIONS[sl.faction].short : sl.kind === 'open' ? 'Their choice' : '',
        fLive: mine || (host && sl.kind === 'ai'),
        team: `Team <span class="num">${team || 1}</span>`,
        teamLive: host || (mine && !set.lock),
        state,
        me: mine,
        tip: sl.kind === 'human' ? [sl.name, mine ? 'you' : ''].filter(Boolean).join(', ') : '',
      };
    };
    const boxes = boxesOf(md.per, md.id === 'ffa', set.n, (i) => teamNo(s.slots[i]?.alliance) || 1).map((b) => ({ ...b, seats: b.seats.filter((i) => s.slots[i]).map(seat) }));
    renderBoxes(this.$('.fe-well'), boxes, { team: custom, state: true });
    // the watchers
    const w = this.$('.fe-watchers');
    w.querySelector('.fe-box-head span')!.textContent = `Watching · ${s.observers.length} of ${MAX_OBSERVERS}${set.delay ? ` · ${set.delay / 60} min behind` : ''}`;
    w.querySelector('.names')!.innerHTML = s.observers.length ? s.observers.map((o) => `<span class="${o.peer === s.self ? 'me' : ''}">${esc(o.name)}${o.peer === s.self ? ' (you)' : ''}</span>`).join('') : '<i>No one yet: whoever finds no seat watches</i>';
    this.$('[data-a=watch]').textContent = s.watching ? 'Take a seat' : 'Watch instead';
    // the map with the host's layout, a shield on every hall taken
    this.$('.fe-map').title = map.blurb;
    this.$('.fe-layout b').textContent = `#${s.layout}`;
    this.$('.reroll').hidden = !host;
    placeRules(this.$('.fe-body'));
    const n = Math.max(map.min, Math.min(map.max, s.seats.length));
    const key = `${map.id}:${n}:${s.layout}`;
    if (key !== this.mapKey) {
      this.mapKey = key;
      const m = mapLayout(s.layout, n, map.id);
      this.starts = m.starts;
      this.mapBase = valeBase(m);
      this.$('.fe-facts').innerHTML = mapFacts(map, m, n);
    }
    drawSeats(this.$<HTMLCanvasElement>('.fe-map canvas'), this.mapBase!, this.starts, s.seats.length);
    // the head says where the room stands; Start is the host's, Ready each seated guest's
    const ready = s.ready === true;
    const where = why || (s.status !== 'open' ? STATUS[s.status] : host ? (ready ? `${md.name} on ${map.name}: ready to start` : String(s.ready)) : s.watching ? 'You are watching: the host will start the battle' : me?.ready ? 'Ready: the host will start the battle' : 'Say when you are ready');
    this.$('.fe-status').innerHTML = `Room <b class="code">${esc(s.room)}</b> · ${esc(where)}`;
    const go = this.$<HTMLButtonElement>('.start');
    go.hidden = !host;
    go.disabled = !ready;
    const r = this.$<HTMLButtonElement>('.ready');
    r.hidden = host || !me;
    r.textContent = me?.ready ? 'Not Ready' : 'Ready';
    r.classList.toggle('on', !!me?.ready);
  }

  close() {
    this.life.abort();
    this.el.remove();
    this.pop();
  }
}

const TEAMS = Array.from({ length: MAX_TEAMS }, (_, t) => t + 1);
/** A custom split's team from an alliance id (0 on its own). */
const teamNo = (a: number | undefined) => (a !== undefined && a > TEAM_BASE && a <= TEAM_BASE + MAX_TEAMS ? a - TEAM_BASE : 0);
const hostPeer = (s: LobbyState) => (s.isHost ? s.self : s.host);

/** Who may sit in a slot that isn't a person's, in the order the host's ‹ › walks them. */
const WHO = ['open', 'closed', 'easy', 'normal', 'hard'] as const;
const WHO_NAME: Record<(typeof WHO)[number], string> = { open: 'Open seat', closed: 'Closed', easy: 'Easy AI', normal: 'Normal AI', hard: 'Hard AI' };

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
