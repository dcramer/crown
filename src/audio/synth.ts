/** Low-level WebAudio building blocks shared by the effects, the score and the ambience. */

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Formant centres (Hz) and relative gains for a handful of sung / shouted vowels. */
export const VOWELS = {
  ah: [
    [730, 1],
    [1090, 0.5],
    [2440, 0.18],
  ],
  oh: [
    [570, 1],
    [840, 0.45],
    [2410, 0.12],
  ],
  uh: [
    [520, 1],
    [1190, 0.4],
    [2390, 0.12],
  ],
  eh: [
    [530, 1],
    [1840, 0.4],
    [2480, 0.15],
  ],
  oo: [
    [300, 1],
    [870, 0.3],
    [2240, 0.08],
  ],
} as const;
export type Vowel = keyof typeof VOWELS;

export interface NoiseOpts {
  vol: number;
  freq: number;
  dur: number;
  type?: BiquadFilterType;
  q?: number;
  /** Filter frequency at the end of the hit. */
  sweep?: number;
  attack?: number;
  /** 'pink' (the default: air, fire, impacts), 'white' (hiss, only for a bright edge), 'brown' (rumble). */
  color?: 'white' | 'pink' | 'brown';
  rev?: boolean;
  /** Seconds after the call's start time. */
  at?: number;
}

export interface ToneOpts {
  vol: number;
  f0: number;
  f1?: number;
  dur: number;
  type?: OscillatorType;
  attack?: number;
  rev?: boolean;
  at?: number;
}

export class Synth {
  readonly white: AudioBuffer;
  readonly pink: AudioBuffer;
  readonly brown: AudioBuffer;

  constructor(
    readonly ctx: BaseAudioContext,
    /** Send into the shared hall reverb. */
    readonly revSend: AudioNode,
  ) {
    const len = ctx.sampleRate * 3;
    this.white = ctx.createBuffer(1, len, ctx.sampleRate);
    this.pink = ctx.createBuffer(1, len, ctx.sampleRate);
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = this.white.getChannelData(0),
      p = this.pink.getChannelData(0),
      br = this.brown.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0,
      last = 0;
    for (let i = 0; i < len; i++) {
      const x = Math.random() * 2 - 1;
      w[i] = x;
      // Paul Kellet's pink filter
      b0 = 0.99886 * b0 + x * 0.0555179;
      b1 = 0.99332 * b1 + x * 0.0750759;
      b2 = 0.969 * b2 + x * 0.153852;
      b3 = 0.8665 * b3 + x * 0.3104856;
      b4 = 0.55 * b4 + x * 0.5329522;
      b5 = -0.7616 * b5 - x * 0.016898;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
      b6 = x * 0.115926;
      last = (last + 0.02 * x) / 1.02;
      br[i] = last * 3.5;
    }
  }

  buf(color: 'white' | 'pink' | 'brown' = 'pink') {
    return color === 'pink' ? this.pink : color === 'brown' ? this.brown : this.white;
  }

  /** A filtered noise burst with an exponential tail. */
  noise(out: AudioNode, t0: number, o: NoiseOpts) {
    const ctx = this.ctx;
    const t = t0 + (o.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.buf(o.color);
    src.playbackRate.value = rand(0.85, 1.15);
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.frequency.setValueAtTime(o.freq, t);
    if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t + o.dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    const a = o.attack ?? 0.002;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.dur);
    src.connect(f).connect(g).connect(out);
    if (o.rev) g.connect(this.revSend);
    src.start(t, rand(0, 2.5), a + o.dur + 0.05);
  }

  /** An oscillator with a pitch glide and a percussive envelope. */
  tone(out: AudioNode, t0: number, o: ToneOpts) {
    const ctx = this.ctx;
    const t = t0 + (o.at ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + o.dur);
    const g = ctx.createGain();
    const a = o.attack ?? 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    if (osc.type === 'sawtooth' || osc.type === 'square') {
      // raw saws and squares buzz: keep their lower harmonics only
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.min(3200, Math.max(o.f0, o.f1 ?? 0) * 5);
      lp.Q.value = 0.5;
      osc.connect(lp).connect(g);
    } else osc.connect(g);
    g.connect(out);
    if (o.rev) g.connect(this.revSend);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  /**
   * A struck metal object: inharmonic partials, each with its own decay. `partials` are
   * [frequency ratio, relative level, decay seconds].
   */
  ring(out: AudioNode, t: number, vol: number, f: number, partials: readonly (readonly [number, number, number])[], rev = false) {
    for (const [r, a, d] of partials) this.tone(out, t, { vol: vol * a, f0: f * r, f1: f * r * 0.997, dur: d, type: 'sine', attack: 0.001, rev });
  }

  /** A shouted or grunted vowel: a sawtooth glottis through formant filters. */
  grunt(out: AudioNode, t: number, vol: number, f0: number, f1: number, dur: number, vowel: Vowel, rev = false) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.linearRampToValueAtTime(f0 * 1.06, t + dur * 0.2);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [fc, a] of VOWELS[vowel]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fc * rand(0.94, 1.06);
      bp.Q.value = 6;
      const fg = ctx.createGain();
      fg.gain.value = a * 2.2;
      osc.connect(bp).connect(fg).connect(g);
    }
    g.connect(out);
    if (rev) g.connect(this.revSend);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}
