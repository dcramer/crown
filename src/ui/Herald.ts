/**
 * The notices whose words are picked at random from each people's lines (ui/notices.ts). Rules call these
 * through the outbox (`g.herald`), so the pick happens in the view and the sim never imports the words.
 */
import type { Game } from '../core/Game';
import { RESEARCH, type Faction, type ResearchKey, type Team } from '../core/defs';
import type { XYZ } from '../core/vec';
import { RUSH, attackNotice, destroyed, lowSupply, notEnough, researched, upgraded, workDone } from './notices';

export class Herald {
  /** When the last alarm sounded, and how many have come in a row (the herald gets tired). */
  private lastAlert = -100;
  private alertRun = 0;
  constructor(private g: Game) {}
  destroyed(team: Team, name: string, feeds: number) {
    this.g.notify(team, destroyed(name, feeds), 'bad');
  }
  workDone(team: Team, f: Faction, name: string, at: XYZ) {
    this.g.notify(team, workDone(f, name), 'good');
    this.g.hud?.alert?.(at.x, at.z, `${name} complete`);
  }
  upgraded(team: Team, name: string, seat: boolean, at: XYZ) {
    this.g.notify(team, upgraded(name, seat), 'good');
    this.g.hud?.alert?.(at.x, at.z, `Upgraded: ${name}`);
  }
  researched(team: Team, key: ResearchKey, name: string) {
    this.g.notify(team, researched(key, name), 'good');
    // where it was learned: the side's own building of the kind that researches it
    const at = this.g.players[team].buildings.find((b) => !b.dead && b.key === RESEARCH[key].at);
    if (at) this.g.hud?.alert?.(at.pos.x, at.pos.z, `Researched: ${name}`);
  }
  rush(team: Team) {
    this.g.notify(team, RUSH, 'warn');
  }
  /** One of this side's is hit at `at` (game time `t`): sound the horn, unless it was lately or the camera is on it. */
  attacked(team: Team, at: XYZ, building: boolean, t: number, unit?: string) {
    const g = this.g,
      v = g.view!,
      rig = v.rig;
    if (t - this.lastAlert < 12 || Math.hypot(at.x - rig.focus.x, at.z - rig.focus.z) < rig.currentZoom * 0.45) return;
    this.alertRun = t - this.lastAlert < 60 ? this.alertRun + 1 : 0;
    this.lastAlert = t;
    v.sound.play('horn');
    g.notify(team, attackNotice(building, this.alertRun), 'bad');
    if (g.voice) v.sound.voice(g.players[team].faction, 'attacked', unit);
  }
  lowSupply(team: Team, f: Faction) {
    this.g.notify(team, lowSupply(f), 'warn');
  }
  notEnough(team: Team, f: Faction, lack: 'gold' | 'oil') {
    this.g.notify(team, notEnough(f, lack), 'warn');
  }
}
