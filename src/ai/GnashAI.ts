/**
 * The Gnash AI's own road beyond the shared plan (src/ai/HornAI.ts): the sidebar bought and its buildings put down,
 * blossoms served by Refineries, the Yak sent out to far veins, and the engineer. It decides for its side through the
 * rules' own queries and commands (src/core/Gnash.ts), so tools/verify-ai/sprt.mjs measures a change here like any AI's.
 */
import { buildingDef, isSeat, NEUTRAL, RESEARCH, type BuildingKey, type Cost, type Team } from '../core/defs';
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { GNASH } from '../core/Gnash';
import { seizable } from '../core/Companies';
import { dhypot } from '../core/dmath';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE, tc } from '../world/GameMap';
import { townSpot } from './Town';

/**
 * Tiles the AI keeps free of buildings round each it puts down, so every lane through its base is two tiles wide: a
 * Hand of Gnash set hard against the Yurt once walled a five-tile nook shut with 9 soldiers inside, 31 by minute 40
 * (seed 107), and with one tile (shared by two neighbours, a one-tile lane) the only way out of a base was one tile
 * wide, where a push met carts and trucks head on: 198 stalls in one game, 313 in another.
 */
export const CLEAR = 2;

/** AI sides that have seen a foe that hides near their buildings (a Lookout is due). */
const sawHidden = new WeakSet<Player>();

/** When each AI side's sidebar item came ready (the AI's own bookkeeping). */
const readySince = new WeakMap<Player, number>();

/** Gold each AI side's Gnash errand is saving for (a Yak, a Refinery): HornPlan's reserve holds it back. */
const owed = new WeakMap<Player, number>();
export const gnashOwed = (p: Player) => owed.get(p) ?? 0;

/** An own Yak, not yet unpacking (the AI's). */
const yakOf = (g: Game, p: Player) => p.units.find((u) => !u.dead && u.key === 'camp' && g.companies.cargo(u) === 'hall' && u.order.type === 'idle') ?? null;

/**
 * The AI's road to the sidebar (src/ai/Economy.ts assignBuilder): buy `key` when the Yurt is free, and put it down
 * at `spot` (or the nearest place in reach) once it's ready; a new seat is a Yak sent to unpack there. Returns
 * whether the build is under way.
 */
export function gnashBuild(g: Game, p: Player, key: BuildingKey, spot: [number, number]): boolean {
  const gn = g.gnash;
  // the shared plans ask for a watchtower meaning a defence: the Gnash's is the Coil (the Lookout, their detector,
  // is gnashThink's to raise when a foe that hides shows up)
  if (key === 'tower') key = 'cannontower';
  if (key === 'hall') {
    const yak = yakOf(g, p);
    if (yak) return !g.apply(p.team, { k: 'unpack', u: [yak.id], tx: spot[0], tz: spot[1] });
    if (p.units.some((u) => !u.dead && u.key === 'camp')) return true;
  }
  if (gn.isReady(p.team, key)) {
    const d = buildingDef('horn', key);
    const at = gn.placeError(p.team, spot[0], spot[1], key) ? gn.spotNear(p.team, key, tc(spot[0]) + (d.size * TILE) / 2, tc(spot[1]) + (d.size * TILE) / 2, 10, false, CLEAR) : spot;
    return !!at && !gn.place(p.team, at[0], at[1], key);
  }
  // already building at a Yurt: under way (the cost was paid when it was bought), so the plan doesn't ask again
  if (gn.holdsKey(p.team, key)) return true;
  return gn.free(p.team) && !gn.buy(p.team, key);
}

/**
 * What a Gnash AI sees to beyond the shared plan (src/ai/HornAI.ts): a Refinery by every blossom and a Yak out to a
 * blossom too far for one, two Hogvesters to each Refinery, Power Drums ahead of the draw, a spare Yak against the
 * Yurt's loss, a Tusla Coil by the Yurt, the Obelisk toward the foe, the Altar, Bitter Blood and the Stealth Boar,
 * whatever the Yurt has ready put down, and Drudges sent to take broken foe buildings near home or where the army is.
 */
export function gnashThink(g: Game, p: Player, canSpend: (c: Cost) => boolean, planWaits = false) {
  const gn = g.gnash,
    team = p.team;
  const seat = gn.seat(team);
  const yak = yakOf(g, p);
  // the Yurt is gone (or packed): the spare Yak sets up where it stands
  if (!seat) {
    const at = yak && gn.spotNear(team, 'hall', yak.pos.x, yak.pos.z, 12, true, CLEAR);
    if (yak && at) g.apply(team, { k: 'unpack', u: [yak.id], tx: at[0], tz: at[1] });
    return;
  }
  let refineries = 0,
    hogs = 0,
    coil = false,
    obelisk = false;
  const lonely: Building[] = [];
  for (const b of p.buildings) {
    if (b.dead || !b.built) continue;
    if (b.key === 'refinery') {
      refineries++;
      hogs += b.queue.filter((q) => q.key === 'hogvester').length;
    } else if (b.key === 'mineworks' && (b.gold > 0 || gn.holds(b)) && !p.buildings.some((r) => !r.dead && r.key === 'refinery' && gn.serves(r, b))) lonely.push(b);
    else if (b.key === 'cannontower' && b.distTo(seat.cx, seat.cz) < 12 * TILE) coil = true;
    else if (b.key === 'guardtower') obelisk = true;
  }
  for (const u of p.units) if (!u.dead && u.key === 'hogvester') hogs++;
  const yaks = p.units.some((u) => !u.dead && u.key === 'camp');
  // a blossom with no Refinery in reach (blossoms are no foothold): the Yak goes out and sets up beside it
  const reach = (b: Building) => p.buildings.some((x) => !x.dead && x.built && x.faction === 'horn' && x.def.placement === 'land' && x.key !== 'wall' && x.distTo(b.cx, b.cz) < 18 * TILE);
  // a Refinery only for a blossom it can be put down to serve: one bought for a far one went down at the Yurt, the
  // blossom stayed lonely, and the next was bought (13 Refineries by minute 22, 11 at home); a blossom in reach with no
  // such spot (the standoff and the reach rule both to keep) gets the Yak too
  const near = lonely.filter(reach);
  let fed: [number, number] | null = null;
  for (const b of near) if ((fed = gn.refinerySpot(team, seat, b, CLEAR))) break;
  const far = lonely.find((b) => !reach(b)) ?? (near.length && !fed ? near[0] : null);
  if (far && yak) {
    const at = gn.spotNear(team, 'hall', far.cx, far.cz, 10, true, CLEAR);
    if (at) g.apply(team, { k: 'unpack', u: [yak.id], tx: at[0], tz: at[1] });
  }
  // gold banking, or an army capped while the Drums wait their turn: another Yurt is another slot, so the spare Yak
  // sets up by the seat (and the sidebar buys the next spare)
  const yurts = gn.yurts(team);
  const rich = yurts < GNASH.yurtsWanted && (canSpend({ gold: 2500, oil: 0 }) || (p.foodCap < 200 && p.foodUsed >= p.foodCap - 1 && canSpend({ gold: 1000, oil: 0 })));
  if (rich && !far && yak) {
    const at = gn.spotNear(team, 'hall', seat.cx, seat.cz, 14, true, CLEAR);
    if (at) g.apply(team, { k: 'unpack', u: [yak.id], tx: at[0], tz: at[1] });
  }
  // a foe that hides has come near: a Lookout (the one Gnash detector) goes by the seat
  if (!sawHidden.has(p))
    for (const t of g.foes(team))
      for (const u of g.players[t].units)
        if (u.concealed && p.buildings.some((b) => !b.dead && b.distTo(u.pos.x, u.pos.z) < 20 * TILE)) sawHidden.add(p);
  const lookout = p.buildings.some((b) => !b.dead && b.key === 'tower' && b.faction === 'horn') || gn.holdsKey(team, 'tower') > 0;
  // the ready one goes down at once: a Refinery by the blossom that lacks one, a well on the nearest free stone,
  // anything else by the seat; one that finds no place in half a minute is sold back, so the Yurt never stands blocked
  const ready = gn.ready(team);
  if (ready) {
    const since = readySince.get(p) ?? g.time;
    readySince.set(p, since);
    const place = buildingDef('horn', ready).placement;
    if (place === 'land') {
      // (the Obelisk on the side toward the foe, where the fights come)
      const foe = g.foes(team).map((t) => g.players[t].buildings.find((b) => !b.dead && isSeat(b.key))).find((b) => b);
      const k = foe ? 10 * TILE / (dhypot(foe.cx - seat.cx, foe.cz - seat.cz) || 1) : 0;
      // (a Refinery goes where it serves its blossom or nowhere, and is sold back below: refinerySpot, past the field's
      // standoff on the way to the seat, so the haul road runs home)
      const by = ready === 'guardtower' && foe ? { cx: seat.cx + (foe.cx - seat.cx) * k, cz: seat.cz + (foe.cz - seat.cz) * k } : seat;
      // (the rest laid out as a town: Town.ts, in reach, off the crystal)
      const site = { fits: (k: BuildingKey, tx: number, tz: number, s: number) => !gn.placeError(team, tx, tz, k) && !gn.onField(tx, tz, s) };
      const town = ready === 'refinery' || ready === 'guardtower' ? null : townSpot(g, p, seat, ready, site, CLEAR);
      const at = ready === 'refinery' ? fed : (town ?? gn.spotNear(team, ready, by.cx, by.cz, 14, false, CLEAR) ?? (by !== seat ? gn.spotNear(team, ready, seat.cx, seat.cz, 14, false, CLEAR) : null));
      if (at && !gn.place(team, at[0], at[1], ready)) readySince.delete(p);
    } else if (place === 'ley') {
      const stone = nearestStone(g, team, seat);
      if (stone && !gn.place(team, stone.tx, stone.tz, ready)) readySince.delete(p);
    }
    if (readySince.has(p) && g.time - since > 30) {
      gn.sell(team, ready);
      readySince.delete(p);
    }
  }
  if (gn.free(team)) {
    const pw = gn.power[team];
    // power first (short, everything runs at half speed), and supply (the core's farm waits behind this slot, and a
    // capped army banks what it can't train: the Drum is both); a well for Drudges with nothing to do (no mine to crew,
    // the Gnash have little else for them); a Yak for a far blossom; the Coil by the Yurt, the Altar and the Obelisk as
    // they open; a spare Yak once the Raven Tower stands; gold the Hands can't spend fast enough buys another Hand,
    // ahead of a Refinery that would only bank more (gold the plan holds back, for a tier or the Prophet, is left alone)
    const hands = p.buildings.filter((b) => !b.dead && b.key === 'barracks').length;
    const seats = p.buildings.filter((b) => !b.dead && isSeat(b.key)).length;
    // what the other Yurts are already building counts: a Drum on the way is power and supply on the way
    const drums = gn.holdsKey(team, 'farm');
    let idle = 0;
    for (const u of p.units) if (!u.dead && u.isWorker && !u.hidden && u.order.type === 'idle') idle++;
    const want: BuildingKey | null =
      pw.made + drums * GNASH.power.drum - pw.used < 4 || (p.foodCap < 200 && p.foodCap + drums * buildingDef('horn', 'farm').food! - p.foodUsed < 4 + hands * 4) ? 'farm'
      : sawHidden.has(p) && !lookout ? 'tower'
      : rich && !yaks && seats < GNASH.yurtsWanted ? 'hall'
      : idle >= 2 && nearestStone(g, team, seat) ? 'leywell'
      : far && !yaks && seats < 4 ? 'hall'
      : hands >= 2 && !coil ? 'cannontower'
      : p.has('stables') && !p.has('chapel') ? 'chapel'
      : p.has('keep') && !obelisk ? 'guardtower'
      : p.has('keep') && !yaks ? 'hall'
      : hands && hands < 5 && canSpend({ gold: 1200, oil: 0 }) ? 'barracks'
      : fed ? 'refinery'
      : null;
    // what the Gnash's own errand needs is saved for (the plan's reserve holds it), unless the plan's own next building
    // is open to buy: then the errand waits for gold to spare, and leaves the Yurt to the plan (or the tech starves)
    const saved = !!want && !planWaits && want !== 'farm' && want !== 'leywell' && want !== 'barracks';
    // (held only while gold is what's lacking: a want blocked by aether or a requirement holds nothing back)
    // (one of a kind at a time on the sidebar, but Drums, which count what's on the way above)
    const err = want && (want !== 'farm' && gn.holdsKey(team, want) ? 'Already building' : gn.buyError(team, want));
    owed.set(p, saved && (!err || err === 'Not enough gold') ? buildingDef('horn', want!).cost.gold : 0);
    if (want && !err && (want === 'farm' || (saved ? p.canAfford(buildingDef('horn', want).cost) : (want === 'leywell' || !planWaits) && canSpend(buildingDef('horn', want).cost)))) {
      gn.buy(team, want);
      owed.set(p, 0);
    }
  } else owed.set(p, 0);
  // Bitter Blood at a Refinery, the Stealth Boar at the Altar
  for (const [at, r] of [['refinery', 'bitterblood'], ['chapel', 'paladin']] as const) {
    const b = !p.researched.has(r) && p.buildings.find((x) => !x.dead && x.built && x.key === at && !x.queue.length);
    if (b && !b.queueError('research', r) && canSpend(RESEARCH[r].cost)) b.enqueue('research', r);
  }
  // two Hogvesters a Refinery
  if (hogs < refineries * 2) {
    const r = p.buildings.find((b) => !b.dead && b.built && b.key === 'refinery' && !b.queue.length);
    if (r && !r.queueError('unit', 'hogvester')) r.enqueue('unit', 'hogvester');
  }
  engineer(g, p, seat);
}

/** Each AI side's engineer: a Drudge that walks behind the push to take what the army breaks. */
const engineers = new WeakMap<Player, Unit>();

/** A Drudge to a broken foe building near home or near it; with none, it follows a push (C&C's engineer). */
function engineer(g: Game, p: Player, seat: Building) {
  const team = p.team;
  let e = engineers.get(p);
  if (!e || e.dead || !e.isWorker) {
    // (only with hands to spare: four Drudges at least)
    e = p.units.filter((u) => !u.dead && u.isWorker).length >= 4 ? p.units.find((u) => !u.dead && u.isWorker && !u.hidden && u.order.type === 'idle') : undefined;
    if (!e) return;
    engineers.set(p, e);
  }
  // already walking into a foe's building: let it
  if (e.order.type === 'repair' && e.order.target.team !== team) return;
  // another errand took it (a blossom to seed, a well to staff): it's that errand's, and the next idle hand is the engineer
  if (e.hidden || e.order.type === 'repair' || e.order.type === 'build') return void engineers.delete(p);
  for (const t of g.foes(team))
    for (const b of g.players[t].buildings)
      if (g.gnash.canCapture(e, b) && (b.distTo(seat.cx, seat.cz) < 24 * TILE || b.distTo(e.pos.x, e.pos.z) < 14 * TILE)) return void e.command({ type: 'repair', target: b });
  // a foe building the push is breaking, near it: wait at its side, to walk in the moment it's broken
  let near: Building | null = null,
    nd = 16 * TILE;
  for (const t of g.foes(team))
    for (const b of g.players[t].buildings) {
      if (b.dead || !seizable(b) || b.key === 'wall' || b.hp >= b.maxHp * 0.9) continue;
      const d = b.distTo(e.pos.x, e.pos.z);
      if (d < nd) (nd = d), (near = b);
    }
  if (near) {
    const r = (near.size / 2 + 1.5) * TILE,
      dc = dhypot(e.pos.x - near.cx, e.pos.z - near.cz) || 1;
    if (dc > r + TILE) e.command({ type: 'move', x: near.cx + ((e.pos.x - near.cx) / dc) * r, z: near.cz + ((e.pos.z - near.cz) / dc) * r });
    return;
  }
  // the push: it follows a soldier well out from home (five or more out), or stays by the Yurt
  let lead: Unit | null = null,
    n = 0;
  for (const u of p.units)
    if (!u.dead && !u.isWorker && u.domain === 'land' && u.key !== 'hogvester' && u.key !== 'camp' && u.distTo(seat.cx, seat.cz) > 25 * TILE) {
      n++;
      lead ??= u;
    }
  const o = e.order;
  if (n >= 5 && lead) {
    if (o.type !== 'follow' || o.target.dead || o.target.distTo(seat.cx, seat.cz) <= 25 * TILE) e.command({ type: 'follow', target: lead });
  } else if (o.type === 'follow' || (o.type === 'idle' && e.distTo(seat.cx, seat.cz) > 12 * TILE)) e.command({ type: 'move', x: seat.cx, z: seat.cz });
}

/** The nearest free ley stone within 45 tiles of the seat, with no monsters on it, where this side may put a Spirit Well. */
function nearestStone(g: Game, team: Team, seat: Building) {
  let best: Building | null = null,
    bd = 45 * TILE;
  for (const e of g.entities) {
    if (!(e instanceof Building) || e.dead || e.team !== NEUTRAL || e.key !== 'leystone') continue;
    const d = e.distTo(seat.cx, seat.cz);
    if (d < bd && g.canPlace(team, 'leywell', e.tx, e.tz) && !g.spatial.near(e.cx, e.cz, 18).some((m) => m instanceof Unit && !m.dead && m.def.monster)) {
      bd = d;
      best = e;
    }
  }
  return best;
}
