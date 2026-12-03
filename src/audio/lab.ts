import * as THREE from 'three';
import { ALL_FACTIONS, BUILDINGS, buildingDef, type BuildingKey, type Faction, type UnitKey } from '../core/defs';
import { callRole, ROLES, type Role } from './calls';
import { Sound, type SoundName } from './Sound';
import type { AudioScene } from './scene';

/**
 * The audio lab (`/?audio=1`): play each category by ear, or render it offline and meter it.
 * `window.audioReport` holds the last measurement (tools/audio-mix.mjs reads it).
 *
 * Loudness is ITU BS.1770 (K-weighted): `M` is the loudest 400 ms block (momentary max, LUFS), `I` the
 * gated integrated loudness, `pk` the sample peak in dBFS. Everything runs at the default settings.
 */

const SR = 48000;
/** The listener's extent at 1080p and pixel scale 2 (`CameraRig.currentZoom`). */
const ZOOM = 84;
const FACTIONS: Faction[] = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
const CALLS = ['select', 'ack', 'workDone', 'built', 'ready', 'attacked', 'lowFood'];

type Api = { play: (n: SoundName, x?: number, z?: number) => void; voice: (f: string, k: string, unit?: string, variant?: number) => void; hear: (sc: Partial<AudioScene>) => void };
interface Scenario {
  name: string;
  /** Category for the report. */
  cat: 'ui' | 'world' | 'voice' | 'music' | 'ambience' | 'battle';
  dur: number;
  /** The loudness it should land at (LUFS): momentary max for single sounds and battles, integrated for beds, calls and music. */
  target?: number;
  music?: boolean;
  /** Called every 50 ms with the scenario time. */
  step: (t: number, api: Api) => void;
}

const vec = new THREE.Vector3();
/**
 * Where each sound should land, momentary max LUFS at the camera's centre: the interface sits under
 * the world, a sword stroke under a call, and only siege, collapse and thunder reach the low −20s.
 */
const UI: [SoundName, number][] = [['uiHover', -42], ['ack', -40], ['click', -36], ['uiBack', -35], ['parchment', -35], ['uiSelect', -33], ['error', -32], ['ping', -29]];
const WORLD: [SoundName, number][] = [
  ...(['clang', 'chop', 'thud', 'bow', 'throw', 'death', 'growl'] as SoundName[]).map((n) => [n, -31] as [SoundName, number]),
  ['thunk', -32],
  ['hammer', -32],
  ['coin', -32],
  ['baa', -31],
  ['place', -31],
  ...(['fire', 'zap', 'spell', 'ice', 'buzz', 'poly'] as SoundName[]).map((n) => [n, -29] as [SoundName, number]),
  ['ready', -26],
  ['catapult', -27],
  ['crash', -25],
  ['cannon', -23],
  ['horn', -22],
  ['boom', -22],
  ['thunder', -22],
  ['collapse', -20],
];

/** Each sound alone, four times, a second apart (three for the long ones), at the camera's centre. */
const single = ([n, target]: [SoundName, number], cat: Scenario['cat']): Scenario => {
  const gap = ['collapse', 'thunder', 'horn'].includes(n) ? 3 : 1;
  return { name: n, cat, target, dur: gap * 4, step: (t, a) => Math.abs(t % gap) < 0.025 && a.play(n, cat === 'ui' ? undefined : 0, 0) };
};

/** Effects only unless `music`: `n` soldiers a side trading blows across the screen (and some beyond it), with deaths and volleys. */
const battle = (name: string, n: number, spread: number, target: number, ox = 0, music = false): Scenario => ({
  name,
  target,
  cat: 'battle',
  dur: 12,
  music,
  step: (t, a) => {
    // as readScene weighs it: fighters count less the further off they are, and not at all past ~1.9 screens
    a.hear({ fight: n * 0.6 * Math.max(0, 1 - Math.abs(ox) / 111), tension: 1, fightPan: Math.sign(ox) * 0.8 });
    // every fighter swings about once a second; 20 Hz steps
    const swings = (2 * n) / 20;
    let k = Math.floor(swings) + (Math.random() < swings % 1 ? 1 : 0);
    while (k--) {
      const x = ox + (Math.random() * 2 - 1) * spread,
        z = (Math.random() * 2 - 1) * spread * 0.6;
      const r = Math.random();
      a.play(r < 0.5 ? 'clang' : r < 0.6 ? 'chop' : r < 0.8 ? 'bow' : 'thunk', x, z);
      if (Math.random() < 0.06) a.play(Math.random() < 0.5 ? 'death' : 'growl', x, z);
      if (Math.random() < 0.01) a.play(Math.random() < 0.5 ? 'boom' : 'catapult', x, z);
    }
  },
});

const voices = (f: Faction): Scenario => ({
  name: `calls:${f}`,
  cat: 'voice',
  target: -31,
  dur: CALLS.length * 1.6,
  step: (t, a) => {
    const i = Math.round(t / 1.6);
    if (Math.abs(t - i * 1.6) < 0.025 && i < CALLS.length) a.voice(f, CALLS[i]);
  },
});

/** Each people's champion (the hero their seat trains). */
const CHAMPION: Record<Faction, UnitKey> = { crown: 'lionknight', horn: 'oldtusk', wild: 'warden', well: 'councillor', rime: 'hild', coin: 'captain' };
/** A unit of each role this people trains, the first its buildings list. */
function roster(f: Faction): [Role, string][] {
  const byRole = new Map<Role, string>([['champion', CHAMPION[f]]]);
  for (const b of Object.keys(BUILDINGS) as BuildingKey[])
    for (const k of buildingDef(f, b).trains ?? []) {
      const r = callRole(f, k);
      if (!byRole.has(r)) byRole.set(r, k);
    }
  return ROLES.filter((r) => byRole.has(r)).map((r) => [r, byRole.get(r)!]);
}

/** One unit's own calls, in fixed phrasings so the meter repeats: selected, ordered, twice, then fed up. */
const ROLE_SEQ: [kind: string, variant: number][] = [['select', 0], ['ack', 0], ['select', 2], ['ack', 2], ['annoyed', 3]];
const roleCalls = (f: Faction, role: Role, unit: string): Scenario => ({
  name: `calls:${f}:${role}`,
  cat: 'voice',
  // under the people's row, which carries the alarms: select and ack sit back
  target: -35,
  dur: ROLE_SEQ.length * 1.1,
  step: (t, a) => {
    const i = Math.round(t / 1.1);
    if (Math.abs(t - i * 1.1) < 0.025 && i < ROLE_SEQ.length) a.voice(f, ROLE_SEQ[i][0], unit, ROLE_SEQ[i][1]);
  },
});

/** The same soldier clicked until it says so, four times over. */
const annoyed = (f: Faction): Scenario => ({
  name: `annoyed:${f}`,
  cat: 'voice',
  target: -35,
  dur: 4 * 1.5,
  step: (t, a) => {
    const i = Math.round(t / 1.5);
    if (Math.abs(t - i * 1.5) < 0.025 && i < 4) a.voice(f, 'annoyed', 'melee', i);
  },
});

const music = (f: Faction, level: 'explore' | 'tension' | 'combat', night = false): Scenario => ({
  name: `music:${f}:${level}${night ? ':night' : ''}`,
  cat: 'music',
  target: level === 'combat' ? -27 : -30,
  dur: 16,
  music: true,
  step: (_t, a) => a.hear({ faction: f, light: night ? 0 : 1, fight: level === 'combat' ? 6 : level === 'tension' ? 1 : 0, tension: level === 'explore' ? 0 : 1 }),
});

/** The end-of-war phrase (momentary max: it is a single event); a defeat is the softer of the two. */
const stinger = (f: Faction, won: boolean): Scenario => ({
  name: `stinger:${f}:${won ? 'won' : 'lost'}`,
  cat: 'music',
  target: won ? -21 : -26,
  dur: 7,
  step: (t, a) => {
    if (t > 0.025) return;
    a.hear({ faction: f });
    a.play(won ? 'victory' : 'defeat');
  },
});

const amb = (name: string, target: number, sc: Partial<AudioScene>): Scenario => ({ name: `amb:${name}`, cat: 'ambience', target, dur: 30, step: (_t, a) => a.hear(sc) });

export const SCENARIOS: Scenario[] = [
  ...UI.map((n) => single(n, 'ui')),
  ...WORLD.map((n) => single(n, 'world')),
  ...FACTIONS.map(voices),
  ...ALL_FACTIONS.flatMap((f) => roster(f).map(([r, k]) => roleCalls(f, r, k))),
  ...FACTIONS.map(annoyed),
  ...FACTIONS.flatMap((f) => [music(f, 'explore'), music(f, 'combat')]),
  music('crown', 'explore', true),
  ...FACTIONS.flatMap((f) => [stinger(f, true), stinger(f, false)]),
  amb('day-river-woods', -36, { light: 1, water: 0.6, trees: 0.5, grass: 0.3 }),
  amb('night-marsh', -40, { light: 0, marsh: 0.6, trees: 0.3, grass: 0.5 }),
  amb('heights-storm', -33, { light: 0.6, height: 1, storm: 'raging' }),
  amb('burning', -32, { light: 1, fire: 1, firePan: 0.3 }),
  battle('skirmish-10v10', 10, 30, -23),
  battle('battle-300v300', 300, 70, -19),
  // a fight half a screen past the edge: a distant rumble
  battle('battle-offscreen', 300, 20, -32, 110),
  // everything at once, the score in combat too: the clipping check
  battle('battle-300v300+music', 300, 70, -17, 0, true),
  // the crowd-of-battle bed alone, as under a full fight
  { name: 'battle-bed', cat: 'battle', dur: 8, step: (_t, a) => a.hear({ fight: 180, tension: 1, fightPan: 0 }) },
];

// ---- driving the Sound ----------------------------------------------------------------------------

function apiFor(s: Sound): Api {
  return {
    play: (n, x, z) => s.play(n, x === undefined ? undefined : vec.set(x, 0, z ?? 0)),
    voice: (f, k, unit, variant) => s.voice(f, k, unit, variant),
    hear: (sc) => s.hear(sc, 0.05),
  };
}

function fresh(sc: Scenario, ctx?: BaseAudioContext) {
  const s = new Sound();
  s.musicOn = !!sc.music;
  s.init(ctx);
  s.listener = { x: 0, z: 0, zoom: ZOOM };
  s.hear({ faction: 'crown', light: 1, fight: 0, tension: 0, zoom: ZOOM, radius: ZOOM * 0.8 + 12 });
  return s;
}

/** Render a scenario offline, stepping it every 50 ms. */
export async function render(sc: Scenario): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * sc.dur), SR);
  const s = fresh(sc, ctx);
  const api = apiFor(s);
  for (let i = 0; i * 0.05 < sc.dur - 0.05; i++) {
    const t = i * 0.05;
    void ctx.suspend(t).then(() => {
      sc.step(t, api);
      s.tick(0.05);
      void ctx.resume();
    });
  }
  return ctx.startRendering();
}

/** Play a scenario out loud. Returns a stop function. */
export function live(sc: Scenario): () => void {
  const s = fresh(sc);
  const api = apiFor(s);
  const t0 = performance.now();
  const id = setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    if (t > sc.dur) return stop();
    sc.step(Math.round(t * 20) / 20, api);
  }, 50);
  const stop = () => {
    clearInterval(id);
    setTimeout(() => s.dispose(), 1500);
  };
  return stop;
}

// ---- metering ---------------------------------------------------------------------------------------

/** K-weighting (BS.1770 at 48 kHz): a high shelf, then a high pass. */
function kweight(x: Float32Array): Float64Array {
  const out = new Float64Array(x.length);
  const stages = [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621],
  ];
  let src: ArrayLike<number> = x;
  for (const [b0, b1, b2, a1, a2] of stages) {
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = v;
      y2 = y1;
      y1 = y;
      out[i] = y;
    }
    src = out.slice();
  }
  return out;
}

const db = (v: number) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
const lufs = (ms: number) => (ms > 0 ? -0.691 + 10 * Math.log10(ms) : -Infinity);

/** Integrated loudness is the measure for beds, calls and music; momentary max for everything else. */
const metricOf = (sc: Scenario) => (sc.name.startsWith('stinger') ? 'M' : sc.cat === 'voice' || sc.cat === 'music' || sc.cat === 'ambience' ? 'I' : 'M');

export interface Meter {
  /** Sample peak, dBFS. */
  pk: number;
  /** Momentary max, LUFS. */
  M: number;
  /** Gated integrated, LUFS. */
  I: number;
  /** Samples at or over full scale. */
  clipped: number;
  /** Energy above 4 kHz relative to the whole, dB: how hissy or shrill it is (−12 is bright, −25 warm). */
  hf: number;
}

/** A second-order high pass (RBJ) at `f` Hz. */
function highpass(x: Float32Array, f: number): Float64Array {
  const w = (2 * Math.PI * f) / SR,
    al = Math.sin(w) / (2 * 0.707),
    c = Math.cos(w),
    a0 = 1 + al;
  const b0 = (1 + c) / 2 / a0,
    b1 = -(1 + c) / a0,
    a1 = (-2 * c) / a0,
    a2 = (1 - al) / a0;
  const out = new Float64Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

export function meter(buf: AudioBuffer): Meter {
  const ch = [0, 1].map((c) => buf.getChannelData(c));
  let peak = 0,
    clipped = 0;
  for (const c of ch)
    for (let i = 0; i < c.length; i++) {
      const a = Math.abs(c[i]);
      if (a > peak) peak = a;
      if (a >= 0.999) clipped++;
    }
  const k = ch.map(kweight);
  const blk = Math.floor(0.4 * SR),
    hop = Math.floor(0.1 * SR);
  const blocks: number[] = [];
  for (let s = 0; s + blk <= buf.length; s += hop) {
    let sum = 0;
    for (const c of k) for (let i = s; i < s + blk; i++) sum += c[i] * c[i];
    blocks.push(sum / blk);
  }
  const M = Math.max(-99, ...blocks.map(lufs));
  const abs = blocks.filter((b) => lufs(b) > -70);
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  const rel = lufs(mean(abs)) - 10;
  const I = lufs(mean(abs.filter((b) => lufs(b) > rel)));
  let all = 0,
    hi = 0;
  for (const c of ch) {
    const h = highpass(c, 4000);
    for (let i = 0; i < c.length; i++) {
      all += c[i] * c[i];
      hi += h[i] * h[i];
    }
  }
  const hf = Math.round(10 * Math.log10(Math.max(1e-12, hi) / Math.max(1e-12, all)) * 10) / 10;
  return { hf, pk: Math.round(db(peak) * 10) / 10, M: Math.round(M * 10) / 10, I: Math.round(Math.max(-99, I) * 10) / 10, clipped };
}

export type Row = Meter & { name: string; cat: string; target?: number; off?: number };

/** Render and meter every scenario (or those `only` keeps), calling `each` as each row is ready. */
async function measureAll(only?: (s: Scenario) => boolean, each?: (r: Row) => void) {
  const rows: Row[] = [];
  for (const sc of SCENARIOS.filter(only ?? (() => true))) {
    const m = meter(await render(sc));
    const off = sc.target === undefined ? undefined : Math.round((m[metricOf(sc)] - sc.target) * 10) / 10;
    const r = { name: sc.name, cat: sc.cat, ...m, target: sc.target, off };
    rows.push(r);
    each?.(r);
  }
  return rows;
}

// ---- the page -------------------------------------------------------------------------------------

export function runAudioLab(app: HTMLElement) {
  app.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'audio-lab';
  root.innerHTML = `<h1>Audio lab</h1>
    <p>Click a row to hear it (default settings, the camera at 1080p and pixel scale 2). Targets are momentary max LUFS for single sounds and battles, integrated for calls, music and beds; tools/audio-mix.mjs prints the same table. <button class="measure">Measure all offline</button> <span class="status"></span></p>
    <table><thead><tr><th>Scenario</th><th>Category</th><th>Peak dBFS</th><th>Mom. max</th><th>Integrated</th><th>Target</th><th>Off</th><th>Clipped</th><th>HF dB</th></tr></thead><tbody></tbody></table>`;
  app.appendChild(root);
  const body = root.querySelector('tbody')!;
  const cells = new Map<string, HTMLTableRowElement>();
  let stop: (() => void) | null = null;
  for (const sc of SCENARIOS) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${sc.name}</td><td>${sc.cat}</td><td></td><td></td><td></td><td>${sc.target ?? ''}</td><td></td><td></td><td></td>`;
    tr.onclick = () => {
      stop?.();
      stop = live(sc);
    };
    body.appendChild(tr);
    cells.set(sc.name, tr);
  }
  const status = root.querySelector('.status')!;
  const w = window as unknown as { audioReport?: Row[]; audioMeasure?: typeof measureAll };
  w.audioMeasure = measureAll;
  (root.querySelector('.measure') as HTMLButtonElement).onclick = async () => {
    status.textContent = 'rendering…';
    w.audioReport = await measureAll(undefined, (r) => {
      const tds = cells.get(r.name)!.children;
      [r.pk, r.M, r.I, r.target ?? '', r.off ?? '', r.clipped || '', r.hf].forEach((v, i) => (tds[i + 2].textContent = String(v)));
      tds[6].classList.toggle('off', Math.abs(r.off ?? 0) > 2);
    });
    status.textContent = 'done';
  };
}
