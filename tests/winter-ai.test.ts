/**
 * The AI on the Winterfold's homage features (docs/MAP-HOMAGES.md §6, "The AI"): which Rockfall it breaks, and a
 * soldier left at the Watching Stone near its army.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { scenario } from "./scenario";
import { rocksToBreak } from "../src/ai/rockfalls";

test("a Rockfall is worth breaking for each side on the Winterfold, and none once it is down", () => {
  const s = scenario({ map: "winter" });
  s.step(1);
  const g = s.game;
  const hall = (t: 0 | 1) =>
    g.players[t].buildings.find((b) => b.key === "hall")!;
  const a = rocksToBreak(g, 0, hall(0), 1),
    b = rocksToBreak(g, 1, hall(1), 0);
  assert.ok(a && b, "each side has a heap that shortens its walk");
  assert.equal(a.key, "rocks");
  for (const h of s.buildings(8 as never, "rocks")) h.damage(1e6, null);
  s.step(1);
  assert.equal(rocksToBreak(g, 0, hall(0), 1), null);
  s.dispose();
  // (no Rockfalls on the Vale)
  const v = scenario({});
  v.step(1);
  assert.equal(
    rocksToBreak(
      v.game,
      0,
      v.game.players[0].buildings.find((x) => x.key === "hall")!,
      1,
    ),
    null,
  );
  v.dispose();
});

test("an AI army near the Watching Stone leaves a soldier holding it", () => {
  const s = scenario({ map: "winter", ai: ["normal", null] });
  const g = s.game;
  s.step(1);
  const hall = g.players[0].buildings.find((b) => b.key === "hall")!;
  const stone = s
    .buildings(8 as never, "watchstone")
    .sort((x, y) => x.distTo(hall.cx, hall.cz) - y.distTo(hall.cx, hall.cz))[0];
  for (let i = 0; i < 10; i++)
    s.spawn(
      "melee",
      0,
      stone.cx + 16 + (i % 3) * 2,
      stone.cz + 16 + Math.floor(i / 3) * 2,
    );
  let held = 0;
  for (let t = 0; t < 120; t++) {
    s.step(1);
    if (g.sites.stones!.holder(stone) === 0) held++;
  }
  assert.ok(held >= 40, `held the stone ${held} of 120 seconds`);
  s.dispose();
});

test("an AI army holding the front sends a squad to chip at the Rockfall while no foe is near it", () => {
  // (a push breaks the heap only on its way out, and pushes into the foe's gate seldom stand at it long enough)
  const s = scenario({ map: "winter", ai: ["normal", null] });
  const g = s.game;
  s.step(1);
  const hall = g.players[0].buildings.find((b) => b.key === "hall")!;
  const heap = rocksToBreak(g, 0, hall, 1)!;
  // (it has seen a host at the foe's hall it can't match: it holds rather than push)
  const foe = s.home(1);
  for (let i = 0; i < 30; i++)
    s.spawn(
      "cavalry",
      1,
      foe.x + (i % 6) * 2 - 5,
      foe.z + 12 + Math.floor(i / 6) * 2,
    );
  const eye = s.spawn("scout", 0, foe.x, foe.z + 16);
  s.step(3);
  eye.damage(1e6, null);
  for (let i = 0; i < 16; i++)
    s.spawn(
      i % 2 ? "melee" : "ranged",
      0,
      hall.cx + 14 + (i % 4) * 2,
      hall.cz + 14 + Math.floor(i / 4) * 2,
    );
  const ai = (
    g.ais[0] as unknown as {
      army: { army: { job: string }; member: Map<unknown, { kind?: string }> };
    }
  ).army;
  const jobs = new Set<string>(),
    by = new Set<string>();
  s.until(
    () => {
      jobs.add(ai.army.job);
      if (heap.lastAttacker)
        by.add(ai.member.get(heap.lastAttacker)?.kind ?? "army");
      return heap.hp < heap.maxHp * 0.85;
    },
    300,
    "a sixth of the heap broken",
  );
  assert.deepEqual([...by], ["rocks"], "struck by the squad sent to break it");
  assert.ok(!jobs.has("push"), `while the army held (${[...jobs].join(", ")})`);
  s.dispose();
});
