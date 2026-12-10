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
 * - **The lobby.** The host's settings (mode, map, seats, speed, options; src/world/modes.ts) and slots are the
 *   room's; guests mirror them, pick their own people and team, take an open seat, and say when they're ready.
 *   Watchers get the command stream, held back by the room's watch delay (docs/LOBBY.md).
 */
import { Game, type GameOptions, type Lockstep } from '../core/Game';
import { SPEEDS, TEMPO } from '../core/tempo';
import { validCommand, type Command, type Stamped } from '../core/Commands';
import { ALL_FACTIONS, PURSE_KEYS, type Faction, type Purse, type Team } from '../core/defs';
import { MAX_OBSERVERS, MAX_PLAYERS } from './signal-protocol';
import { mapById, type MapId } from '../world/maps';
import { MAX_TEAMS, MODES, TEAM_BASE, allianceOf, fits, mapsFor, modeById, seatRange, sideOrder, teamOf, type ModeId } from '../world/modes';
import type { LinkStatus, Transport } from './transport';
import { quiet } from '../replay/log';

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

/**
 * A lobby slot: open for a joiner, closed, a person, or the computer. The filled slots of the first `n` become the
 * sides, in side order (`sideOrder`). Every slot carries its alliance, so an open seat in a custom split keeps its team.
 */
export type Slot =
  | { kind: 'open'; alliance?: number }
  | { kind: 'closed'; alliance?: number }
  | ({ kind: 'human'; ready?: boolean } & Seat)
  | ({ kind: 'ai' } & Seat & { ai: Difficulty });

/** What the host may change about a slot (`setSlot`); a person's slot keeps its person. */
export interface SlotChange {
  kind?: 'open' | 'closed' | 'ai';
  faction?: Faction;
  alliance?: number;
  ai?: Difficulty;
}

export { MAX_OBSERVERS, TEAM_BASE };

/** The host's match settings, mirrored to every guest. */
export interface RoomSettings {
  mode: ModeId;
  map: MapId;
  /** Seats in play (the first `n` slots). */
  n: number;
  /** Allies take neighbouring halls, else the teams alternate (`sideOrder`). */
  together: boolean;
  /** Only the host moves people between teams. */
  lock: boolean;
  /** How far behind the battle the watchers see it, in real seconds (`DELAYS`). */
  delay: number;
  /** The game speed (`SPEEDS` index). */
  speed: number;
  /** The opening purse (GameOptions.purse). */
  purse: Purse;
  /** On the public list (the title's Open Games), else only those with the code find it. */
  listed: boolean;
}
/** The watch delays a room offers: none, as SC2 and AoE offer, up to five minutes. */
export const DELAYS = [0, 60, 120, 300];
/** A fresh room: a one-against-one on the Vale, as the home screen's default. */
const FRESH: RoomSettings = { mode: '1v1', map: 'vale', n: 2, together: true, lock: false, delay: 0, speed: 1, purse: 'default', listed: true };

/** People watching a room rather than playing (MAX_OBSERVERS): they get the seed and the command stream, and see everything. */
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
  /** The host's peer id, once known. */
  host: string | null;
  /** Every slot, in side order. */
  slots: Slot[];
  /** The filled slots: who would play if the match began now. */
  seats: Seat[];
  /** Whether the host could start now (enough sides, more than one alliance, every guest ready), or why not. */
  ready: true | string;
  /** Who is watching (at most MAX_OBSERVERS), and whether this machine is one of them. */
  observers: Observer[];
  watching: boolean;
  /** The layout the host has chosen (GameOptions.layout): every machine's preview shows it, and the match plays it. */
  layout: number;
  /** The host's mode, map, seat count and options. */
  settings: RoomSettings;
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
  /** The game speed (`SPEEDS` index), Normal when absent. */
  speed?: number;
  /** The watch delay in real seconds. */
  delay?: number;
  /** The opening purse, Default when absent. */
  purse?: Purse;
}

/** Guest → host and host → guest messages. Parsed where they arrive; anything else is dropped. */
type Msg =
  | { t: 'hello'; name: string; faction: Faction; playing?: boolean }
  | { t: 'pick'; faction?: Faction; alliance?: number }
  | { t: 'watch'; on: boolean }
  | { t: 'sit'; i: number }
  | { t: 'ready'; on: boolean }
  | { t: 'lobby'; slots: Slot[]; observers?: Observer[]; layout?: number; settings?: RoomSettings }
  | { t: 'refuse'; why: string }
  | { t: 'start'; seed: number; seats: Seat[]; observers?: Observer[]; layout?: number; map?: MapId; speed?: number; delay?: number; purse?: Purse }
  | { t: 'c'; c: Command[] }
  | { t: 'b'; f: number; c: Stamped[] }
  /** A match already playing, for someone back from a refresh or a late watcher: its log in parts, then where it stands. */
  | { t: 'log'; c: Stamped[] }
  | { t: 'resume'; s: MatchStart; f: number; watch: boolean }
  | { t: 'h'; f: number; h: number }
  | { t: 'a'; f: number }
  | { t: 'wait'; who: string[]; left: number }
  | { t: 'desync'; f: number; who: string }
  | { t: 'ping' }
  /** Chat: a player's line to the host (`say`), and the host's relay to each who hears it (`chat`). */
  | { t: 'say'; text: string; team: boolean }
  | { t: 'chat'; side: number; text: string; team: boolean; f?: number };

/**
 * A chat line. It crosses the wire beside the commands, never among them: no frame stamp, no replay log,
 * nothing the sim or the state hash can see. Text only, at most CHAT_MAX characters.
 */
export interface ChatLine {
  side: Team;
  name: string;
  text: string;
  /** To the speaker's allies only. */
  team: boolean;
}
export const CHAT_MAX = 120;
/** A line as anyone may send it: a string, no control characters, trimmed, at most CHAT_MAX. */
export const cleanChat = (s: unknown) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, CHAT_MAX) : '');
/** A speaker gets this many lines in CHAT_WINDOW ms; a flood off the wire is dropped. */
const CHAT_BURST = 5;
const CHAT_WINDOW = 5000;

/** Silence that pauses the match. */
const SILENT_MS = 2500;
/** How long a silent player is waited for before being dropped. */
const DROP_MS = 60_000;
/** Steps a machine may take in one update while catching up. */
const MAX_STEPS = 8;
/** The host stops this many frames ahead of the slowest guest's ack (about 2 s at `TEMPO`). */
const MAX_LEAD = 180;
const HASH_EVERY = 60;
/** A rejoining machine's log comes in parts of about this many characters (a data channel's message has a ceiling). */
const LOG_PART = 48_000;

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
  /** The host's mode, map, seats in play and options, mirrored to guests. */
  settings: RoomSettings = { ...FRESH };
  /** Game seconds per real second: the room's speed, the same on every machine. */
  private pace = TEMPO;
  /** Frames the watchers' stream runs behind the battle (the room's watch delay; the host holds it back). */
  delayFrames = 0;
  /** Host: the commands not yet sent the watchers. */
  private late: Stamped[] = [];
  game: Game | null = null;
  team: Team = 0;
  /** The match as it began (the host answers a rejoin with it). */
  private match: MatchStart | null = null;
  /** Begun: a bundle means something only after the start (or a resume). */
  private started = false;
  /** A machine that joined a match already playing: it has the battle so far to re-run before it shows it (`catchUp`). */
  resuming = false;
  /** A guest: the log of a match it is rejoining, as it arrives. */
  private backlog: Stamped[] = [];
  /** Host: players back from a refresh, and the frame each must reach before the match plays on. */
  private rejoining = new Map<string, number>();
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
  /** A chat line this machine hears (src/ui/chat.ts), its own included. */
  onChat: (l: ChatLine) => void = () => {};
  private said = new Map<string, number[]>();
  /** Host: all-chat lines the watchers may not hear yet (the watch delay), by the frame they were said at. */
  private lateChat: { f: number; side: number; text: string }[] = [];
  /** A watcher: lines heard before its view has reached the frame they were said at. */
  private heldChat: (ChatLine & { f: number })[] = [];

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
        // the host's mode and seat count open more. Joiners past the open seats watch.
        if (s === 'open' && this.isHost() && !this.slots.length) {
          this.slots = Array.from({ length: this.max }, (_, i): Slot => (i === 0 ? { kind: 'human', peer: t.self, ...this.me, alliance: 0 } : i < this.settings.n ? { kind: 'open' } : { kind: 'closed' }));
          this.realign();
        }
        if (s === 'open' && !this.isHost()) this.post({ t: 'hello', ...this.me, ...(this.game ? { playing: true } : {}) });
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
    this.onChat = () => {};
    this.onView = () => {};
    this.t.close();
  }

  private post(m: Msg, to?: string) {
    this.t.send(m, to);
  }

  private mapInfo() {
    return mapById(this.settings.map) ?? mapsFor(modeById(this.settings.mode))[0];
  }

  /** A slot's team: its alliance read back (0 on its own). */
  private static team(sl: Slot) {
    const a = sl.alliance ?? 0;
    return a > TEAM_BASE && a <= TEAM_BASE + MAX_TEAMS ? a - TEAM_BASE : 0;
  }

  /** The filled slots in play, as sides, in side order. */
  private filled(): Seat[] {
    const live = this.slots.slice(0, this.settings.n).flatMap((sl, i) => (sl.kind === 'human' || sl.kind === 'ai' ? [{ i, team: NetSession.team(sl) }] : []));
    return sideOrder(this.mapInfo(), this.settings.together, live).map((i) => {
      const sl = this.slots[i] as Extract<Slot, { kind: 'human' | 'ai' }>;
      return { peer: sl.peer, name: sl.name, faction: sl.faction, alliance: sl.alliance, ...(sl.kind === 'ai' ? { ai: sl.ai } : {}) };
    });
  }

  private readiness(): true | string {
    const seats = this.filled();
    const m = this.mapInfo();
    const open = this.slots.slice(0, this.settings.n).filter((sl) => sl.kind === 'open').length;
    if (seats.length < Math.max(2, m.min)) return open ? `Waiting for ${open === 1 ? 'one more player' : `${open} more players`}…` : `${m.name} needs ${m.min} players`;
    if (new Set(seats.map((x) => x.alliance)).size < 2) return 'Everyone is on one team';
    const waiting = this.slots.slice(0, this.settings.n).filter((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer !== this.t.self && !sl.ready);
    if (waiting.length) return `Waiting for ${waiting.map((w) => w.name).join(', ')} to be ready`;
    return true;
  }

  /**
   * Host: every slot's alliance from the mode. A preset's halves and free for all's lone seats follow the slot;
   * a custom split keeps each slot's chosen team, or takes the map's own.
   */
  private realign() {
    const md = modeById(this.settings.mode);
    const m = this.mapInfo();
    this.slots.forEach((sl, i) => {
      sl.alliance = allianceOf(teamOf(md, m, i, this.settings.n, md.id === 'teams' ? NetSession.team(sl) : 0), i);
    });
  }

  /** Slot `i` given up: open (or closed), keeping its team. */
  private vacate(i: number, kind: 'open' | 'closed' = 'open') {
    this.slots[i] = { kind, alliance: this.slots[i].alliance };
  }

  private openSlot() {
    return this.slots.findIndex((sl, i) => sl.kind === 'open' && i < this.settings.n);
  }

  private lobby() {
    this.onLobby({
      room: this.room,
      status: this.status,
      detail: this.detail,
      isHost: this.isHost(),
      self: this.t.self,
      host: this.t.host,
      slots: this.slots,
      seats: this.filled(),
      ready: this.readiness(),
      observers: this.observers,
      watching: this.observers.some((o) => o.peer === this.t.self),
      layout: this.layout,
      settings: this.settings,
      max: this.max,
      refused: this.refused || undefined,
    });
  }

  private mySlot() {
    return this.slots.find((x): x is Extract<Slot, { kind: 'human' }> => x.kind === 'human' && x.peer === this.t.self);
  }

  /** This player picks a faction, or a team (an alliance id, in a custom split), in the lobby. */
  pick(choice: Faction | { faction?: Faction; alliance?: number }) {
    const c = typeof choice === 'string' ? { faction: choice } : choice;
    if (c.faction) this.me.faction = c.faction;
    if (this.isHost()) {
      const sl = this.mySlot();
      if (sl) Object.assign(sl, c.faction ? { faction: c.faction } : {}, Number.isSafeInteger(c.alliance) ? { alliance: c.alliance } : {});
      this.pushLobby();
    } else this.post({ t: 'pick', ...c });
  }

  /** This player takes open seat `i` (from another seat, or from watching). */
  sit(i: number) {
    if (this.isHost()) this.seat(this.t.self, this.me.name, i);
    else this.post({ t: 'sit', i });
  }

  /** A guest says whether they're ready; the host starts once every guest in a seat is. */
  ready(on: boolean) {
    if (!this.isHost()) this.post({ t: 'ready', on });
  }

  /** The host moves a person into open seat `i`. Locked teams keep a seated guest on their own team. */
  private seat(peer: string, name: string, i: number) {
    const to = this.slots[i];
    if (this.game || !to || to.kind !== 'open' || i >= this.settings.n) return;
    const from = this.slots.findIndex((sl) => sl.kind === 'human' && sl.peer === peer);
    let who: Extract<Slot, { kind: 'human' }>;
    if (from >= 0) {
      if (this.settings.lock && peer !== this.t.self && NetSession.team(this.slots[from]) !== NetSession.team(to) && modeById(this.settings.mode).id !== 'ffa') return;
      who = this.slots[from] as Extract<Slot, { kind: 'human' }>;
      this.vacate(from);
    } else if (this.observers.some((o) => o.peer === peer)) {
      this.observers = this.observers.filter((o) => o.peer !== peer);
      who = { kind: 'human', peer, name, faction: peer === this.t.self ? this.me.faction : 'crown', alliance: i };
    } else return;
    this.slots[i] = { ...who, alliance: to.alliance ?? i, ready: false };
    this.pushLobby();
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
      if (i >= 0) this.vacate(i);
      this.observers.push({ peer, name });
    } else if (!on && watching) {
      const open = this.openSlot();
      if (open < 0) return;
      this.observers = this.observers.filter((o) => o.peer !== peer);
      this.slots[open] = { kind: 'human', peer, name, faction: peer === this.t.self ? this.me.faction : 'crown', alliance: this.slots[open].alliance ?? open };
    } else return;
    this.pushLobby();
  }

  /** The host picks the layout the room will play (a reroll); guests see it in their preview. */
  setLayout(layout: number) {
    if (!this.isHost() || this.game || !Number.isSafeInteger(layout) || layout < 1) return;
    this.layout = layout;
    this.pushLobby();
  }

  /**
   * The host changes the mode, map, seat count or an option. The map follows the mode (its first map when the mode
   * can't play this one), the count both; seats newly in play open, and a person past the last seat moves to an
   * open one or watches. Every guest must say they're ready again.
   */
  setSettings(c: Partial<RoomSettings>) {
    if (!this.isHost() || this.game) return;
    const was = this.settings;
    const s = { ...was };
    if (MODES.some((m) => m.id === c.mode)) s.mode = c.mode!;
    const md = modeById(s.mode);
    if (c.map && mapById(c.map)) s.map = c.map;
    if (!fits(md, mapById(s.map)!)) s.map = mapsFor(md)[0].id;
    if (Number.isSafeInteger(c.n)) s.n = c.n!;
    const [lo, hi] = seatRange(md, mapById(s.map)!);
    s.n = Math.max(lo, Math.min(hi, this.max, s.n));
    if (typeof c.together === 'boolean') s.together = c.together;
    if (typeof c.lock === 'boolean') s.lock = c.lock;
    if (DELAYS.includes(c.delay!)) s.delay = c.delay!;
    if (Number.isSafeInteger(c.speed) && c.speed! >= 0 && c.speed! < SPEEDS.length) s.speed = c.speed!;
    if (PURSE_KEYS.includes(c.purse!)) s.purse = c.purse!;
    if (typeof c.listed === 'boolean') s.listed = c.listed;
    this.settings = s;
    for (let i = was.n; i < s.n; i++) if (this.slots[i]?.kind === 'closed') this.vacate(i);
    for (let i = s.n; i < this.slots.length; i++) {
      const sl = this.slots[i];
      if (sl.kind !== 'human') continue;
      this.vacate(i);
      const open = this.openSlot();
      if (open >= 0) this.slots[open] = { ...sl, alliance: this.slots[open].alliance ?? open };
      else this.observers.push({ peer: sl.peer, name: sl.name });
    }
    if (JSON.stringify(was) !== JSON.stringify(s)) for (const sl of this.slots) if (sl.kind === 'human') sl.ready = false;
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
    } else if (c.kind === 'open' || c.kind === 'closed') this.slots[i] = { kind: c.kind, alliance: Number.isSafeInteger(c.alliance) ? c.alliance : sl.alliance };
    else if (sl.kind !== 'ai' && !c.kind && Number.isSafeInteger(c.alliance)) sl.alliance = c.alliance;
    else if (c.kind === 'ai' || sl.kind === 'ai') {
      const was = sl.kind === 'ai' ? sl : null;
      const ai = c.ai && DIFFS.includes(c.ai) ? c.ai : (was?.ai ?? 'normal');
      const faction = c.faction && ALL_FACTIONS.includes(c.faction) ? c.faction : (was?.faction ?? ALL_FACTIONS[i % ALL_FACTIONS.length]);
      this.slots[i] = { kind: 'ai', peer: `ai${i}`, name: `${ai[0].toUpperCase()}${ai.slice(1)} AI`, faction, alliance: Number.isSafeInteger(c.alliance) ? c.alliance! : (sl.alliance ?? i), ai };
    }
    this.pushLobby();
  }

  /** The host starts the match; `layout` picks where the expansions lie (a menu's reroll), else the seed's own. */
  start(layout?: number) {
    if (!this.isHost() || this.readiness() !== true || this.game) return;
    const seed = (Math.random() * 4294967296) >>> 0;
    const { map, speed, delay, purse } = this.settings;
    const s: MatchStart = { seed, seats: this.filled(), observers: this.observers, layout: Number.isSafeInteger(layout) ? layout : this.layout, map, speed, delay, purse };
    this.post({ t: 'start', ...s });
    this.begin(s);
  }

  private begin(s: MatchStart, watch = false) {
    this.match = s;
    this.started = true;
    this.seats = s.seats;
    this.observers = s.observers ?? [];
    this.observer = watch || !s.seats.some((x) => x.peer === this.t.self);
    // a watcher draws side 0's screen with everything revealed (main builds it as a spectator)
    this.team = (this.observer ? 0 : s.seats.findIndex((x) => x.peer === this.t.self)) as Team;
    this.pace = (SPEEDS[s.speed ?? 1] ?? SPEEDS[1]).x * TEMPO;
    // whole game seconds, so the watchers' hashes land on frames the host still holds
    this.delayFrames = Math.round((DELAYS.includes(s.delay ?? 0) ? (s.delay ?? 0) : 0) * this.pace) * HASH_EVERY;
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
    this.realign();
    this.post({ t: 'lobby', slots: this.slots, observers: this.observers, layout: this.layout, settings: this.settings });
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
        return { kind: 'open', alliance: sl.alliance };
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
        const name = String(m.name).slice(0, 24);
        if (this.game) {
          if (!m.playing) this.rejoin(from, name);
          return;
        }
        const faction = ALL_FACTIONS.includes(m.faction) ? m.faction : 'crown';
        const seat = this.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === from);
        const watcher = this.observers.find((o) => o.peer === from);
        if (seat) Object.assign(seat, { name, faction });
        else if (watcher) watcher.name = name;
        else {
          const i = this.openSlot();
          // no seat left: watch, if there's room for that
          if (i < 0 && this.observers.length < MAX_OBSERVERS) this.observers.push({ peer: from, name });
          else if (i < 0) {
            this.post({ t: 'refuse', why: 'The room is full' }, from);
            return;
          } else this.slots[i] = { kind: 'human', peer: from, name, faction, alliance: this.slots[i].alliance ?? i };
        }
        this.pushLobby();
        return;
      }
      case 'pick': {
        const seat = this.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === from);
        if (!host || !seat || this.game) return;
        if (m.faction && ALL_FACTIONS.includes(m.faction)) seat.faction = m.faction;
        // a team of a custom split, unless the host has locked the teams
        if (Number.isSafeInteger(m.alliance) && m.alliance! > TEAM_BASE && m.alliance! <= TEAM_BASE + MAX_TEAMS && this.settings.mode === 'teams' && !this.settings.lock) seat.alliance = m.alliance!;
        this.pushLobby();
        return;
      }
      case 'sit': {
        const name = this.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === from)?.name ?? this.observers.find((o) => o.peer === from)?.name;
        if (host && name && Number.isSafeInteger(m.i)) this.seat(from, name, m.i);
        return;
      }
      case 'ready': {
        const seat = this.slots.find((sl): sl is Extract<Slot, { kind: 'human' }> => sl.kind === 'human' && sl.peer === from);
        if (!host || !seat || this.game || typeof m.on !== 'boolean') return;
        seat.ready = m.on;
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
          if (m.settings && typeof m.settings === 'object') this.settings = { ...FRESH, ...m.settings };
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
          this.begin({ seed: m.seed, seats: m.seats, observers: Array.isArray(m.observers) ? m.observers : [], ...(Number.isSafeInteger(m.layout) ? { layout: m.layout } : {}), ...(mapById(m.map) ? { map: m.map } : {}), speed: Number(m.speed) | 0, delay: Number(m.delay) | 0, ...(PURSE_KEYS.includes(m.purse!) ? { purse: m.purse } : {}) });
        return;
      case 'c': {
        // the host stamps a guest's commands for that guest's own side, whatever they say
        const team = this.seats.findIndex((s) => s.peer === from);
        if (!host || team < 0 || !Array.isArray(m.c) || this.dropped.has(from)) return;
        for (const c of m.c.slice(0, 64)) if (validCommand(c)) this.pending.push({ f: 0, t: team as Team, c });
        return;
      }
      case 'log':
        if (!host && !this.started && Array.isArray(m.c)) for (const s of m.c) if (validCommand(s.c) && Number.isSafeInteger(s.f) && s.f >= 0) this.backlog.push(s);
        return;
      case 'resume': {
        const s = m.s;
        if (host || this.started || !Number.isSafeInteger(m.f) || !s || !Number.isSafeInteger(s.seed) || !Array.isArray(s.seats)) return;
        for (const x of this.backlog) if (x.f < m.f) this.byFrame.get(x.f)?.push(x) ?? this.byFrame.set(x.f, [x]);
        this.backlog = [];
        this.confirmed = m.f;
        this.resuming = true;
        this.begin({ seed: s.seed, seats: s.seats, observers: Array.isArray(s.observers) ? s.observers : [], ...(Number.isSafeInteger(s.layout) ? { layout: s.layout } : {}), ...(mapById(s.map) ? { map: s.map } : {}), speed: Number(s.speed) | 0, delay: Number(s.delay) | 0, ...(PURSE_KEYS.includes(s.purse!) ? { purse: s.purse } : {}) }, m.watch === true);
        return;
      }
      case 'b':
        if (host || !this.started || !Number.isSafeInteger(m.f) || !Array.isArray(m.c)) return;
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
      case 'say':
        if (host && this.game) this.relayChat(from, cleanChat(m.text), m.team === true);
        return;
      case 'chat': {
        const seat = Number.isSafeInteger(m.side) ? this.seats[m.side] : undefined;
        const text = cleanChat(m.text);
        if (host || !seat || seat.ai || !text) return;
        const line = { side: m.side as Team, name: seat.name, text, team: m.team === true };
        // a watcher still catching up shows it once its view reaches the frame it was said at
        if (this.observer && Number.isSafeInteger(m.f) && m.f! > (this.game?.frameNo ?? 0)) this.heldChat.push({ ...line, f: m.f! });
        else this.onChat(line);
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

  /**
   * Host: a hello to a match already playing, from a player back from a refresh or a dropped tab, or from someone
   * who would watch. They get the start and the command log so far, re-run it without drawing (`catchUp`), and
   * join the stream; a player's return holds the match, as their silence did, until they have caught up. A player
   * the match has dropped (their side yielded) comes back to watch.
   */
  private rejoin(peer: string, name: string) {
    const g = this.game!;
    const side = this.seats.findIndex((x) => x.peer === peer && !x.ai);
    const player = side >= 0 && !this.dropped.has(peer) && !g.players[side]?.defeated;
    if (!this.match || g.state !== 'playing') return this.post({ t: 'refuse', why: 'This match is over' }, peer);
    if (!player && !this.observers.some((o) => o.peer === peer)) {
      if (this.observers.length >= MAX_OBSERVERS) return this.post({ t: 'refuse', why: 'This match has all the watchers it can take' }, peer);
      this.observers.push({ peer, name });
    }
    // a player picks up where the battle stands, a watcher where the watch delay has it
    const upto = player ? g.frameNo : Math.max(0, g.frameNo - this.delayFrames);
    let part: Stamped[] = [],
      size = 0;
    for (const x of g.commandLog ?? []) {
      if (x.f >= upto) break;
      part.push(x);
      size += JSON.stringify(x.c).length + 16;
      if (size > LOG_PART) {
        this.post({ t: 'log', c: part }, peer);
        part = [];
        size = 0;
      }
    }
    if (part.length) this.post({ t: 'log', c: part }, peer);
    this.post({ t: 'resume', s: { ...this.match, observers: this.observers }, f: upto, watch: !player }, peer);
    if (player) {
      this.rejoining.set(peer, upto);
      this.acks.set(peer, 0);
    }
    console.info(`[net] ${name} ${player ? 'rejoins' : 'joins to watch'} at frame ${upto}: ${g.commandLog?.length ?? 0} commands sent`);
  }

  /**
   * Back in a match already playing: re-run the battle so far (the log the host sent, and the stream since) as
   * fast as this machine can, without drawing or sound, until it's level with the stream. `progress` gets 0–1.
   * Resolves false if `stop` says to give up.
   */
  async catchUp(progress: (k: number) => void, stop: () => boolean): Promise<boolean> {
    const g = this.game!;
    const from = g.frameNo;
    const t0 = performance.now();
    const loud = quiet(g);
    try {
      while (this.confirmed - g.frameNo > 6) {
        const t0 = performance.now();
        while (g.frameNo < this.confirmed && performance.now() - t0 < 40 && g.state === 'playing') this.stepOne(g);
        progress((g.frameNo - from) / Math.max(1, this.confirmed - from));
        // (the host holds the match for a player until this reaches where it stands)
        this.post({ t: 'a', f: g.frameNo });
        await new Promise((r) => setTimeout(r, 0));
        if (stop() || g.life.signal.aborted) return false;
        if (g.state !== 'playing') break;
      }
      console.info(`[net] caught up ${g.frameNo - from} frames in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      return true;
    } finally {
      loud();
      this.resuming = false;
    }
  }

  /**
   * Say a line to everyone in the match, or (`team`) to this side's allies. The host relays it to whoever hears
   * it (a guest's goes through the host, star-wise). Watchers listen; they don't speak to the players.
   */
  chat(text: string, team: boolean) {
    const t = cleanChat(text);
    if (!t || !this.game || this.observer) return;
    if (this.isHost()) this.relayChat(this.t.self, t, team);
    else this.post({ t: 'say', text: t, team });
  }

  /** Host: a line from `from` to each machine that hears it (allies only for team chat; watchers hear the rest). */
  private relayChat(from: string, text: string, team: boolean) {
    const side = this.seats.findIndex((s) => s.peer === from);
    if (side < 0 || this.dropped.has(from)) return;
    const now = performance.now();
    const recent = (this.said.get(from) ?? []).filter((t) => now - t < CHAT_WINDOW);
    if (recent.length >= CHAT_BURST) return;
    this.said.set(from, [...recent, now]);
    const ally = this.seats[side].alliance;
    for (const s of this.seats) {
      if (s.ai || (team && s.alliance !== ally)) continue;
      if (s.peer === this.t.self) this.onChat({ side: side as Team, name: this.seats[side].name, text, team });
      else this.post({ t: 'chat', side, text, team }, s.peer);
    }
    // the watchers hear the rest the watch delay late, as they see the battle: a plan said aloud mustn't reach them first
    if (!team) this.lateChat.push({ f: this.game?.frameNo ?? 0, side, text });
    this.sendLateChat();
  }

  /** Host: the held lines the watchers' view has now reached, stamped with their frame. */
  private sendLateChat() {
    const upto = (this.game?.frameNo ?? 0) - this.delayFrames;
    while (this.lateChat.length && this.lateChat[0].f <= upto) {
      const { f, side, text } = this.lateChat.shift()!;
      for (const o of this.observers) this.post({ t: 'chat', side, text, team: false, f }, o.peer);
    }
  }

  private keepAlive() {
    this.post({ t: 'ping' });
    if (this.isHost()) this.advertise();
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

  /**
   * Host: the room on the public list as it stands (its seats, or the match under way, which late comers watch), or
   * off it when the host unlisted it or the match is over. The transport sends only changes, a few seconds apart.
   */
  private advertise() {
    const g = this.game;
    if (!this.t.advertise || this.status !== 'open') return;
    if (!this.settings.listed || (g && g.state !== 'playing') || this.view.desync) return this.t.advertise(null);
    const seats = this.slots.slice(0, this.settings.n);
    this.t.advertise({
      room: this.room,
      host: this.me.name.replace(/[<>\u0000-\u001f\u007f]/g, '').slice(0, 24),
      mode: this.settings.mode,
      map: this.settings.map,
      filled: this.match ? this.seats.length : seats.filter((sl) => sl.kind === 'human' || sl.kind === 'ai').length,
      seats: this.match ? this.seats.length : this.settings.n,
      open: this.match ? 0 : seats.filter((sl) => sl.kind === 'open').length,
      watchers: this.observers.length,
      playing: !!this.match,
    });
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
    // players back from a refresh, still re-running the battle: the match holds for them (no drop while they catch up)
    for (const [peer, to] of this.rejoining) {
      const s = this.seats.find((x) => x.peer === peer);
      const at = this.acks.get(peer) ?? 0;
      if (!s || this.dropped.has(peer) || at >= to) this.rejoining.delete(peer);
      else if (!silent.includes(s.name)) silent.push(`${s.name} (catching up, ${Math.floor((100 * at) / Math.max(1, to))}%)`);
    }
    const waiting = silent.length ? { who: silent, left: left < DROP_MS ? Math.ceil(left / 1000) : 0 } : null;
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
    // every machine at the room's speed: the host's clock paces the match, and the speed menu is closed online
    this.acc = Math.min(this.acc + dt * this.pace, MAX_STEPS * Game.STEP);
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
        // held two minutes, and the watch delay longer: a watcher's hash comes that far behind
        this.hashes.delete(g.frameNo - HASH_EVERY * 120 - this.delayFrames);
      }
    }
    if (this.lateChat.length) this.sendLateChat();
    if (n || now - this.lastSent > 250) {
      this.lastSent = now;
      const b: Msg = { t: 'b', f: g.frameNo, c: out };
      // (held back even with nobody watching yet: a late watcher picks the stream up where the delay has it)
      if (!this.delayFrames) this.post(b);
      else {
        // the players get every frame as it's played; the watchers the same stream, the delay behind
        for (const s of this.seats) if (!s.ai && s.peer !== this.t.self) this.post(b, s.peer);
        this.late.push(...out);
        const upto = g.frameNo - this.delayFrames;
        if (upto > 0) {
          let k = 0;
          while (k < this.late.length && this.late[k].f < upto) k++;
          const c = this.late.splice(0, k);
          for (const o of this.observers) this.post({ t: 'b', f: upto, c }, o.peer);
        }
      }
    }
  }

  private guestUpdate(g: Game, dt: number) {
    while (this.heldChat.length && this.heldChat[0].f <= g.frameNo) {
      const { f: _, ...line } = this.heldChat.shift()!;
      this.onChat(line);
    }
    if (this.outbox.length) {
      this.post({ t: 'c', c: this.outbox.splice(0, 64) });
    }
    if (this.stopped() || this.resuming) return;
    this.acc = Math.min(this.acc + dt * this.pace, MAX_STEPS * Game.STEP);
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
    for (let i = 0; i < steps && g.state === 'playing'; i++) this.stepOne(g);
    const now = performance.now();
    if (now - this.lastAck > 100) {
      this.lastAck = now;
      this.post({ t: 'a', f: g.frameNo });
    }
  }

  /** A guest steps one frame the host has covered, and reports its hash every HASH_EVERY. */
  private stepOne(g: Game) {
    const f = g.frameNo;
    for (const s of this.byFrame.get(f) ?? []) g.apply(s.t, s.c);
    this.byFrame.delete(f);
    g.step();
    if (g.frameNo % HASH_EVERY === 0) {
      const h = g.stateHash();
      this.hashes.set(g.frameNo, h);
      this.hashes.delete(g.frameNo - HASH_EVERY * 120 - this.delayFrames);
      this.post({ t: 'h', f: g.frameNo, h });
    }
  }

  /** This machine's state hash at a frame of the last two minutes (tests compare machines with it). */
  hashAt(f: number): number | undefined {
    return this.hashes.get(f);
  }
}
