import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FACTIONS, BUILDING_NAMES, FACTION_UNIT_DESC, SPELL_DESC, UNIT_DESC, UNIT_NAMES, WARE_DESC } from '../src/core/defs';
import { flavour, peopleLore, places, researchFlavour, worldSections } from '../src/ui/lore';

// The codex shows docs/lore/ to players: a writers' note, a people's old name or a real game's name
// must never reach it (the Empire's page once opened with "Renamed 2026-12-02 … until it is rewritten").
const NOTE = /renamed|until it is rewritten|\(planned|\bplanned[:)]|\bbuilt\b \(|docs\/|\.md\b|`|20\d\d-\d\d|internal (faction )?id|homage|§/i;
const OLD = /lionguard|tuskborn|thornwild|wellwrought|rimebound|free compan/i;
const GAME = /age of empires|starcraft|warcraft|red alert|command & conquer|command and conquer|supreme commander|total annihilation|company of heroes|age of mythology|dungeon keeper|dawn of war|kohan|zerg/i;

/** Every offence in `text`, as "where: what, in context". */
function offences(where: string, text: string) {
  const out: string[] = [];
  for (const [what, re] of [["a writers' note", NOTE], ['an old people name', OLD], ['a real game', GAME]] as const) {
    const m = re.exec(text);
    if (m) out.push(`${where} shows ${what}: "…${text.slice(Math.max(0, m.index - 50), m.index + 50)}…"`);
  }
  return out;
}

test('every people has a codex page: a motto and its lore, with nothing for writers in it', () => {
  const bad: string[] = [];
  for (const f of ALL_FACTIONS) {
    const { motto, html } = peopleLore(f);
    assert.ok(motto.length > 20, `${f}: no motto`);
    assert.ok(html.includes('<h4>'), `${f}: no lore sections`);
    bad.push(...offences(`${f}'s motto`, motto));
    for (const part of html.split('<h4>')) bad.push(...offences(`${f}'s page, ${part.slice(0, part.indexOf('<'))}`, part));
  }
  assert.deepEqual(bad, []);
});

test('the world pages, the flavour lines and the rules text name no old people and no other game', () => {
  const bad: string[] = [];
  const clean = (where: string, text: string) => bad.push(...offences(where, text));
  for (const s of worldSections()) clean(`World: ${s.title}`, s.html);
  for (const p of places()) clean(`the Vale: ${p.name}`, p.flavour);
  for (const f of ALL_FACTIONS) {
    for (const k of Object.keys(UNIT_NAMES[f])) clean(`${f} unit ${k}`, flavour('unit', f, k) ?? '');
    for (const k of Object.keys(BUILDING_NAMES[f])) clean(`${f} building ${k}`, flavour('building', f, k) ?? '');
    for (const [k, d] of Object.entries(FACTION_UNIT_DESC[f] ?? {})) clean(`${f} ${k} description`, d ?? '');
  }
  for (const k of ['melee1', 'armor1', 'ranged1', 'siege1', 'feudal', 'paladin', 'ranger']) clean(`research ${k}`, researchFlavour(k) ?? '');
  for (const [k, d] of Object.entries({ ...UNIT_DESC, ...SPELL_DESC, ...WARE_DESC })) clean(`${k} description`, d);
  assert.deepEqual(bad, []);
});
