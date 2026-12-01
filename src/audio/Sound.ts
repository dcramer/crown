import type * as THREE from 'three';
import type { Game } from '../core/Game';
import { onSettings, settings } from '../core/settings';
import { Ambience } from './ambience';
import { CALL_VARIANTS, wordlessCall } from './calls';
import { Score } from './music';
import { emptyScene, readScene, type AudioScene } from './scene';
import { pick, rand, Synth } from './synth';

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

/**
 * How often each battlefield sound may fire (per second, with a burst allowance). Two hundred
 * soldiers trading blows would otherwise stack hundreds of identical hits; past the limit the
 * crowd-of-battle bed carries the din.
 */
const RATE: Partial<Record<SoundName, [perSec: number, burst: number]>> = {
  clang: [14, 4],
  chop: [8, 3],
  thud: [8, 3],
  bow: [10, 4],
  thunk: [10, 4],
  throw: [6, 3],
  fire: [6, 2],
  death: [5, 2],
  growl: [5, 2],
  boom: [7, 3],
  cannon: [5, 2],
  catapult: [4, 2],
  zap: [6, 2],
  hammer: [6, 2],
  crash: [3, 2],
  collapse: [2, 2],
  baa: [2, 1],
};
/** Melee and missile sounds that thin out as the battle bed swells. */
const CROWD = new Set<SoundName>(['clang', 'chop', 'thud', 'bow', 'thunk', 'throw', 'death', 'growl']);

/**
 * Play the recorded packs in public/voices/. Off while the clips say the old lines (the script in
 * VOICE, src/core/defs.ts, was rewritten): every faction uses its wordless calls until they are
 * re-recorded. Flip back on once the new clips are in the manifest.
 */
const RECORDED_VOICES = false;

/** Voice kinds, most important first: a higher one may cut a lower one off. */
const VOICE_PRIORITY: Record<string, number> = { attacked: 5, lowFood: 4, ready: 3, built: 3, ack: 2, workDone: 1, select: 1 };
/** Minimum seconds between two lines of the same kind. */
const VOICE_GAP: Record<string, number> = { select: 0.3, ack: 0.3, workDone: 2.5, built: 1.5, ready: 1.5 };

/** Procedural WebAudio effects, a battle-aware score, place ambience and the faction voices. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private limiter!: DynamicsCompressorNode;
  /** Taps the final mix (used for level meters / diagnostics). */
  analyser: AnalyserNode | null = null;
  private sfx!: GainNode;
  private musicBus!: GainNode;
  private reverb!: ConvolverNode;
  private revSend!: GainNode;
  private synth!: Synth;
  private score!: Score;
  private amb!: Ambience;
  private scene: AudioScene = emptyScene();
  private sceneT = 0;
  private bucket = new Map<SoundName, { tok: number; t: number }>();
  private density = new Map<SoundName, number>();
  private lastVariant = new Map<SoundName, number>();
  private last = new Map<string, number>();
  muted = false;
  musicOn = true;
  private voiceBus!: GainNode;
  private voices: Record<string, Record<string, AudioBuffer[]>> = {};
  private voiceSrc: AudioBufferSourceNode | null = null;
  private voiceNow = { kind: '', until: 0 };
  private voiceBag = new Map<string, number[]>();
  private voiceLast = new Map<string, number>();
  private voiceAt = new Map<string, number>();
  voicesLoaded = 0;
  /** The voice manifest has been read (or failed): factions missing from it use wordless calls. */
  private voicesReady = false;
  private callBus!: GainNode;
  listener = { x: 0, z: 0, zoom: 60 };

  init() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    // Master chain: buses → master gain → brick-wall limiter → out. The limiter keeps the sum of a
    // big battle under 0 dBFS; the SFX bus has its own gentler glue compressor ahead of it.
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -4;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.18;
    this.master = ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(this.limiter).connect(ctx.destination);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.limiter.connect(this.analyser);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -18;
    glue.knee.value = 8;
    glue.ratio.value = 3.5;
    glue.attack.value = 0.004;
    glue.release.value = 0.25;
    glue.connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.connect(glue);
    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 1.1;
    this.voiceBus.connect(this.master);
    this.callBus = ctx.createGain();
    this.callBus.gain.value = 4;
    this.callBus.connect(this.voiceBus);
    if (RECORDED_VOICES) void this.loadVoices();
    else this.voicesReady = true;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.22;
    this.musicBus.connect(this.master);
    const irLen = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < irLen; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.8);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.reverb.connect(wet).connect(this.master);
    this.revSend = ctx.createGain();
    this.revSend.connect(this.reverb);
    this.synth = new Synth(ctx, this.revSend);
    this.score = new Score(this.synth, this.musicBus, this.sfx);
    const ambBus = ctx.createGain();
    ambBus.gain.value = 0.9;
    ambBus.connect(this.sfx);
    this.amb = new Ambience(this.synth, ambBus);
    this.amb.follow(this.scene);
    let lastTick = performance.now();
    setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.5, (now - lastTick) / 1000);
      lastTick = now;
      this.score.schedule(this.musicOn && !this.muted);
      if (!this.muted) this.amb.tick(dt);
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

  /** Follow the game each frame: the listener, the score's intensity and the ambience. */
  update(game: Game, dt: number) {
    if (!this.ctx) return;
    this.sceneT -= dt;
    if (this.sceneT > 0) return;
    const step = 0.25 - this.sceneT;
    this.sceneT = 0.25;
    readScene(game, this.listener.x, this.listener.z, this.listener.zoom, this.scene);
    this.score.follow(this.scene, step);
    this.amb.follow(this.scene);
  }

  /** Diagnostics: what the mixer currently believes about the battle. */
  get mix() {
    return { ...this.scene, intensity: this.score?.level ?? 0, battleBed: this.amb?.battleLevel ?? 0 };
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
      this.voicesReady = true;
      await Promise.all(jobs);
    } catch {
      // voices are optional: factions without a pack use their wordless calls
      this.voicesReady = true;
    }
  }

  /** Next clip index for a voice kind: a shuffled bag, never the same line twice in a row. */
  private nextVoice(key: string, n: number) {
    let bag = this.voiceBag.get(key);
    if (!bag || !bag.length) {
      bag = [...Array(n).keys()];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (n > 1 && bag[bag.length - 1] === this.voiceLast.get(key)) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      this.voiceBag.set(key, bag);
    }
    const i = bag.pop()!;
    this.voiceLast.set(key, i);
    return i;
  }

  /**
   * Speak a faction voice line: a recorded clip, or the faction's wordless call when it has no
   * recorded pack. Never speech synthesis. Lines vary, never repeat back to back, and are
   * throttled: a big selection or fifty workers finishing at once speak once.
   */
  voice(faction: string, kind: string, index?: number) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    // the recordings are still loading: stay quiet rather than speak in a stand-in voice
    if (!this.voicesReady && !this.voices[faction]) return;
    const list = this.voices[faction]?.[kind];
    // a recorded pack whose clips are still decoding stays quiet too
    const recorded = !!list;
    if (recorded ? !list.some(Boolean) : !CALL_VARIANTS[kind]) return;
    const now = ctx.currentTime;
    // skipped when the same kind spoke a moment ago
    if (now - (this.voiceAt.get(kind) ?? -99) < (VOICE_GAP[kind] ?? 0.8)) return;
    // never cut off a more important line that is still being spoken
    const pri = VOICE_PRIORITY[kind] ?? 1;
    if (now < this.voiceNow.until && (VOICE_PRIORITY[this.voiceNow.kind] ?? 1) > pri) return;
    const key = `${faction}:${kind}`;
    let dur: number;
    if (list) {
      const buf = list[index ?? this.nextVoice(key, list.length)] ?? list.find(Boolean);
      if (!buf) return;
      try {
        this.voiceSrc?.stop();
      } catch {
        /* already stopped */
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      // a touch of pitch so repeated lines don't sound pasted
      src.playbackRate.value = rand(0.97, 1.03);
      src.connect(this.voiceBus);
      src.start();
      this.voiceSrc = src;
      dur = buf.duration;
    } else {
      dur = wordlessCall(this.synth, this.callBus, ctx.currentTime + 0.01, faction, kind, index ?? this.nextVoice(key, CALL_VARIANTS[kind]));
    }
    this.voiceAt.set(kind, now);
    this.voiceNow = { kind, until: now + dur };
    this.score.duckFor(dur);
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

  /** Peak sample of the current output (clipping check: should stay below 1). */
  peak(): number {
    if (!this.analyser) return 0;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let m = 0;
    for (const v of buf) m = Math.max(m, Math.abs(v));
    return m;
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
    const k = 1 - d / (r * 1.5);
    return k * k * (2 - k) * Math.min(1.3, 55 / Math.max(30, this.listener.zoom));
  }

  /** Token bucket per sound; false when the sound has fired too often just now. */
  private allow(name: SoundName, now: number) {
    const rate = RATE[name];
    if (!rate) {
      const gap = 0.035;
      if (now - (this.last.get(name) ?? -1) < gap) return false;
      this.last.set(name, now);
      return true;
    }
    const [per, burst] = rate;
    let b = this.bucket.get(name);
    if (!b) this.bucket.set(name, (b = { tok: burst, t: now }));
    b.tok = Math.min(burst, b.tok + (now - b.t) * per);
    b.t = now;
    if (b.tok < 1) return false;
    b.tok -= 1;
    return true;
  }

  /** Choose one of `n` variants, never the same one twice running. */
  private variant(name: SoundName, n: number) {
    const last = this.lastVariant.get(name) ?? -1;
    let v = Math.floor(Math.random() * n);
    if (v === last && n > 1) v = (v + 1 + Math.floor(Math.random() * (n - 1))) % n;
    this.lastVariant.set(name, v);
    return v;
  }

  play(name: SoundName, pos?: THREE.Vector3) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    if (name === 'victory' || name === 'defeat') {
      this.score.stinger(name === 'victory', this.scene.faction);
      return;
    }
    let vol = this.gainFor(pos);
    if (vol < 0.03) return;
    const real = ctx.currentTime;
    if (!this.allow(name, real)) return;
    // density: how busy this sound has been lately (decays over ~0.5 s)
    const dens = (this.density.get(name) ?? 0) * Math.exp(-((real - (this.last.get('d:' + name) ?? real)) / 0.5)) + 1;
    this.density.set(name, dens);
    this.last.set('d:' + name, real);
    if (CROWD.has(name)) vol *= (1 / Math.sqrt(0.6 + dens * 0.4)) * (1 - 0.4 * this.amb.battleLevel);
    // scatter simultaneous hits a few milliseconds apart so a volley isn't one flat slap
    const now = real + (pos ? rand(0, 0.03) : 0);
    // stereo, and air absorption: far sounds lose their top end and sit further back in the hall
    const pan = ctx.createStereoPanner();
    let dist = 0;
    if (pos) {
      pan.pan.value = Math.max(-1, Math.min(1, (pos.x - this.listener.x) / (this.listener.zoom + 10))) * 0.75;
      dist = Math.min(1, Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z) / ((this.listener.zoom * 0.8 + 12) * 1.5));
    }
    let out: AudioNode = pan;
    if (dist > 0.15) {
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 16000 * Math.pow(1 - dist, 2) + 900;
      air.connect(pan);
      out = air;
      if (dist > 0.45) {
        const far = ctx.createGain();
        far.gain.value = 0.25 * dist;
        air.connect(far).connect(this.revSend);
      }
    }
    pan.connect(this.sfx);
    this.recipe(name, out, now, vol);
  }

  private recipe(name: SoundName, out: AudioNode, now: number, vol: number) {
    const S = this.synth;
    /** Per-call pitch spread. */
    const p = rand(0.9, 1.1);
    const N = (v: number, freq: number, dur: number, type: BiquadFilterType = 'bandpass', q = 1, o: { rev?: boolean; sweep?: number; at?: number; color?: 'white' | 'pink' | 'brown'; attack?: number } = {}) =>
      S.noise(out, now, { vol: vol * v, freq, dur, type, q, ...o });
    const T = (v: number, f0: number, f1: number, dur: number, type: OscillatorType = 'sine', o: { rev?: boolean; at?: number; attack?: number } = {}) =>
      S.tone(out, now, { vol: vol * v, f0, f1, dur, type, ...o });
    const ring = (v: number, f: number, partials: readonly (readonly [number, number, number])[], at = 0, rev = false) => S.ring(out, now + at, vol * v, f, partials, rev);
    const STEEL = [
      [1, 1, 0.32],
      [2.76, 0.55, 0.18],
      [5.4, 0.3, 0.1],
      [8.93, 0.14, 0.06],
    ] as const;
    /** Scattered little impacts after a big one: rubble, splinters, shrapnel. */
    const debris = (n: number, from: number, to: number, v: number, f0 = 900, f1 = 3500) => {
      for (let i = 0; i < n; i++) {
        const at = rand(from, to);
        const fade = 1 - (at - from) / (to - from + 0.001);
        N(v * rand(0.4, 1) * (0.3 + 0.7 * fade), rand(f0, f1), rand(0.015, 0.05), 'bandpass', rand(1.5, 4), { at });
      }
    };
    switch (name) {
      case 'clang':
        switch (this.variant(name, 4)) {
          case 0: // blade on blade
            N(0.22, 5200 * p, 0.03, 'highpass', 0.7);
            ring(0.075, rand(1500, 2300) * p, STEEL, 0, true);
            break;
          case 1: // blade on shield: wood under steel
            N(0.38, 650 * p, 0.07, 'bandpass', 1.6);
            T(0.16, 170 * p, 95, 0.09);
            ring(0.03, rand(900, 1300) * p, STEEL);
            break;
          case 2: // blade across mail: a jingle of rings
            N(0.18, 6500, 0.08, 'highpass', 0.8);
            for (let i = 0; i < 4; i++) ring(0.025, rand(3000, 6000), [[1, 1, 0.04], [2.3, 0.5, 0.025]], rand(0, 0.06));
            break;
          default: // heavy chop on plate
            N(0.32, 320 * p, 0.1, 'lowpass', 0.8);
            ring(0.06, rand(650, 1000) * p, STEEL, 0.004);
            N(0.1, 3500 * p, 0.04, 'bandpass', 2);
        }
        break;
      case 'chop':
        N(0.42, rand(600, 850) * p, 0.08, 'bandpass', 2.5);
        T(0.2, 190 * p, 115, 0.07, 'triangle');
        if (Math.random() < 0.5) N(0.1, 3200 * p, 0.05, 'highpass', 0.7, { at: 0.01 }); // splinters
        break;
      case 'thud':
        N(0.34, 380 * p, 0.16, 'lowpass', 1);
        T(0.22, 115 * p, 68, 0.13);
        if (Math.random() < 0.35) N(0.08, rand(700, 1100), 0.12, 'bandpass', 8, { at: 0.04, sweep: 600 }); // timber creak
        break;
      case 'bow':
        // string twang, then the shaft's whistle
        T(0.1, 230 * p, 200 * p, 0.09, 'triangle', { attack: 0.002 });
        T(0.04, 460 * p, 410 * p, 0.06, 'sine', { attack: 0.002 });
        N(0.14, 3200 * p, 0.24, 'bandpass', 2.5, { sweep: 800, at: 0.02, attack: 0.02 });
        break;
      case 'thunk':
        switch (this.variant(name, 3)) {
          case 0: // into flesh or earth
            N(0.26, 340 * p, 0.07, 'bandpass', 1.5);
            T(0.1, 150 * p, 85, 0.06);
            break;
          case 1: // into a shield or timber
            N(0.24, 950 * p, 0.05, 'bandpass', 4);
            T(0.08, 420 * p, 370 * p, 0.08, 'triangle');
            break;
          default: // glancing off armour
            N(0.12, 5000, 0.02, 'highpass', 0.7);
            ring(0.03, rand(2400, 3600), [[1, 1, 0.07], [2.76, 0.4, 0.04]]);
        }
        break;
      case 'throw':
        N(0.22, 1400 * p, 0.28, 'bandpass', 2, { sweep: 450, attack: 0.03 });
        T(0.05, 180 * p, 140, 0.15);
        break;
      case 'catapult':
        // the arm creaks back, the rope snaps, the arm slams its stop and the stone whooshes away
        N(0.14, 900 * p, 0.22, 'bandpass', 7, { sweep: 520, attack: 0.05 });
        N(0.25, 2600, 0.035, 'highpass', 0.7, { at: 0.17 });
        T(0.35, 90 * p, 45, 0.25, 'sine', { at: 0.18 });
        N(0.3, 380, 0.25, 'lowpass', 0.8, { at: 0.18, color: 'brown' });
        N(0.16, 650, 0.5, 'bandpass', 1.5, { at: 0.2, sweep: 240, attack: 0.05 });
        break;
      case 'boom':
        // siege impact: crack, body, sub, then the rubble comes down
        N(0.45, 2600 * p, 0.05, 'highpass', 0.7);
        N(0.85, 520 * p, 1.0, 'lowpass', 0.7, { rev: true, color: 'brown' });
        T(0.65, 78 * p, 26, 0.8);
        debris(7, 0.08, 0.8, 0.12);
        N(0.15, 220, 0.4, 'lowpass', 1, { at: rand(0.25, 0.45), color: 'brown' });
        break;
      case 'cannon':
        N(0.5, 3000 * p, 0.04, 'highpass', 0.7);
        N(0.8, 650 * p, 0.55, 'lowpass', 0.8, { rev: true, color: 'brown' });
        T(0.6, 105 * p, 34, 0.42);
        N(0.12, 900, 1.2, 'lowpass', 0.6, { rev: true, at: 0.08, color: 'pink' }); // rolling echo
        break;
      case 'fire':
        N(0.42, 1200 * p, 0.6, 'bandpass', 0.6, { rev: true, sweep: 300, color: 'pink', attack: 0.04 });
        debris(4, 0.05, 0.5, 0.08, 2500, 6000);
        break;
      case 'zap':
        // crackling bolt: a burst train, a falling saw and a thump where it lands
        for (let i = 0; i < 7; i++) N(0.2 * (1 - i / 9), rand(3000, 7000), 0.012, 'highpass', 0.7, { at: i * 0.02 + rand(0, 0.012) });
        T(0.12, 1600 * p, 220, 0.28, 'sawtooth');
        T(0.18, 95 * p, 40, 0.2, 'sine', { at: 0.04 });
        break;
      case 'spell': {
        const chord = pick([
          [523, 659, 784],
          [587, 740, 880],
          [494, 622, 740],
        ]);
        chord.forEach((f, i) => {
          T(0.07, f * p, f * p * 1.01, 0.6, 'sine', { rev: true, at: i * 0.05, attack: 0.04 });
          T(0.03, f * p * 2.005, f * p * 2.02, 0.5, 'triangle', { rev: true, at: i * 0.05 + 0.02, attack: 0.04 });
        });
        N(0.1, 700, 0.6, 'bandpass', 4, { sweep: 4200, attack: 0.15, rev: true });
        for (let i = 0; i < 5; i++) T(0.025, rand(3000, 6000), rand(3000, 6000), 0.08, 'sine', { at: rand(0.1, 0.6), rev: true });
        break;
      }
      case 'ice':
        N(0.3, 2200 * p, 0.05, 'highpass', 0.8);
        for (let i = 0; i < 6; i++) T(0.07, rand(2400, 3900), 1800, 0.3, 'triangle', { rev: true, at: i * rand(0.05, 0.09) });
        N(0.14, 3200, 0.9, 'bandpass', 1, { rev: true, sweep: 1100, attack: 0.2, color: 'pink' }); // cold wind
        break;
      case 'buzz':
        for (let i = 0; i < 5; i++) T(0.05, rand(150, 260), rand(140, 250), rand(0.8, 1.2), 'sawtooth', { at: rand(0, 0.15), attack: 0.1 });
        N(0.08, 420, 1.0, 'bandpass', 3, { attack: 0.2 });
        break;
      case 'poly':
        N(0.12, 500, 0.4, 'bandpass', 3, { sweep: 3500, attack: 0.1 });
        T(0.15, 300 * p, 1200 * p, 0.4, 'sine', { rev: true });
        T(0.1, 600 * p, 900 * p, 0.25, 'triangle', { at: 0.3 });
        break;
      case 'baa':
        T(0.22, 480 * p, 420 * p, 0.45, 'sawtooth', { attack: 0.03 });
        break;
      case 'death': {
        // a cry, then the body and its kit hitting the ground
        const f = rand(115, 175);
        S.grunt(out, now, vol * 0.16, f, f * rand(0.55, 0.75), rand(0.28, 0.45), pick(['ah', 'uh', 'eh'] as const), true);
        N(0.26, 260, 0.15, 'lowpass', 1, { at: rand(0.22, 0.34), color: 'brown' });
        if (Math.random() < 0.6) ring(0.025, rand(1400, 2200), STEEL, rand(0.25, 0.36));
        break;
      }
      case 'growl': {
        // Tuskborn: a deeper, rasping bellow
        const f = rand(68, 98);
        S.grunt(out, now, vol * 0.2, f, f * rand(0.6, 0.8), rand(0.4, 0.6), pick(['oh', 'uh', 'ah'] as const), true);
        N(0.14, 420, 0.45, 'bandpass', 2, { attack: 0.03 });
        N(0.3, 220, 0.18, 'lowpass', 1, { at: rand(0.32, 0.45), color: 'brown' });
        break;
      }
      case 'crash':
        N(0.6, 700, 0.8, 'lowpass', 0.8, { rev: true, color: 'brown' });
        for (let i = 0; i < 3; i++) N(0.22, rand(1500, 3000), 0.05, 'bandpass', 2, { at: rand(0, 0.35) }); // timbers snap
        debris(6, 0.15, 0.9, 0.08, 400, 1600);
        T(0.3, 70, 34, 0.4, 'sine', { at: 0.05 });
        break;
      case 'collapse':
        // groan, cracks, the fall itself, then rubble settling for a couple of seconds
        T(0.55, 52, 22, 2.2, 'sine', { attack: 0.3 });
        N(0.95, 300, 2.3, 'lowpass', 0.6, { rev: true, color: 'brown', attack: 0.15 });
        N(0.12, 600, 0.6, 'bandpass', 9, { sweep: 380, attack: 0.1 }); // timber groan
        for (let i = 0; i < 6; i++) N(rand(0.2, 0.38), rand(1400, 3200), 0.05, 'bandpass', 2, { at: rand(0, 1.0) });
        N(0.6, 210, 0.7, 'lowpass', 1, { at: rand(0.9, 1.25), color: 'brown' });
        T(0.4, 62, 30, 0.5, 'sine', { at: 1.05 });
        debris(16, 0.4, 2.4, 0.1, 500, 2600);
        break;
      case 'hammer':
        N(0.25, 2200 * p, 0.05, 'bandpass', 5);
        ring(0.05, rand(1250, 1650) * p, [[1, 1, 0.12], [2.76, 0.4, 0.07]]);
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
        T(0.08, 523, 523, 0.14, 'triangle', { rev: true });
        T(0.07, 784, 784, 0.2, 'triangle', { rev: true, at: 0.06 });
        N(0.05, 2200, 0.04, 'bandpass', 2);
        break;
      case 'uiBack':
        T(0.08, 620, 392, 0.14, 'triangle', { rev: true });
        break;
      case 'parchment':
        // a sheet unrolled across the table
        N(0.14, 2600, 0.4, 'bandpass', 1.2, { sweep: 700 });
        N(0.06, 500, 0.3, 'lowpass', 1);
        break;
      case 'thunder':
        // a long rumble with a crack at its head
        N(0.5, 1800, 0.12, 'bandpass', 1, { rev: true });
        N(0.8, 220, 2.6, 'lowpass', 0.6, { rev: true, color: 'brown' });
        T(0.25, 55, 30, 2.2, 'sine', { rev: true });
        N(0.3, 400, 1.6, 'lowpass', 0.6, { rev: true, at: rand(0.3, 0.7), color: 'brown', attack: 0.1 });
        break;
      case 'bird':
        this.amb.bird(now);
        break;
      case 'ack':
        T(0.07, 660, 660, 0.08, 'triangle');
        T(0.07, 880, 880, 0.1, 'triangle', { at: 0.07 });
        break;
      case 'ready':
        [392, 523, 659].forEach((f, i) => T(0.12, f, f, 0.35, 'triangle', { rev: true, at: i * 0.1 }));
        break;
      case 'place':
        N(0.4, 300, 0.3, 'lowpass', 0.8, { rev: true, color: 'brown' });
        N(0.1, 1200, 0.08, 'bandpass', 2, { at: 0.02 });
        break;
      case 'error':
        T(0.12, 200, 160, 0.2, 'square');
        break;
      case 'horn':
        // the alarm: a Lionguard trumpet call or a Tuskborn war horn
        if (this.scene.faction === 'wild') {
          // a carved wooden horn: hollow, rising, answered by itself
          T(0.2, 185, 220, 0.5, 'triangle', { rev: true, attack: 0.08 });
          T(0.18, 196, 247, 0.8, 'triangle', { rev: true, attack: 0.08, at: 0.6 });
          N(0.05, 900, 0.6, 'bandpass', 3, { attack: 0.1 });
        } else if (this.scene.faction === 'horn') {
          T(0.22, 92, 98, 1.1, 'sawtooth', { rev: true, attack: 0.15 });
          T(0.16, 138, 147, 1.1, 'sawtooth', { rev: true, attack: 0.2 });
        } else {
          T(0.16, 294, 294, 0.22, 'sawtooth', { rev: true, attack: 0.02 });
          T(0.16, 294, 294, 0.22, 'sawtooth', { rev: true, attack: 0.02, at: 0.26 });
          T(0.18, 440, 440, 0.7, 'sawtooth', { rev: true, attack: 0.03, at: 0.52 });
          T(0.1, 220, 220, 1.2, 'sawtooth', { rev: true, attack: 0.05 });
        }
        break;
      case 'coin':
        T(0.06, 1800 * p, 1800 * p, 0.08, 'triangle');
        T(0.06, 2400 * p, 2400 * p, 0.12, 'triangle', { at: 0.06 });
        break;
    }
  }
}
