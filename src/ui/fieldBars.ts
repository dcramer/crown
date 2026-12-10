/**
 * The bars over things in the field, as SC2 draws them: health in a muted ramp, a Ward's shield over it,
 * an own caster's aether under it, and the name of what the pointer is on. They go on the HUD's 2D
 * overlay, so there is no draw call per unit. In a crowd or at 1× (render/Looks.ts `compact`) a selected
 * unit's thin bar is its selection mark, in place of a bracket box each.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import { NEUTRAL } from '../core/defs';
import { settings } from '../core/settings';
import type { Entity } from '../entities/Entity';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Input } from './Input';
import { PPU, UPU } from '../render/Renderer';
import { TONES } from '../render/SelectMarks';
import { BLIP } from '../pixel/strategic';

// healthy field green through amber to blood, never loud while whole (the art direction keeps saturation for blood)
const STOPS: [number, number, number][] = [
  [0xb8, 0x34, 0x2a],
  [0xa8, 0x82, 0x2a],
  [0x4a, 0x7a, 0x3a],
];
const RAMP = Array.from({ length: 21 }, (_, i) => {
  const t = (i / 20) * 2,
    k = Math.min(1, Math.floor(t)),
    u = t - k;
  const c = STOPS[k].map((v, j) => Math.round(v + (STOPS[k + 1][j] - v) * u));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
});
/** A health share's colour, on the field and on the HUD's chips. */
export function hpColor(f: number) {
  return RAMP[Math.round(Math.max(0, Math.min(1, f)) * 20)];
}

const INK = '#0c0a08';
const LOST = '#3a120c';
const WARD = '#c8d6e2';
const AETHER = '#4a78c0';
// a selected unit's mark when its bar is hidden by the setting
const MARK = '#7aa86a';
// a crowded selection's frame round each bar: the selection mark's own lit colour (render/SelectMarks.ts)
const FRAME = Object.fromEntries(Object.entries(TONES).map(([k, [lit]]) => [k, `#${lit.toString(16).padStart(6, '0')}`]));

export class FieldBars {
  private show = new Set<Entity>();
  private p = new THREE.Vector3();

  constructor(
    private g: Game,
    private input: Input,
  ) {}

  draw(ctx: CanvasRenderingContext2D) {
    const g = this.g,
      view = g.view!,
      hovered = this.input.hovered,
      mode = settings.healthBars;
    const show = this.show;
    show.clear();
    for (const e of g.selection) show.add(e);
    if (hovered) show.add(hovered);
    if (mode !== 'never') {
      // the wounded in view too, or everyone (the loop skips what's hidden or off screen)
      const f = g.rig.focus,
        v = g.renderer.viewSize;
      for (const e of g.spatial.near(f.x, f.z, Math.hypot(v.w, v.h) * 0.6 + 2)) if (e.hp < e.maxHp || (mode === 'always' && e.team !== NEUTRAL)) show.add(e);
    }
    const W = window.innerWidth,
      H = window.innerHeight;
    for (const e of show) {
      const l = view.look(e);
      if (e.dead || (e instanceof Unit && e.hidden) || !l?.model.root.visible) continue;
      if (e.team === NEUTRAL && e instanceof Building) continue;
      // a unit's tag over its head, the selection's brackets round it; a building's top edge (render/Looks.ts `ring`)
      // (at the far zooms a unit is a blip: its bar sits just over the icon, as wide as it)
      const blip = e instanceof Unit && view.looks.far ? l.model.sprite : undefined;
      if (blip) this.p.set(blip.x + blip.dx, blip.y + blip.oy, blip.z);
      else this.p.set(l.ring.position.x, l.ring.position.y + l.ring.scale.y, l.ring.position.z);
      const s = this.input.toScreen(this.p);
      if (blip) s.y -= BLIP / 2 + 3;
      if (s.behind || s.x < -40 || s.y < -20 || s.x > W + 40 || s.y > H + 20) continue;
      const f = e.hp / e.maxHp,
        hov = e === hovered,
        sel = e.selected;
      const bar = mode !== 'never' && (hov || f < 0.999 || mode === 'always' || (mode === 'damaged' && sel));
      const crowd = e instanceof Unit && view.looks.compact;
      if (hov && !sel) this.name(ctx, e, s.x, s.y);
      // a crowded selection drops its brackets (render/Looks.ts `crowded`): the bar alone carries the mark, framed in
      // its colour so a selected man stands apart from a wounded neighbour who isn't
      const framed = sel && e instanceof Unit && view.looks.crowded;
      if (!bar && (blip || !((crowd || framed) && sel))) continue;
      let w = crowd ? Math.max(10, Math.min(24, 12 * e.radius * g.renderer.scale)) : Math.max(22, Math.min(80, (e instanceof Building ? 14 : 18) * e.radius * (58 / g.rig.currentZoom)));
      // between the brackets' corners (render/SelectMarks.ts: arms of three art pixels, and one clear each side); with
      // none, six art pixels, so a packed army's bars stand apart rather than run into a stripe
      if (blip) w = BLIP;
      else if (e instanceof Unit) w = Math.min(w, framed ? 6 * g.renderer.scale : Math.max(6, (l.ring.scale.x * UPU - 8) * ((g.renderer.scale * PPU) / UPU)));
      const bh = crowd ? 2 : 3;
      const bx = Math.round(s.x - w / 2),
        by = Math.round(s.y - bh / 2),
        bw = Math.round(w);
      if (!bar) {
        // the setting hides this bar, but a selected unit in a crowd still needs its mark
        ctx.fillStyle = framed ? FRAME[l.kind] : INK;
        ctx.fillRect(bx - 1, by, bw + 2, 3);
        ctx.fillStyle = MARK;
        ctx.fillRect(bx, by + 1, bw, 1);
        continue;
      }
      // whole pixels, an ink rim, the lost part in dark blood so a wound reads at a glance
      ctx.fillStyle = framed ? FRAME[l.kind] : INK;
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = LOST;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = hpColor(f);
      ctx.fillRect(bx, by, Math.max(1, Math.round(bw * f)), bh);
      if (!crowd && e instanceof Building) {
        // quarter ticks, so a big building's bar still says how much is left
        ctx.fillStyle = 'rgba(12,10,8,0.7)';
        for (let q = 1; q < 4; q++) ctx.fillRect(bx + Math.round((bw * q) / 4), by, 1, bh);
      }
      if (!(e instanceof Unit)) continue;
      if (e.ward > 0 && g.time <= e.wardUntil) {
        // a Ward's shield: a pale line over the bar, as long as its worth against the unit's health
        const ww = Math.max(2, Math.round(bw * Math.min(1, e.ward / e.maxHp)));
        ctx.fillStyle = INK;
        ctx.fillRect(bx - 1, by - 3, ww + 2, 3);
        ctx.fillStyle = WARD;
        ctx.fillRect(bx, by - 2, ww, 1);
      }
      if (e.maxMana && e.team === g.localTeam) {
        const mh = crowd ? 1 : 2;
        ctx.fillStyle = INK;
        ctx.fillRect(bx - 1, by + bh, bw + 2, mh + 2);
        ctx.fillStyle = AETHER;
        ctx.fillRect(bx, by + bh + 1, Math.round((bw * e.mana) / e.maxMana), mh);
      }
    }
  }

  /** The name over what the pointer is on, in the HUD's face with an ink edge. */
  private name(ctx: CanvasRenderingContext2D, e: Entity, x: number, y: number) {
    const g = this.g;
    ctx.font = "600 14px 'Alegreya Sans', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(8,6,4,0.9)';
    ctx.lineJoin = 'round';
    const ty = Math.round(y - (e instanceof Unit && e.ward > 0 ? 7 : 4));
    ctx.strokeText(e.name, Math.round(x), ty);
    ctx.fillStyle = e.team === g.localTeam ? '#e8f4ff' : e.team === NEUTRAL ? '#fff3c0' : '#ffc0b0';
    ctx.fillText(e.name, Math.round(x), ty);
  }
}
