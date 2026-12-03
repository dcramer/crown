/**
 * One-time tips: a card at the right of the screen the first time something happens in a game (a
 * village in sight, nightfall, a raid on the works, running out of supply). Each shows once, ever:
 * the ones seen are kept in localStorage. They are the game's onboarding.
 */
import type { Game } from '../core/Game';
import { BUILDINGS, BUILDING_NAMES, buildingDef, type Faction } from '../core/defs';
import { Building } from '../entities/Building';

const TIPS_KEY = 'crown.tips';
/** Small numbers in words, for the cards' prose; the numbers themselves come from defs. */
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const say = (n = 0) => WORDS[n] ?? String(n);
const VILLAGE_SUPPLY = say(BUILDINGS.village.food);
/** A tip stays at least this long to be read, and goes by itself after the longer (one sat up for minutes). */
const TIP_MIN = 10;
const TIP_MAX = 30;

function store(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode: tips seen are simply not remembered */
  }
}

/** Our own frame loop (`game.run` would start a second simulation loop). Returns a stop function. */
function everyFrame(fn: (dt: number) => void) {
  let last = performance.now();
  let id = 0;
  const loop = (now: number) => {
    id = requestAnimationFrame(loop);
    fn(Math.min(0.1, (now - last) / 1000));
    last = now;
  };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
}

/** A card in the shell-dialog look, docked at the bottom left over the minimap's wing, off the field's middle. */
function makeCard(cls: string) {
  const el = document.createElement('div');
  el.className = `modal shell-modal tut-dock ${cls}`;
  el.innerHTML = '<div class="panel"></div>';
  // inside the HUD, so its text goes to the pixel font like every other in-game panel
  (document.querySelector('.hud') ?? document.body).appendChild(el);
  return { el, panel: el.querySelector<HTMLDivElement>('.panel')! };
}

interface Tip {
  id: string;
  title: string;
  text: (f: Faction) => string;
  /** The spot it's about, if the moment has come; `true` for a tip with no spot. */
  check: () => { x: number; z: number } | true | null;
}

export class Tips {
  private seen: Set<string>;
  private tips: Tip[];
  private card: ReturnType<typeof makeCard> | null = null;
  /** The tip on the card and its seconds up: it retires once its moment has passed (a house built), or at the latest after TIP_MAX. */
  private up: { tip: Tip; age: number } | null = null;
  private t = 0;
  private stopLoop: () => void = () => {};
  /** Tips that fired while another was up wait their turn. */
  private queue: { tip: Tip; at: { x: number; z: number } | null }[] = [];

  constructor(private game: Game) {
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(TIPS_KEY) ?? '[]');
    } catch {
      saved = [];
    }
    this.seen = new Set(saved);
    const me = () => game.players[game.localTeam];
    this.tips = [
      {
        id: 'village',
        title: 'A Village',
        text: (f) =>
          f === 'wild'
            ? 'The Night Elms never claim a village. Stand soldiers beside one your foe holds, with none of theirs there, and it goes free: it pays nobody.'
            : `Stand soldiers beside a village to claim it. It adds ${VILLAGE_SUPPLY} supply and sends tribute wagons of gold to your hall, and your foe can take it back the same way.`,
        check: () => {
          for (const e of game.entities) if (e instanceof Building && e.key === 'village' && !e.dead && e.team !== game.localTeam && game.fog.isVisible(e.cx, e.cz)) return { x: e.cx, z: e.cz };
          return null;
        },
      },
      {
        id: 'night',
        title: 'Night Falls',
        text: (f) =>
          f === 'wild'
            ? `The night is yours. Until dawn your foes see less, and yours see as far as by day. One that stands still a moment is hidden anywhere until it moves or strikes, and your ${BUILDING_NAMES[f].farm}s fill twice as fast.`
            : 'Until dawn your soldiers see less and the fog closes in. Buildings keep their torches lit. Night is when raiders come for your works.',
        check: () => (game.phase === 'night' ? true : null),
      },
      {
        id: 'raid',
        title: 'Your Works Is Raided',
        text: () => 'Works and wells are what raiders come for. Guard them with soldiers or a tower. A razed works leaves its vein behind to be raised again.',
        check: () => {
          for (const b of me().buildings)
            if ((b.key === 'mineworks' || b.key === 'leywell') && !b.dead && b.lastAttacker && b.lastAttacker.team !== game.localTeam && game.time - b.lastHitTime < 3) return { x: b.cx, z: b.cz };
          return null;
        },
      },
      {
        id: 'food',
        title: 'Out of Supply',
        text: (f) => `Training has stopped: every soldier takes one supply. Build a ${BUILDING_NAMES[f].farm} (${say(buildingDef(f, 'farm').food)} supply)${f === 'wild' ? '' : ` or claim a village (${VILLAGE_SUPPLY})`}.`,
        check: () => {
          const p = me();
          for (const b of p.buildings) {
            const q = b.queue[0];
            if (!b.dead && q && q.kind === 'unit' && !q.started && p.foodUsed + 1 > p.foodCap) return true;
          }
          return null;
        },
      },
    ];
    this.stopLoop = everyFrame((dt) => this.update(dt));
    game.life.signal.addEventListener('abort', () => {
      this.stopLoop();
      this.card?.el.remove();
      this.card = null;
    });
    Object.assign(window, { tips: this });
  }

  private save() {
    store(TIPS_KEY, JSON.stringify([...this.seen]));
  }

  update(dt: number) {
    if (this.game.state !== 'playing') return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    if (this.up) {
      this.up.age += 0.5;
      if (this.up.age >= TIP_MAX || (this.up.age >= TIP_MIN && !this.up.tip.check())) this.close();
    }
    for (const tip of this.tips) {
      if (this.seen.has(tip.id)) continue;
      const hit = tip.check();
      if (!hit) continue;
      // shown once, even if the page closes before it is dismissed
      this.seen.add(tip.id);
      this.save();
      this.queue.push({ tip, at: hit === true ? null : hit });
    }
    if (!this.card && this.queue.length) this.show(this.queue.shift()!);
    // every tip has had its moment: nothing left to watch for
    if (!this.card && !this.queue.length && this.tips.every((t) => this.seen.has(t.id))) this.stopLoop();
  }

  private show({ tip, at }: { tip: Tip; at: { x: number; z: number } | null }) {
    const g = this.game;
    const card = makeCard('tut-tip');
    this.card = card;
    this.up = { tip, age: 0 };
    card.panel.innerHTML = `<div class="tut-head"><span class="tut-count">Tip</span></div><h2>${tip.title}</h2><p>${tip.text(g.players[g.localTeam].faction)}</p>
      <div class="tut-actions">${at ? '<button class="tut-show">Show me</button>' : ''}<button class="tut-ok primary">Got it</button><button class="tut-off back" title="Turn off all tips">No more tips</button></div>`;
    const close = () => this.close();
    card.panel.querySelector<HTMLButtonElement>('.tut-ok')!.onclick = close;
    card.panel.querySelector<HTMLButtonElement>('.tut-off')!.onclick = () => {
      for (const t of this.tips) this.seen.add(t.id);
      this.queue.length = 0;
      this.save();
      close();
    };
    const show = card.panel.querySelector<HTMLButtonElement>('.tut-show');
    if (show && at) show.onclick = () => g.rig.jumpTo(at.x, at.z);
    g.sound.play('uiSelect');
  }

  private close() {
    this.card?.el.remove();
    this.card = null;
    this.up = null;
  }

  /** For tests: the tips seen so far. */
  get shown() {
    return [...this.seen];
  }
}

export function startTips(game: Game) {
  if (game.opts.spectate) return null;
  return new Tips(game);
}

