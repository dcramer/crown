import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { BUILDINGS, type BuildingType } from '../core/defs';
import { buildBuildingModel } from '../entities/models';
import { TILE } from '../world/constants';

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export class Input {
  hovered: Entity | null = null;
  dragStart: { x: number; y: number } | null = null;
  dragCur: { x: number; y: number } | null = null;
  placing: BuildingType | null = null;
  attackMoveArmed = false;
  mouse = { x: 0, y: 0 };
  readonly ground = new THREE.Vector3();
  hasGround = false;
  private ghost: THREE.Group | null = null;
  private tileMarks: THREE.InstancedMesh;
  private ghostOk = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.4, 0.6), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
  private ghostBad = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.25, 0.2), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
  private placeTx = 0;
  private placeTz = 0;
  private placeOk = false;
  private raycaster = new THREE.Raycaster();
  private lastClick = { t: 0, e: null as Entity | null };
  private lastGroupKey = { k: -1, t: 0 };
  private middleDrag: { x: number; yaw: number } | null = null;
  private canvas: HTMLCanvasElement;

  constructor(private game: Game) {
    this.canvas = game.renderer.renderer.domElement;
    const markGeo = new THREE.PlaneGeometry(TILE * 0.92, TILE * 0.92).rotateX(-Math.PI / 2);
    const markMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    this.tileMarks = new THREE.InstancedMesh(markGeo, markMat, 9);
    this.tileMarks.visible = false;
    this.tileMarks.renderOrder = 6;
    this.tileMarks.frustumCulled = false;
    game.scene.add(this.tileMarks);
    this.bind();
  }

  private get playing() {
    return this.game.state === 'playing';
  }

  private bind() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.playing) this.game.rig.zoomBy(e.deltaY);
    }, { passive: false });
    c.addEventListener('pointerenter', () => (this.game.rig.mouse.inside = true));
    document.addEventListener('pointerleave', () => (this.game.rig.mouse.inside = false));
    window.addEventListener('blur', () => this.game.rig.keys.clear());
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => this.game.rig.keys.delete(e.key.toLowerCase()));
  }

  // ---------------------------------------------------------------------------

  screenToGround(x: number, y: number, out = new THREE.Vector3()): THREE.Vector3 | null {
    const ndc = new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.game.camera);
    return this.game.terrain.raycast(this.raycaster.ray, out);
  }

  toScreen(p: THREE.Vector3): { x: number; y: number; behind: boolean } {
    tmp2.copy(p).project(this.game.camera);
    return { x: (tmp2.x * 0.5 + 0.5) * window.innerWidth, y: (-tmp2.y * 0.5 + 0.5) * window.innerHeight, behind: tmp2.z > 1 };
  }

  pickEntity(x: number, y: number): Entity | null {
    const g = this.game;
    let best: Entity | null = null,
      bd = 1e9;
    const camRight = tmp.set(1, 0, 0).applyQuaternion(g.camera.quaternion);
    for (const e of g.entities) {
      if (e.dead || e.kind !== 'unit' || !e.model.root.visible) continue;
      const c = e.pos.clone();
      c.y += e.model.height * 0.4;
      const s = this.toScreen(c);
      if (s.behind) continue;
      const edge = this.toScreen(c.addScaledVector(camRight, e.radius * 1.3));
      const r = Math.max(14, Math.hypot(edge.x - s.x, edge.y - s.y));
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < r && d < bd) {
        bd = d;
        best = e;
      }
    }
    if (best) return best;
    const ndc = new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, g.camera);
    const roots = g.entities.filter((e) => e.kind === 'building' && !e.dead && e.model.root.visible).map((e) => e.model.body);
    const hits = this.raycaster.intersectObjects(roots, true);
    for (const h of hits) {
      const e = h.object.userData.entity as Entity | undefined;
      if (e && !e.dead) return e;
    }
    return null;
  }

  private ownSelectedUnits(): Unit[] {
    return this.game.selection.filter((e): e is Unit => e instanceof Unit && e.team === 0 && !e.dead);
  }

  setSelection(list: Entity[]) {
    for (const e of this.game.selection) (e as Unit | Building).setSelected(false);
    this.game.selection = list;
    for (const e of list) (e as Unit | Building).setSelected(true);
  }

  // ---------------------------------------------------------------------------

  private onDown(e: PointerEvent) {
    if (!this.playing) return;
    this.mouse = { x: e.clientX, y: e.clientY };
    if (e.button === 1) {
      e.preventDefault();
      this.middleDrag = { x: e.clientX, yaw: this.game.rig.yaw };
      return;
    }
    if (e.button === 2) {
      if (this.placing) this.cancelPlacement();
      else if (this.attackMoveArmed) this.attackMoveArmed = false;
      else this.issueContextOrder(e.clientX, e.clientY, e.ctrlKey || e.metaKey);
      return;
    }
    if (e.button !== 0) return;
    if (this.placing) {
      this.tryPlace(e.shiftKey);
      return;
    }
    if (this.attackMoveArmed) {
      this.attackMoveArmed = false;
      const p = this.screenToGround(e.clientX, e.clientY);
      const units = this.ownSelectedUnits();
      if (p && units.length) {
        this.game.issueMove(units, p.x, p.z, true);
        this.game.fx.ping(p, 0xff5544);
        this.game.sound.play('ack');
      }
      return;
    }
    this.dragStart = { x: e.clientX, y: e.clientY };
    this.dragCur = { x: e.clientX, y: e.clientY };
  }

  private onMove(e: PointerEvent) {
    this.mouse = { x: e.clientX, y: e.clientY };
    this.game.rig.mouse.x = e.clientX;
    this.game.rig.mouse.y = e.clientY;
    if (this.middleDrag) {
      this.game.rig.yaw = this.middleDrag.yaw + (e.clientX - this.middleDrag.x) * 0.006;
    }
    if (this.dragStart) this.dragCur = { x: e.clientX, y: e.clientY };
  }

  private onUp(e: PointerEvent) {
    if (e.button === 1) {
      this.middleDrag = null;
      return;
    }
    if (e.button !== 0 || !this.dragStart) return;
    const ds = this.dragStart;
    this.dragStart = null;
    this.dragCur = null;
    if (!this.playing) return;
    const dragged = Math.hypot(e.clientX - ds.x, e.clientY - ds.y) > 6;
    if (dragged) this.boxSelect(ds.x, ds.y, e.clientX, e.clientY, e.shiftKey);
    else this.clickSelect(e.clientX, e.clientY, e.shiftKey);
  }

  private clickSelect(x: number, y: number, shift: boolean) {
    const g = this.game;
    const hit = this.pickEntity(x, y);
    const now = performance.now();
    if (!hit) {
      if (!shift) this.setSelection([]);
      return;
    }
    if (hit.team !== 0) {
      this.setSelection([hit]);
      return;
    }
    // double click: select all of type on screen
    if (hit === this.lastClick.e && now - this.lastClick.t < 350 && hit instanceof Unit) {
      const same = g.entities.filter((e) => e instanceof Unit && e.team === 0 && !e.dead && e.def.id === hit.def.id && this.onScreen(e.pos));
      this.setSelection(same);
      this.lastClick.e = null;
      return;
    }
    this.lastClick = { t: now, e: hit };
    if (shift && g.selection.every((s) => s.team === 0)) {
      if (g.selection.includes(hit)) this.setSelection(g.selection.filter((s) => s !== hit));
      else this.setSelection([...g.selection, hit]);
    } else this.setSelection([hit]);
    g.sound.play('click');
  }

  private onScreen(p: THREE.Vector3) {
    const s = this.toScreen(p);
    return !s.behind && s.x >= 0 && s.y >= 0 && s.x <= window.innerWidth && s.y <= window.innerHeight;
  }

  private boxSelect(x0: number, y0: number, x1: number, y1: number, shift: boolean) {
    const g = this.game;
    const minX = Math.min(x0, x1),
      maxX = Math.max(x0, x1),
      minY = Math.min(y0, y1),
      maxY = Math.max(y0, y1);
    let picked = g.entities.filter((e) => {
      if (!(e instanceof Unit) || e.team !== 0 || e.dead) return false;
      const c = e.pos.clone();
      c.y += e.model.height * 0.3;
      const s = this.toScreen(c);
      return !s.behind && s.x >= minX && s.x <= maxX && s.y >= minY && s.y <= maxY;
    }) as Unit[];
    if (picked.some((u) => !u.isHarvester)) picked = picked.filter((u) => !u.isHarvester);
    if (shift) {
      const set = new Set([...g.selection.filter((s) => s.team === 0), ...picked]);
      this.setSelection([...set]);
    } else if (picked.length) this.setSelection(picked);
    else this.setSelection([]);
    if (picked.length) g.sound.play('click');
  }

  private issueContextOrder(x: number, y: number, attackMove: boolean) {
    const g = this.game;
    const units = this.ownSelectedUnits();
    const target = this.pickEntity(x, y);
    const p = this.screenToGround(x, y);
    // rally point for a selected production building
    if (!units.length) {
      const b = g.selection.find((e): e is Building => e instanceof Building && e.team === 0 && ['barracks', 'factory'].includes(e.def.id));
      if (b && p) {
        b.rally.set(p.x, 0, p.z);
        g.fx.ping(p, 0x66ff99);
        g.sound.play('ack');
      }
      return;
    }
    if (target && target.team !== 0 && !target.dead) {
      g.issueAttack(units, target);
      g.fx.ping(target.pos, 0xff4433);
      g.sound.play('ack');
      return;
    }
    if (!p) return;
    const harvesters = units.filter((u) => u.isHarvester);
    const others = units.filter((u) => !u.isHarvester);
    if (harvesters.length) {
      if (target instanceof Building && target.team === 0 && target.def.id === 'refinery') {
        harvesters.forEach((h) => h.returnCargo());
      } else {
        const tile = g.crystals.tileAt(p.x, p.z);
        if (tile >= 0 && g.crystals.hasCrystal(tile)) harvesters.forEach((h) => h.harvest(tile));
        else g.issueMove(harvesters, p.x, p.z, false);
      }
    }
    if (others.length) g.issueMove(others, p.x, p.z, attackMove);
    g.fx.ping(p, attackMove ? 0xff5544 : 0x55ff88);
    g.sound.play('ack');
  }

  // ---------------------------------------------------------------------------
  // Placement

  beginPlacement(type: BuildingType) {
    this.cancelPlacement();
    this.placing = type;
    const m = buildBuildingModel(type, 0);
    m.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).material = this.ghostOk;
        o.castShadow = false;
      }
    });
    m.animate(0, { time: 0, moving: false, speed: 0, recoil: 0, active: true });
    this.ghost = m.root;
    this.game.scene.add(this.ghost);
    this.tileMarks.visible = true;
    this.updatePlacement();
  }

  cancelPlacement() {
    if (this.ghost) this.game.scene.remove(this.ghost);
    this.ghost = null;
    this.placing = null;
    this.tileMarks.visible = false;
  }

  private updatePlacement() {
    if (!this.placing || !this.ghost) return;
    const [w, h] = BUILDINGS[this.placing].size;
    if (!this.hasGround) return;
    this.placeTx = Math.round(this.ground.x / TILE - w / 2);
    this.placeTz = Math.round(this.ground.z / TILE - h / 2);
    const res = this.game.canPlace(0, this.placing, this.placeTx, this.placeTz);
    this.placeOk = res.ok;
    const info = this.game.terrain.footprintInfo(this.placeTx, this.placeTz, w, h);
    this.ghost.position.set((this.placeTx + w / 2) * TILE, info.avg + 0.05, (this.placeTz + h / 2) * TILE);
    const mat = res.ok ? this.ghostOk : this.ghostBad;
    this.ghost.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat;
    });
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    let i = 0;
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        const wx = (this.placeTx + x + 0.5) * TILE,
          wz = (this.placeTz + z + 0.5) * TILE;
        m4.makeTranslation(wx, this.game.terrain.heightAt(wx, wz) + 0.12, wz);
        this.tileMarks.setMatrixAt(i, m4);
        col.set(res.tiles[i] ? (res.ok ? 0x33ff77 : 0xffaa33) : 0xff2a2a).multiplyScalar(1.5);
        this.tileMarks.setColorAt(i, col);
        i++;
      }
    this.tileMarks.count = w * h;
    this.tileMarks.instanceMatrix.needsUpdate = true;
    if (this.tileMarks.instanceColor) this.tileMarks.instanceColor.needsUpdate = true;
  }

  private tryPlace(_shift: boolean) {
    const g = this.game;
    if (!this.placing) return;
    if (!this.placeOk) {
      g.sound.play('error');
      return;
    }
    const p = g.players[0];
    const q = p.queueFor('building', this.placing);
    if (!q.ready || q.ready.type !== this.placing) {
      this.cancelPlacement();
      return;
    }
    q.ready = null;
    g.spawnBuilding(this.placing, 0, this.placeTx, this.placeTz);
    g.sound.play('place');
    this.cancelPlacement();
  }

  // ---------------------------------------------------------------------------

  private onKey(e: KeyboardEvent) {
    const g = this.game;
    const k = e.key.toLowerCase();
    if (!this.playing) return;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (/^[0-9]$/.test(k)) {
      const n = Number(k);
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const own = g.selection.filter((s) => s.team === 0);
        g.controlGroups.set(n, own);
        g.hud.message(`Group ${n} assigned`, 'info');
      } else {
        const grp = (g.controlGroups.get(n) ?? []).filter((s) => !s.dead);
        if (grp.length) {
          this.setSelection(grp);
          const now = performance.now();
          if (this.lastGroupKey.k === n && now - this.lastGroupKey.t < 400) this.centerOn(grp);
          this.lastGroupKey = { k: n, t: now };
        }
      }
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    switch (k) {
      case 'escape':
        if (this.placing) this.cancelPlacement();
        else if (this.attackMoveArmed) this.attackMoveArmed = false;
        else this.setSelection([]);
        return;
      case 'x':
        for (const u of this.ownSelectedUnits()) u.stop();
        return;
      case 'f':
        if (this.ownSelectedUnits().length) this.attackMoveArmed = true;
        return;
      case 'h': {
        const hq = g.players[0].buildings.find((b) => b.def.id === 'hq' && !b.dead) ?? g.players[0].buildings[0];
        if (hq) g.rig.lookAt(hq.cx, hq.cz);
        return;
      }
      case ' ':
        e.preventDefault();
        if (g.selection.length) this.centerOn(g.selection);
        return;
      case 'g': {
        const order = ['high', 'medium', 'low'] as const;
        const next = order[(order.indexOf(g.renderer.quality) + 1) % 3];
        g.renderer.setQuality(next);
        g.hud.message(`Graphics: ${next}`, 'info');
        return;
      }
      case 'm':
        g.hud.message(g.sound.toggleMute() ? 'Sound muted' : 'Sound on', 'info');
        return;
      case 'v':
        g.voice = !g.voice;
        g.hud.message(g.voice ? 'Voice on' : 'Voice off', 'info');
        return;
      case 'f1':
      case '?':
        e.preventDefault();
        g.hud.toggleHelp();
        return;
    }
    if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      g.rig.keys.add(k);
    }
  }

  centerOn(list: Entity[]) {
    const x = list.reduce((s, e) => s + e.pos.x, 0) / list.length;
    const z = list.reduce((s, e) => s + e.pos.z, 0) / list.length;
    this.game.rig.lookAt(x, z);
  }

  /** Per-frame: hover + placement ghost. */
  update() {
    if (!this.playing) return;
    this.hasGround = !!this.screenToGround(this.mouse.x, this.mouse.y, this.ground);
    this.hovered = this.dragStart ? null : this.pickEntity(this.mouse.x, this.mouse.y);
    if (this.placing) {
      const q = this.game.players[0].queueFor('building', this.placing);
      if (!q.ready || q.ready.type !== this.placing) this.cancelPlacement();
      else this.updatePlacement();
    }
    // cursor
    const c = this.canvas;
    let cur = 'cur-default';
    const units = this.ownSelectedUnits();
    if (this.placing) cur = 'cur-place';
    else if (this.attackMoveArmed) cur = 'cur-attack';
    else if (this.hovered && this.hovered.team !== 0 && units.some((u) => u.def.weapon)) cur = 'cur-attack';
    else if (this.hovered) cur = 'cur-select';
    else if (units.length) {
      const t = this.hasGround ? this.game.crystals.tileAt(this.ground.x, this.ground.z) : -1;
      cur = units.some((u) => u.isHarvester) && t >= 0 && this.game.crystals.hasCrystal(t) ? 'cur-harvest' : 'cur-move';
    }
    if (c.dataset.cur !== cur) {
      c.classList.remove(c.dataset.cur ?? 'x');
      c.classList.add(cur);
      c.dataset.cur = cur;
    }
  }
}
