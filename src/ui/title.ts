/**
 * The home screen is the match setup, as in slag: the live battle behind; your people (banner, motto,
 * soldiers) and the small entries (watch, codex, settings, about) at the left; and the war council: a
 * row per seat (who sits there, their people, their team), the map their number calls for with its
 * layout, and Start. An open seat turns Start into "Open the Room", which carries the seats into the
 * online room (src/ui/Lobby.ts) for friends to fill.
 *
 * Only what runs today is offered: the computer plays only the first two sides (src/ai/AI.ts picks one
 * foe), so a local battle is you against one computer, and a match of three or more is online.
 *
 * Scale: lengths and type follow `--u` (the screen as 640×360 units, so text stays crisp at any size);
 * the pixel art (banners, frames, crest, wordmark) is drawn at whole pixels, `--px`, finer than the
 * battle's own.
 *
 * Keys: up and down walk the controls, left and right change the one in hand, Enter starts.
 */
import type { Game, GameOptions } from '../core/Game';
import { ALL_FACTIONS, FACTIONS, UNIT_NAMES, type Faction, type UnitKey } from '../core/defs';
import { ROOM_RE } from '../net/signal-protocol';
import { TEAM_BASE, type SlotChange } from '../net/session';
import { buildTag } from '../build';
import { Pix } from '../pixel/Pix';
import { TEAM_CSS, TEAM_RAMPS } from '../pixel/palette';
import { portraitCanvas } from '../pixel/sprites';
import { mapLayout } from '../world/GameMap';
import { mapFor } from '../world/maps';
import { newRoomCode } from './Lobby';
import { openSettings } from './dialogs';
import { layersOpen } from './layer';
import { paintVellum } from './WarTable';
import { BANNER, FIELD, banner, crest, graded, panelTile, pip, rule, seatShield, toCanvas, wordmark } from './heraldry';
import { plateFrame, slotFrame } from './hudArt';
import { titleBattle } from './titleBattle';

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
/** What the room needs to set itself up as this screen was: this player's choice, then each other slot. */
export interface RoomPreset {
  me: { faction: Faction; alliance: number };
  slots: SlotChange[];
}

export interface TitleHooks {
  play(opts: GameOptions): void;
  room(code: string, preset?: RoomPreset): void;
  /** The backdrop's game is up (sound hooks). */
  started(game: Game): void;
}

const SEATS = 8;
const TEAMS = 4;
const AI: Diff[] = ['easy', 'normal', 'hard'];
const WHO_NAME: Record<Who, string> = { you: 'You', easy: 'Easy AI', normal: 'Normal AI', hard: 'Hard AI', open: 'Open seat', closed: 'Closed' };

const PLAY: Record<Faction, string> = {
  crown: 'Knights, longbowmen and magi. Builds in stone; strongest by day.',
  horn: 'Marauders, tusk riders and hexers. Raids at dusk, fights in the dark.',
  wild: 'Briarkin, elk riders and druids. Grows its halls; strikes at dusk.',
  well: 'Pier guards, striders and the Undrunk. Stone-hard keepers of the wells.',
  rime: 'Frostbitten, barrow hounds and whitesingers. Patient; the ground freezes where they stand.',
  coin: 'Sellswords, outriders and tallymen. Fast, greedy, paid by the head.',
};

const MORE: { m: string; label: string; hint: string }[] = [
  { m: 'watch', label: 'Watch a Battle', hint: 'Two computer generals fight it out while you watch' },
  { m: 'codex', label: 'Codex', hint: 'Every people, unit, building and spell, and the lore of the Vale' },
  { m: 'settings', label: 'Settings', hint: 'Sound and camera' },
  { m: 'about', label: 'About', hint: 'Credits and build' },
];

const url = (p: Pix) => toCanvas(p).toDataURL();
/** The art, drawn once per page. The frames are the HUD's own (./hudArt.ts). */
type Art = { vars: string; banners: Record<Faction, string>; shields: Record<Faction | 'any', string>; crest: string; rule: string };
let art: Art | null = null;
function getArt(): Art {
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
  const shields = Object.fromEntries([...ALL_FACTIONS.map((f) => [f, url(seatShield(FIELD(f)))]), ['any', url(seatShield(TEAM_RAMPS[8]))]]) as Record<Faction | 'any', string>;
  art = { vars, banners, shields, crest: url(crest()), rule: url(rule()) };
  return art;
}

/** A people's line: four of its soldiers, as drawn in battle. */
const ARMY: UnitKey[] = ['melee', 'ranged', 'cavalry', 'caster'];
const armies = new Map<Faction, HTMLElement[]>();
function army(f: Faction) {
  let a = armies.get(f);
  if (!a) {
    a = ARMY.map((k) => {
      const fig = document.createElement('figure');
      const c = graded(portraitCanvas('unit', k, f, 0));
      c.style.setProperty('--w', String(c.width));
      c.style.setProperty('--h', String(c.height));
      const cap = document.createElement('figcaption');
      cap.textContent = UNIT_NAMES[f][k];
      fig.append(c, cap);
      return fig;
    });
    armies.set(f, a);
  }
  return a;
}

/** Layout units (the screen as 640×360) and whole art pixels, finer than the battle's 2×. */
function scales() {
  const u = Math.min(innerWidth / 640, innerHeight / 360);
  return { u, px: Math.max(1, Math.round((u * 2) / 3)) };
}

function loadSeats(): Seat[] {
  const fresh: Seat[] = [{ who: 'you', f: 'crown', team: 0 }, { who: 'normal', f: 'any', team: 0 }, ...Array.from({ length: SEATS - 2 }, (): Seat => ({ who: 'closed', f: 'any', team: 0 }))];
  try {
    const s = JSON.parse(localStorage.getItem('crown.match') ?? '') as Seat[];
    if (!Array.isArray(s) || s.length !== SEATS || s[0].who !== 'you') return fresh;
    return s.map((x) => ({ who: x.who in WHO_NAME ? x.who : 'closed', f: x.f === 'any' || ALL_FACTIONS.includes(x.f as Faction) ? x.f : 'any', team: x.team >= 0 && x.team <= TEAMS ? x.team : 0 }));
  } catch {
    return fresh;
  }
}

const isAI = (w: Who): w is Diff => (AI as string[]).includes(w);
const randomOf = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

export function mountTitle(app: HTMLElement, hooks: TitleHooks): () => void {
  // the in-game chrome themes the page by the last people played; the home screen is everyone's
  document.body.classList.remove(...ALL_FACTIONS.map((f) => `theme-${f}`));
  const bt = titleBattle(app);
  const game = bt.game;
  hooks.started(game);
  const A = getArt();
  const seats = loadSeats();
  let layout = 1 + Math.floor(Math.random() * 9999);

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
        <div class="fe-who"><h3></h3><p class="motto"></p><p class="line"></p><div class="fe-army"></div></div>
      </section>
      <nav class="fe-more">${MORE.map((e) => `<button data-m="${e.m}" title="${e.hint}">${e.label}</button>`).join('')}</nav>
    </aside>
    <main class="fe-board">
      <header class="fe-head"><h2>War Council</h2><span class="fe-status"></span></header>
      <div class="fe-body">
        <div class="fe-seats">
          <div class="fe-seat fe-cols"><span></span><span>Who</span><span>People</span><span>Team</span></div>
          ${Array.from({ length: SEATS }, (_, i) => `<div class="fe-seat" data-i="${i}"><i class="chip"></i>${spin('who', i)}${spin('f', i)}${spin('team', i)}</div>`).join('')}
          <p class="fe-note"></p>
        </div>
        <div class="fe-mapcol">
          <h4 class="fe-maptitle"></h4>
          <figure class="fe-map"><canvas width="192" height="192"></canvas></figure>
          <p class="fe-cap"></p>
          <div class="fe-layout"><span>Layout <b></b></span><button class="reroll" title="Lay out the veins, villages and lairs afresh (the land stays)">Reroll</button></div>
        </div>
      </div>
      <footer class="fe-foot">
        <div class="fe-join"><span>Join a friend's room</span><input class="mp-code" maxlength="12" placeholder="CODE" spellcheck="false" aria-label="Room code"/><button class="mp-join">Join</button></div>
        <button class="go start">Start Battle</button>
      </footer>
    </main>
    <div class="fe-keys"><kbd>↑</kbd><kbd>↓</kbd> choose <kbd>←</kbd><kbd>→</kbd> change <kbd>Enter</kbd> start</div>
    <div class="fe-live">${bt.sides.map((f, t) => `<i style="background:${TEAM_CSS[t]}"></i>${t ? FACTIONS[f].name.replace(/^The /, 'the ') : FACTIONS[f].name}`).join(' <span>against</span> ')}</div>
    <div class="build-tag">${buildTag}</div>`;
  document.body.appendChild(el);
  const life = new AbortController();
  const on = { signal: life.signal };
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;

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
  /** The side each filled seat plays, in seat order (closed seats don't count). */
  const sideOf = (i: number) => seats.slice(0, i).filter((s) => s.who !== 'closed').length;
  const whoChoices = (i: number): Who[] => (i === 0 ? ['you'] : [...(sideOf(i) <= 1 ? AI : []), 'open', 'closed']);
  /** Keep every seat to what runs: the computer only on the first two sides. */
  const settle = () => {
    for (let i = 1; i < SEATS; i++) if (isAI(seats[i].who) && sideOf(i) > 1) seats[i].who = 'open';
  };
  const filled = () => seats.filter((s) => s.who !== 'closed');
  const alliance = (i: number) => (seats[i].team ? TEAM_BASE + seats[i].team : i);
  const anyOpen = () => seats.some((s) => s.who === 'open');
  const readiness = (): true | string => {
    if (filled().length < 2) return 'Add a foe: a computer, or an open seat for a friend';
    if (new Set(seats.flatMap((s, i) => (s.who === 'closed' ? [] : [alliance(i)]))).size < 2) return 'Everyone is on one team';
    return true;
  };

  const preview = $<HTMLCanvasElement>('.fe-map canvas');
  let mapKey = '';
  let mapBase: HTMLCanvasElement | null = null;
  let starts: { tx: number; tz: number }[] = [];
  const mottos: Partial<Record<Faction, string>> = {};

  const sync = () => {
    settle();
    localStorage.setItem('crown.match', JSON.stringify(seats));
    const lastFilled = seats.reduce((m, s, i) => (s.who !== 'closed' ? i : m), 0);
    el.querySelectorAll<HTMLElement>('.fe-seat[data-i]').forEach((row) => {
      const i = Number(row.dataset.i);
      const s = seats[i];
      // the filled seats, and one closed seat after them to add another
      row.hidden = s.who === 'closed' && i !== lastFilled + 1;
      row.classList.toggle('closed', s.who === 'closed');
      row.querySelector<HTMLElement>('.chip')!.style.background = s.who === 'closed' ? 'transparent' : TEAM_CSS[sideOf(i)];
      setSpin(row, 'who', s.who === 'closed' ? 'Add a seat' : WHO_NAME[s.who], whoChoices(i).length > 1);
      const people = s.who === 'open' ? 'Their choice' : s.f === 'any' ? 'Random' : FACTIONS[s.f].short;
      setSpin(row, 'f', `<img src="${A.shields[s.who === 'open' ? 'any' : s.f]}" alt=""/>${people}`, s.who !== 'closed' && s.who !== 'open');
      setSpin(row, 'team', s.team ? `Team ${s.team}` : 'Alone', s.who !== 'closed');
    });
    const n = filled().length;
    const map = mapFor(n);
    $('.fe-maptitle').textContent = map.name;
    $('.fe-cap').textContent = map.blurb;
    $('.fe-layout b').textContent = `#${layout}`;
    const key = `${map.id}:${n}:${layout}`;
    if (key !== mapKey) {
      mapKey = key;
      const m = mapLayout(layout, Math.max(2, n));
      starts = m.starts;
      mapBase = valeBase(m);
    }
    drawSeats(preview, mapBase!, starts, n);
    const ready = readiness();
    const open = anyOpen();
    $('.fe-status').textContent = ready !== true ? ready : open ? 'Open seats wait for friends: open the room and send them its code' : `${n} sides on ${map.name}`;
    $('.fe-note').textContent = sideOf(lastFilled + 1) >= 2 ? 'The computer plays only one against one for now: further seats are for friends.' : '';
    const go = $<HTMLButtonElement>('.start');
    go.textContent = open ? 'Open the Room' : 'Start Battle';
    go.disabled = ready !== true;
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
    $('.fe-army').replaceChildren(...(mine ? army(mine) : []));
    // the council's board wears your people's metal, as the battle's chrome will
    $('.fe-board').style.setProperty('--fe-plate', `url(${plateFrame(mine ?? 'crown')})`);
  };

  const FACT: Pick[] = ['any', ...ALL_FACTIONS];
  const step = (i: number, k: SpinKey, d: number) => {
    const s = seats[i];
    if (k === 'who') {
      const c = whoChoices(i);
      s.who = c[(c.indexOf(s.who) + d + c.length) % c.length];
    } else if (k === 'f') {
      if (s.who === 'closed' || s.who === 'open') return;
      s.f = FACT[(FACT.indexOf(s.f) + d + FACT.length) % FACT.length];
    } else if (s.who !== 'closed') s.team = (s.team + d + TEAMS + 1) % (TEAMS + 1);
    sync();
  };
  $('.fe-seats').addEventListener('click', (e) => {
    const t = e.target as Element;
    const sp = t.closest<HTMLElement>('.fe-spin');
    const row = t.closest<HTMLElement>('.fe-seat[data-i]');
    if (sp && row) step(Number(row.dataset.i), sp.dataset.k as SpinKey, t.closest('.prev') ? -1 : 1);
  });

  // ---- start
  const begin = () => {
    if (readiness() !== true) return;
    const f = (p: Pick): Faction => (p === 'any' ? randomOf(ALL_FACTIONS) : p);
    if (anyOpen()) {
      // the room seats this player first; the others follow in seat order
      const slots = seats.map((s, i): SlotChange => (i === 0 ? {} : s.who === 'open' || s.who === 'closed' ? { kind: s.who } : { kind: 'ai', ai: s.who as Diff, faction: f(s.f), alliance: alliance(i) }));
      const me = { faction: f(seats[0].f), alliance: alliance(0) };
      localStorage.setItem('crown.faction', me.faction);
      return hooks.room(newRoomCode(), { me, slots });
    }
    const used = seats.flatMap((s, i) => (s.who === 'closed' ? [] : [{ s, i }]));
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
    });
  };
  $<HTMLButtonElement>('.start').onclick = begin;
  $<HTMLButtonElement>('.reroll').onclick = () => {
    layout = 1 + Math.floor(Math.random() * 9999);
    sync();
  };

  // ---- keys: up and down walk the controls in reading order, left and right change one, Enter starts
  const controls = () => [...el.querySelectorAll<HTMLElement>('.fe-seat:not([hidden]) .fe-spin .val:not([disabled]), .reroll, .start:not([disabled]), .fe-more button')];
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
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && at?.closest('.fe-spin')) {
        e.preventDefault();
        const sp = at.closest<HTMLElement>('.fe-spin')!;
        const i = Number(sp.closest<HTMLElement>('.fe-seat')!.dataset.i);
        step(i, sp.dataset.k as SpinKey, e.key === 'ArrowRight' ? 1 : -1);
      } else if (e.key === 'Enter' && !(at instanceof HTMLButtonElement && !at.closest('.fe-spin'))) {
        // Enter starts, except on a plain button (which presses itself)
        e.preventDefault();
        begin();
      }
    },
    on,
  );
  // the hand and the keys share one highlight
  el.addEventListener('pointerover', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.fe-spin .val:not([disabled]), .fe-more button, .start:not([disabled]), .reroll');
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
  const codex = (link = '') => void import('./codex').then((m) => m.openCodex(m.parseCodexLink(link), { permalink: true, faction: you() }));
  const about = () => void import('./about').then((m) => m.openAbout({ permalink: true }));
  const more: Record<string, () => void> = {
    watch: () => {
      const a = you();
      const b = seats[1].f === 'any' || seats[1].f === a ? randomOf(ALL_FACTIONS.filter((x) => x !== a)) : seats[1].f;
      hooks.play({ faction: a, enemyFaction: b, difficulty: isAI(seats[1].who) ? seats[1].who : 'normal', spectate: true });
    },
    codex: () => codex(),
    settings: () => openSettings(),
    about,
  };
  $('.fe-more').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-m]');
    if (b) more[b.dataset.m!]();
  });
  // the codex and About keep the URL hash on what's open, so a link reopens them (#codex/units/crown/cavalry, #about)
  if (location.hash.startsWith('#codex')) codex(location.hash.slice(7));
  else if (location.hash === '#about') about();

  // each people's motto, from its lore file
  void import('./lore').then((m) => {
    for (const f of ALL_FACTIONS) mottos[f] = /<i>(.*?)<\/i>/.exec(m.peopleLore(f).motto)?.[1];
    if (!life.signal.aborted) sync();
  });
  sync();
  $<HTMLButtonElement>('.start').focus({ preventScroll: true });

  return () => {
    life.abort();
    game.dispose();
    el.remove();
  };
}

// ---------------------------------------------------------------------------
// a ‹ value › selector

type SpinKey = 'who' | 'f' | 'team';
const SPIN_LABEL: Record<SpinKey, string> = { who: 'Who sits here', f: 'Their people', team: 'Their team' };
const spin = (k: SpinKey, i: number) =>
  `<div class="fe-spin" data-k="${k}"><button class="prev" tabindex="-1" aria-label="Previous">‹</button><button class="val" aria-label="${SPIN_LABEL[k]}, seat ${i + 1}"></button><button class="next" tabindex="-1" aria-label="Next">›</button></div>`;
function setSpin(row: HTMLElement, k: SpinKey, html: string, live: boolean) {
  const sp = row.querySelector<HTMLElement>(`.fe-spin[data-k="${k}"]`)!;
  const v = sp.querySelector<HTMLButtonElement>('.val')!;
  if (v.innerHTML !== html) v.innerHTML = html;
  sp.classList.toggle('off', !live);
  for (const b of sp.querySelectorAll('button')) b.disabled = !live;
}

// ---------------------------------------------------------------------------
// the map preview: the war table's parchment at three pixels to four tiles, each side's shield at its seat

const MAP = 192;
function valeBase(m: ReturnType<typeof mapLayout>) {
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
function drawSeats(c: HTMLCanvasElement, base: HTMLCanvasElement, starts: { tx: number; tz: number }[], sides: number) {
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0);
  for (let t = 0; t < Math.min(sides, starts.length); t++) {
    let s = shieldArt.get(t);
    if (!s) shieldArt.set(t, (s = toCanvas(seatShield(TEAM_RAMPS[t]))));
    ctx.drawImage(s, Math.round(((starts[t].tx + 2) / 256) * MAP) - 4, Math.round(((starts[t].tz + 2) / 256) * MAP) - 5);
  }
}
