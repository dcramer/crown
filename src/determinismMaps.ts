/**
 * The determinism check's staged games for the maps' twists.
 *
 * Ground that comes and goes (src/core/Shifts.ts): the Winterfold's mere and the Drowned March's tide. Just before the ground opens, a band of each side waits a little way off it toward
 * its own hall; it opens, both bands cross and fight on it, and the clock is put on to just before it closes, so
 * it goes with soldiers on it, who are hauled out at the shore. Played once as each side; anything the sim decides
 * from this machine's view shows up as a mismatch.
 *
 * The Cinderwaste's vents (src/core/Vents.ts): a band of each side stands round the vents on its own half and
 * marches on the other's; within two minutes a pair bursts, wherever the sim's own draw puts it. Meanwhile side 0
 * takes a Tar Derrick, an Old Watchfire and a Field Infirmary, hurt, and side 1 contests the first (the map's tech
 * buildings, docs/MAP-HOMAGES.md). The bands cross the Scar's Wild Bitterium on the way (stung, its crystal regrowing).
 *
 * The Moot's wildfire (src/core/Wildfire.ts): Thornwild archers in a wood and Lionguard soldiers at its edge, on
 * both halves; lightning strikes beside them, and the fire burns through the wood round them. Meanwhile both sides
 * hold a Relic Shrine, a Monk lifts one's relic, and a band marches on the other (Shrines.ts).
 *
 * The Long Ice (src/core/Shifts.ts `thin`): a band of each side meets on the river's middle stretch, enough of
 * them to crack it; it breaks under them and they are hauled out.
 *
 * The Mirefields' bog lights (src/core/Wisps.ts): once the lights are lit, a band of each side turns up under the
 * first pair, and marches on through the marsh.
 *
 * Hollowcrown's warg run (src/core/Wargs.ts): just before the packs come out, a band of each side waits on the low
 * road a little way round from each den, and the packs run into them. Meanwhile side 0 breaks its Quiet Den and side 1
 * its Hungry Den (src/core/Dens.ts), and each side hires a band at its nearer Hireling Post (src/core/Hirelings.ts).
 *
 * The Winterfold's homage (docs/MAP-HOMAGES.md §6): a few of each side hold the Watching Stone nearer the other's
 * Rockfall while a band of each breaks a Rockfall (worn down beforehand, to fall within the stage), then marches
 * through the open slot onto the stone the other holds.
 *
 * The Crowned Ring's Wayside Altars (src/core/Altars.ts): three of four sides each hold an altar; the fourth marches on
 * the third's and fights there, so it counts for nobody a while. A minute on, the first calls Thunder on the fight,
 * the second mends its army, and the first asks for a second Favour and is refused.
 */
import type { Game } from './core/Game';
import { moveCmd, orderCmd } from './core/Commands';
import { Building } from './entities/Building';
import { Unit } from './entities/Unit';
import { N, TILE, tc } from './world/GameMap';
import type { Team } from './core/defs';
import { DAY } from './core/Weather';
import { TIDE, type ShiftKind } from './core/Shifts';
import { dhypot } from './core/dmath';
import { RUN } from './core/Wargs';
import { drinkAtSprings, takeRuins } from './determinismHomages';

/** Game times just before each kind's ground opens, and just before it closes again (the large maps' kinds are staged in determinismLarge.ts). */
const TIMES: Partial<Record<ShiftKind, { open: number; close: number }>> = {
  mere: { open: DAY.day + DAY.dusk - 5, close: DAY.day + DAY.dusk + DAY.night + DAY.dawn - 3 },
  tide: { open: TIDE.cycle - 5, close: 2 * TIDE.cycle - TIDE.high - 3 },
};

/** The kind's shifting tile nearest the map's middle, and a waiting spot for each side toward its hall. */
function spots(g: Game, kind: ShiftKind) {
  const tiles = g.map.shifts.find((s) => s.kind === kind)?.tiles ?? [];
  let best = tiles[0] ?? 0;
  for (const i of tiles) if (dhypot((i % N) - 128, ((i / N) | 0) - 128) < dhypot((best % N) - 128, ((best / N) | 0) - 128)) best = i;
  const c = { x: tc(best % N), z: tc((best / N) | 0) };
  // a mere is wide, a ford narrow: wait past its far shore
  const out = kind === 'mere' ? 44 : 18;
  return ([0, 1] as Team[]).map((t) => {
    const s = g.map.starts[t];
    const dx = tc(s.tx) - c.x,
      dz = tc(s.tz) - c.z,
      d = dhypot(dx, dz);
    return { x: c.x + (dx / d) * out, z: c.z + (dz / d) * out };
  });
}

/** On the Drowned March, each side's worker raises a ley well on its moat's Black Seep, from the bank. */
function raiseOnSeeps(g: Game) {
  for (const t of [0, 1] as Team[]) {
    // the moat seeps are the first two, one each side's: take the nearer
    const st = g.map.starts[t];
    const s = g.map.seeps.slice(0, 2).sort((a, b) => dhypot(a.tx - st.tx, a.tz - st.tz) - dhypot(b.tx - st.tx, b.tz - st.tz))[0];
    const w = s && g.players[t].units.find((u) => u.isWorker && !u.dead);
    if (!w) continue;
    g.players[t].gold += 600;
    g.apply(t, orderCmd([w], { type: 'build', key: 'leywell', tx: s.tx, tz: s.tz }));
  }
}

export function shiftStage(kind: ShiftKind) {
  return {
    setup(g: Game) {
      g.time = TIMES[kind]!.open;
      const side = spots(g, kind);
      for (const t of [0, 1] as Team[])
        for (let i = 0; i < 8; i++) {
          const p = g.landNear(side[t].x + ((i % 4) - 1.5) * 2, side[t].z + Math.floor(i / 4) * 2, 4);
          if (p) g.spawnUnit(i % 3 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
        }
      raiseOnSeeps(g);
    },
    drive(g: Game) {
      const f = g.frameNo;
      // the ground holds: each band marches for the other's spot
      if (f === 10 * 60) {
        const side = spots(g, kind);
        for (const t of [0, 1] as Team[]) {
          const far = side[1 - t];
          g.apply(t, moveCmd(g.players[t].units.filter((u) => !u.dead && !u.isWorker), far.x, far.z, 'attackMove'));
        }
      }
      // the fight is on it: put the clock on to just before it goes
      if (f === 16 * 60) g.time = TIMES[kind]!.close;
    },
  };
}

export const ventStage = {
  setup(g: Game) {
    const v = g.map.vents;
    for (let k = 0; k < v.length; k++) {
      const t = (k % 2) as Team;
      for (let i = 0; i < 3; i++) {
        const p = g.landNear(tc(v[k].tx) + (i - 1) * 2, tc(v[k].tz) + 2, 4);
        if (p) g.spawnUnit(i ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
      }
    }
  },
  drive(g: Game) {
    if (g.frameNo === 5 * 60) takeRuins(g);
    if (g.frameNo !== 50 * 60) return;
    // after the first minute: each band marches on the other half's vents
    for (const t of [0, 1] as Team[]) {
      const v = g.map.vents[1 - t];
      g.apply(t, moveCmd(g.players[t].units.filter((u) => !u.dead && !u.isWorker), tc(v.tx), tc(v.tz), 'attackMove'));
    }
  },
};

export const wargStage = {
  setup(g: Game) {
    g.time = RUN.first - 3;
    const road = g.map.run;
    for (const t of [0, 1] as Team[]) {
      const w = road[(t * (road.length >> 1) + 2) % road.length];
      for (let i = 0; i < 6; i++) {
        const p = g.landNear(tc(w.tx) + ((i % 3) - 1) * 2, tc(w.tz) + Math.floor(i / 3) * 2, 4);
        if (p) g.spawnUnit(i % 2 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
      }
    }
    breakDens(g);
    standAtPosts(g);
  },
  drive(g: Game) {
    // each side hires at the post its soldier stands by (Hirelings.ts)
    if (g.frameNo === 2 * 60) for (const t of [0, 1] as Team[]) if (posted[t]) g.apply(t, { k: 'hire', b: posted[t] });
  },
};

/** The post each side stands a soldier by, by id (0: none on this map). */
const posted = [0, 0];
function standAtPosts(g: Game) {
  const posts = g.entities.filter((e): e is Building => e instanceof Building && e.key === 'post' && !e.dead);
  for (const t of [0, 1] as Team[]) {
    const st = g.map.starts[t];
    const b = posts.sort((p, q) => dhypot(p.tx - st.tx, p.tz - st.tz) - dhypot(q.tx - st.tx, q.tz - st.tz))[0];
    posted[t] = b?.id ?? 0;
    if (!b) continue;
    g.players[t].gold += 600;
    g.spawnUnit('melee', t, g.players[t].faction, b.cx, b.cz + 3 * TILE);
  }
}

/** Side 0 sets a war band on its Quiet Den and side 1 on its Hungry one (Dens.ts): broods by grade, a purse, an item. */
function breakDens(g: Game) {
  for (const [t, grade] of [[0, 0], [1, 2]] as [Team, number][]) {
    const st = g.map.starts[t];
    const l = g.map.lairs.filter((x) => x.grade === grade).sort((a, b) => dhypot(a.tx - st.tx, a.tz - st.tz) - dhypot(b.tx - st.tx, b.tz - st.tz))[0];
    if (!l) continue;
    const band: Unit[] = [];
    for (let i = 0; i < 10; i++) {
      const p = g.landNear(tc(l.tx) + 3 + ((i % 5) - 2) * 2, tc(l.tz) + 14 + Math.floor(i / 5) * 2, 5);
      if (p) band.push(g.spawnUnit(i % 3 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z));
    }
    g.apply(t, moveCmd(band, tc(l.tx) + 3, tc(l.tz) + 3, 'attackMove'));
  }
}

/** The wooded tile nearest the map's middle on the south-west half with wood all round it. */
function deepWood(g: Game) {
  const m = g.map;
  let best = -1,
    bd = 1e9;
  for (let z = 8; z < N - 8; z++)
    for (let x = 8; x < z; x++) {
      let n = 0;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) n += m.trees[(z + dz) * N + x + dx];
      const d = dhypot(x - 128, z - 128);
      if (n === 25 && d < bd) (bd = d), (best = z * N + x);
    }
  return best;
}

export const fireStage = {
  setup(g: Game) {
    const w = deepWood(g);
    if (w < 0) return;
    for (const i of [w, (N - 1 - ((w / N) | 0)) * N + (N - 1 - (w % N))]) {
      const x = tc(i % N),
        z = tc((i / N) | 0);
      for (let k = 0; k < 4; k++) g.spawnUnit('ranged', 1, 'wild', x + (k - 1.5) * 2, z + 2);
      for (let k = 0; k < 4; k++) {
        const p = g.landNear(x + (k - 1.5) * 2, z - 10, 6);
        if (p) g.spawnUnit('melee', 0, 'crown', p.x, p.z);
      }
    }
  },
  drive(g: Game) {
    if (g.frameNo === 3 * 60) holdShrines(g);
    if (g.frameNo === 4 * 60) huntBoars(g);
    if (g.frameNo === 3 * 60) herdFlocks(g);
    if (g.frameNo === 60) holdMarkets(g);
    if (g.frameNo !== 2 * 60) return;
    const w = deepWood(g);
    if (w >= 0) for (const i of [w, (N - 1 - ((w / N) | 0)) * N + (N - 1 - (w % N))]) g.sites.fire?.ignite(i);
  },
};

/**
 * The Moot's Relic Shrines: side 0 holds the first with a Monk, who lifts its relic and walks off with it, and a
 * soldier; side 1 holds the second, and a band of side 0 marches on it.
 */
/** Side 0 and its ally each stand three soldiers at one of their Market Road's villages, so a cart sets out and pays. */
function holdMarkets(g: Game) {
  const road = g.map.markets[0];
  const ally = g.teams().find((t) => t !== 0 && g.allied(0, t));
  if (!road || ally === undefined) return;
  road.forEach((v, k) => {
    const t = k ? ally : 0;
    for (let i = 0; i < 3; i++) g.spawnUnit('melee', t, g.players[t].faction, tc(v.tx) + 8, tc(v.tz) + i * 2);
  });
}

/** A soldier of each side stands by a stray flock, which trots off for its hall; one of side 1's walks out to meet it. */
function herdFlocks(g: Game) {
  const [a, b] = g.map.flocks;
  if (!a || !b) return;
  const s0 = g.spawnUnit('melee', 0, g.players[0].faction, tc(a.tx) + 3, tc(a.tz));
  const s1 = g.spawnUnit('melee', 1, g.players[1].faction, tc(b.tx) - 3, tc(b.tz));
  g.apply(0, orderCmd([s0], { type: 'standGround' }));
  g.apply(1, orderCmd([s1], { type: 'standGround' }));
  const r = g.spawnUnit('cavalry', 1, g.players[1].faction, tc(a.tx) - 30, tc(a.tz) + 20);
  g.apply(1, orderCmd([r], { type: 'move', x: tc(a.tx) - 6, z: tc(a.tz) + 6 }));
}

/** Each side sends three soldiers at a boar of the wallow in its half; the other boar is struck by the far side's archer. */
function huntBoars(g: Game) {
  const boars = g.entities.filter((e): e is Unit => e instanceof Unit && e.key === 'boar' && !e.dead);
  g.map.wallows.forEach((w, t) => {
    const near = boars.filter((b) => dhypot(b.pos.x - tc(w.tx), b.pos.z - tc(w.tz)) < 6 * TILE);
    if (!near.length) return;
    const side = t as Team;
    const band = [0, 1, 2].map((k) => g.spawnUnit('melee', side, g.players[side].faction, near[0].pos.x - 8, near[0].pos.z - 2 + k * 2));
    g.apply(side, orderCmd(band, { type: 'attack', target: near[0] }));
    if (near[1]) {
      const foe = (1 - t) as Team;
      const a = g.spawnUnit('ranged', foe, g.players[foe].faction, near[1].pos.x + 8, near[1].pos.z);
      g.apply(foe, orderCmd([a], { type: 'attack', target: near[1] }));
    }
  });
}

function holdShrines(g: Game) {
  const [a, b] = g.entities.filter((e): e is Building => e instanceof Building && e.key === 'shrine');
  if (!a || !b) return;
  g.spawnUnit('caster', 0, 'crown', a.cx + 3, a.cz + 3);
  g.apply(0, orderCmd([g.spawnUnit('melee', 0, 'crown', a.cx - 3, a.cz + 3)], { type: 'standGround' }));
  g.apply(1, orderCmd([0, 1, 2].map((k) => g.spawnUnit('melee', 1, 'wild', b.cx - 3 + k * 2, b.cz + 3)), { type: 'standGround' }));
  g.apply(0, moveCmd([0, 1, 2, 3].map((k) => g.spawnUnit('melee', 0, 'crown', a.cx + k * 2, a.cz - 6)), b.cx, b.cz, 'attackMove'));
}

export const thinStage = {
  setup(g: Game) {
    const g0 = g.map.shifts.filter((s) => s.kind === 'thin');
    const mid = g0[g0.length >> 1]?.tiles ?? [];
    if (!mid.length) return;
    let sx = 0,
      sz = 0;
    for (const i of mid) (sx += i % N), (sz += (i / N) | 0);
    const c = { x: tc(Math.round(sx / mid.length)), z: tc(Math.round(sz / mid.length)) };
    // each band on its own bank, across the ice from the other (the crease runs x = z)
    for (const t of [0, 1] as Team[])
      for (let i = 0; i < 9; i++) {
        const p = g.landNear(c.x + (t ? 16 : -16) + (i % 3) * 2, c.z + (t ? -16 : 16) + Math.floor(i / 3) * 2, 6);
        if (p) g.spawnUnit(i % 3 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
      }
    // and the Old Battlefield: two workers of side 0 stripping one wreck, one of side 1 at another, and a side-1
    // soldier walking up to contest the first (Wrecks.ts)
    const [w0, w1] = g.entities.filter((e): e is Building => e instanceof Building && e.key === 'wreck');
    if (!w0 || !w1) return;
    for (const k of [1, -1]) g.spawnUnit('worker', 0, g.players[0].faction, w0.cx + k * 2.6, w0.cz);
    g.spawnUnit('worker', 1, g.players[1].faction, w1.cx + 2.6, w1.cz);
    const r = g.spawnUnit('melee', 1, g.players[1].faction, w0.cx, w0.cz + 20);
    g.apply(1, moveCmd([r], w0.cx, w0.cz + 2.6, 'move'));
  },
  drive(g: Game) {
    if (g.frameNo !== 3 * 60) return;
    // both bands march onto the ice at the middle
    const mid = g.map.shifts.filter((s) => s.kind === 'thin');
    const tiles = mid[mid.length >> 1]?.tiles ?? [];
    const i = tiles[tiles.length >> 1] ?? 0;
    for (const t of [0, 1] as Team[]) g.apply(t, moveCmd(g.players[t].units.filter((u) => !u.dead && !u.isWorker), tc(i % N), tc((i / N) | 0), 'attackMove'));
  },
};

const altarsOf = (g: Game) => g.entities.filter((e): e is Building => e instanceof Building && e.key === 'altar');
export const altarStage = {
  setup(g: Game) {
    const altars = altarsOf(g);
    for (const t of [0, 1, 2, 3] as Team[]) {
      const at = altars[t === 3 ? 3 : t];
      for (let i = 0; i < 4; i++) {
        const p = g.landNear(at.cx + ((i % 2) - 0.5) * 3, at.cz + (Math.floor(i / 2) + 2.5) * TILE, 6);
        if (p) g.spawnUnit(i % 2 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
      }
    }
  },
  drive(g: Game) {
    const f = g.frameNo;
    const altars = altarsOf(g);
    if (f === 2 * 60) g.apply(3, moveCmd(g.players[3].units.filter((u) => !u.dead && !u.isWorker), altars[2].cx, altars[2].cz + 2 * TILE, 'move'));
    if (f === 66 * 60) g.apply(0, { k: 'favour', f: 'bolt', x: altars[2].cx, z: altars[2].cz + 2 * TILE });
    if (f === 67 * 60) g.apply(1, { k: 'favour', f: 'mend' });
    if (f === 68 * 60) g.apply(0, { k: 'favour', f: 'reveal' });
  },
};

export const wispStage = {
  setup() {},
  drive(g: Game) {
    const l = g.sites.wisps?.lights;
    if (!l || l.length < 2) return;
    if (g.frameNo === 2 * 60)
      for (const t of [0, 1] as Team[])
        for (let i = 0; i < 6; i++) {
          const p = g.landNear(l[t].x + ((i % 3) - 1) * 1.5, l[t].z + (Math.floor(i / 3) - 0.5) * 1.5, 3);
          if (p) g.spawnUnit(i % 2 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
        }
    if (g.frameNo === 4 * 60) for (const t of [0, 1] as Team[]) g.apply(t, moveCmd(g.players[t].units.filter((u) => !u.dead && !u.isWorker), l[t].x + 12, l[t].z, 'move'));
    // and the Rush Bridges' springs and pools: hurt soldiers and spent casters of both sides meet at each
    if (g.frameNo === 6 * 60) drinkAtSprings(g);
  },
};

/** The Winterfold's heaps and stones, in map order (one on each half). */
const feature = (g: Game, key: 'rocks' | 'watchstone') => g.entities.filter((e): e is Building => e instanceof Building && e.key === key);

/** The open end of a Rockfall's slot nearer a side's hall. */
function mouth(g: Game, k: number, t: Team) {
  const s = g.map.starts[t];
  const ends = g.map.rocks[k].cut.filter((i) => g.map.landFree(i % N, (i / N) | 0));
  let best = ends[0];
  for (const i of ends) if (dhypot((i % N) - s.tx, ((i / N) | 0) - s.tz) < dhypot((best % N) - s.tx, ((best / N) | 0) - s.tz)) best = i;
  return { x: tc(best % N), z: tc((best / N) | 0) };
}

export const leanStage = {
  setup(g: Game) {
    const stones = feature(g, 'watchstone');
    for (const h of feature(g, 'rocks')) h.hp = 300;
    for (const t of [0, 1] as Team[]) {
      const at = mouth(g, t, t);
      for (let i = 0; i < 6; i++) {
        const p = g.landNear(at.x + ((i % 3) - 1) * 2, at.z + Math.floor(i / 3) * 2, 8);
        if (p) g.spawnUnit(i % 2 ? 'melee' : 'siege', t, g.players[t].faction, p.x, p.z);
      }
      const st = stones[t];
      for (let i = 0; i < 2; i++) {
        const p = g.landNear(st.cx + (i ? 2 : -2), st.cz + 2, 4);
        if (p) g.spawnUnit('ranged', t, g.players[t].faction, p.x, p.z);
      }
    }
  },
  drive(g: Game) {
    const f = g.frameNo;
    const heaps = feature(g, 'rocks');
    const band = (t: Team) => g.players[t].units.filter((u) => !u.dead && !u.isWorker && u.key !== 'ranged');
    // each side's band breaks the heap before it
    if (f === 2 * 60) for (const t of [0, 1] as Team[]) if (heaps[t]) g.apply(t, orderCmd(band(t), { type: 'attack', target: heaps[t] }));
    // and marches through onto the stone the other side holds
    if (f === 14 * 60)
      for (const t of [0, 1] as Team[]) {
        const st = feature(g, 'watchstone')[1 - t];
        g.apply(t, moveCmd(band(t), st.cx, st.cz, 'attackMove'));
      }
  },
};
