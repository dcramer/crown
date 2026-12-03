/**
 * The Company of Zeroes' stakes on the minimap (docs/factions/free-companies.md, ART-BIBLE §6: the chain is the
 * Zeroes' whole map identity). A side's held ground is one tinted shape: a sector round each stake that links
 * home, joined to the next along the link as a band, with a lit edge round the whole; a cut stake's sector is
 * greyed. Each stake carries a little inked pennant with the coin. View only: it reads the sim's stakes.
 */
import type { Game } from '../core/Game';
import { ZERO, type Stake } from '../core/Company';
import { TILE } from '../world/GameMap';
import { TEAM_CSS } from '../pixel/palette';

/** A sector's radius on the minimap, in tiles: half a link, so a chain of sectors reads as one held line. */
const SECTOR = ZERO.link / 2;
const CUT = '#8a826e';

let layer: HTMLCanvasElement | null = null;
let drawnKey = '';

/** Who may see a stake on this machine's map. */
const shown = (g: Game, s: Stake) => s.team === g.viewTeam || g.allied(s.team, g.viewTeam) || g.fog.isVisible(s.x, s.z);

/** Every sector and link band of one side's stakes (`linked` ones, or the cut ones) as one path, grown by `grow` px. */
function shape(ctx: CanvasRenderingContext2D, list: Stake[], k: number, grow: number) {
  const r = SECTOR * TILE * k + grow;
  ctx.beginPath();
  for (const s of list) {
    ctx.moveTo(s.x * k + r, s.z * k);
    ctx.arc(s.x * k, s.z * k, r, 0, Math.PI * 2);
  }
  ctx.fill();
  // the link: a band between stakes within reach of each other, a little narrower than a sector
  ctx.lineWidth = r * 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i],
        b = list[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) > ZERO.link * TILE) continue;
      ctx.moveTo(a.x * k, a.z * k);
      ctx.lineTo(b.x * k, b.z * k);
    }
  ctx.stroke();
}

/** The held ground, redrawn only when the stakes or the map's size change. */
function sectors(g: Game, S: number, k: number, stakes: readonly Stake[]) {
  let key = `${S}`;
  for (const s of stakes) if (shown(g, s)) key += `|${s.team},${s.tx},${s.tz},${s.linked ? 1 : 0}`;
  if (layer && key === drawnKey) return layer;
  drawnKey = key;
  layer ??= document.createElement('canvas');
  layer.width = layer.height = S;
  const ctx = layer.getContext('2d')!;
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = S;
  const t = tmp.getContext('2d')!;
  const teams = new Set<number>();
  for (const s of stakes) if (shown(g, s)) teams.add(s.team);
  for (const team of teams)
    for (const linked of [false, true]) {
      const list = stakes.filter((s) => s.team === team && s.linked === linked && shown(g, s));
      if (!list.length) continue;
      const col = linked ? TEAM_CSS[team] : CUT;
      // the fill, flat in one pass so overlaps don't stack darker
      t.clearRect(0, 0, S, S);
      t.fillStyle = t.strokeStyle = col;
      shape(t, list, k, 0);
      ctx.globalAlpha = linked ? 0.24 : 0.14;
      ctx.drawImage(tmp, 0, 0);
      // the edge: the shape grown a pixel, less the shape itself
      t.clearRect(0, 0, S, S);
      shape(t, list, k, Math.max(1, S / 220));
      t.globalCompositeOperation = 'destination-out';
      shape(t, list, k, 0);
      t.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = linked ? 0.85 : 0.5;
      ctx.drawImage(tmp, 0, 0);
    }
  ctx.globalAlpha = 1;
  return layer;
}

export function drawStakes(ctx: CanvasRenderingContext2D, g: Game, k: number, px: number) {
  const stakes = g.companies.company.stakes;
  if (!stakes.length) return;
  const S = ctx.canvas.width;
  ctx.drawImage(sectors(g, S, k, stakes), 0, 0);
  for (const s of stakes) {
    if (!shown(g, s)) continue;
    const x = Math.round(s.x * k),
      y = Math.round(s.z * k);
    const cloth = s.linked ? TEAM_CSS[s.team] : CUT;
    // ink first: the pole and the pennant's outline, then the pale pole, the swallowtail and the coin
    ctx.fillStyle = '#0c0a08';
    ctx.fillRect(x - px, y - 8 * px, 3 * px, 9 * px);
    ctx.fillRect(x + px, y - 8 * px, 5 * px, 5 * px);
    ctx.fillStyle = '#d8ccb0';
    ctx.fillRect(x, y - 7 * px, px, 7 * px);
    ctx.fillStyle = cloth;
    ctx.fillRect(x + px, y - 7 * px, 4 * px, 3 * px);
    // the swallowtail's notch
    ctx.fillStyle = '#0c0a08';
    ctx.fillRect(x + 4 * px, y - 6 * px, px, px);
    ctx.fillStyle = '#e0c060';
    ctx.fillRect(x + px, y - 6 * px, px, px);
  }
}
