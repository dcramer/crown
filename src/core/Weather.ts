/**
 * The sky over the Vale: the day–night cycle (sight shrinks at night) and ley storms (every 6–8
 * minutes, announced a minute ahead, a minute of wild magic: wells pay double, spells cost half,
 * towers' aim wavers). The sim state here is deterministic; the sky as drawn (the night grade, lightning, torchlight) is render/Sky.ts.
 */
import type { Game } from './Game';
import { srand } from './rng';

export type Phase = 'day' | 'dusk' | 'night' | 'dawn';

/** Six minutes of light, dusk, three minutes of night, dawn (10.5 minutes in all). */
export const DAY = { day: 360, dusk: 45, night: 180, dawn: 45 };
const CYCLE = DAY.day + DAY.dusk + DAY.night + DAY.dawn;

/** Seconds into the current day at game time `t`. */
export const dayPos = (t: number) => t % CYCLE;

export function phaseAt(t: number): Phase {
  const p = dayPos(t);
  return p < DAY.day ? 'day' : p < DAY.day + DAY.dusk ? 'dusk' : p < DAY.day + DAY.dusk + DAY.night ? 'night' : 'dawn';
}

/** Daylight 0 (deep night) … 1 (full day). */
function daylightAt(t: number) {
  const p = dayPos(t);
  if (p < DAY.day) return 1;
  if (p < DAY.day + DAY.dusk) return 1 - (p - DAY.day) / DAY.dusk;
  if (p < DAY.day + DAY.dusk + DAY.night) return 0;
  return (p - DAY.day - DAY.dusk - DAY.night) / DAY.dawn;
}

export class Weather {
  light = 1;
  storm: 'calm' | 'gathering' | 'raging' = 'calm';
  private stormT: number;
  private nightSaid = false;

  /** Built right after the sim is seeded: the first storm's timing is the stream's first draw. */
  constructor(private g: Game) {
    this.stormT = 420 + srand() * 120;
  }

  get phase(): Phase {
    return phaseAt(this.g.time);
  }
  /** At night units see (and notice foes) at 60% of their range. */
  get sightMul() {
    return 0.6 + 0.4 * this.light;
  }
  manaCost(base: number) {
    return this.storm === 'raging' ? Math.ceil(base / 2) : base;
  }

  tick(dt: number) {
    const g = this.g;
    this.light = daylightAt(g.time);
    const night = this.light < 0.5;
    if (night !== this.nightSaid) {
      this.nightSaid = night;
      // the night is the Night Elms' alone: they keep their sight, and meld into the shade
      const elms = g.players[g.localTeam]?.faction === 'wild';
      const said = night ? (elms ? 'Night falls: the dark is ours. Stand still to meld into the shade' : 'Night falls: sight is short until dawn') : elms ? 'Dawn breaks: the shade lifts' : 'Dawn breaks: sight returns';
      if (!g.opts.spectate) g.notify(g.localTeam, said, 'info');
    }
    this.stormT -= dt;
    if (this.stormT > 0) return;
    if (this.storm === 'calm') {
      this.storm = 'gathering';
      this.stormT = 60;
      for (const t of g.teams()) g.notify(t, 'A ley storm gathers: in a minute, wells pay double, spells cost half and towers shoot wild', 'info');
    } else if (this.storm === 'gathering') {
      this.storm = 'raging';
      this.stormT = 60;
      for (const t of g.teams()) g.notify(t, 'The ley storm breaks: towers shoot wild', 'warn');
      g.sound.play('thunder');
    } else {
      this.storm = 'calm';
      this.stormT = 360 + srand() * 120;
      for (const t of g.teams()) g.notify(t, 'The ley storm passes', 'info');
    }
  }

  /** Councillor Ashlar opens the valves: a calm sky gathers a storm that breaks in `s` seconds. */
  hasten(s: number) {
    if (this.storm !== 'calm') return false;
    this.storm = 'gathering';
    this.stormT = s;
    for (const t of this.g.teams()) this.g.notify(t, `The Council calls the storm: a ley storm breaks in ${s} seconds`, 'warn');
    return true;
  }
}
