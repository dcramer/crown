/**
 * The Company of Zeroes as drawn over the field (docs/factions/ART-BIBLE.md §6), from the sim's plain state:
 * - the stakes (`Company.stakes`): a pennant with the coin sigil on a pole in a ring of stones, run up the pole
 *   when a new one goes in, lowered and hanging limp while a foe pulls at it (`pullT`), greyed while it doesn't
 *   link home, and a spyglass glinting over an observation post (`spotted`);
 * - over each squad (its lead man) or lone man: the rank's quiet bronze bars (`rank`), and one state mark (a white flag on
 *   the run home, pinned, suppressed, or a shield for cover), a glint where a man is bought back;
 * - a lit petard on its plank (seen when a Petardier strikes and runs: `retreating`), a barrage shell in the air
 *   (fx/companyFx.ts), and a drum where the Second Bridge Company comes on (its announcement's sight).
 * Two instanced draws for all of it: one on the ground among the bodies, one over everything. Nothing is written
 * back to the sim, and nothing here is read by it.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Effects } from '../fx/Effects';
import { ZERO, type Squad, type Stake } from '../core/Company';
import { NEUTRAL } from '../core/defs';
import { N, TILE, tc } from '../world/GameMap';
import { rand } from '../core/util';
import { PPU, UPU } from './Renderer';
import { QuadBatch } from './QuadBatch';
import { cellOf } from '../ui/hitbox';
import { TEAM_RAMPS } from '../pixel/palette';
import { GLOW } from '../pixel/lighting';
import { ATLAS_H, ATLAS_W, MARK, STAKE, type Cell, drawnBox, markCanvas } from '../pixel/companyMarks';

const VERT = /* glsl */ `
attribute vec4 aPos;  // x, y, z (the quad's foot, centred); side (0-8)
attribute vec4 aCell; // u0, v0, u1, v1
attribute vec4 aMisc; // w, h (world units); greyed; unused
varying vec2 vUv;
varying float vTeam;
varying float vGrey;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.x * aMisc.x, (position.y + 0.5) * aMisc.y, 0.0), 1.0);
  vUv = mix(aCell.xy, aCell.zw, uv);
  vTeam = aPos.w;
  vGrey = aMisc.z;
}`;
const FRAG = /* glsl */ `
uniform sampler2D map;
uniform vec3 uRamp[54];
uniform float uNight;
varying vec2 vUv;
varying float vTeam;
varying float vGrey;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  vec3 col = c.rgb;
  // the team placeholder ramp (#ff00f0..f5): the side's own colour, step for step
  if (c.r > 0.99 && c.g < 0.01 && c.b > 0.9) {
    int step = int(clamp(floor(c.b * 255.0 + 0.5) - 240.0, 0.0, 5.0));
    col = uRamp[int(vTeam + 0.5) * 6 + step];
    // a stake that doesn't link home: its cloth faded to dun
    if (vGrey > 0.5) col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), vec3(0.45, 0.42, 0.36), 0.35) * 0.85;
  }
  // after dark the pale greys over the heads (the hat, the shield, the white flag) a step brighter: the grade drains
  // them to the moonlit ground's slate, where the gilt and the tracers hold by their colour
  float chroma = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  float pale = step(0.3, dot(col, vec3(0.299, 0.587, 0.114))) * step(chroma, 0.25);
  col = mix(col, min(col * 1.45, vec3(1.0)), uNight * pale);
  gl_FragColor = vec4(col, 1.0);
}`;

function material(over: boolean) {
  const t = new THREE.CanvasTexture(markCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  const ramp: THREE.Vector3[] = [];
  for (let s = 0; s <= NEUTRAL; s++)
    for (let i = 0; i < 6; i++) {
      const v = (TEAM_RAMPS[s] ?? TEAM_RAMPS[NEUTRAL])[Math.min(i, TEAM_RAMPS[s].length - 1)];
      ramp.push(new THREE.Vector3(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255));
    }
  // on the ground: depth-tested with the bodies (pixel/sprites.ts); over: drawn over everything, like the old pips
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: t }, uRamp: { value: ramp }, uNight: over ? GLOW : { value: 0 } }, transparent: true, depthTest: !over, depthWrite: !over });
  // the marks over the heads write alpha 0, as the living bodies under them do (pixel/unitBatch.ts): the screen
  // grade takes them through the night as lightly as the men, or the gilt sank to the moonlit ground's slate
  if (over) {
    m.blending = THREE.CustomBlending;
    m.blendSrcAlpha = THREE.ZeroFactor;
    m.blendDstAlpha = THREE.ZeroFactor;
  }
  return m;
}

const snap = (v: number, px: number) => Math.round(v * px) / px;

/**
 * One instance: where its foot stands, which cell, whose colours. `px` is its pixels to the world unit: the field's
 * things (a stake, a petard, a shell) at the old art pixel, the marks over the men at the men's own (UPU), so a
 * badge's pixel is the size of the hat's under it (at PPU the cover shield stood as broad as the man).
 */
function put(b: QuadBatch, x: number, y: number, z: number, cell: Cell, team = 0, grey = false, px = PPU) {
  const o = b.next() * 12,
    d = b.d;
  const [cx, cy, cw, ch] = cell;
  d[o] = snap(x - (cw % 2) / (2 * px), px);
  d[o + 1] = snap(y, px);
  d[o + 2] = z;
  d[o + 3] = team;
  // the texture is flipped (canvas rows run down, v runs up): v0 is the cell's bottom edge
  d[o + 4] = cx / ATLAS_W;
  d[o + 5] = 1 - (cy + ch) / ATLAS_H;
  d[o + 6] = (cx + cw) / ATLAS_W;
  d[o + 7] = 1 - cy / ATLAS_H;
  d[o + 8] = cw / px;
  d[o + 9] = ch / px;
  d[o + 10] = grey ? 1 : 0;
  d[o + 11] = 0;
}

/** A stake as last drawn: when it went in (view seconds, -1 if it was there when first seen) and its pennant's drop. */
interface StakeLook {
  born: number;
  drop: number;
  seen: number;
  phase: number;
}

/** A lit petard on the ground. */
interface Petard {
  x: number;
  z: number;
  /** Game seconds it goes off. */
  at: number;
}

/** Things that cover a squad: what a mark is drawn over. */
const MAN_TOP = 2 / UPU;
/** How far to the side a squad man's head can still reach up into the marks (half the widest pair, and a man). */
const HEAD_REACH = 18 / PPU;

export class CompanyView {
  private ground: QuadBatch;
  private over: QuadBatch;
  private frameNo = 0;
  private t = 0;
  private stakes = new Map<Stake, StakeLook>();
  /** Each squad's head count as last drawn (a rise is a man bought back), and when it was last seen. */
  private heads = new Map<Squad, { n: number; seen: number }>();
  private sparks: { u: Unit; t: number }[] = [];
  /** Petardiers striking: whom each last went for, and whether it was running home a frame ago. */
  private sappers = new Map<Unit, { target: Entity | null; ran: boolean }>();
  private petards: Petard[] = [];
  private shellAt = { x: 0, y: 0, z: 0 };

  constructor(
    private g: Game,
    scene: THREE.Scene,
    private fx: Effects,
  ) {
    const mk = (over: boolean, order: number) => {
      const b = new QuadBatch(scene, material(over), [
        ['aPos', 4],
        ['aCell', 4],
        ['aMisc', 4],
      ]);
      b.mesh.renderOrder = order;
      return b;
    };
    // with the bodies (1), as the Rimeswarm's larvae; the marks over the sprites and flyers, as the pips were
    this.ground = mk(false, 1);
    this.over = mk(true, 40);
  }

  frame(dt: number) {
    const g = this.g,
      f = ++this.frameNo;
    this.t += dt;
    this.ground.begin();
    this.over.begin();
    if (g.companies.company.active) {
      this.drawStakes(f, dt);
      this.drawMen(f, dt);
      this.drawPetards();
      this.drawCalls(dt);
    }
    for (const s of this.fx.company.shells) {
      const p = this.fx.company.at(s, this.shellAt);
      if (g.fog.isVisible(p.x, p.z)) put(this.over, p.x, p.y, p.z, MARK.shell);
    }
    this.ground.finish();
    this.over.finish();
  }

  // ---------------------------------------------------------------------------

  private drawStakes(f: number, dt: number) {
    const g = this.g,
      co = g.companies.company;
    for (const s of co.stakes) {
      let l = this.stakes.get(s);
      const seen = s.team === g.viewTeam || g.fog.isVisible(s.x, s.z);
      // a stake that goes in where this machine sees it runs its pennant up the pole; one found standing doesn't
      if (!l) {
        const born = f > 1 && seen ? this.t : -1;
        this.stakes.set(s, (l = { born, drop: born < 0 ? 0 : 12, seen: f, phase: Math.random() * 6 }));
      }
      l.seen = f;
      if (!seen) continue;
      // a foe on it lowers the pennant, limp, as the pull runs (pullT climbs a second at a time: eased here)
      const pull = Math.min(1, s.pullT / ZERO.pull);
      const run = l.born < 0 ? 1 : Math.min(1, (this.t - l.born) / 1.6);
      const want = pull > 0 ? 12 * pull : 12 * (1 - run);
      l.drop += (want - l.drop) * Math.min(1, dt * 6);
      const flap = Math.floor(this.t * 3 + l.phase) & 1;
      const cell = pull > 0.05 ? STAKE.limp(l.drop) : STAKE.fly(l.drop, flap);
      // (on the site's north-west corner, where the old flag stood)
      const x = tc(s.tx) - 1,
        z = tc(s.tz) - 1;
      const y = g.map.heightAt(x, z);
      put(this.ground, x, y - 1 / PPU, z, cell, s.team, !s.linked);
      // an observation post: a spyglass over the pole, glinting now and then
      if (s.spotted) put(this.over, x + 0.25, y + 23 / PPU, z, MARK.spyglass[Math.floor(this.t * 1.5 + l.phase) % 4 === 0 ? 1 : 0]);
    }
    for (const [s, l] of this.stakes) if (l.seen !== f) this.stakes.delete(s);
  }

  /** The state a squad (or lone man) shows: the run home first, then pinned, suppressed, in cover. */
  private stateOf(men: readonly Unit[]): Cell | null {
    const co = this.g.companies.company;
    if (co.retreating(men[0])) return MARK.retreat[Math.floor(this.t * 4) & 1];
    let sup = false,
      cover = 0;
    for (const m of men) {
      if (co.pinned(m)) return MARK.pinned;
      if (co.suppressed(m)) sup = true;
      if (co.inCover(m)) cover++;
    }
    if (sup) return MARK.suppressed;
    // the squad in cover when most of it is, shown only on a squad the player has selected, where it's acted on
    // (over every squad in cover, an army stood under a field of grey shields)
    return cover * 2 > men.length && men.some((m) => m.selected) ? MARK.cover : null;
  }

  /**
   * A man's drawn top as seen from (x, z): how high a mark standing there must be to clear it on screen, or −∞
   * for a man off to the side. Over the whole squad, so the badge rides on the group's top, never inside it.
   * The top is the frame's first opaque row (a prone pinned man, a rider, the Arbalest board as drawn), not his
   * stature, which stood some 10 art px over the hat; a step of depth is a step of height on screen (the
   * PixelCamera's y − z).
   */
  private headTop(m: Unit, x: number, z: number) {
    const r = this.g.view!.look(m)!.model,
      p = r.root.position,
      s = r.sprite;
    if (Math.abs(p.x - x) > HEAD_REACH) return -Infinity;
    // (unit sheets are at the units' density, UPU, as ui/hitbox.ts reads them: at PPU every mark rode a man's height too high)
    const top = s ? s.dy + (s.sheet.ay - cellOf(s.sheet, s.col, s.row).y0) / UPU : m.height;
    return p.y + top - (p.z - z);
  }

  private drawMen(f: number, dt: number) {
    const g = this.g,
      co = g.companies.company,
      view = g.view!;
    for (const p of g.players) {
      const coin = p.faction === 'coin';
      for (const u of p.units) {
        if (u.dead || u.hidden) continue;
        const sq = co.squadOf(u);
        if (coin && u.key === 'sapper') this.watchSapper(u);
        if (sq) {
          if (sq.men[0] !== u) continue;
          const h = this.heads.get(sq);
          if (h && sq.men.length > h.n) for (let i = h.n; i < sq.men.length; i++) this.sparks.push({ u: sq.men[i], t: 0 });
          this.heads.set(sq, { n: sq.men.length, seen: f });
        }
        // only a man this machine sees (the fog and Looks' rules: shown is visible and not hidden)
        if (!view.shown(u)) continue;
        // foes of any people may be suppressed or pinned; only the company has chevrons, cover and the run home
        const state = coin ? this.stateOf(sq ? sq.men : [u]) : co.suppressed(u) ? (co.pinned(u) ? MARK.pinned : MARK.suppressed) : null;
        const rank = u.rank ? MARK.rank[Math.min(4, u.rank)] : null;
        if (!state && !rank) continue;
        const at = view.look(u)!.model.root.position;
        let y = this.headTop(u, at.x, at.z);
        if (sq) for (const m of sq.men) if (m !== u && view.shown(m)) y = Math.max(y, this.headTop(m, at.x, at.z));
        y += MAN_TOP;
        // side by side over the head, a pixel apart: the state mark to the left of the badge (each cell set so
        // its drawn pixels, not the cell, land there)
        if (state && rank) {
          const sb = drawnBox(state),
            rb = drawnBox(rank);
          const left = -Math.floor((sb[2] + 1 + rb[2]) / 2);
          put(this.over, at.x + (left - sb[0] + state[2] / 2) / UPU, y, at.z, state, 0, false, UPU);
          put(this.over, at.x + (left + sb[2] + 1 - rb[0] + rank[2] / 2) / UPU, y, at.z, rank, 0, false, UPU);
        } else put(this.over, at.x, y, at.z, (state ?? rank)!, 0, false, UPU);
      }
    }
    for (const [sq, h] of this.heads) if (h.seen !== f) this.heads.delete(sq);
    // a glint on each man bought back
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.t += dt;
      const k = Math.floor(s.t * 7);
      if (k >= 4 || s.u.dead) {
        this.sparks.splice(i, 1);
        continue;
      }
      if (!view.shown(s.u)) continue;
      const at = view.look(s.u)?.model.root.position;
      if (at) put(this.over, at.x, at.y + s.u.height * 0.5, at.z, MARK.spark[k], 0, false, UPU);
    }
  }

  /**
   * A Petardier lights its petard on its mark and runs (Company.petard): the view sees the run begin beside the
   * thing it was going for, and lays the petard there for the fuse's length.
   */
  private watchSapper(u: Unit) {
    const co = this.g.companies.company;
    let w = this.sappers.get(u);
    if (!w) this.sappers.set(u, (w = { target: null, ran: false }));
    const ran = co.retreating(u);
    if (ran && !w.ran && w.target && !w.target.dead && w.target.distTo(u.pos.x, u.pos.z) < u.stats.range * TILE + TILE * 1.5) {
      const t = w.target;
      // (at the near edge of a building, between it and the man: on its middle the plank hid under the roof)
      const d = Math.hypot(t.pos.x - u.pos.x, t.pos.z - u.pos.z) || 1;
      const reach = Math.max(0, t.distTo(u.pos.x, u.pos.z));
      const k = Math.min(1, (d - reach) / d);
      this.petards.push({ x: t.pos.x + (u.pos.x - t.pos.x) * (1 - k) * 0.85, z: t.pos.z + (u.pos.z - t.pos.z) * (1 - k) * 0.85, at: this.g.time + ZERO.petard.fuse });
    }
    w.ran = ran;
    w.target = u.order.type === 'attack' ? u.order.target : ran ? null : w.target;
  }

  private drawPetards() {
    const g = this.g;
    for (const [u] of this.sappers) if (u.dead || u.removed) this.sappers.delete(u);
    for (let i = this.petards.length - 1; i >= 0; i--) {
      const p = this.petards[i];
      const left = p.at - g.time;
      if (left <= 0) {
        this.petards.splice(i, 1);
        continue;
      }
      if (!g.fog.isVisible(p.x, p.z)) continue;
      const y = g.map.heightAt(p.x, p.z);
      put(this.ground, p.x, y, p.z + 0.4, MARK.petard[Math.min(3, Math.floor((1 - left / ZERO.petard.fuse) * 4))]);
      // the fuse spits sparks as it burns
      if (Math.random() < 0.5) this.fx.glow.spawn({ x: p.x + rand(0, 0.5), y: y + 1.3, z: p.z + 0.45, vx: rand(-1, 1), vy: rand(1, 2.5), vz: 0, life: rand(0.15, 0.3), size: 0.1, r: 6, g: 3.6, b: 1, gravity: 8 });
    }
  }

  /**
   * The Second Bridge Company on the road: its announcement shows every side the road's end for its warning and
   * ten seconds past (Company.callIn: `reveal` 40, `r` 6). While a side holds the Lairbreaker Contract, a sight of
   * that shape at the map's edge is the drum's place, beating till the company arrives.
   */
  private drawCalls(dt: number) {
    const g = this.g,
      co = g.companies.company;
    if (!co.contract.includes('lairbreaker')) return;
    const edge = 14 * TILE,
      W = N * TILE;
    for (const s of g.sites.sights) {
      if (s.team !== g.viewTeam || s.r !== 6 || s.until - g.time <= 10 || s.until - g.time > 40) continue;
      if (Math.min(s.x, s.z, W - s.x, W - s.z) > edge || !g.fog.isVisible(s.x, s.z)) continue;
      const y = g.map.heightAt(s.x, s.z);
      put(this.over, s.x, y + 1.2 + (Math.floor(this.t * 4) & 1 ? 1 / PPU : 0), s.z, MARK.drum[Math.floor(this.t * 4) & 1]);
      // road dust thickening as they come
      const near = 1 - (s.until - g.time - 10) / 30;
      if (Math.random() < dt * (2 + near * 8)) this.fx.dust({ x: s.x + rand(-1.5, 1.5), y, z: s.z + rand(-1.5, 1.5) }, 1 + near);
    }
  }
}
