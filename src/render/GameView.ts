/**
 * A game as drawn: the renderer, the scene and camera, every entity's look, the painted terrain, the fog as
 * drawn, effects, shots, the sky, the camera rig and the audio. The sim (core/Game.ts) builds none of it: a page that
 * draws registers `dressGame` (main.ts does), and a headless game never meets this module. Everything
 * here reads the sim and nothing writes to it.
 */
import { Game } from '../core/Game';
import { CameraRig } from '../core/CameraRig';
import { dhypot } from '../core/dmath';
import type { Entity } from '../entities/Entity';
import { TILE, tc } from '../world/GameMap';
import { PixelTerrain } from '../world/PixelTerrain';
import { GameRenderer, PPU, type PixelCamera } from './Renderer';
import { FogTexture, fowUniforms, fogOverlay } from './FogView';
import { Sky } from './Sky';
import { Props } from './Props';
import { TreeSprites } from './TreeSprites';
import { GroundSprites } from './GroundSprites';
import { Haulage } from './Haulage';
import { Looks, type Look } from './Looks';
import { Herald } from '../ui/Herald';
import { Effects } from '../fx/Effects';
import { Shots } from '../fx/Shots';
import { Gunsmoke } from '../fx/gunsmoke';
import { Sound } from '../audio/Sound';
import { setCanopyTexture, setUnitLight } from '../pixel/sprites';
import { pixelArt } from '../pixel/art';
import type { Art } from './model';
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
  /** Every entity's model and selection mark. */
  readonly looks: Looks;
  private readonly props: Props;
  private readonly haulage: Haulage;
  /** What the outbox's calls land on, by its presenters' numbers (Game). */
  private readonly outs: readonly object[];
  private readonly fogView: FogTexture;
  /** Every shot in flight, drawn in one batch. */
  private readonly shots: Shots;
  private readonly gunsmoke = new Gunsmoke();
  private terrainView = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** The woods as 2× sprites (render/TreeSprites.ts), or null where they are baked (`?trees=baked`). */
  private readonly trees: TreeSprites | null = null;
  /** The ground's 4× pieces (render/GroundSprites.ts): bridges. */
  private readonly groundArt: GroundSprites;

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
    const q = new URLSearchParams(location.search);
    this.terrain = new PixelTerrain(g.map, g.map.starts[g.localTeam], q.get('trees') !== 'baked');
    // (`?treeart=<folder>` tries another folder's 2× trees on this map's theme, to judge them before they go on)
    this.terrain.spriteArt = q.get('treeart') ?? this.terrain.spriteArt;
    if (this.terrain.spriteKinds.length) this.trees = new TreeSprites(this.scene, this.terrain);
    setCanopyTexture(this.terrain.canopyTex);
    this.renderer.setGround(this.terrain.tex, this.terrain.canopyTex);
    setUnitLight(this.renderer.lightTex, () => 1 - g.weather.light);
    this.terrain.renderer = this.renderer.renderer;
    this.scene.add(this.terrain.mesh);
    this.groundArt = new GroundSprites(this.scene, this.terrain, g.map);
    fowUniforms.uFowOn.value = 0;
    this.fogView = new FogTexture(g.fog);
    this.scene.add(fogOverlay(this.fogView));
    this.fx = new Effects(this.scene, g.map);
    this.shots = new Shots(this.scene);
    this.looks = new Looks(g, this.scene, this.sprites, this.art, this.fx);
    this.looks.veinSpent = (tx, tz) => this.terrain.veinSpent(tx, tz);
    this.props = new Props(g, this.scene, this.fx);
    this.haulage = new Haulage(g, this.scene, this.sprites, this.art, this.fx);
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
    // the seat a little east of centre and just below it, by the same screen distance at any zoom: the hall's
    // body rises above its tile, so this sits it in the middle of the field above the console, its mine in view
    const k = 3 / this.renderer.scale;
    this.rig.jumpTo(tc(s.tx) + 4 * k, tc(s.tz) - 1.5 * k);
  }

  /** Draw one frame: the frame loop's, and the determinism check's (drawing must never move the sim). */
  frame(dt: number) {
    const g = this.g;
    // what the steps since the last frame asked to be shown and heard
    g.outbox.drain(this.outs);
    const vdt = g.state === 'paused' ? 0 : dt * g.speed;
    // every entity posed once a drawn frame, as this machine sees it
    this.looks.frame(vdt, dt);
    this.sky.frame(dt);
    this.fx.update(vdt);
    tickCorpses(this.scene, vdt);
    this.fx.view(g);
    this.shots.draw(g.combat.flying, g.fog);
    if (g.companies.company.active) this.gunsmoke.frame(g.combat.flying, g.fog, this.fx);
    this.props.frame(vdt);
    this.haulage.frame(vdt);
    this.fogView.refresh();
    // crowds and the 1× view mark a selected unit by its thin bar (ui/fieldBars.ts) instead of a bracket box
    this.looks.compact = this.renderer.scale <= 1 || g.selection.length > 24;
    this.looks.wide = this.renderer.scale <= 2;
    this.rig.update(dt, g.state !== 'paused');
    // the ground in view, in tiles (the painting lies flat: its rows are the view's rows), once the rig has placed
    // the camera: before it, a game's first frame painted wherever the camera stood before the rig's jump
    const cam = this.camera,
      tv = this.terrainView;
    tv.x0 = (cam.cx - cam.viewW / 2) / TILE;
    tv.x1 = (cam.cx + cam.viewW / 2) / TILE;
    tv.y0 = (cam.cz - cam.viewH / 2) / TILE;
    tv.y1 = (cam.cz + cam.viewH / 2) / TILE;
    this.terrain.update(performance.now() / 1000, tv);
    this.trees?.frame(performance.now() / 1000);
    this.groundArt.frame(this.renderer.density);
    this.renderer.updateShadow(this.rig.focus, this.rig.currentZoom);
    this.sound.listener.x = this.rig.focus.x;
    this.sound.listener.z = this.rig.focus.z;
    this.sound.listener.zoom = this.rig.currentZoom;
    this.sound.update(g, dt);
    g.hud?.update(dt);
    // a man is ~18 screen px tall at 2x, still read; ~9 at 1x, too small: blips only. The glide between dithers the
    // blips in over the bodies (resting part-way, a dithered blip over a body read as speckle)
    this.sprites.icons = Math.min(1, Math.max(0, 2 - this.renderer.scale));
    this.sprites.far = this.looks.far = this.sprites.icons >= 1;
    this.sprites.blipK = PPU * this.renderer.scale;
    this.sprites.build(this.camera);
    this.renderer.render(dt);
  }

  /** An entity's look, once it has been drawn. */
  look(e: Entity): Look | undefined {
    return this.looks.of(e);
  }

  /** Is it drawn this frame (in sight, or a building on explored ground)? */
  shown(e: Entity): boolean {
    return this.looks.of(e)?.model.root.visible ?? false;
  }

  /** Effects keep pace with a game stepped without drawing (`Game.simulate`). */
  settle(dt: number) {
    this.g.outbox.drain(this.outs);
    this.fx.update(dt);
  }

  /** Close the audio and free the GPU context and canvas. */
  dispose() {
    this.trees?.dispose();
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
