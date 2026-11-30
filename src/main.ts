import '@fontsource/orbitron/600.css';
import '@fontsource/orbitron/800.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/700.css';
import './style.css';
import { Game } from './core/Game';
import { HUD } from './ui/HUD';
import { Input } from './ui/Input';
import { renderIcons } from './ui/icons';

const app = document.getElementById('app')!;
const game = new Game(app);
const input = new Input(game);
const icons = renderIcons();
const hud = new HUD(game, input, icons);
game.hud = hud;
game.run();

const title = document.createElement('div');
title.className = 'title-screen';
title.innerHTML = `
  <div class="title-inner">
    <div class="title-kicker">A real-time strategy skirmish</div>
    <h1 class="logo">SHARD<span>FALL</span></h1>
    <p class="title-sub">The Lumenite fields are the last power source on the continent.<br/>The Crimson Ascendancy wants them. Hold the line, Commander.</p>
    <button class="btn deploy">Deploy</button>
    <div class="title-hints">
      <span><b>Left</b> select</span><span><b>Right</b> command</span><span><b>WASD</b> pan</span><span><b>Wheel</b> zoom</span><span><b>F1</b> controls</span>
    </div>
  </div>`;
document.body.appendChild(title);
title.querySelector<HTMLButtonElement>('.deploy')!.onclick = () => {
  title.classList.add('leaving');
  setTimeout(() => title.remove(), 900);
  hud.show();
  game.start();
};

// expose for debugging in the console
Object.assign(window, { game, input });
