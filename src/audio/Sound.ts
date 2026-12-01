import type * as THREE from 'three';
import { onSettings, settings } from '../core/settings';

export type SoundName =
  | 'clang'
  | 'chop'
  | 'thud'
  | 'bow'
  | 'thunk'
  | 'throw'
  | 'catapult'
  | 'boom'
  | 'cannon'
  | 'fire'
  | 'zap'
  | 'spell'
  | 'ice'
  | 'buzz'
  | 'poly'
  | 'baa'
  | 'death'
  | 'growl'
  | 'crash'
  | 'collapse'
  | 'hammer'
  | 'click'
  | 'ack'
  | 'ready'
  | 'place'
  | 'error'
  | 'horn'
  | 'coin'
  | 'victory'
  | 'defeat'
  | 'uiHover'
  | 'uiSelect'
  | 'uiBack'
  | 'parchment'
  | 'bird'
  | 'thunder';

/** Procedural WebAudio effects plus a generative medieval score. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  /** Taps the final mix (used for level meters / diagnostics). */
  analyser: AnalyserNode | null = null;
  private sfx!: GainNode;
  private musicBus!: GainNode;
  private reverb!: ConvolverNode;
  private noise!: AudioBuffer;
  private last = new Map<string, number>();
  muted = false;
  musicOn = true;
  private voiceBus!: GainNode;
  private voices: Record<string, Record<string, AudioBuffer[]>> = {};
  private voiceSrc: AudioBufferSourceNode | null = null;
  voicesLoaded = 0;
  listener = { x: 0, z: 0, zoom: 60 };
  private nextBeat = 0;
  private beat = 0;
  private chordIdx = 0;
  private melodyNote = 7;

  init() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(comp).connect(ctx.destination);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    comp.connect(this.analyser);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);
    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 1.1;
    this.voiceBus.connect(this.master);
    void this.loadVoices();
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.22;
    this.musicBus.connect(this.master);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const irLen = ctx.sampleRate * 2.2;
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < irLen; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.reverb.connect(wet).connect(this.master);
    // birdsong-ish wind bed
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 500;
    const wg = ctx.createGain();
    wg.gain.value = 0.03;
    wind.connect(wf).connect(wg).connect(this.master);
    wind.start();
    this.nextBeat = ctx.currentTime + 0.5;
    setInterval(() => {
      this.scheduleMusic();
      // the odd bird in the woods, now and then
      if (Math.random() < 0.012) this.play('bird');
    }, 120);
    this.applySettings();
    onSettings(() => this.applySettings());
  }

  /** Bus levels from the player's settings (and the mute / music toggles). */
  applySettings() {
    if (!this.ctx) return;
    this.master.gain.value = this.muted ? 0 : 0.75 * settings.master;
    this.sfx.gain.value = settings.sfx;
    this.voiceBus.gain.value = 1.1 * settings.voices;
    this.musicBus.gain.value = this.musicOn ? 0.36 * settings.music : 0;
  }

  private async loadVoices() {
    const base = `${import.meta.env.BASE_URL}voices/`;
    try {
      const manifest = (await (await fetch(base + 'manifest.json')).json()) as Record<string, Record<string, { file: string }[]>>;
      const jobs: Promise<void>[] = [];
      for (const [fac, kinds] of Object.entries(manifest)) {
        this.voices[fac] = {};
        for (const [kind, list] of Object.entries(kinds)) {
          const arr: AudioBuffer[] = [];
          this.voices[fac][kind] = arr;
          list.forEach((v, i) =>
            jobs.push(
              fetch(base + v.file)
                .then((r) => r.arrayBuffer())
                .then((b) => this.ctx!.decodeAudioData(b))
                .then((buf) => {
                  arr[i] = buf;
                  this.voicesLoaded++;
                }),
            ),
          );
        }
      }
      await Promise.all(jobs);
    } catch {
      // voices are optional; the game falls back to speech synthesis
    }
  }

  /** Play a recorded voice line. Returns false if it is not available. */
  voice(faction: string, kind: string, index?: number): boolean {
    const ctx = this.ctx;
    const list = this.voices[faction]?.[kind];
    if (!ctx || !list?.length) return false;
    if (this.muted) return true;
    const buf = list[index ?? Math.floor(Math.random() * list.length)] ?? list[0];
    if (!buf) return false;
    try {
      this.voiceSrc?.stop();
    } catch {
      /* already stopped */
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.voiceBus);
    src.start();
    this.voiceSrc = src;
    return true;
  }

  /** RMS level of the current output (0..1). */
  level(): number {
    if (!this.analyser) return 0;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let s = 0;
    for (const v of buf) s += v * v;
    return Math.sqrt(s / buf.length);
  }

  get state() {
    return this.ctx?.state ?? 'none';
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applySettings();
    return this.muted;
  }
  toggleMusic() {
    this.musicOn = !this.musicOn;
    this.applySettings();
    return this.musicOn;
  }

  private gainFor(pos?: THREE.Vector3) {
    if (!pos) return 1;
    const d = Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z);
    const r = this.listener.zoom * 0.8 + 12;
    if (d > r * 1.5) return 0;
    return Math.max(0, 1 - d / (r * 1.5)) * Math.min(1.3, 55 / Math.max(30, this.listener.zoom));
  }

  play(name: SoundName, pos?: THREE.Vector3) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const vol = this.gainFor(pos);
    if (vol < 0.03) return;
    const now = ctx.currentTime;
    const gap = name === 'clang' || name === 'chop' || name === 'bow' || name === 'thunk' ? 0.06 : 0.035;
    if (now - (this.last.get(name) ?? -1) < gap) return;
    this.last.set(name, now);
    const out = ctx.createStereoPanner();
    out.pan.value = pos ? Math.max(-1, Math.min(1, (pos.x - this.listener.x) / (this.listener.zoom + 10))) * 0.7 : 0;
    out.connect(this.sfx);
    const N = (v: number, f: number, dur: number, type: BiquadFilterType, q = 1, rev = false, sweep?: number) => this.noiseHit(out, now, vol * v, f, dur, type, q, rev, sweep);
    const T = (v: number, f0: number, f1: number, dur: number, type: OscillatorType, rev = false, at = 0) => this.tone(out, now + at, vol * v, f0, f1, dur, type, rev);
    switch (name) {
      case 'clang':
        N(0.25, 3200, 0.12, 'bandpass', 4);
        T(0.12, 1900 + Math.random() * 400, 1700, 0.25, 'triangle', true);
        T(0.06, 2900 + Math.random() * 500, 2600, 0.2, 'sine');
        break;
      case 'chop':
        N(0.45, 700, 0.09, 'bandpass', 2);
        T(0.2, 180, 120, 0.08, 'triangle');
        break;
      case 'thud':
        N(0.35, 400, 0.15, 'lowpass', 1);
        T(0.2, 110, 70, 0.12, 'sine');
        break;
      case 'bow':
        T(0.12, 260, 180, 0.12, 'triangle');
        N(0.15, 2500, 0.18, 'bandpass', 2, false, 900);
        break;
      case 'thunk':
        N(0.2, 900, 0.06, 'bandpass', 3);
        break;
      case 'throw':
        N(0.2, 1400, 0.22, 'bandpass', 2, false, 500);
        break;
      case 'catapult':
        T(0.3, 90, 60, 0.3, 'square');
        N(0.35, 500, 0.4, 'lowpass', 1);
        break;
      case 'boom':
        N(0.9, 420, 0.9, 'lowpass', 0.7, true);
        T(0.6, 70, 28, 0.6, 'sine');
        break;
      case 'cannon':
        N(0.8, 600, 0.5, 'lowpass', 0.8, true);
        T(0.6, 100, 35, 0.4, 'sine');
        break;
      case 'fire':
        N(0.45, 1200, 0.6, 'bandpass', 0.6, true, 300);
        break;
      case 'zap':
        T(0.15, 1400, 300, 0.25, 'sawtooth');
        break;
      case 'spell':
        [523, 784, 1046].forEach((f, i) => T(0.1, f, f * 1.01, 0.5, 'sine', true, i * 0.05));
        break;
      case 'ice':
        for (let i = 0; i < 5; i++) T(0.08, 2400 + Math.random() * 1500, 1800, 0.3, 'triangle', true, i * 0.08);
        break;
      case 'buzz':
        T(0.12, 180, 160, 1.0, 'sawtooth');
        T(0.08, 190, 175, 1.0, 'sawtooth');
        break;
      case 'poly':
        T(0.15, 300, 1200, 0.4, 'sine', true);
        break;
      case 'baa':
        T(0.25, 480, 420, 0.45, 'sawtooth');
        break;
      case 'death':
        T(0.2, 300, 120, 0.35, 'sawtooth');
        break;
      case 'growl':
        T(0.25, 130, 70, 0.45, 'sawtooth');
        N(0.15, 300, 0.4, 'lowpass', 1);
        break;
      case 'crash':
        N(0.6, 700, 0.8, 'lowpass', 0.8, true);
        break;
      case 'collapse':
        N(1.0, 300, 1.8, 'lowpass', 0.6, true);
        T(0.7, 55, 22, 1.5, 'sine');
        break;
      case 'hammer':
        N(0.3, 2200, 0.08, 'bandpass', 5);
        T(0.1, 1500, 1400, 0.1, 'triangle');
        break;
      case 'click':
        T(0.1, 900, 700, 0.05, 'triangle');
        break;
      case 'uiHover':
        // a soft wooden tick as the pointer passes over a control
        T(0.035, 1500, 1300, 0.03, 'sine');
        N(0.03, 3000, 0.02, 'bandpass', 3);
        break;
      case 'uiSelect':
        T(0.08, 523, 523, 0.14, 'triangle', true);
        T(0.07, 784, 784, 0.2, 'triangle', true, 0.06);
        N(0.05, 2200, 0.04, 'bandpass', 2);
        break;
      case 'uiBack':
        T(0.08, 620, 392, 0.14, 'triangle', true);
        break;
      case 'parchment':
        // a sheet unrolled across the table
        N(0.14, 2600, 0.4, 'bandpass', 1.2, false, 700);
        N(0.06, 500, 0.3, 'lowpass', 1);
        break;
      case 'thunder':
        // a long rumble with a crack at its head
        N(0.5, 1800, 0.12, 'bandpass', 1, true);
        N(0.8, 220, 2.6, 'lowpass', 0.6, true);
        T(0.25, 55, 30, 2.2, 'sine', true);
        break;
      case 'bird': {
        const f = 2600 + Math.random() * 1400;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) T(0.018, f, f * (1.15 + Math.random() * 0.2), 0.07, 'sine', true, i * 0.11);
        break;
      }
      case 'ack':
        T(0.07, 660, 660, 0.08, 'triangle');
        T(0.07, 880, 880, 0.1, 'triangle', false, 0.07);
        break;
      case 'ready':
        [392, 523, 659].forEach((f, i) => T(0.12, f, f, 0.35, 'triangle', true, i * 0.1));
        break;
      case 'place':
        N(0.4, 300, 0.3, 'lowpass', 0.8, true);
        break;
      case 'error':
        T(0.12, 200, 160, 0.2, 'square');
        break;
      case 'horn':
        T(0.22, 196, 200, 0.9, 'sawtooth', true);
        T(0.18, 294, 300, 0.9, 'sawtooth', true);
        break;
      case 'coin':
        T(0.06, 1800, 1800, 0.08, 'triangle');
        T(0.06, 2400, 2400, 0.12, 'triangle', false, 0.06);
        break;
      case 'victory':
        [392, 494, 587, 784].forEach((f, i) => T(0.2, f, f, 0.9, 'sawtooth', true, i * 0.22));
        break;
      case 'defeat':
        [392, 349, 311, 262].forEach((f, i) => T(0.2, f, f, 1.0, 'sawtooth', true, i * 0.35));
        break;
    }
  }

  private noiseHit(out: AudioNode, t: number, vol: number, freq: number, dur: number, type: BiquadFilterType, q: number, rev: boolean, sweep?: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(out);
    if (rev) g.connect(this.reverb);
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  private tone(out: AudioNode, t: number, vol: number, f0: number, f1: number, dur: number, type: OscillatorType, rev: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    if (rev) g.connect(this.reverb);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // --- music ---------------------------------------------------------------

  private scheduleMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.musicOn) {
      if (ctx) this.nextBeat = ctx.currentTime + 0.2;
      return;
    }
    const spb = 60 / 76;
    // D dorian
    const scale = [0, 2, 3, 5, 7, 9, 10];
    const base = 146.83; // D3
    const note = (deg: number, oct = 0) => base * Math.pow(2, (scale[((deg % 7) + 7) % 7] + 12 * (Math.floor(deg / 7) + oct)) / 12);
    const chords = [0, 0, 3, 4, 0, 6, 3, 4];
    while (this.nextBeat < ctx.currentTime + 0.6) {
      const t = this.nextBeat;
      const bar = Math.floor(this.beat / 4);
      const b = this.beat % 4;
      const root = chords[bar % chords.length];
      if (b === 0) {
        this.chordIdx = root;
        // drone
        for (const deg of [root - 7, root - 3]) this.pad(t, note(deg), spb * 4);
        this.drum(t, 0.5);
      }
      if (b === 2) this.drum(t, 0.3);
      // lute arpeggio
      for (let s = 0; s < 2; s++) {
        const deg = root + [0, 2, 4, 7][(b * 2 + s) % 4];
        this.pluck(t + s * spb * 0.5, note(deg), 0.09);
      }
      // flute phrase every other 4 bars
      if (bar % 8 >= 4 && Math.random() < 0.7) {
        this.melodyNote = Math.max(4, Math.min(14, this.melodyNote + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        this.flute(t, note(this.melodyNote, 1), spb * (Math.random() < 0.3 ? 2 : 1));
      }
      this.beat++;
      this.nextBeat += spb;
    }
  }

  private pad(t: number, f: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(this.musicBus);
    g.connect(this.reverb);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  private pluck(t: number, f: number, v: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f * 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g).connect(this.musicBus);
    g.connect(this.reverb);
    o.start(t);
    o.stop(t + 0.7);
  }

  private flute(t: number, f: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * 2;
    const vib = ctx.createOscillator();
    vib.frequency.value = 5;
    const vg = ctx.createGain();
    vg.gain.value = 4;
    vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.08);
    g.gain.setValueAtTime(0.07, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.musicBus);
    g.connect(this.reverb);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.05);
    vib.stop(t + dur + 0.05);
  }

  private drum(t: number, v: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(v * 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.4);
  }
}
