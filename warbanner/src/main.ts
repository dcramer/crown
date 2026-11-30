import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/800.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './style.css';
import { Game, type GameOptions } from './core/Game';
import { HUD } from './ui/HUD';
import { Input } from './ui/Input';
import { portrait } from './ui/icons';
import { FACTIONS, type Faction } from './core/defs';

const app = document.getElementById('app')!;
const params = new URLSearchParams(location.search);

function startGame(opts: GameOptions) {
  const game = new Game(app, opts);
  const input = new Input(game);
  const hud = new HUD(game, input);
  game.hud = hud;
  game.run();
  const unlock = () => {
    game.sound.init();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  Object.assign(window, { game, input, hud });
  return game;
}

function menu() {
  // living backdrop: the AIs fight it out behind the title
  const game = new Game(app, { faction: 'crown', enemyFaction: 'horn', difficulty: 'normal', spectate: true });
  game.rig.zoom = 70;
  let t = 0;
  game.run((dt) => {
    t += dt;
    game.rig.lookAt(96 + Math.sin(t * 0.03) * 60, 96 + Math.cos(t * 0.021) * 55);
  });
  game.simulate(60);
  const el = document.createElement('div');
  el.className = 'title';
  let faction: Faction = 'crown';
  let diff: GameOptions['difficulty'] = 'normal';
  const card = (f: Faction, blurb: string) =>
    `<div class="fcard${f === faction ? ' on' : ''}" data-f="${f}"><img src="${portrait('building', f === 'crown' ? 'castle' : 'hall', f, f === 'crown' ? 0 : 1)}"/><div><h3>${FACTIONS[f].name}</h3><p>${blurb}</p></div></div>`;
  el.innerHTML = `
    <div class="logo"></div>
    <div class="tagline">Crown &amp; Horn</div>
    <div class="menu-panel">
      <div class="factions">
        ${card('crown', 'Knights, longbowmen and arcane magi beneath the banners of Valmire.')}
        ${card('horn', 'Horned marauders, tusk riders and hexers who answer only to the war drum.')}
      </div>
      <div class="opts">Difficulty
        <button data-d="easy">Easy</button><button data-d="normal" class="sel">Normal</button><button data-d="hard">Hard</button>
      </div>
      <div class="menu-actions">
        <button class="go">Begin Skirmish</button>
        <button class="watch">Watch the AI Battle</button>
      </div>
    </div>
    <div class="foot">One map · 1 versus 1 · Gold, lumber &amp; oil · Press F1 in game for the field manual</div>`;
  document.body.appendChild(el);
  void import('./ui/pixelFont').then((m) => {
    const logo = m.pixelLogo('Warbanner', 13);
    el.querySelector('.logo')!.innerHTML = `<img src="${logo.url}" width="${logo.w}" height="${logo.h}" alt="Warbanner"/>`;
    const tag = m.pixelText('Crown & Horn', '#f4e6c0', 4);
    el.querySelector('.tagline')!.innerHTML = `<img src="${tag.url}" width="${tag.w}" height="${tag.h}" alt="Crown and Horn"/>`;
    m.pixelizeHud(el);
  });
  el.querySelectorAll<HTMLElement>('.fcard').forEach((c) => {
    c.onclick = () => {
      faction = c.dataset.f as Faction;
      el.querySelectorAll('.fcard').forEach((x) => x.classList.toggle('on', x === c));
    };
  });
  el.querySelectorAll<HTMLButtonElement>('[data-d]').forEach((b) => {
    b.onclick = () => {
      diff = b.dataset.d as GameOptions['difficulty'];
      el.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('sel', x === b));
    };
  });
  const go = (spectate: boolean) => {
    const enemy: Faction = faction === 'crown' ? 'horn' : 'crown';
    location.search = `?play=1&f=${faction}&e=${spectate ? 'horn' : enemy}&d=${diff}${spectate ? '&spectate=1' : ''}`;
  };
  el.querySelector<HTMLButtonElement>('.go')!.onclick = () => go(false);
  el.querySelector<HTMLButtonElement>('.watch')!.onclick = () => go(true);
}

const ready = import('./pixel/mw').then((m) => m.loadMW()).then(() => import('./ui/icons')).then((i) => i.bakeGlyphs());
if (params.has('gallery')) {
  ready.then(() => import('./pixel/preview')).then((m) => m.pixelPreview(app));
} else if (params.has('play')) {
  const f = (params.get('f') as Faction) ?? 'crown';
  const e = (params.get('e') as Faction) ?? (f === 'crown' ? 'horn' : 'crown');
  ready.then(() => startGame({ faction: f, enemyFaction: e, difficulty: (params.get('d') as GameOptions['difficulty']) ?? 'normal', spectate: params.has('spectate') }));
} else {
  ready.then(menu);
}
