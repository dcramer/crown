/**
 * The economy at work, drawn: porters carrying the vein's gold from a works to its side's nearest seat and walking
 * back for more (WC2's peasants and their sacks), and dust at the works' door as they come and go. A works' crew
 * lives inside it in the sim and its pay is a tick; the porters are the view's alone, made from plain sim state
 * (the works standing, built and not spent, how many are inside it, where the seats stand) and never read back.
 * They walk their own route across open ground, time-driven, hide in fog like any unit, and draw through the unit
 * batch. A headless game builds none of it.
 */
import type * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Building } from '../entities/Building';
import type { Anim } from '../entities/Entity';
import { isSeat, VEIN, type Faction } from '../core/defs';
import { N, TILE, tc } from '../world/GameMap';
import { HAUL } from '../pixel/haul';
import type { UnitSprites } from '../pixel/unitBatch';
import type { Art, Model } from './model';
import { PPU } from './Renderer';
import type { Effects } from '../fx/Effects';
import { Vec3 } from '../core/vec';

/** The peoples whose works send porters home: the crewed camps, and the Council's crewless Exactor (the Empire's Villeins carry for real: core/Carry.ts). */
const HAULERS: Partial<Record<Faction, true>> = {
  wild: true,
  rime: true,
  well: true,
};
/** Seconds a porter spends inside the works filling up, and inside the seat unloading. */
const LOAD = 2.2,
  UNLOAD = 1.2;
/** Seconds between looks at which works stand and where their seats are. */
const SCAN = 1;

interface Porter {
  full: Model;
  empty: Model;
  anim: Anim;
  /** Where in the round it is, in seconds. */
  t: number;
  /** Was it out on the path last frame (dust as it steps out of a door or in). */
  out: boolean;
}

interface Route {
  works: Building;
  seat: Building | null;
  /** The path's points (x, z in world units) from the works' door to the seat's, and the length walked to each. */
  xs: number[];
  zs: number[];
  at: number[];
  len: number;
  porters: Porter[];
  seen: number;
  /** The scan it was found on. */
  made: number;
  /** Seconds to the crew's next stroke in the doorway. */
  workT: number;
}

const snap = (v: number) => Math.round(v * PPU) / PPU;
const dustAt = new Vec3(),
  workAt = new Vec3();

export class Haulage {
  private routes = new Map<Building, Route>();
  private scanT = 0;
  private scans = 0;
  private noRoad = new WeakMap<Building, number>();

  constructor(
    private g: Game,
    private scene: THREE.Scene,
    private sprites: UnitSprites,
    private art: Art,
    private fx: Effects,
  ) {}

  frame(dt: number) {
    this.scanT -= dt;
    if (this.scanT <= 0 || !this.routes.size) {
      this.scanT = SCAN;
      this.scan();
    }
    for (const r of this.routes.values()) this.walk(r, dt);
  }

  /** How many porters a works keeps on the road: one for every two at work inside, one when the vein runs thin. */
  private wanted(b: Building): number {
    if (b.dead || !b.built || b.gold <= 0) return 0;
    const n = b.faction === 'well' ? 2 : Math.ceil(Math.min(b.inside, b.def.crew ?? 0) / 2);
    return b.gold <= VEIN.warn ? Math.min(1, n) : n;
  }

  private scan() {
    const g = this.g,
      f = ++this.scans;
    for (const p of g.players)
      for (const b of p.buildings) {
        if (b.key !== 'mineworks' || !HAULERS[b.faction as Faction]) continue;
        const want = this.wanted(b);
        if (!want) continue;
        const seat = this.nearestSeat(b);
        if (!seat) continue;
        let r = this.routes.get(b);
        if (r && r.seat !== seat) {
          this.drop(r);
          r = undefined;
        }
        if (!r) {
          // (a works with no road home tries again a while later, not every scan)
          if ((this.noRoad.get(b) ?? -1) > f) continue;
          r = this.route(b, seat) ?? undefined;
          if (!r) {
            this.noRoad.set(b, f + 15);
            continue;
          }
          this.routes.set(b, r);
        }
        r.seen = f;
        // the road found again now and then: something may have been built across it
        if (f - r.made > 30) {
          const again = this.route(b, seat);
          if (again)
            Object.assign(r, {
              xs: again.xs,
              zs: again.zs,
              at: again.at,
              len: again.len,
            });
          r.made = f;
        }
        while (r.porters.length < want) r.porters.push(this.porter(r, r.porters.length, want));
        while (r.porters.length > want) this.dropPorter(r.porters.pop()!);
      }
    for (const [b, r] of this.routes)
      if (r.seen !== f) {
        this.drop(r);
        this.routes.delete(b);
      }
  }

  private nearestSeat(b: Building): Building | null {
    let best: Building | null = null,
      bd = Infinity;
    for (const s of this.g.players[b.team as number].buildings) {
      if (s.dead || !s.built || !isSeat(s.key)) continue;
      const d = (s.cx - b.cx) ** 2 + (s.cz - b.cz) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    // (a seat far across the map is no round a porter walks)
    return bd <= (40 * TILE) ** 2 ? best : null;
  }

  private porter(r: Route, i: number, n: number): Porter {
    const b = r.works,
      f = b.faction as Faction;
    const make = (variant?: string) => {
      const m = this.art.unit('worker', f, b.team, variant);
      // (no team ring: a porter is the works at its business, not a unit to select)
      m.sprite!.base = false;
      m.root.visible = false;
      this.scene.add(m.root);
      this.sprites.add(m.sprite!);
      return m;
    };
    const T = this.round(r);
    return {
      full: make(HAUL),
      empty: make(),
      anim: {
        time: Math.random() * 10,
        heading: 0,
        moving: false,
        speed: 0,
        attack: -1,
        work: -1,
        dead: 0,
      },
      // spread out along the round, a little unevenly
      t: ((i + Math.random() * 0.3) / n) * T,
      out: false,
    };
  }

  private dropPorter(p: Porter) {
    this.scene.remove(p.full.root);
    this.scene.remove(p.empty.root);
  }

  private drop(r: Route) {
    for (const p of r.porters) this.dropPorter(p);
    r.porters.length = 0;
  }

  private static readonly SPEED = 1.45;
  private round(r: Route) {
    return LOAD + UNLOAD + (2 * r.len) / Haulage.SPEED;
  }

  private walk(r: Route, dt: number) {
    const g = this.g,
      T = this.round(r),
      leg = r.len / Haulage.SPEED;
    const team = r.works.team;
    const own = team === g.viewTeam || g.allied(team, g.viewTeam) || g.fog.revealAll;
    // the crew at work in the doorway: a pick's sparks and chips now and then (frost off the Drains' blades, the
    // Wisps' light)
    r.workT -= dt;
    if (r.workT <= 0 && dt > 0) {
      r.workT = 0.8 + Math.random() * 1.6;
      if (g.isVisible(r.works)) this.work(r);
    }
    for (const p of r.porters) {
      p.t = (p.t + dt) % T;
      let s = -1,
        full = true;
      if (p.t >= LOAD && p.t < LOAD + leg) s = (p.t - LOAD) * Haulage.SPEED;
      else if (p.t >= LOAD + leg + UNLOAD) {
        s = r.len - (p.t - LOAD - leg - UNLOAD) * Haulage.SPEED;
        full = false;
      }
      const out = s >= 0;
      const m = full ? p.full : p.empty,
        other = full ? p.empty : p.full;
      other.root.visible = false;
      if (!out) {
        m.root.visible = false;
        // (in at the works to fill up, or at the seat to unload)
        if (p.out) this.door(r, p.t < LOAD);
        p.out = false;
        continue;
      }
      // where along the path, and which way it walks
      let k = 1;
      while (k < r.at.length - 1 && r.at[k] < s) k++;
      const a = r.at[k - 1],
        u = Math.min(1, Math.max(0, (s - a) / Math.max(1e-6, r.at[k] - a)));
      const x = r.xs[k - 1] + (r.xs[k] - r.xs[k - 1]) * u,
        z = r.zs[k - 1] + (r.zs[k] - r.zs[k - 1]) * u;
      const dx = (r.xs[k] - r.xs[k - 1]) * (full ? 1 : -1),
        dz = (r.zs[k] - r.zs[k - 1]) * (full ? 1 : -1);
      // (out of the works with a load, or out of the seat without)
      if (!p.out) this.door(r, full);
      p.out = true;
      m.root.position.set(snap(x), snap(g.map.heightAt(x, z)), snap(z));
      // fog hides a foe's porters like any unit (and a whiteout, wherever one stands)
      m.root.visible = own || (g.fog.isVisible(x, z) && !inWhiteout(g, x, z));
      if (!m.root.visible) continue;
      const an = p.anim;
      an.heading = Math.atan2(dx, dz);
      an.moving = dt > 0;
      an.speed = Haulage.SPEED;
      m.animate(dt, an);
    }
  }

  private work(r: Route) {
    const b = r.works;
    workAt.set(r.xs[0] + (Math.random() - 0.5) * TILE * 0.8, 0.5, r.zs[0]);
    if (b.faction === 'rime') this.fx.rimeMotes(workAt, 3);
    else if (b.faction === 'wild') this.fx.magicMote(workAt, 'wild');
    else {
      this.fx.sparks(workAt, 2);
      if (Math.random() < 0.5) this.fx.chips(workAt);
    }
  }

  /** A puff at the door a porter steps out of or into (at the works when `works`, else at the seat). */
  private door(r: Route, works: boolean) {
    const b = works ? r.works : r.seat;
    if (!b) return;
    const i = works ? 0 : r.xs.length - 1;
    if (!this.g.fog.isVisible(r.xs[i], r.zs[i])) return;
    this.fx.dust(dustAt.set(r.xs[i], 0, r.zs[i]), works ? 0.7 : 0.5);
  }

  /**
   * The porters' road: from the open tile beside the works nearest the seat to the one beside the seat nearest the
   * works, around buildings, trees and water (a small A* over the tiles between, then straightened where the
   * ground allows). Made once a route, read-only on the map.
   */
  private route(works: Building, seat: Building): Route | null {
    const m = this.g.map;
    const door = (b: Building, toward: Building) => {
      let best = -1,
        bd = Infinity;
      for (let tz = b.tz - 1; tz <= b.tz + b.size; tz++)
        for (let tx = b.tx - 1; tx <= b.tx + b.size; tx++) {
          const edge = tx === b.tx - 1 || tz === b.tz - 1 || tx === b.tx + b.size || tz === b.tz + b.size;
          if (!edge || !m.landFree(tx, tz)) continue;
          // the drawn doors face south: by the front, unless it is walled in
          const d = (tz === b.tz + b.size ? (tc(tx) - b.cx) ** 2 : 1e6) + ((tc(tx) - toward.cx) ** 2 + (tc(tz) - toward.cz) ** 2) * 0.01;
          if (d < bd) {
            bd = d;
            best = tz * N + tx;
          }
        }
      return best;
    };
    const from = door(works, seat),
      to = door(seat, works);
    if (from < 0 || to < 0) return null;
    const tiles = astar(m.landFree.bind(m), from, to);
    if (!tiles) return null;
    const pts = straighten(m.landFree.bind(m), tiles);
    const xs: number[] = [],
      zs: number[] = [],
      at: number[] = [];
    let len = 0;
    const add = (x: number, z: number) => {
      if (xs.length) len += Math.hypot(x - xs[xs.length - 1], z - zs[zs.length - 1]);
      xs.push(x);
      zs.push(z);
      at.push(len);
    };
    // out of the doorway itself (behind the front wall the sprite draws, so a porter steps out of the building)
    const inDoor = (t: number, b: Building) => ((t / N) | 0) === b.tz + b.size;
    if (inDoor(from, works)) add(tc(from % N), works.cz + (works.size * TILE) / 2 - 0.3);
    for (const t of pts) add(tc(t % N), tc((t / N) | 0));
    if (inDoor(to, seat)) add(tc(to % N), seat.cz + (seat.size * TILE) / 2 - 0.3);
    if (len < TILE) return null;
    return {
      works,
      seat,
      xs,
      zs,
      at,
      len,
      porters: [],
      seen: 0,
      made: this.scans,
      workT: Math.random(),
    };
  }
}

function inWhiteout(g: Game, x: number, z: number) {
  for (const c of g.rime.clouds) if ((c.x - x) ** 2 + (c.z - z) ** 2 < c.r * c.r) return true;
  return false;
}

type Free = (tx: number, tz: number) => boolean;

/** Tiles from `a` to `b` over free ground, 8-way without cutting corners, searched within a box round the two. */
function astar(free: Free, a: number, b: number): number[] | null {
  const ax = a % N,
    az = (a / N) | 0,
    bx = b % N,
    bz = (b / N) | 0;
  const pad = 12;
  const x0 = Math.max(0, Math.min(ax, bx) - pad),
    z0 = Math.max(0, Math.min(az, bz) - pad),
    x1 = Math.min(N - 1, Math.max(ax, bx) + pad),
    z1 = Math.min(N - 1, Math.max(az, bz) + pad);
  const w = x1 - x0 + 1,
    h = z1 - z0 + 1;
  const cost = new Float32Array(w * h).fill(Infinity),
    from = new Int32Array(w * h).fill(-1),
    done = new Uint8Array(w * h);
  const li = (tx: number, tz: number) => (tz - z0) * w + (tx - x0);
  const open: number[] = [li(ax, az)];
  cost[open[0]] = 0;
  const heur = (i: number) => Math.hypot((i % w) + x0 - bx, ((i / w) | 0) + z0 - bz);
  const goal = li(bx, bz);
  for (let guard = 0; open.length && guard < w * h; guard++) {
    // (a few hundred tiles, once a route: a linear pick is plenty)
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] + heur(open[i]) < cost[open[bi]] + heur(open[bi])) bi = i;
    const c = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    if (done[c]) continue;
    done[c] = 1;
    if (c === goal) {
      const out: number[] = [];
      for (let i = c; i >= 0; i = from[i]) out.push((((i / w) | 0) + z0) * N + (i % w) + x0);
      return out.reverse();
    }
    const cx = (c % w) + x0,
      cz = ((c / w) | 0) + z0;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx,
          nz = cz + dz;
        if (nx < x0 || nz < z0 || nx > x1 || nz > z1 || !free(nx, nz)) continue;
        if (dx && dz && (!free(cx + dx, cz) || !free(cx, cz + dz))) continue;
        const n = li(nx, nz),
          nc = cost[c] + (dx && dz ? Math.SQRT2 : 1);
        if (nc < cost[n]) {
          cost[n] = nc;
          from[n] = c;
          open.push(n);
        }
      }
  }
  return null;
}

/** Drop every tile the path can walk straight past (the line between its neighbours stays on free ground). */
function straighten(free: Free, tiles: number[]): number[] {
  const clear = (a: number, b: number) => {
    const ax = a % N,
      az = (a / N) | 0,
      bx = b % N,
      bz = (b / N) | 0;
    const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az)) * 2;
    for (let i = 1; i < n; i++) {
      const x = ax + ((bx - ax) * i) / n,
        z = az + ((bz - az) * i) / n;
      // (every tile a porter's width round the line touches, so it never shaves a building's or a tree's corner)
      for (const ox of [-0.3, 0.3]) for (const oz of [-0.3, 0.3]) if (!free(Math.round(x + ox), Math.round(z + oz))) return false;
    }
    return true;
  };
  const out = [tiles[0]];
  let i = 0;
  while (i < tiles.length - 1) {
    let j = tiles.length - 1;
    while (j > i + 1 && !clear(tiles[i], tiles[j])) j--;
    out.push(tiles[j]);
    i = j;
  }
  return out;
}
