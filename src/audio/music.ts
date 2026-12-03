import type { Faction } from '../core/defs';
import type { AudioScene } from './scene';
import { clamp01, pick, rand, type Synth, VOWELS, type Vowel } from './synth';

/**
 * The generative score. Three layers play over one clock and crossfade with the fighting:
 *  - explore: drone, lute and a solo melody (the faction's colour);
 *  - tension: a low string ostinato, a held dissonance and distant timpani;
 *  - combat:  war drums, a faster ostinato, and the people's own brass, horns, voices or machines.
 * Every people has its own theme (mode, chords, tempo, instruments): see docs/AUDIO.md. Night darkens
 * the mode, slows the clock and closes a filter over the whole score.
 */

type Fac = Faction;
interface Theme {
  /** Semitone offsets of the mode by day and by night. */
  day: number[];
  night: number[];
  /** Scale degrees of each bar's chord root. */
  chords: number[];
  nightChords: number[];
  bpm: number;
  /** Combat drum pattern per eighth note: 0 rest, 1 light, 2 heavy, 3 accent. */
  drums: number[];
  /** Tension timpani / frame drum pattern. */
  pulse: number[];
  /** Level trim (dB), so every theme lands at the same loudness (tools/audio-mix.mjs). */
  db?: number;
}

const THEMES: Record<Fac, Theme> = {
  crown: {
    day: [0, 2, 4, 5, 7, 9, 10], // D mixolydian: bright, a touch archaic
    night: [0, 2, 3, 5, 7, 8, 10], // D aeolian
    chords: [0, 0, 3, 4, 0, 6, 3, 4],
    nightChords: [0, 5, 3, 4, 0, 5, 6, 4],
    bpm: 76,
    drums: [3, 0, 1, 1, 2, 0, 1, 0],
    pulse: [2, 0, 0, 0, 1, 0, 0, 0],
  },
  horn: {
    day: [0, 1, 3, 5, 7, 8, 10], // D phrygian: the flat second growls
    night: [0, 1, 3, 5, 6, 8, 10], // locrian-dark
    chords: [0, 0, 1, 0, 0, 0, 6, 1],
    nightChords: [0, 0, 6, 1, 0, 5, 6, 1],
    bpm: 72,
    drums: [3, 0, 2, 0, 3, 1, 2, 1],
    pulse: [2, 0, 0, 1, 2, 0, 0, 0],
  },
  wild: {
    day: [0, 2, 4, 6, 7, 9, 11], // D lydian: open, green, a little strange
    night: [0, 2, 3, 5, 7, 9, 10], // D dorian
    chords: [0, 0, 4, 4, 5, 5, 3, 4],
    nightChords: [0, 3, 0, 5, 0, 3, 6, 4],
    bpm: 80,
    drums: [3, 1, 0, 1, 2, 1, 1, 1],
    pulse: [1, 0, 1, 0, 1, 0, 0, 1],
  },
  well: {
    day: [0, 2, 3, 5, 7, 9, 10], // D dorian: measured, like water in a channel
    night: [0, 2, 3, 5, 7, 8, 10], // D aeolian
    chords: [0, 0, 3, 3, 4, 4, 0, 6],
    nightChords: [0, 5, 0, 3, 0, 5, 6, 4],
    bpm: 68,
    drums: [3, 0, 0, 1, 2, 0, 0, 1],
    pulse: [2, 0, 1, 0, 2, 0, 1, 0],
  },
  rime: {
    day: [0, 1, 4, 5, 7, 8, 10], // D phrygian dominant: exotic, a half step that won't settle
    night: [0, 1, 3, 5, 6, 8, 10], // locrian
    chords: [0, 0, 1, 0, 5, 5, 1, 0],
    nightChords: [0, 1, 0, 4, 0, 1, 5, 0],
    bpm: 62, // a resting heart
    drums: [3, 0, 1, 0, 2, 0, 1, 1],
    pulse: [2, 0, 0, 0, 2, 0, 0, 0],
    db: 3.5,
  },
  coin: {
    day: [0, 2, 3, 5, 7, 8, 10], // D aeolian: a solemn march
    night: [0, 2, 3, 5, 7, 8, 10],
    chords: [0, 0, 5, 5, 2, 2, 6, 4],
    nightChords: [0, 3, 5, 4, 0, 3, 4, 4],
    bpm: 72,
    drums: [3, 0, 1, 1, 2, 0, 1, 1],
    pulse: [2, 0, 1, 0, 2, 0, 1, 0],
    db: 1,
  },
};


const D2 = 73.42;

export class Score {
  readonly out: GainNode;
  private explore: GainNode;
  private tension: GainNode;
  private combat: GainNode;
  private filter: BiquadFilterNode;
  /** The theme's level trim. */
  private trim: GainNode;
  private duck: GainNode;
  private stingBus: GainNode;
  private nextT = 0;
  private step = 0;
  private melody = 7;
  /** Smoothed intensity: 0 explore, 1 tension, 2 combat. */
  level = 0;
  private holdCombat = 0;
  private holdTension = 0;
  private bpm = 76;
  private ended = false;
  private faction: Fac = 'crown';

  constructor(
    private s: Synth,
    bus: AudioNode,
    /** Where the end-of-war stingers go (not muted with the score). */
    stingOut: AudioNode,
  ) {
    const ctx = s.ctx;
    this.out = ctx.createGain();
    this.duck = ctx.createGain();
    this.trim = ctx.createGain();
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 9000;
    this.filter.Q.value = 0.4;
    this.explore = ctx.createGain();
    this.tension = ctx.createGain();
    this.tension.gain.value = 0;
    this.combat = ctx.createGain();
    this.combat.gain.value = 0;
    for (const g of [this.explore, this.tension, this.combat]) g.connect(this.filter);
    this.filter.connect(this.trim).connect(this.duck).connect(this.out).connect(bus);
    this.stingBus = ctx.createGain();
    this.stingBus.gain.value = 0.5;
    this.stingBus.connect(stingOut);
    this.nextT = ctx.currentTime + 0.4;
  }

  /** Briefly lower the score (to `depth`) under a call or an alert. */
  duckFor(sec: number, depth = 0.6) {
    const t = this.s.ctx.currentTime;
    this.duck.gain.cancelScheduledValues(t);
    this.duck.gain.setTargetAtTime(depth, t, 0.05);
    this.duck.gain.setTargetAtTime(1, t + sec, 0.4);
  }

  /** Follow the battle: called a few times a second with the latest scene. */
  follow(sc: AudioScene, dt: number) {
    const ctx = this.s.ctx;
    const t = ctx.currentTime;
    this.faction = sc.faction;
    if (sc.state === 'won' || sc.state === 'lost') {
      if (!this.ended) {
        this.ended = true;
        this.out.gain.setTargetAtTime(0.0001, t, 0.6);
      }
      return;
    }
    if (this.ended) {
      this.ended = false;
      this.out.gain.setTargetAtTime(1, t, 1);
    }
    // up quickly, down slowly; the music should not flap with every skirmish
    if (sc.fight >= 3) this.holdCombat = 9;
    if (sc.tension > 0.3 || sc.fight >= 1) this.holdTension = 7;
    this.holdCombat -= dt;
    this.holdTension -= dt;
    const want = this.holdCombat > 0 ? 2 : this.holdTension > 0 ? Math.max(1, sc.tension) : 0;
    const k = want > this.level ? 1.2 : 0.18;
    this.level += (want - this.level) * Math.min(1, dt * k);
    const L = this.level;
    this.explore.gain.setTargetAtTime(L < 1 ? 1 - 0.35 * L : 0.65 - 0.4 * (L - 1), t, 0.6);
    this.tension.gain.setTargetAtTime(L < 1 ? L : 1 - 0.3 * (L - 1), t, 0.6);
    this.combat.gain.setTargetAtTime(clamp01(L - 1), t, 0.4);
    const night = 1 - sc.light;
    this.night = night;
    this.filter.frequency.setTargetAtTime(9000 - 6800 * night + 1500 * clamp01(L - 1), t, 1.5);
    const theme = THEMES[sc.faction];
    this.trim.gain.setTargetAtTime(Math.pow(10, (theme.db ?? 0) / 20), t, 0.5);
    this.bpm = theme.bpm - 8 * night + 18 * clamp01(L - 1) + 6 * clamp01(L);
  }

  schedule(on: boolean) {
    const ctx = this.s.ctx;
    if (!on || this.ended) {
      this.nextT = Math.max(this.nextT, ctx.currentTime + 0.2);
      return;
    }
    if (this.nextT < ctx.currentTime - 1) this.nextT = ctx.currentTime + 0.1;
    while (this.nextT < ctx.currentTime + 0.5) {
      this.eighth(this.nextT);
      this.step++;
      this.nextT += 30 / this.bpm;
    }
  }

  private night = 0;

  private note(deg: number, oct = 0) {
    const th = THEMES[this.faction];
    const sc = this.night > 0.5 ? th.night : th.day;
    const o = Math.floor(deg / 7);
    return D2 * Math.pow(2, (sc[((deg % 7) + 7) % 7] + 12 * (o + oct)) / 12);
  }

  /** One eighth note of all three layers. */
  private eighth(t: number) {
    const th = THEMES[this.faction];
    const e = this.step % 8;
    const bar = Math.floor(this.step / 8);
    const chords = this.night > 0.5 ? th.nightChords : th.chords;
    const root = chords[bar % chords.length];
    const spb = 60 / this.bpm;
    const L = this.level;
    const horn = this.faction === 'horn';
    const wild = this.faction === 'wild';
    const dark = this.night > 0.5;
    // the newer peoples arrange their own explore and combat layers
    const own = this.faction === 'rime' ? this.swarm : this.faction === 'coin' ? this.company : this.faction === 'well' ? this.council : null;
    if (own) own.call(this, t, e, bar, root, spb, dark);
    else this.oldGuard(t, e, bar, root, spb, dark);

    // ---- tension layer ----
    if (L > 0.05) {
      // low strings: root and flat-second / fifth, spiccato eighths
      const st = e % 2 === 0 ? this.note(root, 0) : this.note(root + (e === 7 ? 1 : 4), 0);
      this.strings(this.tension, t, st, spb * 0.45, 0.04);
      if (th.pulse[e]) this.timpani(this.tension, t, this.note(root, -1) * 2, 0.08 * th.pulse[e]);
      if (e === 0 && bar % 2 === 0) {
        // a held dissonance that will not resolve
        const hi = [this.note(root + 4, 1), this.note(root + 4, 1) * Math.pow(2, 1 / 12)];
        if (horn) this.lowHorn(this.tension, t, this.note(root + 1, -1) * 2, spb * 8, 0.035);
        else if (this.faction === 'rime') this.breathPad(this.tension, t, hi[0], spb * 8, 0.05);
        else this.choir(this.tension, t, hi, spb * 8, 0.012, 'oo');
      }
    }

    // ---- combat layer ----
    if (L > 1.05 && !own) {
      const d = th.drums[e];
      if (horn) {
        if (d >= 2) this.taiko(this.combat, t, d === 3 ? 0.4 : 0.26, 55);
        if (d === 1) this.taiko(this.combat, t, 0.14, 95);
        if (Math.random() < 0.3) this.taiko(this.combat, t + spb * 0.25, 0.08, 120);
        if (e === 0 && bar % 2 === 0) {
          this.lowHorn(this.combat, t, this.note(root), spb * 3, 0.09, true);
          this.lowHorn(this.combat, t, this.note(root + 4), spb * 3, 0.06, true);
        }
        if (e === 4 && bar % 2 === 1) this.lowHorn(this.combat, t, this.note(root + 3), spb * 1.5, 0.07, true);
        // growled war chant on the off-bars
        if (e === 0 && bar % 4 === 3) this.choir(this.combat, t, [this.note(root, 1)], spb * 2, 0.03, 'oh', 0.5);
      } else if (wild) {
        // hand drums and rattles, a darting pipe, a choir that rises like wind in leaves
        if (d >= 2) this.taiko(this.combat, t, d === 3 ? 0.24 : 0.16, 85);
        if (d === 1) this.taiko(this.combat, t, 0.08, 150);
        this.shaker(this.combat, t, 0.03);
        if (Math.random() < 0.35) this.shaker(this.combat, t + spb * 0.25, 0.02);
        if (e % 2 === 0 && Math.random() < 0.7) this.flute(this.combat, t, this.note(root + pick([0, 2, 4, 7, 9]), 2), spb * 0.45, 0.04, 7);
        if (e === 0 && bar % 2 === 0) this.choir(this.combat, t, [this.note(root, 1), this.note(root + 4, 1), this.note(root + 6, 1)], spb * 8, 0.022, 'oo', 0.4);
      } else {
        if (d >= 2) this.timpani(this.combat, t, this.note(root, -1) * 2, d === 3 ? 0.22 : 0.15);
        if (d === 1 || d === 3) this.snare(this.combat, t, d === 3 ? 0.07 : 0.045);
        if (e === 7) this.snare(this.combat, t + spb * 0.25, 0.035);
        // brass: a rising call, then held fifths
        if (bar % 2 === 0 && (e === 0 || e === 1 || e === 2)) this.brass(this.combat, t, this.note(root + [0, 2, 4][e], 1), spb * (e === 2 ? 1.4 : 0.45), 0.06);
        if (bar % 2 === 1 && e === 0) {
          this.brass(this.combat, t, this.note(root + 4, 1), spb * 3.5, 0.045);
          this.brass(this.combat, t, this.note(root, 1), spb * 3.5, 0.045);
        }
        if (e === 0) this.choir(this.combat, t, [this.note(root, 2), this.note(root + 4, 1)], spb * 4, 0.018, 'ah');
      }
      // driving ostinato an octave up
      this.strings(this.combat, t, this.note(root + (e % 4 === 3 ? 2 : 0), 1), spb * 0.4, 0.03);
    }
  }


  /** The explore layer of the first three peoples (the Empire, the Gnash, the Night Elms). */
  private oldGuard(t: number, e: number, bar: number, root: number, spb: number, dark: boolean) {
    const horn = this.faction === 'horn';
    const wild = this.faction === 'wild';
    if (e === 0) {
      if (horn) {
        this.lowHorn(this.explore, t, this.note(root), spb * 4, 0.05);
        if (bar % 2 === 0) this.lowHorn(this.explore, t, this.note(root + 4, -1), spb * 8, 0.03);
      } else if (wild) {
        this.choir(this.explore, t, [this.note(root, 1), this.note(root + 4, 1)], spb * 4, 0.018, 'oo', 0.5);
        this.pad(this.explore, t, this.note(root), spb * 4, 0.025);
      } else {
        this.choir(this.explore, t, [this.note(root, 1), this.note(root + 2, 1), this.note(root + 4, 1)], spb * 4, 0.022, dark ? 'oo' : 'ah');
        this.pad(this.explore, t, this.note(root), spb * 4, 0.035);
      }
    }
    if (horn) {
      // frame drum heartbeat, a sparse bone-flute line
      if (e === 0 || e === 3) this.taiko(this.explore, t, e === 0 ? 0.16 : 0.08, 62);
      if (e === 6 && !dark) this.shaker(this.explore, t, 0.025);
      if (bar % 4 >= 2 && e % 2 === 0 && Math.random() < (dark ? 0.25 : 0.45)) {
        this.melody = Math.max(3, Math.min(11, this.melody + pick([-2, -1, -1, 1, 1, 2])));
        this.flute(this.explore, t, this.note(this.melody, 1), spb * (Math.random() < 0.4 ? 2 : 1), 0.045, 3);
      }
    } else if (wild) {
      // a harp on the off-beats, seed-pod shakers, birdlike pipes
      if (e % 2 === 1 || !dark) this.pluck(this.explore, t, this.note(root + [0, 4, 7, 9, 11, 9, 7, 4][e], 1), dark ? 0.04 : 0.055);
      if (!dark && e % 2 === 1) this.shaker(this.explore, t, 0.012);
      if (bar % 4 >= 1 && Math.random() < (dark ? 0.2 : 0.5)) {
        this.melody = Math.max(5, Math.min(16, this.melody + pick([-3, -1, 1, 1, 2, 3])));
        if (dark) this.choir(this.explore, t, [this.note(this.melody, 1)], spb * 2, 0.016, 'oo');
        else this.flute(this.explore, t, this.note(this.melody, 2), spb * (Math.random() < 0.5 ? 0.5 : 1.5), 0.045, 6.5);
      }
    } else {
      // lute arpeggio by day; by night it thins to the downbeats
      if (!dark || e % 4 === 0) this.pluck(this.explore, t, this.note(root + [0, 2, 4, 7, 4, 2, 7, 9][e], 1), dark ? 0.05 : 0.07);
      if (e === 0) this.timpani(this.explore, t, this.note(root, -1) * 2, 0.07);
      if (bar % 8 >= 4 && e % 2 === 0 && Math.random() < (dark ? 0.4 : 0.65)) {
        this.melody = Math.max(4, Math.min(14, this.melody + pick([-2, -1, -1, 1, 1, 2])));
        if (dark) this.choir(this.explore, t, [this.note(this.melody, 2)], spb * 2, 0.02, 'oo');
        else this.flute(this.explore, t, this.note(this.melody, 2), spb * (Math.random() < 0.3 ? 2 : 1), 0.05, 5);
      }
    }
  }

  /**
   * The Rimeswarm (an homage to a certain hive's music: organic, alien, pulsing). A heartbeat under
   * a breathing pad and a detuned drone, wet chirps, a wailing line that slides between notes; in
   * combat the heart races, the chirps swarm and a low growl answers in minor seconds.
   */
  private swarm(t: number, e: number, bar: number, root: number, spb: number, dark: boolean) {
    const L = this.level;
    if (e === 0) {
      this.pad(this.explore, t, this.note(root), spb * 4, 0.04, 16);
      if (bar % 2 === 0) this.breathPad(this.explore, t, this.note(root + 4, 1), spb * 8, 0.05);
    }
    if (e === 0 || (e === 4 && !dark)) this.heartbeat(this.explore, t, e === 0 ? 0.15 : 0.09);
    if (e % 2 === 1 && Math.random() < 0.25) this.bloop(this.explore, t, this.note(root + pick([0, 2, 4]), 2), 0.03);
    if (bar % 4 >= 2 && e % 4 === 0 && Math.random() < (dark ? 0.35 : 0.55)) {
      this.melody = Math.max(3, Math.min(11, this.melody + pick([-2, -1, 1, 1, 2])));
      this.wail(this.explore, t, this.note(this.melody, 1), spb * 2, 0.04);
    }
    if (L <= 1.05) return;
    const d = THEMES.rime.drums[e];
    if (d >= 2) this.heartbeat(this.combat, t, d === 3 ? 0.32 : 0.22, 44);
    if (d === 1) this.taiko(this.combat, t, 0.1, 85);
    if (Math.random() < 0.6) this.bloop(this.combat, t + spb * 0.25 * Math.floor(Math.random() * 2), this.note(root + pick([0, 1, 4]), 1), 0.04);
    if (e === 0 && bar % 2 === 0) this.choir(this.combat, t, [this.note(root), this.note(root) * Math.pow(2, 1 / 12)], spb * 4, 0.026, 'uh', 0.4);
    if (e === 0 && bar % 4 === 2) this.breathPad(this.combat, t, this.note(root + 4, 1), spb * 8, 0.06);
    this.strings(this.combat, t, this.note(root + (e % 4 === 3 ? 1 : 0), 0), spb * 0.4, 0.035);
  }

  /**
   * The Company of Zeroes (an homage to a certain war film's company: martial, brass and drums). A
   * brass chorale over a soft field snare, a lone trumpet; in combat a bass drum and snare rolls drive
   * low brass stabs and a held chorale.
   */
  private company(t: number, e: number, bar: number, root: number, spb: number, dark: boolean) {
    const L = this.level;
    if (e === 0) {
      this.chorale(this.explore, t, [this.note(root), this.note(root + 2), this.note(root + 4)], spb * 4, 0.03);
      if (bar % 2 === 0) this.chorale(this.explore, t, [this.note(root, -1)], spb * 8, 0.025);
    }
    if ([0, 2, 3, 4, 6].includes(e) && (!dark || e % 4 === 0)) this.fieldSnare(this.explore, t, e % 4 === 0 ? 0.032 : 0.018);
    if (bar % 8 >= 4 && e % 2 === 0 && Math.random() < (dark ? 0.35 : 0.55)) {
      this.melody = Math.max(4, Math.min(11, this.melody + pick([-2, -1, -1, 1, 1, 2])));
      this.brass(this.explore, t, this.note(this.melody, 1), spb * (Math.random() < 0.4 ? 2 : 1), 0.045, 3.5);
    }
    if (L <= 1.05) return;
    const d = THEMES.coin.drums[e];
    if (d >= 2) this.bassDrum(this.combat, t, d === 3 ? 0.3 : 0.2);
    if (d === 1 || d === 3) this.fieldSnare(this.combat, t, d === 3 ? 0.06 : 0.04);
    if (e === 7) for (let i = 0; i < 4; i++) this.fieldSnare(this.combat, t + (i * spb) / 8, 0.025 + i * 0.01);
    if (bar % 2 === 0 && (e === 0 || e === 3)) for (const n of [root, root + 4]) this.brass(this.combat, t, this.note(n), spb * 0.6, 0.045, 4);
    if (bar % 2 === 1 && e === 0) this.chorale(this.combat, t, [this.note(root), this.note(root + 2), this.note(root + 4)], spb * 3.5, 0.04);
    if (e === 0 && bar % 4 === 0) this.timpani(this.combat, t, this.note(root, -1) * 2, 0.18);
    this.strings(this.combat, t, this.note(root, 0), spb * 0.4, 0.03);
  }

  /**
   * The Supreme Council (an homage to a certain commander's score: vast, mechanical, choral). A wide
   * choir over a deep pad and a clockwork ostinato of muted metal; in combat the machine drives
   * strings in two octaves, anvils fall on the beat and the choir sings power chords.
   */
  private council(t: number, e: number, bar: number, root: number, spb: number, dark: boolean) {
    const L = this.level;
    if (e === 0 && bar % 2 === 0) {
      this.choir(this.explore, t, [this.note(root, 1), this.note(root + 2, 1), this.note(root + 4, 1)], spb * 8, 0.027, dark ? 'oo' : 'ah', 0.4);
      this.pad(this.explore, t, this.note(root), spb * 8, 0.055);
    }
    this.tick(this.explore, t, this.note(root + [0, 4, 2, 4, 0, 4, 2, 6][e], 2), e % 4 === 0 ? 0.04 : 0.024);
    if (e === 0 && bar % 4 === 0) this.anvil(this.explore, t, 0.11);
    if (L <= 1.05) return;
    const d = THEMES.well.drums[e];
    if (d >= 2) this.anvil(this.combat, t, d === 3 ? 0.3 : 0.2);
    if (d === 1) this.tick(this.combat, t, this.note(root, 2), 0.04);
    const os = this.note(root + [0, 0, 4, 0, 0, 4, 2, 4][e], 0);
    this.strings(this.combat, t, os, spb * 0.4, 0.04);
    this.strings(this.combat, t, os * 2, spb * 0.4, 0.022);
    if (e === 0 && bar % 2 === 0) this.choir(this.combat, t, [this.note(root, 1), this.note(root + 4, 1), this.note(root + 7, 1)], spb * 8, 0.03, 'ah', 0.2);
    if (e === 0 && bar % 2 === 1) this.lowHorn(this.combat, t, this.note(root), spb * 4, 0.06, true);
  }

  /** A held swell of breath: noise through formants that open from "oo" to "ah", over a faint tone. */
  private breathPad(out: AudioNode, t: number, f: number, dur: number, vol: number) {
    const ctx = this.s.ctx;
    const g = ctx.createGain();
    this.env(g, t, vol, dur * 0.45, dur);
    g.connect(out);
    g.connect(this.s.revSend);
    const src = ctx.createBufferSource();
    src.buffer = this.s.pink;
    VOWELS.oo.forEach(([fc, a], i) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 7;
      bp.frequency.setValueAtTime(fc, t);
      bp.frequency.linearRampToValueAtTime(VOWELS.ah[i][0], t + dur * 0.6);
      const fg = ctx.createGain();
      fg.gain.value = a * 3;
      src.connect(bp).connect(fg).connect(g);
    });
    src.loop = true;
    src.start(t, rand(0, 2));
    src.stop(t + dur + 0.1);
    this.s.tone(out, t, { vol: vol * 0.15, f0: f, f1: f * 1.01, dur, type: 'sine', attack: dur * 0.4 });
  }

  /** Lub-dub. */
  private heartbeat(out: AudioNode, t: number, vol: number, f = 48) {
    for (const [at, v] of [
      [0, 1],
      [0.16, 0.65],
    ]) {
      this.s.tone(out, t, { vol: vol * v, f0: f * 1.6, f1: f, dur: 0.35, type: 'sine', attack: 0.012, at });
      this.s.noise(out, t, { vol: vol * v * 0.4, freq: 180, dur: 0.12, type: 'lowpass', color: 'brown', at });
    }
  }

  /** A wet chirp: a sine that drops fast, with a resonant smack of noise. */
  private bloop(out: AudioNode, t: number, f: number, vol: number) {
    this.s.tone(out, t, { vol, f0: f * 2, f1: f, dur: 0.14, type: 'sine', attack: 0.004, rev: true });
    this.s.noise(out, t, { vol: vol * 0.5, freq: f * 2, sweep: f, dur: 0.08, type: 'bandpass', q: 6 });
  }

  /** An alien wail: a sine that slides into its note and bends with a slow, deep vibrato. */
  private wail(out: AudioNode, t: number, f: number, dur: number, vol: number) {
    const ctx = this.s.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f * 0.94, t);
    o.frequency.exponentialRampToValueAtTime(f, t + dur * 0.25);
    const vib = ctx.createOscillator();
    vib.frequency.value = 3.2;
    const vg = ctx.createGain();
    vg.gain.value = f * 0.018;
    vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    this.env(g, t, vol, dur * 0.3, dur);
    o.connect(g).connect(out);
    g.connect(this.s.revSend);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.05);
    vib.stop(t + dur + 0.05);
  }

  /** Massed horns: each note two soft saws, closed down to a warm hum. */
  private chorale(out: AudioNode, t: number, notes: number[], dur: number, vol: number) {
    const ctx = this.s.ctx;
    const g = ctx.createGain();
    this.env(g, t, vol, Math.min(0.5, dur * 0.25), dur);
    g.connect(out);
    g.connect(this.s.revSend);
    for (const f of notes) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.min(1800, f * 2.5);
      lp.Q.value = 0.7;
      lp.connect(g);
      for (const det of [-5, 5]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
    }
  }

  /** A tight field snare: the head and its wires, no ring. */
  private fieldSnare(out: AudioNode, t: number, vol: number) {
    this.s.noise(out, t, { vol, freq: 2200, dur: 0.07, type: 'bandpass', q: 1 });
    this.s.tone(out, t, { vol: vol * 0.6, f0: 240, f1: 190, dur: 0.04, type: 'triangle', attack: 0.002 });
  }

  private bassDrum(out: AudioNode, t: number, vol: number) {
    this.s.tone(out, t, { vol, f0: 75, f1: 45, dur: 0.4, type: 'sine', attack: 0.004, rev: true });
    this.s.noise(out, t, { vol: vol * 0.5, freq: 200, dur: 0.1, type: 'lowpass', color: 'brown' });
  }

  /** Clockwork: a muted metal tick. */
  private tick(out: AudioNode, t: number, f: number, vol: number) {
    this.s.tone(out, t, { vol, f0: f, dur: 0.06, type: 'triangle', attack: 0.001 });
    this.s.noise(out, t, { vol: vol * 0.5, freq: f * 2, dur: 0.02, type: 'bandpass', q: 4 });
  }

  /** A great hammer on a great anvil, far off: a low drum and a dull ring. */
  private anvil(out: AudioNode, t: number, vol: number) {
    this.taiko(out, t, vol, 45);
    this.s.ring(out, t, vol * 0.12, rand(210, 240), [
      [1, 1, 0.6],
      [2.76, 0.3, 0.3],
    ], true);
  }

  // ---- instruments ----------------------------------------------------------

  private env(g: GainNode, t: number, vol: number, a: number, dur: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + Math.max(a, dur * 0.7));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
  }

  private pad(out: AudioNode, t: number, f: number, dur: number, vol: number, spread = 6) {
    const ctx = this.s.ctx;
    const g = ctx.createGain();
    this.env(g, t, vol, dur * 0.3, dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.connect(g).connect(out);
    g.connect(this.s.revSend);
    for (const det of [-spread, spread]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }

  /** A small choir: detuned saws with vibrato through vowel formants. */
  private choir(out: AudioNode, t: number, notes: number[], dur: number, vol: number, vowel: Vowel, attack = 0.35) {
    const ctx = this.s.ctx;
    const g = ctx.createGain();
    this.env(g, t, vol, Math.min(dur * 0.5, attack * dur), dur);
    const sum = ctx.createGain();
    for (const [fc, a] of VOWELS[vowel]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fc;
      bp.Q.value = 5;
      const fg = ctx.createGain();
      fg.gain.value = a * 3;
      sum.connect(bp).connect(fg).connect(g);
    }
    g.connect(out);
    g.connect(this.s.revSend);
    const vib = ctx.createOscillator();
    vib.frequency.value = rand(4.6, 5.6);
    vib.start(t);
    vib.stop(t + dur + 0.1);
    for (const f of notes)
      for (const det of [-9, 0, 8]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det + rand(-3, 3);
        const vg = ctx.createGain();
        vg.gain.value = f * 0.006;
        vib.connect(vg).connect(o.frequency);
        o.connect(sum);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
  }

  /** Brass: bright saws whose filter blooms on the attack. */
  private brass(out: AudioNode, t: number, f: number, dur: number, vol: number, bloom = 7) {
    const ctx = this.s.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(f * 1.5, t);
    lp.frequency.exponentialRampToValueAtTime(f * bloom, t + 0.07);
    lp.frequency.exponentialRampToValueAtTime(f * Math.min(3.5, bloom * 0.6), t + Math.min(dur, 0.5));
    const g = ctx.createGain();
    this.env(g, t, vol, 0.04, dur);
    lp.connect(g).connect(out);
    g.connect(this.s.revSend);
    for (const det of [-5, 5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.985, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  /** A low war horn that scoops up into its note. */
  private lowHorn(out: AudioNode, t: number, f: number, dur: number, vol: number, blast = false) {
    const ctx = this.s.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(f * 2, t);
    lp.frequency.linearRampToValueAtTime(f * (blast ? 6 : 3.5), t + (blast ? 0.12 : dur * 0.4));
    lp.frequency.linearRampToValueAtTime(f * 2.2, t + dur);
    const g = ctx.createGain();
    this.env(g, t, vol, blast ? 0.08 : dur * 0.35, dur);
    lp.connect(g).connect(out);
    g.connect(this.s.revSend);
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.93, t);
      o.frequency.exponentialRampToValueAtTime(f, t + (blast ? 0.12 : 0.3));
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  private pluck(out: AudioNode, t: number, f: number, vol: number) {
    const ctx = this.s.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2.01;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    const g2 = ctx.createGain();
    g2.gain.value = 0.3;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(out);
    g.connect(this.s.revSend);
    o.start(t);
    o2.start(t);
    o.stop(t + 0.75);
    o2.stop(t + 0.75);
  }

  private flute(out: AudioNode, t: number, f: number, dur: number, vol: number, vibHz: number) {
    const ctx = this.s.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const vib = ctx.createOscillator();
    vib.frequency.value = vibHz;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(f * 0.008, t + dur * 0.6);
    vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    this.env(g, t, vol, 0.07, dur);
    o.connect(g).connect(out);
    g.connect(this.s.revSend);
    // breath
    this.s.noise(out, t, { vol: vol * 0.25, freq: f * 2, dur: 0.12, type: 'bandpass', q: 3 });
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.05);
    vib.stop(t + dur + 0.05);
  }

  private strings(out: AudioNode, t: number, f: number, dur: number, vol: number) {
    const ctx = this.s.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(2400, f * 6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(out);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  private timpani(out: AudioNode, t: number, f: number, vol: number) {
    this.s.tone(out, t, { vol, f0: f * 1.04, f1: f, dur: 0.9, type: 'sine', attack: 0.004, rev: true });
    this.s.tone(out, t, { vol: vol * 0.4, f0: f * 1.5, f1: f * 1.48, dur: 0.5, type: 'sine', attack: 0.004 });
    this.s.noise(out, t, { vol: vol * 0.6, freq: 300, dur: 0.12, type: 'lowpass', color: 'brown' });
  }

  /** A big hide drum (Tuskborn); `f` is the head's fundamental. */
  private taiko(out: AudioNode, t: number, vol: number, f: number) {
    this.s.tone(out, t, { vol, f0: f * 1.8, f1: f, dur: 0.5, type: 'sine', attack: 0.003, rev: true });
    this.s.noise(out, t, { vol: vol * 0.7, freq: 260, dur: 0.18, type: 'lowpass', color: 'brown' });
    this.s.noise(out, t, { vol: vol * 0.15, freq: 1800, dur: 0.04, type: 'bandpass', q: 1 });
  }

  private snare(out: AudioNode, t: number, vol: number) {
    this.s.noise(out, t, { vol, freq: 1900, dur: 0.13, type: 'bandpass', q: 0.8, color: 'pink' });
    this.s.tone(out, t, { vol: vol * 0.8, f0: 220, f1: 160, dur: 0.07, type: 'triangle', attack: 0.002 });
  }

  private shaker(out: AudioNode, t: number, vol: number) {
    this.s.noise(out, t, { vol, freq: 4200, dur: 0.06, type: 'bandpass', q: 0.8, attack: 0.02, color: 'pink' });
  }

  // ---- stingers -------------------------------------------------------------

  /** A short phrase for the end of the war. Plays even with the score turned off. */
  stinger(won: boolean, faction: Fac) {
    const ctx = this.s.ctx;
    const t = ctx.currentTime + 0.05;
    const out = this.stingBus;
    this.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
    this.ended = true;
    const n = (semi: number) => D2 * 2 * Math.pow(2, semi / 12);
    if (faction === 'rime') {
      // the heart races and the swarm breathes out, or the heart slows and the breath fades
      const v = won ? 1.6 : 1.2;
      for (let i = 0; i < 8; i++) this.heartbeat(out, t + (won ? i * (0.5 - i * 0.04) : i * (0.4 + i * 0.08)), v * (won ? 0.12 + i * 0.03 : 0.3 - i * 0.03));
      this.breathPad(out, t + (won ? 1.6 : 0.2), n(won ? 4 : 1), 3, v * 0.09);
      if (won) [0, 4, 7, 12].forEach((s, i) => this.wail(out, t + 1.8 + i * 0.35, n(s + 12), 0.8, v * 0.05));
      else [7, 5, 4, 1, 0].forEach((s, i) => this.wail(out, t + 0.4 + i * 0.5, n(s), 0.9, v * 0.04));
    } else if (faction === 'coin') {
      if (won) {
        // a snare roll into the chorale's full chord
        for (let i = 0; i < 16; i++) this.fieldSnare(out, t + i * 0.06, 0.03 + i * 0.006);
        this.bassDrum(out, t + 1, 0.4);
        this.chorale(out, t + 1, [n(-12), n(0), n(4), n(7)], 2.6, 0.07);
        [7, 9, 11, 12].forEach((s, i) => this.brass(out, t + 1 + i * 0.25, n(s + 12), i === 3 ? 1.6 : 0.24, 0.08, 4));
      } else {
        // a lone trumpet over the bass drum tolling
        [7, 5, 3, 2, 0].forEach((s, i) => this.brass(out, t + i * 0.55, n(s + 12), 0.9, 0.06, 3));
        for (let i = 0; i < 3; i++) this.bassDrum(out, t + i * 1.1, 0.35 - i * 0.08);
        this.chorale(out, t + 2.6, [n(-12), n(-9)], 2.5, 0.05);
      }
    } else if (faction === 'well') {
      // anvils, then the choir: a vast chord, or a falling line as the machine winds down
      for (let i = 0; i < 3; i++) this.anvil(out, t + i * (won ? 0.3 : 0.9), won ? 0.28 + i * 0.08 : 0.4 - i * 0.08);
      if (won) {
        this.choir(out, t + 0.9, [n(-12), n(0), n(4), n(7), n(12)], 3, 0.045, 'ah', 0.15);
        this.lowHorn(out, t + 0.9, n(-12), 2.6, 0.1, true);
      } else {
        [7, 5, 3, 2, 0].forEach((s, i) => this.choir(out, t + i * 0.5, [n(s), n(s - 12)], 0.9, 0.045, 'oo', 0.25));
        for (let i = 0; i < 10; i++) this.tick(out, t + i * (0.2 + i * 0.04), n(24), 0.06);
      }
    } else if (won && faction === 'wild') {
      // pipes race up through the mode and the forest choir opens out
      [0, 2, 4, 6, 7, 9, 11, 12, 14, 16].forEach((s, i) => this.flute(out, t + i * 0.08, n(s + 12), 0.14, 0.06, 7));
      this.choir(out, t + 0.8, [n(0), n(4), n(7), n(11)], 2.8, 0.035, 'oo', 0.2);
      for (let i = 0; i < 8; i++) this.taiko(out, t + 0.5 + i * 0.04, 0.05 + i * 0.02, 90);
      this.pluck(out, t + 0.8, n(12), 0.12);
      this.pluck(out, t + 0.86, n(19), 0.1);
    } else if (!won && faction === 'wild') {
      [9, 7, 5, 3, 2].forEach((s, i) => this.flute(out, t + i * 0.45, n(s + 12), 0.5, 0.05, 4));
      this.choir(out, t + 0.3, [n(-12), n(-9)], 3.5, 0.035, 'oo', 0.4);
      for (let i = 0; i < 3; i++) this.taiko(out, t + i * 1.1, 0.2 - i * 0.05, 70);
    } else if (won) {
      if (faction === 'crown') {
        // fanfare: D–F♯–A, a turn, then the full chord with the choir
        const line: [number, number, number][] = [
          [0, 0, 0.18],
          [4, 0.2, 0.18],
          [7, 0.4, 0.3],
          [12, 0.75, 0.18],
          [11, 0.95, 0.18],
          [12, 1.15, 1.8],
        ];
        for (const [s, at, d] of line) this.brass(out, t + at, n(s + 12), d, 0.1);
        this.brass(out, t + 1.15, n(7), 1.8, 0.07);
        this.brass(out, t + 1.15, n(4), 1.8, 0.07);
        this.choir(out, t + 1.15, [n(12), n(16), n(19)], 2.6, 0.04, 'ah', 0.15);
        for (let i = 0; i < 10; i++) this.timpani(out, t + 0.6 + i * 0.05, n(-12), 0.03 + i * 0.012);
        this.timpani(out, t + 1.15, n(-12), 0.25);
      } else {
        // drums gather, then the horns roar in fifths
        for (let i = 0; i < 12; i++) this.taiko(out, t + i * (0.11 - i * 0.004), 0.08 + i * 0.025, 60 + (i % 2) * 30);
        this.taiko(out, t + 1.1, 0.5, 50);
        this.lowHorn(out, t + 1.1, n(-12), 2.2, 0.12, true);
        this.lowHorn(out, t + 1.1, n(-5), 2.2, 0.1, true);
        this.lowHorn(out, t + 1.1, n(0), 2.2, 0.07, true);
        this.choir(out, t + 1.15, [n(-12), n(-5)], 1.8, 0.05, 'oh', 0.1);
      }
    } else {
      // defeat: a falling minor line over a tolling low note
      const line = faction === 'crown' ? [7, 5, 3, 2, 0] : [7, 5, 1, 0, -2];
      line.forEach((s, i) => {
        if (faction === 'crown') this.choir(out, t + i * 0.5, [n(s)], 0.9, 0.045, 'oo', 0.25);
        else this.lowHorn(out, t + i * 0.5, n(s - 12), 0.9, 0.06);
      });
      for (let i = 0; i < 3; i++) {
        if (faction === 'crown') this.s.ring(out, t + i * 1.1, 0.06, n(-12), [[1, 1, 2.4], [2.4, 0.4, 1.4], [3.9, 0.25, 0.8], [5.4, 0.12, 0.5]], true);
        else this.taiko(out, t + i * 1.1, 0.3 - i * 0.08, 48);
      }
      this.pad(out, t + 2.5, n(-12), 2.5, 0.05);
      this.pad(out, t + 2.5, n(-9), 2.5, 0.04);
    }
  }
}
