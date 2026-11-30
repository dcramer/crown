/** Bespoke Crown building sprites (flat MiniWorld-style pixel art). */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { crownTownHall } from '../hero';

export const CROWN_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: { top: 18, draw: crownTownHall, emitters: [{ x: 6, y: 10, kind: 'smoke' }] },
};
