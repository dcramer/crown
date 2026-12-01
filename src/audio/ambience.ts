import type { AudioScene } from './scene';
import { clamp01, pick, rand, type Synth, type Vowel } from './synth';

/**
 * Beds and critters tied to the place under the camera: wind on the heights, water by rivers,
 * crickets and owls at night, crackling fires, and a crowd-of-battle bed under big fights.
 */
export class Ambience {
  private wind: GainNode;
  private windF: BiquadFilterNode;
  private water: GainNode;
  private fire: GainNode;
  private firePan: StereoPannerNode;
  private battle: GainNode;
  private battlePan: StereoPannerNode;
  private roarF: BiquadFilterNode;
  private gustT = 0;
  private sc: AudioScene | null = null;
  /** 0..1 how loud the battle bed is (lets the mixer thin out single hits). */
  battleLevel = 0;

  constructor(
    private s: Synth,
    private out: AudioNode,
  ) {
    const ctx = s.ctx;
    const loop = (buf: AudioBuffer, rate = 1) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = rate;
      src.start(ctx.currentTime, Math.random() * 2);
      return src;
    };

    // wind: pink noise through a wandering band
    this.windF = ctx.createBiquadFilter();
    this.windF.type = 'bandpass';
    this.windF.frequency.value = 420;
    this.windF.Q.value = 0.8;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0.02;
    loop(s.pink).connect(this.windF).connect(this.wind).connect(out);

    // water: a babbling band whose centre is shaken by slow brown noise
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 1100;
    wf.Q.value = 1.4;
    const mod = loop(s.brown, 0.03);
    const mg = ctx.createGain();
    mg.gain.value = 500;
    mod.connect(mg).connect(wf.frequency);
    const wlow = ctx.createBiquadFilter();
    wlow.type = 'lowpass';
    wlow.frequency.value = 420;
    const wlg = ctx.createGain();
    wlg.gain.value = 0.6;
    this.water = ctx.createGain();
    this.water.gain.value = 0;
    const wsrc = loop(s.pink, 0.9);
    wsrc.connect(wf).connect(this.water);
    wsrc.connect(wlow).connect(wlg).connect(this.water);
    this.water.connect(out);

    // fire: a low roar under the crackles
    this.firePan = ctx.createStereoPanner();
    this.firePan.connect(out);
    const ff = ctx.createBiquadFilter();
    ff.type = 'lowpass';
    ff.frequency.value = 380;
    this.fire = ctx.createGain();
    this.fire.gain.value = 0;
    loop(s.brown, 0.8).connect(ff).connect(this.fire).connect(this.firePan);

    // battle bed: a shouting roar plus a pre-rendered clatter of steel and shields
    this.battlePan = ctx.createStereoPanner();
    this.battlePan.connect(out);
    this.battle = ctx.createGain();
    this.battle.gain.value = 0;
    this.battle.connect(this.battlePan);
    this.roarF = ctx.createBiquadFilter();
    this.roarF.type = 'bandpass';
    this.roarF.frequency.value = 650;
    this.roarF.Q.value = 1.2;
    const roar2 = ctx.createBiquadFilter();
    roar2.type = 'bandpass';
    roar2.frequency.value = 1150;
    roar2.Q.value = 2;
    const rg = ctx.createGain();
    rg.gain.value = 0.9;
    const rsrc = loop(s.pink, 0.7);
    rsrc.connect(this.roarF).connect(rg).connect(this.battle);
    rsrc.connect(roar2).connect(rg);
    const clatter = loop(this.renderClatter(), 1);
    const cg = ctx.createGain();
    cg.gain.value = 0.8;
    clatter.connect(cg).connect(this.battle);
  }

  /** Four seconds of distant melee, rendered once: ringing steel, shield thumps, scuffs. */
  private renderClatter() {
    const ctx = this.s.ctx;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 4);
    const buf = ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0),
      R = buf.getChannelData(1);
    const add = (t0: number, f: number, decay: number, amp: number, pan: number, noise: number) => {
      const start = Math.floor(t0 * sr);
      const n = Math.floor(decay * 5 * sr);
      const partials = noise > 0.5 ? [[1, 1]] : [
        [1, 1],
        [2.76, 0.5],
        [5.4, 0.25],
      ];
      const gl = amp * (1 - pan) * 0.5,
        gr = amp * (1 + pan) * 0.5;
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const e = Math.exp(-t / decay);
        let v = 0;
        for (const [r, a] of partials) v += Math.sin(2 * Math.PI * f * r * t) * a;
        // a scuff of noise at the head of each hit
        lp += ((Math.random() * 2 - 1) - lp) * (noise > 0.5 ? 0.08 : 0.5);
        v = v * (1 - noise) + lp * noise * 3;
        const k = (start + i) % len;
        L[k] += v * e * gl;
        R[k] += v * e * gr;
      }
    };
    for (let i = 0; i < 4 * 70; i++) {
      const t = Math.random() * 4;
      const pan = rand(-0.8, 0.8);
      const r = Math.random();
      if (r < 0.45) add(t, rand(1400, 3600), rand(0.015, 0.06), rand(0.02, 0.06), pan, 0.25); // steel
      else if (r < 0.75) add(t, rand(110, 260), rand(0.02, 0.05), rand(0.05, 0.12), pan, 0.6); // shield / body
      else add(t, rand(300, 800), rand(0.01, 0.03), rand(0.03, 0.08), pan, 0.9); // scuffs, footfalls
    }
    return buf;
  }

  /** Update the beds to the scene (4 Hz). */
  follow(sc: AudioScene) {
    this.sc = sc;
    const t = this.s.ctx.currentTime;
    const storm = sc.storm === 'raging' ? 1 : sc.storm === 'gathering' ? 0.4 : 0;
    this.wind.gain.setTargetAtTime(0.012 + 0.05 * sc.height + 0.05 * storm, t, 1.2);
    this.water.gain.setTargetAtTime(0.11 * sc.water, t, 0.8);
    this.fire.gain.setTargetAtTime(0.11 * sc.fire, t, 0.5);
    this.firePan.pan.setTargetAtTime(sc.firePan * 0.7, t, 0.3);
    // the bed fades in from a handful of fighters and is full by forty
    const b = clamp01((sc.fight - 3) / 35);
    this.battleLevel = b;
    this.battle.gain.setTargetAtTime(0.16 * Math.sqrt(b), t, 0.6);
    this.battlePan.pan.setTargetAtTime(sc.fightPan * 0.6, t, 0.5);
    this.roarF.frequency.setTargetAtTime(550 + 250 * b, t, 1);
  }

  /** Random critters and pops, called every ~120 ms. */
  tick(dt: number) {
    const sc = this.sc;
    if (!sc) return;
    const ctx = this.s.ctx;
    const t = ctx.currentTime + 0.02;
    const night = 1 - sc.light;
    // gusts: the wind's band and level wander every few seconds
    this.gustT -= dt;
    if (this.gustT <= 0) {
      this.gustT = rand(1.5, 4.5);
      this.windF.frequency.setTargetAtTime(rand(280, 700) * (1 + sc.height * 0.6), t, rand(0.6, 1.6));
    }
    const p = (perSec: number) => Math.random() < perSec * dt;
    // birds by day, more in the woods
    if (sc.light > 0.6 && p(0.12 + 0.6 * sc.trees)) this.bird(t, sc.light);
    // crickets after dusk in the grass
    if (night > 0.45) {
      const n = 1 + Math.floor(sc.grass * 3);
      for (let i = 0; i < n; i++) if (p(1.4 * (night - 0.4))) this.cricket(t + rand(0, 0.1), 0.012 * night * (0.4 + sc.grass));
      if (sc.trees > 0.08 && p(0.05 * night)) this.owl(t);
      if (sc.marsh > 0.05 && p(0.8 * sc.marsh * night)) this.frog(t);
    }
    // water: the odd plip by the bank
    if (sc.water > 0.1 && p(1.2 * sc.water)) this.plip(t, 0.025 * sc.water);
    // fire: crackles and pops
    if (sc.fire > 0.02) {
      const n = Math.floor(sc.fire * 6 * Math.random() * 2);
      for (let i = 0; i < n; i++) this.crackle(t + rand(0, 0.12), sc.fire, sc.firePan);
    }
    // the battle: distant war cries over the roar
    if (this.battleLevel > 0.1 && p(2.2 * this.battleLevel)) this.shout(t, this.battleLevel, sc.fightPan);
  }

  private panned(pan: number) {
    const p = this.s.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.out);
    return p;
  }

  bird(t: number, light = 1) {
    const out = this.panned(rand(-0.8, 0.8));
    const f = rand(2400, 4200);
    const kind = Math.random();
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const up = kind < 0.5;
      this.s.tone(out, t, { vol: 0.016 * light, f0: up ? f : f * 1.25, f1: up ? f * rand(1.15, 1.35) : f * 0.95, dur: rand(0.05, 0.1), type: 'sine', attack: 0.01, at: i * rand(0.09, 0.14) });
    }
  }

  private cricket(t: number, vol: number) {
    const out = this.panned(rand(-0.9, 0.9));
    const f = rand(4300, 4900);
    const pulses = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < pulses; i++) this.s.tone(out, t, { vol, f0: f, dur: 0.018, type: 'sine', attack: 0.003, at: i * 0.032 });
  }

  private owl(t: number) {
    const out = this.panned(rand(-0.7, 0.7));
    const f = rand(360, 420);
    this.s.tone(out, t, { vol: 0.03, f0: f, f1: f * 0.94, dur: 0.35, attack: 0.08, rev: true });
    this.s.tone(out, t, { vol: 0.025, f0: f * 1.03, f1: f * 0.92, dur: 0.6, attack: 0.1, rev: true, at: 0.55 });
  }

  private frog(t: number) {
    const out = this.panned(rand(-0.8, 0.8));
    const f = rand(90, 140);
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.s.tone(out, t, { vol: 0.018, f0: f * 1.15, f1: f, dur: 0.05, type: 'square', attack: 0.004, at: i * 0.07 });
  }

  private plip(t: number, vol: number) {
    const out = this.panned(rand(-0.6, 0.6));
    const f = rand(500, 900);
    this.s.tone(out, t, { vol, f0: f, f1: f * rand(1.8, 2.6), dur: 0.05, type: 'sine', attack: 0.003 });
  }

  private crackle(t: number, fire: number, pan: number) {
    const out = this.panned(pan * 0.7 + rand(-0.15, 0.15));
    const big = Math.random() < 0.15;
    this.s.noise(out, t, { vol: (big ? 0.12 : 0.05) * (0.4 + fire), freq: big ? rand(900, 1800) : rand(2500, 6000), dur: big ? 0.05 : 0.012, type: big ? 'bandpass' : 'highpass', q: big ? 2 : 0.7, attack: 0.001 });
  }

  private shout(t: number, level: number, pan: number) {
    const out = this.panned(pan * 0.6 + rand(-0.4, 0.4));
    const lp = this.s.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1600;
    lp.connect(out);
    const f = rand(95, 190);
    const v: Vowel = pick(['ah', 'eh', 'oh', 'uh']);
    this.s.grunt(lp, t, 0.035 * (0.5 + level), f, f * rand(0.7, 1.05), rand(0.3, 0.7), v, true);
  }
}
