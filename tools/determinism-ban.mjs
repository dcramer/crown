#!/usr/bin/env node
/**
 * The determinism ban: sim code must not use what differs between machines or browsers (docs/MULTIPLAYER.md).
 * Fails, naming file and line, on any of these in the sim files listed below:
 * - transcendental `Math` functions (`sin`, `cos`, `atan2`, `hypot`, `exp`, `log`, `pow`, …) and the `**`
 *   operator: engines approximate them differently. Use `src/core/dmath.ts`.
 * - the wall clock (`performance.now`, `Date.now`, `new Date`): use `game.time` / `game.frameNo`.
 * `Math.random` isn't banned here, because sim files also hold their own visual effects (sparks, debris), which
 * rightly use it; sim randomness uses `srand()` and the determinism check (`tools/determinism.mjs`) catches a
 * slip. A line that is really view code may opt out with a `// determinism: view (why)` comment.
 *
 *   node tools/determinism-ban.mjs
 */
import { readFileSync, globSync } from 'node:fs';

/** Code every machine runs identically: the rules, the entities, the AI and the map generators. */
const SIM = ['src/core/*.ts', 'src/entities/{Unit,Building,Entity}.ts', 'src/ai/*.ts', 'src/world/{mapgen,duel,winterfold,drownedmarch,cinderwaste,hollowcrown,moot,longice,mirefields,realm,GameMap,Pathfinder,FlowField,FogOfWar}.ts'];
/** In src/core but not the sim: the camera, settings, the headless sinks, util's view helpers, and dmath itself. */
const NOT_SIM = new Set(['src/core/CameraRig.ts', 'src/core/settings.ts', 'src/core/headless.ts', 'src/core/util.ts', 'src/core/dmath.ts']);

const BANS = [
  [/\bMath\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|exp|expm1|log|log1p|log2|log10|pow|hypot|cbrt)\(/, (m) => `Math.${m[1]} differs between browser engines: use d${m[1] === 'atan2' ? 'atan2' : m[1]} from src/core/dmath.ts`],
  [/[\w)\]]\s*\*\*\s*[\w(]/, () => '`**` is Math.pow underneath and differs between engines: multiply it out, or use dpow'],
  [/\bperformance\.now\(|\bDate\.now\(|\bnew Date\(/, () => 'the wall clock differs between machines: use game.time or game.frameNo'],
];

/** Blank out comments and string contents, keeping line numbers. */
function code(src) {
  return src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, (m) => (m.startsWith('/') || m[0] !== m.at(-1) ? m.replace(/[^\n]/g, ' ') : m[0] + m.slice(1, -1).replace(/[^\n]/g, ' ') + m[0]));
}

const files = [...new Set(SIM.flatMap((g) => globSync(g)))].filter((f) => !NOT_SIM.has(f)).sort();
let bad = 0;
for (const f of files) {
  const raw = readFileSync(f, 'utf8').split('\n');
  const lines = code(raw.join('\n')).split('\n');
  lines.forEach((line, i) => {
    if (raw[i].includes('// determinism: view')) return;
    for (const [re, why] of BANS) {
      const m = line.match(re);
      if (m) {
        bad++;
        console.log(`${f}:${i + 1}: ${why(m)}\n    ${raw[i].trim()}`);
      }
    }
  });
}
console.log(bad ? `FAIL ${bad} determinism ban(s) in ${files.length} sim files` : `PASS ${files.length} sim files keep the determinism ban`);
process.exit(bad ? 1 : 0);
