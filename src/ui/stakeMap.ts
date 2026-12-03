/**
 * The Company of Zeroes' stakes on the minimap (docs/factions/free-companies.md): each held sector tinted in
 * its side's colour, a cut one greyed, and a little flag on the site. View only: it reads the sim's stakes.
 */
import type { Game } from '../core/Game';
import { ZERO } from '../core/Company';
import { TEAM_CSS } from '../pixel/palette';

/** A sector's radius on the minimap, in tiles: half a link, so a chain of sectors reads as one held line. */
const SECTOR = ZERO.link / 2;

export function drawStakes(ctx: CanvasRenderingContext2D, g: Game, k: number, px: number) {
  const stakes = g.companies.company.stakes;
  if (!stakes.length) return;
  const r = SECTOR * 2 * k;
  for (const s of stakes) {
    if (s.team !== g.viewTeam && !g.allied(s.team, g.viewTeam) && !g.fog.isVisible(s.x, s.z)) continue;
    ctx.globalAlpha = s.linked ? 0.22 : 0.12;
    ctx.fillStyle = s.linked ? TEAM_CSS[s.team] : '#8a826e';
    ctx.beginPath();
    ctx.arc(s.x * k, s.z * k, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const s of stakes) {
    if (s.team !== g.viewTeam && !g.allied(s.team, g.viewTeam) && !g.fog.isVisible(s.x, s.z)) continue;
    const x = Math.round(s.x * k),
      y = Math.round(s.z * k);
    // a pole and a pennant, inked
    ctx.fillStyle = '#0c0a08';
    ctx.fillRect(x - px, y - 6 * px, 2 * px + 4 * px, 7 * px);
    ctx.fillStyle = '#d8ccb0';
    ctx.fillRect(x - px + px, y - 6 * px + px, px, 6 * px - px);
    ctx.fillStyle = s.linked ? TEAM_CSS[s.team] : '#8a826e';
    ctx.fillRect(x + px, y - 5 * px, 3 * px, 2 * px);
  }
}
