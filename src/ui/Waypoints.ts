/**
 * Queued orders drawn for the selection: a line from each unit through every waypoint it has been
 * given with Shift. Shown while a unit has orders queued, or for all of them while Shift is held.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Input } from './Input';
import { Unit, orderPoint, type Order } from '../entities/Unit';

/** Past this many units the lines are a smear, not information. */
const MAX_LINES = 48;

const COLOR: Partial<Record<Order['type'], string>> = {
  move: '120,255,150',
  attackMove: '255,110,90',
  attack: '255,80,60',
  attackGround: '255,80,60',
  patrol: '110,180,255',
  follow: '110,180,255',
  build: '255,210,90',
  repair: '255,210,90',
  gather: '255,210,90',
  cast: '190,140,255',
};

const v = new THREE.Vector3();

export function drawWaypoints(ctx: CanvasRenderingContext2D, game: Game, input: Input) {
  let n = 0;
  ctx.lineWidth = 1.5;
  for (const e of game.selection) {
    if (!(e instanceof Unit) || e.dead || e.hidden || e.team !== game.localTeam) continue;
    if (!e.orderQueue.length && !input.shift) continue;
    if (++n > MAX_LINES) break;
    let from = input.toScreen(v.set(e.pos.x, e.pos.y, e.pos.z));
    for (let i = -1; i < e.orderQueue.length; i++) {
      const o = i < 0 ? e.order : e.orderQueue[i];
      const p = orderPoint(o);
      if (!p) continue;
      const to = input.toScreen(v.set(p.x, Math.max(0, game.map.heightAt(p.x, p.z)), p.z));
      const c = COLOR[o.type] ?? '200,200,200';
      ctx.strokeStyle = `rgba(${c},0.75)`;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(${c},0.95)`;
      ctx.fillRect(to.x - 2, to.y - 2, 4, 4);
      from = to;
    }
  }
}
