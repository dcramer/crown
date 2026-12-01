/**
 * The front end: the main menu over the live battle, and the skirmish and multiplayer setups that
 * open from it. All of its pixel art shares one scale (`--px`) with the battle behind, chosen so the
 * screen is about 640×360 art pixels: 3× at 1080p, 2× at 720p.
 *
 * Keys: arrows move through the menu and Enter picks; in the setups, up and down change rows, left
 * and right change the choice, Enter begins and Esc goes back (the setups are layers, src/ui/layer.ts).
 */
import type { Game, GameOptions } from '../core/Game';
import type { Building } from '../entities/Building';
import { ALL_FACTIONS, FACTIONS, UNIT_NAMES, isSeat, type Faction, type UnitKey } from '../core/defs';
import { ROOM_RE } from '../net/signal-protocol';
import { buildTag } from '../build';
import { Pix } from '../pixel/Pix';
import { TEAM_CSS, TEAM_RAMPS } from '../pixel/palette';
import { portraitCanvas } from '../pixel/sprites';
import { WORLD } from '../world/GameMap';
import { newRoomCode } from './Lobby';
import { openSettings } from './dialogs';
import { layersOpen, pushLayer } from './layer';
import { paintVellum } from './WarTable';
import { BANNER, FIELD, banner, crest, graded, panelTile, pip, rule, seatShield, toCanvas, wordmark } from './heraldry';
import { plateFrame, slotFrame } from './hudArt';
import { BIAS, titleBattle } from './titleBattle';

export interface TitleHooks {
  play(opts: GameOptions): void;
  room(code: string): void;
  /** The backdrop's game is up (sound hooks). */
  started(game: Game): void;
}

type Foe = Faction | 'any';
type Diff = GameOptions['difficulty'];
interface Choice {
  f: Faction;
  e: Foe;
  d: Diff;
}

const PLAY: Record<Faction, string> = {
  crown: 'Knights, longbowmen and magi. Builds in stone; strongest by day.',
  horn: 'Marauders, tusk riders and hexers. Raids at dusk, fights in the dark.',
  wild: 'Briarkin, elk riders and druids. Grows its halls; strikes at dusk.',
  well: 'Pier guards, striders and the Undrunk. Stone-hard keepers of the wells.',
  rime: 'Frostbitten, barrow hounds and whitesingers. Patient; the ground freezes where they stand.',
  coin: 'Sellswords, outriders and tallymen. Fast, greedy, paid by the head.',
};

const ENTRIES: { m: string; label: string; hint: string; minor?: boolean }[] = [
  { m: 'skirmish', label: 'Skirmish', hint: 'Battle the computer for the Sundered Vale' },
  { m: 'multiplayer', label: 'Multiplayer', hint: 'Host a battle online, or join one with its code' },
  { m: 'tutorial', label: 'Tutorial', hint: 'Learn the war in a short guided battle' },
  { m: 'watch', label: 'Watch a Battle', hint: 'Two computer generals fight it out while you watch' },
  { m: 'codex', label: 'Codex', hint: 'Every people, unit, building and spell, and the lore of the Vale', minor: true },
  { m: 'settings', label: 'Settings', hint: 'Sound and camera', minor: true },
  { m: 'about', label: 'About', hint: 'Credits and build', minor: true },
];

const url = (p: Pix) => toCanvas(p).toDataURL();
/** The art, drawn once per page. The frames are the HUD's own (./hudArt.ts), in the Lionguard's stone and gold. */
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
/** The wordmark waits for its face to load, then is drawn once. */
let word: Promise<Pix> | null = null;
const getWord = () => (word ??= document.fonts.load('800 30px Cinzel').then(() => wordmark('Crown')));

/** A people's line: four of its soldiers, as drawn in battle, for the setup. */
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

/** Art pixels per screen pixel: as large as fits a 640×360 art screen, 1–4. */
const pxScale = () => Math.max(1, Math.min(4, Math.floor(innerWidth / 640), Math.floor(innerHeight / 360)));

function loadChoice(): Choice {
  try {
    const c = JSON.parse(localStorage.getItem('crown.skirmish') ?? '') as Partial<Choice>;
    return {
      f: ALL_FACTIONS.includes(c.f as Faction) ? (c.f as Faction) : 'crown',
      e: c.e === 'any' || ALL_FACTIONS.includes(c.e as Faction) ? (c.e as Foe) : 'any',
      d: c.d === 'easy' || c.d === 'hard' ? c.d : 'normal',
    };
  } catch {
    return { f: 'crown', e: 'any', d: 'normal' };
  }
}

/** The battle a choice makes: a named foe, or one of the other peoples at random. */
function battle(c: Choice, spectate: boolean): GameOptions {
  const others = ALL_FACTIONS.filter((f) => f !== c.f);
  const enemyFaction = c.e !== 'any' ? c.e : others[Math.floor(Math.random() * others.length)];
  return { faction: c.f, enemyFaction, difficulty: c.d, spectate };
}

export function mountTitle(app: HTMLElement, hooks: TitleHooks): () => void {
  // the in-game chrome themes the page by the last people played; the title is everyone's
  document.body.classList.remove(...ALL_FACTIONS.map((f) => `theme-${f}`));
  const bt = titleBattle(app, pxScale());
  const game = bt.game;
  hooks.started(game);
  const A = getArt();
  const choice = loadChoice();
  const save = () => localStorage.setItem('crown.skirmish', JSON.stringify(choice));

  const el = document.createElement('div');
  el.className = 'title fe';
  el.dataset.view = 'main';
  el.style.cssText = A.vars;
  const fresh = !localStorage.getItem('crown.tutorial');
  el.innerHTML = `
    <div class="fe-shade"></div>
    <nav class="fe-main">
      <header class="fe-brand">
        <img class="fe-crest" src="${A.crest}" alt=""/>
        <h1 class="logo"><img class="fe-word" alt="Crown"/></h1>
        <img class="fe-rule" src="${A.rule}" alt=""/>
        <div class="tagline">The War for the Sundered Vale</div>
      </header>
      <div class="fe-list">
        ${ENTRIES.map(
          (e) =>
            `<button class="${e.minor ? 'minor' : ''}${e.m === 'tutorial' ? ` tutorial-btn${fresh ? ' fresh' : ''}` : ''}" data-m="${e.m}" data-hint="${e.hint}">${e.label}${e.m === 'tutorial' && fresh ? '<span class="fe-new">Start here</span>' : ''}</button>`,
        ).join('')}
      </div>
      <p class="fe-hint"></p>
      <div class="fe-keys"><kbd>↑</kbd><kbd>↓</kbd> choose <kbd>Enter</kbd> select</div>
    </nav>
    <div class="fe-live">${bt.sides.map((f, t) => `<i style="background:${TEAM_CSS[t]}"></i>${t ? FACTIONS[f].name.replace(/^The /, 'the ') : FACTIONS[f].name}`).join(' <span>against</span> ')}</div>
    <div class="build-tag">${buildTag}</div>
    ${skirmishHtml(A)}
    ${mpHtml()}`;
  document.body.appendChild(el);
  const life = new AbortController();
  const on = { signal: life.signal };
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;

  void getWord().then((p) => {
    const img = $<HTMLImageElement>('.fe-word');
    img.src = url(p);
    img.style.setProperty('--w', String(p.w));
    img.style.setProperty('--h', String(p.h));
  });

  // ---- scale: one pixel size for the art and the battle
  const rescale = () => {
    const px = pxScale();
    el.style.setProperty('--px', `${px}px`);
    bt.setScale(px);
  };
  rescale();
  addEventListener('resize', rescale, on);

  // ---- the main menu
  const entries = [...el.querySelectorAll<HTMLButtonElement>('.fe-list button')];
  const hint = $('.fe-hint');
  for (const b of entries) {
    b.addEventListener('pointerenter', () => b.focus({ preventScroll: true }), on);
    b.addEventListener('focus', () => (hint.textContent = b.dataset.hint ?? ''), on);
  }
  addEventListener(
    'keydown',
    (e) => {
      if (layersOpen() || el.dataset.view !== 'main') return;
      const dir = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (dir) {
        e.preventDefault();
        const i = entries.indexOf(document.activeElement as HTMLButtonElement);
        entries[i < 0 ? (dir > 0 ? 0 : entries.length - 1) : (i + dir + entries.length) % entries.length].focus();
      } else if (e.key === 'Enter' && !entries.includes(document.activeElement as HTMLButtonElement)) {
        e.preventDefault();
        entries[0].focus();
      }
    },
    on,
  );
  const codex = (link = '') => void import('./codex').then((m) => m.openCodex(m.parseCodexLink(link), { permalink: true, faction: choice.f }));
  const about = () => void import('./about').then((m) => m.openAbout({ permalink: true }));
  const actions: Record<string, () => void> = {
    skirmish: () => openSkirmish(),
    multiplayer: () => openMp(),
    // the guide is written for the Lionguard and the Tuskborn: the other peoples learn it as the Lionguard
    tutorial: () => {
      const f: Faction = choice.f === 'horn' ? 'horn' : 'crown';
      hooks.play({ faction: f, enemyFaction: f === 'crown' ? 'horn' : 'crown', difficulty: 'easy', spectate: false, tutorial: true });
    },
    watch: () => hooks.play(battle(choice, true)),
    codex: () => codex(),
    settings: () => openSettings(),
    about,
  };
  $('.fe-list').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-m]');
    if (b) actions[b.dataset.m!]();
  });
  entries[0].focus({ preventScroll: true });
  // the codex and About keep the URL hash on what's open, so a link reopens them (#codex/units/crown/cavalry, #about)
  if (location.hash.startsWith('#codex')) codex(location.hash.slice(7));
  else if (location.hash === '#about') about();

  /** Show a setup view as a layer over the menu; its close returns to the menu. */
  const view = (name: string, sec: HTMLElement, key?: (e: KeyboardEvent) => boolean | void, initial?: HTMLElement | null) => {
    el.dataset.view = name;
    bt.bias = 0;
    let close = () => {};
    const back = () => {
      close();
      el.dataset.view = 'main';
      bt.bias = BIAS;
    };
    close = pushLayer({ el: sec, back, key, initial, dismiss: () => close() });
    return back;
  };

  // ---- skirmish setup
  const sk = $('.fe-sk');
  const rows = [...sk.querySelectorAll<HTMLElement>('[data-row]')];
  const mapCanvas = $<HTMLCanvasElement>('.fe-map canvas');
  const mapBase = valeBase(game);
  const sync = () => {
    sk.querySelectorAll<HTMLElement>('[data-row] [data-v]').forEach((b) => {
      const k = b.closest<HTMLElement>('[data-row]')!.dataset.row as keyof Choice;
      const onNow = choice[k] === b.dataset.v;
      b.classList.toggle('on', onNow);
      b.setAttribute('aria-checked', String(onNow));
    });
    drawVale(mapCanvas, mapBase, game, choice);
    $('.fe-who h3').textContent = FACTIONS[choice.f].name;
    $('.fe-who .motto').textContent = mottos[choice.f] ?? '';
    $('.fe-who .line').textContent = PLAY[choice.f];
    $('.fe-army').replaceChildren(...army(choice.f));
    // the board takes the chosen people's metal, as the battle's chrome will
    $('.fe-sk .fe-panel').style.setProperty('--fe-plate', `url(${plateFrame(choice.f)})`);
    $('.fe-map .you').textContent = 'You';
    $('.fe-map .foe').textContent = choice.e === 'any' ? 'Foe' : FACTIONS[choice.e].short;
    save();
  };
  const pick = (row: HTMLElement, b: HTMLElement) => {
    (choice as unknown as Record<string, string>)[row.dataset.row!] = b.dataset.v!;
    sync();
  };
  /** The next or previous choice in a row (the opponent's ‹ › selector). */
  const step = (row: HTMLElement, d: number) => {
    const items = [...row.querySelectorAll<HTMLElement>('[data-v]')];
    const next = items[(items.findIndex((b) => b.classList.contains('on')) + d + items.length) % items.length];
    pick(row, next);
    return next;
  };
  sk.addEventListener('click', (e) => {
    const t = e.target as Element;
    const row = t.closest<HTMLElement>('[data-row]');
    const b = t.closest<HTMLElement>('[data-v], .prev, .next');
    if (!row || !b) return;
    // the selector's arrows step it; so does a click on the choice it shows
    const keep = document.activeElement;
    if (!b.dataset.v || row.dataset.row === 'e') step(row, b.classList.contains('prev') ? -1 : 1);
    else pick(row, b);
    if (row.dataset.row === 'e' && keep instanceof HTMLElement && keep.closest('.fe-spin')) row.querySelector<HTMLElement>('.on')!.focus();
  });
  const begin = () => hooks.play(battle(choice, false));
  $('.fe-sk .go').onclick = begin;
  let backSk = () => {};
  $('.fe-sk .back').onclick = () => backSk();
  const skKey = (e: KeyboardEvent) => {
    const at = document.activeElement as HTMLElement | null;
    const row = at?.closest<HTMLElement>('[data-row]') ?? null;
    const ri = row ? rows.indexOf(row) : -1;
    const acts = [$('.fe-sk .back'), $('.fe-sk .go')];
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const d = e.key === 'ArrowRight' ? 1 : -1;
      if (row) step(row, d).focus();
      else acts[(acts.indexOf(at!) + d + 2) % 2]?.focus();
      return true;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const d = e.key === 'ArrowDown' ? 1 : -1;
      const ni = Math.max(0, Math.min(rows.length, (ri < 0 ? rows.length : ri) + d));
      (ni < rows.length ? rows[ni].querySelector<HTMLElement>('.on') : acts[1])?.focus();
      return true;
    }
    // Enter begins from anywhere but Back
    if (e.key === 'Enter' && at !== acts[0]) {
      begin();
      return true;
    }
  };
  const openSkirmish = () => {
    sync();
    backSk = view('skirmish', sk, skKey, sk.querySelector<HTMLElement>('.fe-factions .on'));
  };
  // each people's motto, from its lore file
  const mottos: Partial<Record<Faction, string>> = {};
  void import('./lore').then((m) => {
    for (const f of ALL_FACTIONS) mottos[f] = /<i>(.*?)<\/i>/.exec(m.peopleLore(f).motto)?.[1];
    if (!life.signal.aborted) sync();
  });

  // ---- multiplayer
  const mp = $('.fe-mp');
  let backMp = () => {};
  const openMp = () => (backMp = view('multiplayer', mp, undefined, $('.fe-mp .mp-new')));
  const toRoom = (code: string) => {
    localStorage.setItem('crown.faction', choice.f);
    hooks.room(code);
  };
  $('.fe-mp .mp-new').onclick = () => toRoom(newRoomCode());
  const codeIn = $<HTMLInputElement>('.fe-mp .mp-code');
  const join = () => {
    const c = codeIn.value.trim().toUpperCase();
    if (ROOM_RE.test(c)) toRoom(c);
    else codeIn.classList.add('bad');
  };
  $('.fe-mp .mp-join').onclick = join;
  codeIn.oninput = () => codeIn.classList.remove('bad');
  codeIn.onkeydown = (e) => e.key === 'Enter' && join();
  $('.fe-mp .back').onclick = () => backMp();

  return () => {
    life.abort();
    game.dispose();
    el.remove();
  };
}

function skirmishHtml(A: Art) {
  const opt = (v: string, label: string) => `<button data-v="${v}" role="radio">${label}</button>`;
  return `<section class="fe-sk fe-view" aria-label="Skirmish">
    <div class="fe-panel">
      <header class="fe-head"><h2>Skirmish</h2><span>One against the computer</span><button class="back">Back <kbd>Esc</kbd></button></header>
      <div class="fe-body">
        <div class="fe-left">
          <div class="fe-factions" data-row="f" role="radiogroup" aria-label="Your people">
            ${ALL_FACTIONS.map((f) => `<button class="fe-fac" data-v="${f}" role="radio" aria-label="${FACTIONS[f].name}"><img src="${A.banners[f]}" alt="" style="--w:${BANNER.w};--h:${BANNER.h}"/><span>${FACTIONS[f].short}</span></button>`).join('')}
          </div>
          <div class="fe-who"><div><h3></h3><p class="motto"></p><p class="line"></p></div><div class="fe-army"></div></div>
          <div class="fe-row" data-row="e" role="radiogroup" aria-label="Against"><span class="lbl">Against</span><div class="fe-spin"><button class="prev" aria-label="Previous" tabindex="-1">‹</button>${opt('any', `<img src="${A.shields.any}" alt=""/>Any other people`)}${ALL_FACTIONS.map((f) => opt(f, `<img src="${A.shields[f]}" alt=""/>${FACTIONS[f].name}`)).join('')}<button class="next" aria-label="Next" tabindex="-1">›</button></div></div>
          <div class="fe-row" data-row="d" role="radiogroup" aria-label="Difficulty"><span class="lbl">Difficulty</span>${opt('easy', 'Easy')}${opt('normal', 'Normal')}${opt('hard', 'Hard')}</div>
        </div>
        <div class="fe-right">
          <h4 class="fe-maptitle">The Sundered Vale</h4>
          <figure class="fe-map"><canvas width="128" height="128"></canvas><b class="you"></b><b class="foe"></b></figure>
          <p class="fe-cap">A river splits it corner to corner: one bridge, two fords, and villages on both banks.</p>
          <button class="go">Begin</button>
          <div class="fe-keys"><kbd>←</kbd><kbd>→</kbd> choose <kbd>Enter</kbd> begin</div>
        </div>
      </div>
    </div>
  </section>`;
}

function mpHtml() {
  return `<section class="fe-mp fe-view" aria-label="Multiplayer">
    <div class="fe-panel">
      <header class="fe-head"><h2>Multiplayer</h2><span>Two to eight, over the wire</span><button class="back">Back <kbd>Esc</kbd></button></header>
      <div class="fe-mp-cols">
        <div><h3>Raise a Camp</h3><p class="fe-cap">Host a battle, and send its code to the friends you want in it.</p><button class="go mp-new">Create a Game</button></div>
        <div><h3>Join a Camp</h3><p class="fe-cap">Enter the code a friend sent you.</p><div class="fe-join"><input class="mp-code" maxlength="12" placeholder="CODE" spellcheck="false" aria-label="Game code"/><button class="mp-join">Join</button></div></div>
      </div>
      <p class="fe-foot">You choose your people and your side in the camp.</p>
    </div>
  </section>`;
}

// ---------------------------------------------------------------------------
// the map preview: the war table's parchment at half a pixel a tile, with each seat's shield

const MAP = 128;
function valeBase(game: Game) {
  const c = document.createElement('canvas');
  c.width = c.height = MAP;
  const ctx = c.getContext('2d')!;
  ctx.putImageData(paintVellum(game.map, MAP, MAP / 256), 0, 0);
  // villages and gold veins, inked
  for (const e of game.entities) {
    if (e.kind !== 'building') continue;
    const k = (e as Building).key;
    const x = Math.floor((e.pos.x / WORLD) * MAP),
      y = Math.floor((e.pos.z / WORLD) * MAP);
    if (k === 'village') {
      ctx.fillStyle = '#3a2c1e';
      ctx.fillRect(x - 1, y - 1, 3, 2);
      ctx.fillRect(x, y - 2, 1, 1);
    } else if (k === 'goldmine') {
      ctx.fillStyle = '#8a6418';
      ctx.fillRect(x - 1, y - 1, 2, 2);
      ctx.fillStyle = '#e8c860';
      ctx.fillRect(x - 1, y - 1, 1, 1);
    }
  }
  return c;
}

function drawVale(c: HTMLCanvasElement, base: HTMLCanvasElement, game: Game, ch: Choice) {
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0);
  const fig = c.parentElement!;
  game.players.slice(0, 2).forEach((p, t) => {
    const seat = p.buildings.find((b) => isSeat(b.key));
    if (!seat) return;
    const r = t === 0 ? FIELD(ch.f) : ch.e === 'any' ? TEAM_RAMPS[8] : FIELD(ch.e);
    const s = toCanvas(seatShield(r));
    const x = Math.round((seat.cx / WORLD) * MAP),
      y = Math.round((seat.cz / WORLD) * MAP);
    ctx.drawImage(s, x - 4, y - 5);
    // the label sits beside the shield, toward the map's middle
    const lab = fig.querySelector<HTMLElement>(t === 0 ? '.you' : '.foe')!;
    lab.style.left = `${(x / MAP) * 100}%`;
    lab.style.top = `${(y / MAP) * 100}%`;
  });
}
