import '@fontsource/cinzel/600.css';
import { installUiSounds } from './ui/dialogs';
import { mountTitle, wearCouncil, type RoomPreset } from './ui/title';
import { scenario, scenarioSpec } from './scenarios';
import { backLayer, clearLayers, layersOpen, pushLayer } from './ui/layer';
import { boot, curtain, type Curtain } from './ui/curtain';
import { chunks, noteStale, offerRefresh, warmChunks } from './ui/chunks';
import { titleBattle } from './ui/titleBattle';
import { shell } from './shell';
import { WarTable } from './ui/WarTable';
import '@fontsource/cinzel/800.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './style.css';
import { Game, type GameOptions } from './core/Game';
import { HUD } from './ui/HUD';
import { Input } from './ui/Input';
import { ALL_FACTIONS, type Faction } from './core/defs';
import { SPEEDS, TEMPO } from './core/tempo';
import { buildTag } from './build';
import { NetSession } from './net/session';
import { BroadcastTransport, WebRtcTransport } from './net/transport';
import { ROOM_RE } from './net/signal-protocol';
import { Lobby, playerName } from './ui/Lobby';
import { ScriptBot } from './core/ScriptBot';
import { loadMW } from './pixel/mw';
import { preloadGen } from './pixel/genArt';
import { bakeGlyphs } from './ui/icons';
import { keepReplay, Playback } from './replay/log';
import { get as getReplay, type Stored } from './replay/store';
import { mapById } from './world/maps';
import { installTouch } from './ui/touch';
import { mountChat } from './ui/chat';
import { dressGames } from './render/GameView';

const app = document.getElementById('app')!;
installTouch();
dressGames();
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------------------
// Screens. One is mounted at a time; each mount returns its unmount, and `show` swaps them in the
// same page: no reloads. The query string still names the screen (`?play=…`, `?room=…`), so a refresh
// or a shared link lands in the same place, and the test tools enter through it.
//
// A change of screen is one piece of film: the going screen's panels slide off while its world plays
// on; if the world changes too, its last frame is held as a curtain (src/ui/curtain.ts) while the next
// one builds, and dissolves onto it. The title and the room share one live backdrop, so moving
// between them only swaps the panels. Each screen is a history entry: Back returns to the title,
// closes a dialog first (as Esc does), and in a battle asks before leaving.

/** `replay`: watch a kept replay (src/replay/) from frame `at`. */
type Play = { to: 'play'; opts: GameOptions; session?: NetSession; replay?: { rec: Stored; at: number }; watch?: string };
type Screen = { to: 'title' } | Play | { to: 'room'; code: string; preset?: RoomPreset };
/** Where a URL points: a screen, or a kept replay still to be fetched. */
type Route = Screen | { to: 'replay'; id: number; at: number };
type Unmount = () => void;
/** How a screen change meets the browser's history: a new entry, this entry rewritten, or none (Back or Forward brought us here). */
type Nav = 'push' | 'replace' | 'none';

let unmount: Unmount = () => {};
/** Bumped on every switch: a mount still loading when another starts gives up. */
let token = 0;
let last: Screen | null = null;
/** The world on screen (the backdrop or the battle), and the title's and the room's backdrop. */
let world: Game | null = null;
let backdrop: Game | null = null;
/** Held over the screen while the next world builds; a switch that interrupts another keeps it. */
let veil: Curtain | null = null;
/** How long the going screen's panels take to slide off (style.css → shell transitions). */
const LEAVE_MS = 260;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frames = (n: number) => new Promise<void>((r) => (n <= 0 ? r() : requestAnimationFrame(() => void frames(n - 1).then(r))));

function urlFor(s: Screen) {
  const keep = ['net', 'bot', 'hitboxes', 'trees', 'treeart'].filter((k) => params.has(k)).map((k) => `&${k}=${params.get(k)}`).join('');
  if (s.to === 'title') return location.pathname;
  if (s.to === 'room') return `?room=${s.code}${keep}`;
  if (s.session) return `?room=${s.session.room}${keep}`;
  if (s.replay) return `?replay=${s.replay.rec.id}${s.replay.at ? `&at=${s.replay.at}` : ''}`;
  if (s.watch) return s.watch;
  const o = s.opts;
  // (with how many sides, so a reload plays the same match on a map for more than two)
  const n = o.sides && o.sides.length > 2 ? `&n=${o.sides.length}` : '';
  return `?play=1&f=${o.faction}&e=${o.enemyFaction}&d=${o.difficulty}${o.map ? `&map=${o.map}` : ''}${n}${o.spectate ? '&spectate=1' : ''}${keep}`;
}

/** The screen a URL names (null: a tool page, not a screen). */
function routeOf(q: URLSearchParams): Route | null {
  if (q.has('room')) {
    const code = q.get('room')!.toUpperCase();
    return ROOM_RE.test(code) ? { to: 'room', code } : { to: 'title' };
  }
  if (q.has('replay')) return { to: 'replay', id: Number(q.get('replay')), at: Number(q.get('at')) || 0 };
  // an AI scenario sim (src/scenarios.ts), watched at speed: the very game tools/ai-report.mjs played
  if (q.has('watch')) {
    const sc = scenario(q.get('watch')!);
    if (!sc) return { to: 'title' };
    const d = (q.get('d') as GameOptions['difficulty']) ?? 'normal';
    const sp = scenarioSpec(sc, Number(q.get('i')) || 0, Number(q.get('seed0') ?? 100), 60, d);
    const opts: GameOptions = { faction: sp.sides[0], enemyFaction: sp.sides[1], sides: sp.sides, difficulty: d, ai: sp.difficulties.map((x, i) => (sp.bots?.[i] ? null : x)), bots: sp.bots, alliances: sp.alliances, map: sp.map, seed: sp.seed, spectate: true, speed: Number(q.get('speed')) || 4 };
    return { to: 'play', opts, watch: `?${q}` };
  }
  if (q.has('play')) {
    const f = (q.get('f') as Faction) ?? 'crown';
    const e = (q.get('e') as Faction) ?? (f === 'crown' ? 'horn' : 'crown');
    const d = (q.get('d') as GameOptions['difficulty']) ?? 'normal';
    const map = mapById(q.get('map') ?? undefined);
    // `&seed=n` fixes the match (tools/perf-scene.mjs); `&n=8`: that many sides, the peoples in turn from `f`, every other side an AI (all of them when spectating);
    // absent, as many as the map holds at least, and on a team map its sides are the teams
    const n = Math.min(8, Number(q.get('n')) || map?.min || 2);
    const many = n > 2 ? Array.from({ length: n }, (_, i) => ALL_FACTIONS[(ALL_FACTIONS.indexOf(f) + i) % ALL_FACTIONS.length]) : null;
    const teams = many && map?.sides ? { alliances: many.map((_, i) => Math.floor((i * map.sides!) / n)) } : {};
    const more = many ? { sides: many, ai: many.map((_, i) => (i || q.has('spectate') ? d : null)), ...teams } : {};
    return ALL_FACTIONS.includes(f) && ALL_FACTIONS.includes(e) ? { to: 'play', opts: { faction: f, enemyFaction: e, difficulty: d, spectate: q.has('spectate'), map: map?.id, ...(q.has('seed') ? { seed: Number(q.get('seed')) } : {}), ...more } } : { to: 'title' };
  }
  return ['sim', 'determinism', 'gallery', 'audio', 'hd'].some((k) => q.has(k)) ? null : { to: 'title' };
}
const go = (r: Route, nav: Nav) => (r.to === 'replay' ? void watch(r.id, r.at, nav) : void show(r, nav));

// ---- history. Our entries carry this page's id: an entry from before a reload belongs to another page.
const DOC = Math.random();
interface Entry {
  doc: number;
  /** Pushed over the title's entry: leaving goes Back to it instead of adding another. */
  overTitle: boolean;
  /** A dialog's own entry (the codex, About: src/shell.ts). */
  hash?: boolean;
}
const ours = (): Entry | null => (history.state?.doc === DOC ? (history.state as Entry) : null);
/** Set while our own Back (leaving for the title) is on its way. */
let leaving = false;
/** The entry of the screen showing: Back that stays (a dialog, a battle) puts it back. */
let here: Entry = { doc: DOC, overTitle: false };

function record(next: Screen, nav: Nav) {
  if (nav === 'none') return void (here = ours() ?? { doc: DOC, overTitle: false });
  const entry: Entry = { doc: DOC, overTitle: nav === 'push' ? last?.to === 'title' : (ours()?.overTitle ?? false) };
  // a link to the codex or About rides on the title's first entry
  const url = urlFor(next) + (next.to === 'title' && nav === 'replace' ? location.hash : '');
  here = entry;
  if (nav === 'push') history.pushState(entry, '', url);
  else history.replaceState(entry, '', url);
}

addEventListener('popstate', () => {
  const to = routeOf(new URLSearchParams(location.search));
  if (!to || !last) return;
  if (leaving) {
    leaving = false;
    return go(to, 'none');
  }
  // the same screen (a dialog's hash): the screen follows it itself (title.ts)
  if (to.to !== 'replay' && urlFor(to) === urlFor(last)) return;
  const g = last.to === 'play' ? world : null;
  const fighting = !!g && last.to === 'play' && !last.replay && !last.opts.spectate && (g.state === 'playing' || g.state === 'paused');
  if (layersOpen() || fighting) {
    // stay: Back closes the top dialog, as Esc does, or asks before leaving the battle
    history.pushState(here, '', urlFor(last));
    if (layersOpen()) backLayer();
    else (g?.hud as HUD | null)?.askQuit();
    return;
  }
  go(to, 'none');
});

shell.inBattle = () => last?.to === 'play' && !last.replay;
shell.toTitle = () => {
  if (ours()?.overTitle) {
    leaving = true;
    history.back();
  } else void show({ to: 'title' }, 'replace');
};
// the same battle again: a fresh realm with the same peoples and difficulty (a local game only)
shell.again = () => void show(last?.to === 'play' && !last.session ? { to: 'play', opts: { ...last.opts, seed: undefined } } : { to: 'title' }, 'replace');
/** A kept replay by id, or the title when it's gone. */
async function watch(id: number, at = 0, nav: Nav = 'push') {
  const rec = await getReplay(id).catch(() => undefined);
  void show(rec ? { to: 'play', opts: rec.opts, replay: { rec, at } } : { to: 'title' }, nav);
}
shell.watch = (id, at = 0) => void watch(id, at);

async function show(next: Screen, nav: Nav = 'push') {
  const my = ++token;
  clearLayers();
  record(next, nav);
  const from = last;
  last = next;
  const keepWorld = next.to !== 'play' && !!backdrop;
  // the going screen's panels slide off, its world still playing
  if (from) {
    document.body.dataset.leave = keepWorld ? 'panels' : 'world';
    await wait(LEAVE_MS);
    if (my !== token) return;
  }
  // a new world: hold the old one's last frame over the screen while it builds
  if (!keepWorld) veil ??= curtain(world?.renderer.still() ?? null);
  unmount();
  unmount = () => {};
  if (!keepWorld) dropBackdrop();
  delete document.body.dataset.leave;
  await ready;
  // a battle's HUD wears the baked glyphs; the title doesn't, and bakes them once it is up
  if (next.to === 'play') await glyphs(false);
  if (my !== token) return;
  let u: Unmount;
  try {
    if (next.to === 'play') u = await mountPlay(next, my, veil!);
    else {
      await raiseBackdrop();
      if (my !== token) return;
      u = next.to === 'title' ? title(backdrop!) : mountRoom(next.code, next.preset);
    }
  } catch (e) {
    console.error(e);
    return showBroken(e);
  }
  if (my !== token) return void u();
  unmount = u;
  // the new screen's panels slide in as the curtain dissolves onto its world
  document.body.dataset.enter = keepWorld ? 'panels' : 'world';
  setTimeout(() => my === token && delete document.body.dataset.enter, 900);
  const v = veil;
  veil = null;
  if (v) {
    await frames(2);
    await v.lift();
  }
  // the screen is up: fetch the rest of the game while idle, and offer a refresh if this page is out of date
  warmChunks();
  void glyphs(true);
  if (next.to !== 'play') offerRefresh();
}

/** The live battle behind the title and the room. Building it blocks for a moment: under a curtain. */
async function raiseBackdrop() {
  if (backdrop) return;
  veil?.progress(0.1);
  // let the curtain's bar paint before the build blocks (the boot loader is already up)
  if (!boot()) await frames(2);
  if (backdrop) return;
  backdrop = world = titleBattle(app);
  veil?.progress(1);
  installUiSounds(() => backdrop?.view?.sound ?? null);
  unlockSound(backdrop);
}
function dropBackdrop() {
  if (!backdrop) return;
  backdrop.dispose();
  if (world === backdrop) world = null;
  backdrop = null;
}

/** A screen failed to build: say so, with what to report, instead of leaving a curtain up for ever. */
function showBroken(e: unknown) {
  veil?.drop();
  veil = null;
  boot()?.done();
  const el = document.createElement('div');
  el.className = 'modal shell-modal confirm';
  el.innerHTML = `<div class="panel"><h2>Something Broke</h2><p>The realm could not be raised. Reloading usually helps.</p><p class="set-note"></p><div class="confirm-actions"><button class="primary reload">Reload</button></div></div>`;
  el.querySelector('.set-note')!.textContent = `${e instanceof Error ? e.message : String(e)} · ${buildTag}`;
  el.querySelector<HTMLButtonElement>('.reload')!.onclick = () => location.reload();
  document.body.appendChild(el);
  pushLayer({ el, back: () => {} });
}

const title = (game: Game) =>
  mountTitle(app, game, {
    play: (opts) => void show({ to: 'play', opts }),
    room: (code, preset) => void show({ to: 'room', code, preset }),
  });

async function mountPlay(screen: Play, my: number, veil: Curtain): Promise<Unmount> {
  const { opts, session, replay } = screen;
  // the curtain paints before the (blocking) generation starts
  veil.progress(0.05);
  await frames(2);
  if (my !== token) return () => session?.close();
  const game = new Game(app, replay ? { ...opts, replay: true } : opts);
  // every match keeps its command log: the replay, the end screen's orders a minute, a returning player's catch-up
  game.commandLog = [];
  world = game;
  veil.progress(0.7);
  session?.attach(game);
  const input = new Input(game);
  const hud = new HUD(game, input);
  game.hud = hud;
  // (the room's watch delay: the battle stands still for a watcher until it catches up)
  if (session?.observer && session.delayFrames) hud.message(`You watch ${session.settings.delay / 60} min behind the battle: it reaches you then`, 'info');
  const table = new WarTable(game, input);
  hud.warTable = table;
  if (!replay) mountChat(game, hud, session ?? null);
  const gone = () => {
    game.dispose();
    if (world === game) world = null;
  };
  // a replay re-runs its commands from the seed, without drawing, up to where it's watched from
  const pb = replay ? new Playback(game, replay.rec.log) : null;
  if (pb && replay) {
    const to = Math.min(replay.at, replay.rec.frames);
    if (!(await pb.catchUp(to, (f) => veil.progress(0.7 + (0.25 * f) / Math.max(1, to)), () => my !== token))) return gone;
  }
  // back in a match already playing (a refresh, a dropped tab, a late watcher): the battle so far, re-run unseen
  if (session?.resuming) {
    if (!(await session.catchUp((k) => veil.progress(0.7 + 0.25 * k), () => my !== token))) {
      session.close();
      return gone;
    }
    hud.message(session.observer ? 'You join the battle as a watcher' : 'You are back in the battle', 'info');
  }
  // (a page older than the site can't load the viewer: back to the title, which offers the refresh)
  const view = replay ? await chunks.viewer().catch(noteStale) : null;
  if (replay && !view) {
    gone();
    setTimeout(() => shell.toTitle());
    return () => {};
  }
  const viewer = replay && pb && view ? view.mountViewer(game, pb, replay.rec, (at) => void show({ ...screen, replay: { rec: replay.rec, at } }, 'replace')) : null;
  // every match is kept as a replay
  const kept = replay ? null : keepReplay(game);
  // `&bot=1` hands this side to the scripted player (the online test plays whole matches this way)
  const bot = params.has('bot') ? new ScriptBot(game.localTeam, game.localTeam + 1) : null;
  game.run((dt) => {
    table.update(dt);
    bot?.update(game, (c) => game.issue(c));
    kept?.update();
  });
  veil.progress(1);
  const banner = session ? netBanner(session) : null;
  installUiSounds(() => game.view?.sound ?? null);
  unlockSound(game);
  Object.assign(window, { game, input, hud, table });
  // one-time tips: the game's onboarding (not while watching a replay)
  void chunks.tips().then((m) => {
    if (!game.life.signal.aborted && !replay) m.startTips(game);
  }, noteStale);
  return () => {
    kept?.finish();
    viewer?.();
    banner?.remove();
    session?.close();
    gone();
    for (const k of ['game', 'input', 'hud', 'table', 'tips', 'net']) delete (window as unknown as Record<string, unknown>)[k];
  };
}

/** The browser won't play sound before a gesture: the first click or key starts this game's (at once, once the page has had one). */
function unlockSound(game: Game) {
  // back from a battle the page has had its gesture: no need to wait for another
  if (navigator.userActivation?.hasBeenActive) return game.view?.sound.init();
  const life = new AbortController();
  game.life.signal.addEventListener('abort', () => life.abort());
  const unlock = () => {
    game.view?.sound.init();
    life.abort();
  };
  window.addEventListener('pointerdown', unlock, { signal: life.signal });
  window.addEventListener('keydown', unlock, { signal: life.signal });
}

/** The match's network state on screen: who it's waiting for, or why it has ended. */
function netBanner(session: NetSession) {
  const el = document.createElement('div');
  el.className = 'net-banner hidden';
  document.body.appendChild(el);
  const fmt = (f: number) => `${Math.floor(f / 3600)}:${String(Math.floor(f / 60) % 60).padStart(2, '0')}`;
  session.onView = (v) => {
    if (v.desync || v.hostLost) {
      el.remove();
      const m = document.createElement('div');
      m.className = 'modal';
      m.innerHTML = `<div class="panel"><h2>${v.desync ? 'Out of Step' : 'The Host Is Gone'}</h2><p>${
        v.desync ? `This battle fell out of step with ${v.desync.who} at ${fmt(v.desync.f)}, and can't go on. Sorry.` : 'The host has left the battle, so it is over.'
      }</p><div class="row"><button data-a="menu">Main Menu</button></div></div>`;
      m.querySelector<HTMLButtonElement>('button')!.onclick = () => shell.toTitle();
      document.body.appendChild(m);
      pushLayer({ el: m, back: () => {} });
      return;
    }
    el.classList.toggle('hidden', !v.waiting);
    if (v.waiting) el.textContent = `Waiting for ${v.waiting.who.join(', ')}…${v.waiting.left ? ` ${v.waiting.left}s` : ''}`;
  };
  return el;
}

/** `/?room=<CODE>`: the lobby, then the networked match. A `preset` (the home screen's seats) is laid out once this machine hosts. */
function mountRoom(code: string, preset?: RoomPreset): Unmount {
  const t = params.get('net') === 'bc' ? new BroadcastTransport(code) : new WebRtcTransport(code);
  const session = new NetSession(t, code, { name: playerName(), faction: (localStorage.getItem('crown.faction') as Faction) ?? 'crown' });
  const lobby = new Lobby(session, () => shell.toTitle());
  if (preset) {
    const render = session.onLobby;
    session.onLobby = (s) => {
      if (preset && s.isHost && s.slots.length) {
        const p = preset;
        preset = undefined;
        if (p.settings) session.setSettings(p.settings);
        session.pick(p.me);
        p.slots.forEach((c, i) => i && i < s.slots.length && session.setSlot(i, c));
        // the layout the home screen showed is the one the room plays
        if (p.layout) session.setLayout(p.layout);
        return;
      }
      render(s);
    };
  }
  Object.assign(window, { net: session });
  /** Set when the session moves on to the battle, which then owns it. */
  let handedOff = false;
  session.onStart = (s) => {
    handedOff = true;
    const sides = s.seats.map((x) => x.faction);
    const opts: GameOptions = {
      faction: sides[0],
      enemyFaction: sides[1],
      sides,
      alliances: s.seats.map((x) => x.alliance),
      // computer seats run on every machine alike (lockstep)
      ai: s.seats.map((x) => x.ai ?? null),
      difficulty: 'normal',
      // a watcher sees everything and commands nothing
      spectate: session.observer,
      online: true,
      seed: s.seed,
      layout: s.layout,
      map: s.map,
      localTeam: session.team,
      speed: (SPEEDS[s.speed ?? 1] ?? SPEEDS[1]).x * TEMPO,
      ...(s.purse && s.purse !== 'default' ? { purse: s.purse } : {}),
    };
    void show({ to: 'play', opts, session }, 'replace');
  };
  return () => {
    lobby.close();
    if (!handedOff) {
      session.close();
      delete (window as unknown as Record<string, unknown>).net;
    }
  };
}

// the sprite sheets (in the main chunk: Game and the HUD use them)
// (and the Empire's generated sheets at 2×: pixel/genArt.ts)
const ready = Promise.all([loadMW((n, of) => boot()?.at('art', n / of)), preloadGen()]);
// every dialog wears the War Council's board (its frame and slots, drawn once)
wearCouncil();
// the HUD's glyphs, baked from their SVGs (about a second): not before the first screen, and gently behind the title
let baking: Promise<void> | null = null;
const glyphs = (gently: boolean) => (baking ??= ready.then(() => bakeGlyphs(gently)));
const first = routeOf(params);
if (first) go(first, 'replace');
else {
  boot()?.done();
  if (params.has('sim')) ready.then(() => import('./sim')).then((m) => m.runSim(app, params));
  else if (params.has('determinism')) ready.then(() => import('./determinism')).then((m) => m.runDeterminism(app, params));
  else if (params.has('audio')) void import('./audio/lab').then((m) => m.runAudioLab(app));
  else glyphs(false).then(() => import('./pixel/preview')).then((m) => m.pixelPreview(app));
}
