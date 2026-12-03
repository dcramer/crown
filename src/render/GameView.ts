/**
 * A game as drawn: the renderer, the scene and camera, the painted terrain, the fog as drawn, effects,
 * shots, the sky, the camera rig and the audio. The sim (core/Game.ts) builds none of it: a page that
 * draws registers `dressGame` (main.ts does), and a headless game never meets this module. Everything
 * here reads the sim and nothing writes to it.
 */
import { Game } from '../core/Game';
import { CameraRig } from '../core/CameraRig';
import { dhypot } from '../core/dmath';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import { TILE, tc } from '../world/GameMap';
import { PixelTerrain } from '../world/PixelTerrain';
import { GameRenderer, PPU, type PixelCamera } from './Renderer';
import { FogTexture, fowUniforms, fogOverlay } from './FogView';
import { Sky } from './Sky';
import { Props } from './Props';
import { Herald } from '../ui/Herald';
import { Effects } from '../fx/Effects';
import { Shots } from '../fx/Shots';
import { Sound } from '../audio/Sound';
import { setCanopyTexture, setUnitLight } from '../pixel/sprites';
import { pixelArt, setCompactRings } from '../pixel/art';
import type { Art } from '../entities/model';
import { tickCorpses } from '../pixel/corpses';
import { UnitSprites } from '../pixel/unitBatch';
import type * as THREE from 'three';

export class GameView {
  readonly renderer: GameRenderer;
  readonly scene: THREE.Scene;
  /** Every unit's sprite, drawn in a few instanced batches. */
  readonly sprites: UnitSprites;
  readonly camera: PixelCamera;
  readonly terrain: PixelTerrain;
  readonly fx: Effects;
  readonly rig: CameraRig;
  readonly sound = new Sound();
  readonly sky: Sky;
  readonly art: Art;
  private readonly props: Props;
  /** What the outbox's calls land on, by its presenters' numbers (Game). */
  private readonly outs: readonly object[];
  private readonly fogView: FogTexture;
  /** Every shot in flight, drawn in one batch. */
  private readonly shots: Shots;
  private compactSel = false;
  private terrainView = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** Root positions as the sim left them, while `frame` draws them snapped to the pixel grid. */
  private unsnapped = new Float64Array(0);

  constructor(
    private g: Game,
    container: HTMLElement,
  ) {
    this.renderer = new GameRenderer(container, g.life.signal);
    this.scene = this.renderer.scene;
    this.sprites = new UnitSprites(this.scene);
    this.art = pixelArt(this.scene);
    this.camera = this.renderer.camera;
    this.sky = new Sky(g);
    // paint the home ground first; the rest of the realm fills in behind the fog
    this.terrain = new PixelTerrain(g.map, g.map.starts[g.localTeam]);
    setCanopyTexture(this.terrain.canopyTex);
    setUnitLight(this.renderer.lightTex, () => 1 - g.weather.light);
    this.terrain.renderer = this.renderer.renderer;
    this.scene.add(this.terrain.mesh);
    fowUniforms.uFowOn.value = 0;
    this.fogView = new FogTexture(g.fog);
    this.scene.add(fogOverlay(this.fogView));
    this.fx = new Effects(this.scene, g.map);
    this.shots = new Shots(this.scene);
    this.props = new Props(g, this.scene, this.fx);
    this.outs = [this.fx, this.sound, this.terrain, new Herald(g)];
    this.fx.camera = this.camera;
    this.rig = new CameraRig(this.renderer, g.map);
    this.fx.onLight = (x, z, r, k, s) => this.sky.addLight(x, z, r, k, s);
    this.fx.onShake = (pos, amt) => {
      const d = dhypot(pos.x - this.rig.focus.x, pos.z - this.rig.focus.z);
      const k = Math.max(0, 1 - d / (this.rig.currentZoom * 1.1));
      if (k > 0) this.rig.shake(amt * k);
    };
    const s = g.map.starts[g.localTeam];
    this.rig.jumpTo(tc(s.tx) + 4, tc(s.tz) - 6);
  }

  /** Draw one frame: the frame loop's, and the determinism check's (drawing must never move the sim). */
  frame(dt: number) {
    const g = this.g;
    // what the steps since the last frame asked to be shown and heard
    g.outbox.drain(this.outs);
    // what this machine's view shows of the others' (once a drawn frame, never in the sim's step)
    for (const e of g.entities) {
      if (e.team === g.viewTeam || e.removed) continue;
      if (e instanceof Unit) {
        if (!e.hidden) e.model.root.visible = g.isVisible(e);
      } else e.model.root.visible = g.fog.isExplored((e as Building).cx, (e as Building).cz);
    }
    this.sky.frame(dt);
    const vdt = g.state === 'paused' ? 0 : dt * g.speed;
    this.fx.update(vdt);
    tickCorpses(this.scene, vdt);
    this.fx.view(g);
    this.shots.draw(g.combat.flying, g.fog);
    this.props.frame(vdt);
    // the ground in view, in tiles (the painting lies flat: its rows are the view's rows)
    const cam = this.camera,
      tv = this.terrainView;
    tv.x0 = (cam.cx - cam.viewW / 2) / TILE;
    tv.x1 = (cam.cx + cam.viewW / 2) / TILE;
    tv.y0 = (cam.cz - cam.viewH / 2) / TILE;
    tv.y1 = (cam.cz + cam.viewH / 2) / TILE;
    this.terrain.update(performance.now() / 1000, tv);
    this.fogView.refresh();
    // crowds and the 1× view get compact selection marks instead of bracket boxes
    const compact = this.renderer.scale <= 1 || g.selection.length > 24;
    if (compact !== this.compactSel) {
      this.compactSel = compact;
      setCompactRings(compact);
      for (const e of g.selection) e.setSelected(true);
    }
    this.rig.update(dt, g.state !== 'paused');
    // land every sprite on a whole art pixel so nothing shimmers, for this render only: a shot leaves
    // from its unit's muzzle, under the root, so the sim must find the root where it left it
    const drawn = g.entities;
    // units pose once per drawn frame, not once per sim step
    for (let i = 0; i < drawn.length; i++) if (drawn[i].kind === 'unit') (drawn[i] as Unit).draw(vdt);
    if (this.unsnapped.length < drawn.length * 3) this.unsnapped = new Float64Array(drawn.length * 6);
    const u = this.unsnapped;
    for (let i = 0; i < drawn.length; i++) {
      const p = drawn[i].model.root.position;
      u[i * 3] = p.x;
      u[i * 3 + 1] = p.y;
      u[i * 3 + 2] = p.z;
      p.set(Math.round(p.x * PPU) / PPU, Math.round(p.y * PPU) / PPU, Math.round(p.z * PPU) / PPU);
    }
    this.renderer.updateShadow(this.rig.focus, this.rig.currentZoom);
    this.sound.listener.x = this.rig.focus.x;
    this.sound.listener.z = this.rig.focus.z;
    this.sound.listener.zoom = this.rig.currentZoom;
    this.sound.update(g, dt);
    g.hud?.update(dt);
    this.sprites.build(this.camera);
    this.renderer.render(dt);
    for (let i = 0; i < drawn.length; i++) drawn[i].model.root.position.set(u[i * 3], u[i * 3 + 1], u[i * 3 + 2]);
  }

  /** Effects keep pace with a game stepped without drawing (`Game.simulate`). */
  settle(dt: number) {
    this.g.outbox.drain(this.outs);
    this.fx.update(dt);
  }

  /** Close the audio and free the GPU context and canvas. */
  dispose() {
    this.sound.dispose();
    this.renderer.renderer.dispose();
    this.renderer.renderer.forceContextLoss();
    this.renderer.renderer.domElement.remove();
  }
}

/** Every game this page builds without `headless` is drawn by a GameView. */
export function dressGames() {
  Game.dress = (g, host) => new GameView(g, host);
}
