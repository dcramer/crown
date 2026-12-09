/**
 * The core's fallback against an aether bank (docs/AI.md, "Aether never banks"): a people's plan spends its aether
 * its own way, but when the spare aether has stood over `AETHER.over` for `AETHER.after` seconds the core spends it
 * on the plan's aether sinks (`Plan.aetherSinks()`), one a think, until it drops back. Research first, since it
 * lasts; then the unit that buys the most aether per gold, since gold is what runs short when aether piles up.
 */
import { RESEARCH, unitDef, type ResearchKey, type UnitKey } from '../core/defs';
import type { Building } from '../entities/Building';
import type { Player } from '../core/Player';
import type { AI } from './AI';

export const AETHER = { over: 900, after: 45 };

/** Something aether buys: a unit trained or a research run, wherever the side can. */
export type AetherSink = { kind: 'unit'; key: UnitKey } | { kind: 'research'; key: ResearchKey };

/** The plain sinks: every side-wide research and every non-champion unit our standing buildings offer that costs aether. */
export function plainSinks(p: Player): AetherSink[] {
  const out: AetherSink[] = [];
  for (const b of p.buildings) {
    if (b.dead || !b.built) continue;
    for (const r of b.def.researches ?? [])
      if (RESEARCH[r].cost.oil > 0 && !RESEARCH[r].local && !p.researched.has(r) && !out.some((s) => s.key === r)) out.push({ kind: 'research', key: r });
    for (const k of b.def.trains ?? []) {
      const d = unitDef(p.faction, k);
      if (d.cost.oil > 0 && !d.hero && !out.some((s) => s.key === k)) out.push({ kind: 'unit', key: k });
    }
  }
  return out;
}

export class AetherSpender {
  private since = -1;
  /** Gold the economy holds back for the sink it is saving toward (aether banks when gold runs short). */
  held = 0;
  /** What it last wanted, for the sim's trace. */
  wants = '-';
  /** The bank has stood its time and nothing it may buy is there to buy: a plan may raise what would. */
  stuck = false;
  constructor(private ai: AI) {}

  think() {
    const g = this.ai.game,
      p = this.ai.player,
      econ = this.ai.econ;
    const aether = p.oil - econ.reserve.oil;
    if (aether <= AETHER.over) {
      this.since = -1;
      this.held = 0;
      this.stuck = false;
      return;
    }
    if (this.since < 0) this.since = g.time;
    if (g.time - this.since < AETHER.after) return;
    // (free as People.free has it, kept here so the plans can import this module)
    const free = (b: Building) => (g.swarm.isMaw(b) ? !b.queue.some((q) => !q.started) : b.queue.length === 0);
    let best: { at: Building; s: AetherSink; gold: number } | null = null,
      bv = 0;
    for (const s of this.ai.plan.aetherSinks()) {
      const r = s.kind === 'research' ? RESEARCH[s.key] : null;
      if (r && (p.researched.has(s.key as ResearchKey) || g.researching(p.team, s.key as ResearchKey))) continue;
      const d = r ? null : unitDef(p.faction, s.key as UnitKey);
      const cost = r ? r.cost : d!.cost;
      if (!cost.oil || cost.oil > aether || !p.meets(r ? r.requires : d!.requires)) continue;
      // the most aether for the gold (research a little ahead: it lasts)
      const v = (cost.oil / Math.max(100, cost.gold)) * (r ? 1.5 : 1);
      if (v <= bv) continue;
      // (a unit may wait behind one other in the queue: production keeps every building busy)
      const at = p.buildings.find(
        (b) => b.built && !b.dead && (r ? b.def.researches?.includes(s.key as ResearchKey) && free(b) : b.def.trains?.includes(s.key as UnitKey) && (free(b) || (!g.swarm.isMaw(b) && b.queue.length < 2))),
      );
      if (!at) continue;
      best = { at, s, gold: cost.gold };
      bv = v;
    }
    this.wants = best ? best.s.key : `none/${this.ai.plan.aetherSinks().length}`;
    this.stuck = !best;
    if (!best) {
      this.held = 0;
      return;
    }
    // bought as soon as the gold beyond everything else held back is there, till then saved for; at half again the
    // threshold the bank is the bigger waste, and what's held back for a tier or a champion pays for it (at twice,
    // a Council saving 2,900 gold for its tier sat on 1,700 aether)
    const gold = aether > 1.5 * AETHER.over ? p.gold : p.gold - (econ.reserve.gold - this.held);
    if (gold >= best.gold && !best.at.queueError(best.s.kind, best.s.key)) {
      best.at.enqueue(best.s.kind, best.s.key);
      this.held = 0;
    } else this.held = best.gold;
  }
}
