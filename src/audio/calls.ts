import { rand, type Synth } from './synth';

/**
 * Wordless unit calls for a faction with no recorded voice pack (the Thornwild): wooden pipes,
 * knocks, leaf rustles and a carved horn. Each kind has a few phrasings; `variant` picks one.
 * Returns the call's length in seconds (for ducking and voice priority).
 */
export const CALL_VARIANTS: Record<string, number> = { select: 4, ack: 5, ready: 2, workDone: 2, built: 2, attacked: 2, lowFood: 2 };

export function wordlessCall(s: Synth, out: AudioNode, t: number, kind: string, variant: number): number {
  const base = 784 * rand(0.97, 1.03); // G5, a wooden pipe
  const st = (n: number) => base * Math.pow(2, n / 12);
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
