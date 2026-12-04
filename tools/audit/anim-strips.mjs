#!/usr/bin/env node
/**
 * Every people's units frame by frame: idle, walk, attack and death in the five drawn facings (south, the three
 * turns to the east, north; the west is the east mirrored), at 1× beside 4×, one sheet per people, with what the
 * view does with them measured beside it (src/pixel/sprites.ts unitModel.animate, entities/Unit.ts updateAttack and
 * updateCorpse):
 *
 *  - facings: how many of the five are drawn apart (an idle frame the same as its neighbour's is one facing shown twice);
 *  - walk: its distinct poses (artcheck.motion), whether it is more than a bob (every frame within a shade of the
 *    rest pose moved up to two pixels), and foot slide: the unit's world speed sampled live in a real game, how far
 *    that carries it per walk cycle at 1× (the view steps the walk by distance over sprites.ts walkStride; on a build
 *    before it, a frame every 1/(3.2·speed) s, 10 px a cycle), against the stride its side-facing feet draw (twice the
 *    swing of the bottom three rows' width), and steps a second (two a cycle);
 *  - attack: poses, reach, the frame furthest from rest (`peak`) against the frame on screen when the blow lands
 *    (`hit`, the strip's middle: the strike falls at half the swing), whether the frames before it move (wind-up), and
 *    how long each frame shows and how long the unit then stands between blows, and whether its last frame is its
 *    second again (`repeat`: the pose before the blow shown once more after it, a second blow to the eye);
 *  - death: poses, how far its first frame is from the standing pose, how long the fall takes, and how alike the
 *    fallen are across the people (the least silhouette distance between two of its units' last death frames).
 *
 *   node tools/audit/anim-strips.mjs out/ --url http://localhost:5461 [--f crown,horn] [--only melee,ranged]
 *
 * With `--black`, the silhouette sheet an outline pass is signed off on instead: each frame filled flat black on a
 * light ground, the frames `--frames` (default `idle,w1,w3,aw,ah`: idle, two walk steps, the attack's wind-up (the frame before the blow) and the
 * frame the blow lands) in the facings `--facings` (S,SE,E) at `--zooms` (1,4), one row per unit; `--before <url>`
 * draws that server's frames (main's, or the branch before this pass) on a row above each. `--row wild/melee,crown/ranged,…` draws one row of those
 * units side by side instead, idle at 4×, on one ground line (a people against another for scale).
 *
 * Writes `<people>-anim.png` and `anim.json`.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5461');
const only = opt('--f', '');
// the silhouette sheet (an outline pass's sign-off): each frame filled flat black on a light ground
const black = args.includes('--black');
if (black) args.splice(args.indexOf('--black'), 1);
const keys = opt('--only', '');
const before = opt('--before', '');
const row = opt('--row', '');
const pick = opt('--frames', 'idle,w1,w3,aw,ah');
const zooms = opt('--zooms', '1,4');
const faces = opt('--facings', 'S,SE,E');
const out = args[0] ?? 'audit/anim';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.routeWebSocket(/./, () => {});
await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=vale`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });

if (black || row) {
  await silhouettes();
  await b.close();
  process.exit(0);
}

const res = await p.evaluate(async ({ only, keys }) => {
  const S = await import('/src/pixel/sprites.ts');
  const A = await import('/src/pixel/artcheck.ts');
  const { UNITS } = await import('/src/core/defs.ts');
  const g = game;
  const peoples = only ? only.split(',') : Object.keys(A.ROSTER);
  const FACINGS = [0, 1, 2, 3, 4],
    FNAME = ['S', 'SE', 'E', 'NE', 'N'];
  const ACTS = ['idle', 'walk', 'attack', 'die'];

  // live world speed: each unit walked across open ground in a real game, sampled once it's at pace
  const hall = g.players[g.localTeam].buildings[0];
  let spot = null;
  for (let r = 4; r < 60 && !spot; r += 2)
    for (let a = 0; a < 16 && !spot; a++) {
      const tx = Math.round(hall.tx + r * Math.cos(a)),
        tz = Math.round(hall.tz + r * Math.sin(a));
      let ok = true;
      for (let z = -2; z <= 2; z++) for (let x = 0; x <= 24; x++) if (!g.map.landFree(tx + x, tz + z)) ok = false;
      if (ok) spot = { tx, tz };
    }
  const speedOf = (f, k) => {
    try {
      const u = g.spawnUnit(k, 0, f, spot.tx * 2 + 1, spot.tz * 2 + 1, 0);
      u.command({ type: 'move', x: (spot.tx + 24) * 2 + 1, z: spot.tz * 2 + 1 });
      g.simulate(1.2);
      const x0 = u.pos.x,
        z0 = u.pos.z;
      g.simulate(1);
      const v = Math.hypot(u.pos.x - x0, u.pos.z - z0),
        live = u.anim.speed;
      u.hp = 0;
      g.entities.splice(g.entities.indexOf(u), 1);
      u.dispose?.();
      return { world: +v.toFixed(3), anim: +live.toFixed(3) };
    } catch (err) {
      return { world: null, anim: null, err: String(err.message ?? err) };
    }
  };

  // a frame's drawn box, relative to the anchor (the feet)
  const box = (pix, ax, ay) => {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (let y = 0; y < pix.h; y++)
      for (let x = 0; x < pix.w; x++)
        if (pix.px[y * pix.w + x]) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
    return x1 < 0 ? null : { x0: x0 - ax, x1: x1 - ax, y0: y0 - ay, y1: y1 - ay };
  };
  const same = (a, b) => a.w === b.w && a.h === b.h && a.px.every((v, i) => v === b.px[i]);
  // two facings drawn alike: every frame of the row the same
  const sameRow = (d, r0, r1) => d.frames[r0].every((q, i) => same(q, d.frames[r1][i]));
  // the feet: the width of the bottom three drawn rows
  const feet = (pix) => {
    let y1 = -1;
    for (let y = pix.h - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < pix.w; x++) if (pix.px[y * pix.w + x]) (y1 = y);
    let x0 = 1e9,
      x1 = -1;
    for (let y = Math.max(0, y1 - 2); y <= y1; y++) for (let x = 0; x < pix.w; x++) if (pix.px[y * pix.w + x]) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x));
    return x1 < 0 ? 0 : x1 - x0 + 1;
  };

  const units = [];
  const sheets = {};
  for (const f of peoples) {
    const all = A.drawnRoster(f, (f, k, v) => S.unitFrames(f, k, 0, v));
    // the Empire's middle Ages are the same lines in other kit: show its first and last looks
    const ks = Object.keys(all).filter((k) => (f !== 'crown' || !/:(2)$/.test(k)) && (!keys || keys.split(',').some((o) => k === o || k.split(':')[0] === o)));
    const rows = [];
    for (const key of ks) {
      const d = all[key],
        k = key.split(':')[0],
        st = A.strips(d),
        def = UNITS[k];
      const air = def.domain === 'air';
      const r = { f, key, domain: def.domain, frames: (d.spec.frames ?? []).map((s) => `${s.action}${s.n}`).join(' ') };
      // facings drawn apart (every frame of the row)
      const distinct = [];
      for (const row of FACINGS) if (!distinct.some((o) => sameRow(d, o, row))) distinct.push(row);
      r.facings = distinct.length;
      r.sameAs = FACINGS.filter((row) => !distinct.includes(row)).map((row) => `${FNAME[row]}=${FNAME[FACINGS.find((o) => o < row && sameRow(d, o, row))]}`);
      const worst = (action, field) => {
        let v = Infinity;
        for (const row of FACINGS) {
          const m = A.motion(d, row, action);
          if (m) v = Math.min(v, m[field]);
        }
        return v === Infinity ? null : +v.toFixed(3);
      };
      // walk
      if (st.walk) {
        r.walkPoses = worst('walk', 'poses');
        const side = d.frames[2],
          rest = side[st.idle?.start ?? st.walk.start];
        let bob = 0;
        for (let i = 0; i < st.walk.n; i++) bob = Math.max(bob, A.poseChange(rest, side[st.walk.start + i]));
        r.walkPose = +bob.toFixed(3);
        const fw = [];
        for (let i = 0; i < st.walk.n; i++) fw.push(feet(side[st.walk.start + i]));
        r.feet = fw;
        r.stridePx = 2 * (Math.max(...fw) - Math.min(...fw));
        const sp = air ? { world: null, anim: null } : speedOf(f, k);
        r.speed = sp.world;
        if (sp.err) r.speedErr = sp.err;
        if (sp.world) {
          // stepped by distance over the drawn stride (sprites.ts walkStride), or on a build before it by time
          const G = S.walkStride?.(f, k, key.split(':')[1] ?? '');
          const fps = G ? Math.min(3 * st.walk.n, (st.walk.n * sp.world * 8) / G) : Math.max(4, sp.world * 3.2);
          r.walkFps = +fps.toFixed(2);
          r.travelPx = +(((st.walk.n * sp.world) / fps) * 8).toFixed(1);
          r.slide = r.stridePx ? +(r.travelPx / r.stridePx).toFixed(2) : null;
          r.steps = +((2 * fps) / st.walk.n).toFixed(2);
        }
      }
      // attack
      if (st.attack) {
        r.atkPoses = worst('attack', 'poses');
        r.atkReach = worst('attack', 'reach');
        const side = d.frames[2],
          rest = side[st.idle?.start ?? 0],
          rb = box(rest, d.spec.ax, d.spec.ay);
        const ch = [],
          ext = [];
        for (let i = 0; i < st.attack.n; i++) {
          const q = side[st.attack.start + i];
          ch.push(+A.change(rest, q).toFixed(2));
          const qb = box(q, d.spec.ax, d.spec.ay);
          // how far it reaches past the rest pose toward the foe (east), or up (an overhead blow)
          ext.push(qb && rb ? Math.max(qb.x1 - rb.x1, rb.y0 - qb.y0, 0) : 0);
        }
        r.atkChange = ch;
        r.atkExt = ext;
        r.hit = Math.floor(0.5 * st.attack.n);
        r.peak = ch.indexOf(Math.max(...ch));
        r.windup = ch.slice(0, r.hit).length ? Math.max(...ch.slice(0, r.hit)) : 0;
        // the last frame the second again (a [0, 1, 2, 1] strip): the pose before the blow shown once more after it
        r.repeat = st.attack.n === 4 && FACINGS.every((row) => same(d.frames[row][st.attack.start + 1], d.frames[row][st.attack.start + 3]));
        const W = Math.min(0.42, def.cooldown * 0.35);
        r.atkFrameS = +(W * 2 / st.attack.n).toFixed(3);
        r.between = +Math.max(0, def.cooldown - 2 * W).toFixed(2);
        r.cooldown = def.cooldown;
      }
      // death: lying at DEATH_FALL (sprites.ts; before it, frame floor(dead·n·1.4), dead rising 1.2 a second, flat in
      // 0.4 s), a titan a frame every half second
      if (st.die) {
        r.diePoses = worst('die', 'poses');
        r.dieFirst = worst('die', 'first');
        const n = st.die.n;
        r.fallS = S.TITANS.has(k) ? +((1.5 * (n - 1)) / n).toFixed(2) : S.DEATH_FALL ?? +((n - 1) / (n * 1.4 * 1.2)).toFixed(2);
      }
      rows.push({ r, d, st });
      units.push(r);
    }
    // the fallen alike: each unit's last death frame (head-on) against the people's others
    for (const a of rows) {
      if (!a.st.die) continue;
      let min = Infinity,
        near = '';
      for (const o of rows) {
        if (o === a || !o.st.die || o.r.key.split(':')[0] === a.r.key.split(':')[0]) continue;
        const pa = a.d.frames[0][a.st.die.start + a.st.die.n - 1],
          pb = o.d.frames[0][o.st.die.start + o.st.die.n - 1];
        const dd = A.apart(pa, a.d.spec.ax, a.d.spec.ay, pb, o.d.spec.ax, o.d.spec.ay);
        if (dd.sil < min) (min = dd.sil), (near = o.r.key);
      }
      a.r.corpseSil = min === Infinity ? null : +min.toFixed(3);
      a.r.corpseNear = near;
    }

    // the sheet: per unit, five facings × every frame, at 1× (left) and 4× (right)
    const Z = 4,
      pad = 2,
      LABEL = 230;
    const geo = rows.map(({ d }) => {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
      for (const row of FACINGS)
        for (const fr of d.frames[row]) {
          const q = box(fr, d.spec.ax, d.spec.ay);
          if (q) (x0 = Math.min(x0, q.x0)), (x1 = Math.max(x1, q.x1)), (y0 = Math.min(y0, q.y0)), (y1 = Math.max(y1, q.y1));
        }
      return { x0: x0 - pad, y0: y0 - pad, w: x1 - x0 + 1 + 2 * pad, h: y1 - y0 + 1 + 2 * pad };
    });
    const cols = (d) => d.frames[0].length;
    const W1 = Math.max(...rows.map(({ d }, i) => cols(d) * geo[i].w)),
      W4 = Math.max(...rows.map(({ d }, i) => cols(d) * geo[i].w * Z));
    const blockH = (i) => 30 + FACINGS.length * geo[i].h * Z + 8;
    const c = document.createElement('canvas');
    c.width = LABEL + W1 + 24 + W4;
    c.height = 28 + rows.reduce((n, _, i) => n + blockH(i), 0);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#26281f';
    ctx.fillRect(0, 0, c.width, c.height);
    const text = (t, x, y, col = '#e8e0c8', size = 12) => {
      ctx.fillStyle = col;
      ctx.font = `${size}px monospace`;
      ctx.fillText(t, x, y);
    };
    text(`${f}: idle | walk | attack | death, facings S SE E NE N; 1x left, 4x right. Gold tick: the frame on screen when the blow lands. Red frame: a facing drawn the same as the one above.`, 6, 18, '#e8e0c8', 13);
    const BG = { idle: '#4d5a40', walk: '#45533b', attack: '#5d4c3c', die: '#3d3d47', sit: '#4d5a40', burrow: '#4d4a40', seer: '#4d4a40' };
    let y = 28;
    rows.forEach(({ r, d, st }, i) => {
      const G = geo[i];
      text(r.key, 6, y + 16, '#f0d890', 14);
      const facts = [
        `poses walk ${r.walkPoses ?? '-'} atk ${r.atkPoses ?? '-'} die ${r.diePoses ?? '-'}; facings drawn ${r.facings}/5`,
        r.travelPx != null ? `walk ${r.walkFps} fps (${r.steps} steps a second): travels ${r.travelPx}px a cycle, feet draw ${r.stridePx}px (slide ${r.slide ?? 'inf'}x)` : r.domain === 'air' ? 'on the wing (6 fps)' : '',
        r.hit != null ? `attack ${Math.round(r.atkFrameS * 1000)}ms a frame, peak f${r.peak} vs hit f${r.hit}${r.repeat ? ', f3 = f1' : ''}, then ${r.between}s at rest` : '',
        r.fallS != null ? `falls in ${r.fallS}s; nearest corpse ${r.corpseNear} (${r.corpseSil})` : '',
      ].filter(Boolean);
      text(facts.join('  ·  '), LABEL + W1 + 24, y + 20, '#c8c0a8', 11);
      FACINGS.forEach((row, ri) => {
        text(FNAME[row], 6, y + 30 + ri * G.h * Z + 16, '#a8a090');
        const dup = FACINGS.slice(0, ri).some((o) => sameRow(d, o, row));
        d.frames[row].forEach((fr, j) => {
          const act = Object.entries(st).find(([, s]) => j >= s.start && j < s.start + s.n)?.[0];
          if (!ACTS.includes(act) && act) return;
          // 1×
          const x1 = LABEL + j * G.w,
            y1 = y + 30 + ri * G.h * Z;
          ctx.fillStyle = BG[act] ?? '#45533b';
          ctx.fillRect(x1, y1, G.w - 1, G.h - 1);
          ctx.drawImage(fr.toCanvas(0, 1), x1 - G.x0 - d.spec.ax, y1 - G.y0 - d.spec.ay);
          // 4×
          const x4 = LABEL + W1 + 24 + j * G.w * Z,
            y4 = y + 30 + ri * G.h * Z;
          ctx.fillRect(x4, y4, G.w * Z - 2, G.h * Z - 2);
          ctx.drawImage(fr.toCanvas(0, Z), x4 - (G.x0 + d.spec.ax) * Z, y4 - (G.y0 + d.spec.ay) * Z);
          if (act === 'attack' && j - st.attack.start === r.hit) {
            ctx.fillStyle = '#e8c048';
            ctx.fillRect(x4, y4, G.w * Z - 2, 3);
          }
          if (dup) {
            ctx.strokeStyle = '#c04030';
            ctx.lineWidth = 2;
            ctx.strokeRect(x4 + 1, y4 + 1, G.w * Z - 4, G.h * Z - 4);
          }
        });
      });
      y += blockH(i);
    });
    sheets[f] = c.toDataURL('image/png');
  }
  return { units, sheets };
}, { only, keys });
await b.close();

for (const [f, url] of Object.entries(res.sheets)) {
  writeFileSync(`${out}/${f}-anim.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${out}/${f}-anim.png`);
}
writeFileSync(`${out}/anim.json`, JSON.stringify(res.units, null, 1));
const pad = (s, n) => String(s ?? '-').padEnd(n);
console.log(pad('unit', 22), pad('facings', 8), pad('walk', 5), pad('pose', 6), pad('feet', 14), pad('v', 6), pad('travel', 7), pad('stride', 7), pad('slide', 6), pad('steps', 6), pad('atk', 4), pad('peak/hit', 9), pad('wind', 5), pad('ms', 5), pad('rest', 5), pad('die', 4), pad('first', 6), pad('fall', 5), 'corpse');
for (const r of res.units)
  console.log(
    pad(`${r.f} ${r.key}`, 22),
    pad(`${r.facings}${r.sameAs.length ? ' ' + r.sameAs.join(',') : ''}`, 8),
    pad(r.walkPoses, 5),
    pad(r.walkPose, 6),
    pad(r.feet?.join(','), 14),
    pad(r.speed, 6),
    pad(r.travelPx, 7),
    pad(r.stridePx, 7),
    pad(r.slide, 6),
    pad(r.steps, 6),
    pad(r.atkPoses, 4),
    pad(r.hit != null ? `${r.peak}/${r.hit}` : '-', 9),
    pad(`${r.windup?.toFixed?.(2) ?? '-'}${r.repeat ? 'R' : ''}`, 5),
    pad(r.atkFrameS != null ? Math.round(r.atkFrameS * 1000) : '-', 5),
    pad(r.between, 5),
    pad(r.diePoses, 4),
    pad(r.dieFirst, 6),
    pad(r.fallS, 5),
    `${r.corpseSil ?? '-'} ${r.corpseNear ?? ''}`,
  );

/** The silhouette sheet (`--black`) or the mixed row (`--row`): see the header. */
async function silhouettes() {
  const FN = ['S', 'SE', 'E', 'NE', 'N'];
  const want = row
    ? row.split(',').map((s) => s.split('/'))
    : (only || 'wild').split(',').flatMap((f) => (keys ? keys.split(',') : ['*']).map((k) => [f, k]));
  const grab = (pg) =>
    pg.evaluate(
      async ({ want, pick, facings }) => {
        const S = await import('/src/pixel/sprites.ts');
        const A = await import('/src/pixel/artcheck.ts');
        const units = [];
        for (const [f, k] of want) {
          const all = A.drawnRoster(f, (f, k, v) => S.unitFrames(f, k, 0, v));
          // a key with looks (the Empire's Ages): its plain key, or else its first look
          const ks = Object.keys(all);
          // (a look the roster doesn't judge, the Trebuchet unpacked `siege:2`, drawn as asked)
          for (const key of k === '*' ? ks : [ks.includes(k) || k.includes(':') ? k : ks.find((o) => o.split(':')[0] === k)].filter(Boolean)) {
            const d = all[key] ?? S.unitFrames(f, key.split(':')[0], 0, key.split(':')[1]),
              st = A.strips(d);
            const at = (t) =>
              t === 'idle' ? (st.idle?.start ?? 0) : t === 'ah' || t === 'aw' ? st.attack.start + Math.floor(st.attack.n / 2) - (t === 'aw' ? 1 : 0) : (t[0] === 'w' ? st.walk.start : st.attack.start) + +t.slice(1);
            const mask = (q) => {
              let s = '';
              for (let i = 0; i < q.px.length; i++) s += q.px[i] ? '1' : '0';
              return s;
            };
            units.push({ f, key, w: d.spec.w, h: d.spec.h, ax: d.spec.ax, ay: d.spec.ay, rows: facings.map((r) => pick.map((t) => mask(d.frames[r][at(t)]))) });
          }
        }
        return units;
      },
      { want, pick: pick.split(','), facings: faces.split(',').map((n) => FN.indexOf(n)) },
    );
  const now = await grab(p);
  let was = null;
  if (before) {
    const q = await b.newPage();
    await q.routeWebSocket(/./, () => {});
    await q.goto(`${before}/?play=1&f=crown&e=horn&d=easy&seed=7&map=vale`);
    await q.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
    was = await grab(q);
  }
  const url = await p.evaluate(
    ({ now, was, row, pick, faces, zooms }) => {
      const GROUND = '#e9e5d9',
        INK = '#000';
      const Zs = zooms.split(',').map(Number);
      // each unit's box over every frame drawn (main's too), relative to its feet
      const boxOf = (us) => {
        let x0 = 1e9,
          y0 = 1e9,
          x1 = -1e9,
          y1 = -1e9;
        for (const u of us)
          for (const r of u.rows)
            for (const m of r)
              for (let i = 0; i < m.length; i++)
                if (m[i] === '1') {
                  const x = (i % u.w) - u.ax,
                    y = Math.floor(i / u.w) - u.ay;
                  (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
                }
        return { x0: x0 - 2, y0: y0 - 2, w: x1 - x0 + 5, h: y1 - y0 + 5 };
      };
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      const blit = (u, m, x, y, z, G) => {
        ctx.fillStyle = INK;
        for (let i = 0; i < m.length; i++) if (m[i] === '1') ctx.fillRect(x + ((i % u.w) - u.ax - G.x0) * z, y + (Math.floor(i / u.w) - u.ay - G.y0) * z, z, z);
      };
      const text = (t, x, y, size = 12, col = '#333') => {
        ctx.fillStyle = col;
        ctx.font = `${size}px monospace`;
        ctx.fillText(t, x, y);
      };
      if (row) {
        // one ground line for all: the tallest's box sets the row
        const G = boxOf(now),
          Z = 4,
          gap = 8;
        const boxes = now.map((u) => boxOf([u]));
        c.width = boxes.reduce((n, g) => n + g.w * Z + gap, gap);
        c.height = (2 * G.h + 2) * Z + 50;
        ctx.fillStyle = GROUND;
        ctx.fillRect(0, 0, c.width, c.height);
        let x = gap;
        now.forEach((u, i) => {
          const g = { ...boxes[i], y0: G.y0 };
          for (const [ri, y] of [[0, 4], [1, 4 + G.h * Z + 18]]) if (u.rows[ri]) blit(u, u.rows[ri][0], x, y, Z, g);
          text(`${u.f} ${u.key}`, x, c.height - 8);
          x += g.w * Z + gap;
        });
        return c.toDataURL('image/png');
      }
      const P = pick.split(','),
        F = faces.split(',');
      const LABEL = 150,
        gap = 10;
      const blocks = now.map((u) => {
        const o = was?.find((w) => w.f === u.f && w.key === u.key);
        const G = boxOf(o ? [u, o] : [u]);
        const lines = o ? [['before', o], ['new', u]] : [['', u]];
        const wide = Zs.reduce((n, z) => n + F.length * (P.length * G.w * z + gap) + gap, 0);
        return { u, G, lines, wide, high: 22 + lines.length * (G.h * Math.max(...Zs) + 6) };
      });
      c.width = LABEL + Math.max(...blocks.map((k) => k.wide));
      c.height = 30 + blocks.reduce((n, k) => n + k.high + 8, 0);
      ctx.fillStyle = GROUND;
      ctx.fillRect(0, 0, c.width, c.height);
      text(`flat black: ${P.join(' ')} (idle, walk steps, attack wind-up and hit) per facing ${F.join(' ')}, at ${Zs.join('x, ')}x${was ? '; the --before build above, this one below' : ''}`, 6, 18, 13, '#111');
      let y = 30;
      for (const { u, G, lines, high } of blocks) {
        text(`${u.f} ${u.key}`, 6, y + 16, 14, '#111');
        lines.forEach(([name, s], li) => {
          const yy = y + 22 + li * (G.h * Math.max(...Zs) + 6);
          text(name, 6, yy + 16, 12, '#555');
          let x = LABEL;
          for (const z of Zs)
            F.forEach((fn, fi) => {
              if (li === 0) text(`${fn} ${z}x`, x, y + 16, 11, '#777');
              P.forEach((_, pi) => {
                ctx.strokeStyle = '#d4cfc0';
                ctx.strokeRect(x + 0.5, yy + 0.5, G.w * z - 1, G.h * z - 1);
                blit(s, s.rows[fi][pi], x, yy, z, G);
                x += G.w * z;
              });
              x += gap;
            });
        });
        y += high + 8;
      }
      return c.toDataURL('image/png');
    },
    { now, was, row, pick, faces, zooms },
  );
  const name = row ? 'mixed-row' : `${(only || 'wild').replace(/,/g, '-')}-black${keys ? '-' + keys.replace(/[,:]/g, '-') : ''}`;
  writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${out}/${name}.png`);
}
