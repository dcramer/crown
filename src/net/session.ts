/**
 * A networked match: the lobby, then host-sequenced lockstep. The design is slag's (docs/MULTIPLAYER.md):
 *
 * - **Star around the host.** Guests talk only to the host (src/net/transport.ts).
 * - **The sim is a function of (seed, commands).** Only commands cross the wire. Every machine runs the
 *   whole game; nobody sends state.
 * - **The host sequences.** A guest sends its player's commands to the host as they're given. The host
 *   stamps each with the next frame it simulates, applies it there, and sends every guest a bundle per
 *   step it takes: "frames up to F, with these commands". A guest simulates a frame only once a bundle
 *   has covered it, so it can never run ahead and nothing is ever rolled back. The host plays with no
 *   input delay; a guest's own orders take a round trip.
 * - **Desync detection.** Every second of game time each guest reports its state hash; the host compares.
 *   A mismatch ends the match for everyone (Crown has no snapshot to resync from, unlike slag).
 * - **Disconnects.** A peer not heard from for 2.5 s pauses the match for everyone (the host stops
 *   stepping, so the guests stop too). Back within a minute, play resumes; otherwise the host drops it
 *   (a surrender command, sequenced like any other) and the rest play on. A guest that loses the host
 *   for a minute has lost the match: there is no host migration yet.
 */
import { Game, type GameOptions, type Lockstep } from '../core/Game';
import { TEMPO } from '../core/tempo';
import { validCommand, type Command, type Stamped } from '../core/Commands';
import { ALL_FACTIONS, type Faction, type Team } from '../core/defs';
import { MAX_PLAYERS } from './signal-protocol';
import { mapById, mapFor, type MapId } from '../world/maps';
import type { LinkStatus, Transport } from './transport';

type Difficulty = GameOptions['difficulty'];
const DIFFS: Difficulty[] = ['easy', 'normal', 'hard'];

/** A side in the match: a person (by peer) or the computer (`ai`, its peer a placeholder `ai<slot>`). */
export interface Seat {
  peer: string;
  name: string;
  faction: Faction;
  /** Alliance id: seats sharing one fight together (GameOptions.alliances). */
  alliance: number;
  ai?: Difficulty;
}

/** A lobby slot: open for a joiner, closed, a person, or the computer. Filled slots become the sides, in order. */
export type Slot = { kind: 'open' } | { kind: 'closed' } | ({ kind: 'human' } & Seat) | ({ kind: 'ai' } & Seat & { ai: Difficulty });

/** What the host may change about a slot (`setSlot`); a person's slot keeps its person. */
export interface SlotChange {
  kind?: 'open' | 'closed' | 'ai';
  faction?: Faction;
  alliance?: number;
  ai?: Difficulty;
}

/** Alliance ids for "on their own": every slot's own index; teams are TEAM_BASE + n, shared. */
export const TEAM_BASE = 100;

/** People watching a room rather than playing: they get the seed and the command stream, and see everything. */
export const MAX_OBSERVERS = 4;
export interface Observer {
  peer: string;
  name: string;
}

export interface LobbyState {
  room: string;
  status: LinkStatus;
  detail?: string;
  isHost: boolean;
  self: string;
  /** Every slot, in side order. */
  slots: Slot[];
  /** The filled slots: who would play if the match began now. */
  seats: Seat[];
  /** Whether the host could start now (two sides or more, and more than one alliance), or why not. */
  ready: true | string;
  /** Who is watching (at most MAX_OBSERVERS), and whether this machine is one of them. */
  observers: Observer[];
  watching: boolean;
  /** The layout the host has chosen (GameOptions.layout): every machine's preview shows it, and the match plays it. */
  layout: number;
  /** The map the host has chosen (GameOptions.map); absent, the one the seats call for. */
  map?: MapId;
  /** Seats the game can hold now. */
  max: number;
  /** Turned away: the room is full or already playing. */
  refused?: string;
}

export interface MatchStart {
  seed: number;
  seats: Seat[];
  /** Who watches: they play no side and are never waited on. */
  observers?: Observer[];
  /** Where the expansions lie (GameOptions.layout); absent, the seed's own. */
  layout?: number;
  /** Which map (GameOptions.map); absent, the one the seats call for. */
  map?: MapId;
}

/** Guest → host and host → guest messages. Parsed where they arrive; anything else is dropped. */
type Msg =
  | { t: 'hello'; name: string; faction: Faction }
  | { t: 'pick'; faction?: Faction; alliance?: number }
  | { t: 'watch'; on: boolean }
  | { t: 'lobby'; slots: Slot[]; observers?: Observer[]; layout?: number; map?: MapId }
  | { t: 'refuse'; why: string }
  | { t: 'start'; seed: number; seats: Seat[]; observers?: Observer[]; layout?: number; map?: MapId }
  | { t: 'c'; c: Command[] }
  | { t: 'b'; f: number; c: Stamped[] }
  | { t: 'h'; f: number; h: number }
  | { t: 'a'; f: number }
  | { t: 'wait'; who: string[]; left: number }
  | { t: 'desync'; f: number; who: string }
  | { t: 'ping' };

/** Silence that pauses the match. */
const SILENT_MS = 2500;
/** How long a silent player is waited for before being dropped. */
const DROP_MS = 60_000;
/** Steps a machine may take in one update while catching up. */
const MAX_STEPS = 8;
/** The host stops this many frames ahead of the slowest guest's ack (about 2 s at `TEMPO`). */
const MAX_LEAD = 180;
const HASH_EVERY = 60;

export interface NetView {
  /** Who the match is waiting for, and how long until they're dropped. */
  waiting: { who: string[]; left: number } | null;
  desync: { f: number; who: string } | null;
  /** The host has been lost for good (a guest's view). */
  hostLost: boolean;
  ping: number;
}

export class NetSession implements Lockstep {
  readonly isHost: () => boolean;
  seats: Seat[] = [];
  /** The lobby's slots (the host's word goes; guests mirror them). */
  slots: Slot[] = [];
  /** Who watches instead of playing. */
  observers: Observer[] = [];
  /** This machine watches the match: it simulates every frame, sees everything, and gives no orders. */
  observer = false;
  /** Where the expansions lie: the host's pick (a home screen's reroll, or the room's), mirrored to guests. */
  layout = 1 + Math.floor(Math.random() * 9999);
  /** The host's map (a home screen's pick), mirrored to guests; absent, the one the seats call for. */
  map: MapId | undefined;
  game: Game | null = null;
  team: Team = 0;
  private status: LinkStatus = 'connecting';
  private detail = '';
  private refused = '';
  private heard = new Map<string, number>();
  private acks = new Map<string, number>();
  private dropped = new Set<string>();
  private acc = 0;
  /** Host: commands waiting for the next frame. Guest: frames covered by bundles, and their commands. */
  private pending: Stamped[] = [];
  private confirmed = 0;
  private byFrame = new Map<number, Stamped[]>();
  private outbox: Command[] = [];
  private hashes = new Map<number, number>();
  private lastSent = 0;
  private lastAck = 0;
  private waitSince = new Map<string, number>();
  view: NetView = { waiting: null, desync: null, hostLost: false, ping: 0 };
  onLobby: (s: LobbyState) => void = () => {};
  onStart: (s: MatchStart) => void = () => {};
  /** Something about the match changed that the screen shows (waiting, desync). */
  onView: (v: NetView) => void = () => {};

  constructor(
    readonly t: Transport,
    readonly room: string,
    private me: { name: string; faction: Faction },
    /** Seats the game supports. */
    readonly max = Math.min(MAX_PLAYERS, Game.MAX_SIDES),
  ) {
    this.isHost = () => t.host === t.self;
    t.start({
      status: (s, d) => {
        this.status = s;
        this.detail = d ?? '';
        // a fresh room is a one-against-one on the Vale, as the home screen's default: the host and one open seat;
        // the host opens more ("+ Add a seat"), and the map follows the count. Joiners past the open seats watch.
        if (s === 'open' && this.isHost() && !this.slots.length)
          this.slots = Array.from({ length: this.max }, (_, i): Slot => (i === 0 ? { kind: 'human', peer: t.self, ...this.me, alliance: 0 } : i < mapFor(2).max ? { kind: 'open' } : { kind: 'closed' }));
        if (s === 'open' && !this.isHost()) this.post({ t: 'hello', ...this.me });
        this.lobby();
      },
      links: (peers) => this.onLinks(peers),
      message: (from, data) => this.onMessage(from, data),
    });
    this.keepAliveT = setInterval(() => this.keepAlive(), 500);
    // a hidden tab gets no animation frames: a worker's timer keeps the match moving (as slag does)
    try {
      const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' })));
      w.onmessage = () => {
        if (this.game && document.hidden) this.update(0.05);
      };
      this.worker = w;
    } catch {
      // no workers: a hidden tab stalls the match until it's shown
    }
  }

  private keepAliveT: ReturnType<typeof setInterval> | undefined;
  private worker: Worker | null = null;

  /** Leave the room for good (back to the title without a page load): links, timers and the worker go. */
  close() {
    clearInterval(this.keepAliveT);
    this.worker?.terminate();
    this.worker = null;
    this.onLobby = () => {};
    this.onStart = () => {};
    this.onView = () => {};
    this.t.close();
  }

  private post(m: Msg, to?: string) {
    this.t.send(m, to);
  }

  /** The filled slots as sides, in slot order. */
  private filled(): Seat[] {
    return this.slots.flatMap((sl) => (sl.kind === 'human' || sl.kind === 'ai' ? [{ peer: sl.peer, name: sl.name, faction: sl.faction, alliance: sl.alliance, ...(sl.kind === 'ai' ? { ai: sl.ai } : {}) }] : []));
  }

  private readiness(): true | string {
    const seats = this.filled();
    if (seats.length < 2) return 'Waiting for players…';
    if (new Set(seats.map((x) => x.alliance)).size < 2) return 'Everyone is on one team';
    return true;
  }

  private lobby() {
    this.onLobby({
      room: this.room,
      status: this.status,
      detail: this.detail,
      isHost: this.isHost(),
      self: this.t.self,
      slots: this.slots,
      seats: this.filled(),
      ready: this.readiness(),
      observers: this.observers,
      watching: this.observers.some((o) => o.peer === this.t.self),
      layout: this.layout,
      map: this.map,
      max: this.max,
      refused: this.refused || undefined,
    });
  }

  private mySlot() {
    return this.slots.find((x): x is Extract<Slot, { kind: 'human' }> => x.kind === 'human' && x.peer === this.t.self);
  }

  /** This player picks a faction, or a team (an alliance id), in the lobby. */
  pick(choice: Faction | { faction?: Faction; alliance?: number }) {
    const c = typeof choice === 'string' ? { faction: choice } : choice;
    if (c.faction) this.me.faction = c.faction;
    if (this.isHost()) {
      const sl = this.mySlot();
      if (sl) Object.assign(sl, c.faction ? { faction: c.faction } : {}, Number.isSafeInteger(c.alliance) ? { alliance: c.alliance } : {});
      this.pushLobby();
    } else this.post({ t: 'pick', ...c });
  }

  /**
   * Watch rather than play (`on`), giving up this machine's slot; or take an open slot again. A room holds at most
   * MAX_OBSERVERS watchers, and someone who joins a room with no open slot watches if there's room for that.
   */
  watch(on: boolean) {
    if (this.isHost()) this.setWatching(this.t.self, this.me.name, on);
    else this.post({ t: 'watch', on });
  }

  /** The host moves a peer between the slots and the watchers. */
  private setWatching(peer: string, name: string, on: boolean) {
    if (this.game) return;
    const i = this.slots.findIndex((sl) => sl.kind === 'human' && sl.peer === peer);
    const watching = this.observers.some((o) => o.peer === peer);
    if (on && !watching && this.observers.length < MAX_OBSERVERS) {
      if (i >= 0) this.slots[i] = { kind: 'open' };
      this.observers.push({ peer, name });
    } else if (!on && watching) {
      const open = this.slots.findIndex((sl) => sl.kind === 'open');
      if (open < 0) return;
      this.observers = this.observers.filter((o) => o.peer !== peer);
      this.slots[open] = { kind: 'human', peer, name, faction: peer === this.t.self ? this.me.faction : 'crown', alliance: open };
    } else return;
    this.pushLobby();
  }

  /** The host picks the layout the room will play (a reroll); guests see it in their preview. */
  setLayout(layout: number) {
    if (!this.isHost() || this.game || !Number.isSafeInteger(layout) || layout < 1) return;
    this.layout = layout;
    this.pushLobby();
  }

  /** The host picks the map the room will play (the home screen's); guests see it in their preview. */
  setMap(id: MapId) {
    if (!this.isHost() || this.game || !mapById(id)) return;
    this.map = id;
    this.pushLobby();
  }

  /** This player renames themself in the lobby. */
  rename(name: string) {
    this.me.name = name;
    if (this.isHost()) {
      const sl = this.mySlot();
      if (sl) sl.name = name;
      this.pushLobby();
    } else this.post({ t: 'hello', ...this.me });
  }

  /**
   * The host sets slot `i`: open it, close it, or seat the computer there (with a difficulty, people and team);
   * on a filled slot, change its people or team. A person's slot keeps its person.
   */
  setSlot(i: number, c: SlotChange) {
    const sl = this.slots[i];
    if (!this.isHost() || this.game || !sl) return;
    if (sl.kind === 'human') {
      if (c.faction && ALL_FACTIONS.includes(c.faction) && sl.peer !== this.t.self) sl.faction = c.faction;
      if (Number.isSafeInteger(c.alliance)) sl.alliance = c.alliance!;
    } else if (c.kind === 'open' || c.kind === 'closed') this.slots[i] = { kind: c.kind };
    else if (c.kind === 'ai' || sl.kind === 'ai') {
      const was = sl.kind === 'ai' ? sl : null;
      const ai = c.ai && DIFFS.includes(c.ai) ? c.ai : (was?.ai ?? 'normal');
      const faction = c.faction && ALL_FACTIONS.includes(c.faction) ? c.faction : (was?.faction ?? ALL_FACTIONS[i % ALL_FACTIONS.length]);
      this.slots[i] = { kind: 'ai', peer: `ai${i}`, name: `${ai[0].toUpperCase()}${ai.slice(1)} AI`, faction, alliance: Number.isSafeInteger(c.alliance) ? c.alliance! : (was?.alliance ?? i), ai };
    }
    this.pushLobby();
  }

  /** The host starts the match; `layout` picks where the expansions lie (a menu's reroll), else the seed's own. */
  start(layout?: number) {
    if (!this.isHost() || this.readiness() !== true || this.game) return;
    const seed = (Math.random() * 4294967296) >>> 0;
    const s: MatchStart = { seed, seats: this.filled(), observers: this.observers, layout: Number.isSafeInteger(layout) ? layout : this.layout, ...(this.map ? { map: this.map } : {}) };
    this.post({ t: 'start', ...s });
    this.begin(s);
  }

  private begin(s: MatchStart) {
    this.seats = s.seats;
    this.observers = s.observers ?? [];
    this.observer = !s.seats.some((x) => x.peer === this.t.self);
    // a watcher draws side 0's screen with everything revealed (main builds it as a spectator)
    this.team = (this.observer ? 0 : s.seats.findIndex((x) => x.peer === this.t.self)) as Team;
    const now = performance.now();
    for (const x of s.seats) if (!x.ai) this.heard.set(x.peer, now);
    this.onStart(s);
  }

  /** Main hands over the game it built from `onStart`. */
  attach(g: Game) {
    this.game = g;
    g.lockstep = this;
    Object.assign(window, { net: this });
  }

  private pushLobby() {
    this.post({ t: 'lobby', slots: this.slots, observers: this.observers, layout: this.layout, ...(this.map ? { map: this.map } : {}) });
    this.lobby();
  }

  private onLinks(peers: string[]) {
    if (!this.isHost()) return;
    const now = performance.now();
    for (const p of peers) if (!this.heard.has(p)) this.heard.set(p, now);
    // in the lobby, a guest whose link is gone gives up its slot
    if (!this.game) {
      let changed = false;
      this.slots = this.slots.map((sl) => {
        if (sl.kind !== 'human' || sl.peer === this.t.self || peers.includes(sl.peer)) return sl;
        changed = true;
        return { kind: 'open' };
      });
      const watchers = this.observers.length;
      this.observers = this.observers.filter((o) => o.peer === this.t.self || peers.includes(o.peer));
      if (this.observers.length !== watchers) changed = true;
      if (changed) this.pushLobby();
    }
  }

  private onMessage(from: string, raw: unknown) {
    const m = raw as Msg;
    if (typeof m !== 'object' || m === null || typeof m.t !== 'string') return;
    this.heard.set(from, performance.now());
    const host = this.isHost();
    switch (m.t) {
      case 'hello': {
        if (!host) return;
        if (this.game) {
          if (!this.seats.some((s) => s.peer === from)) this.post({ t: 'refuse', why: 'This match has already begun' }, from);
          return;
        }
        const name = String(m.name).slice(0, 24);
        const faction = ALL_FACTIONS.includes(m.faction) ? m.faction : 'crown';
        const seat = this.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === from);
        const watcher = this.observers.find((o) => o.peer === from);
        if (seat) Object.assign(seat, { name, faction });
        else if (watcher) watcher.name = name;
        else {
          const i = this.slots.findIndex((sl) => sl.kind === 'open');
          // no seat left: watch, if there's room for that
          if (i < 0 && this.observers.length < MAX_OBSERVERS) this.observers.push({ peer: from, name });
          else if (i < 0) {
            this.post({ t: 'refuse', why: 'The room is full' }, from);
            return;
          } else this.slots[i] = { kind: 'human', peer: from, name, faction, alliance: i };
        }
        this.pushLobby();
        return;
      }
      case 'pick': {
        const seat = this.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === from);
        if (!host || !seat || this.game) return;
        if (m.faction && ALL_FACTIONS.includes(m.faction)) seat.faction = m.faction;
        if (Number.isSafeInteger(m.alliance) && m.alliance! >= 0 && m.alliance! < TEAM_BASE + 8) seat.alliance = m.alliance!;
        this.pushLobby();
        return;
      }
      case 'watch': {
        if (!host || typeof m.on !== 'boolean') return;
        const name = this.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === from)?.name ?? this.observers.find((o) => o.peer === from)?.name ?? 'Watcher';
        this.setWatching(from, name, m.on);
        return;
      }
      case 'lobby':
        if (!host && Array.isArray(m.slots)) {
          this.slots = m.slots;
          this.observers = Array.isArray(m.observers) ? m.observers : [];
          if (Number.isSafeInteger(m.layout)) this.layout = m.layout!;
          this.map = mapById(m.map)?.id;
          this.lobby();
        }
        return;
      case 'refuse':
        if (!host) {
          this.refused = String(m.why);
          this.lobby();
        }
        return;
      case 'start':
        if (!host && !this.game && Number.isSafeInteger(m.seed) && Array.isArray(m.seats) && (m.seats.some((s) => s.peer === this.t.self) || m.observers?.some((o) => o.peer === this.t.self)))
          this.begin({ seed: m.seed, seats: m.seats, observers: Array.isArray(m.observers) ? m.observers : [], ...(Number.isSafeInteger(m.layout) ? { layout: m.layout } : {}), ...(mapById(m.map) ? { map: m.map } : {}) });
        return;
      case 'c': {
        // the host stamps a guest's commands for that guest's own side, whatever they say
        const team = this.seats.findIndex((s) => s.peer === from);
        if (!host || team < 0 || !Array.isArray(m.c) || this.dropped.has(from)) return;
        for (const c of m.c.slice(0, 64)) if (validCommand(c)) this.pending.push({ f: 0, t: team as Team, c });
        return;
      }
      case 'b':
        if (host || !Number.isSafeInteger(m.f) || !Array.isArray(m.c)) return;
        for (const s of m.c) if (validCommand(s.c) && Number.isSafeInteger(s.f) && s.f >= this.confirmed) this.byFrame.get(s.f)?.push(s) ?? this.byFrame.set(s.f, [s]);
        this.confirmed = Math.max(this.confirmed, m.f);
        return;
      case 'a':
        if (host && Number.isSafeInteger(m.f)) this.acks.set(from, Math.max(this.acks.get(from) ?? 0, m.f));
        return;
      case 'h': {
        if (!host) return;
        this.acks.set(from, Math.max(this.acks.get(from) ?? 0, m.f));
        const mine = this.hashes.get(m.f);
        if (mine !== undefined && mine !== m.h && !this.view.desync) {
          const watcher = this.observers.find((o) => o.peer === from);
          // a watcher out of step only loses its own view: the players play on
          if (watcher) {
            console.error(`[net] observer ${watcher.name} out of step at frame ${m.f}`);
            this.post({ t: 'desync', f: m.f, who: watcher.name }, from);
            return;
          }
          const who = this.seats.find((s) => s.peer === from)?.name ?? from;
          console.error(`[net] desync with ${who} at frame ${m.f}: host ${mine}, guest ${m.h}`);
          this.post({ t: 'desync', f: m.f, who });
          this.view.desync = { f: m.f, who };
          this.onView(this.view);
        }
        return;
      }
      case 'wait':
        if (!host && Array.isArray(m.who)) {
          this.hostWait = m.who.length ? { who: m.who.map(String), left: Number(m.left) } : null;
          this.showWait();
        }
        return;
      case 'desync':
        if (!host && !this.view.desync) {
          console.error(`[net] desync at frame ${m.f} (${m.who})`);
          this.view.desync = { f: m.f, who: m.who };
          this.onView(this.view);
        }
        return;
    }
  }

  private keepAlive() {
    this.post({ t: 'ping' });
    if (!this.game || this.isHost() || this.view.hostLost) return;
    const host = this.t.host;
    const quiet = host ? performance.now() - (this.heard.get(host) ?? 0) : 0;
    if (quiet > DROP_MS) {
      this.view.hostLost = true;
      this.view.waiting = null;
      this.onView(this.view);
      return;
    }
    this.hostQuiet = quiet > SILENT_MS ? { who: [this.seats[0]?.name ?? 'the host'], left: Math.ceil((DROP_MS - quiet) / 1000) } : null;
    this.showWait();
  }

  /** A guest waits on the host itself, or on whoever the host says the match waits for. */
  private hostQuiet: NetView['waiting'] = null;
  private hostWait: NetView['waiting'] = null;
  private showWait() {
    const w = this.hostQuiet ?? this.hostWait;
    if (JSON.stringify(w) === JSON.stringify(this.view.waiting)) return;
    this.view.waiting = w;
    this.onView(this.view);
  }

  /** A command from this machine's player (Lockstep). */
  send(c: Command) {
    if (this.observer) return; // a watcher gives no orders
    if (this.isHost()) this.pending.push({ f: 0, t: this.team, c });
    else this.outbox.push(c);
  }

  private stopped() {
    const g = this.game!;
    return !!this.view.desync || this.view.hostLost || g.state === 'won' || g.state === 'lost';
  }

  update(dt: number) {
    const g = this.game;
    if (!g) return;
    if (this.isHost()) this.hostUpdate(g, dt);
    else this.guestUpdate(g, dt);
  }

  private hostUpdate(g: Game, dt: number) {
    const now = performance.now();
    // who are we waiting for?
    const silent: string[] = [];
    let left = DROP_MS;
    for (const s of this.seats) {
      if (s.peer === this.t.self || s.ai || this.dropped.has(s.peer)) continue;
      const quiet = now - (this.heard.get(s.peer) ?? now);
      if (quiet > SILENT_MS) {
        const since = this.waitSince.get(s.peer) ?? now - quiet;
        this.waitSince.set(s.peer, since);
        if (now - since > DROP_MS) {
          // gone for good: their side surrenders, on every machine at the same frame
          this.dropped.add(s.peer);
          this.pending.push({ f: 0, t: this.seats.indexOf(s) as Team, c: { k: 'surrender' } });
          g.hud?.message(`${s.name} has left the battle`, 'warn');
          continue;
        }
        silent.push(s.name);
        left = Math.min(left, DROP_MS - (now - since));
      } else this.waitSince.delete(s.peer);
    }
    const waiting = silent.length ? { who: silent, left: Math.ceil(left / 1000) } : null;
    if (JSON.stringify(waiting) !== JSON.stringify(this.view.waiting)) {
      this.view.waiting = waiting;
      this.post({ t: 'wait', who: waiting?.who ?? [], left: waiting?.left ?? 0 });
      this.onView(this.view);
    }
    if (waiting || this.stopped()) {
      this.acc = 0;
      return;
    }
    // don't run away from a guest that's falling behind (a slow machine, a stalled tab)
    let slowest = g.frameNo;
    for (const s of this.seats) if (s.peer !== this.t.self && !s.ai && !this.dropped.has(s.peer)) slowest = Math.min(slowest, this.acks.get(s.peer) ?? 0);
    // every machine at Normal: the host's clock paces the match, and the speed menu is closed online
    this.acc = Math.min(this.acc + dt * TEMPO, MAX_STEPS * Game.STEP);
    const out: Stamped[] = [];
    let n = 0;
    while (this.acc >= Game.STEP && n < MAX_STEPS && g.frameNo - slowest < MAX_LEAD && g.state === 'playing') {
      this.acc -= Game.STEP;
      n++;
      const f = g.frameNo;
      for (const s of this.pending) {
        s.f = f;
        g.apply(s.t, s.c);
        out.push(s);
      }
      this.pending = [];
      g.step();
      if (g.frameNo % HASH_EVERY === 0) {
        this.hashes.set(g.frameNo, g.stateHash());
        this.hashes.delete(g.frameNo - HASH_EVERY * 120);
      }
    }
    if (n || now - this.lastSent > 250) {
      this.lastSent = now;
      this.post({ t: 'b', f: g.frameNo, c: out });
    }
  }

  private guestUpdate(g: Game, dt: number) {
    if (this.outbox.length) {
      this.post({ t: 'c', c: this.outbox.splice(0, 64) });
    }
    if (this.stopped()) return;
    this.acc = Math.min(this.acc + dt * TEMPO, MAX_STEPS * Game.STEP);
    let steps = Math.floor(this.acc / Game.STEP);
    const behind = this.confirmed - g.frameNo;
    // keep a frame or two of slack; catch up faster when further behind
    if (behind > 6) steps = Math.max(steps, Math.ceil(behind / 3));
    steps = Math.min(steps, behind, MAX_STEPS);
    if (steps <= 0) {
      this.acc = Math.min(this.acc, Game.STEP);
      return;
    }
    this.acc = Math.max(0, this.acc - steps * Game.STEP);
    for (let i = 0; i < steps && g.state === 'playing'; i++) {
      const f = g.frameNo;
      for (const s of this.byFrame.get(f) ?? []) g.apply(s.t, s.c);
      this.byFrame.delete(f);
      g.step();
      if (g.frameNo % HASH_EVERY === 0) {
        const h = g.stateHash();
        this.hashes.set(g.frameNo, h);
        this.hashes.delete(g.frameNo - HASH_EVERY * 120);
        this.post({ t: 'h', f: g.frameNo, h });
      }
    }
    const now = performance.now();
    if (now - this.lastAck > 100) {
      this.lastAck = now;
      this.post({ t: 'a', f: g.frameNo });
    }
  }

  /** This machine's state hash at a frame of the last two minutes (tests compare machines with it). */
  hashAt(f: number): number | undefined {
    return this.hashes.get(f);
  }
}
