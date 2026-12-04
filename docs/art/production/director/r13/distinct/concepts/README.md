# Concept shapes, round 13 (not game art)

Rough flat shapes for every unit in [DISTINCTNESS.md](../../../../../../factions/DISTINCTNESS.md) (as amended in 73b469e1 and ae563650), to approve a concept before anyone paints it. They are drawn on the art grid, where 1.0 = today's line of 23 art px (2.875 tiles; the gallery has the Militia at 21, the Longer Swordsman at 24, the Conscript at 21 and the Triflemen at 20), and each unit is sized by its table's tier. Made by `tools/audit/concept-sheets.py`, with today's sprites from `tools/audit/concept-today.mjs`. Every shape is a few lines of data in the .py, so you can tweak a row and redraw.

- **`crown.png`, `coin.png`, `horn.png`, `wild.png`, `well.png`, `rime.png`:** each at 1× and at 3×:
  1. black silhouettes on mid-grey;
  2. the same in 2–4 flat colours, with team blue as one small patch;
  3. a crowd: ten of the people facing right, against two red units of a contrasting people (crown↔coin, horn→crown, wild↔rime, well→horn);
  4. today's sprites (south-east idle, team 0) filled black.

  Each sheet ends with the crowd at 4× (play size).
- **`across.png`:** the clashing pairs as silhouettes and in flat colour, at 3× and 1×:
  - Empire vs Company, set out line by line;
  - the Crossbowman vs the Arbalest Team, the Sapper vs the Petardier, and the Scout Cavalry vs the Outriders;
  - the Longbowman vs the Sentinel;
  - the Night Elms vs the Rimeswarm;
  - the three mounted heroes beside their cavalry;
  - a caster, a melee unit and a worker from each people.
- **PROPOSAL (concept), which needs the user:** Nell on a mule heavy with saddlebags, under a short coin standard. It appears on `coin.png` and `across.png` beside today's Nell (her real sprite), and is used in the coin crowd. It is a drawing only. The Sapper's barrow and the Hogtillery's tow are body changes, and are labelled as such.

**Drawn to the owners' amendments:**
- The Clause is upright and broad, set beside the Bear.
- The Gaunt is a giant in a man's shape with a head and a trunk club.
- The Porca is a war-sow with a rider, and rockets under her with green tails.
- Ruk is taller and broader than the Hand, and carries her drum.
- The antler crown is the Warden's alone.

**The owner's calls (ae563650), now drawn:**
- The Sentinel wears a leaf hood.
- The Mason's maul is raised forward.
- The Defroster wears a graphite robe with a bone-white edge; a bone-white robe is Hild's alone.
- The Scout Cavalry rides a dark bay in a broad blue caparison, so Isolde's white charger is the Empire's only pale mount. It stays apart from her in the 4× crowd.

**Self-check, with the labels covered:**
- **Fixed in the first pass:** Drudge vs Sabotusk, Petardier vs Triflemen, Torcher vs Humming Kite, the Villein (it read as a beast) and the Priestess's disc (now a crescent).
- **Redrawn to the owner's splits, and they now read at 1×:**
  - **Archer vs Longbowman:** the Longbowman is a step taller, with his stave a third above his head. The Archer's bow runs shoulder to knee, and he has a quiver at the hip. Height reads first.
  - **Triflemen vs Arbalest Team:** the Arbalest Team's board is taller than the men and is the largest flat shape, with one man kneeling to span behind it. The Triflemen are five staggered heads and a smoke puff, with no board.
  - **Drain vs Rimelings:** the Drain is single, 1.3× and humped, with pale ore and sickles high. The Rimelings are a flat pair, half its height, with dark claws.
  - **Mech Mason vs Ashlar:** Ashlar is 1.4×, with a head over the block, a bright core and a lance longer than the maul.
- **Still thin:** Defroster vs Hild part by size and her crown. The graphite robe now helps in colour, but the silhouette is unchanged.
