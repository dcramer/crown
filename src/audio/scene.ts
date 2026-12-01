import { type Faction, NEUTRAL } from '../core/defs';
import type { Game } from '../core/Game';
import type { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import { Ground, N, TILE } from '../world/GameMap';

/** What the mixer needs to know about the world around the camera, refreshed a few times a second. */
export interface AudioScene {
  faction: Faction;
  /** 1 day … 0 deep night. */
  light: number;
  storm: 'calm' | 'gathering' | 'raging';
  state: 'playing' | 'won' | 'lost' | 'paused';
  /** Hearing radius in world units (grows with zoom). */
  radius: number;
  zoom: number;
  /** Units fighting within earshot, weighted by distance (≈ head count up close). */
  fight: number;
  /** Stereo centre of the fighting, −1..1. */
  fightPan: number;
  /** 0..1: hostile armies in sight of each other, or our people under attack somewhere. */
  tension: number;
  /** 0..1 share of nearby ground that is river, lake or ford, and how close it is. */
  water: number;
  /** 0..1 high ground, open heights and zoomed-out views catch the wind. */
  height: number;
  /** 0..1 share of tiles with trees (birds by day, owls by night). */
  trees: number;
  /** 0..1 marsh (frogs at night). */
  marsh: number;
  /** 0..1 grass and fields (crickets at night). */
  grass: number;
  /** 0..1 burning buildings in earshot, and where they are. */
  fire: number;
  firePan: number;
}

export function emptyScene(): AudioScene {
  return { faction: 'crown', light: 1, storm: 'calm', state: 'playing', radius: 60, zoom: 60, fight: 0, fightPan: 0, tension: 0, water: 0, height: 0, trees: 0, marsh: 0, grass: 0, fire: 0, firePan: 0 };
}

/** Read the battlefield around the listener into `s`. Cheap enough to run at 4 Hz with armies of hundreds. */
export function readScene(game: Game, lx: number, lz: number, zoom: number, s: AudioScene) {
  s.faction = game.players[game.localTeam]?.faction ?? 'crown';
  s.light = game.light;
  s.storm = game.storm;
  s.state = game.state;
  s.zoom = zoom;
  const r = zoom * 0.8 + 12;
  s.radius = r;
  const me = game.localTeam;
  const now = game.time;
  let fight = 0,
    fightX = 0,
    own = 0,
    foe = 0,
    ownHurt = 0,
    fire = 0,
    fireX = 0;
  const rr = r * 1.4;
  for (const e of game.entities) {
    if (e.dead || e.removed) continue;
    const dx = e.pos.x - lx,
      dz = e.pos.z - lz;
    const near = Math.abs(dx) < rr && Math.abs(dz) < rr;
    if (e.kind === 'unit') {
      const u = e as Unit;
      if (u.team === me && now - u.lastHitTime < 4) ownHurt++;
      if (!near || u.hidden || u.key === 'critter') continue;
      const d = Math.hypot(dx, dz);
      if (d > rr) continue;
      const vis = u.team === me || game.isVisible(u);
      if (!vis) continue;
      if (u.team === me) own++;
      else if (u.team !== NEUTRAL) foe++;
      if (u.anim.attack >= 0 || now - u.lastHitTime < 1.2) {
        const w = 1 - d / rr;
        fight += w;
        fightX += dx * w;
      }
    } else {
      const b = e as Building;
      if (b.team === me && now - b.lastHitTime < 4) ownHurt += 3;
      if (!near || b.neutral) continue;
      const hpf = b.hp / b.maxHp;
      if (hpf >= 0.5 || !game.fog.isExplored(b.cx, b.cz)) continue;
      const d = Math.hypot(dx, dz);
      if (d > rr) continue;
      const w = (1 - d / rr) * (0.5 - hpf) * 2 * Math.min(1.5, 0.6 + b.size * 0.2);
      fire += w;
      fireX += dx * w;
    }
  }
  s.fight = fight;
  s.fightPan = fight > 0 ? Math.max(-1, Math.min(1, fightX / fight / (zoom + 10))) : 0;
  s.fire = Math.min(1, fire);
  s.firePan = fire > 0 ? Math.max(-1, Math.min(1, fireX / fire / (zoom + 10))) : 0;
  // armies facing off on screen, or our people bleeding somewhere off it
  const faceOff = own > 0 && foe > 0 ? Math.min(1, Math.min(own, foe) / 5 + 0.35) : foe >= 4 ? 0.45 : 0;
  s.tension = Math.max(faceOff, Math.min(0.7, ownHurt / 6), s.storm === 'raging' ? 0.4 : 0);

  // ground: a coarse grid of samples across the hearing radius
  const map = game.map;
  const span = Math.min(48, Math.max(8, (r * 0.8) / TILE));
  const cx = Math.floor(lx / TILE),
    cz = Math.floor(lz / TILE);
  let water = 0,
    nearWater = 0,
    high = 0,
    trees = 0,
    marsh = 0,
    grass = 0,
    n = 0;
  const G = 9;
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      const ox = ((i / (G - 1)) * 2 - 1) * span,
        oz = ((j / (G - 1)) * 2 - 1) * span;
      const tx = Math.round(cx + ox),
        tz = Math.round(cz + oz);
      if (tx < 0 || tz < 0 || tx >= N || tz >= N) continue;
      n++;
      const k = tz * N + tx;
      const g = map.ground[k];
      const close = 1 - Math.min(1, Math.hypot(ox, oz) / (span * 1.42));
      if (g === Ground.Water || g === Ground.Shallow || g === Ground.Ford) {
        water++;
        nearWater = Math.max(nearWater, close);
      } else if (g === Ground.Marsh) marsh++;
      else if (g === Ground.Grass) grass++;
      if (map.level[k]) high += 0.5 + close * 0.5;
      if (map.trees[k]) trees++;
    }
  n = Math.max(1, n);
  s.water = Math.min(1, (water / n) * 2.5) * (0.4 + 0.6 * nearWater);
  s.height = Math.min(1, high / n + Math.max(0, zoom - 70) / 140);
  s.trees = trees / n;
  s.marsh = Math.min(1, (marsh / n) * 3);
  s.grass = grass / n;
}
