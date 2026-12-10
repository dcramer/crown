/**
 * The map's sites and what happens at them, outside the core loop: villages that change hands by
 * presence and send tribute, treasure chests and the relics razed lairs leave, bridges that burn and
 * are rebuilt, and veins and ley stones coming back where their works or well was razed.
 */
import { canLift, takeRelic } from './Relics';
import { Vec3 } from './vec';
import { isCart } from './Market';
import type { Game } from './Game';
import { BUILDINGS, BUILDING_NAMES, MENDING, TRIBUTE, isSeat, type BuildingKey, type Team, NEUTRAL, type Side } from './defs';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { Ground, N, TILE, tc, toTile } from '../world/GameMap';
import { srand } from './rng';
import { dhypot } from './dmath';
import { Pedlar } from './Pedlar';
import { Eel } from './Eel';
import { Shifts } from './Shifts';
import { Vents } from './Vents';
import { Wargs } from './Wargs';
import { Wildfire } from './Wildfire';
import { Wisps } from './Wisps';
import { count, defineUsage } from './usage';
import { Spill } from './Spill';
import { Stones } from './Stones';
import { Shrines } from './Shrines';
import { mendAtSprings } from './Springs';

const RUIN_TAKEN = defineUsage({ id: 'ruins.taken', about: 'Wellwright ruins taken', after: 12, min: 0.5 });
const CRATES = defineUsage({ id: 'crates.opened', about: 'strongboxes a side opened on the Cinderwaste', maps: ['waste'], feature: 'crates', after: 12, min: 1 });
const TECH_HELD = defineUsage({ id: 'tech.held', about: 'seconds a side holds a Tar Derrick or Field Infirmary', maps: ['waste', 'wheel'], feature: 'tech', after: 12, min: 60 });

export class Sites {
  /** Veins, ley stones and relics waiting to appear (after a razing, or a lair's fall). */
  readonly pendingSites: { key: BuildingKey; tx: number; tz: number; t: number; gold?: number }[] = [];
  /** Capture progress and tribute timers per village. */
  private villageState = new Map<Building, { who: number; prog: number; tribute: number }>();

  /** The Pedlar's Wagon and its round (Pedlar.ts). */
  readonly pedlar: Pedlar;
  /** The Sunder's eel, under the fords (Eel.ts). */
  readonly eel: Eel;
  /** Ground that comes and goes (Shifts.ts: the Winterfold's mere, the March's tide); built on the first tick. */
  shifts: Shifts | undefined;
  /** The Cinderwaste's vents (Vents.ts); null on a map without them (and no draw from the sim stream). */
  vents: Vents | null | undefined;
  /** Hollowcrown's warg run (Wargs.ts); null on a map without a run. */
  wargs: Wargs | null | undefined;
  /** The Moot's dry woods (Wildfire.ts); null on a map without them. */
  fire: Wildfire | null | undefined;
  /** The Mirefields' bog lights (Wisps.ts); null on a map without them. */
  wisps: Wisps | null | undefined;
  /** The Hearthmouth's pit, spilling at nightfall (Spill.ts); null on a map without one, undefined until the first tick. */
  spill: Spill | null | undefined;
  /** The Winterfold's Watching Stones (Stones.ts); null on a map without them, undefined until the first tick. */
  stones: Stones | null | undefined;
  /** The Moot's Relic Shrines (Shrines.ts); null on a map without them, undefined until the first tick. */
  shrines: Shrines | null | undefined;
  /** Sight a side holds over a spot for a while (a Scroll of Far Sight), radius in tiles. */
  sights: { team: Team; x: number; z: number; r: number; until: number }[] = [];
  /** The buildings the once-a-second rules tend (villages, ruins, pickups, bridges), in spawn order: a short
   * list instead of every entity. Game.spawnBuilding hands each one in (`add`). */
  private placed: Building[] = [];

  constructor(private g: Game) {
    this.pedlar = new Pedlar(g);
    this.eel = new Eel(g);
  }

  /** A new building: kept if a rule here tends it. */
  add(b: Building) {
    if (b.def.capturable || b.def.pickup || b.key === 'bridge') this.placed.push(b);
  }

  /** Every tick: bring back razed sites whose footprint is clear. */
  respawn() {
    for (let i = this.pendingSites.length - 1; i >= 0; i--) {
      const ps = this.pendingSites[i];
      if (this.g.time < ps.t) continue;
      let clear = true;
      for (let z = ps.tz; z < ps.tz + BUILDINGS[ps.key].size; z++) for (let x = ps.tx; x < ps.tx + BUILDINGS[ps.key].size; x++) if (this.g.map.occupied[z * N + x]) clear = false;
      if (!clear) continue;
      this.pendingSites.splice(i, 1);
      const b = this.g.spawnBuilding(ps.key, NEUTRAL, 'neutral', ps.tx, ps.tz, true);
      if (ps.key === 'goldmine') b.gold = ps.gold ?? 0;
    }
  }

  /** Once a second: villages, treasure, bridges being rebuilt. */
  tick(step: number) {
    if (this.placed.some((b) => b.removed)) this.placed = this.placed.filter((b) => !b.removed);
    this.tendVillages(step);
    this.mend(step);
    if (this.g.map.springs.length || this.g.map.pools.length) mendAtSprings(this.g, step);
    this.tendPickups(step);
    this.mendBridges();
    this.pedlar.tick();
    this.eel.tick();
    (this.shifts ??= new Shifts(this.g)).tick();
    if (this.vents === undefined) this.vents = this.g.map.vents.length ? new Vents(this.g) : null;
    this.vents?.tick();
    if (this.wargs === undefined) this.wargs = this.g.map.run.length ? new Wargs(this.g) : null;
    this.wargs?.tick();
    if (this.fire === undefined) this.fire = this.g.map.wildfire ? new Wildfire(this.g) : null;
    this.fire?.tick();
    if (this.wisps === undefined) this.wisps = this.g.map.wisps ? new Wisps(this.g) : null;
    this.wisps?.tick();
    if (this.spill === undefined) this.spill = this.g.map.spill ? new Spill(this.g) : null;
    this.spill?.tick();
    if (this.stones === undefined) this.stones = this.g.map.stones.length ? new Stones(this.g) : null;
    this.stones?.tick();
    if (this.shrines === undefined) this.shrines = this.g.map.shrines.length ? new Shrines(this.g) : null;
    this.shrines?.tick();
    if (this.sights.length) this.sights = this.sights.filter((s) => s.until > this.g.time);
  }

  // ---------------------------------------------------------------------------
  // Treasure: crates turn up in the wilds in mirrored pairs; relics are what a razed lair leaves.

  private crateT = 90;
  private revealUntil = -1;

  private tendPickups(step: number) {
    if (this.revealUntil > 0 && this.g.time > this.revealUntil) {
      this.revealUntil = -1;
      if (!this.g.opts.spectate) this.g.sight.revealAll = false;
    }
    for (let i = 0, n = this.placed.length; i < n; i++) {
      const b = this.placed[i];
      if (!b.def.pickup || b.dead || b.removed) continue;
      // the first soldier or worker to reach it claims it
      let who: Unit | null = null;
      for (const e of this.g.spatial.query(b.cx, b.cz, 3)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL || e.domain === 'air' || e.key === 'wagon') continue;
        if (b.def.pickup === 'relic' && !canLift(this.g, e)) continue;
        if (b.distTo(e.pos.x, e.pos.z) < 1.4) who = e;
      }
      if (who) this.claimPickup(b, who);
    }
    // (a map may turn up its strongboxes faster, and hold more at once: the Cinderwaste's two, `map.crates`)
    const k = this.g.map.crates;
    this.crateT -= step * k;
    if (this.crateT <= 0) {
      this.crateT = 110 + srand() * 40;
      if (this.placed.filter((b) => b.key === 'crate' && !b.dead).length < 4 * k) this.spawnCratePair();
    }
  }

  private spawnCratePair() {
    const m = this.g.map;
    const halls = this.g.players.flatMap((p) => p.buildings.filter((b) => !b.dead && isSeat(b.key)));
    const ok = (tx: number, tz: number) => m.buildable(tx, tz) && !halls.some((h) => dhypot(h.cx - tc(tx), h.cz - tc(tz)) < 50) && !this.g.spatial.query(tc(tx), tc(tz), 3).some((e) => e instanceof Building);
    for (let tries = 0; tries < 60; tries++) {
      const tx = 4 + Math.floor(srand() * (N - 8)),
        tz = 4 + Math.floor(srand() * (N - 8));
      const mx = N - 1 - tx,
        mz = N - 1 - tz;
      if (!ok(tx, tz) || !ok(mx, mz) || dhypot(tx - mx, tz - mz) < 20) continue;
      this.g.spawnBuilding('crate', NEUTRAL, 'neutral', tx, tz, true);
      this.g.spawnBuilding('crate', NEUTRAL, 'neutral', mx, mz, true);
      return;
    }
  }

  private claimPickup(b: Building, u: Unit) {
    const team = u.team as Team;
    // an Empire's Monk takes a relic up and carries it home rather than spending it (Relics.ts)
    if (b.def.pickup === 'relic' && takeRelic(this.g, u)) {
      b.dead = true;
      b.setOccupancy(-1);
      b.dispose();
      return;
    }
    const p = this.g.players[team];
    const r = srand();
    let text: string;
    const near = (k: 'melee' | 'ranged' | 'cavalry' | 'troll', n: number, t: Team) => {
      for (let i = 0; i < n; i++) {
        const s = this.g.freeTileNear(b, 'land', u.pos);
        if (s) this.g.gift(k, t, s.x, s.z);
      }
    };
    if (b.def.pickup === 'crate') count(this.g, team, CRATES);
    // a Free Company's finds go to Captain Nell as items (Companies.ts)
    const item = this.g.companies.loot(team, b.def.pickup!);
    if (item) text = item;
    else if (b.def.pickup === 'relic') {
      if (r < 0.3) {
        p.gold += 2000;
        text = "A drake's hoard: 2,000 gold";
      } else if (r < 0.6) {
        p.bannerUntil = this.g.time + 180;
        text = 'A war banner: your army strikes harder for three minutes';
      } else if (r < 0.8) {
        for (const x of p.units) if (!x.dead) x.hp = x.maxHp;
        for (const x of p.buildings) if (!x.dead && x.built) x.hp = Math.min(x.maxHp, x.hp + x.maxHp * 0.5);
        text = 'A mending stone: your army is made whole and your buildings half-mended';
      } else {
        near('troll', 2, team);
        text = 'The brood bends the knee: two hill trolls join you';
      }
    } else {
      if (r < 0.4) {
        // the Free Companies know where to look: a strongbox pays them half again
        const loot = p.faction === 'coin' ? 750 : 500;
        p.gold += loot;
        text = `A strongbox of gold: ${loot}`;
      } else if (r < 0.6) {
        const ley = p.faction === 'coin' ? 225 : 150;
        p.oil += ley;
        text = `A cache of ley crystals: ${ley} aether`;
      } else if (r < 0.85) {
        near(srand() < 0.5 ? 'melee' : 'ranged', 2, team);
        text = 'Two lost veterans were guarding it: they join you';
      } else {
        text = "A seer's glass: the whole Vale is revealed for 30 seconds";
        if (team === this.g.localTeam && !this.g.opts.spectate) {
          this.g.sight.revealAll = true;
          this.revealUntil = this.g.time + 30;
        }
        this.g.revealed[team] = this.g.time + 30;
      }
    }
    this.g.notify(team, text, 'good');
    if (b.def.pickup === 'relic') for (const t of this.g.teams()) if (t !== team) this.g.notify(t, this.g.allied(t, team) ? 'An ally has claimed a relic' : 'The enemy has claimed a relic', 'warn');
    this.g.sound.play('coin', b.pos);
    this.g.fx.magicBurst(b.pos.clone().setY(1), [1.4, 1.1, 0.4], 14);
    b.dead = true;
    b.setOccupancy(-1);
    b.dispose();
  }

  private seatOf(team: Team, x: number, z: number): Building | null {
    let best: Building | null = null,
      bd = 1e9;
    for (const b of this.g.players[team].buildings) {
      if (b.dead || !b.built || !isSeat(b.key)) continue;
      const d = b.distTo(x, z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  private tendVillages(step: number) {
    const R = 5 * TILE;
    for (let i = 0, n = this.placed.length; i < n; i++) {
      const v = this.placed[i];
      // villages and the Wellwright ruins alike
      if (!v.def.capturable || v.dead || v.removed) continue;
      let st = this.villageState.get(v);
      if (!st) {
        st = { who: -1, prog: 0, tribute: 25 };
        this.villageState.set(v, st);
      }
      const near = this.g.players.map(() => 0);
      // the Thornwild never take a village; their presence only contests it, or frees one held by a foe
      const wild = this.g.players.map(() => 0);
      let guarded = false;
      for (const e of this.g.spatial.query(v.cx, v.cz, R + v.size * TILE + 8)) {
        // (nor do the Gnash's Hogvesters and Yaks hold one)
        if (!(e instanceof Unit) || e.dead || e.hidden || e.domain === 'air' || e.key === 'wagon' || e.key === 'critter' || e.key === 'hogvester' || (e.key === 'camp' && e.faction === 'horn')) continue;
        // a village's monster guards must fall before anyone can claim it
        if (e.def.monster) {
          if (v.distTo(e.pos.x, e.pos.z) < R + 8) guarded = true;
          continue;
        }
        if (e.team === NEUTRAL || v.distTo(e.pos.x, e.pos.z) > R) continue;
        if (e.faction === 'wild' && v.key === 'village') wild[e.team]++;
        else near[e.team]++;
      }
      // one alliance alone takes it (allies stand together without contesting); two or more contest it
      const g = this.g;
      const here = near.map((n, t) => n + wild[t]);
      const alliances = new Set(here.flatMap((n, t) => (n ? [g.alliance[t]] : [])));
      let holder = -1;
      let frees = false;
      let force = 0;
      if (!guarded && alliances.size === 1) {
        const side = here.flatMap((n, t) => (n ? [t] : []));
        force = side.reduce((a, t) => a + here[t], 0);
        // the ally with the most soldiers there takes it (the lower side on a tie); only forest walkers, it's freed
        const takers = side.filter((t) => near[t]);
        frees = !takers.length;
        const pool = frees ? side : takers;
        holder = pool.reduce((best, t) => ((frees ? wild[t] > wild[best] : near[t] > near[best]) ? t : best), pool[0]);
      }
      if (holder >= 0 && !g.allied(holder, v.team) && !(frees && v.team === NEUTRAL)) {
        if (st.who !== holder) {
          st.who = holder;
          st.prog = 0;
        }
        // a few soldiers take it faster than one; ten seconds for one alone
        st.prog += step * Math.min(3, 0.6 + force * 0.4);
        if (st.prog >= 10) {
          this.claimVillage(v, frees ? NEUTRAL : (holder as Team), holder as Team);
          continue;
        }
      } else st.prog = Math.max(0, st.prog - step * 2);
      if (v.team !== NEUTRAL && v.key === 'village') {
        st.tribute -= step;
        if (st.tribute <= 0) {
          st.tribute = 45;
          this.sendTribute(v);
        }
      }
    }
    // wagons that reach a hall pay out; lost ones head for the nearest one again
    for (const p of this.g.players)
      for (const u of p.units) {
        if (u.dead || u.key !== 'wagon' || isCart(this.g, u)) continue;
        const seat = this.seatOf(p.team, u.pos.x, u.pos.z);
        if (!seat) continue;
        if (seat.distTo(u.pos.x, u.pos.z) < seat.size * TILE * 0.5 + 2.5) {
          const amt = TRIBUTE;
          p.gold += amt * p.harvestBonus;
          p.stats.gold += amt * p.harvestBonus;
          if (p.team === this.g.localTeam) this.g.fx.floatText(u.pos.clone().setY(1.5), `+${Math.round(amt * p.harvestBonus)}`, '#ffe58a');
          u.dead = true;
          u.setSelected(false);
          u.dispose();
        } else if (u.order.type === 'idle') this.toSeat(u, seat);
      }
  }

  private claimVillage(v: Building, team: Side, by: Team = team as Team) {
    const { tx, tz } = v;
    const was = v.team;
    if (was !== NEUTRAL) {
      const list = this.g.players[was].buildings;
      const i = list.indexOf(v);
      if (i >= 0) list.splice(i, 1);
    }
    v.setOccupancy(-1);
    v.dead = true;
    v.setSelected(false);
    v.dispose();
    this.villageState.delete(v);
    const nv = this.g.spawnBuilding(v.key, team, 'neutral', tx, tz, true);
    this.villageState.set(nv, { who: -1, prog: 0, tribute: 20 });
    if (v.key !== 'village') return this.ruinTaken(v.key, was, team, by);
    this.g.chronicle.village(team, was);
    if (team === NEUTRAL) this.g.notify(by, 'A village is freed from the foe', 'good');
    else this.g.notify(team, 'A village swears fealty', 'good');
    if (was !== NEUTRAL) this.g.notify(was as Team, team === NEUTRAL ? 'A village no longer pays us' : 'A village now pays the enemy', 'bad');
  }

  private ruinTaken(k: BuildingKey, was: Side, team: Side, by: Team) {
    if (team !== NEUTRAL) count(this.g, team, RUIN_TAKEN);
    const name = BUILDING_NAMES.crown[k];
    const boon =
      k === 'pumphouse' ? `+${BUILDINGS.pumphouse.yields?.oil} aether a second`
      : k === 'derrick' ? `+${BUILDINGS.derrick.yields?.gold} gold a second`
      : k === 'watchfire' ? `we see ${BUILDINGS.watchfire.sight} tiles around it`
      : k === 'muster' ? 'it counts toward our Muster'
      : 'our soldiers heal beside it';
    if (team === NEUTRAL) this.g.notify(by, `The ${name} is freed from the foe`, 'good');
    else this.g.notify(team, `The ${name} is ours: ${boon}`, 'good');
    if (was !== NEUTRAL) this.g.notify(was as Team, team === NEUTRAL ? `We no longer hold the ${name}` : `The enemy holds the ${name}`, 'bad');
  }

  /** Each Mending House (or Field Infirmary) heals its holder's side (and allies) standing near it. */
  private mend(step: number) {
    const g = this.g;
    for (const e of this.placed) {
      if (e.team === NEUTRAL || e.dead) continue;
      if (e.key === 'derrick' || e.key === 'infirmary') count(g, e.team, TECH_HELD, step);
      if (e.key !== 'mendinghouse' && e.key !== 'infirmary') continue;
      const R = MENDING.reach * TILE + e.size;
      for (const u of g.spatial.query(e.cx, e.cz, R)) {
        if (!(u instanceof Unit) || u.dead || u.hidden || !g.allied(u.team, e.team) || u.hp >= u.maxHp || e.distTo(u.pos.x, u.pos.z) > MENDING.reach * TILE) continue;
        u.hp = Math.min(u.maxHp, u.hp + MENDING.hp * step);
        g.fx.magicBurst(u.pos.clone().setY(0.8), [0.5, 1.2, 0.6], 2);
      }
    }
  }

  private sendTribute(v: Building) {
    const team = v.team as Team;
    const seat = this.seatOf(team, v.cx, v.cz);
    if (!seat) return;
    const spot = this.g.freeTileNear(v, 'land', new Vec3(seat.cx, 0, seat.cz));
    if (!spot) return;
    const w = this.g.spawnUnit('wagon', team, this.g.players[team].faction, spot.x, spot.z);
    this.toSeat(w, seat);
  }

  /**
   * Send a wagon to the open ground beside its hall nearest it, where it is paid. One fixed side of the hall, built
   * over in a crowded town, ended its way out of the hall's reach: it stood there unpaid, and was sent there again.
   */
  private toSeat(w: Unit, seat: Building) {
    const at = this.g.freeTileNear(seat, 'land', w.pos) ?? { x: seat.cx, z: seat.cz + seat.size };
    w.command({ type: 'move', x: at.x, z: at.z });
  }

  // ---------------------------------------------------------------------------
  // Bridges burn: the deck falls into the river (taking anyone on it), and workers can rebuild it.

  private crossingOf(b: Building) {
    return this.g.map.crossings.find((c) => c.kind === 'bridge' && Math.floor(c.x) === b.tx && Math.floor(c.z) === b.tz) ?? null;
  }

  /** The bank end of a bridge nearest a point: workers rebuild from the shore. */
  bridgeEnd(b: Building, x: number, z: number): { x: number; z: number } | null {
    const c = this.crossingOf(b);
    if (!c) return null;
    const ends = [1, -1].map((s) => ({ x: tc(0) - TILE / 2 + (c.x + c.ux * c.len * s) * TILE, z: (c.z + c.uz * c.len * s) * TILE }));
    return ends.sort((a, e) => dhypot(a.x - x, a.z - z) - dhypot(e.x - x, e.z - z))[0];
  }

  breakBridge(b: Building) {
    const c = this.crossingOf(b);
    if (!c) return;
    const m = this.g.map;
    c.broken = true;
    c.tiles = [];
    const r = Math.ceil(c.len + 2);
    for (let z = Math.floor(c.z) - r; z <= c.z + r; z++)
      for (let x = Math.floor(c.x) - r; x <= c.x + r; x++) {
        if (!m.inBounds(x, z) || m.ground[z * N + x] !== Ground.Bridge) continue;
        m.ground[z * N + x] = Ground.Water;
        c.tiles.push(z * N + x);
      }
    m.version++;
    // the land parts here: what a unit can reach on foot (landReachable) must know it
    m.relink();
    // anyone on the deck goes into the river
    const on = new Set(c.tiles);
    for (const p of this.g.players)
      for (const u of p.units) if (!u.dead && !u.hidden && u.domain === 'land' && on.has(toTile(u.pos.z) * N + toTile(u.pos.x))) u.damage(u.hp + 999, null);
    this.g.terrain.repaintTiles(Math.floor(c.x) - r, Math.floor(c.z) - r, Math.ceil(c.x) + r, Math.ceil(c.z) + r);
    this.g.sound.play('collapse', b.pos);
    for (let i = 0; i < 6; i++) this.g.fx.splash(new Vec3(tc(Math.floor(c.x)) + (Math.random() - 0.5) * 6, 0, tc(Math.floor(c.z)) + (Math.random() - 0.5) * 6), 1);
    for (const t of this.g.teams()) if (this.g.fog.isExplored(b.cx, b.cz) || t !== this.g.localTeam) this.g.notify(t, 'A bridge burns: the crossing is cut', 'warn');
  }

  private mendBridges() {
    for (const e of this.placed) {
      if (e.key !== 'bridge' || !e.broken || e.hp < e.maxHp * 0.5) continue;
      const c = this.crossingOf(e);
      if (!c) continue;
      for (const i of c.tiles ?? []) this.g.map.ground[i] = Ground.Bridge;
      c.broken = false;
      e.broken = false;
      this.g.map.version++;
      this.g.map.relink();
      const r = Math.ceil(c.len + 2);
      this.g.terrain.repaintTiles(Math.floor(c.x) - r, Math.floor(c.z) - r, Math.ceil(c.x) + r, Math.ceil(c.z) + r);
      this.g.notify(this.g.localTeam, 'A bridge stands again: the crossing is open', 'info');
    }
  }
}
