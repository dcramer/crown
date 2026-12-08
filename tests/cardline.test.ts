/**
 * The selection card shows a unit's line whole, never cut with an ellipsis (docs/HUD-AUDIT.md round 7): every
 * people's every unit has a line within the card's budget, made of whole sentences of its description or its own
 * short line. (The buildings' lines live with their descriptions in the UI; tools/audit and the HUD journeys see them.)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_BUDGET, cardLine, unitCard, UNITS, type Faction, type UnitKey } from '../src/core/defs';

const PEOPLES: Faction[] = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];

test('every unit has a card line that fits', () => {
  for (const f of PEOPLES)
    for (const k of Object.keys(UNITS) as UnitKey[]) {
      const line = unitCard(f, k);
      assert.ok(line.length <= CARD_BUDGET, `${f} ${k}: ${line.length} > ${CARD_BUDGET}: ${line}`);
    }
});

test('a card line keeps whole sentences', () => {
  assert.equal(cardLine('Fast. Hits hard. ' + 'X'.repeat(100), 20), 'Fast. Hits hard.');
  // a decimal point is not a sentence's end
  assert.equal(cardLine('Draws 0.4 aether a second. More.', 26), 'Draws 0.4 aether a second.');
  assert.equal(cardLine('Champion. ' + 'Y'.repeat(100), 40), null);
});
