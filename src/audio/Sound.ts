import type * as THREE from 'three';

export type SoundName =
  | 'rifle'
  | 'mg'
  | 'cannon'
  | 'heavyCannon'
  | 'rocket'
  | 'laser'
  | 'charge'
  | 'impact'
  | 'explosion'
  | 'bigExplosion'
  | 'death'
  | 'click'
  | 'ready'
  | 'place'
  | 'error'
  | 'alert'
  | 'ack';

/** Procedural WebAudio sound effects; no asset files needed. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private reverb!: ConvolverNode;
  private noise!: AudioBuffer;
  private last = new Map<string, number>();
  muted = false;
  listener = { x: 0, z: 0, zoom: 60 };

  init() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    const irLen = ctx.sampleRate * 1.8;
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < irLen; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(this.master);

    // ambient wind bed
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 380;
    const wg = ctx.createGain();
    wg.gain.value = 0.045;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 180;
    lfo.connect(lfoG).connect(wf.frequency);
    wind.connect(wf).connect(wg).connect(this.master);
    wind.start();
    lfo.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  private gainFor(pos?: THREE.Vector3) {
    if (!pos) return 1;
    const d = Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z);
    const r = this.listener.zoom * 0.9 + 20;
    if (d > r * 1.6) return 0;
    return Math.max(0, 1 - d / (r * 1.6)) * (60 / Math.max(40, this.listener.zoom));
  }

  play(name: SoundName, pos?: THREE.Vector3) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const vol = this.gainFor(pos);
    if (vol < 0.03) return;
    const now = ctx.currentTime;
    const minGap = name === 'mg' || name === 'rifle' ? 0.045 : name === 'impact' ? 0.05 : 0.03;
    if (now - (this.last.get(name) ?? -1) < minGap) return;
    this.last.set(name, now);
    const pan = pos ? Math.max(-1, Math.min(1, (pos.x - this.listener.x) / (this.listener.zoom + 10))) : 0;
    const out = ctx.createStereoPanner();
    out.pan.value = pan * 0.7;
    out.connect(this.sfx);

    switch (name) {
      case 'rifle':
        this.noiseHit(out, now, vol * 0.25, 2400, 0.06, 'bandpass', 1.2);
        break;
      case 'mg':
        this.noiseHit(out, now, vol * 0.3, 1600, 0.07, 'bandpass', 0.9);
        this.tone(out, now, vol * 0.1, 140, 60, 0.05, 'square');
        break;
      case 'cannon':
        this.noiseHit(out, now, vol * 0.7, 900, 0.35, 'lowpass', 0.7, true);
        this.tone(out, now, vol * 0.6, 120, 40, 0.3, 'sine');
        break;
      case 'heavyCannon':
        this.noiseHit(out, now, vol * 0.85, 700, 0.5, 'lowpass', 0.7, true);
        this.tone(out, now, vol * 0.8, 90, 30, 0.45, 'sine');
        break;
      case 'rocket':
        this.noiseHit(out, now, vol * 0.4, 3000, 0.5, 'bandpass', 0.5, false, 600);
        break;
      case 'laser':
        this.tone(out, now, vol * 0.35, 1800, 120, 0.45, 'sawtooth', true);
        this.tone(out, now, vol * 0.35, 900, 60, 0.5, 'square', true);
        this.noiseHit(out, now, vol * 0.4, 4000, 0.3, 'highpass', 0.5, true);
        break;
      case 'charge':
        this.tone(out, now, vol * 0.2, 200, 1400, 0.7, 'sawtooth');
        break;
      case 'impact':
        this.noiseHit(out, now, vol * 0.5, 600, 0.45, 'lowpass', 0.8, true);
        this.tone(out, now, vol * 0.45, 80, 35, 0.35, 'sine');
        break;
      case 'explosion':
        this.noiseHit(out, now, vol * 0.9, 500, 1.1, 'lowpass', 0.6, true);
        this.tone(out, now, vol * 0.7, 70, 25, 0.8, 'sine');
        break;
      case 'bigExplosion':
        this.noiseHit(out, now, vol * 1.1, 380, 2.0, 'lowpass', 0.5, true);
        this.tone(out, now, vol * 0.9, 55, 18, 1.4, 'sine');
        break;
      case 'death':
        this.tone(out, now, vol * 0.12, 300, 140, 0.25, 'triangle');
        break;
      case 'click':
        this.tone(out, now, 0.12, 1800, 1200, 0.04, 'square');
        break;
      case 'ack':
        this.tone(out, now, 0.08, 900, 1300, 0.06, 'sine');
        this.tone(out, now + 0.06, 0.08, 1300, 1300, 0.05, 'sine');
        break;
      case 'ready':
        [660, 880, 1320].forEach((f, i) => this.tone(out, now + i * 0.09, 0.12, f, f, 0.14, 'triangle'));
        break;
      case 'place':
        this.noiseHit(out, now, 0.4, 300, 0.4, 'lowpass', 0.8, true);
        this.tone(out, now, 0.3, 90, 40, 0.3, 'sine');
        break;
      case 'error':
        this.tone(out, now, 0.12, 220, 180, 0.18, 'square');
        break;
      case 'alert':
        [880, 660, 880, 660].forEach((f, i) => this.tone(out, now + i * 0.13, 0.08, f, f, 0.11, 'square'));
        break;
    }
  }

  private noiseHit(
    out: AudioNode,
    t: number,
    vol: number,
    freq: number,
    dur: number,
    type: BiquadFilterType,
    q: number,
    rev = false,
    sweepTo?: number,
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(out);
    if (rev) g.connect(this.reverb);
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  private tone(out: AudioNode, t: number, vol: number, f0: number, f1: number, dur: number, type: OscillatorType, rev = false) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    if (rev) g.connect(this.reverb);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
