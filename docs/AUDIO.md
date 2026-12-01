# Audio

All audio is procedural WebAudio, apart from the recorded faction voice clips in `public/voices/`. The code lives in `src/audio/`:

| File | What it does |
| --- | --- |
| `Sound.ts` | Public API (`init`, `play`, `voice`, `update`), the mixer chain, the SFX recipes and the voice handling |
| `synth.ts` | Building blocks: white, pink and brown noise, noise hits, tones, struck-metal rings, formant grunts |
| `music.ts` | `Score`: the adaptive, faction-themed score and the victory and defeat stingers |
| `calls.ts` | Wordless unit calls for each faction, in place of recorded lines |
| `ambience.ts` | `Ambience`: wind, water, fire, critters and the crowd-of-battle bed |
| `scene.ts` | `readScene`: reads the game around the camera into an `AudioScene` four times a second |

The game hook is one line in `Game.ts`'s frame loop: `this.sound.update(this, dt)`. `sound.mix` exposes the current scene, intensity and battle-bed level for debugging.

## Mixer

```
sfx bus ─ glue compressor ─┐
ambience ─ (into sfx bus)  │
music bus ─────────────────┼─ master gain ─ limiter (−4 dB, 20:1, 2 ms) ─ out
voice bus ─────────────────┘
reverb (shared hall send) ─┘
```

- The bus levels still come from `settings` (master, music, sfx, voices).
- The SFX bus has a gentle glue compressor, and the master has a brick-wall limiter in place of the old single −16 dB, 4:1 compressor.
- `sound.peak()` reports the output's peak sample. In a headless test with 250 units a side fighting on screen, the peak stayed at or below 0.16 and no sample clipped.
- Voice lines duck the score while they play.

## Music

The score has three layers on one clock and crossfades between them:

| Layer | Plays when | Content |
| --- | --- | --- |
| Explore | Always (the base layer) | Drone, lute or frame drum, a solo melody |
| Tension | Hostile armies are in sight of each other, our units or buildings were hit in the last few seconds (even off-screen), or a ley storm rages | Spiccato low strings, timpani, a held dissonance |
| Combat | Three or more units are fighting within earshot | War drums, a faster ostinato, brass or horns |

The intensity rises in about a second and falls slowly: combat holds for 9 s and tension for 7 s, so the score doesn't flap with every skirmish. The tempo rises with intensity, by up to about 24 bpm.

Each faction has its own theme:

| | Lionguard (`crown`) | Tuskborn (`horn`) |
| --- | --- | --- |
| Mode | D mixolydian | D phrygian |
| Explore | Formant choir, lute arpeggio and flute | Low war horns, a hide-drum heartbeat and a sparse bone flute |
| Combat | Timpani and snare, a rising brass call, held brass fifths | Big war drums, horn blasts in fifths, a growled chant |

The Thornwild (`wild`) got its own theme too. It uses D lydian by day and D dorian at night. Its explore layer is an "oo" choir, an off-beat harp, seed-pod shakers and birdlike pipes. Its combat layer is hand drums and rattles with darting pipe figures. It also has its own stingers and a wooden-horn alarm.

At night (`game.light` → 0) the score changes:
- The mode darkens to aeolian (Lionguard) or locrian (Tuskborn), and the chord progression changes.
- The tempo drops by up to 8 bpm.
- The lute thins to the downbeats.
- The Lionguard's flute gives way to a solo "oo" choir.
- A low-pass filter closes over the whole score, from 9 kHz by day to about 2 kHz at night.

**Stingers.** `play('victory')` and `play('defeat')` fade the score out and play a faction phrase. Lionguard victory is a brass fanfare with a choir chord and a timpani roll. Tuskborn victory is a drum roll into horns roaring in fifths. Defeat is a falling minor line over tolling bells (Lionguard) or dying drums (Tuskborn). Stingers go through the SFX bus, so they still play with the music turned off.

## Sound effects

- **Variation.** Every call gets a random pitch spread of ±10% and a 0–30 ms start jitter, so a volley isn't one flat slap. Many sounds pick from several variants and never play the same variant twice in a row:
  - **`clang`**: blade on blade, blade on shield, blade across mail, heavy chop on plate. Each uses struck-metal partials at inharmonic ratios.
  - **`thunk`**: an arrow into flesh, into timber, or glancing off armour.
- **Density control.** Each battlefield sound has a token bucket (for example, `clang` allows 14 per second with a burst of 4). Repeated hits are scaled by 1/√density and are pulled down further as the battle bed swells. 200 soldiers fighting become a bed plus a few distinct hits, not one sound looping at 60 Hz.
- **Space.**
  - The distance falloff is a smooth curve rather than linear.
  - Air absorption: a low-pass filter closes with distance.
  - Far sounds send more to the reverb, so they sit further back.
  - Sounds pan by their offset from the camera.
- **Reworked sounds:**

| Sound | Now |
| --- | --- |
| Arrows | Bow twang followed by the shaft's whistle |
| Catapult | Creak, rope snap, arm slam and whoosh |
| Siege impact (`boom`) | Crack, body, sub-bass, then rubble settling |
| Cannon | Rolling echo tail |
| Building collapse | A two-and-a-half-second sequence: timber groan, cracks, the fall, a thud, then debris patter |
| Deaths | Formant shouts with randomised voice pitch and vowel, then the body falling and kit clanking. Tuskborn deaths are deeper and rasp. |
| Spells | Detuned chords with sparkles and a rising whoosh |
| Lightning (`zap`) | A crackle train |
| Ice | Crystal pings with a cold wind |
| Plague | A swarm of detuned saws |

- **Alarm.** The `horn` alarm follows the player's faction: a trumpet call for the Lionguard, a low war horn for the Tuskborn.

**Battle bed.** Under big fights a looping crowd bed fades in. It is two formant-filtered "shouting" noise bands plus a four-second stereo clatter of steel, shields and scuffs, rendered once at start-up. Distant war cries play over the top. The bed starts at about 4 units fighting and is full at about 40. It pans toward the centre of the fighting.

## Ambience by place

`readScene` samples a 9 × 9 grid of tiles across the hearing radius and the entities in earshot.

| Bed | Driven by |
| --- | --- |
| Wind (gusting pink-noise band) | High ground under the camera, zooming out, ley storms |
| River water (babbling band plus the odd plip) | Water, shallows and fords nearby, weighted by closeness |
| Fire (low roar plus crackles and pops) | Buildings below half health in earshot, panned toward them |
| Birds | Daylight, more in woods |
| Crickets | Night, more over grass |
| Owls | Night near trees |
| Frogs | Night in marshes |

## Voices

`Sound.voice` changes:
- **Variation.** Lines come from a shuffled bag per faction and kind. They never repeat back to back, even across bag refills, and each plays at a ±3% pitch.
- **Throttling.** A line is skipped when the same kind spoke a moment ago:

  | Kind | Minimum gap |
  | --- | --- |
  | `select`, `ack` | 0.3 s |
  | `workDone` | 2.5 s |
  | `built`, `ready` | 1.5 s |

  Fifty workers finishing in one frame speak once. A box-select of 50 units already speaks for one unit, and the throttle stops repeated clicks from stacking.
- **Priority.** A line never cuts off a more important line that is still playing. The order is `attacked` > `lowFood` > `ready`/`built` > `ack` > `select`/`workDone`.
- **No speech synthesis, ever.**
- **Wordless calls for every faction, for now.** The voice script in `VOICE` (`src/core/defs.ts`) was rewritten, so the recorded clips in `public/voices/` say the old lines. `RECORDED_VOICES = false` in `Sound.ts` turns them off, so the clips aren't even loaded. Every faction uses its calls from `src/audio/calls.ts`:

  | Faction | Calls |
  | --- | --- |
  | Lionguard | A bugle, a jingle of mail, boot stomps, a bell and an anvil |
  | Tuskborn | Formant grunts and bellows ("hrrm?", "hrah!"), hide drums, a low war horn, a lonely goat for empty pens |
  | Thornwild | Wooden pipes, knocks, leaf rustles and a carved horn |

  Each kind has 2–5 phrasings. They use the same shuffled, no-repeat bag, throttle and priority as the clips.
- **Bringing the clips back.** Once the new lines are recorded into `public/voices/` and the manifest, set `RECORDED_VOICES = true`. A faction with a pack then plays its clips, and a faction without one keeps its calls. A pack that is still loading stays silent.
