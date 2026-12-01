/**
 * The battle behind the title. Two AIs play a real game on the Sundered Vale, but they don't meet for
 * minutes, so the title also keeps a fight going on open ground near the centre: each side marches
 * waves in from its own edge of the field, by command, and the camera drifts slowly over the melee.
 * It's a showcase on a throwaway local game, never online, so it may spawn freely.
 */
import { Game } from '../core/Game';
import { FACTIONS, type Faction, type UnitKey } from '../core/defs';
import type { Unit } from '../entities/Unit';
import { N, TILE, type GameMap } from '../world/GameMap';

const FIRST: UnitKey[] = ['melee', 'melee', 'melee', 'cavalry', 'ranged', 'ranged', 'melee', 'melee', 'caster', 'ranged', 'ranged', 'cavalry'];
const WAVE: UnitKey[] = ['melee', 'melee', 'cavalry', 'ranged', 'ranged', 'melee'];
/** Field size in tiles: about a screen wide at the title's zoom. */
const FW = 26,
  FH = 10;
/** How far left of centre the action sits, as a fraction of the view (the menu covers the left). */
export const BIAS = 0.16;
/** How far (world units) a staged soldier may chase before it is called back to the field. */
const LEASH = 30;

export interface TitleBattle {
  game: Game;
  /** Who is fighting, for the caption. */
  sides: [Faction, Faction];
  /** Pixel scale of the view (the menu's art shares it). */
  setScale(px: number): void;
  /** How far left of centre the action sits, as a fraction of the view (the menu covers the left). */
  bias: number;
}

/** The most open stretch of land near the middle of the map, as a tile rectangle. */
function field(map: GameMap) {
  let best = { tx: N / 2 - FW / 2, tz: N / 2 - FH / 2, score: Infinity };
  for (let tz = N / 2 - 48; tz < N / 2 + 48; tz += 2)
    for (let tx = N / 2 - 48; tx < N / 2 + 48; tx += 2) {
      let bad = 0;
      for (let z = 0; z < FH && bad < best.score; z++) for (let x = 0; x < FW; x++) if (!map.landFree(tx + x, tz + z)) bad += map.isLandTile(tx + x, tz + z) ? 1 : 8;
      // a lair's pack would join in, and pull the fight off to one side
      const lair = map.lairs.some((l) => Math.hypot(l.tx - tx - FW / 2, l.tz - tz - FH / 2) < 28);
      const score = bad * 10 + Math.hypot(tx + FW / 2 - N / 2, tz + FH / 2 - N / 2) * 0.5 + (lair ? 1000 : 0);
      if (score < best.score) best = { tx, tz, score };
    }
  return best;
}

/** The peoples drawn in their own art so far (the newer three still borrow theirs): the showcase fights with these. */
const SHOWN: Faction[] = ['crown', 'horn', 'wild'];

export function titleBattle(app: HTMLElement, px: number): TitleBattle {
  const a = SHOWN[Math.floor(Math.random() * SHOWN.length)];
  const others = SHOWN.filter((f) => f !== a);
  const b = others[Math.floor(Math.random() * others.length)];
  const game = new Game(app, { faction: a, enemyFaction: b, difficulty: 'normal', spectate: true });
  game.revealMap(true);
  const map = game.map;
  const F = field(map);
  const z0 = (F.tz + FH / 2) * TILE;
  const ends = [(F.tx + 1) * TILE, (F.tx + FW - 1) * TILE];
  const mid = { x: (F.tx + FW / 2) * TILE, z: z0 };
  const staged: Unit[][] = [[], []];
  // The terrain paints outward from the first seat over a minute. Paint what the first frame shows
  // now (the view at this scale, shifted left as the menu shifts it), and the land round it in
  // small pieces a frame.
  const ct = { x: Math.round(F.tx + FW / 2 - (innerWidth / px / 8 / TILE) * BIAS), z: F.tz + FH / 2 };
  const hw = Math.ceil(innerWidth / px / 8 / TILE / 2) + 4,
    hh = Math.ceil(innerHeight / px / 8 / TILE / 2) + 3;
  // (whole tiles inside the map: the painter indexes its pixel buffer by them)
  const paint = (x0: number, z0: number, x1: number, z1: number) => {
    x0 = Math.max(0, x0);
    z0 = Math.max(0, z0);
    x1 = Math.min(N - 1, x1);
    z1 = Math.min(N - 1, z1);
    if (x0 <= x1 && z0 <= z1) game.terrain.repaintTiles(x0, z0, x1, z1);
  };
  paint(ct.x - hw, ct.z - hh, ct.x + hw, ct.z + hh);
  const later: [number, number][] = [];
  // as far as the camera can wander: its rope, its drift, and the menu's shift coming off
  for (let z = ct.z - hh - 8; z < ct.z + hh + 8; z += 4)
    for (let x = ct.x - hw - 8; x < ct.x + hw + 16; x += 4) if (Math.abs(x + 2 - ct.x) > hw || Math.abs(z + 2 - ct.z) > hh) later.push([x, z]);
  later.sort((p, q) => Math.hypot(q[0] - ct.x, q[1] - ct.z) - Math.hypot(p[0] - ct.x, p[1] - ct.z));

  /** The nearest free land tile to a point (spawning in a wood or the river strands a unit). */
  const free = (x: number, z: number) => {
    const tx = Math.floor(x / TILE),
      tz = Math.floor(z / TILE);
    for (let r = 0; r < 6; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (map.landFree(tx + dx, tz + dz)) return { x: (tx + dx + 0.5) * TILE, z: (tz + dz + 0.5) * TILE };
    return { x, z };
  };
  const march = (team: 0 | 1, keys: UnitKey[], from: number) => {
    const side = team === 0 ? -1 : 1;
    const faction = game.players[team].faction;
    const us = keys.map((k, i) => {
      const p = free(from + side * Math.floor(i / 3) * 2.4, z0 + ((i % 3) - 1) * 2.6);
      return game.spawnUnit(k, team, faction, p.x, p.z);
    });
    staged[team].push(...us);
    // into the middle and fight whatever is there; the survivors hold it
    game.issue({ k: 'move', u: us.map((u) => u.id), x: mid.x - side * 2, z: mid.z, m: 'attackMove' });
  };
  // the first lines start close, so the clash is on screen from the first frame
  march(0, FIRST, mid.x - 14);
  march(1, FIRST, mid.x + 14);
  game.simulate(3);

  const out: TitleBattle = {
    game,
    sides: [a, b],
    bias: BIAS,
    setScale(px) {
      game.rig.setZoom(px);
    },
  };

  let t = 0,
    nextCheck = 0;
  const focus = { x: mid.x, z: mid.z };
  const cam = { x: mid.x, z: mid.z };
  game.rig.jumpTo(mid.x, mid.z);
  game.run((dt) => {
    t += dt;
    const piece = later.pop();
    if (piece) paint(piece[0], piece[1], piece[0] + 3, piece[1] + 3);
    // reinforcements: a side that has lost most of its line sends another wave from its own end;
    // anyone idle or chasing off the field is sent back into it
    if (game.time > nextCheck) {
      nextCheck = game.time + 2;
      for (const team of [0, 1] as const) {
        staged[team] = staged[team].filter((u) => !u.dead);
        const stray = staged[team].filter((u) => u.order.type === 'idle' || Math.abs(u.pos.x - mid.x) > LEASH || Math.abs(u.pos.z - mid.z) > LEASH / 2);
        if (stray.length) game.issue({ k: 'move', u: stray.map((u) => u.id), x: mid.x, z: mid.z, m: 'attackMove' });
        if (staged[team].length < 9 && staged[0].length + staged[1].length < 44) march(team, Math.random() < 0.3 ? [...WAVE, 'caster'] : WAVE, ends[team]);
      }
    }
    // follow the fighting, on a short rope from the field's middle: eased slowly, with a gentle drift
    let sx = 0,
      sz = 0,
      n = 0;
    for (const side of staged)
      for (const u of side)
        if (!u.dead && u.target) {
          sx += u.pos.x;
          sz += u.pos.z;
          n++;
        }
    if (n) {
      const fx = mid.x + Math.max(-10, Math.min(10, sx / n - mid.x)),
        fz = mid.z + Math.max(-6, Math.min(6, sz / n - mid.z));
      focus.x += (fx - focus.x) * Math.min(1, dt * 0.25);
      focus.z += (fz - focus.z) * Math.min(1, dt * 0.25);
    }
    const k = Math.min(1, dt * 0.6);
    const w = game.renderer.viewSize.w;
    cam.x += (focus.x - w * out.bias + Math.sin(t * 0.05) * 5 - cam.x) * k;
    cam.z += (focus.z + Math.sin(t * 0.037 + 1) * 3 - cam.z) * k;
    game.rig.lookAt(cam.x, cam.z);
  });
  return out;
}

/** "The Lionguard and the Tuskborn", for the caption. */
export const matchup = ([a, b]: [Faction, Faction]) => `${FACTIONS[a].name} and ${FACTIONS[b].name.replace(/^The /, 'the ')}`;
