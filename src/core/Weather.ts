/**
 * The sky over the Vale: the day–night cycle (sight shrinks at night) and ley storms (every 6–8
 * minutes, announced a minute ahead, a minute of wild magic: wells pay double, spells cost half,
 * towers' aim wavers). The sim state here is deterministic; the lightning is presentation only.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { N, TILE } from '../world/GameMap';
import { srand } from './rng';
import { dhypot } from './dmath';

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
export function daylightAt(t: number) {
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
  // presentation
  private stormVis = 0;
  private flash = 0;
  private boltT = 0;
  private lightT = 0;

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
      if (!g.opts.spectate) g.notify(g.localTeam, night ? 'Night falls: sight is short until dawn' : 'Dawn breaks: sight returns', 'info');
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

  /** Presentation only: the night grade, the storm's cast easing in and out, lightning near the camera. */
  frame(dt: number) {
    const g = this.g;
    g.renderer.setNight(1 - this.light);
    if (this.light < 1 && (this.lightT -= dt) <= 0) {
      this.lightT = 0.5;
      this.paintLights();
    }
    const want = this.storm === 'raging' ? 1 : this.storm === 'gathering' ? 0.35 : 0;
    this.stormVis += (want - this.stormVis) * Math.min(1, dt * 0.8);
    this.flash = Math.max(0, this.flash - dt * 4);
    if (this.storm === 'raging' && g.state === 'playing') {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = 1.5 + Math.random() * 3.5;
        this.flash = 1;
        const f = g.rig.focus;
        const p = new THREE.Vector3(f.x + (Math.random() - 0.5) * 60, 0.5, f.z + (Math.random() - 0.5) * 40);
        g.fx.magicBurst(p.clone().setY(1.2), [1.2, 0.9, 2.2], 18);
        g.fx.scorch(p, 1.2);
        g.sound.play('thunder');
      }
    }
    g.renderer.setStorm(this.stormVis + this.flash * 0.8);
  }

  /** Torchlight for the night grade: a warm pool round every standing building, brighter where it burns. */
  private paintLights() {
    const map = this.g.renderer.lightMap;
    map.fill(0);
    for (const p of this.g.players)
      for (const b of p.buildings) {
        if (b.dead || b.team === NEUTRAL) continue;
        const burning = b.hp < b.def.hp * 0.5;
        const r = b.def.size * 0.8 + 3,
          cx = b.cx / TILE,
          cz = b.cz / TILE;
        const peak = (burning ? 255 : b.built ? 220 : 120) / r;
        const x0 = Math.max(0, Math.floor(cx - r)),
          x1 = Math.min(N - 1, Math.ceil(cx + r));
        const z0 = Math.max(0, Math.floor(cz - r)),
          z1 = Math.min(N - 1, Math.ceil(cz + r));
        for (let z = z0; z <= z1; z++)
          for (let x = x0; x <= x1; x++) {
            const v = (r - dhypot(x + 0.5 - cx, z + 0.5 - cz)) * peak;
            const i = z * N + x;
            if (v > map[i]) map[i] = Math.min(255, v);
          }
      }
    this.g.renderer.lightsChanged();
  }
}
