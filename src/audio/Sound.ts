import type { XYZ } from '../core/vec';
import type { Game } from '../core/Game';
import type { Make } from '../core/defs';
import { onSettings, settings } from '../core/settings';
import { Ambience } from './ambience';
import { CALL_VARIANTS, callRole, type Role, wordlessCall } from './calls';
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
  | 'thunder'
  | 'ping';

/**
 * Limits per sound:
 *  - `rate`: how often it may fire [per second, burst]; past that the crowd-of-battle bed carries the din;
 *  - `live`: most instances ringing at once, and `len`, about how long one rings (seconds).
 */
interface Spec {
  rate?: [perSec: number, burst: number];
  live?: number;
  len?: number;
}
const SPEC: Partial<Record<SoundName, Spec>> = {
  clang: { rate: [14, 4], live: 8, len: 0.3 },
  chop: { rate: [8, 3], live: 4, len: 0.15 },
  thud: { rate: [8, 3], live: 4, len: 0.2 },
  bow: { rate: [10, 4], live: 6, len: 0.3 },
  thunk: { rate: [10, 4], live: 6, len: 0.1 },
  throw: { rate: [6, 3], live: 4, len: 0.3 },
  fire: { rate: [6, 2], live: 4, len: 0.6 },
  death: { rate: [5, 2], live: 4, len: 0.5 },
  growl: { rate: [5, 2], live: 3, len: 0.6 },
  boom: { rate: [7, 3], live: 4, len: 1 },
  cannon: { rate: [5, 2], live: 3, len: 1 },
  catapult: { rate: [4, 2], live: 3, len: 0.7 },
  zap: { rate: [6, 2], live: 3, len: 0.3 },
  spell: { live: 3, len: 0.7 },
  ice: { live: 2, len: 0.9 },
  buzz: { live: 2, len: 1.2 },
  poly: { live: 2, len: 0.6 },
  hammer: { rate: [6, 2], live: 3, len: 0.15 },
  coin: { live: 3, len: 0.2 },
  crash: { rate: [3, 2], live: 2, len: 1 },
  collapse: { rate: [2, 2], live: 2, len: 2.5 },
  thunder: { live: 2, len: 2.6 },
  baa: { rate: [2, 1], live: 1, len: 0.5 },
};
/** Melee and missile sounds (and deaths) that thin out as the battle bed swells. */
const CROWD = new Set<SoundName>(['clang', 'chop', 'thud', 'bow', 'thunk', 'throw', 'death', 'growl']);
/** The blows and missiles also share one cap on how many ring at once (deaths keep their own). */
const BLOWS = new Set<SoundName>(['clang', 'chop', 'thud', 'bow', 'thunk', 'throw']);
const BLOWS_LIVE = 18;
/** Interface sounds: their own bus, ahead of the battle's glue compressor, never placed in the world. */
const UI = new Set<SoundName>(['click', 'ack', 'error', 'uiHover', 'uiSelect', 'uiBack', 'parchment', 'ping']);
/** Alerts duck the score while they sound. */
const ALERT = new Set<SoundName>(['horn', 'ready']);

/** Call kinds, most important first: a higher one may cut a lower one off. */
const VOICE_PRIORITY: Record<string, number> = { attacked: 5, lowFood: 4, ready: 3, built: 3, annoyed: 3, ack: 2, workDone: 1, select: 1 };
/** Minimum seconds between two calls of the same kind. */
const VOICE_GAP: Record<string, number> = { select: 0.3, ack: 0.3, workDone: 2.5, built: 1.5, ready: 1.5 };
/** Call trims (dB): the commonest calls sit back, the alarms come forward. */
const VOICE_DB: Record<string, number> = { select: -1, ack: -3, workDone: -2, attacked: 2, annoyed: -1 };
/** Per-role call trims (dB): the lead-ins add more to some roles than others. */
const ROLE_DB: Partial<Record<Role, number>> = { champion: -4, mounted: 1 };

const dbGain = (db: number) => Math.pow(10, db / 20);
/** Drop the instances that have stopped ringing. */
const prune = (ends: number[], now: number) => {
  let w = 0;
  for (const e of ends) if (e > now) ends[w++] = e;
  ends.length = w;
};
const gain = (ctx: BaseAudioContext, v: number, to: AudioNode) => {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(to);
  return g;
};
/** Unity up to −3 dBFS, then a tanh knee that never reaches full scale. */
function softClip() {
  const n = 2048,
    c = new Float32Array(n),
    k = 0.7;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1,
      a = Math.abs(x);
    c[i] = Math.sign(x) * (a < k ? a : k + (0.98 - k) * Math.tanh((a - k) / (0.98 - k)));
  }
  return c;
}

/** Bus levels at full settings (each slider scales its bus). */
const MIX = { master: 0.6, ui: 2.5, voice: 2, music: 1.6, ambience: 1.4 };
/**
 * Per-sound trims (dB), so every sound lands at its category's loudness (docs/AUDIO.md has the targets).
 * Set with tools/audio-mix.mjs, at the camera's centre and the default settings.
 */
const LEVEL: Partial<Record<SoundName, number>> = {
  click: 3,
  uiHover: 3,
  ack: -2.5,
  parchment: 10,
  ping: -1,
  clang: 5,
  chop: 8,
  thud: 1.5,
  bow: 11,
  throw: 12.5,
  death: 1,
  growl: -1,
  thunk: 11.5,
  hammer: 7.5,
  coin: 7,
  baa: -2,
  place: 6.5,
  fire: 7,
  zap: 2,
  ice: -1,
  buzz: 2.5,
  ready: 3,
  catapult: 1,
  crash: 1,
  horn: -4.5,
  boom: -0.5,
  collapse: -1,
};
/** Per-people call trims (dB), so every people's calls land at the same loudness. */
const CALL_DB: Record<string, number> = { crown: -0.5, horn: -1, wild: 1, well: -1.5, rime: 1, coin: 2.5 };

/** Seconds a bank takes to fade in when it starts, and out when its game is disposed. */
const FADE_IN = 1.2,
  FADE_OUT = 0.9;

/** Procedural WebAudio effects, a battle-aware score, place ambience and the factions' wordless calls. */
export class Sound {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  /** Fades the whole bank in when it starts and out when it is disposed: a screen change crossfades. */
  private fader!: GainNode;
  /** Taps the final mix (used for level meters / diagnostics). */
  analyser: AnalyserNode | null = null;
  /** Everything heard in the world (effects and ambience), under the settings' effects level. */
  private sfx!: GainNode;
  private world!: GainNode;
  private ui!: GainNode;
  private musicBus!: GainNode;
  /** Pulls the score down as the battle bed swells, so the music never fights a big fight. */
  private musicUnderBattle!: GainNode;
  private voiceBus!: GainNode;
  private revSend!: GainNode;
  private synth!: Synth;
  private score!: Score;
  private ticker: ReturnType<typeof setInterval> | undefined;
  private offSettings: () => void = () => {};
  private amb!: Ambience;
  private scene: AudioScene = emptyScene();
  private sceneT = 0;
  private bucket = new Map<SoundName, { tok: number; t: number }>();
  private density = new Map<SoundName, number>();
  private lastVariant = new Map<SoundName, number>();
  private last = new Map<string, number>();
  /** When each ringing instance of a sound ends (and of the blows together). */
  private ringing = new Map<SoundName, number[]>();
  private blowsRinging: number[] = [];
  muted = false;
  musicOn = true;
  private voiceNow: { kind: string; until: number; out?: GainNode } = { kind: '', until: 0 };
  private voiceBag = new Map<string, number[]>();
  private voiceLast = new Map<string, number>();
  private voiceAt = new Map<string, number>();
  listener = { x: 0, z: 0, zoom: 60 };

  /** Start the audio (after a gesture). `offline` renders into an OfflineAudioContext instead (the audio lab). */
  init(offline?: BaseAudioContext) {
    if (this.ctx) {
      if (this.ctx instanceof AudioContext) void this.ctx.resume();
      return;
    }
    const ctx = offline ?? new AudioContext();
    this.ctx = ctx;
    const gain = (to: AudioNode, v = 1) => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    // master → limiter → soft clip → out. The limiter holds a 600-unit battle under −3 dBFS; the
    // clipper is the safety net for the few samples a compressor's attack lets past.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.12;
    const clip = ctx.createWaveShaper();
    clip.curve = softClip();
    limiter.connect(clip).connect(ctx.destination);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    clip.connect(this.analyser);
    this.fader = gain(limiter);
    if (!offline) {
      this.fader.gain.setValueAtTime(0, ctx.currentTime);
      this.fader.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN);
    }
    this.master = gain(this.fader);
    // the world's effects and ambience share a glue compressor that lets transients through
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -24;
    glue.knee.value = 10;
    glue.ratio.value = 3;
    glue.attack.value = 0.012;
    glue.release.value = 0.3;
    glue.connect(this.master);
    this.sfx = gain(glue);
    this.world = gain(this.sfx);
    this.ui = gain(this.master);
    this.voiceBus = gain(this.master);
    this.musicUnderBattle = gain(this.master);
    this.musicBus = gain(this.musicUnderBattle);
    const irLen = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      // a darkening tail: each sample a running average of noise, so the hall loses its top as it decays
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const k = 0.9 - 0.75 * (i / irLen);
        lp += (Math.random() * 2 - 1 - lp) * k;
        ch[i] = lp * Math.pow(1 - i / irLen, 2.8);
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = ir;
    reverb.connect(gain(this.master, 0.3));
    this.revSend = gain(reverb);
    this.synth = new Synth(ctx, this.revSend);
    this.score = new Score(this.synth, this.musicBus, this.sfx);
    this.amb = new Ambience(this.synth, gain(this.sfx, MIX.ambience));
    this.amb.follow(this.scene);
    if (!offline) {
      let lastTick = performance.now();
      this.ticker = setInterval(() => {
        const now = performance.now();
        this.tick(Math.min(0.5, (now - lastTick) / 1000));
        lastTick = now;
      }, 120);
    }
    this.applySettings();
    this.offSettings = onSettings(() => this.applySettings());
  }

  /** Done with this bank (its game is disposed): stop the score, fade out what is still ringing, and close the audio context. */
  dispose() {
    clearInterval(this.ticker);
    this.offSettings();
    const ctx = this.ctx;
    this.ctx = null;
    if (!(ctx instanceof AudioContext) || ctx.state === 'closed') return;
    const g = this.fader.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0, ctx.currentTime + FADE_OUT);
    setTimeout(() => void ctx.close(), FADE_OUT * 1000 + 50);
  }

  /** Schedule the score ahead and roll the ambience's critters (every ~120 ms). */
  tick(dt: number) {
    if (!this.ctx) return;
    this.score.schedule(this.musicOn && !this.muted);
    if (!this.muted) this.amb.tick(dt);
  }

  /** Bus levels from the player's settings (and the mute / music toggles). */
  applySettings() {
    if (!this.ctx) return;
    this.master.gain.value = this.muted ? 0 : MIX.master * settings.master;
    this.sfx.gain.value = settings.sfx;
    this.ui.gain.value = MIX.ui * settings.sfx;
    this.voiceBus.gain.value = MIX.voice * settings.voices;
    this.musicBus.gain.value = this.musicOn ? MIX.music * settings.music : 0;
  }

  /** Follow the game each frame: the listener, the score's intensity and the ambience. */
  update(game: Game, dt: number) {
    if (!this.ctx) return;
    this.sceneT -= dt;
    if (this.sceneT > 0) return;
    const step = 0.25 - this.sceneT;
    this.sceneT = 0.25;
    readScene(game, this.listener.x, this.listener.z, this.listener.zoom, this.scene);
    this.hear({}, step);
  }

  /** Follow a scene: from `update`, or set by hand in the audio lab. */
  hear(sc: Partial<AudioScene>, step = 0.25) {
    if (!this.ctx) return;
    Object.assign(this.scene, sc);
    this.score.follow(this.scene, step);
    this.amb.follow(this.scene);
    this.musicUnderBattle.gain.setTargetAtTime(1 - 0.35 * this.amb.battleLevel, this.ctx.currentTime, 0.8);
  }

  /** Diagnostics: what the mixer currently believes about the battle. */
  get mix() {
    return { ...this.scene, intensity: this.score?.level ?? 0, battleBed: this.amb?.battleLevel ?? 0 };
  }

  /** Next phrasing for a call kind: a shuffled bag, never the same one twice in a row. */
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
   * A unit's call: the faction's wordless phrase for this kind (no recorded lines, never speech
   * synthesis). Phrasings vary and never repeat back to back, and calls are throttled: a big
   * selection or fifty workers finishing at once call once. `unit` (its key) gives the call its role's
   * voice; `variant` picks a phrasing instead of the shuffle (how fed up an annoyed unit is). One call
   * sounds at a time: a new one cuts off the one before.
   */
  voice(faction: string, kind: string, unit?: string, variant?: number) {
    const ctx = this.ctx;
    if (!ctx || this.muted || !CALL_VARIANTS[kind]) return;
    const now = ctx.currentTime;
    // skipped when the same kind called a moment ago
    if (now - (this.voiceAt.get(kind) ?? -99) < (VOICE_GAP[kind] ?? 0.8)) return;
    // never cut off a more important call that is still sounding
    const pri = VOICE_PRIORITY[kind] ?? 1;
    if (now < this.voiceNow.until && (VOICE_PRIORITY[this.voiceNow.kind] ?? 1) > pri) return;
    const role = unit ? callRole(faction as Make, unit) : undefined;
    if (now < this.voiceNow.until) this.voiceNow.out?.gain.setTargetAtTime(0, now, 0.03);
    const out = ctx.createGain();
    out.gain.value = dbGain((VOICE_DB[kind] ?? 0) + (CALL_DB[faction] ?? 0) + (role ? (ROLE_DB[role] ?? 0) : 0)) * rand(0.9, 1);
    out.connect(this.voiceBus);
    const v = variant ?? this.nextVoice(`${faction}:${kind}`, CALL_VARIANTS[kind]);
    const dur = wordlessCall(this.synth, out, now + 0.01, faction, kind, v, role);
    this.voiceAt.set(kind, now);
    this.voiceNow = { kind, until: now + dur, out };
    this.score.duckFor(dur, kind === 'attacked' ? 0.4 : 0.6);
  }

  /** A call from the player's own people, as a sample of the voices level (the settings slider). */
  sampleCall() {
    this.voice(this.scene.faction, 'select');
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

  /**
   * Where a sound sits from the camera: `e` is how far out it is in screen half-widths (1 is the
   * screen's edge), so the falloff follows what the player can see at any zoom.
   */
  private reach(pos: XYZ) {
    const hw = this.listener.zoom / 1.4;
    const dx = pos.x - this.listener.x,
      dz = pos.z - this.listener.z;
    return Math.max(Math.abs(dx) / hw, Math.abs(dz) / (hw * 0.6));
  }

  /** Full across the screen, falling away fast past its edge; a little louder zoomed in. */
  private gainFor(e: number) {
    const zoom = Math.min(1.25, Math.max(0.8, Math.sqrt(84 / this.listener.zoom)));
    if (e <= 1) return (1 - 0.35 * e * e) * zoom;
    const k = Math.max(0, 1 - (e - 1) / 1.2);
    return 0.65 * k * k * k * zoom;
  }

  /** Token bucket and voice cap per sound; false when the sound has fired too often just now. */
  private allow(name: SoundName, now: number, offscreen: boolean) {
    const spec = SPEC[name];
    if (spec?.live) {
      const ends = this.ringing.get(name) ?? [];
      this.ringing.set(name, ends);
      prune(ends, now);
      if (ends.length >= spec.live) return false;
    }
    if (BLOWS.has(name)) {
      prune(this.blowsRinging, now);
      if (this.blowsRinging.length >= BLOWS_LIVE) return false;
    }
    const rate = spec?.rate;
    if (!rate) {
      if (now - (this.last.get(name) ?? -1) < 0.035) return false;
      this.last.set(name, now);
    } else {
      const [per, burst] = rate;
      let b = this.bucket.get(name);
      if (!b) this.bucket.set(name, (b = { tok: burst, t: now }));
      b.tok = Math.min(burst, b.tok + (now - b.t) * per);
      b.t = now;
      // a fight off the screen may not spend the last of the budget the one on it needs
      if (b.tok < (offscreen ? 2 : 1)) return false;
      b.tok -= 1;
    }
    const end = now + (spec?.len ?? 0.3);
    if (spec?.live) this.ringing.get(name)!.push(end);
    if (BLOWS.has(name)) this.blowsRinging.push(end);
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

  play(name: SoundName, pos?: XYZ) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    if (name === 'victory' || name === 'defeat') {
      this.score.stinger(name === 'victory', this.scene.faction);
      return;
    }
    const e = pos ? this.reach(pos) : 0;
    let vol = (pos ? this.gainFor(e) : 1) * dbGain(LEVEL[name] ?? 0);
    if (vol < 0.02) return;
    const real = ctx.currentTime;
    if (!this.allow(name, real, e > 1)) return;
    // density: how busy this sound has been lately (decays over ~0.5 s)
    const dens = (this.density.get(name) ?? 0) * Math.exp(-((real - (this.last.get('d:' + name) ?? real)) / 0.5)) + 1;
    this.density.set(name, dens);
    this.last.set('d:' + name, real);
    if (CROWD.has(name)) vol *= (1 / Math.sqrt(0.6 + dens * 0.4)) * (1 - 0.4 * this.amb.battleLevel);
    // no two hits alike: a little gain spread here, pitch spread in the recipe
    vol *= rand(0.82, 1);
    // scatter simultaneous hits a few milliseconds apart so a volley isn't one flat slap
    const now = real + (pos ? rand(0, 0.03) : 0);
    if (ALERT.has(name)) this.score.duckFor(name === 'horn' ? 1.4 : 0.8, 0.45);
    if (UI.has(name)) return this.recipe(name, this.ui, now, vol);
    // stereo, and air absorption: far sounds lose their top end and sit further back in the hall
    const pan = ctx.createStereoPanner();
    pan.connect(this.world);
    if (!pos) return this.recipe(name, pan, now, vol);
    pan.pan.value = Math.max(-1, Math.min(1, (pos.x - this.listener.x) / (this.listener.zoom / 1.4))) * 0.7;
    const far = Math.min(1, Math.max(0, (e - 0.7) / 1.5));
    let out: AudioNode = pan;
    if (far > 0) {
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 12000 * Math.pow(1 - far, 2) + 700;
      air.connect(pan);
      out = air;
      if (far > 0.3) air.connect(gain(ctx, 0.3 * far, this.revSend));
    }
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
    /** Struck steel, kept dark: the top partial of a sword's ring stays under 6 kHz. */
    const STEEL = [
      [1, 1, 0.28],
      [2.76, 0.45, 0.15],
      [4.1, 0.16, 0.08],
    ] as const;
    /** Scattered little impacts after a big one: rubble, splinters, shrapnel. */
    const debris = (n: number, from: number, to: number, v: number, f0 = 700, f1 = 2400) => {
      for (let i = 0; i < n; i++) {
        const at = rand(from, to);
        const fade = 1 - (at - from) / (to - from + 0.001);
        N(v * rand(0.4, 1) * (0.3 + 0.7 * fade), rand(f0, f1), rand(0.015, 0.05), 'bandpass', rand(1.5, 3), { at, color: 'pink' });
      }
    };
    /** A filtered brass call: two detuned saws whose filter opens on the attack. */
    const brass = (v: number, f: number, dur: number, at: number, bloom = 4) => {
      const ctx = S.ctx;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(f * 1.5, now + at);
      lp.frequency.exponentialRampToValueAtTime(f * bloom, now + at + 0.06);
      lp.frequency.exponentialRampToValueAtTime(f * 2.2, now + at + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.exponentialRampToValueAtTime(vol * v, now + at + 0.05);
      g.gain.setValueAtTime(vol * v, now + at + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
      lp.connect(g).connect(out);
      g.connect(S.revSend);
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f * 0.97, now + at);
        o.frequency.exponentialRampToValueAtTime(f, now + at + 0.06);
        o.detune.value = det;
        o.connect(lp);
        o.start(now + at);
        o.stop(now + at + dur + 0.05);
      }
    };
    switch (name) {
      case 'clang':
        switch (this.variant(name, 4)) {
          case 0: // blade on blade
            N(0.2, 2600 * p, 0.035, 'bandpass', 1.2, { color: 'pink' });
            N(0.12, 240 * p, 0.06, 'lowpass', 1, { color: 'brown' });
            ring(0.075, rand(1000, 1500) * p, STEEL, 0, true);
            break;
          case 1: // blade on shield: wood under steel
            N(0.38, 650 * p, 0.07, 'bandpass', 1.6);
            T(0.16, 170 * p, 95, 0.09);
            ring(0.03, rand(800, 1100) * p, STEEL);
            break;
          case 2: // blade across mail: a jingle of rings
            N(0.16, 3200 * p, 0.08, 'bandpass', 0.9, { color: 'pink' });
            N(0.1, 300 * p, 0.05, 'lowpass', 1, { color: 'brown' });
            for (let i = 0; i < 4; i++) ring(0.022, rand(1800, 3000), [[1, 1, 0.04], [2.3, 0.4, 0.025]], rand(0, 0.06));
            break;
          default: // heavy chop on plate
            N(0.32, 320 * p, 0.1, 'lowpass', 0.8);
            ring(0.06, rand(600, 900) * p, STEEL, 0.004);
            N(0.1, 2200 * p, 0.04, 'bandpass', 1.5, { color: 'pink' });
        }
        break;
      case 'chop':
        N(0.42, rand(600, 850) * p, 0.08, 'bandpass', 2.5);
        T(0.2, 190 * p, 115, 0.07, 'triangle');
        if (Math.random() < 0.5) N(0.1, 2400 * p, 0.05, 'bandpass', 1, { at: 0.01, color: 'pink' }); // splinters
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
        N(0.16, 2200 * p, 0.24, 'bandpass', 2, { sweep: 700, at: 0.02, attack: 0.03, color: 'pink' });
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
            N(0.12, 2800, 0.025, 'bandpass', 1.2, { color: 'pink' });
            ring(0.03, rand(1100, 1600), [[1, 1, 0.07], [2.76, 0.3, 0.04]]);
        }
        break;
      case 'throw':
        N(0.22, 1400 * p, 0.28, 'bandpass', 2, { sweep: 450, attack: 0.03 });
        T(0.05, 180 * p, 140, 0.15);
        break;
      case 'catapult':
        // the arm creaks back, the rope snaps, the arm slams its stop and the stone whooshes away
        N(0.14, 900 * p, 0.22, 'bandpass', 7, { sweep: 520, attack: 0.05 });
        N(0.25, 1900, 0.035, 'bandpass', 1, { at: 0.17, color: 'pink' });
        T(0.35, 90 * p, 45, 0.25, 'sine', { at: 0.18 });
        N(0.3, 380, 0.25, 'lowpass', 0.8, { at: 0.18, color: 'brown' });
        N(0.16, 650, 0.5, 'bandpass', 1.5, { at: 0.2, sweep: 240, attack: 0.05 });
        break;
      case 'boom':
        // siege impact: crack, body, sub, then the rubble comes down
        N(0.4, 1700 * p, 0.05, 'bandpass', 0.8, { color: 'pink' });
        N(0.85, 520 * p, 1.0, 'lowpass', 0.7, { rev: true, color: 'brown' });
        T(0.65, 78 * p, 26, 0.8);
        debris(7, 0.08, 0.8, 0.12);
        N(0.15, 220, 0.4, 'lowpass', 1, { at: rand(0.25, 0.45), color: 'brown' });
        break;
      case 'cannon':
        N(0.45, 1900 * p, 0.04, 'bandpass', 0.8, { color: 'pink' });
        N(0.8, 650 * p, 0.55, 'lowpass', 0.8, { rev: true, color: 'brown' });
        T(0.6, 105 * p, 34, 0.42);
        N(0.12, 900, 1.2, 'lowpass', 0.6, { rev: true, at: 0.08, color: 'pink' }); // rolling echo
        break;
      case 'fire':
        N(0.42, 1200 * p, 0.6, 'bandpass', 0.6, { rev: true, sweep: 300, color: 'pink', attack: 0.04 });
        debris(4, 0.05, 0.5, 0.08, 1400, 3200);
        break;
      case 'zap':
        // crackling bolt: a burst train, a falling saw and a thump where it lands
        for (let i = 0; i < 7; i++) N(0.2 * (1 - i / 9), rand(1800, 3600), 0.014, 'bandpass', 1.2, { at: i * 0.02 + rand(0, 0.012), color: 'pink' });
        T(0.12, 1100 * p, 180, 0.28, 'sawtooth');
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
        for (let i = 0; i < 5; i++) T(0.02, rand(1800, 3200), rand(1800, 3200), 0.1, 'sine', { at: rand(0.1, 0.6), rev: true, attack: 0.01 });
        break;
      }
      case 'ice':
        // the frost cracks, crystals chime, a cold wind follows
        N(0.24, 1600 * p, 0.05, 'bandpass', 1, { color: 'pink' });
        for (let i = 0; i < 6; i++) T(0.06, rand(1300, 2300), 1100, 0.35, 'sine', { rev: true, at: i * rand(0.05, 0.09), attack: 0.004 });
        N(0.14, 1500, 0.9, 'bandpass', 1, { rev: true, sweep: 600, attack: 0.2, color: 'pink' });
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
        // a bleat: a wavering throat through an "eh"
        S.grunt(out, now, vol * 0.2, 330 * p, 290 * p, 0.45, 'eh');
        break;
      case 'death': {
        // a cry, then the body and its kit hitting the ground
        const f = rand(115, 175);
        S.grunt(out, now, vol * 0.16, f, f * rand(0.55, 0.75), rand(0.28, 0.45), pick(['ah', 'uh', 'eh'] as const), true);
        N(0.26, 260, 0.15, 'lowpass', 1, { at: rand(0.22, 0.34), color: 'brown' });
        if (Math.random() < 0.6) ring(0.025, rand(900, 1400), STEEL, rand(0.25, 0.36));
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
        // a hammer on a peg: the knock of the head, a short dull ring
        N(0.25, 1300 * p, 0.05, 'bandpass', 3, { color: 'pink' });
        T(0.12, 260 * p, 200 * p, 0.06, 'sine', { attack: 0.002 });
        ring(0.04, rand(850, 1150) * p, [[1, 1, 0.1], [2.76, 0.3, 0.05]]);
        break;
      case 'click':
        // a wooden peg pressed home
        T(0.1, 560 * p, 470 * p, 0.045, 'sine', { attack: 0.002 });
        N(0.05, 1300 * p, 0.02, 'bandpass', 2, { color: 'pink' });
        break;
      case 'uiHover':
        // a fingertip on a wooden token
        T(0.05, 700 * p, 620 * p, 0.03, 'sine', { attack: 0.002 });
        break;
      case 'uiSelect':
        T(0.08, 392, 392, 0.18, 'triangle', { rev: true, attack: 0.006 });
        T(0.07, 587, 587, 0.24, 'sine', { rev: true, at: 0.06, attack: 0.006 });
        N(0.04, 1400, 0.03, 'bandpass', 2, { color: 'pink' });
        break;
      case 'uiBack':
        T(0.08, 440, 330, 0.16, 'sine', { rev: true, attack: 0.006 });
        T(0.03, 880, 660, 0.1, 'triangle', { attack: 0.006 });
        break;
      case 'parchment':
        // a sheet unrolled across the table
        N(0.14, 1500, 0.4, 'bandpass', 0.9, { sweep: 500, attack: 0.03, color: 'pink' });
        N(0.06, 400, 0.3, 'lowpass', 1);
        break;
      case 'thunder':
        // a long rumble with a crack at its head
        N(0.5, 1400, 0.12, 'bandpass', 1, { rev: true, color: 'pink' });
        N(0.8, 220, 2.6, 'lowpass', 0.6, { rev: true, color: 'brown' });
        T(0.25, 55, 30, 2.2, 'sine', { rev: true });
        N(0.3, 400, 1.6, 'lowpass', 0.6, { rev: true, at: rand(0.3, 0.7), color: 'brown', attack: 0.1 });
        break;
      case 'bird':
        this.amb.bird(now);
        break;
      case 'ack':
        // an order given: a soft tap on the map table (the people's call carries the answer)
        T(0.08, 330 * p, 290 * p, 0.06, 'sine', { attack: 0.002 });
        N(0.04, 900, 0.03, 'bandpass', 1.5, { color: 'pink' });
        break;
      case 'ready':
        [392, 523, 659].forEach((f, i) => T(0.12, f, f, 0.35, 'triangle', { rev: true, at: i * 0.1 }));
        break;
      case 'place':
        N(0.4, 300, 0.3, 'lowpass', 0.8, { rev: true, color: 'brown' });
        N(0.1, 1200, 0.08, 'bandpass', 2, { at: 0.02 });
        break;
      case 'error':
        // a dull double knock: "no"
        T(0.14, 190, 150, 0.09, 'triangle', { attack: 0.003 });
        T(0.12, 170, 135, 0.11, 'triangle', { attack: 0.003, at: 0.11 });
        N(0.05, 500, 0.05, 'lowpass', 1, { color: 'brown' });
        break;
      case 'horn':
        // the alarm: a Lionguard trumpet call or a Tuskborn war horn
        if (this.scene.faction === 'wild') {
          // a carved wooden horn: hollow, rising, answered by itself
          T(0.2, 185, 220, 0.5, 'triangle', { rev: true, attack: 0.08 });
          T(0.18, 196, 247, 0.8, 'triangle', { rev: true, attack: 0.08, at: 0.6 });
          N(0.05, 900, 0.6, 'bandpass', 3, { attack: 0.1 });
        } else if (this.scene.faction === 'horn') {
          brass(0.24, 92, 1.2, 0, 3);
          brass(0.16, 138, 1.1, 0.06, 3);
        } else if (this.scene.faction === 'well') {
          // the sluice alarm: a deep stone tone that pulses
          for (let i = 0; i < 3; i++) T(0.22, 147, 147, 0.32, 'sine', { rev: true, attack: 0.03, at: i * 0.38 });
          for (let i = 0; i < 3; i++) T(0.08, 220, 220, 0.3, 'triangle', { attack: 0.03, at: i * 0.38 });
        } else if (this.scene.faction === 'rime') {
          // a slow cold swell: no blare, only a low hum that rises and fades
          T(0.2, 110, 116, 1.4, 'sine', { rev: true, attack: 0.5 });
          T(0.1, 165, 174, 1.3, 'triangle', { rev: true, attack: 0.6 });
          N(0.06, 1200, 1.2, 'bandpass', 2, { attack: 0.5, color: 'pink', rev: true });
        } else {
          // the Lionguard trumpet, and the Free Companies blow one too
          brass(0.16, 294, 0.22, 0);
          brass(0.16, 294, 0.22, 0.26);
          brass(0.18, 440, 0.7, 0.52);
          brass(0.1, 220, 1.2, 0, 2.5);
        }
        break;
      case 'ping':
        // an ally's mark: two light strikes on a small bell
        ring(0.08, 880, [[1, 1, 0.4], [2.4, 0.3, 0.2]]);
        ring(0.07, 1175, [[1, 1, 0.45], [2.4, 0.3, 0.22]], 0.1);
        break;
      case 'coin':
        // coins into a purse
        ring(0.05, 1300 * p, [[1, 1, 0.08], [2.7, 0.3, 0.04]]);
        ring(0.05, 1620 * p, [[1, 1, 0.1], [2.7, 0.3, 0.05]], 0.06);
        N(0.05, 900, 0.05, 'bandpass', 1.5, { at: 0.06, color: 'pink' });
        break;
    }
  }
}
