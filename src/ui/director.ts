/**
 * Watching a battle, the camera goes where things happen (Watch a Battle parked on one base for minutes): the
 * biggest fight, else the biggest army on the march, else each side's seat in turn. Once the viewer moves the
 * view by any means (a drag, keys, the edge, the minimap, a side's button, following a unit), it stands back
 * until the view has been left alone a while. View only: it reads the sim and moves the camera.
 */
import type { Game } from '../core/Game';
import type { Unit } from '../entities/Unit';
import { N, TILE } from '../world/GameMap';

/** How often it looks again for the action, and how long it stands back after the viewer moves the view (ms). */
const LOOK = 2500;
const HANDS_OFF = 30_000;
/** A seat is looked at this long when nothing is happening anywhere. */
const TOUR = 12_000;
/** The coarse grid it counts in: cells of this many tiles. */
const CELL = 12;
const C = Math.ceil(N / CELL);

export class Director {
  /** The rig's target last frame: a change it didn't make is the viewer's. */
  private last = { x: NaN, z: NaN };
  /** Frames to let the rig settle (its clamp to the map's edge) after a move of its own, and at the start. */
  private grace = 30;
  /** The rig's move count after the director's own last move: a send since then is the viewer's, grace or not. */
  private mine = -1;
  private handsOffUntil = 0;
  private nextLook = 0;
  private toured = 0;
  private seat = 0;
  private n = new Float64Array(C * C);
  private sx = new Float64Array(C * C);
  private sz = new Float64Array(C * C);

  constructor(private game: Game) {}

  /** Each frame while watching (ObserverControls.update). */
  update(now: number) {
    const rig = this.game.rig;
    const t = rig.target;
    // the grace lets the rig settle its own clamp after a move, but a jump the viewer makes in it still counts
    // (the opening's grace is the game's own placing of the camera: those sends aren't the viewer's)
    if (this.mine < 0 && this.grace <= 2) this.mine = rig.moves;
    const sent = this.mine >= 0 && rig.moves !== this.mine;
    if (sent) this.mine = rig.moves;
    if (this.grace > 0 && !sent) this.grace--;
    else if (sent || Math.abs(t.x - this.last.x) > 0.01 || Math.abs(t.z - this.last.z) > 0.01) this.handsOffUntil = now + HANDS_OFF;
    this.last.x = t.x;
    this.last.z = t.z;
    if (now < this.handsOffUntil || now < this.nextLook) return;
    this.nextLook = now + LOOK;
    const g = this.game;
    const fight = this.densest((u) => !!u.target && !u.target.dead && !g.allied(u.target.team, u.team));
    const march = fight ? null : this.densest((u) => !u.isWorker && (u.order.type === 'move' || u.order.type === 'attackMove' || u.order.type === 'patrol'), 4);
    const spot = fight ?? march;
    if (spot) return this.go(spot.x, spot.z);
    if (now - this.toured < TOUR) return;
    this.toured = now;
    const sides = g.players.filter((p) => !p.defeated);
    const p = sides[this.seat++ % Math.max(1, sides.length)];
    const at = p?.buildings.find((b) => !b.dead && b.def.seat) ?? p?.buildings.find((b) => !b.dead);
    if (at) this.go(at.pos.x, at.pos.z);
  }

  /** The middle of the thickest knot of units passing `test` (a cell and its eight neighbours), if it holds `min`. */
  private densest(test: (u: Unit) => boolean, min = 3) {
    const { n, sx, sz } = this;
    n.fill(0);
    sx.fill(0);
    sz.fill(0);
    for (const p of this.game.players)
      for (const u of p.units) {
        if (u.dead || u.hidden || !test(u)) continue;
        const i = Math.min(C - 1, Math.floor(u.pos.z / TILE / CELL)) * C + Math.min(C - 1, Math.floor(u.pos.x / TILE / CELL));
        n[i]++;
        sx[i] += u.pos.x;
        sz[i] += u.pos.z;
      }
    let best = -1,
      bn = 0,
      bx = 0,
      bz = 0;
    for (let cz = 0; cz < C; cz++)
      for (let cx = 0; cx < C; cx++) {
        if (!n[cz * C + cx]) continue;
        let k = 0,
          x = 0,
          z = 0;
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const ax = cx + dx,
              az = cz + dz;
            if (ax < 0 || az < 0 || ax >= C || az >= C) continue;
            const j = az * C + ax;
            k += n[j];
            x += sx[j];
            z += sz[j];
          }
        if (k > bn) {
          best = cz * C + cx;
          bn = k;
          bx = x / k;
          bz = z / k;
        }
      }
    return best >= 0 && bn >= min ? { x: bx, z: bz } : null;
  }

  /** Near, the view glides there; far, it cuts (a pan across the whole map is no use to anyone). */
  private go(x: number, z: number) {
    const rig = this.game.rig;
    // framed as a selection is (Input.centerOn): a little south, for the bar at the foot
    z += 6;
    const far = Math.hypot(x - rig.focus.x, z - rig.focus.z) > this.game.renderer.viewSize.w;
    if (far) rig.jumpTo(x, z);
    else rig.lookAt(x, z);
    this.grace = 2;
    this.mine = rig.moves;
  }
}
