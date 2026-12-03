/**
 * Watching a replay: the recorded game re-run from its seed, with play and pause, 1× to 8×, seeking,
 * and a choice of whose sight to watch through. The viewer drives the game as a lockstep match's
 * session would (`Game.lockstep`), so the HUD and the war table work as they do in play; any command
 * they give is dropped.
 */
import { Game, type Lockstep } from '../core/Game';
import { TEMPO } from '../core/tempo';
import type { Team } from '../core/defs';
import { TEAM_CSS } from '../pixel/palette';
import { layersOpen } from '../ui/layer';
import { shell } from '../shell';
import { clock, FPS, type Playback } from './log';
import type { Stored } from './store';
import { drawTimeline, observerPanel } from './observer';
import { sideShort } from '../ui/sideName';

const SPEEDS = [1, 2, 4, 8];

class Driver implements Lockstep {
  speed = 1;
  paused = false;
  /** Seeking: the viewer steps the game itself. */
  busy = false;
  private owed = 0;
  constructor(
    private g: Game,
    private pb: Playback,
    private end: number,
    private onEnd: () => void,
  ) {}

  update(dt: number) {
    const g = this.g;
    if (this.paused || this.busy || layersOpen() || g.frameNo >= this.end) return;
    // 1× is Normal, the tempo online matches are played at
    this.owed += dt * this.speed * TEMPO;
    const t0 = performance.now();
    while (this.owed >= Game.STEP && g.frameNo < this.end) {
      this.owed -= Game.STEP;
      this.pb.stepTo(g.frameNo + 1);
      // a slow machine at 8× falls behind rather than freezing the page
      if (performance.now() - t0 > 30) {
        this.owed = 0;
        break;
      }
    }
    if (g.frameNo >= this.end) this.onEnd();
  }

  send() {}
}

/** Put the viewer on a replay game that `pb` has brought to its starting frame. `reopen` rebuilds the replay at an earlier frame. */
export function mountViewer(g: Game, pb: Playback, rec: Stored, reopen: (frame: number) => void): () => void {
  const end = rec.frames;
  const el = document.createElement('div');
  el.className = 'replay-bar';
  // whose sight: all, then each side, cycled on one button in the War Council's ‹ › style (a click
  // steps on, a right-click back) instead of the browser's own dropdown
  const views: { v: Team | null; name: string; color: string }[] = [{ v: null, name: 'All sight', color: '' }, ...g.players.map((p) => ({ v: p.team, name: `${sideShort(g, p)}'s sight`, color: TEAM_CSS[p.team] }))];
  el.innerHTML = `
    <button class="rp-play" title="Play or pause">❚❚</button>
    <span class="rp-speeds">${SPEEDS.map((s) => `<button data-s="${s}"${s === 1 ? ' class="sel"' : ''}>${s}×</button>`).join('')}</span>
    <span class="rp-tl" title="Every side's army over the match: click or drag to seek"><canvas></canvas><input class="rp-seek" type="range" min="0" max="${end}" step="${FPS}" value="${g.frameNo}" aria-label="Seek"/></span>
    <span class="rp-time"></span>
    <button class="rp-view" title="Whose sight to watch through: click for the next, right-click for the one before"><i>‹</i><span></span><i>›</i></button>
    <span class="rp-note"></span>
    <button class="rp-leave">Leave</button>`;
  const obs = observerPanel(g);
  document.body.append(el, obs.el);
  document.querySelector('.hud')?.classList.add('spectate', 'replaying');
  const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const play = $('.rp-play'),
    seek = $<HTMLInputElement>('.rp-seek'),
    time = $('.rp-time'),
    note = $('.rp-note'),
    view = $<HTMLButtonElement>('.rp-view'),
    graph = $<HTMLCanvasElement>('.rp-tl canvas');

  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    setPaused(true);
    // the whole point of a command-log replay: the same commands from the same seed give the same game
    const same = g.stateHash() === rec.hash;
    note.textContent = same ? 'Ended as recorded' : 'Played out differently from the recording';
    note.className = `rp-note ${same ? 'ok' : 'bad'}`;
    console.log('replay end', JSON.stringify({ frames: g.frameNo, hash: g.stateHash(), recorded: rec.hash, same }));
    Object.assign(window, { replayResult: { same, hash: g.stateHash(), recorded: rec.hash, frames: g.frameNo } });
  };
  const driver = new Driver(g, pb, end, finish);
  g.lockstep = driver;
  // the HUD's end-of-battle tally belongs to the match, not to a replay of it
  const hud = g.hud;
  g.hud = hud && { message: (t, k) => hud.message(t, k), update: (dt) => hud.update(dt), showEnd: () => {} };

  const setPaused = (p: boolean) => {
    driver.paused = p;
    play.textContent = p ? '▶' : '❚❚';
  };
  play.onclick = () => (ended ? reopen(0) : setPaused(!driver.paused));
  el.querySelectorAll<HTMLButtonElement>('[data-s]').forEach((b) => {
    b.onclick = () => {
      driver.speed = Number(b.dataset.s);
      el.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('sel', x === b));
    };
  });
  let viewAt = 0;
  const showView = (i: number) => {
    viewAt = (i + views.length) % views.length;
    const v = views[viewAt];
    g.setView(v.v);
    view.dataset.view = v.v === null ? 'all' : String(v.v);
    view.querySelector('span')!.textContent = v.name;
    view.style.color = v.color;
  };
  showView(0);
  view.onclick = () => showView(viewAt + 1);
  view.oncontextmenu = (e) => {
    e.preventDefault();
    showView(viewAt - 1);
  };
  $('.rp-leave').onclick = () => shell.toTitle();

  let dragging = false;
  seek.oninput = () => {
    dragging = true;
    time.textContent = `${clock(Number(seek.value))} / ${clock(end)}`;
    drawTimeline(graph, rec, Number(seek.value));
  };
  // one catch-up at a time: a seek made while one runs retargets it (two at once stepped the game twice over,
  // and the later one put back the silenced effects and sound the earlier had saved, for good)
  let target = -1,
    seeking = false;
  seek.onchange = async () => {
    dragging = false;
    target = Math.min(end, Number(seek.value));
    if (seeking) return;
    seeking = true;
    try {
      while (g.frameNo !== target) {
        if (target < g.frameNo) return reopen(target);
        // forward: run on from here, without drawing (and give up on this target if a newer one comes)
        driver.busy = true;
        el.classList.add('seeking');
        const to = target;
        const ok = await pb.catchUp(to, (f) => (time.textContent = `${clock(f)} / ${clock(end)}`), () => target !== to);
        if (!ok && g.life.signal.aborted) return;
      }
      driver.busy = false;
      el.classList.remove('seeking');
      // the next frame paints all the ground in view (the seek ran on without drawing, and its yards and paths landed)
      g.view?.terrain.rush();
      if (g.frameNo >= end) finish();
    } finally {
      seeking = false;
    }
  };

  // a finger scrubs the timeline itself: the hidden range's thumb is too small to find (style.css lets touches through it)
  const tl = $('.rp-tl');
  tl.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !e.isPrimary) return;
    e.preventDefault();
    const at = (ev: PointerEvent) => {
      const r = tl.getBoundingClientRect();
      seek.value = String(Math.round(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * end));
      seek.dispatchEvent(new Event('input'));
    };
    at(e);
    const life = new AbortController();
    tl.addEventListener('pointermove', at, { signal: life.signal });
    const done = () => {
      life.abort();
      seek.dispatchEvent(new Event('change'));
    };
    tl.addEventListener('pointerup', done, { signal: life.signal });
    tl.addEventListener('pointercancel', done, { signal: life.signal });
  });

  const tick = setInterval(() => {
    obs.update();
    if (dragging) return;
    drawTimeline(graph, rec, g.frameNo);
    if (driver.busy) return;
    seek.value = String(g.frameNo);
    time.textContent = `${clock(g.frameNo)} / ${clock(end)}`;
    if (ended) play.textContent = '↺';
  }, 250);
  g.life.signal.addEventListener('abort', () => clearInterval(tick));
  obs.update();
  drawTimeline(graph, rec, g.frameNo);
  return () => {
    clearInterval(tick);
    el.remove();
    obs.el.remove();
  };
}
