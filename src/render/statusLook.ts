/**
 * What a unit's statuses look like, read each drawn frame from its plain sim state, so a late joiner, a replay or a
 * unit coming out of the fog shows them as well as the one who saw the cast. One look on the body (a tint the unit
 * shader draws: pixel/unitBatch.ts) and up to one mark at the feet and one over the head (pixel/statusMarks.ts).
 * Where two statuses would take the same place, the disable wins over the boon:
 * - body: Frozen > routed > stampeding > chilled > warded > bloodraged > drummed;
 * - feet: Frozen's ice > the Thornwild's roots > a haste (a Pedlar's scroll, a Speaker's slap);
 * - head: dazed (a foe's stun) > the panic of a rout or a stampede. Frozen solid shows nothing over the head.
 */
import type { Game } from '../core/Game';
import type { Unit } from '../entities/Unit';
import type { Effects } from '../fx/Effects';
import type { UnitSprite } from '../pixel/unitBatch';
import { Feet, Head } from '../pixel/statusMarks';
import { Vec3 } from '../core/vec';

/** The body's look (unitBatch.ts FRAG reads the code). */
export const enum Tint {
  None,
  Frozen,
  Chill,
  Rout,
  Stampede,
  Ward,
  Rage,
  Drum,
}

const burst = new Vec3();
const ICE_BURST: [number, number, number] = [3, 5, 7];

/** The most a Ward holds (Well.ts `ward`): its shimmer fades as it is spent. */
const WARD_FULL = 60;

export function poseStatus(g: Game, u: Unit, s: UnitSprite, fx: Effects, dt: number) {
  const t = g.time;
  // most of an army carries nothing: one look at the clocks and done
  if (!s.tint && !s.feet && !s.head && t >= Math.max(u.frozenUntil, u.routUntil, u.stampedeUntil, u.chillUntil, u.wardUntil, u.bloodrageUntil, u.drummedUntil, u.rootsUntil, u.dazedUntil, u.strideUntil) && !g.rime.slapped(u)) return;
  const now = performance.now() / 1000;
  const air = u.def.domain === 'air';
  // a Rimeswarm cocoon is Frozen in the rules but drawn as its cocoon (fx/Brood.ts); dug in, it shows its mound
  const frozen = u.frozenUntil > t && !g.swarm.morphing(u) && !u.burrowed;
  const left = u.frozenUntil - t;
  let tint: Tint = Tint.None,
    k = 1;
  if (frozen) {
    tint = Tint.Frozen;
    // the glaze thins in the last half second, as the crust cracks
    k = Math.min(1, 0.55 + left);
  } else if (u.routUntil > t) tint = Tint.Rout;
  else if (u.stampedeUntil > t) {
    tint = Tint.Stampede;
    k = 0.6 + 0.4 * Math.abs(Math.sin(now * 9 + u.id));
  } else if (u.chillUntil > t && u.chill > 0) {
    tint = Tint.Chill;
    k = Math.min(1, u.chill / 3);
  } else if (u.ward > 0 && u.wardUntil > t) {
    tint = Tint.Ward;
    k = Math.min(1, 0.35 + u.ward / WARD_FULL);
  } else if (u.bloodrageUntil > t) {
    tint = Tint.Rage;
    k = 0.65 + 0.35 * Math.sin(now * 5 + u.id);
  } else if (u.drummedUntil > t) {
    tint = Tint.Drum;
    // on the drum's beat, twice a second (Tuskborn.ts `tuskerTick`), dying away between
    k = 1 - ((t * 2) % 1);
  }
  s.tint = tint;
  s.tintK = k;

  let feet = Feet.None,
    ff = 0;
  if (!air && !u.burrowed) {
    if (frozen) {
      feet = Feet.Ice;
      ff = left < 0.5 ? 2 : 1;
    } else if (u.rootsUntil > t && u.rooted) {
      feet = Feet.Roots;
      ff = u.rootsUntil - t < 0.5 ? 2 : 1;
    } else if (u.speed > 0.5 && (u.strideUntil > t || g.rime.slapped(u))) {
      feet = u.strideUntil > t ? Feet.Haste : Feet.HasteRime;
      ff = Math.floor(now * 8) & 1;
    }
  }
  if (feet !== s.feet) {
    // the crust bursts as the freeze lets go (as seen here: a frame's look, not the sim's)
    // (just now: one seen again out of the fog long after its thaw doesn't burst late)
    if (s.feet === Feet.Ice && !u.dead && u.frozenUntil > t - 0.3) fx.magicBurst(burst.set(u.pos.x, u.pos.y + 0.4, u.pos.z), ICE_BURST, 12);
    s.feetAt = now;
  }
  // the first fifth of a second it grows up out of the ground
  if ((feet === Feet.Ice || feet === Feet.Roots) && now - s.feetAt < 0.2 && ff === 1) ff = 0;
  s.feet = feet;
  s.feetF = ff;
  if (feet >= Feet.Haste) s.flip = Math.sin(u.heading) < 0 ? -1 : 1;

  let head = Head.None,
    hf = 0;
  if (!frozen) {
    if (u.dazedUntil > t && u.rooted) {
      head = Head.Daze;
      hf = Math.floor(now * 7);
    } else if (u.routUntil > t || u.stampedeUntil > t) {
      head = Head.Panic;
      hf = Math.floor(now * 4);
    }
  }
  s.head = head;
  s.headF = hf;
  // round the head: a little under the top of the figure (its bar hangs above: ui/fieldBars.ts)
  // (prototype: units drawn at half size before the sim's stature halves)
  if (head) s.headY = u.height * 0.43;
  // ice motes round the chilled and Frozen, roots' none: the look is on the body now
  if ((frozen ? 2 : tint === Tint.Chill ? u.chill : 0) * dt > Math.random()) fx.magicMote(u.pos, 'rime');
}
