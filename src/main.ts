import '@fontsource/cinzel/600.css';
import { installUiSounds, showLoading } from './ui/dialogs';
import { mountTitle, type RoomPreset } from './ui/title';
import { clearLayers, pushLayer } from './ui/layer';
import { shell } from './shell';
import { WarTable } from './ui/WarTable';
import '@fontsource/cinzel/800.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './style.css';
import { Game, type GameOptions } from './core/Game';
import { HUD } from './ui/HUD';
import { Input } from './ui/Input';
import { ALL_FACTIONS, FACTIONS, type Faction } from './core/defs';
import { buildTag } from './build';
import { NetSession } from './net/session';
import { BroadcastTransport, WebRtcTransport } from './net/transport';
import { ROOM_RE } from './net/signal-protocol';
import { Lobby, playerName } from './ui/Lobby';
import { ScriptBot } from './core/ScriptBot';
import { loadMW } from './pixel/mw';
import { bakeGlyphs } from './ui/icons';
import { keepReplay, Playback } from './replay/log';
import { get as getReplay, type Stored } from './replay/store';
import { mapById } from './world/maps';

const app = document.getElementById('app')!;
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------------------
// Screens. One is mounted at a time; each mount returns its unmount, and `show` swaps them in the
// same page: no reloads, so the title is back at once and a battle starts without a fresh page.
// The query string still names the screen (`?play=…`, `?room=…`), so a refresh or a shared link
// lands in the same place, and the test tools enter through it.

/** `replay`: watch a kept replay (src/replay/) from frame `at`. */
type Play = { to: 'play'; opts: GameOptions; session?: NetSession; replay?: { rec: Stored; at: number } };
type Screen = { to: 'title' } | Play | { to: 'room'; code: string; preset?: RoomPreset };
type Unmount = () => void;

let unmount: Unmount = () => {};
/** Bumped on every switch: a mount still loading when another starts gives up. */
let token = 0;
let last: Screen = { to: 'title' };

function urlFor(s: Screen) {
  const keep = ['net', 'bot'].filter((k) => params.has(k)).map((k) => `&${k}=${params.get(k)}`).join('');
  if (s.to === 'title') return location.pathname;
  if (s.to === 'room') return `?room=${s.code}${keep}`;
  if (s.session) return `?room=${s.session.room}${keep}`;
  if (s.replay) return `?replay=${s.replay.rec.id}${s.replay.at ? `&at=${s.replay.at}` : ''}`;
  const o = s.opts;
  // (the map and how many sides, so a reload plays the same map)
  const where = `${o.map ? `&map=${o.map}` : ''}${o.sides && o.sides.length > 2 ? `&n=${o.sides.length}` : ''}`;
  return `?play=1&f=${o.faction}&e=${o.enemyFaction}&d=${o.difficulty}${o.spectate ? '&spectate=1' : ''}${where}${keep}`;
}

async function show(next: Screen) {
  const my = ++token;
  clearLayers();
  unmount();
  unmount = () => {};
  last = next;
  history.replaceState(null, '', urlFor(next) + (next.to === 'title' ? location.hash : ''));
  await ready;
  if (my !== token) return;
  let u: Unmount;
  try {
    u = next.to === 'title' ? title() : next.to === 'room' ? mountRoom(next.code, next.preset) : await mountPlay(next, my);
  } catch (e) {
    console.error(e);
    return showBroken(e);
  }
  if (my !== token) return void u();
  unmount = u;
}

/** A screen failed to build: say so, with what to report, instead of leaving a loading card up for ever. */
function showBroken(e: unknown) {
  document.querySelectorAll('.loading-card').forEach((c) => c.remove());
  const el = document.createElement('div');
  el.className = 'modal shell-modal confirm';
  el.innerHTML = `<div class="panel"><h2>Something Broke</h2><p>The realm could not be raised. Reloading usually helps.</p><p class="set-note"></p><div class="confirm-actions"><button class="primary reload">Reload</button></div></div>`;
  el.querySelector('.set-note')!.textContent = `${e instanceof Error ? e.message : String(e)} · ${buildTag}`;
  el.querySelector<HTMLButtonElement>('.reload')!.onclick = () => location.reload();
  document.body.appendChild(el);
  pushLayer({ el, back: () => {} });
}

shell.toTitle = () => void show({ to: 'title' });

const title = () =>
  mountTitle(app, {
    play: (opts) => void show({ to: 'play', opts }),
    room: (code, preset) => void show({ to: 'room', code, preset }),
    started: (game) => {
      installUiSounds(() => game.sound);
      unlockSound(game);
    },
  });
// the same battle again: a fresh realm with the same peoples and difficulty (a local game only)
shell.again = () => void show(last.to === 'play' && !last.session ? { to: 'play', opts: { ...last.opts, seed: undefined } } : { to: 'title' });
/** A kept replay by id, or the title when it's gone. */
async function watch(id: number, at = 0) {
  const rec = await getReplay(id).catch(() => undefined);
  void show(rec ? { to: 'play', opts: rec.opts, replay: { rec, at } } : { to: 'title' });
}
shell.watch = (id, at = 0) => void watch(id, at);

async function mountPlay(screen: Play, my: number): Promise<Unmount> {
  const { opts, session, replay } = screen;
  // the card paints before the (blocking) generation starts
  const card = showLoading();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (my !== token) {
    card.done();
    return () => session?.close();
  }
  const game = new Game(app, replay ? { ...opts, replay: true } : opts);
  session?.attach(game);
  const input = new Input(game);
  const hud = new HUD(game, input);
  game.hud = hud;
  const table = new WarTable(game, input);
  hud.warTable = table;
  // a replay re-runs its commands from the seed, without drawing, up to where it's watched from
  const pb = replay ? new Playback(game, replay.rec.log) : null;
  if (pb && replay) {
    const to = Math.min(replay.at, replay.rec.frames);
    const bar = [...document.querySelectorAll<HTMLElement>('.loading-card .bar i')].pop();
    if (bar) bar.style.animation = 'none';
    if (!(await pb.catchUp(to, (f) => bar && (bar.style.width = `${(100 * f) / Math.max(1, to)}%`), () => my !== token))) return () => (card.done(), game.dispose());
  }
  const viewer = replay && pb ? (await import('./replay/viewer')).mountViewer(game, pb, replay.rec, (at) => void show({ ...screen, replay: { rec: replay.rec, at } })) : null;
  // every match is kept as a replay
  const kept = replay ? null : keepReplay(game);
  // `&bot=1` hands this side to the scripted player (the online test plays whole matches this way)
  const bot = params.has('bot') ? new ScriptBot(game.localTeam, game.localTeam + 1) : null;
  game.run((dt) => {
    table.update(dt);
    bot?.update(game, (c) => game.issue(c));
    kept?.update();
  });
  const banner = session ? netBanner(session) : null;
  installUiSounds(() => game.sound);
  setTimeout(() => card.done(), 300);
  unlockSound(game);
  Object.assign(window, { game, input, hud, table });
  // one-time tips: the game's onboarding (not while watching a replay)
  void import('./ui/Tips').then((m) => {
    if (!game.life.signal.aborted && !replay) m.startTips(game);
  });
  return () => {
    card.done();
    kept?.finish();
    viewer?.();
    banner?.remove();
    session?.close();
    game.dispose();
    for (const k of ['game', 'input', 'hud', 'table', 'tips', 'net']) delete (window as unknown as Record<string, unknown>)[k];
  };
}

/** The browser won't play sound before a gesture: the first click or key starts this game's (at once, once the page has had one). */
function unlockSound(game: Game) {
  // back from a battle the page has had its gesture: no need to wait for another
  if (navigator.userActivation?.hasBeenActive) return game.sound.init();
  const life = new AbortController();
  game.life.signal.addEventListener('abort', () => life.abort());
  const unlock = () => {
    game.sound.init();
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
    if (v.waiting) el.textContent = `Waiting for ${v.waiting.who.join(', ')}… ${v.waiting.left}s`;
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
        session.pick(p.me);
        p.slots.forEach((c, i) => i && i < s.slots.length && session.setSlot(i, c));
        // the layout the home screen showed is the one the room plays
        if (p.layout) session.setLayout(p.layout);
        if (p.map) session.setMap(p.map);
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
    };
    void show({ to: 'play', opts, session });
  };
  return () => {
    lobby.close();
    if (!handedOff) {
      session.close();
      delete (window as unknown as Record<string, unknown>).net;
    }
  };
}

// the sprite sheets, then the glyphs baked from them (both modules are in the main chunk: Game and the HUD use them)
const ready = loadMW().then(bakeGlyphs);
if (params.has('sim')) {
  ready.then(() => import('./sim')).then((m) => m.runSim(app, params));
} else if (params.has('room')) {
  const code = params.get('room')!.toUpperCase();
  void show(ROOM_RE.test(code) ? { to: 'room', code } : { to: 'title' });
} else if (params.has('replay')) {
  void watch(Number(params.get('replay')), Number(params.get('at')) || 0);
} else if (params.has('determinism')) {
  ready.then(() => import('./determinism')).then((m) => m.runDeterminism(app, params));
} else if (params.has('audio')) {
  void import('./audio/lab').then((m) => m.runAudioLab(app));
} else if (params.has('gallery')) {
  ready.then(() => import('./pixel/preview')).then((m) => m.pixelPreview(app));
} else if (params.has('play')) {
  const f = (params.get('f') as Faction) ?? 'crown';
  const e = (params.get('e') as Faction) ?? (f === 'crown' ? 'horn' : 'crown');
  const d = (params.get('d') as GameOptions['difficulty']) ?? 'normal';
  const map = mapById(params.get('map') ?? undefined);
  // `&n=8`: that many sides, the peoples in turn from `f`, every other side an AI (all of them when spectating);
  // absent, as many as the map holds at least
  const n = Math.min(8, Number(params.get('n')) || map?.min || 2);
  const many = n > 2 ? Array.from({ length: n }, (_, i) => ALL_FACTIONS[(ALL_FACTIONS.indexOf(f) + i) % ALL_FACTIONS.length]) : null;
  const teams = many && map?.sides ? { alliances: many.map((_, i) => Math.floor((i * map.sides!) / n)) } : {};
  const more = many ? { sides: many, ai: many.map((_, i) => (i || params.has('spectate') ? d : null)), ...teams } : {};
  void show(ALL_FACTIONS.includes(f) && ALL_FACTIONS.includes(e) ? { to: 'play', opts: { faction: f, enemyFaction: e, difficulty: d, spectate: params.has('spectate'), map: map?.id, ...more } } : { to: 'title' });
} else {
  void show({ to: 'title' });
}
