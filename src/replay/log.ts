/**
 * A recorded game: its options (seed included) and every command with the frame it was applied on.
 * A game is a pure function of those (docs/MULTIPLAYER.md), so this one record serves as a replay and
 * as a single-player save: playing it back re-runs the sim from the seed, applying each command at its
 * frame, the way `src/determinism.ts` replays its log.
 */
import { Game, type GameOptions } from '../core/Game';
import type { Stamped } from '../core/Commands';
import { FACTIONS } from '../core/defs';
import { buildTag } from '../build';
import { put } from './store';

export interface Recording {
  v: 1;
  /** The build that recorded it: a different build may simulate differently, so playback warns. */
  build: string;
  opts: GameOptions;
  log: Stamped[];
  /** The frame it was taken at, and the state hash there (every command up to and including it applied). */
  frames: number;
  hash: number;
  /** How the recording side's game stood when it was taken (`unfinished`: left before the end). */
  result: 'won' | 'lost' | 'unfinished';
  /** Wall-clock time it was taken (ms since the epoch). */
  at: number;
  /** The match's army and income per side (src/core/Timeline.ts samples), for the viewer's timeline. */
  timeline?: { t: number[]; army: number[][]; income: number[][] };
}

/** The options that decide the sim, and nothing of this machine's (headless, a replay's own flag). */
function simOpts(g: Game): GameOptions {
  const o = g.opts;
  const out: GameOptions = { faction: o.faction, enemyFaction: o.enemyFaction, difficulty: o.difficulty, spectate: o.spectate, seed: g.seed };
  if (o.difficulty0) out.difficulty0 = o.difficulty0;
  if (o.localTeam) out.localTeam = o.localTeam;
  if (o.online) out.online = true;
  if (o.sides) out.sides = [...o.sides];
  if (o.layout !== undefined) out.layout = o.layout;
  if (o.map) out.map = o.map;
  if (o.alliances) out.alliances = [...o.alliances];
  if (o.ai) out.ai = [...o.ai];
  if (o.purse && o.purse !== 'default') out.purse = o.purse;
  return out;
}

/**
 * Record this game, and keep it as a replay when it's over or left after its first minute. Call
 * `update` every frame and `finish` on leaving.
 */
export function keepReplay(g: Game) {
  g.commandLog ??= [];
  let kept = false;
  const keep = () => {
    if (kept || g.frameNo < FPS * 60) return;
    const r = snapshot(g);
    if (!r) return;
    kept = true;
    put(r).catch((e) => console.warn('replay not kept', e));
  };
  return {
    update: () => (g.state === 'won' || g.state === 'lost') && keep(),
    finish: keep,
  };
}

/** The game as it stands now, or null when it isn't being recorded. */
export function snapshot(g: Game): Recording | null {
  if (!g.commandLog) return null;
  return {
    v: 1,
    build: buildTag,
    opts: simOpts(g),
    log: g.commandLog.map((s) => ({ f: s.f, t: s.t, c: s.c })),
    frames: g.frameNo,
    hash: g.stateHash(),
    result: g.state === 'won' ? 'won' : g.state === 'lost' ? 'lost' : 'unfinished',
    at: Date.now(),
    timeline: { t: g.timeline.t.slice(), army: g.timeline.v.army.map((r) => r.slice()), income: g.timeline.v.income.map((r) => r.slice()) },
  };
}

/** "Lionguard vs Tuskborn", or every people in a bigger match. */
export function matchName(o: GameOptions) {
  const sides = o.sides ?? [o.faction, o.enemyFaction];
  return sides.map((f) => FACTIONS[f].short).join(' vs ');
}

/** A game is stepped by `Game.STEP`. */
export const FPS = Math.round(1 / Game.STEP);

/** Game time as m:ss. */
export const clock = (frames: number) => {
  const s = Math.floor(frames / FPS);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Plays a log into a game: every command up to the game's frame applied, in the order recorded. */
export class Playback {
  private i = 0;
  constructor(
    readonly g: Game,
    readonly log: Stamped[],
  ) {}

  private applyDue() {
    const { g, log } = this;
    while (this.i < log.length && log[this.i].f <= g.frameNo) {
      const s = log[this.i++];
      g.apply(s.t, s.c);
    }
  }

  /** Step to `frame` (never back), applying commands as their frames come. */
  stepTo(frame: number) {
    this.applyDue();
    while (this.g.frameNo < frame) {
      this.g.step();
      this.applyDue();
    }
  }

  /**
   * Step to `frame` as fast as the game allows, without drawing, sound or effects, yielding to the
   * page every so often. Resolves false if `stop` says to give up.
   */
  async catchUp(frame: number, progress: (f: number) => void, stop: () => boolean = () => false): Promise<boolean> {
    const loud = quiet(this.g);
    try {
      while (this.g.frameNo < frame) {
        const t0 = performance.now();
        while (this.g.frameNo < frame && performance.now() - t0 < 40) this.stepTo(Math.min(frame, this.g.frameNo + 30));
        progress(this.g.frameNo);
        await new Promise((r) => setTimeout(r, 0));
        if (stop() || this.g.life.signal.aborted) return false;
      }
      this.stepTo(frame);
      return true;
    } finally {
      loud();
    }
  }
}

/**
 * Show nothing while catching up: no effects and no sound, as a headless game (the outbox records
 * only the terrain's calls). The terrain stays live, so the trees felled on the way stay felled. Returns
 * the undo. Only presentation changes, so the sim runs exactly as it would drawn.
 */
export function quiet(g: Game) {
  const on = g.outbox.on,
    headless = g.opts.headless,
    sound = g.view?.sound,
    muted = sound?.muted ?? false;
  g.outbox.on = false;
  // (Game's presenter 2: off with the rest, a seek left the trees felled on the way standing and new yards unworn)
  g.outbox.keep = 2;
  g.opts.headless = true;
  if (sound) sound.muted = true;
  return () => {
    g.outbox.on = on;
    g.outbox.keep = -1;
    g.opts.headless = headless;
    if (sound) sound.muted = muted;
  };
}
