/**
 * Quips over the field (docs/PARODY-BACKLOG.md #3, #10, #11): floating text when the Many-Fingered
 * clicks the same soldier over and over, orders the whole army at once, or hammers one spot.
 * Presentation only: never a command, never game state; performance.now and the UI's own picks.
 */
import type { XYZ } from '../core/vec';
import { tableOf, type Faction } from '../core/defs';
import type { Game } from '../core/Game';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';

const INK = '#e8dcc0';

/** #3: each burst of clicks on one soldier climbs a line; the last one repeats. */
const ANNOYED: Record<Faction, readonly string[]> = {
  crown: ['Yes, my lord?', 'Still yes, my lord.', 'My lord has a great many fingers.', 'We are all very aware of the fingers, my lord.'],
  horn: ['Speak.', 'Still here.', 'Point, or stop poking.', 'Poke again. See what happens.'],
  wild: ['The wood listens.', 'The wood is still listening.', 'The wood has heard you. Twice.', 'Even the trees are counting.'],
  well: ['Keeper.', 'Measure twice. Click once.', 'Pressure rising.', 'Please stop pressing the stone.'],
  rime: ['…', '…', '…', 'We are patient. You are not.'],
  coin: ['Boss?', "That's extra.", "Every click's billed, boss.", "You're paying for these, you know."],
};
const BURST = 6;
const BURST_MS = 3000;
const FORGET_MS = 20000;
let poke = { id: -1, times: [] as number[], level: 0, at: 0 };

export function annoyClick(g: Game, e: Entity) {
  if (!(e instanceof Unit) || e.dead || e.team !== g.localTeam || e.key === 'critter') return;
  const now = performance.now();
  if (poke.id !== e.id || now - poke.at > FORGET_MS) poke = { id: e.id, times: [], level: 0, at: now };
  poke.times = poke.times.filter((t) => now - t < BURST_MS);
  poke.times.push(now);
  if (poke.times.length < BURST) return;
  poke.times = [];
  poke.at = now;
  const f = tableOf(e.faction),
    lines = ANNOYED[f],
    level = Math.min(poke.level++, lines.length - 1);
  g.fx.floatText(e.pos.clone().setY(e.pos.y + 2), lines[level], INK);
  if (g.voice) g.sound.voice(f, 'annoyed', e.key, level);
}

/** #10: the whole army sent at once, at most once a minute. */
const EVERYONE: Record<Faction, string> = {
  crown: 'All of us, my lord?',
  horn: 'All of us. Good.',
  wild: 'The whole wood moves.',
  well: 'Full pressure.',
  rime: 'All of us. Slowly.',
  coin: "Everyone? That's overtime.",
};
const EVERYONE_AT = 60;
let everyoneAt = -1e9;

/** #11: the same spot ordered again and again inside a second. It changes nothing. It just says so. */
const BUSY_CLICKS = 6;
const BUSY_MS = 1000;
const BUSY_REACH = 3;
let spot = { x: 0, z: 0, times: [] as number[], said: -1e9 };

export function orderQuip(g: Game, count: number, p: XYZ | null) {
  if (!p) return;
  const now = performance.now();
  const f = g.players[g.localTeam].faction;
  if (count >= EVERYONE_AT && now - everyoneAt > 60000) {
    everyoneAt = now;
    g.fx.floatText({ x: p.x, y: 1.5, z: p.z }, EVERYONE[f], INK);
  }
  if (Math.hypot(p.x - spot.x, p.z - spot.z) > BUSY_REACH) spot = { x: p.x, z: p.z, times: [], said: spot.said };
  spot.times = spot.times.filter((t) => now - t < BUSY_MS);
  spot.times.push(now);
  if (spot.times.length >= BUSY_CLICKS && now - spot.said > 10000) {
    spot.said = now;
    spot.times = [];
    g.fx.floatText({ x: p.x, y: 1.2, z: p.z }, 'Busy.', INK);
  }
}
