/**
 * Player pings: a mark on the map for one's allies (SC2's Alt+click). A ping travels as a `ping`
 * command so every machine gets it, but it changes nothing in the sim: applyCommand hands it to the
 * HUD, and only this queue holds it. Allies and observers see it as a flag over a pulsing ring, a
 * minimap blip in the pinger's colour and a short chime.
 *
 * Every rule here is presentation, so it may use the wall clock: a ping lives four seconds, and a
 * side gets three pings in five seconds (the sender is held to it, and a flood off the wire is
 * dropped on arrival).
 */
import type { XYZ } from '../core/vec';
import * as THREE from 'three';
import { Unit } from '../entities/Unit';
import type { Game } from '../core/Game';
import type { Team } from '../core/defs';
import { TEAM_CSS } from '../pixel/palette';

const LIFE = 4000;
const BURST = 3;
const WINDOW = 5000;

interface Ping {
  team: Team;
  x: number;
  z: number;
  born: number;
}

export class Pings {
  private list: Ping[] = [];
  private sent: number[] = [];
  private heard = new Map<Team, number[]>();
  private at = new THREE.Vector3();

  constructor(private game: Game) {}

  /** How many pings are up (tests). */
  get shown() {
    return this.list.length;
  }

  /** The local player pings (x, z): sent unless they've pinged too often. Returns whether it went. */
  send(x: number, z: number): boolean {
    const now = performance.now();
    if (!within(this.sent, now, BURST)) return false;
    this.game.issue({ k: 'ping', x, z });
    return true;
  }

  /** A ping arrived (applyCommand, on every machine): shown to the pinger's allies and to observers. */
  add(team: Team, x: number, z: number) {
    const g = this.game;
    const now = performance.now();
    let h = this.heard.get(team);
    if (!h) this.heard.set(team, (h = []));
    // one more than the sender's own limit, so lockstep jitter never drops an honest ping
    if (!within(h, now, BURST + 1)) return;
    if (!g.opts.spectate && !g.allied(team, g.localTeam)) return;
    this.list.push({ team, x, z, born: now });
    g.fx.ping(this.at.set(x, 0, z), TEAM_CSS[team]);
    g.sound.play('ping');
    // the pinger's nearest soldier salutes the flag, after a fashion (presentation only: reads positions,
    // writes nothing the sim sees)
    let best: Unit | null = null,
      bd = 12 * 12;
    for (const e of g.spatial.near(x, z, 12)) {
      if (!(e instanceof Unit) || e.team !== team || e.dead || e.hidden || e.isWorker || !e.model.root.visible) continue;
      const d = (e.pos.x - x) ** 2 + (e.pos.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (best) {
      g.fx.salute(best.pos, 1.9 + best.radius);
      g.say(best, 'ack');
    }
  }

  /** The flags and rings over the field (the HUD's overlay canvas). */
  draw(ctx: CanvasRenderingContext2D, toScreen: (p: XYZ) => { x: number; y: number; behind: boolean }) {
    if (!this.list.length) return;
    const now = performance.now();
    this.list = this.list.filter((p) => now - p.born < LIFE);
    const map = this.game.map;
    for (const p of this.list) {
      const age = (now - p.born) / 1000;
      const s = toScreen(this.at.set(p.x, Math.max(0, map.heightAt(p.x, p.z)), p.z));
      if (s.behind) continue;
      const x = Math.round(s.x),
        y = Math.round(s.y);
      const fade = Math.min(1, (LIFE / 1000 - age) / 0.6);
      ctx.globalAlpha = fade;
      // a flattened ring running out from the foot of the flag, three times
      for (const lag of [0, 0.4]) {
        if (age > 2.4) break;
        const t = ((age + lag) % 0.8) / 0.8;
        ctx.strokeStyle = TEAM_CSS[p.team];
        ctx.lineWidth = 2;
        ctx.globalAlpha = fade * (1 - t);
        ctx.beginPath();
        ctx.ellipse(x, y, 6 + t * 26, (6 + t * 26) * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = fade;
      // the flag drops in, then stands: an ink pole and a pennant in the pinger's colour
      const drop = age < 0.2 ? Math.round((0.2 - age) * 60) : 0;
      const top = y - 24 - drop;
      ctx.fillStyle = '#0c0a08';
      ctx.fillRect(x - 1, top - 1, 4, 26 + drop);
      ctx.fillRect(x + 1, top - 1, 15, 12);
      ctx.fillStyle = '#d8ccb0';
      ctx.fillRect(x, top, 2, 24 + drop);
      ctx.fillStyle = TEAM_CSS[p.team];
      const wave = Math.round(Math.sin(age * 9) * 1);
      ctx.beginPath();
      ctx.moveTo(x + 2, top);
      ctx.lineTo(x + 14, top + 4 + wave);
      ctx.lineTo(x + 2, top + 9);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** The minimap blips: a square ring running out from a dot, in the pinger's colour (`k` px per world unit). */
  drawMinimap(ctx: CanvasRenderingContext2D, k: number, px: number) {
    const now = performance.now();
    for (const p of this.list) {
      const age = (now - p.born) / 1000;
      const x = Math.round(p.x * k),
        y = Math.round(p.z * k);
      const t = (age % 0.8) / 0.8;
      const r = Math.round((4 + t * 14) * px);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = '#0c0a08';
      ctx.lineWidth = px * 3;
      ctx.strokeRect(x - r, y - r, r * 2, r * 2);
      ctx.strokeStyle = TEAM_CSS[p.team];
      ctx.lineWidth = px;
      ctx.strokeRect(x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0c0a08';
      ctx.fillRect(x - 3 * px, y - 3 * px, px * 6, px * 6);
      ctx.fillStyle = age % 0.4 < 0.2 ? '#f4ecd8' : TEAM_CSS[p.team];
      ctx.fillRect(x - 2 * px, y - 2 * px, px * 4, px * 4);
    }
  }
}

/** Record a ping at `now` in `times` if fewer than `n` fall in the last WINDOW ms. */
function within(times: number[], now: number, n: number) {
  while (times.length && now - times[0] > WINDOW) times.shift();
  if (times.length >= n) return false;
  times.push(now);
  return true;
}
