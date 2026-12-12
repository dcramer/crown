/**
 * Every entity's look: its model and selection mark, made the first frame it is drawn and dropped once the sim
 * lets it go. Each frame poses them from the sim's plain state (where it stands, whether it is inside, its
 * stage, its hurt, its dying) and lets off the smoke, fire and motes that go with it. The sim never sees any
 * of it; a headless game has none.
 */
import { herder } from '../core/Flocks';
import { WRECK } from '../core/Wrecks';
import { isMarket } from '../core/Market';
import { denGrade } from '../core/Dens';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';
import { Building, DYING } from '../entities/Building';
import { NEUTRAL, ageSteps, tableOf, type Make, type ResearchKey, type Team } from '../core/defs';
import { seamYield } from '../core/Seams';
import { carriesRelic, relicsAt } from '../core/Relics';
import { Vec3 } from '../core/vec';
import { rand } from '../core/util';
import { powered } from '../core/Well';
import { veinLook } from '../core/Veins';
import { stuffOf } from '../core/stature';
import { isCamp } from '../core/Carry';
import { HAUL } from '../pixel/haul';
import { TILE } from '../world/GameMap';
import { strikes, type Stage } from '../pixel/mwBuildings';
import { STRIKES } from '../pixel/hero/strike';
import { campLoad } from '../pixel/campWagon';
import { PACK } from '../core/Companies';
import { GNASH } from '../core/Gnash';
import type { Effects } from '../fx/Effects';
import type { Titan } from '../fx/ultimateFx';
import { TITANS } from '../pixel/sprites';
import { rooting, rootingFx, shiftFx } from './elmsLook';
import { colonyFx, colonyStage } from './rimeLook';
import { iconCell } from '../pixel/strategic';
import type { BatchSheet, UnitSprites } from '../pixel/unitBatch';
import type { Art, BuildingModel, Model, RingKind } from './model';
import { SelectMarks, type MarkKind } from './SelectMarks';
import { HeroRings } from './HeroRings';
import { PPU, UPU } from './Renderer';
import { coinLook } from './companyLook';
import { poseStatus } from './statusLook';

export interface Look {
  readonly e: Entity;
  model: Model;
  /**
   * Where the bar hangs (ui/fieldBars.ts, at position.y + scale.y): never drawn. A unit's is its tag over its head,
   * the bar and the selection's brackets together: position the tag's middle just over the body's drawn top, scale.x
   * its breadth, scale.y 0. A building's stands on its south edge, as tall and wide as the drawn building.
   */
  readonly ring: THREE.Object3D;
  /** The mark's colour, as this machine sees the side. */
  readonly kind: RingKind;
  /** What the model was made for: a building rebuilds its look when it upgrades or its walls join. */
  key: string;
  links: number;
  /** The last hit it flashed for. */
  hitAt: number;
  /** A building's drawn stage and soot (as last seen), its smoke's clock, and where it burns. */
  stage: Stage;
  soot: number;
  emitT: number;
  firePts: Vec3[] | null;
}

const at = new Vec3();
/** The order a hurt building's fire points catch (they run west to east across its face). */
const FIRE_ORDER = [1, 4, 2, 5, 0, 3];

/** A sheet cell's drawn box (its opaque pixels, in the cell's art pixels), read once. */
const boxes = new WeakMap<BatchSheet, { x0: number; x1: number; y0: number }[]>();
function drawnBox(sh: BatchSheet, row: number, col: number) {
  let cells = boxes.get(sh);
  if (!cells) boxes.set(sh, (cells = []));
  let b = cells[row * sh.cols + col];
  if (b) return b;
  const { fw, fh } = sh;
  const a = sh.canvas.getContext('2d')!.getImageData(col * fw, row * fh, fw, fh).data;
  let x0 = fw,
    x1 = 0,
    y0 = fh;
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++)
      if (a[(y * fw + x) * 4 + 3] >= 128) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
      }
  // (an empty cell: a man's box on the anchor)
  b = x1 > x0 ? { x0, x1, y0 } : { x0: sh.ax - 6, x1: sh.ax + 6, y0: sh.ay - 20 };
  cells[row * sh.cols + col] = b;
  return b;
}

/** Whether two boxes (left, top, right, bottom) overlap. */
const meets = (x0: number, y0: number, x1: number, y1: number, l: number, t: number, r: number, b: number) => l < x1 && x0 < r && t < y1 && y0 < b;
/** On a whole art pixel, so nothing shimmers as it moves. */
const snap = (v: number) => Math.round(v * PPU) / PPU;
const place = (o: THREE.Object3D, p: Vec3) => o.position.set(snap(p.x), snap(p.y), snap(p.z));

export class Looks {
  private all = new Map<Entity, Look>();
  /** Titans already seen to fall (their fall is played once, fx/ultimateFx.ts `titanFalls`). */
  private felled = new WeakSet<Unit>();

  constructor(
    private g: Game,
    private scene: THREE.Scene,
    private sprites: UnitSprites,
    private art: Art,
    private fx: Effects,
  ) {
    this.heroes = new HeroRings(scene);
    this.marks = new SelectMarks(scene);
  }
  private marks: SelectMarks;
  private heroes: HeroRings;

  /** A vein's look turned spent (its top-left tile): the ground's spoil follows it (render/GameView.ts sets it). */
  veinSpent?: (tx: number, tz: number) => void;
  /** A crowd or the 1× view: units' bars go thin (ui/fieldBars.ts; render/GameView.ts sets it each frame). */
  compact = false;
  /**
   * The selection's tags run into each other on screen (SC2's big army): its units drop their brackets and their bars
   * alone carry the mark, framed in its colour (ui/fieldBars.ts). Decided each frame from the tags themselves, at
   * whatever zoom: at 1× a packed army's corners and bars were a lattice no one could read man by man.
   */
  crowded = false;
  /** The far zooms: units draw as strategic blips (pixel/unitBatch.ts), whose light outline is a selected one's mark. */
  far = false;
  /** This frame's selected and drawn, marked once the selection's crowding is known. */
  private chosen: Look[] = [];
  /** Their tags on screen, in art pixels (y down it): middle, row, half breadth; sorted by left edge in `order`. */
  private tx = new Float64Array(64);
  private ty = new Float64Array(64);
  private th = new Float64Array(64);
  private order: number[] = [];
  private hit: boolean[] = [];
  private byLeft = (a: number, b: number) => this.tx[a] - this.th[a] - (this.tx[b] - this.th[b]);
  /** The entity last right-clicked, blinking its mark in the order's colour (SC2's target flash). */
  private blink: { e: Entity | null; kind: MarkKind; t: number } = { e: null, kind: 'enemy', t: 0 };

  /** At 2× and under the marks' lines go two of the units' pixels wide (render/GameView.ts sets it each frame). */
  set wide(v: boolean) {
    this.marks.wide = v;
  }

  /** An order sent to (x, z): a ring shrinks onto the spot. */
  cue(x: number, z: number, kind: MarkKind) {
    this.marks.cue(x, Math.max(-0.05, this.g.map.heightAt(x, z)), z, kind);
  }

  /** An order sent at `e`: its mark blinks in the order's colour. */
  flash(e: Entity, kind: MarkKind) {
    this.blink.e = e;
    this.blink.kind = kind;
    this.blink.t = 0;
  }

  of(e: Entity): Look | undefined {
    return this.all.get(e);
  }

  /** Pose every look for this drawn frame (`dt` the view's: zero while paused; `real` the wall clock's, for order cues). */
  frame(dt: number, real = dt) {
    const g = this.g;
    this.marks.begin(real);
    this.heroes.begin();
    for (const e of g.entities) {
      if (e.removed) continue;
      const l = this.all.get(e) ?? this.make(e);
      if (e instanceof Unit) this.unit(l, e, dt);
      else this.building(l, e as Building, dt);
      // a hero's ground ring wherever its body is drawn (render/HeroRings.ts), as the selection mark is
      if (e instanceof Unit && e.def.hero && !e.dead && l.model.sprite && l.model.root.visible && !this.far) this.heroRing(l);
      const sel = e.selected && !e.dead;
      if (sel && l.model.root.visible && !(this.far && e instanceof Unit)) this.chosen.push(l);
      l.model.setSelected?.(sel);
      if (l.model.sprite) l.model.sprite.picked = sel;
      if (e.lastHitTime !== l.hitAt) {
        l.hitAt = e.lastHitTime;
        l.model.flash?.();
      }
    }
    this.crowded = this.crowding();
    for (const l of this.chosen) this.mark(l, l.e, l.kind, undefined, !this.crowded);
    this.chosen.length = 0;
    const b = this.blink;
    if (b.e) {
      b.t += real;
      const l = this.all.get(b.e);
      if (!l || b.e.dead || b.t > 1) b.e = null;
      else if (SelectMarks.blink(b.t) && l.model.root.visible && !(this.far && b.e instanceof Unit)) this.mark(l, b.e, b.kind, this.marks.wide ? 3 : 2);
    }
    for (const l of this.all.values()) if (l.e.removed) this.drop(l);
    this.marks.finish();
    this.heroes.finish();
  }

  /**
   * Whether the selection's tags run into each other on screen: a tag clashes when another's bar or bracket lines
   * come within three screen pixels of its bar, too close for the eye to tell whose is whose. The tags scale with the
   * zoom but the bars' height and that gap don't, so a packed army clashes at 1× and stands clear at 3×.
   * Crowded once more than a third of the tags clash, and no longer once under a quarter do, so an army marching in
   * and out of its ranks doesn't flicker between the two; a new zoom decides afresh.
   */
  private crowding() {
    const tags = this.chosen,
      o = this.order,
      hit = this.hit;
    if (tags.length > this.tx.length) {
      const c = tags.length * 2;
      (this.tx = new Float64Array(c)), (this.ty = new Float64Array(c)), (this.th = new Float64Array(c));
    }
    const X = this.tx,
      Y = this.ty,
      H = this.th;
    let n = 0;
    for (const l of tags) {
      if (!l.model.sprite) continue;
      const r = l.ring;
      X[n] = r.position.x * PPU;
      Y[n] = (r.position.z - r.position.y) * PPU;
      H[n] = (r.scale.x / 2) * PPU;
      o[n] = n++;
    }
    o.length = n;
    if (n < 3) return false;
    o.sort(this.byLeft);
    hit.length = n;
    hit.fill(false);
    const scale = this.g.renderer.scale,
      px = 1 / scale,
      held = this.crowded && scale === this.crowdScale;
    this.crowdScale = scale;
    this.gap = 3 * px;
    this.bh = ((this.compact ? 2 : 3) / 2) * px;
    this.short = this.g.selection.length > 24;
    // (a bracket reaches at most five art pixels under its row: farther apart in depth, neither can touch the other)
    const deep = 6 + this.bh + this.gap;
    // (settled once enough clash: more than a third, or while held a quarter)
    const need = held ? Math.ceil(n / 4) : Math.floor(n / 3) + 1;
    let clash = 0;
    for (let i = 0; i < n; i++) {
      const a = o[i],
        ax = X[a],
        ay = Y[a],
        aH = H[a];
      for (let j = i + 1; j < n; j++) {
        const b = o[j],
          bx = X[b],
          by = Y[b],
          bH = H[b];
        if (bx - bH > ax + aH + this.gap) break;
        if ((hit[i] && hit[j]) || Math.abs(by - ay) > deep) continue;
        if (!this.reaches(ax, ay, aH, bx, by, bH, px) && !this.reaches(bx, by, bH, ax, ay, aH, px)) continue;
        if (!hit[i]) (hit[i] = true), clash++;
        if (!hit[j]) (hit[j] = true), clash++;
        if (clash >= need) return true;
      }
    }
    return false;
  }
  private crowdScale = 0;
  private gap = 0;
  private bh = 0;
  private short = false;

  /** Whether the tag at (ox, oy), `oH` each side, has its bar or a bracket line within the gap of the bar at (x, y). */
  private reaches(x: number, y: number, H: number, ox: number, oy: number, oH: number, px: number) {
    const g = this.gap;
    // the bar between the corners (ui/fieldBars.ts), its row's middle at the tag's
    const w = Math.max(3 * px, H - 4) + g,
      x0 = x - w,
      x1 = x + w,
      y0 = y - this.bh - g,
      y1 = y + this.bh + g;
    const ow = Math.max(3 * px, oH - 4);
    if (meets(x0, y0, x1, y1, ox - ow, oy - this.bh, ox + ow, oy + this.bh)) return true;
    // its top corners: an arm along the top and one down the side, half an art pixel over the row (Looks.mark)
    const A = this.marks.arm(oH, this.short),
      l = this.marks.wide ? 2 : 1,
      t = oy - 0.5;
    const L = ox - oH,
      R = ox + oH;
    return (
      meets(x0, y0, x1, y1, L, t, L + A, t + l) ||
      meets(x0, y0, x1, y1, L, t, L + l, t + A) ||
      meets(x0, y0, x1, y1, R - A, t, R, t + l) ||
      meets(x0, y0, x1, y1, R - l, t, R, t + A)
    );
  }

  /** A selected entity's ellipse: just outside a unit's team ring, or round a building's base; `box` adds a unit's brackets. */
  private mark(l: Look, e: Entity, kind: MarkKind = l.kind, w?: number, box = false) {
    const s = l.model.sprite;
    if (s) {
      // centred on the team ring (unitBatch.ts BASE_VERT, 6 art pixels tall), clear of it all round
      const p = l.model.root.position;
      // a flyer's round its shadow on the ground (pixel/sprites.ts), as SC2 draws it: at the flyer's own height the
      // body, drawn over everything, hid it
      const y = s.air ? 0 : p.y - 0.05;
      this.marks.put(p.x + 0.1, y, p.z, (s.baseW + 8) / 2 / UPU, 6 / UPU, kind, w);
      // and the top corners of its box over the head, which a crowd can't hide: the tag's, round its bar
      const r = l.ring;
      if (box) this.marks.brackets(r.position.x, r.position.y + 0.5 / UPU, r.position.z, r.scale.x / 2, kind, this.g.selection.length > 24);
      return;
    }
    const b = e as Building;
    const S = b.size * TILE;
    // round the drawn art, not the footprint (generated buildings stand narrower than it): its sides just past
    // the eaves, its near arc just under the foot, its far arc behind the walls. Centred on the foot, the mark
    // hung its whole front half out on the ground before the building.
    const span = l.model.root.userData.span as { x: number; w: number } | undefined;
    const rx = span ? Math.min(S * 0.62, span.w / 2 + 0.35) : S * 0.62,
      ry = rx * 0.42;
    this.marks.put(b.cx + (span?.x ?? 0), 0, b.cz + S / 2 - ry * 0.55, rx, ry, kind, w);
  }

  private heroRing(l: Look) {
    const s = l.model.sprite!,
      p = l.model.root.position;
    this.heroes.put(s, p.x + 0.1, s.air ? 0 : p.y - 0.05, p.z, this.g.renderer.scale);
  }

  private make(e: Entity): Look {
    const g = this.g;
    let model: Model;
    if (e instanceof Unit) {
      model = this.art.unit(e.key, tableOf(e.faction), drawnSide(e), unitVariant(e) || undefined);
      if (model.sprite) model.sprite.icon = iconCell(e);
    } else {
      const links = this.linksOf(e as Building);
      model = this.art.building((e as Building).key, tableOf(e.faction), drawnTeam(e as Building, links), links);
    }
    const t = e.team;
    const ring = new THREE.Object3D();
    const kind: RingKind = t === NEUTRAL ? 'neutral' : t === g.localTeam ? 'own' : g.allied(t, g.localTeam) ? 'ally' : 'enemy';
    const l: Look = { e, model, ring, kind, key: e instanceof Unit ? unitVariant(e) : '', links: 0, hitAt: e.lastHitTime, stage: 'built', soot: 1, emitT: 0, firePts: null };
    if (e instanceof Unit) this.show(l); else this.dress(l, e as Building, model as BuildingModel);
    this.all.set(e, l);
    return l;
  }

  private show(l: Look) {
    this.scene.add(l.model.root);
    if (l.model.sprite) this.sprites.add(l.model.sprite);
  }

  private drop(l: Look) {
    const e = l.e;
    // the sim let the fallen go; the drawn body lingers on the field, then leaves its bones
    if (e instanceof Unit && e.dead && e.anim.dead > 0) {
      const bones = e.def.domain === 'land' && e.key !== 'siege';
      const where = e.pos.clone();
      const wrought = stuffOf(e) === 'wrought';
      this.art.corpse(l.model, bones ? () => this.fx.bones(where, wrought) : null);
    }
    this.scene.remove(l.model.root);
    this.all.delete(e);
  }

  private unit(l: Look, u: Unit, dt: number) {
    const g = this.g,
      m = l.model;
    place(m.root, u.pos);
    m.root.visible = !u.hidden && (u.team === g.viewTeam || g.isVisible(u));
    if (u.dead) {
      if (TITANS.has(u.key) && m.root.visible && !this.felled.has(u)) {
        this.felled.add(u);
        this.fx.titanFalls(u.pos, u.key as Titan);
      }
      // a body in the Galvanic Colossus's claws hangs where they hold it (fx/clawLift.ts), drawn among the living
      // until it lands (the fallen draw under every living unit: it was lost behind the Colossus) with no base
      const held = this.fx.lifts.active && this.fx.lifts.place(g, u, at.copy(u.pos));
      if (held) place(m.root, at);
      m.animate(dt, u.anim);
      if (held && m.sprite) {
        m.sprite.dead = 0;
        m.sprite.base = false;
      }
      return;
    }
    if (u.hidden) return;
    // a unit redrawn in a new look (an Empire unit's Age kit, a relic lifted or laid down, a Trebuchet packing)
    const variant = unitVariant(u);
    if (variant !== l.key) {
      const vis = m.root.visible;
      this.scene.remove(m.root);
      l.model = this.art.unit(u.key, tableOf(u.faction), drawnSide(u), (l.key = variant) || undefined);
      place(l.model.root, u.pos);
      l.model.root.visible = vis;
      this.show(l);
      return;
    }
    m.setForm?.(u.burrowed ? 'burrow' : u.seer ? 'seer' : '');
    m.animate(dt, u.anim);
    // your own hidden Thornwild show faintly so you can still find them (at 0.62 they were ghosts on the woods'
    // edge, grey-green on grey-green; a light fade keeps the cue and the figure)
    // (not a flyer: drawn high over open ground, its veil read as a see-through glitch in battle reviews)
    // (a Night Elm in Shademeld at 0.78: the unit shader rims it in lavender, unitBatch.ts)
    const veiled = u.concealed && u.def.domain !== 'air' && u.team === g.localTeam && !g.opts.spectate;
    // (a Stealth Boar flickers between 0.61 and 0.69, where unitBatch.ts rims it in Bitterium ash)
    const boar = veiled && u.faction === 'horn' && u.key === 'cavalry';
    m.sprite!.opacity = !veiled ? 1 : u.faction === 'wild' ? 0.78 : boar ? 0.65 + 0.04 * Math.sin(performance.now() / 70 + u.id * 1.7) : 0.8;
    if (!m.root.visible) return;
    this.tag(l, u);
    if (boar && Math.random() < dt * 4) this.fx.magicMote(u.aimPoint(at), 'horn');
    shiftFx(g, this.fx, u, dt);
    poseStatus(g, u, m.sprite!, this.fx, dt);
    if (u.bloodrageUntil > g.time && Math.random() < dt * 8) this.fx.rageMote(u.aimPoint(at));
  }

  /**
   * A unit's tag over its head (`Look.ring`): its middle on the row just over the body's drawn top, so a titan's or a
   * lifted flyer's is at its own top and a burrowed one's at its mound (the idle frame's box, or the current one's
   * while dug in); as wide as its ring's box, a big body's breadth, or room for the bar between the brackets' corners.
   * The bar hung off the ring's box by stature sat mid-body on titans and flyers, and under their brackets.
   */
  private tag(l: Look, u: Unit) {
    const s = l.model.sprite!,
      p = l.model.root.position;
    const d = drawnBox(s.sheet, s.row, u.burrowed ? s.col : 0);
    const w = d.x1 - d.x0;
    const hw = Math.max(Math.max(0.7, u.def.radius * 2.2 + 0.1) / 2, (0.3 * w) / UPU, 7 / UPU) + 1 / UPU;
    // over the drawn body's middle on a beast or a titan, which can stand well off its anchor; over a man's anchor,
    // which a spear or a bow held out would pull aside
    const cx = w > 32 ? ((d.x0 + d.x1) / 2 - s.sheet.ax) / UPU : 0;
    l.ring.position.set(p.x + s.dx + cx, p.y + s.dy + (s.sheet.ay - d.y0 + 1.5) / UPU, p.z + 0.01);
    l.ring.scale.set(2 * hw, 0, 1);
  }

  /**
   * A building's look beyond its key: a wall's or a House's links, and for the Empire its side's Age in the
   * high bits (hero/empire.ts), with a Monastery's housed relics in the low ones.
   */
  private linksOf(b: Building) {
    // (a Market Road's village draws its stalls)
    if (b.key === 'village') return isMarket(this.g, b) ? 1 : 0;
    if (b.neutral) return featureLinks(this.g, b);
    const low = b.key === 'wall' || b.key === 'farm' ? b.links : 0;
    // (a Council Mass Exactor's Mark II is drawn as its variant)
    if (b.faction !== 'crown') return low || (b.key === 'mineworks' && b.mark2 ? 1 : 0);
    const r = this.g.players[b.team]?.researched;
    return ((r ? ageSteps(r) : 0) << 4) | (b.key === 'arcane' ? Math.min(3, relicsAt(this.g, b)) : low);
  }

  /** A building's fresh model: placed, its mark fitted round it, its fire points found on the sprite. */
  private dress(l: Look, b: Building, m: BuildingModel) {
    l.key = b.key;
    l.links = this.linksOf(b);
    place(m.root, b.pos);
    m.root.rotation.y = b.facing;
    m.setStage(l.stage);
    if (l.soot < 1) m.setTint(l.soot);
    // the whole drawn building's box, for the bar over it: upright on the south edge, as tall as the sprite quad
    // (which stands on that edge and already spans footprint + roof)
    // (less the cell's empty headroom: a generated building's cell runs well over its art, and the bar floated)
    const span = m.root.userData.span as { top: number } | undefined;
    const spriteH = Math.abs(m.body.scale.y) - (span?.top ?? 0);
    l.ring.scale.set(b.size * TILE, spriteH + 0.2, 1);
    l.ring.position.set(b.cx, 0, b.cz + (b.size * TILE) / 2);
    // fire points on the drawn sprite: on the south face (z only shifts screen height in this projection, so
    // a point behind the centre floated above the roof), across the footprint, between 15% and 80% of its height
    l.firePts ??= Array.from({ length: 6 }, (_, i) => new Vec3((i / 5 - 0.5) * 0.7 * b.size * TILE + rand(-0.2, 0.2), spriteH * rand(0.15, 0.8), (b.size * TILE) / 2));
    this.show(l);
  }

  private building(l: Look, b: Building, dt: number) {
    const g = this.g;
    let m = l.model as BuildingModel;
    // (a map feature's state as last seen: a stone's holder, a heap's cracks)
    const links = b.neutral && !g.isVisible(b) ? l.links : this.linksOf(b);
    if (b.key !== l.key || links !== l.links) {
      // an Empire building redrawn for a new Age goes up in a flash of gold (ART-BIBLE §5)
      if (links >> 4 !== l.links >> 4 && b.key === l.key && b.key !== 'wall' && b.built && !b.dead && g.isVisible(b)) this.fx.magicBurst(at.set(b.cx, b.baseY + b.size * 1.5, b.cz + b.size), [1, 0.82, 0.4], 10 + b.size * 6);
      const vis = m.root.visible;
      this.scene.remove(m.root);
      l.model = m = this.art.building(b.key, tableOf(b.faction), drawnTeam(b, links), links);
      m.root.visible = vis;
      this.dress(l, b, m);
    }
    // (a veiled building, a Rime Tumour, only while it's seen: no memory of one on explored ground)
    m.root.visible = b.team === g.viewTeam || (b.def.veiled ? g.isVisible(b) : g.fog.isExplored(b.cx, b.cz));
    if (b.dead) {
      // it comes down: after the first blasts it slumps into its footprint, shaking, over the rubble the sim laid as
      // it fell, and rolls dust out along its foot (it used to blink out and the rubble pop in after it)
      const t = (DYING - b.dying - 0.2) / (DYING - 0.35);
      if (m.setSink) {
        if (t > 0) {
          const k = Math.min(1, t * t);
          m.setSink(k, k < 1 ? (Math.floor(b.dying * 24) % 2 ? 1 : -1) : 0);
          if (k < 1 && m.root.visible && Math.random() < dt * 16) {
            const S = b.size * TILE;
            this.fx.dust(at.set(b.cx + rand(-0.45, 0.45) * S, b.baseY, b.cz + S / 2 + rand(-0.2, 0.3)), 0.4 + b.size * 0.2);
          }
        }
      } else if (b.dying < 0.9) m.body.visible = Math.floor(b.dying * 12) % 3 !== 0 && b.dying > 0.35;
      return;
    }
    const vis = g.isVisible(b);
    // a vein's look follows what is left in it and a Moonwell's pool dims as its store empties, as last seen
    const p = b.progress;
    // (a Night Elm ancient rooting again stands as itself, not a seed mound: elmsLook.ts)
    // (the Supreme Council's works don't go up in scaffolds: their Ingeneers' beams lay them, the plan standing above)
    const printed = b.faction === 'well' && !!m.setRise;
    const st: Stage = (vis && colonyStage(g, b)) || (!b.built && !rooting(g, b) && !printed ? (p < 0.34 ? 'site' : p < 0.75 ? 'frame' : 'built') : vis || printed ? this.builtStage(b) : l.stage === 'site' || l.stage === 'frame' ? 'built' : l.stage);
    if (st !== l.stage) {
      m.setStage((l.stage = st));
      if (st === 'spent') this.veinSpent?.(b.tx, b.tz);
    }
    if (printed && (vis || b.built)) m.setRise!(b.built ? 1 : p);
    m.animate(dt, b.anim);
    if (vis) rootingFx(g, this.fx, b, m.body, dt);
    if (vis) colonyFx(g, this.fx, b, m.body, dt);
    if (!b.built || !vis) return;
    // broken timbers and stones pile up as the building takes damage
    const hpf = b.hp / b.maxHp;
    const soot = b.neutral || b.key === 'wall' ? 1 : hpf < 0.25 ? 0.78 : hpf < 0.55 ? 0.9 : 1;
    // a Gnash defence short of power gives off no light, only a dead sputter (gnashFx.ts)
    const silent = b.faction === 'horn' && g.gnash.silent(b);
    const glow = m.root.userData.glow as THREE.Object3D | undefined;
    if (glow && b.faction === 'horn') glow.visible = !silent;
    if (b.faction === 'horn' && (b.key === 'guardtower' || b.key === 'cannontower') && m.emitters.length) this.fx.gnash.frame(b, this.art.worldPos(m.emitters[0].obj, at), dt, silent);
    if (soot !== l.soot) {
      l.soot = soot;
      m.setTint(soot);
      const under = new Vec3(b.cx + (Math.random() - 0.5) * b.size, b.baseY, b.cz + (Math.random() - 0.5) * b.size);
      // (the Rimeswarm's buildings are flesh: they bleed onto the crust rather than char it)
      if (soot < 0.8 && b.faction === 'rime') this.fx.blood(under, b.size * TILE * 0.4, 60);
      else if (soot < 0.8) this.fx.scorch(under, b.size * TILE * 1.1);
    }
    // a standing fire burns every frame, in one place (fx/Hearths.ts); what it gives off comes with the rest below
    for (const e of m.emitters) if (e.kind === 'fire') this.fx.hearth(this.art.worldPos(e.obj, at), b.key === 'watchfire' ? 1 : 0.6, b.id * 2.7);
    // a Wellwrought building off the grid lets off no smoke
    l.emitT -= dt;
    if (l.emitT <= 0) {
      l.emitT = 0.15;
      if ((b.faction !== 'well' || powered(b)) && !silent)
        for (const e of m.emitters) {
          this.art.worldPos(e.obj, at);
          if (e.kind === 'smoke') this.fx.chimney(at);
          else if (e.kind === 'fire') this.fx.hearthSmoke(at, b.key === 'watchfire' ? 1 : 0.6);
          else if (e.kind === 'magic') this.fx.magicMote(at, b.faction);
          else this.fx.chimney(at, true);
        }
    }
    if (hpf < 0.5 && !b.neutral) {
      const n = hpf < 0.15 ? 6 : hpf < 0.25 ? 4 : hpf < 0.4 ? 3 : 2;
      const heat = (hpf < 0.25 ? 1.4 : 1.0) * Math.min(1.4, 0.7 + b.size * 0.15);
      for (let k = 0; k < n; k++) {
        // (spread across the facade as they catch: the first two at either side, not side by side at one end)
        const i = FIRE_ORDER[k];
        at.copy(l.firePts![i]).add(b.pos);
        // each fire burns where it caught until the building falls (WC2's): stamped flames came and went at random
        if (b.faction !== 'rime') this.fx.hearth(at, Math.min(0.85, 0.35 + heat * 0.25), b.id + i * 1.9);
        // (what it gives off: as often as a sim step at 60 a second did, whatever the frame rate)
        if (Math.random() >= 0.8 * dt * 60) continue;
        // a hurt Rimeswarm building doesn't burn: its wounds breathe cold vapour and leak the Mouth's light
        if (b.faction !== 'rime') this.fx.burn(at, heat, false);
        else if (Math.random() < 0.06) this.fx.steam(at);
        else if (Math.random() < 0.06) this.fx.magicMote(at, 'rime');
      }
    }
  }

  private builtStage(b: Building): Stage {
    // a Company camp packing strikes its canvas a stage at a time over the pack
    if (b.packAt >= 0 && strikes(b.faction, b.key)) return STRIKES[Math.min(2, Math.floor(((this.g.time - b.packAt) / PACK.pack) * 3))];
    // (a Shallow Seam looks thin from the start: it is)
    if (b.key === 'goldmine' && b.gold > 0 && this.g.map.shallow.some((s) => s.tx === b.tx && s.tz === b.tz)) return 'thin';
    if (b.key === 'goldmine' || (b.key === 'mineworks' && !isCamp(b))) return veinLook(b.gold);
    if (b.key === 'farm' && b.faction === 'wild') return this.g.elms.wellLook(b);
    return 'built';
  }
}

/**
 * A map feature's state as its look's variant (pixel/hero/neutral.ts `featureHero`): a Watching Stone's holder
 * (team + 1, 0 for nobody), a Rockfall's cracks (0 to 2 as it is beaten), a Bright Seam (1), a Relic Shrine's holder
 * as a stone's, plus 16 while its relic is on it.
 */
function featureLinks(g: Game, b: Building): number {
  if (b.key === 'watchstone') return (g.sites.stones?.holder(b) ?? -1) + 1;
  if (b.key === 'shrine') {
    const sh = g.sites.shrines;
    return (sh?.holder(b) ?? -1) + 1 + (sh?.full(b) ?? true ? 16 : 0);
  }
  if (b.key === 'rocks') return b.hp > (b.maxHp * 2) / 3 ? 0 : b.hp > b.maxHp / 3 ? 1 : 2;
  if (b.key === 'goldmine') return seamYield(g, b) > 1 ? 1 : 0;
  // a lair's grade, by the bones at its mouth (Dens.ts)
  if (b.key === 'lair') return denGrade(g, b) ?? 0;
  // a ley site in the shallows is a Black Seep's tar pool
  if (b.key === 'leystone') return g.map.seeps.some((s) => s.tx === b.tx && s.tz === b.tz) ? 1 : 0;
  // a wreck: a golem if it lay with the most gold in it, else a trebuchet; past half stripped, picked over
  if (b.key === 'wreck') {
    const w = g.map.wrecks.find((v) => v.tx === b.tx && v.tz === b.tz);
    return w ? (w.gold >= WRECK.golem ? 1 : 0) | (b.gold < w.gold / 2 ? 2 : 0) : 0;
  }
  return 0;
}

/** A stray sheep walking home wears its herder's ribbon (Flocks.ts); every other unit its own side's colour. */
const drawnSide = (u: Unit) => (u.key === 'critter' ? herder(u.game, u) : u.team);

/** A held Watching Stone or Relic Shrine wears its holder's colour; everything else its own side's. */
const drawnTeam = (b: Building, links: number) =>
  b.key === 'watchstone' && links ? ((links - 1) as Team) : b.key === 'shrine' && links & 15 ? (((links & 15) - 1) as Team) : b.team;

/** An Empire unit's look (pixel/empireUnits.ts `EMPIRE_LOOKS`), from the plain state of its side and itself. */
export function unitLook(u: Unit): number {
  if (u.faction !== 'crown') return 0;
  const g = u.game;
  const r = g.players[u.team]?.researched;
  if (!r) return 0;
  switch (u.key) {
    case 'melee':
    case 'ranged':
    case 'cavalry':
      return trainedLook(u.faction, u.key, r);
    case 'caster':
      // a relic on his back, and singing the Hymn (Lionguard.ts `hymnOn`)
      return (carriesRelic(g, u) ? 1 : 0) | (u.hymnOn ? 2 : 0);
    case 'siege': {
      // packed while it rolls, the frame raised as it stands, the weight hung once it may throw (Unit `unlimber`)
      const still = g.time - u.stillAt;
      if (u.packUntil > g.time) return u.packUntil - g.time > 0.5 ? 1 : 0;
      return still >= (u.def.unlimber ?? 0) ? 2 : still >= 0.5 ? 1 : 0;
    }
  }
  return 0;
}

/** The look an Empire soldier is trained in now, from his side's research alone: what the card and the queue show. */
export function trainedLook(f: Make, key: string, r: ReadonlySet<ResearchKey> | undefined): number {
  if (f !== 'crown' || !r) return 0;
  if (key === 'melee') return ageSteps(r);
  if (key === 'ranged') return r.has('ranger') ? 4 : Math.max(1, ageSteps(r));
  if (key === 'cavalry') return r.has('paladin') ? 4 : Math.max(1, ageSteps(r));
  return 0;
}

/** A unit's look within its key, as its model is made for it: an uprooted ancient walks as the tree it was, an Empire unit wears its look. */
export function unitVariant(u: Unit): string {
  if (u.key === 'critter') return herder(u.game, u) === NEUTRAL ? '' : `herd${herder(u.game, u)}`;
  // a Company camp wagon is loaded with the camp it will set up as
  if (u.key === 'camp' && u.faction === 'coin') return campLoad(u.game.companies.cargo(u));
  if (u.faction === 'coin') return coinLook(u);
  if (u.key === 'ancient') return u.game.companies.cargo(u) ?? '';
  // a Hogvester's sledge as its load fills, in three steps: empty, part full, full (pixel/gnash/beasts.ts)
  if (u.key === 'hogvester') {
    const fill = u.game.gnash.load(u) / GNASH.hog.load;
    return fill <= 0 ? 'sledge0' : fill < 0.75 ? 'sledge1' : '';
  }
  if (u.faction === 'horn' && u.key === 'ranged' && u.game.players[u.team]?.researched.has('ranger')) return 'spotter';
  // a carrying people's miner walks home under its load (core/Carry.ts)
  if (u.isWorker && u.game.carry.load(u) > 0) return HAUL;
  const look = unitLook(u);
  return look ? String(look) : '';
}
