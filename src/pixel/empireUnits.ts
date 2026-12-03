/**
 * The Empire of Ages' units (docs/factions/ART-BIBLE.md §5).
 */
import type { UnitKey } from '../core/defs';
import type { FigureSpec } from './dollUnits';
import type { MWFrames } from './mwUnits';

/** Each unit's looks, by the number the view hands its model (render/Looks.ts `unitLook`). */
export const EMPIRE_LOOKS: Partial<Record<UnitKey, { look: number; name: string }[]>> = {};

export function empireDoll(k: UnitKey, look: number): FigureSpec | null {
  void k;
  void look;
  return null;
}

export function empireEngine(k: UnitKey, team: number, look: number): MWFrames | null {
  void k;
  void team;
  void look;
  return null;
}
