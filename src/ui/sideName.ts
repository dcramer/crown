/**
 * A side as the HUD, the end screen and the replay bar name it: its people, and its seat colour too when
 * another side shares the people (a mirror match read "Empire and Empire").
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { FACTIONS } from '../core/defs';
import { TEAM_NAMES } from '../pixel/palette';

const mirrored = (g: Game, p: Player) => g.players.some((o) => o !== p && o.faction === p.faction);

/** "Empire", or "Empire (Blue)" when another side is the Empire too. */
export const sideShort = (g: Game, p: Player) => `${FACTIONS[p.faction].short}${mirrored(g, p) ? ` (${TEAM_NAMES[p.team]})` : ''}`;

/** "The Empire of Ages", or "The Empire of Ages (Blue)". */
export const sideName = (g: Game, p: Player) => `${FACTIONS[p.faction].name}${mirrored(g, p) ? ` (${TEAM_NAMES[p.team]})` : ''}`;
