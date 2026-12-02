/**
 * The sky over the Vale: the day–night cycle (sight shrinks at night) and ley storms (every 6–8
 * minutes, announced a minute ahead, a minute of wild magic: wells pay double, spells cost half,
 * towers' aim wavers). The sim state here is deterministic; the lightning is presentation only.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { TILE } from '../world/GameMap';
import { LIGHT_N } from '../render/Renderer';
import { GLOW, SHADE, type BuildingLight } from '../pixel/lighting';
import { srand } from './rng';
import { stormPassed } from './Well';
import { dhypot } from './dmath';

export type Phase = 'day' | 'dusk' | 'night' | 'dawn';

/** Slots for passing lights (Weather.addLight). */
const FLASHES = 64;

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
  /** Passing lights from effects: x, z, r, k, end time per slot (addLight). */
  private flashes = new Float32Array(FLASHES * 5);
  private flashLife = new Float32Array(FLASHES);
  private flashNext = 0;
  /** Presentation clock (seconds of frames drawn), for the passing lights. */
  private viewT = 0;
  /** The light map holds something (cleared to nothing once, then left alone through the day). */
  private lightsOn = true;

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
      stormPassed(g);
      this.stormT = 360 + srand() * 120;
      for (const t of g.teams()) g.notify(t, 'The ley storm passes', 'info');
    }
  }

  /** Councillor Ashlar opens the valves: a calm sky gathers a storm that breaks in `s` seconds. */
  hasten(s: number) {
    if (this.storm !== 'calm') return false;
    this.storm = 'gathering';
    this.stormT = s;
    for (const t of this.g.teams()) this.g.notify(t, `The Undrunk call the storm: a ley storm breaks in ${s} seconds`, 'warn');
    return true;
  }

  /** Presentation only: the night grade, the storm's cast easing in and out, lightning near the camera. */
  /**
   * A passing light on the ground, for effects (a blast, a burning wreck, a spell): at world (x, z),
   * `r` world units across, strength `k` 0..1, fading out over `seconds`. Seen by day and night.
   * Presentation only: a no-op when headless, never read by the sim, and nothing allocated per call
   * (a fixed ring of slots; the oldest gives way when it is full).
   */
  addLight(x: number, z: number, r: number, k: number, seconds: number) {
    if (this.g.opts.headless) return;
    const i = this.flashNext;
    this.flashNext = (i + 1) % FLASHES;
    const f = this.flashes;
    f[i * 5] = x;
    f[i * 5 + 1] = z;
    f[i * 5 + 2] = r;
    f[i * 5 + 3] = Math.max(0, Math.min(1, k));
    f[i * 5 + 4] = this.viewT + Math.max(0.05, seconds);
    this.flashLife[i] = Math.max(0.05, seconds);
    this.lightT = Math.min(this.lightT, 0.05);
  }

  frame(dt: number) {
    const g = this.g;
    this.viewT += dt;
    // (a Starfell darkens the sky for every side)
    g.renderer.setNight(Math.max(1 - this.light, g.elms.dark()));
    // windows light up through dusk, ahead of the dark
    const n = 1 - this.light;
    GLOW.value = n <= 0.1 ? 0 : Math.min(1, (n - 0.1) / 0.6);
    SHADE.value = 1 - n * 0.65;
    // (by day too: fire lights the ground at any hour)
    if ((this.lightT -= dt) <= 0) {
      // (quicker while passing lights fade, so they don't step)
      this.lightT = this.flashesLive() ? 0.08 : this.light < 1 ? 0.2 : 0.5;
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

  /**
   * Torchlight for the night grade: a dim pool round every standing building, a brighter one in
   * front of each lit window and forge (pixel/lighting.ts), and a big one where it burns.
   */
  private paintLights() {
    // by day with nothing burning, an empty map stays empty: skip the clear and the upload
    const fire = this.flashesLive() || this.g.players.some((p) => p.buildings.some((b) => !b.dead && b.hp < b.def.hp * 0.5));
    if (this.light >= 1 && !fire && !this.lightsOn) return;
    this.lightsOn = this.light < 1 || fire;
    const map = this.g.renderer.lightMap;
    map.fill(0);
    const T = TILE / 2; // world units per light texel
    const pool = (cx: number, cz: number, r: number, peak: number, ch = 0, max = false) => {
      const x0 = Math.max(0, Math.floor(cx - r)),
        x1 = Math.min(LIGHT_N - 1, Math.ceil(cx + r));
      const z0 = Math.max(0, Math.floor(cz - r)),
        z1 = Math.min(LIGHT_N - 1, Math.ceil(cz + r));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const d = dhypot(x + 0.5 - cx, z + 0.5 - cz) / r;
          if (d >= 1) continue;
          // a smooth falloff, added so pools that overlap brighten the ground between them
          const i = (z * LIGHT_N + x) * 2 + ch;
          const v = peak * (1 - d) * (1 - d);
          map[i] = max ? Math.max(map[i], v) : Math.min(255, map[i] + v);
        }
    };
    for (const p of this.g.players)
      for (const b of p.buildings) {
        if (b.dead) continue;
        const cx = b.cx / T,
          cz = b.cz / T;
        const burning = b.hp < b.def.hp * 0.5;
        // firelight, flickering from one paint to the next (presentation only)
        if (burning) pool(cx, cz + b.size * 0.5, b.size * 1.6 + 5, 200 + Math.random() * 55, 1);
        if (this.light >= 1) continue;
        const lights = b.built ? (b.model.root.userData.lights as BuildingLight[] | undefined) : undefined;
        // neutral ruins and lairs stay dark unless something in them glows
        if (b.team !== NEUTRAL || lights) pool(cx, cz + b.size * 0.4, b.size * 1.3 + 3, b.built ? 70 : 40);
        if (lights) for (const l of lights) pool(cx + l.x / T, cz + l.z / T, 3 + l.k * 2.5, 120 + l.k * 90);
      }
    // every soldier carries a little light at night (a torch, a lantern), so a night fight in the
    // open isn't a melee of silhouettes; repainted often, so the pools keep up with the march
    // (the brightest one wins where they overlap: summed, a big fight burned orange)
    if (this.light < 1)
      for (const p of this.g.players)
        // (only units this player can see: a torch in the fog would give its bearer away)
        for (const u of p.units) if (!u.dead && u.model.root.visible) pool(u.pos.x / T, u.pos.z / T, 3.4, 120, 0, true);
    // passing lights from effects: the fire channel, so they show by day too, fading as they go
    const f = this.flashes;
    for (let i = 0; i < FLASHES; i++) {
      const left = f[i * 5 + 4] - this.viewT;
      if (left <= 0) continue;
      pool(f[i * 5] / T, f[i * 5 + 1] / T, f[i * 5 + 2] / T, 255 * f[i * 5 + 3] * (left / this.flashLife[i]), 1);
    }
    this.g.renderer.lightsChanged();
  }

  private flashesLive() {
    for (let i = 0; i < FLASHES; i++) if (this.flashes[i * 5 + 4] > this.viewT) return true;
    return false;
  }
}
