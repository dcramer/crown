/** Bake-off route B: the units' specs at 16 px per world unit (their parts in halberdier.ts and marauder.ts). */
import { R } from '../doll';
import { HALB } from './halberdier';
import { MAR } from './marauder';
import type { HiSpec } from './figure';

const MAIL = [0x3c3e44, 0x5a5e66, 0x7a7e86, 0x9a9ea4];

export const HALB_SPEC: HiSpec = {
  mats: { h: R.steel, i: R.iron, m: MAIL, t: R.team, g: R.gold, s: R.skin, b: R.leather, l: R.cloth, d: R.wood, w: R.steel },
  ...HALB,
  weapon: [HALB.halbRest, HALB.halbUp, HALB.halbDown],
};

export const MAR_SPEC: HiSpec = {
  mats: { o: R.orc, h: R.dark, t: R.team, a: R.hide, b: R.leather, l: R.hide, n: R.bone, f: R.fur, w: R.steel, d: R.wood },
  ...MAR,
  reach: 14,
  weapon: [MAR.axeRest, MAR.axeUp, MAR.axeDown],
};
