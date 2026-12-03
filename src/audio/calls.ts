import { unitDef, type Make, type UnitKey } from '../core/defs';
import { pick, rand, type Synth, VOWELS } from './synth';

/**
 * Wordless unit calls, used in place of recorded voice lines (never speech synthesis):
 *  - Lionguard: a bugle, a jingle of mail, a bell and an anvil;
 *  - Tuskborn: grunts and bellows, hide drums and a low war horn (and a goat for the pens);
 *  - Thornwild: wooden pipes, knocks, leaf rustles and a carved horn;
 *  - Wellwrought: the wrought speak in tones: humming stone, knocks and running water;
 *  - Rimebound: quiet and slow: breath through a hood, glass-thin ice, a cold hum;
 *  - Free Companies: a purse of coin, a whistle, a tabor and a barked "hah!".
 * Each kind has a few phrasings; `variant` picks one (for `annoyed`, how fed up: 0 to 3). A unit's own
 * calls (select, ack, attacked, annoyed) also carry its role: a lead-in of its own (tools, a bowstring,
 * hooves, wings…) and its people's phrase in its own register. Returns the call's length in seconds (for
 * ducking and voice priority).
 */
export const CALL_VARIANTS: Record<string, number> = { select: 4, ack: 5, ready: 2, workDone: 2, built: 2, attacked: 2, lowFood: 2, annoyed: 4 };

/** What a unit is, as its calls tell it. */
export type Role = 'worker' | 'foot' | 'ranged' | 'mounted' | 'beast' | 'caster' | 'machine' | 'flyer' | 'champion';
export const ROLES: Role[] = ['worker', 'foot', 'ranged', 'mounted', 'beast', 'caster', 'machine', 'flyer', 'champion'];
const MACHINES = new Set<string>(['siege', 'golem', 'ribald', 'camp', 'wagon', 'hogvester']);
const BEASTS = new Set<string>(['warg', 'troll', 'bear', 'wearer', 'treant', 'ancient', 'borrowed']);

export function callRole(f: Make, key: string): Role {
  const d = unitDef(f, key as UnitKey);
  if (!d) return 'foot';
  if (d.hero) return 'champion';
  if (d.worker) return 'worker';
  if (d.domain === 'air') return 'flyer';
  if (MACHINES.has(key)) return 'machine';
  if (BEASTS.has(key)) return 'beast';
  if (key === 'cavalry') return 'mounted';
  if (key === 'caster' || d.spells?.length) return 'caster';
  return d.range >= 3 ? 'ranged' : 'foot';
}

/**
 * Each role's register (`p`, a pitch ratio on the people's phrase) and, for some, a second voice:
 * a caster's ghost a fifth above in the reverb, a champion's own weight an octave below.
 */
const VOICING: Record<Role, { p: number; double?: [ratio: number, vol: number] }> = {
  worker: { p: 1.12 },
  foot: { p: 1 },
  ranged: { p: 1.19 },
  mounted: { p: 0.89 },
  beast: { p: 0.67 },
  caster: { p: 1, double: [1.5, 0.3] },
  machine: { p: 0.75 },
  flyer: { p: 1.33 },
  champion: { p: 0.94, double: [0.5, 0.55] },
};
const UNIT_KINDS = new Set(['select', 'ack', 'attacked', 'annoyed']);

type PeopleCall = (s: Synth, out: AudioNode, t: number, kind: string, variant: number, p: number) => number;
const PEOPLE: Record<string, PeopleCall> = { horn: tuskCall, wild: wildCall, well: wellCall, rime: rimeCall, coin: coinCall };

export function wordlessCall(s: Synth, out: AudioNode, t: number, faction: string, kind: string, variant: number, role?: Role): number {
  const call = PEOPLE[faction] ?? lionCall;
  if (!role || !UNIT_KINDS.has(kind)) return call(s, out, t, kind, variant, 1);
  const v = VOICING[role];
  const at = roleLead(s, out, t, role, faction);
  const dur = call(s, out, t + at, kind, variant, v.p);
  if (v.double) {
    const g = s.ctx.createGain();
    g.gain.value = v.double[1];
    g.connect(role === 'caster' ? s.revSend : out);
    call(s, g, t + at + 0.02, kind, variant, v.p * v.double[0]);
  }
  return at + dur;
}

/**
 * The sound a role makes before it speaks, in its people's stuff where that matters: a tool set down,
 * a step, a bowstring (a fuse, a crank, a wet spit), hooves, a growl, a shimmer, a ratchet (a gut's
 * gurgle), wingbeats, a war drum. Returns when the phrase starts.
 */
function roleLead(s: Synth, out: AudioNode, t: number, role: Role, f: string): number {
  const thump = (at: number, vol: number, f0 = 110) => {
    s.noise(out, t, { vol, freq: 260, dur: 0.08, type: 'lowpass', color: 'brown', at });
    s.tone(out, t, { vol: vol * 0.6, f0, f1: f0 * 0.6, dur: 0.08, at });
  };
  switch (role) {
    case 'worker':
      for (const at of [0, 0.11]) {
        if (f === 'wild' || f === 'well' || f === 'rime') s.tone(out, t, { vol: 0.08, f0: rand(620, 700), f1: 480, dur: 0.06, type: 'sine', attack: 0.001, at });
        else s.ring(out, t + at, 0.035, rand(1500, 1750), [[1, 1, 0.09], [2.7, 0.3, 0.04]]);
      }
      return 0.18;
    case 'foot':
      thump(0, 0.09);
      s.noise(out, t, { vol: 0.03, freq: 1800, dur: 0.12, type: 'bandpass', q: 0.8, color: 'pink', at: 0.02 });
      return 0.08;
    case 'ranged':
      if (f === 'horn') s.noise(out, t, { vol: 0.05, freq: 2600, sweep: 3400, dur: 0.22, type: 'bandpass', q: 2, attack: 0.03, color: 'pink' });
      else if (f === 'coin') for (let i = 0; i < 4; i++) s.noise(out, t, { vol: 0.07, freq: 1700, dur: 0.015, type: 'bandpass', q: 4, color: 'pink', at: i * 0.045 });
      else if (f === 'well' || f === 'rime') s.tone(out, t, { vol: 0.07, f0: 260, f1: 620, dur: 0.12, type: 'sine', attack: 0.01 });
      else {
        // a bowstring drawn and let go: a creak, then a low pluck
        s.noise(out, t, { vol: 0.03, freq: 700, sweep: 1100, dur: 0.12, type: 'bandpass', q: 8, attack: 0.08 });
        s.tone(out, t, { vol: 0.09, f0: 190, f1: 176, dur: 0.16, type: 'triangle', attack: 0.002, at: 0.12 });
      }
      return 0.2;
    case 'mounted':
      // a canter: three hoofbeats, and the beast blows
      for (const at of [0, 0.08, 0.2]) {
        s.noise(out, t, { vol: 0.07, freq: 950, dur: 0.035, type: 'bandpass', q: 3, color: 'pink', at });
        thump(at, 0.06, 140);
      }
      if (f === 'horn') s.grunt(out, t + 0.3, 0.06, 330, 420, 0.14, 'eh');
      else s.noise(out, t, { vol: 0.05, freq: 1100, sweep: 400, dur: 0.22, type: 'bandpass', q: 1.2, attack: 0.02, color: 'pink', at: 0.3 });
      return 0.34;
    case 'beast':
      thump(0, 0.12, 70);
      s.grunt(out, t + 0.05, 0.1, f === 'rime' ? 70 : 55, 48, 0.35, 'oh', true);
      return 0.3;
    case 'caster':
      // a shimmer gathering: three soft partials swelling into the reverb
      for (const [r, v] of [[1, 0.014], [1.5, 0.01], [2.01, 0.007]]) s.tone(out, t, { vol: v, f0: 880 * r, f1: 880 * r * 1.004, dur: 0.6, type: 'sine', attack: 0.12, rev: true });
      return 0.1;
    case 'machine':
      if (f === 'wild') {
        // a walking hill of root and stone: a long groan of timber under a footfall
        thump(0, 0.12, 60);
        s.noise(out, t, { vol: 0.06, freq: 240, sweep: 520, dur: 0.35, type: 'bandpass', q: 10, attack: 0.1, color: 'pink' });
      } else if (f === 'rime') for (let i = 0; i < 3; i++) s.tone(out, t, { vol: 0.07, f0: rand(90, 120), f1: rand(150, 200), dur: 0.08, type: 'sine', attack: 0.01, at: i * 0.09 });
      else {
        // timber or iron taking the strain, then a pawl clicking round
        s.noise(out, t, { vol: 0.05, freq: f === 'well' ? 420 : 330, sweep: 640, dur: 0.22, type: 'bandpass', q: 9, attack: 0.06, color: 'pink' });
        for (let i = 0; i < 4; i++) s.noise(out, t, { vol: 0.06, freq: 1400, dur: 0.012, type: 'bandpass', q: 5, color: 'pink', at: 0.1 + i * 0.05 });
      }
      return 0.3;
    case 'flyer':
      for (const at of [0, 0.17]) s.noise(out, t, { vol: 0.07, freq: 380, sweep: 900, dur: 0.16, type: 'bandpass', q: 1.2, attack: 0.07, color: 'pink', at });
      return 0.24;
    case 'champion':
      s.tone(out, t, { vol: 0.16, f0: 80, f1: 46, dur: 0.6, attack: 0.004, rev: true });
      s.noise(out, t, { vol: 0.08, freq: 200, dur: 0.18, type: 'lowpass', color: 'brown' });
      return 0.14;
  }
}

const semis = (base: number) => (n: number) => base * Math.pow(2, n / 12);

/** A valved bugle: saws whose filter blooms on each note, kept warm by a sine under them. */
function bugle(s: Synth, out: AudioNode, t: number, f: number, dur: number, vol: number) {
  const ctx = s.ctx;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.9;
  lp.frequency.setValueAtTime(f * 1.5, t);
  lp.frequency.exponentialRampToValueAtTime(f * 3.5, t + 0.05);
  lp.frequency.exponentialRampToValueAtTime(f * 2, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.035);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lp.connect(g).connect(out);
  g.connect(s.revSend);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f * 0.98, t);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
  o.connect(lp);
  o.start(t);
  o.stop(t + dur + 0.05);
  s.tone(out, t, { vol: vol * 0.5, f0: f, dur, type: 'sine', attack: 0.04 });
}

function lionCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number, p: number): number {
  const st = semis(294 * p * rand(0.98, 1.02)); // D4: a field bugle, not a herald's trumpet
  const note = (at: number, n: number, dur: number, vol = 0.07) => bugle(s, out, t + at, st(n), dur, vol);
  /** Mail and buckles shifting as a soldier turns. */
  const jingle = (at: number, vol = 0.03) => {
    for (let i = 0; i < 4; i++) s.ring(out, t + at + rand(0, 0.08), vol, rand(2000, 3400), [[1, 1, 0.05], [2.3, 0.35, 0.03]]);
    s.noise(out, t, { vol: vol * 1.5, freq: 3000, dur: 0.1, type: 'bandpass', q: 0.9, color: 'pink', at });
  };
  const stomp = (at: number, vol = 0.12) => {
    s.noise(out, t, { vol, freq: 260, dur: 0.08, type: 'lowpass', color: 'brown', at });
    s.tone(out, t, { vol: vol * 0.6, f0: 120, f1: 70, dur: 0.07, at });
  };
  const bell = (at: number, f: number, vol = 0.05) => s.ring(out, t + at, vol, f, [[1, 1, 1.2], [2.4, 0.45, 0.7], [3.9, 0.25, 0.4], [5.4, 0.12, 0.25]], true);
  const anvil = (at: number) => {
    s.noise(out, t, { vol: 0.08, freq: 1600, dur: 0.04, type: 'bandpass', q: 3, color: 'pink', at });
    s.ring(out, t + at, 0.05, rand(950, 1200), [[1, 1, 0.25], [2.76, 0.35, 0.12]]);
  };
  switch (kind) {
    case 'select': {
      jingle(0);
      const ph = [[7], [0, 7], [4, 7], [7, 12]][variant % 4];
      ph.forEach((n, i) => note(0.06 + i * 0.11, n, 0.1, 0.05));
      return 0.4;
    }
    case 'ack': {
      stomp(0);
      const ph = [
        [0, 4, 7],
        [7, 7, 12],
        [0, 7, 12],
        [4, 7, 11],
        [7, 4, 7],
      ][variant % 5];
      ph.forEach((n, i) => note(0.04 + i * 0.09, n, i === ph.length - 1 ? 0.2 : 0.08, 0.06));
      return 0.45;
    }
    case 'annoyed': {
      // a bugle running out of patience: the note sags, and a boot taps
      jingle(0);
      const ph = [[7], [7, 7], [7, 6, 5], [12, 11, 6]][variant % 4];
      ph.forEach((n, i) => note(0.06 + i * 0.16, n, i === ph.length - 1 ? 0.32 : 0.12, 0.055));
      if (variant >= 2) for (const at of [0.62, 0.76, 0.9]) stomp(at, 0.08);
      return 1;
    }
    case 'ready':
      stomp(0);
      stomp(0.18);
      [0, 4, 7, 12].forEach((n, i) => note(0.3 + i * 0.12, n, i === 3 ? 0.45 : 0.1));
      return 1.1;
    case 'workDone':
      anvil(0);
      anvil(0.16);
      if (variant) bell(0.34, st(12));
      else note(0.34, 7, 0.25, 0.05);
      return 0.8;
    case 'built':
      bell(0, st(12));
      bell(0.25, st(variant ? 16 : 19));
      note(0.5, 12, 0.4, 0.05);
      return 1.2;
    case 'attacked':
      // a hurried alarm: repeated bugle blasts over a drum
      for (let i = 0; i < 4; i++) note(i * 0.14, i % 2 ? 7 : 12 - (variant ? 1 : 0), 0.11, 0.09);
      for (let i = 0; i < 6; i++) stomp(i * 0.1, 0.1);
      return 0.9;
    case 'lowFood':
      [7, 4, variant ? 2 : 0].forEach((n, i) => note(i * 0.22, n, 0.2, 0.05));
      return 0.8;
  }
  return 0;
}

function tuskCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number, p: number): number {
  const f0 = rand(78, 98) * p;
  const grunt = (at: number, vol: number, rise: number, dur: number, vowel: 'ah' | 'oh' | 'uh' | 'oo') => s.grunt(out, t + at, vol, f0, f0 * rise, dur, vowel, true);
  const drum = (at: number, vol = 0.2, f = 60) => {
    s.tone(out, t, { vol, f0: f * 1.8, f1: f, dur: 0.4, attack: 0.003, rev: true, at });
    s.noise(out, t, { vol: vol * 0.6, freq: 240, dur: 0.14, type: 'lowpass', color: 'brown', at });
  };
  const horn = (at: number, f: number, dur: number, vol = 0.12) => {
    s.tone(out, t, { vol, f0: f * 0.92, f1: f, dur, type: 'sawtooth', attack: 0.12, rev: true, at });
    s.tone(out, t, { vol: vol * 0.6, f0: f * 1.38, f1: f * 1.5, dur, type: 'sawtooth', attack: 0.15, at });
  };
  switch (kind) {
    case 'select':
      // a questioning rumble: "hrrm?"
      [
        () => grunt(0, 0.12, 1.25, 0.32, 'uh'),
        () => grunt(0, 0.12, 1.15, 0.25, 'oo'),
        () => (drum(0, 0.1, 90), grunt(0.05, 0.11, 1.2, 0.28, 'uh')),
        () => grunt(0, 0.12, 0.85, 0.3, 'oh'),
      ][variant % 4]();
      return 0.4;
    case 'ack':
      // a barked "hrah!"
      drum(0, 0.14, 70);
      [
        () => grunt(0.02, 0.15, 0.7, 0.22, 'ah'),
        () => grunt(0.02, 0.15, 0.8, 0.18, 'oh'),
        () => (grunt(0.02, 0.13, 0.75, 0.14, 'ah'), grunt(0.2, 0.13, 0.7, 0.16, 'ah')),
        () => grunt(0.02, 0.15, 1.3, 0.2, 'ah'),
        () => (grunt(0.02, 0.12, 0.9, 0.3, 'uh'), drum(0.25, 0.1, 90)),
      ][variant % 5]();
      return 0.45;
    case 'annoyed': {
      // the rumble turns to a snort, then a bellow
      const snort = (at: number) => s.noise(out, t, { vol: 0.1, freq: 900, sweep: 300, dur: 0.2, type: 'lowpass', color: 'pink', at });
      [
        () => grunt(0, 0.15, 1.2, 0.3, 'uh'),
        () => (grunt(0, 0.14, 0.9, 0.2, 'uh'), grunt(0.28, 0.14, 0.85, 0.25, 'uh')),
        () => (snort(0), grunt(0.2, 0.15, 0.7, 0.4, 'oh')),
        () => (snort(0), grunt(0.18, 0.15, 1.4, 0.5, 'ah'), drum(0.72, 0.14, 70)),
      ][variant % 4]();
      return 1;
    }
    case 'ready':
      drum(0, 0.13);
      drum(0.2, 0.13);
      horn(0.4, 98, 0.7, 0.09);
      grunt(0.45, 0.1, 0.8, 0.4, 'ah');
      return 1.2;
    case 'workDone':
      drum(0, 0.12, 110);
      drum(0.14, 0.12, 110);
      grunt(0.3, 0.11, variant ? 0.75 : 1.15, 0.28, variant ? 'oh' : 'uh');
      return 0.7;
    case 'built':
      drum(0, 0.15, 50);
      horn(0.15, 87, 0.9, 0.08);
      return 1.1;
    case 'attacked':
      horn(0, 98, 0.45, 0.1);
      horn(0.55, variant ? 110 : 104, 0.6, 0.1);
      for (let i = 0; i < 8; i++) drum(i * 0.12, 0.07 + (i % 2) * 0.04, 55 + (i % 2) * 30);
      return 1.2;
    case 'lowFood': {
      // an empty pen: a lonely goat, then a grumble
      const g = rand(300, 360);
      s.grunt(out, t, 0.1, g, g * 0.88, 0.4, 'eh');
      grunt(0.5, 0.1, pick([0.7, 0.8]), 0.35, 'uh');
      return 0.9;
    }
  }
  return 0;
}

function wildCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number, p: number): number {
  const st = semis(587 * p * rand(0.97, 1.03)); // D5, a wooden pipe
  /** One pipe note: a breathy sine with a puff of air at its head. */
  const pipe = (at: number, n: number, dur: number, vol = 0.09) => {
    const f = st(n);
    s.tone(out, t, { vol, f0: f * 0.98, f1: f, dur, type: 'sine', attack: 0.025, rev: true, at });
    s.tone(out, t, { vol: vol * 0.18, f0: f * 2, f1: f * 2, dur: dur * 0.8, type: 'sine', attack: 0.03, at });
    s.noise(out, t, { vol: vol * 0.35, freq: f * 1.5, dur: 0.06, type: 'bandpass', q: 2, color: 'pink', at });
  };
  const rustle = (at: number, dur: number, vol = 0.05) => s.noise(out, t, { vol, freq: rand(1800, 3000), dur, type: 'bandpass', q: 0.8, attack: dur * 0.4, color: 'pink', at });
  const knock = (at: number, f = 520, vol = 0.12) => {
    s.tone(out, t, { vol, f0: f * 1.3, f1: f, dur: 0.07, type: 'sine', attack: 0.001, at });
    s.noise(out, t, { vol: vol * 0.5, freq: f * 2, dur: 0.03, type: 'bandpass', q: 3, at });
  };
  const horn = (at: number, f0: number, f1: number, dur: number, vol = 0.12) => {
    s.tone(out, t, { vol, f0, f1, dur, type: 'triangle', attack: 0.06, rev: true, at });
    s.tone(out, t, { vol: vol * 0.4, f0: f0 * 2, f1: f1 * 2, dur, type: 'sine', attack: 0.08, at });
    s.noise(out, t, { vol: vol * 0.15, freq: f0 * 4, dur, type: 'bandpass', q: 4, attack: 0.1, at });
  };
  switch (kind) {
    case 'select': {
      const phrase = [
        [0, 7],
        [0, 4],
        [7, 12],
        [5, 0],
      ][variant % 4];
      rustle(0, 0.18, 0.03);
      phrase.forEach((n, i) => pipe(0.04 + i * 0.13, n, 0.12));
      return 0.4;
    }
    case 'ack': {
      const phrase = [
        [0, 4, 7],
        [0, 5, 9],
        [2, 4, 9],
        [0, 7, 12],
        [4, 7, 11],
      ][variant % 5];
      knock(0, 480);
      phrase.forEach((n, i) => pipe(0.05 + i * 0.08, n, i === phrase.length - 1 ? 0.18 : 0.07, 0.08));
      return 0.4;
    }
    case 'annoyed': {
      // the pipe falls, and something knocks on bark, waiting
      const ph = [[0, 7], [7, 7], [7, 4, 0], [12, 7, 1]][variant % 4];
      rustle(0, 0.2, 0.03);
      ph.forEach((n, i) => pipe(0.04 + i * 0.17, n, 0.15, 0.08));
      if (variant >= 2) for (let i = 0; i < variant; i++) knock(0.6 + i * 0.13, 500, 0.1);
      return 1;
    }
    case 'ready':
      // "the wood stirs": a swell of leaves, then the horn
      rustle(0, 0.6, 0.07);
      horn(0.35, 196, variant ? 262 : 247, 0.7);
      return 1.1;
    case 'workDone':
      knock(0, 560);
      knock(0.12, 470);
      s.ring(out, t + 0.26, 0.04, st(12), [[1, 1, 0.5], [2.4, 0.3, 0.25]], true);
      if (variant) pipe(0.3, 7, 0.16, 0.05);
      return 0.7;
    case 'built':
      // timber creaking as it grows, then a bright rising chord
      s.noise(out, t, { vol: 0.07, freq: 500, dur: 0.5, type: 'bandpass', q: 9, sweep: 1100, attack: 0.15 });
      [0, 4, 7, variant ? 11 : 12].forEach((n, i) => pipe(0.45 + i * 0.07, n, 0.35 - i * 0.04, 0.06));
      return 1.1;
    case 'attacked':
      // an urgent horn, twice, over hurried knocks
      horn(0, 220, 247, 0.32, 0.14);
      horn(0.4, 220, variant ? 277 : 262, 0.5, 0.14);
      for (let i = 0; i < 6; i++) knock(i * 0.11, 300 + (i % 2) * 120, 0.1);
      return 1;
    case 'lowFood':
      [7, 4, variant ? 2 : 0].forEach((n, i) => pipe(i * 0.22, n - 5, 0.2, 0.07));
      rustle(0.5, 0.3, 0.03);
      return 0.85;
  }
  return 0;
}

function wellCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number, p: number): number {
  const st = semis(147 * p * rand(0.99, 1.01)); // D3: low enough to feel like stone
  /** A wrought's word: a hummed tone with a slow beat, like a rubbed stone bowl. */
  const hum = (at: number, n: number, dur: number, vol = 0.12, glide = 0) => {
    const f = st(n);
    s.tone(out, t, { vol, f0: f, f1: st(n + glide), dur, type: 'sine', attack: 0.05, rev: true, at });
    s.tone(out, t, { vol: vol * 0.45, f0: f * 1.003 * 2, f1: st(n + glide) * 2, dur: dur * 0.9, type: 'sine', attack: 0.06, at });
    s.tone(out, t, { vol: vol * 0.15, f0: f * 3, f1: st(n + glide) * 3, dur: dur * 0.6, type: 'triangle', attack: 0.05, at });
  };
  const knock = (at: number, vol = 0.14) => {
    s.tone(out, t, { vol, f0: 130, f1: 90, dur: 0.1, attack: 0.002, at });
    s.noise(out, t, { vol: vol * 0.6, freq: 420, dur: 0.06, type: 'bandpass', q: 1.5, color: 'brown', at });
  };
  /** Water let through a sluice. */
  const gush = (at: number, dur: number, vol = 0.07) => s.noise(out, t, { vol, freq: 700, sweep: 350, dur, type: 'bandpass', q: 2.5, attack: dur * 0.3, color: 'pink', at });
  switch (kind) {
    case 'select':
      [() => hum(0, 7, 0.32), () => (hum(0, 0, 0.16), hum(0.17, 7, 0.22)), () => hum(0, 5, 0.34, 0.12, 2), () => (hum(0, 7, 0.16), hum(0.17, 3, 0.22))][variant % 4]();
      return 0.4;
    case 'ack':
      knock(0);
      [() => hum(0.05, 7, 0.24), () => hum(0.05, 0, 0.26, 0.12, 7), () => (hum(0.05, 3, 0.12), hum(0.18, 7, 0.2)), () => hum(0.05, 12, 0.22, 0.1, -2), () => (hum(0.05, 7, 0.1), hum(0.16, 7, 0.2))][variant % 5]();
      return 0.45;
    case 'annoyed':
      // pressure rising: the hum bends upward and the stone starts to hiss
      knock(0);
      [() => hum(0.05, 7, 0.3, 0.09), () => (hum(0.05, 7, 0.18, 0.09), hum(0.27, 7, 0.22, 0.09)), () => hum(0.05, 5, 0.55, 0.09, 4), () => (hum(0.05, 7, 0.75, 0.1, 5), knock(0.5), knock(0.65))][variant % 4]();
      if (variant >= 2) s.noise(out, t, { vol: 0.03 * variant, freq: 2400, sweep: 3600, dur: 0.5, type: 'bandpass', q: 1.5, attack: 0.3, color: 'pink', at: 0.35 });
      return 1;
    case 'ready':
      // stone grinding into place, then three rising tones
      s.noise(out, t, { vol: 0.08, freq: 260, dur: 0.35, type: 'lowpass', q: 1, attack: 0.1, color: 'brown' });
      [0, 7, variant ? 10 : 12].forEach((n, i) => hum(0.35 + i * 0.18, n, i === 2 ? 0.6 : 0.2, 0.11));
      return 1.2;
    case 'workDone':
      knock(0);
      knock(0.14);
      gush(0.28, 0.35);
      if (variant) hum(0.3, 7, 0.25, 0.07);
      return 0.75;
    case 'built':
      hum(0, 0, 1.0, 0.13);
      hum(0.25, variant ? 7 : 10, 0.8, 0.08);
      gush(0.1, 0.6, 0.05);
      return 1.1;
    case 'attacked':
      // a pulsing two-tone alarm, low, over knocks
      for (let i = 0; i < 4; i++) hum(i * 0.22, i % 2 ? 6 : 7 + (variant ? 1 : 0), 0.18, 0.13);
      for (let i = 0; i < 4; i++) knock(i * 0.22, 0.1);
      return 1;
    case 'lowFood':
      hum(0, 7, 0.6, 0.11, -5);
      knock(0.65, 0.08);
      return 0.85;
  }
  return 0;
}

/** Breath through a hood: pink noise through a vowel's formants. */
function breath(s: Synth, out: AudioNode, t: number, vowel: 'ah' | 'oh' | 'oo' | 'uh', dur: number, vol: number) {
  const ctx = s.ctx;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  g.connect(s.revSend);
  const src = ctx.createBufferSource();
  src.buffer = s.pink;
  for (const [fc, a] of VOWELS[vowel]) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = fc * rand(0.95, 1.05);
    bp.Q.value = 8;
    const fg = ctx.createGain();
    fg.gain.value = a * 4;
    src.connect(bp).connect(fg).connect(g);
  }
  src.start(t, rand(0, 2), dur + 0.05);
}

function rimeCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number, p: number): number {
  const st = semis(440 * p * rand(0.99, 1.01));
  // a unit's own calls are breath and glass alone, with no alarm to carry them: lift them to the others
  const u = UNIT_KINDS.has(kind) && kind !== 'attacked' ? 1.7 : 1;
  /** Glass-thin ice, struck softly: a slow bell with almost no attack. */
  const glass = (at: number, n: number, vol = 0.05, dur = 1.2) => {
    const f = st(n);
    vol *= u;
    s.tone(out, t, { vol, f0: f, dur, type: 'sine', attack: 0.02, rev: true, at });
    s.tone(out, t, { vol: vol * 0.3, f0: f * 2.76, dur: dur * 0.5, type: 'sine', attack: 0.02, at });
  };
  const hush = (at: number, v: 'ah' | 'oh' | 'oo' | 'uh', dur: number, vol = 0.12) => breath(s, out, t + at, v, dur, vol * u);
  /** Ice settling: a narrow band that creaks downward. */
  const creak = (at: number, vol = 0.05) => s.noise(out, t, { vol: vol * u, freq: 900, sweep: 500, dur: 0.3, type: 'bandpass', q: 9, attack: 0.05, color: 'pink', at });
  switch (kind) {
    case 'select':
      [() => hush(0, 'oo', 0.45), () => (hush(0, 'ah', 0.4), glass(0.1, 7, 0.03, 0.8)), () => glass(0, 3, 0.05, 1), () => hush(0, 'oh', 0.5)][variant % 4]();
      return 0.5;
    case 'ack':
      [() => glass(0, 7, 0.05), () => (glass(0, 7, 0.04), glass(0.2, 3, 0.04)), () => hush(0, 'uh', 0.4), () => (creak(0), glass(0.1, 0, 0.04)), () => hush(0, 'oo', 0.35, 0.1)][variant % 5]();
      return 0.5;
    case 'annoyed':
      // patience: a longer breath each time, and at last the ice cracks
      [() => hush(0, 'oo', 0.5, 0.2), () => (hush(0, 'oo', 0.55, 0.2), glass(0.35, 0, 0.04, 0.8)), () => (hush(0, 'ah', 0.8, 0.19), creak(0.5)), () => (creak(0, 0.06), s.noise(out, t, { vol: 0.12, freq: 1300, dur: 0.05, type: 'bandpass', q: 1.2, color: 'pink', at: 0.3 }), hush(0.4, 'uh', 0.7, 0.2))][variant % 4]();
      return 1.1;
    case 'ready':
      // a slow breath in, then the ice answers
      hush(0, 'ah', 0.8, 0.1);
      [0, 3, variant ? 7 : 10].forEach((n, i) => glass(0.5 + i * 0.25, n, 0.045, 1.4));
      return 1.6;
    case 'workDone':
      creak(0);
      glass(0.25, variant ? 5 : 7, 0.04);
      return 0.8;
    case 'built':
      creak(0, 0.06);
      glass(0.3, 0, 0.05, 1.6);
      glass(0.3, variant ? 3 : 7, 0.035, 1.6);
      return 1.3;
    case 'attacked':
      // no alarm-blare: a cold hum swelling under two cracks of ice
      s.tone(out, t, { vol: 0.09, f0: 110, f1: 116, dur: 1.2, type: 'sine', attack: 0.3, rev: true });
      s.tone(out, t, { vol: 0.04, f0: 165, f1: 174, dur: 1.1, type: 'triangle', attack: 0.35 });
      for (const at of [0.05, variant ? 0.3 : 0.45]) s.noise(out, t, { vol: 0.12, freq: 1300, dur: 0.05, type: 'bandpass', q: 1.2, color: 'pink', at });
      return 1.2;
    case 'lowFood':
      hush(0, 'oh', 0.7, 0.1);
      glass(0.4, variant ? -2 : 0, 0.035);
      return 1;
  }
  return 0;
}

function coinCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number, p: number): number {
  const st = semis(698 * p * rand(0.98, 1.02)); // F5, a soldier's whistle
  /** A whistled note: a sine with a little scoop and breath. */
  const whistle = (at: number, n: number, dur: number, vol = 0.06, scoop = -1) => {
    s.tone(out, t, { vol, f0: st(n + scoop), f1: st(n), dur, type: 'sine', attack: 0.02, at });
    s.noise(out, t, { vol: vol * 0.25, freq: st(n), dur: dur * 0.8, type: 'bandpass', q: 4, color: 'pink', at });
  };
  /** A purse shaken: a few dull coins. */
  const purse = (at: number, n = 4, vol = 0.03) => {
    for (let i = 0; i < n; i++) s.ring(out, t + at + rand(0, 0.1), vol, rand(1200, 2200), [[1, 1, 0.06], [2.7, 0.3, 0.03]]);
  };
  const tabor = (at: number, vol = 0.12) => {
    s.tone(out, t, { vol, f0: 210, f1: 150, dur: 0.12, attack: 0.002, at });
    s.noise(out, t, { vol: vol * 0.5, freq: 1200, dur: 0.06, type: 'bandpass', q: 1, color: 'pink', at });
  };
  const f0 = rand(110, 140) * p;
  const bark = (at: number, vol: number, rise: number, dur: number, v: 'ah' | 'oh' | 'uh' | 'eh') => s.grunt(out, t + at, vol, f0, f0 * rise, dur, v);
  switch (kind) {
    case 'select':
      [() => (purse(0), bark(0.05, 0.09, 1.2, 0.22, 'uh')), () => bark(0, 0.1, 1.25, 0.25, 'eh'), () => (purse(0, 3), whistle(0.08, 0, 0.18)), () => bark(0, 0.09, 0.9, 0.22, 'oh')][variant % 4]();
      return 0.4;
    case 'ack':
      // "hah!" or a two-note whistle: half now, half after
      [() => bark(0, 0.11, 0.75, 0.18, 'ah'), () => (whistle(0, 0, 0.1), whistle(0.12, 5, 0.16)), () => (tabor(0), bark(0.04, 0.1, 0.8, 0.16, 'ah')), () => (whistle(0, 7, 0.1), whistle(0.12, 0, 0.18)), () => (purse(0, 3), bark(0.06, 0.1, 0.7, 0.18, 'oh'))][variant % 5]();
      return 0.45;
    case 'annoyed':
      // "Boss?", then the purse comes out and the clicks are counted
      [
        () => bark(0, 0.1, 1.3, 0.24, 'eh'),
        () => (purse(0, 3), bark(0.1, 0.1, 0.8, 0.2, 'ah')),
        () => ([0, 0.12, 0.24].forEach((at, i) => s.ring(out, t + at, 0.04, 1500 + i * 120, [[1, 1, 0.07], [2.7, 0.3, 0.03]])), bark(0.42, 0.1, 0.75, 0.2, 'uh')),
        () => (whistle(0, 7, 0.14), whistle(0.16, 0, 0.26, 0.06, 2), purse(0.4, 6, 0.035), bark(0.55, 0.11, 0.7, 0.3, 'oh')),
      ][variant % 4]();
      return 1;
    case 'ready':
      for (let i = 0; i < 3; i++) tabor(i * 0.12, 0.1);
      [0, 4, 7, variant ? 5 : 12].forEach((n, i) => whistle(0.4 + i * 0.12, n, i === 3 ? 0.35 : 0.1));
      return 1.1;
    case 'workDone':
      // counting it out
      for (let i = 0; i < 3; i++) s.ring(out, t + i * 0.13, 0.04, 1500 + i * 120, [[1, 1, 0.07], [2.7, 0.3, 0.03]]);
      if (variant) bark(0.42, 0.08, 0.85, 0.18, 'uh');
      return 0.7;
    case 'built':
      tabor(0);
      tabor(0.15);
      purse(0.3, 5);
      whistle(0.35, variant ? 7 : 12, 0.3, 0.05);
      return 1;
    case 'attacked':
      // a hurried trill, the tabor beating to arms
      for (let i = 0; i < 6; i++) whistle(i * 0.08, i % 2 ? 2 : 0, 0.07, 0.06, 0);
      for (let i = 0; i < 6; i++) tabor(i * 0.11, 0.1);
      bark(0.6, 0.11, variant ? 0.7 : 1.1, 0.2, 'ah');
      return 0.95;
    case 'lowFood':
      // the purse comes up light
      s.ring(out, t, 0.04, 1300, [[1, 1, 0.12], [2.7, 0.3, 0.05]]);
      bark(0.2, 0.09, 0.7, 0.35, 'uh');
      return 0.7;
  }
  return 0;
}
