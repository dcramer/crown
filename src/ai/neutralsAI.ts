/**
 * The AI and the map's neutral homages (the Pedlar's Wagon, the eel, the Wayside Altars' Favour): small,
 * self-contained habits called once per think from AI.ts. The pedlar habit is the AI core's; the eel the
 * map-homages work's. (Army.ts sends the squad that holds an altar.)
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { PEDLAR_REACH, WARES, type Cost } from '../core/defs';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { Building } from '../entities/Building';
import { TRADES } from '../core/Pedlar';
import type { Unit } from '../entities/Unit';
import { ALTAR, callFavour, favourOf } from '../core/Altars';
import type { Intel } from './Intel';
import { Army } from './Army';

/** (The Wellwright ruins are army objectives: Army.ts sends a squad to take them.) */
/** What the habits need of the AI core. */
export interface NeutralsHost {
  readonly econ: { readonly reserve: Cost };
  readonly intel: Intel;
  enemyBase(): { x: number; z: number };
}

export function useNeutrals(g: Game, p: Player, ai: NeutralsHost) {
  pedlar(g, p, ai);
  eel(g, p);
  favour(g, p, ai);
}

/** The worth a Favour must buy before it's called: about three soldiers slain, or ten mended by half. */
const FAVOUR_WORTH = 1500;

/**
 * A Favour earned at the altars is called when it pays: Thunder where the foes in view stand thickest, or Mending
 * once fights have cost our soldiers a good share of their strength, whichever buys more (both by Army.worth).
 * Far Sight is never called: a look pays only as much as the AI makes of it (docs/AI.md, scouting).
 */
function favour(g: Game, p: Player, ai: NeutralsHost) {
  if (favourOf(g, p.team).state !== 'ready') return;
  let mend = 0;
  for (const u of p.units) {
    if (u.dead || u.hidden || u.isWorker) continue;
    mend += Army.worth(u, Math.min(u.maxHp, u.hp + u.maxHp * ALTAR.mend)) - Army.worth(u);
  }
  // (only foes in view now: where one stands is known, not guessed)
  const seen: Unit[] = [];
  for (const t of g.foes(p.team)) for (const s of ai.intel.inView(t)) if (!s.u.dead && !s.u.hidden) seen.push(s.u);
  const R = ALTAR.bolt.r * TILE,
    hit = ALTAR.bolt.unit;
  let bolt = 0,
    at: Unit | null = null;
  for (const c of seen) {
    let v = 0;
    for (const o of seen) if (dhypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) <= R) v += o.hp <= hit ? Army.worth(o) : Army.worth(o) - Army.worth(o, o.hp - hit);
    if (v > bolt) {
      bolt = v;
      at = c;
    }
  }
  if (Math.max(mend, bolt) < FAVOUR_WORTH) return;
  if (at && bolt >= mend) callFavour(g, p.team, 'bolt', at.pos.x, at.pos.z);
  else callFavour(g, p.team, 'mend');
}

/** When a ford ripples, everyone of ours standing in it heads for the nearer bank. */
function eel(g: Game, p: Player) {
  const eel = g.sites.eel;
  for (const u of p.units) {
    if (u.dead || u.hidden || u.domain !== 'land') continue;
    const f = eel.fordAt(u.pos.x, u.pos.z);
    if (f < 0 || !eel.stirring(f)) continue;
    // already crossing toward a bank: let it go on
    if (u.order.type === 'move' && eel.fordAt(u.order.x, u.order.z) < 0) continue;
    const b = eel.bank(f, u.pos.x, u.pos.z);
    u.command({ type: 'move', x: b.x, z: b.z });
  }
}

/** A hand sent to meet the wagon, per side: who, and the stop it was sent to. */
const errands = new WeakMap<Player, { u: Unit; x: number; z: number }>();
/** Until when a side has bought its one ware at this stop (mending aside). */
const boughtAt = new WeakMap<Player, number>();

/**
 * The Pedlar's Wagon: one of ours beside it buys what helps (a mending for a battered army, a lairbreaker when
 * rich, else a Far Sight over the foe's seat, which is always worth its 150); with none there, a hand walks out
 * to meet it when it trades, or is bound for a stop, near our buildings and the gold is spare.
 */
function pedlar(g: Game, p: Player, ai: NeutralsHost) {
  const pd = g.sites.pedlar;
  const w = pd.wagonFor(p.team);
  if (!w) return;
  const spare = p.gold - ai.econ.reserve.gold;
  if (pd.tradingAt(w) && pd.canTrade(p.team, w)) {
    errands.delete(p);
    const R = PEDLAR_REACH.ware * TILE;
    let n = 0,
      hurt = 0;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.isWorker || dhypot(u.pos.x - w.pos.x, u.pos.z - w.pos.z) > R) continue;
      n++;
      hurt += 1 - u.hp / u.maxHp;
    }
    if (spare >= WARES.mending.cost.gold + 300 && n >= 4 && hurt / n > 0.35 && !pd.refusal(p.team, 'mending', true, w)) return void pd.buy(p.team, w.id, 'mending');
    if ((boughtAt.get(p) ?? -1) >= pd.untilAt(w)) return;
    // a rich side takes on a lairbreaker while the Vale still has lairs to break
    if (spare > 2500 && g.entities.some((e) => e instanceof Building && e.key === 'lair' && !e.dead) && !pd.refusal(p.team, 'lairbreaker', true, w)) pd.buy(p.team, w.id, 'lairbreaker');
    else if (spare >= WARES.farsight.cost.gold + 400 && !pd.refusal(p.team, 'farsight', true, w)) {
      const at = ai.enemyBase();
      pd.buy(p.team, w.id, 'farsight', at.x, at.z);
    } else return;
    boughtAt.set(p, pd.untilAt(w));
    return;
  }
  // where it trades now, or the stop it is bound for
  const stop = pd.tradingAt(w) ? { x: w.pos.x, z: w.pos.z } : w.order.type === 'move' ? { x: w.order.x, z: w.order.z } : null;
  const sent = errands.get(p);
  if (sent && !sent.u.dead && sent.u.order.type === 'move' && dhypot(sent.x - (stop?.x ?? 0), sent.z - (stop?.z ?? 0)) < 2 * TILE) return;
  errands.delete(p);
  if (!stop || spare < 800) return;
  let near = false;
  for (const b of p.buildings) if (!b.dead && b.distTo(stop.x, stop.z) < 35 * TILE) near = true;
  if (!near) return;
  // the nearest hand out of doors, else one out of the nearest crew; it must get there while the wagon trades
  let hand: Unit | null = null,
    hd = Infinity;
  for (const u of p.units) {
    if (u.dead || !u.isWorker || u.hidden || u.order.type === 'build') continue;
    const d = dhypot(u.pos.x - stop.x, u.pos.z - stop.z);
    if (d < hd) {
      hd = d;
      hand = u;
    }
  }
  // (it sets out to arrive as the wagon does, not to stand about before: an idle hand is put back to work)
  const opens = pd.tradingAt(w) ? g.time : g.time + dhypot(w.pos.x - stop.x, w.pos.z - stop.z) / (w.def.speed * TILE);
  const closes = pd.tradingAt(w) ? pd.untilAt(w) : opens + TRADES;
  const inTime = (u: Unit, d: number) => {
    const at = g.time + d / (u.def.speed * TILE);
    return at >= opens - 5 && at <= closes - 5;
  };
  if (!hand) {
    const works = p.buildings.filter((b) => !b.dead && b.def.crew && b.inside > 0).sort((a, b) => a.distTo(stop.x, stop.z) - b.distTo(stop.x, stop.z))[0];
    hand = (works && p.units.find((u) => !u.dead && u.inside === works)) || null;
    if (!hand || !works || !inTime(hand, works.distTo(stop.x, stop.z))) return;
    hand.ejectFrom(works);
  } else if (!inTime(hand, hd)) return;
  hand.command({ type: 'move', x: stop.x, z: stop.z });
  errands.set(p, { u: hand, x: stop.x, z: stop.z });
}
