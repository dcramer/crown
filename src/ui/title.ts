/**
 * The home screen is the match setup, as an RTS lobby is: the live battle behind; your people (banner,
 * motto, how they fight) and the small entries (watch, codex, settings, about) at the left; and the war
 * council. The map owns the seats, as in SC2 or AoE2: pick a map (and, where it holds a range, how many
 * seats it has) and that many seats appear, each you, the computer at a difficulty, open for a friend,
 * or closed, with their people and their team. Start; or, with an open seat, "Open the Room", which
 * carries the seats into the online room (src/ui/Lobby.ts) for friends to fill.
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
import { ALL_FACTIONS, FACTIONS, type Faction } from '../core/defs';
import { ROOM_RE } from '../net/signal-protocol';
import { TEAM_BASE, type SlotChange } from '../net/session';
import { buildTag } from '../build';
import { Pix } from '../pixel/Pix';
import { TEAM_CSS, TEAM_RAMPS } from '../pixel/palette';
import { mapLayout } from '../world/GameMap';
import { MAPS, mapById, mapFor, type MapInfo } from '../world/maps';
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
  /** 0 on their own, else a team number. */
  team: number;
}
interface Setup {
  map: MapInfo['id'];
  /** How many play (within the map's range). */
  n: number;
  seats: Seat[];
}
/** What the room needs to set itself up as this screen was: this player's choice, then each other slot. */
export interface RoomPreset {
  me: { faction: Faction; alliance: number };
  slots: SlotChange[];
  /** The layout this screen showed (its Reroll), which the room then plays. */
  layout?: number;
  /** The map this screen showed. */
  map?: MapInfo['id'];
}

export interface TitleHooks {
  play(opts: GameOptions): void;
  room(code: string, preset?: RoomPreset): void;
}

const SEATS = Math.max(...MAPS.map((m) => m.max));
const TEAMS = 4;
/** Alliance ids for a team map's default sides, clear of seat indices and chosen teams. */
const MAP_SIDE = 1000;
const AI: Diff[] = ['easy', 'normal', 'hard'];
const WHO: Who[] = [...AI, 'open', 'closed'];
const WHO_NAME: Record<Who, string> = { you: 'You', easy: 'Easy AI', normal: 'Normal AI', hard: 'Hard AI', open: 'Open seat', closed: 'Closed' };

const PLAY: Record<Faction, string> = {
  crown: 'Knights, longbowmen and magi. Builds in stone; strongest by day.',
  horn: 'Marauders, tusk riders and hexers. Raids at dusk, fights in the dark.',
  wild: 'Briarkin, elk riders and druids. Grows its halls; strikes at dusk.',
  well: 'Pier guards, striders and the Undrunk. Stone-hard keepers of the wells.',
  rime: 'Rimelings by the pair, Hydrolisks and Overlorns. Everything hatches; the ground freezes where they stand.',
  coin: 'Sellswords, outriders and tallymen. Fast, greedy, paid by the head.',
};

const MORE: { m: string; label: string; hint: string }[] = [
  { m: 'watch', label: 'Watch a Battle', hint: 'Two computer generals fight it out while you watch' },
  { m: 'replays', label: 'Replays', hint: 'Watch your past battles again' },
  { m: 'codex', label: 'Codex', hint: 'Every people, unit, building and spell, and the lore of the Vale' },
  { m: 'settings', label: 'Settings', hint: 'Sound and camera' },
  { m: 'about', label: 'About', hint: 'Credits and build' },
];

const url = (p: Pix) => toCanvas(p).toDataURL();
/** The art, drawn once per page. The frames are the HUD's own (./hudArt.ts). */
type Art = { vars: string; banners: Record<Faction, string>; crest: string; rule: string };
let art: Art | null = null;
/** The council's art as CSS variables and images (the online room, src/ui/Lobby.ts, wears it too). */
export function getArt(): Art {
  if (art) return art;
  const vars = [
    ['--fe-plate', plateFrame('crown')],
    ['--fe-slot', slotFrame('crown')],
    ['--fe-slot-hot', slotFrame('crown', true)],
    ['--fe-tile', url(panelTile())],
    ['--pip', url(pip())],
  ]
    .map(([k, u]) => `${k}:url(${u})`)
    .join(';');
  const banners = Object.fromEntries(ALL_FACTIONS.map((f) => [f, url(banner(f))])) as Record<Faction, string>;
  art = { vars, banners, crest: url(crest()), rule: url(rule()) };
  return art;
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
function loadSetup(): Setup {
  const seat = (i: number): Seat => ({ who: i ? 'normal' : 'you', f: i ? 'any' : 'crown', team: 0 });
  const fresh: Setup = { map: MAPS[0].id, n: MAPS[0].min, seats: Array.from({ length: SEATS }, (_, i) => seat(i)) };
  try {
    const s = JSON.parse(localStorage.getItem('crown.match') ?? '') as Setup;
    const map = mapOf(s.map);
    if (!Array.isArray(s.seats) || s.seats.length !== SEATS) return fresh;
    const seats = s.seats.map((x, i) => ({
      who: i === 0 ? 'you' : WHO.includes(x.who) ? x.who : 'normal',
      f: x.f === 'any' || ALL_FACTIONS.includes(x.f as Faction) ? x.f : 'any',
      team: x.team >= 0 && x.team <= TEAMS ? x.team : 0,
    }));
    return { map: map.id, n: Math.max(map.min, Math.min(map.max, s.n | 0)), seats };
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
      <div class="fe-body">
        <div class="fe-left">
          <div class="fe-grid fe-mapsel"><span class="lbl">Map</span>${cycler('map', 'The map')}<span class="lbl">Players</span>${cycler('n', 'How many play')}</div>
          <div class="fe-well">
            <div class="fe-grid fe-cols"><span></span><span>Who</span><span>People</span><span>Team</span></div>
            ${Array.from({ length: SEATS }, (_, i) => `<div class="fe-grid fe-seat" data-i="${i}"><i class="chip"></i>${cycler('who', `Who sits in seat ${i + 1}`)}${cycler('f', `Seat ${i + 1}'s people`)}${cycler('team', `Seat ${i + 1}'s team`)}</div>`).join('')}
          </div>
          <div class="fe-notes"><p class="fe-cap"></p><div class="fe-layout"><span class="lbl">Layout</span><b></b><button class="sec reroll" title="Lay out the veins, villages and lairs afresh (the land stays)">Reroll</button></div></div>
        </div>
        <figure class="fe-map"><canvas width="${MAP}" height="${MAP}"></canvas></figure>
      </div>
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
  // on a team map (MapInfo.sides), a seat with no team plays for its share of the halls, in seat order
  const alliance = (i: number) => {
    if (seats[i].team) return TEAM_BASE + seats[i].team;
    const m = map();
    return m.sides ? MAP_SIDE + Math.floor((sideOf(i) * m.sides) / Math.max(1, playing().length)) : i;
  };
  /** The seats that play, with their seat index (closed seats sit out). */
  const playing = () => seats.slice(0, setup.n).flatMap((s, i) => (s.who === 'closed' ? [] : [{ s, i }]));
  /** The side a seat plays: its place among the seats that play. */
  const sideOf = (i: number) => playing().findIndex((p) => p.i === i);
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
    setCycler($('.fe-mapsel'), 'map', m.name, MAPS.length > 1);
    setCycler($('.fe-mapsel'), 'n', `<span class="num">${setup.n}</span>`, m.min < m.max);
    el.querySelectorAll<HTMLElement>('.fe-seat').forEach((row) => {
      const i = Number(row.dataset.i);
      const s = seats[i];
      row.hidden = i >= setup.n;
      const side = sideOf(i);
      row.classList.toggle('closed', side < 0);
      row.querySelector<HTMLElement>('.chip')!.style.background = side < 0 ? 'transparent' : TEAM_CSS[side];
      setCycler(row, 'who', WHO_NAME[s.who], i > 0);
      setCycler(row, 'f', side < 0 ? '' : s.who === 'open' ? 'Their choice' : s.f === 'any' ? 'Random' : FACTIONS[s.f].short, side >= 0 && s.who !== 'open');
      const own = m.sides && side >= 0 ? `Side <span class="num">${alliance(i) - MAP_SIDE + 1}</span>` : 'No team';
      setCycler(row, 'team', side < 0 ? '' : s.team ? `Team <span class="num">${s.team}</span>` : own, side >= 0);
    });
    $('.fe-cap').textContent = m.blurb;
    $('.fe-layout b').textContent = `#${layout}`;
    const sides = Math.max(2, playing().length);
    const key = `${m.id}:${sides}:${layout}`;
    if (key !== mapKey) {
      mapKey = key;
      const g = key === backdropKey ? game.map : mapLayout(layout, sides, m.id);
      starts = g.starts;
      mapBase = valeBase(g);
    }
    drawSeats(preview, mapBase!, starts, sides);
    const open = anyOpen();
    const no = why();
    $('.fe-status').textContent = no ?? (open ? 'Open seats wait for friends: open the room and send them its code' : `${m.name} · ${playing().length} players`);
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
  /** Step a cycler: the map or the count (no seat), or a seat's who, people or team. */
  const step = (k: CycleKey, i: number, d: number) => {
    if (k === 'map') {
      const m = cycle(MAPS, map(), d);
      setup.map = m.id;
      setup.n = Math.max(m.min, Math.min(m.max, setup.n));
    } else if (k === 'n') {
      const m = map();
      setup.n = m.min + ((setup.n - m.min + d + (m.max - m.min + 1)) % (m.max - m.min + 1));
    } else if (k === 'who' && i > 0) seats[i].who = cycle(WHO, seats[i].who, d);
    else if (k === 'f' && seats[i].who !== 'open' && seats[i].who !== 'closed') seats[i].f = cycle(FACT, seats[i].f, d);
    else if (k === 'team' && seats[i].who !== 'closed') seats[i].team = (seats[i].team + d + TEAMS + 1) % (TEAMS + 1);
    sync();
  };
  const seatOf = (c: Element) => Number(c.closest<HTMLElement>('.fe-seat')?.dataset.i ?? -1);
  $('.fe-left').addEventListener('click', (e) => {
    const t = e.target as Element;
    const c = t.closest<HTMLElement>('.fe-cycle');
    if (c && !c.classList.contains('fixed')) step(c.dataset.k as CycleKey, seatOf(c), t.closest('.prev') ? -1 : 1);
  });

  // ---- start
  const begin = () => {
    if (why() || watchOnly) return;
    const f = (p: Pick): Faction => (p === 'any' ? randomOf(ALL_FACTIONS) : p);
    const used = playing();
    if (anyOpen()) {
      // the room seats this player first; the others follow in seat order, and the rest stay shut
      const slots = Array.from({ length: SEATS }, (_, i): SlotChange => {
        const s = seats[i];
        if (i === 0) return {};
        if (i >= setup.n || s.who === 'closed') return { kind: 'closed' };
        return s.who === 'open' ? { kind: 'open', alliance: alliance(i) } : { kind: 'ai', ai: s.who as Diff, faction: f(s.f), alliance: alliance(i) };
      });
      const me = { faction: f(seats[0].f), alliance: alliance(0) };
      localStorage.setItem('crown.faction', me.faction);
      return hooks.room(newRoomCode(), { me, slots, layout, map: setup.map });
    }
    const sides = used.map(({ s }) => f(s.f));
    hooks.play({
      faction: sides[0],
      enemyFaction: sides[1],
      sides,
      alliances: used.map(({ i }) => alliance(i)),
      ai: used.map(({ s }) => (isAI(s.who) ? s.who : null)),
      difficulty: used.map(({ s }) => s.who).find(isAI) ?? 'normal',
      spectate: false,
      layout,
      map: setup.map,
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
// a cycler: one field, its value between ‹ and ›

export type CycleKey = 'map' | 'n' | 'who' | 'f' | 'team';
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
// the map preview: the war table's parchment, each side's shield at its seat

export const MAP = 160;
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
