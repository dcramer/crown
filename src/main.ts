import '@fontsource/cinzel/600.css';
import { installUiSounds, openSettings, showLoading } from './ui/dialogs';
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
import { portrait } from './ui/icons';
import { ALL_FACTIONS, FACTIONS, type Faction } from './core/defs';
import { buildTag } from './build';
import { NetSession } from './net/session';
import { BroadcastTransport, WebRtcTransport } from './net/transport';
import { ROOM_RE } from './net/signal-protocol';
import { Lobby, newRoomCode, playerName } from './ui/Lobby';
import { ScriptBot } from './core/ScriptBot';

const app = document.getElementById('app')!;
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------------------
// Screens. One is mounted at a time; each mount returns its unmount, and `show` swaps them in the
// same page: no reloads, so the title is back at once and a battle starts without a fresh page.
// The query string still names the screen (`?play=…`, `?room=…`), so a refresh or a shared link
// lands in the same place, and the test tools enter through it.

type Screen = { to: 'title' } | { to: 'play'; opts: GameOptions; session?: NetSession } | { to: 'room'; code: string };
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
  const o = s.opts;
  return `?play=1&f=${o.faction}&e=${o.enemyFaction}&d=${o.difficulty}${o.spectate ? '&spectate=1' : ''}${o.tutorial ? '&tutorial=1' : ''}${keep}`;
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
    u = next.to === 'title' ? mountTitle() : next.to === 'room' ? mountRoom(next.code) : await mountPlay(next.opts, next.session, my);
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
// the same battle again: a fresh realm with the same peoples and difficulty (a local game only)
shell.again = () => void show(last.to === 'play' && !last.session ? { to: 'play', opts: { ...last.opts, seed: undefined } } : { to: 'title' });

async function mountPlay(opts: GameOptions, session: NetSession | undefined, my: number): Promise<Unmount> {
  // the card paints before the (blocking) generation starts
  const card = showLoading();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (my !== token) {
    card.done();
    return () => session?.close();
  }
  const game = new Game(app, opts);
  session?.attach(game);
  const input = new Input(game);
  const hud = new HUD(game, input);
  game.hud = hud;
  const table = new WarTable(game, input);
  hud.warTable = table;
  // `&bot=1` hands this side to the scripted player (the online test plays whole matches this way)
  const bot = params.has('bot') ? new ScriptBot(game.localTeam, game.localTeam + 1) : null;
  game.run((dt) => {
    table.update(dt);
    bot?.update(game, (c) => game.issue(c));
  });
  const banner = session ? netBanner(session) : null;
  installUiSounds(() => game.sound);
  setTimeout(() => card.done(), 300);
  unlockSound(game);
  Object.assign(window, { game, input, hud, table });
  // a guided first game, or one-time tips in an ordinary one
  void import('./ui/Tutorial').then((m) => {
    if (game.life.signal.aborted) return;
    if (opts.tutorial) m.startTutorial(game, input, table);
    else m.startTips(game);
  });
  return () => {
    card.done();
    banner?.remove();
    session?.close();
    game.dispose();
    for (const k of ['game', 'input', 'hud', 'table', 'tutorial', 'tips', 'net']) delete (window as unknown as Record<string, unknown>)[k];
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

/** `/?room=<CODE>`: the lobby, then the networked match. */
function mountRoom(code: string): Unmount {
  const t = params.get('net') === 'bc' ? new BroadcastTransport(code) : new WebRtcTransport(code);
  const session = new NetSession(t, code, { name: playerName(), faction: (localStorage.getItem('crown.faction') as Faction) ?? 'crown' });
  const lobby = new Lobby(session, () => shell.toTitle());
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
      spectate: false,
      online: true,
      seed: s.seed,
      layout: s.layout,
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

function mountTitle(): Unmount {
  // living backdrop: the AIs fight it out behind the title
  const game = new Game(app, { faction: 'crown', enemyFaction: 'horn', difficulty: 'normal', spectate: true });
  game.rig.zoom = 70;
  let t = 0;
  // drift slowly over the land around the first seat of power: revealed (fog-of-war static made a
  // black backdrop) and in the part of the map the terrain paints first
  game.revealMap(true);
  const seat = game.players[0].buildings[0];
  const cx = seat ? seat.cx + 30 : 256,
    cz = seat ? seat.cz - 10 : 256;
  game.run((dt) => {
    t += dt;
    game.rig.lookAt(cx + Math.sin(t * 0.03) * 40, cz + Math.cos(t * 0.021) * 30);
  });
  installUiSounds(() => game.sound);
  unlockSound(game);
  game.simulate(60);
  const el = document.createElement('div');
  el.className = 'title';
  let faction: Faction = 'crown';
  let diff: GameOptions['difficulty'] = 'normal';
  /** The opponent: a named people, or any of the others. */
  let foe: Faction | 'any' = 'any';
  const card = (f: Faction, blurb: string) =>
    `<div class="fcard${f === faction ? ' on' : ''}" data-f="${f}"><img src="${portrait('building', f === 'crown' ? 'castle' : 'hall', f, f === 'horn' ? 1 : 0)}"/><div><h3>${FACTIONS[f].name}</h3><p>${blurb}</p></div></div>`;
  el.innerHTML = `
    <div class="keyart"><div class="side crown"></div><div class="side horn"></div></div>
    <div class="logo">Crown</div>
    <div class="tagline">The War for the Sundered Vale</div>
    <div class="menu-panel">
      <div class="factions">
        ${card('crown', 'The sworn army of Wendmere: knights, longbows and magi who build in stone and fight by day.')}
        ${card('horn', 'The tusked clans of the Gnash: marauders, boar riders and hexers who come at night.')}
        ${card('wild', 'The covenant of the deep woods: briarkin, elk riders and druids who grow their halls and strike at dusk.')}
        ${card('well', "The Wellwrights' stone-and-bronze machines, still keeping the wells, led by the few who refused to drink.")}
        ${card('rime', 'The White Stair clans, who gave their warmth to the Cold: patient, quiet, and the ground freezes where they stand.')}
        ${card('coin', "Lairbreaker companies under Orm's charter: fast, greedy, paid by the head, and gone by sunset.")}
      </div>
      <div class="skirmish">
        <div class="sk-opts">
          <div class="opts"><span class="lbl">Against</span>
            <button data-e="any" class="sel">Either</button>${ALL_FACTIONS.map((f) => `<button data-e="${f}">${FACTIONS[f].short}</button>`).join('')}
          </div>
          <div class="opts"><span class="lbl">Difficulty</span>
            <button data-d="easy">Easy</button><button data-d="normal" class="sel">Normal</button><button data-d="hard">Hard</button>
          </div>
        </div>
        <button class="go">Begin<br/>Skirmish</button>
      </div>
      <div class="menu-actions">
        <button class="mp">Multiplayer</button>
        <button class="tutorial-btn${localStorage.getItem('crown.tutorial') ? '' : ' fresh'}" title="A short guided first game">Tutorial</button>
        <button class="watch" title="Two AIs fight it out, with these peoples and this difficulty">Watch a Battle</button>
        <button class="codex-btn" title="Every people, unit, building and spell, and the lore of the Vale">Codex</button>
        <button class="settings-btn">Settings</button>
        <button class="about-btn" title="Credits and build">About</button>
      </div>
      <div class="mp-panel hidden">
        <button class="mp-new">Create a Game</button>
        <span>or join</span><input class="mp-code" maxlength="12" placeholder="CODE" spellcheck="false"/><button class="mp-join">Join</button>
      </div>
    </div>
    <div class="build-tag">${buildTag}</div>
    <div class="foot">The Sundered Vale · 1 versus 1 · Gold, aether &amp; villages · Press F1 in game for the field manual</div>`;
  document.body.appendChild(el);
  // key art: each faction's seat of power with its champion, drawn from the game's own sprites
  void Promise.all([import('./pixel/sprites'), import('./pixel/palette')]).then(([sp, pal]) => {
    // same colour grade as the game view, so team cyan reads as Crown blue
    const graded = (c: HTMLCanvasElement) => {
      const ctx = c.getContext('2d')!;
      const d = ctx.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) {
        if (!d.data[i + 3]) continue;
        const [r, g, b] = pal.grade(d.data[i], d.data[i + 1], d.data[i + 2]);
        d.data[i] = r;
        d.data[i + 1] = g;
        d.data[i + 2] = b;
      }
      ctx.putImageData(d, 0, 0);
      return c;
    };
    const put = (side: string, f: Faction, team: number, hall: string, champ: string) => {
      const host = el.querySelector(`.keyart .${side}`)!;
      const b = graded(sp.portraitCanvas('building', hall, f, team));
      const u = graded(sp.portraitCanvas('unit', champ, f, team));
      b.className = 'ka-hall';
      u.className = 'ka-champ';
      host.append(b, u);
    };
    put('crown', 'crown', 0, 'castle', 'cavalry');
    put('horn', 'horn', 1, 'castle', 'cavalry');
  });

  el.querySelectorAll<HTMLElement>('.fcard').forEach((c) => {
    c.onclick = () => {
      faction = c.dataset.f as Faction;
      el.querySelectorAll('.fcard').forEach((x) => x.classList.toggle('on', x === c));
    };
  });
  el.querySelectorAll<HTMLButtonElement>('[data-e]').forEach((b) => {
    b.onclick = () => {
      foe = b.dataset.e as Faction | 'any';
      el.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('sel', x === b));
    };
  });
  el.querySelectorAll<HTMLButtonElement>('[data-d]').forEach((b) => {
    b.onclick = () => {
      diff = b.dataset.d as GameOptions['difficulty'];
      el.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('sel', x === b));
    };
  });
  const go = (spectate: boolean) => {
    const others = ALL_FACTIONS.filter((f) => f !== faction);
    const enemy: Faction = foe !== 'any' ? foe : others[Math.floor(Math.random() * others.length)];
    void show({ to: 'play', opts: { faction, enemyFaction: enemy, difficulty: diff, spectate } });
  };
  el.querySelector<HTMLButtonElement>('.go')!.onclick = () => go(false);
  el.querySelector<HTMLButtonElement>('.watch')!.onclick = () => go(true);
  el.querySelector<HTMLButtonElement>('.mp')!.onclick = () => el.querySelector('.mp-panel')!.classList.toggle('hidden');
  const toRoom = (code: string) => {
    localStorage.setItem('crown.faction', faction);
    void show({ to: 'room', code });
  };
  el.querySelector<HTMLButtonElement>('.mp-new')!.onclick = () => toRoom(newRoomCode());
  const codeIn = el.querySelector<HTMLInputElement>('.mp-code')!;
  const join = () => {
    const c = codeIn.value.trim().toUpperCase();
    if (ROOM_RE.test(c)) toRoom(c);
    else codeIn.classList.add('bad');
  };
  el.querySelector<HTMLButtonElement>('.mp-join')!.onclick = join;
  codeIn.onkeydown = (e) => e.key === 'Enter' && join();
  el.querySelector<HTMLButtonElement>('.settings-btn')!.onclick = () => openSettings();
  // the codex and About keep the URL hash on what's open, so a link reopens them (#codex/units/crown/cavalry, #about)
  const codex = (link = '') => void import('./ui/codex').then((m) => m.openCodex(m.parseCodexLink(link), { permalink: true, faction }));
  const about = () => void import('./ui/about').then((m) => m.openAbout({ permalink: true }));
  el.querySelector<HTMLButtonElement>('.codex-btn')!.onclick = () => codex();
  el.querySelector<HTMLButtonElement>('.about-btn')!.onclick = about;
  if (location.hash.startsWith('#codex')) codex(location.hash.slice(7));
  else if (location.hash === '#about') about();
  el.querySelector<HTMLButtonElement>('.tutorial-btn')!.onclick = () => {
    // the guide is written for the Lionguard and the Tuskborn: the other peoples learn it as the Lionguard
    const f: Faction = faction === 'horn' ? 'horn' : 'crown';
    void show({ to: 'play', opts: { faction: f, enemyFaction: f === 'crown' ? 'horn' : 'crown', difficulty: 'easy', spectate: false, tutorial: true } });
  };
  return () => {
    game.dispose();
    el.remove();
  };
}

const ready = import('./pixel/mw').then((m) => m.loadMW()).then(() => import('./ui/icons')).then((i) => i.bakeGlyphs());
if (params.has('sim')) {
  ready.then(() => import('./sim')).then((m) => m.runSim(app, params));
} else if (params.has('room')) {
  const code = params.get('room')!.toUpperCase();
  void show(ROOM_RE.test(code) ? { to: 'room', code } : { to: 'title' });
} else if (params.has('determinism')) {
  ready.then(() => import('./determinism')).then((m) => m.runDeterminism(app, params));
} else if (params.has('gallery')) {
  ready.then(() => import('./pixel/preview')).then((m) => m.pixelPreview(app));
} else if (params.has('play')) {
  const f = (params.get('f') as Faction) ?? 'crown';
  const e = (params.get('e') as Faction) ?? (f === 'crown' ? 'horn' : 'crown');
  const d = (params.get('d') as GameOptions['difficulty']) ?? 'normal';
  void show(ALL_FACTIONS.includes(f) && ALL_FACTIONS.includes(e) ? { to: 'play', opts: { faction: f, enemyFaction: e, difficulty: d, spectate: params.has('spectate'), tutorial: params.has('tutorial') } } : { to: 'title' });
} else {
  void show({ to: 'title' });
}
