/**
 * The notices whose words are picked at random from each people's lines (ui/notices.ts). Rules call these
 * through the outbox (`g.herald`), so the pick happens in the view and the sim never imports the words.
 */
import type { Game } from '../core/Game';
import type { Faction, Team } from '../core/defs';
import { RUSH, attackNotice, destroyed, lowSupply, notEnough, researched, upgraded, workDone } from './notices';

export class Herald {
  constructor(private g: Game) {}
  destroyed(team: Team, name: string, feeds: number) {
    this.g.notify(team, destroyed(name, feeds), 'bad');
  }
  workDone(team: Team, f: Faction, name: string) {
    this.g.notify(team, workDone(f, name), 'good');
  }
  upgraded(team: Team, name: string, seat: boolean) {
    this.g.notify(team, upgraded(name, seat), 'good');
  }
  researched(team: Team, key: string, name: string) {
    this.g.notify(team, researched(key, name), 'good');
  }
  rush(team: Team) {
    this.g.notify(team, RUSH, 'warn');
  }
  attacked(team: Team, building: boolean, run: number) {
    this.g.notify(team, attackNotice(building, run), 'bad');
  }
  lowSupply(team: Team, f: Faction) {
    this.g.notify(team, lowSupply(f), 'warn');
  }
  notEnough(team: Team, f: Faction, lack: 'gold' | 'oil') {
    this.g.notify(team, notEnough(f, lack), 'warn');
  }
}
