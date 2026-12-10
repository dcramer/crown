/**
 * The home screen is the match setup, as an RTS lobby is: the live battle behind; your people (banner,
 * motto, how they fight) and the small entries (watch, codex, settings, about) at the left; and the war
 * council. The mode leads, as in SC2: 1 v 1, 2 v 2, 3 v 3, 4 v 4, custom teams or free for all
 * (src/world/modes.ts) picks the maps offered and how many sit, and the seats stand in their team boxes,
 * each you, the computer at a difficulty, open for a friend, or closed, with their people (and, in a custom
 * split, their team). Start; or, with an open seat, "Open the Room", which carries the council into the
 * online room (src/ui/Lobby.ts) for friends to fill. docs/LOBBY.md has the design.
 *
 * A map is generated for the sides that play, so a closed seat leaves the map a side smaller, and the
 * map's least number must still sit.
 *
 * Scale: lengths and type follow `--u` (the screen as 640×360 units, so text stays crisp at any size);
 * the HUD's frames show 1:1 (src/ui/hudArt.ts draws them fine), and the menu's own pixel art (banners,
 * crest, wordmark) at whole pixels, `--px`, finer than the battle's own.
 *
 * Keys: up and down walk the controls, left and right change the one in hand, Enter starts.
 */
import type { Game, GameOptions } from '../core/Game';
import { ALL_FACTIONS, FACTIONS, PURSES, PURSE_KEYS, type Faction, type Purse, type Team } from '../core/defs';
import { ROOM_RE } from '../net/signal-protocol';
import type { RoomSettings, SlotChange } from '../net/session';
import { buildTag } from '../build';
import { Pix } from '../pixel/Pix';
import { TEAM_RAMPS } from '../pixel/palette';
import { SPEEDS, TEMPO } from '../core/tempo';
import { mapLayout } from '../world/GameMap';
import { MAPS, mapById, mapFor, type MapInfo } from '../world/maps';
import { MAX_TEAMS, MODES, allianceOf, fits, mapsFor, modeById, numbered, seatRange, sideOrder, teamOf, type ModeId } from '../world/modes';
import { MAP, boxesOf, councilBody, mapFacts, placeRules, renderBoxes, setCycler, setOpt, type CycleKey, type SeatView } from './council';
import { newRoomCode } from './Lobby';
import { openSettings } from './dialogs';
import { layersOpen } from './layer';
import { chunkFailed, chunks, noteStale } from './chunks';
import { paintVellum } from './WarTable';
import { BANNER, banner, crest, panelTile, pip, rule, seatShield, toCanvas, wordmark } from './heraldry';
import { plateFrame, slotFrame } from './hudArt';
import { touchOnly, WATCH_ONLY } from './touch';

type Diff = GameOptions['difficulty'];
/** Who sits in a seat: this player, the computer at a difficulty, a friend online, or nobody. */
type Who = 'you' | Diff | 'open' | 'closed';
type Pick = Faction | 'any';
interface Seat {
  who: Who;
  f: Pick;
  /** A custom split's team for this seat, 0 for the map's own. */
  team: number;
}
interface Setup {
  mode: ModeId;
  map: MapInfo['id'];
  /** How many play (within the mode's and the map's range). */
  n: number;
  seats: Seat[];
  /** The game speed (`SPEEDS` index). */
  speed: number;
  /** The opening purse. */
  purse: Purse;
  /** Allies take neighbouring halls (else the teams alternate), on a map with no fixed sides. */
  together: boolean;
}
/** What the room needs to set itself up as this screen was: this player's choice, then each other slot. */
export interface RoomPreset {
  me: { faction: Faction; alliance: number };
  slots: SlotChange[];
  /** The layout this screen showed (its Reroll), which the room then plays. */
  layout?: number;
  /** The mode, map, seat count and options this screen showed. */
  settings?: Partial<RoomSettings>;
}

export interface TitleHooks {
  play(opts: GameOptions): void;
  room(code: string, preset?: RoomPreset): void;
}

const SEATS = Math.max(...MAPS.map((m) => m.max));
const AI: Diff[] = ['easy', 'normal', 'hard'];
const WHO: Who[] = [...AI, 'open', 'closed'];
const WHO_NAME: Record<Who, string> = { you: 'You', easy: 'Easy AI', normal: 'Normal AI', hard: 'Hard AI', open: 'Open seat', closed: 'Closed' };

const PLAY: Record<Faction, string> = {
  crown: 'Villeins, monks and trebuchets. Advances through the Ages; rings the bell when raided.',
  horn: 'Conscripts, Stealth Boars and Hogvesters. Grows Bitterium, builds from the Yurt, runs on power.',
  wild: 'Whisps, sentinels and druids. Grows its halls, walks them, and owns the night.',
  well: 'Ingeneers, Mech Masons and a Councillor on the field. Builds together; raises a Galvanic Colossus.',
  rime: 'Rimelings by the pair, Hydrolisks and Overlorns. Everything hatches; the ground freezes where they stand.',
  coin: 'Pikeneers, Triflemen and Ribald Guns, by the squad. Stakes the map, and calls in its Contract.',
};

const MORE: { m: string; label: string; hint: string }[] = [
  { m: 'games', label: 'Open Games', hint: 'Join a room someone is hosting, or watch a battle under way' },
  { m: 'watch', label: 'Watch a Battle', hint: 'Two computer generals fight it out while you watch' },
  { m: 'replays', label: 'Replays', hint: 'Watch your past battles again' },
  { m: 'codex', label: 'Codex', hint: 'Every people, unit, building and spell, and the lore of the Vale' },
  { m: 'settings', label: 'Settings', hint: 'Sound and camera' },
  { m: 'about', label: 'About', hint: 'Credits and build' },
];

const url = (p: Pix) => toCanvas(p).toDataURL();
/** The art, drawn once per page. The frames are the HUD's own (./hudArt.ts). */
type Art = { vars: string; pairs: [string, string][]; banners: Record<Faction, string>; crest: string; rule: string };
let art: Art | null = null;
/** The council's art as CSS variables and images (the online room, src/ui/Lobby.ts, wears it too). */
export function getArt(): Art {
  if (art) return art;
  const pairs = (
    [
      ['--fe-plate', plateFrame('crown')],
      ['--fe-slot', slotFrame('crown')],
      ['--fe-slot-hot', slotFrame('crown', true)],
      ['--fe-tile', url(panelTile())],
      ['--pip', url(pip())],
    ] as const
  ).map(([k, u]): [string, string] => [k, `url(${u})`]);
  const vars = pairs.map(([k, v]) => `${k}:${v}`).join(';');
  const banners = Object.fromEntries(ALL_FACTIONS.map((f) => [f, url(banner(f))])) as Record<Faction, string>;
  art = { vars, pairs, banners, crest: url(crest()), rule: url(rule()) };
  return art;
}

/** The council's frame and slot art on the page itself, so every dialog (`.modal .panel`) wears the board too. */
export function wearCouncil() {
  for (const [k, v] of getArt().pairs) document.documentElement.style.setProperty(k, v);
}

/**
 * Layout units (the screen as 640×360) and whole art pixels, finer than the battle's 2×. A phone or tablet
 * stacks its screens rather than filling a 640×360 frame, at a fixed, finger-sized scale.
 */
export function scales() {
  if (touchOnly()) return { u: 2, px: innerHeight < 560 ? 1 : 2 };
  const u = Math.min(innerWidth / 640, innerHeight / 360);
  return { u, px: Math.max(1, Math.round((u * 2) / 3)) };
}

const mapOf = (id: string) => mapById(id) ?? MAPS[0];
/** The mode a saved setup from before modes meant: the preset its map and count make, else custom teams or free for all. */
const modeOf = (m: MapInfo, n: number): ModeId =>
  (MODES.find((md) => md.per && md.per * 2 === n && fits(md, m)) ?? MODES.find((md) => !md.per && fits(md, m)) ?? MODES[0]).id;
function loadSetup(): Setup {
  const seat = (i: number): Seat => ({ who: i ? 'normal' : 'you', f: i ? 'any' : 'crown', team: 0 });
  const fresh: Setup = { mode: '1v1', map: MAPS[0].id, n: MAPS[0].min, seats: Array.from({ length: SEATS }, (_, i) => seat(i)), speed: 1, purse: 'default', together: true };
  try {
    const s = JSON.parse(localStorage.getItem('crown.match') ?? '') as Setup;
    if (!Array.isArray(s.seats) || s.seats.length !== SEATS) return fresh;
    const seats = s.seats.map((x, i) => ({
      who: i === 0 ? 'you' : WHO.includes(x.who) ? x.who : 'normal',
      f: x.f === 'any' || ALL_FACTIONS.includes(x.f as Faction) ? x.f : 'any',
      team: x.team >= 0 && x.team <= MAX_TEAMS ? x.team : 0,
    }));
    // (a save from before modes: chosen teams were a custom split)
    const mode = modeById(s.mode ?? (seats.some((x) => x.team) ? 'teams' : modeOf(mapOf(s.map), s.n | 0)));
    const map = fits(mode, mapOf(s.map)) ? mapOf(s.map) : mapsFor(mode)[0];
    const [lo, hi] = seatRange(mode, map);
    const speed = s.speed >= 0 && s.speed < SPEEDS.length ? s.speed | 0 : 1;
    const purse = PURSE_KEYS.includes(s.purse) ? s.purse : 'default';
    return { mode: mode.id, map: map.id, n: Math.max(lo, Math.min(hi, s.n | 0)), seats, speed, purse, together: s.together !== false };
  } catch {
    return fresh;
  }
}

const isAI = (w: Who): w is Diff => (AI as string[]).includes(w);
const randomOf = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const cycle = <T>(a: readonly T[], v: T, d: number) => a[(a.indexOf(v) + d + a.length) % a.length];

/** The home screen over `game`, the live battle behind it (src/ui/titleBattle.ts, owned by main.ts). */
export function mountTitle(app: HTMLElement, game: Game, hooks: TitleHooks): () => void {
  const A = getArt();
  const setup = loadSetup();
  const seats = setup.seats;
  // the backdrop's own layout to start with (titleBattle.ts seeds it in range): its map is the preview's, already made
  let layout = game.seed <= 9999 ? game.seed : 1 + Math.floor(Math.random() * 9999);
  const backdropKey = `${mapFor(game.players.length, game.opts.map).id}:${game.players.length}:${game.seed}`;

  const el = document.createElement('div');
  el.className = 'title fe';
  el.style.cssText = A.vars;
  el.innerHTML = `
    <div class="fe-shade"></div>
    <aside class="fe-side">
      <header class="fe-brand">
        <img class="fe-crest" src="${A.crest}" alt=""/>
        <h1 class="logo"><img class="fe-word" alt="Crown"/></h1>
        <img class="fe-rule" src="${A.rule}" alt=""/>
        <div class="tagline">The War for the Sundered Vale</div>
      </header>
      <section class="fe-people">
        <img class="fe-banner" alt=""/>
        <div class="fe-who"><h3></h3><p class="motto"></p><p class="line"></p></div>
      </section>
      <nav class="fe-more">${MORE.map((e) => `<button data-m="${e.m}" title="${e.hint}">${e.label}</button>`).join('')}</nav>
    </aside>
    <main class="fe-board">
      <header class="fe-head"><h2>War Council</h2><span class="fe-status"></span></header>
      ${councilBody()}
      <footer class="fe-foot">
        <span class="lbl">Join a room</span><input class="mp-code" maxlength="12" placeholder="Code" spellcheck="false" aria-label="Room code"/><button class="sec mp-join">Join</button>
        <button class="go start">Start Battle</button>
      </footer>
    </main>
    <div class="fe-keys"><kbd>↑</kbd><kbd>↓</kbd><span>choose</span><kbd>←</kbd><kbd>→</kbd><span>change</span><kbd>Enter</kbd><span>start</span></div>
    <div class="build-tag">${buildTag}</div>`;
  document.body.appendChild(el);
  const life = new AbortController();
  const on = { signal: life.signal };
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;
  // a phone or tablet watches: the council's seats give way to a note, and joining a room means watching it
  const watchOnly = touchOnly();
  if (watchOnly) {
    el.classList.add('watch-only');
    const note = document.createElement('p');
    note.className = 'fe-watchnote';
    note.textContent = WATCH_ONLY;
    $('.fe-board').prepend(note);
    $('.mp-join').textContent = 'Watch';
  }

  // ---- scale
  const rescale = () => {
    const { u, px } = scales();
    el.style.setProperty('--u', `${u}px`);
    el.style.setProperty('--px', `${px}px`);
    // the wordmark is drawn at the size it shows, in whole art pixels
    void document.fonts.load('800 30px Cinzel').then(() => {
      if (life.signal.aborted) return;
      const p = wordmark('Crown', Math.round((22 * u) / px));
      const img = $<HTMLImageElement>('.fe-word');
      img.src = url(p);
      img.style.setProperty('--w', String(p.w));
      img.style.setProperty('--h', String(p.h));
    });
  };
  rescale();
  addEventListener('resize', rescale, on);

  // ---- the seats
  const map = () => mapOf(setup.map);
  const mode = () => modeById(setup.mode);
  /** A seat's team (0: on its own) and alliance id. */
  const team = (i: number) => teamOf(mode(), map(), i, setup.n, seats[i].team);
  const alliance = (i: number) => allianceOf(team(i), i);
  /** The seats that play, with their seat index (closed seats sit out). */
  const playing = () => seats.slice(0, setup.n).flatMap((s, i) => (s.who === 'closed' ? [] : [{ s, i }]));
  /** The seats that play in side order: side 0 first (src/world/modes.ts). */
  const order = () => sideOrder(map(), setup.together, playing().map(({ i }) => ({ i, team: team(i) })));
  const anyOpen = () => playing().some(({ s }) => s.who === 'open');
  const why = (): string | null => {
    const m = map();
    if (playing().length < m.min) return `${m.name} needs ${m.min} players or more: open a closed seat`;
    if (new Set(playing().map(({ i }) => alliance(i))).size < 2) return 'Everyone is on one team';
    return null;
  };

  const preview = $<HTMLCanvasElement>('.fe-map canvas');
  let mapKey = '';
  let mapBase: HTMLCanvasElement | null = null;
  let starts: { tx: number; tz: number }[] = [];
  const mottos: Partial<Record<Faction, string>> = {};

  const sync = () => {
    localStorage.setItem('crown.match', JSON.stringify(setup));
    const m = map();
    const md = mode();
    const [lo, hi] = seatRange(md, m);
    setCycler($('.fe-mapsel'), 'mode', numbered(md.name), true);
    setCycler($('.fe-mapsel'), 'n', `<span class="num">${setup.n}</span>`, lo < hi);
    setCycler($('.fe-mapcol'), 'map', m.name, mapsFor(md).length > 1);
    const sides = order();
    const custom = md.id === 'teams';
    const seat = (i: number): SeatView => {
      const s = seats[i];
      const side = sides.indexOf(i);
      return {
        i,
        side,
        who: WHO_NAME[s.who],
        whoLive: i > 0,
        f: side < 0 ? '' : s.who === 'open' ? 'Their choice' : s.f === 'any' ? 'Random' : FACTIONS[s.f].short,
        fLive: side >= 0 && s.who !== 'open',
        team: `Team <span class="num">${team(i)}</span>`,
        teamLive: true,
        me: i === 0,
      };
    };
    const boxes = boxesOf(md.per, md.id === 'ffa', setup.n, team).map((b) => ({ ...b, seats: b.seats.map(seat) }));
    renderBoxes($('.fe-well'), boxes, { team: custom, state: false });
    // the speed always; teams together where the teams could sit either way
    const col = $('.fe-rules');
    setOpt(col, 'speed', SPEEDS[setup.speed].name, true);
    setOpt(col, 'purse', PURSES[setup.purse].name, true);
    setOpt(col, 'together', setup.together ? 'Yes' : 'Apart', true, (md.per ?? 2) > 1 && md.id !== 'ffa' && !m.sides);
    setOpt(col, 'lock', '', false, false);
    setOpt(col, 'delay', '', false, false);
    setOpt(col, 'listed', '', false, false);
    placeRules($('.fe-body'));
    // (the map's description is its preview's tooltip; the facts under it say what's in it)
    $('.fe-map').title = m.blurb;
    $('.fe-layout b').textContent = `#${layout}`;
    const n = Math.max(m.min, Math.min(m.max, playing().length));
    const key = `${m.id}:${n}:${layout}`;
    if (key !== mapKey) {
      mapKey = key;
      const g = key === backdropKey ? game.map : mapLayout(layout, n, m.id);
      starts = g.starts;
      mapBase = valeBase(g);
      $('.fe-facts').innerHTML = mapFacts(m, g, n);
    }
    drawSeats(preview, mapBase!, starts, sides.length);
    const open = anyOpen();
    const no = why();
    $('.fe-status').textContent = no ?? (open ? 'Open seats wait for friends: open the room and send them its code' : `${md.name} · ${m.name}`);
    const go = $<HTMLButtonElement>('.start');
    go.textContent = open ? 'Open the Room' : 'Start Battle';
    go.disabled = !!no;
    // your people, large
    const mine = seats[0].f === 'any' ? null : seats[0].f;
    const ban = $<HTMLImageElement>('.fe-banner');
    ban.src = A.banners[mine ?? 'crown'];
    ban.style.setProperty('--w', String(BANNER.w));
    ban.style.setProperty('--h', String(BANNER.h));
    ban.classList.toggle('any', !mine);
    $('.fe-who h3').textContent = mine ? FACTIONS[mine].name : 'A People by Lot';
    $('.fe-who .motto').textContent = mine ? (mottos[mine] ?? '') : 'Fortune picks your banner when the battle begins.';
    $('.fe-who .line').textContent = mine ? PLAY[mine] : '';
    // the council's board wears your people's metal, as the battle's chrome will
    $('.fe-board').style.setProperty('--fe-plate', `url(${plateFrame(mine ?? 'crown')})`);
  };

  const FACT: Pick[] = ['any', ...ALL_FACTIONS];
  const TEAM_NOS = Array.from({ length: MAX_TEAMS }, (_, t) => t + 1);
  /** A mode or map change: keep the map if the mode plays it, and the count within both. */
  const fit = () => {
    const md = mode();
    if (!fits(md, map())) setup.map = mapsFor(md)[0].id;
    const [lo, hi] = seatRange(md, map());
    setup.n = Math.max(lo, Math.min(hi, setup.n));
  };
  /** Step a cycler: the mode, map, count or an option (no seat), or a seat's who, people or team. */
  const step = (k: CycleKey, i: number, d: number) => {
    if (k === 'mode') {
      setup.mode = cycle(MODES, mode(), d).id;
      fit();
    } else if (k === 'map') {
      setup.map = cycle(mapsFor(mode()), map(), d).id;
      fit();
    } else if (k === 'n') {
      const [lo, hi] = seatRange(mode(), map());
      setup.n = lo + ((setup.n - lo + d + (hi - lo + 1)) % (hi - lo + 1));
    } else if (k === 'speed') setup.speed = (setup.speed + d + SPEEDS.length) % SPEEDS.length;
    else if (k === 'purse') setup.purse = cycle(PURSE_KEYS, setup.purse, d);
    else if (k === 'together') setup.together = !setup.together;
    else if (k === 'who' && i > 0) seats[i].who = cycle(WHO, seats[i].who, d);
    else if (k === 'f' && seats[i].who !== 'open' && seats[i].who !== 'closed') seats[i].f = cycle(FACT, seats[i].f, d);
    else if (k === 'team') seats[i].team = cycle(TEAM_NOS, team(i), d);
    sync();
  };
  const seatOf = (c: Element) => Number(c.closest<HTMLElement>('.fe-seat')?.dataset.i ?? -1);
  $('.fe-body').addEventListener('click', (e) => {
    const t = e.target as Element;
    const c = t.closest<HTMLElement>('.fe-cycle');
    if (c && !c.classList.contains('fixed')) step(c.dataset.k as CycleKey, seatOf(c), t.closest('.prev') ? -1 : 1);
  });

  // ---- start
  const begin = () => {
    if (why() || watchOnly) return;
    const f = (p: Pick): Faction => (p === 'any' ? randomOf(ALL_FACTIONS) : p);
    if (anyOpen()) {
      // the room seats this player first; the others follow in seat order, and the rest stay shut
      const slots = Array.from({ length: SEATS }, (_, i): SlotChange => {
        const s = seats[i];
        if (i === 0) return {};
        if (i >= setup.n || s.who === 'closed') return { kind: 'closed', alliance: alliance(i) };
        return s.who === 'open' ? { kind: 'open', alliance: alliance(i) } : { kind: 'ai', ai: s.who as Diff, faction: f(s.f), alliance: alliance(i) };
      });
      const me = { faction: f(seats[0].f), alliance: alliance(0) };
      localStorage.setItem('crown.faction', me.faction);
      const { mode, map, n, speed, purse, together } = setup;
      return hooks.room(newRoomCode(), { me, slots, layout, settings: { mode, map, n, speed, purse, together } });
    }
    const used = order();
    const sides = used.map((i) => f(seats[i].f));
    const me = used.indexOf(0);
    hooks.play({
      faction: sides[me],
      enemyFaction: sides[me ? 0 : 1],
      sides,
      alliances: used.map(alliance),
      ai: used.map((i) => (isAI(seats[i].who) ? (seats[i].who as Diff) : null)),
      difficulty: used.map((i) => seats[i].who).find(isAI) ?? 'normal',
      spectate: false,
      layout,
      map: setup.map,
      localTeam: me as Team,
      speed: SPEEDS[setup.speed].x * TEMPO,
      ...(setup.purse !== 'default' ? { purse: setup.purse } : {}),
    });
  };
  $<HTMLButtonElement>('.start').onclick = begin;
  $<HTMLButtonElement>('.reroll').onclick = () => {
    layout = 1 + Math.floor(Math.random() * 9999);
    sync();
  };

  // ---- keys: up and down walk the controls in reading order, left and right change one, Enter starts
  const controls = () => [...el.querySelectorAll<HTMLElement>('.fe-cycle:not(.fixed) .val, .reroll, .start:not([disabled]), .fe-more button')].filter((b) => !b.closest('[hidden]'));
  addEventListener(
    'keydown',
    (e) => {
      if (layersOpen()) return;
      const at = document.activeElement as HTMLElement | null;
      if (at instanceof HTMLInputElement) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = controls();
        const i = list.indexOf(at!);
        const d = e.key === 'ArrowDown' ? 1 : -1;
        list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length]?.focus();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && at?.closest('.fe-cycle')) {
        e.preventDefault();
        const c = at.closest<HTMLElement>('.fe-cycle')!;
        step(c.dataset.k as CycleKey, seatOf(c), e.key === 'ArrowRight' ? 1 : -1);
      } else if (e.key === 'Enter' && !(at instanceof HTMLButtonElement && !at.closest('.fe-cycle'))) {
        // Enter starts, except on a plain button (which presses itself)
        e.preventDefault();
        begin();
      }
    },
    on,
  );
  // the hand and the keys share one highlight
  el.addEventListener('pointerover', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.fe-cycle:not(.fixed) .val, .fe-more button, .start:not([disabled]), .sec');
    if (b && b !== document.activeElement && !(document.activeElement instanceof HTMLInputElement)) b.focus({ preventScroll: true });
  });

  // ---- join by code
  const codeIn = $<HTMLInputElement>('.mp-code');
  const join = () => {
    const c = codeIn.value.trim().toUpperCase();
    if (!ROOM_RE.test(c)) return codeIn.classList.add('bad');
    if (seats[0].f !== 'any') localStorage.setItem('crown.faction', seats[0].f);
    hooks.room(c);
  };
  $<HTMLButtonElement>('.mp-join').onclick = join;
  codeIn.oninput = () => codeIn.classList.remove('bad');
  codeIn.onkeydown = (e) => e.key === 'Enter' && join();

  // ---- the small entries
  const you = () => (seats[0].f === 'any' ? randomOf(ALL_FACTIONS) : seats[0].f);
  /** The codex or About open on this screen: Back and Forward open and close them (their URL hash, src/shell.ts). */
  let open: { close(): void } | null = null;
  const codex = (link = '') =>
    void chunks.codex().then((m) => {
      if (!life.signal.aborted) open = m.openCodex(m.parseCodexLink(link), { permalink: true, faction: you(), onClose: () => (open = null) });
    }, chunkFailed('The codex'));
  const about = () =>
    void chunks.about().then((m) => {
      if (!life.signal.aborted) open = m.openAbout({ permalink: true, onClose: () => (open = null) }) ?? open;
    }, chunkFailed('About'));
  const more: Record<string, () => void> = {
    watch: () => {
      const a = you();
      const b = seats[1].f === 'any' || seats[1].f === a ? randomOf(ALL_FACTIONS.filter((x) => x !== a)) : seats[1].f;
      hooks.play({ faction: a, enemyFaction: b, difficulty: isAI(seats[1].who) ? seats[1].who : 'normal', spectate: true });
    },
    replays: () => void chunks.archive().then((m) => m.openArchive(), chunkFailed('Replays')),
    games: () =>
      void chunks.games().then((m) => {
        if (life.signal.aborted) return;
        if (seats[0].f !== 'any') localStorage.setItem('crown.faction', seats[0].f);
        m.openGames((code) => hooks.room(code));
      }, chunkFailed('Open Games')),
    codex: () => codex(),
    settings: () => openSettings(),
    about,
  };
  $('.fe-more').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-m]');
    if (b) more[b.dataset.m!]();
  });
  // the codex and About keep the URL hash on what's open, so a link reopens them (#codex/units/crown/cavalry, #about)
  const follow = () => {
    if (location.hash.startsWith('#codex')) codex(location.hash.slice(7));
    else if (location.hash === '#about') about();
    else open?.close();
  };
  follow();
  addEventListener('popstate', follow, on);

  // each people's motto, from its lore file
  void chunks.lore().then((m) => {
    for (const f of ALL_FACTIONS) mottos[f] = /<i>(.*?)<\/i>/.exec(m.peopleLore(f).motto)?.[1];
    if (!life.signal.aborted) sync();
  }, noteStale);
  sync();
  $<HTMLButtonElement>('.start').focus({ preventScroll: true });

  return () => {
    life.abort();
    el.remove();
  };
}

// ---------------------------------------------------------------------------
// the map preview: the war table's parchment, each side's shield at its seat

export function valeBase(m: ReturnType<typeof mapLayout>) {
  const c = document.createElement('canvas');
  c.width = c.height = MAP;
  const ctx = c.getContext('2d')!;
  ctx.putImageData(paintVellum(m, MAP, MAP / 256), 0, 0);
  const k = MAP / 256;
  for (const v of m.villages) {
    const x = Math.floor((v.tx + 1.5) * k),
      y = Math.floor((v.tz + 1.5) * k);
    ctx.fillStyle = '#3a2c1e';
    ctx.fillRect(x - 1, y - 1, 3, 2);
    ctx.fillRect(x, y - 2, 1, 1);
  }
  for (const v of m.mines) {
    const x = Math.floor((v.tx + 1.5) * k),
      y = Math.floor((v.tz + 1.5) * k);
    ctx.fillStyle = '#8a6418';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.fillStyle = '#e8c860';
    ctx.fillRect(x - 1, y - 1, 1, 1);
  }
  return c;
}

const shieldArt = new Map<number, HTMLCanvasElement>();
export function drawSeats(c: HTMLCanvasElement, base: HTMLCanvasElement, starts: { tx: number; tz: number }[], sides: number) {
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0);
  for (let t = 0; t < Math.min(sides, starts.length); t++) {
    let s = shieldArt.get(t);
    if (!s) shieldArt.set(t, (s = toCanvas(seatShield(TEAM_RAMPS[t]))));
    ctx.drawImage(s, Math.round(((starts[t].tx + 2) / 256) * MAP) - 4, Math.round(((starts[t].tz + 2) / 256) * MAP) - 5);
  }
}
