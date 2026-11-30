export const TILE = 2;
export const MAP_TILES = 128;
export const WORLD = TILE * MAP_TILES;
export const WATER_LEVEL = 0;

/** Base locations in tile coordinates (top-left of the HQ footprint). */
export const PLAYER_BASE = { x: 20, z: 100 };
export const ENEMY_BASE = { x: 104, z: 22 };

export const tileCenter = (t: number) => t * TILE + TILE / 2;
export const toTile = (w: number) => Math.floor(w / TILE);
