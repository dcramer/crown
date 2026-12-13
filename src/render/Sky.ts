/**
 * The sky as drawn: the night grade, the storm's cast and its lightning near the camera, and the light map
 * (torchlight round buildings, a lamp on every soldier at night, passing lights from effects; a people's own light
 * where lighting.ts NIGHT_LIGHT gives one). It reads the
 * sim's Weather (core/Weather.ts) and never writes to it.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Building } from '../entities/Building';
import { NEUTRAL } from '../core/defs';
import { dhypot } from '../core/dmath';
import { TILE } from '../world/GameMap';
import { LIGHT_N } from './Renderer';
import { GLOW, NIGHT_LIGHT, SHADE, TORCH, type BuildingLight } from '../pixel/lighting';
import { LEY_FLARE } from '../pixel/unitBatch';
import { needsPower, powered } from '../core/Well';

/** The brightest a pool of night light gets (of 255): above it is a lamp's flame alone (render/Renderer.ts). */
const POOL_MAX = 228;
/** Slots for passing lights (addLight). */
const FLASHES = 64;

export class Sky {
  private stormVis = 0;
  private flash = 0;
  private boltT = 0;
  private lightT = 0;
  /** Passing lights from effects: x, z, r, k, end time per slot (addLight). */
  private flashes = new Float32Array(FLASHES * 5);
  private flashLife = new Float32Array(FLASHES);
  private flashNext = 0;
  /** Seconds of frames drawn, for the passing lights. */
  private viewT = 0;
  /** The light map holds something (cleared to nothing once, then left alone through the day). */
  private lightsOn = true;

  constructor(private g: Game) {}

  /**
   * A passing light on the ground, for effects (a blast, a burning wreck, a spell): at world (x, z),
   * `r` world units across, strength `k` 0..1, fading out over `seconds`. Seen by day and night.
   * Never read by the sim, and nothing allocated per call
   * (a fixed ring of slots; the oldest gives way when it is full).
   */
  addLight(x: number, z: number, r: number, k: number, seconds: number) {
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

  /** The night grade, the storm's cast easing in and out, lightning near the camera. */
  frame(dt: number) {
    const g = this.g,
      w = g.weather;
    this.viewT += dt;
    // (the sky darkens before a Starfell for everyone: Elms.dark)
    g.renderer.setNight(Math.max(1 - w.light, g.elms.dark()));
    // windows light up through dusk, ahead of the dark
    const n = 1 - w.light;
    GLOW.value = n <= 0.1 ? 0 : Math.min(1, (n - 0.1) / 0.6);
    SHADE.value = 1 - n * 0.65;
    // (by day too: fire lights the ground at any hour)
    if ((this.lightT -= dt) <= 0) {
      // (quicker while passing lights fade, so they don't step)
      this.lightT = this.flashesLive() ? 0.08 : w.light < 1 ? 0.2 : 0.5;
      this.paintLights();
    }
    // Overcharge (core/Well.ts): in a raging storm the Council's wrought flare at the slot, pulsing
    LEY_FLARE.value = w.storm === 'raging' ? 0.6 + 0.4 * Math.sin(this.viewT * 7) : 0;
    const want = w.storm === 'raging' ? 1 : w.storm === 'gathering' ? 0.35 : 0;
    this.stormVis += (want - this.stormVis) * Math.min(1, dt * 0.8);
    this.flash = Math.max(0, this.flash - dt * 4);
    if (w.storm === 'raging' && g.state === 'playing') {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = 1.5 + Math.random() * 3.5;
        this.flash = 1;
        const f = g.rig.focus;
        const p = new THREE.Vector3(f.x + (Math.random() - 0.5) * 60, 0.5, f.z + (Math.random() - 0.5) * 40);
        g.fx.stormBolt(p.setY(Math.max(0, g.map.heightAt(p.x, p.z))));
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
    const light = this.g.weather.light;
    const fire = this.flashesLive() || this.g.players.some((p) => p.buildings.some((b) => !b.dead && b.built && b.hp < b.def.hp * 0.5));
    if (light >= 1 && !fire && !this.lightsOn) return;
    this.lightsOn = light < 1 || fire;
    const map = this.g.renderer.lightMap;
    map.fill(0);
    const T = TILE / 2; // world units per light texel
    // a pool of night light in colour `c` (0xRRGGBB at full strength), or of firelight (the alpha channel)
    const pool = (cx: number, cz: number, r: number, peak: number, c = TORCH, fire = false, max = false) => {
      const kr = (c >> 16) / 255,
        kg = ((c >> 8) & 255) / 255,
        kb = (c & 255) / 255;
      const x0 = Math.max(0, Math.floor(cx - r)),
        x1 = Math.min(LIGHT_N - 1, Math.ceil(cx + r));
      const z0 = Math.max(0, Math.floor(cz - r)),
        z1 = Math.min(LIGHT_N - 1, Math.ceil(cz + r));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const d = dhypot(x + 0.5 - cx, z + 0.5 - cz) / r;
          if (d >= 1) continue;
          // a smooth falloff, added so pools that overlap brighten the ground between them
          const i = (z * LIGHT_N + x) * 4;
          const v = peak * (1 - d) * (1 - d);
          if (fire) map[i + 3] = Math.min(255, map[i + 3] + v);
          else if (max) {
            map[i] = Math.max(map[i], v * kr);
            map[i + 1] = Math.max(map[i + 1], v * kg);
            map[i + 2] = Math.max(map[i + 2], v * kb);
          } else {
            // (scaled down to fit, not clipped: clipped per channel, overlapping ley pools went white; and under
            // POOL_MAX, which leaves the top of the range to a lamp's flame)
            const r2 = map[i] + v * kr,
              g2 = map[i + 1] + v * kg,
              b2 = map[i + 2] + v * kb;
            const s = POOL_MAX / Math.max(POOL_MAX, r2, g2, b2);
            map[i] = r2 * s;
            map[i + 1] = g2 * s;
            map[i + 2] = b2 * s;
          }
        }
    };
    for (const p of this.g.players)
      for (const b of p.buildings) {
        if (b.dead) continue;
        const cx = b.cx / T,
          cz = b.cz / T;
        // (the Rimeswarm's buildings are flesh, with no hearth or lamp: they don't burn, and at night their throats
        // throw the Mouth's violet, fainter round the walls than a people's lamplight)
        const swarm = b.faction === 'rime';
        // (a site rising is short of its hit points, not on fire: every one lit its plot orange)
        const burning = b.built && b.hp < b.def.hp * 0.5 && !swarm;
        // firelight, flickering from one paint to the next (presentation only); by day a pool round the walls, steadier, by
        // night the field round it (by day at the night's reach and flicker, the ground round every burning work pulsed
        // orange ten units out: director r33)
        if (burning) pool(cx, cz + b.size * 0.5, b.size * (0.9 + 0.7 * (1 - light)) + 2 + 3 * (1 - light), 200 + Math.random() * (25 + 30 * (1 - light)), TORCH, true);
        // (a Council work off the grid, Ashlar's blackout above all, has its ley out: no light at all)
        if (light >= 1 || !powered(b)) continue;
        // (a Gnash defence short of power is dark: its crystal throws no light, Gnash.ts `silent`)
        const lights = b.built && !(b.faction === 'horn' && this.g.gnash.silent(b)) ? (this.g.view?.look(b)?.model.root.userData.lights as BuildingLight[] | undefined) : undefined;
        // neutral ruins and lairs stay dark unless something in them glows
        const own = NIGHT_LIGHT[b.faction] ?? TORCH;
        // The light map is read where the screen meets the ground, and a building is drawn standing on the ground
        // south of its centre: its door and lower walls stand over about cz + 0.55 size, the yard in front of it beyond
        // cz + 0.9 size. Every built work lights its yard (at 70 a hall stood black on the moonlit field), and its door,
        // so its front wall reads lit; one still rising only glimmers.
        // (the Council's grid keeps the full ley light, the power you can see; the works it feeds keep a third of it, with
        // dark ground between: teal under every work washed a Council base like an aquarium, louder than any people's lamps)
        const fed = b.faction === 'well' && (needsPower(b.key) || b.key === 'mineworks'),
          rk = fed ? 0.7 : 1,
          pk = fed ? 0.35 : 1;
        // (a built Moonwell throws one small pool on its own water, not a yard, a door and its glass: the Elms raise a dozen,
        // and those ran together into one pale sheet over the base that hid the footprints and the walks)
        const well = b.built && b.faction === 'wild' && b.key === 'farm';
        if ((b.team !== NEUTRAL || lights) && !well) pool(cx, cz + b.size * 0.9, (b.size + 3.5) * rk, (b.built ? (swarm ? 60 : 150) : 40) * pk, own);
        if (well) pool(cx, cz + b.size * 0.4, b.size * 0.5 + 1.5, 150, own);
        else if (b.built && b.team !== NEUTRAL) pool(cx, cz + b.size * 0.55, (b.size * 0.7 + 2.5) * rk, (swarm ? 120 : 190) * pk, own);
        // (the Night Elms keep no fire: their hearths and windows throw their moonlight, not amber)
        if (lights && !well) for (const l of lights) pool(cx + l.x / T, cz + l.z / T, (3 + l.k * 2.5) * rk, (120 + l.k * 90) * pk, l.c ?? (b.faction === 'wild' ? own : TORCH));
      }
    // the map's own lights (the Old Watchfire's beacon) belong to no player, so no list above holds them
    if (light < 1)
      for (const e of this.g.entities) {
        if (e.kind !== 'building' || e.team !== NEUTRAL || e.dead || !this.g.view?.shown(e)) continue;
        const b = e as Building;
        const lights = this.g.view.look(b)?.model.root.userData.lights as BuildingLight[] | undefined;
        if (lights) for (const l of lights) pool(b.cx / T + l.x / T, b.cz / T + l.z / T, 3 + l.k * 2.5, 120 + l.k * 90, l.c ?? TORCH);
      }
    // a lamp's flame beside every built work's door: one texel at full strength, in whose square the grade draws a small
    // flame (the only light at the top of the range; pools stop at POOL_MAX). Painted last, so no pool dims it. The
    // Rimeswarm's flesh keeps no lamp, a dark Gnash defence none either, and a work in the fog shows none.
    if (light < 1)
      for (const p of this.g.players)
        for (const b of p.buildings) {
          if (b.dead || !b.built || b.team === NEUTRAL || b.faction === 'rime' || !powered(b) || (b.faction === 'horn' && this.g.gnash.silent(b)) || !this.g.view?.shown(b)) continue;
          const x = Math.floor((b.cx + b.size * 0.4) / T),
            z = Math.floor((b.cz + b.size * 0.55) / T);
          if (x < 0 || z < 0 || x >= LIGHT_N || z >= LIGHT_N) continue;
          const c = NIGHT_LIGHT[b.faction] ?? TORCH,
            i = (z * LIGHT_N + x) * 4;
          map[i] = c >> 16;
          map[i + 1] = (c >> 8) & 255;
          map[i + 2] = c & 255;
        }
    // every soldier carries a little light at night (a torch, a lantern), so a night fight in the
    // open isn't a melee of silhouettes; repainted often, so the pools keep up with the march
    // (the brightest one wins where they overlap: summed, a big fight burned orange)
    if (light < 1)
      for (const p of this.g.players)
        // (only units this player can see: a torch in the fog would give its bearer away)
        for (const u of p.units) if (!u.dead && this.g.view?.shown(u)) pool(u.pos.x / T, u.pos.z / T, 3.4, 120, NIGHT_LIGHT[u.faction] ?? TORCH, false, true);
    // passing lights from effects: the fire channel, so they show by day too, fading as they go
    const f = this.flashes;
    for (let i = 0; i < FLASHES; i++) {
      const left = f[i * 5 + 4] - this.viewT;
      if (left <= 0) continue;
      pool(f[i * 5] / T, f[i * 5 + 1] / T, f[i * 5 + 2] / T, 255 * f[i * 5 + 3] * (left / this.flashLife[i]), TORCH, true);
    }
    this.g.renderer.lightsChanged();
  }

  private flashesLive() {
    for (let i = 0; i < FLASHES; i++) if (this.flashes[i * 5 + 4] > this.viewT) return true;
    return false;
  }
}
