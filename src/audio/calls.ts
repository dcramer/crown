import { pick, rand, type Synth } from './synth';

/**
 * Wordless unit calls, used in place of recorded voice lines (never speech synthesis):
 *  - Lionguard: a bugle, a jingle of mail, a bell and an anvil;
 *  - Tuskborn: grunts and bellows, hide drums and a low war horn (and a goat for the pens);
 *  - Thornwild: wooden pipes, knocks, leaf rustles and a carved horn.
 * Each kind has a few phrasings; `variant` picks one. Returns the call's length in seconds (for
 * ducking and voice priority).
 */
export const CALL_VARIANTS: Record<string, number> = { select: 4, ack: 5, ready: 2, workDone: 2, built: 2, attacked: 2, lowFood: 2 };

export function wordlessCall(s: Synth, out: AudioNode, t: number, faction: string, kind: string, variant: number): number {
  if (faction === 'horn') return tuskCall(s, out, t, kind, variant);
  if (faction === 'wild') return wildCall(s, out, t, kind, variant);
  return lionCall(s, out, t, kind, variant);
}

const semis = (base: number) => (n: number) => base * Math.pow(2, n / 12);

/** A valved bugle: bright saws whose filter blooms on each note. */
function bugle(s: Synth, out: AudioNode, t: number, f: number, dur: number, vol: number) {
  const ctx = s.ctx;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.5;
  lp.frequency.setValueAtTime(f * 1.5, t);
  lp.frequency.exponentialRampToValueAtTime(f * 6, t + 0.04);
  lp.frequency.exponentialRampToValueAtTime(f * 3, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.025);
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
}

function lionCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number): number {
  const st = semis(392 * rand(0.98, 1.02)); // G4
  const note = (at: number, n: number, dur: number, vol = 0.07) => bugle(s, out, t + at, st(n), dur, vol);
  /** Mail and buckles shifting as a soldier turns. */
  const jingle = (at: number, vol = 0.03) => {
    for (let i = 0; i < 4; i++) s.ring(out, t + at + rand(0, 0.08), vol, rand(3200, 6000), [[1, 1, 0.05], [2.3, 0.4, 0.03]]);
    s.noise(out, t, { vol: vol * 1.5, freq: 6000, dur: 0.1, type: 'highpass', q: 0.7, at });
  };
  const stomp = (at: number, vol = 0.12) => {
    s.noise(out, t, { vol, freq: 260, dur: 0.08, type: 'lowpass', color: 'brown', at });
    s.tone(out, t, { vol: vol * 0.6, f0: 120, f1: 70, dur: 0.07, at });
  };
  const bell = (at: number, f: number, vol = 0.05) => s.ring(out, t + at, vol, f, [[1, 1, 1.2], [2.4, 0.45, 0.7], [3.9, 0.25, 0.4], [5.4, 0.12, 0.25]], true);
  const anvil = (at: number) => {
    s.noise(out, t, { vol: 0.08, freq: 2400, dur: 0.04, type: 'bandpass', q: 4, at });
    s.ring(out, t + at, 0.05, rand(1300, 1600), [[1, 1, 0.25], [2.76, 0.4, 0.12]]);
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

function tuskCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number): number {
  const f0 = rand(78, 98);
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
      const g = rand(420, 520);
      s.tone(out, t, { vol: 0.08, f0: g, f1: g * 0.9, dur: 0.4, type: 'sawtooth', attack: 0.03 });
      grunt(0.5, 0.1, pick([0.7, 0.8]), 0.35, 'uh');
      return 0.9;
    }
  }
  return 0;
}

function wildCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number): number {
  const st = semis(784 * rand(0.97, 1.03)); // G5, a wooden pipe
  /** One pipe note: a breathy sine with a puff of air at its head. */
  const pipe = (at: number, n: number, dur: number, vol = 0.09) => {
    const f = st(n);
    s.tone(out, t, { vol, f0: f * 0.98, f1: f, dur, type: 'sine', attack: 0.025, rev: true, at });
    s.tone(out, t, { vol: vol * 0.18, f0: f * 2, f1: f * 2, dur: dur * 0.8, type: 'sine', attack: 0.03, at });
    s.noise(out, t, { vol: vol * 0.35, freq: f * 1.5, dur: 0.06, type: 'bandpass', q: 2, at });
  };
  const rustle = (at: number, dur: number, vol = 0.05) => s.noise(out, t, { vol, freq: rand(3500, 5500), dur, type: 'bandpass', q: 0.8, attack: dur * 0.4, color: 'pink', at });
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
