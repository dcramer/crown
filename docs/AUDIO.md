# Audio

All audio is procedural WebAudio; there are no recorded samples. The code lives in `src/audio/`:

| File | What it does |
| --- | --- |
| `Sound.ts` | Public API (`init`, `play`, `voice`, `update`), the mixer chain, the SFX recipes and the call throttling |
| `synth.ts` | Building blocks: white, pink and brown noise, noise hits, tones, struck-metal rings, formant grunts |
| `music.ts` | `Score`: the adaptive, faction-themed score and the victory and defeat stingers |
| `calls.ts` | Wordless unit calls for each faction (the game's "voices") |
| `ambience.ts` | `Ambience`: wind, water, fire, critters and the crowd-of-battle bed |
| `scene.ts` | `readScene`: reads the game around the camera into an `AudioScene` four times a second |
| `lab.ts` | The audio lab (`/?audio=1`): every category to play by ear, rendered offline and metered |

The game hook is one line in `Game.ts`'s frame loop: `this.sound.update(this, dt)`. `sound.mix` exposes the current scene, intensity and battle-bed level for debugging.

## Mixer

```
world effects (panned, air-filtered) ─┐
ambience ─────────────────────────────┴ sfx ─ glue compressor ─┐
ui ─────────────────────────────────────────────────────────────┤
voice (calls) ──────────────────────────────────────────────────┼─ master ─ limiter ─ soft clip ─ out
music ─ duck (calls, alerts) ─ under-battle ────────────────────┤
reverb (shared hall send, darkening tail) ──────────────────────┘
```

- **Buses.** The settings sliders scale them: Effects scales the world, the ambience and the interface; Voices the calls; Music the score; Master the lot. `MIX` in `Sound.ts` holds each bus's level at full settings.
- **Interface sounds** have their own bus ahead of the glue compressor, so a big fight never squeezes a click, and they never sit in the world.
- **Limiting.** The glue compressor on the world lets transients through (12 ms attack). The master has a limiter (−6 dB, 20:1, 1 ms) and then a soft clipper that is unity up to −3 dBFS and can't reach full scale, so nothing ever clips.
- **Per-sound trims.** `LEVEL` in `Sound.ts` sets each sound's level in dB so it lands on its target loudness (below). `CALL_DB` and `VOICE_DB` do the same for each people's calls and each kind of call.
- **Voice limits.** `SPEC` gives each battlefield sound a rate (a token bucket), a cap on how many instances ring at once and how long one rings. The blows and missiles also share a cap of 18 ringing at once. Every sound gets a random gain spread of about 1.5 dB as well as its pitch spread. All of it uses `Math.random`, never `srand`.
- **Distance.** A sound's reach is measured in screen half-widths from the camera, so the falloff follows what the player sees at any zoom. Across the screen it drops at most about 4 dB. Past the edge it falls fast and is gone by about two screens out. A fight half a screen past the edge comes in about 13 LU under the same fight on screen. Off-screen sounds may not spend the last of a sound's rate budget, so a fight off screen can't starve the one on it. Far sounds lose their top end and send more to the hall.
- **Ducking.** The score ducks to 60% under each call (40% under `attacked`) and to 45% under the alarm horn and `ready`. As the battle bed swells, the score also comes down by up to 35%.
- `sound.peak()` and `sound.level()` read the output. `sound.mix` shows the current scene, intensity and battle-bed level.

### Loudness targets

These are at the default settings, with the camera at 1080p and pixel scale 2. Single sounds play at the screen's centre. "M" is the loudest 400 ms (momentary max, BS.1770 LUFS); "I" is gated integrated loudness.

| What | Target |
| --- | --- |
| Interface: hover, map-table tap (`ack`), click, back, select, error, ping | M −42 to −29 (hover the quietest, ping the loudest) |
| A blow, an arrow or a death | M −31 |
| A spell, fire or lightning | M −29 |
| Catapult, building crash, cannon | M −27 to −23 |
| Siege impact, thunder, the alarm horn | M −22 |
| A building's collapse | M −20 |
| A people's calls (the set) | I −31 |
| One unit's own calls (select, ack and annoyed, per role); a people's annoyed calls | I −35 |
| The score: explore / combat | I −30 / −27 |
| A victory / defeat stinger | M −21 / −26 |
| Ambience: night / day / storm / a burning base | I −40 / −36 / −33 / −32 |
| A 10-against-10 skirmish; 300 against 300 on screen; the same with the score | M −23; −19; −17 |
| 300 against 300, half a screen past the edge | M −32 |

### Measuring

- **`/?audio=1`** lists every scenario: each sound alone, each people's calls, each role's calls per people (`calls:<people>:<role>`, in fixed phrasings so the meter repeats), each people's annoyed calls, all six themes (explore and combat) and their stingers, four ambience beds and four battles. Click a row to hear it. **Measure all offline** renders each one in an `OfflineAudioContext` and fills in its peak, loudness, distance from its target, and HF (the energy above 4 kHz relative to the whole: around −12 is hissy, −25 is warm).
- **`node tools/audio-mix.mjs --url http://localhost:<port>`** prints the same table from headless Chromium and fails if anything clips. `--only battle` filters it. The sounds are random, so a run lands within about 2 LU of the last one; the battles can swing 3–4 LU when a siege impact falls near the centre.
- **`node tools/audio-mix.mjs --game --gpu`** spectates a real skirmish, spawns 600 soldiers fighting on screen, and samples the live output for 25 s.

### Before and after (the mix pass, December 2026)

What was wrong:
- **Calls were far too loud.** A people's call came in about 9 LU over its target (I −22), around 18 LU over a sword blow and 20 LU over the score, peaking at −6 dBFS. Every selection and order shouted over the battle.
- **Every order sounded twice.** The interface `ack` was a bright two-note blip played under the people's own answer.
- **The score was nearly inaudible:** I −42 exploring and −35 in combat.
- **Battle sounds were uneven and shrill.** Single sounds spread from M −45 (an arrow landing) to −19, and the commonest sound, `clang`, had most of its energy above 4 kHz (HF −5.7). Raw white noise went through high-pass filters at 5–6.5 kHz, steel rang with partials up to 19 kHz, and frost and parchment hissed (HF −5).
- **Buzzing:** raw square and sawtooth waves for `error`, the alarm horns, the bleat, plague and lightning.
- **Three peoples had no voice of their own.** The Wellwrought, the Rimebound and the Free Companies all played the Lionguard's bugle.
- **Night was silent** (I −51), and the interface sat 10 LU under the world (a click was M −43).

What changed:
- **Mix.** Separate interface, world, ambience, voice and music buses; the limiter and soft clip; per-sound trims to the targets; voice caps; screen-based distance; the score ducking under alerts and big fights.
- **Synthesis.**
  - Noise defaults to pink, and the bright edges are band-passed at 1.4–3.6 kHz rather than high-passed at 5–7 kHz.
  - Steel is darker (partials stop near 6 kHz), and blades and armour got a low body thump.
  - Saws and squares in `Synth.tone` pass through a low-pass at five times their pitch.
  - The hall reverb's tail darkens as it decays.
  - The ambient clatter and crackles are darker, and the music's snare and shaker use pink noise.
- **The interface** is wood and soft bells: a pressed peg for a click, a fingertip on a token for hover, a dull double knock for an error, a soft tap for an order, coins into a purse.
- **Calls.**
  - The Lionguard's bugle drops to D4, with a gentler bloom and a sine body.
  - The Thornwild's pipes drop to D5, and the Tuskborn's goat bleats through formants.
  - The Wellwrought, the Rimebound and the Free Companies got calls of their own (see Voices).
  - The alarm horn follows all six peoples.

| Scenario | Target | Before | After | Peak dBFS | HF dB |
| --- | --- | --- | --- | --- | --- |
| `click` | M −36 | −43 | −36.3 | −21.4 → −14.9 | −21.8 → −27.1 |
| `error` | M −32 | −32.9 | −33.1 | −20.1 → −16 | −17.6 → −34.8 |
| `uiHover` | M −42 | −46.5 | −43.2 | −29.4 → −21.5 | −11 → −25.1 |
| `clang` | M −31 | −34.8 | −32 | −15.9 → −13.9 | −5.7 → −18.4 |
| `thunk` | M −32 | −44.5 | −33.6 | −20.4 → −12.8 | −6.1 → −21.4 |
| `bow` | M −31 | −41.7 | −31.8 | −24.6 → −12.6 | −12.6 → −18 |
| `ice` | M −29 | −30.1 | −28.9 | −13.5 → −22.4 | −4.6 → −14.4 |
| `zap` | M −29 | −32.8 | −29.1 | −15.5 → −13.5 | −9.2 → −19.2 |
| `horn` (alarm) | M −22 | −30.8 | −20.6 | −19.7 → −14.3 | −12.9 → −25.5 |
| calls: Lionguard | I −31 | −22.1 | −31.5 | −8.1 → −15.2 | −14.4 → −20.1 |
| calls: Tuskborn | I −31 | −21.9 | −31.2 | −5.9 → −14.2 | −24.9 → −27.1 |
| calls: Wellwrought | I −31 | −22.2 | −31.4 | −8.7 → −14.5 | −14.4 → −36.6 |
| score: Lionguard explore | I −30 | −41.7 | −31 | −29.2 → −18.1 | −26.4 → −26.8 |
| score: Tuskborn combat | I −27 | −35.1 | −25 | −18.4 → −8.4 | −25.6 → −32.1 |
| ambience: night marsh | I −40 | −51.4 | −40.2 | −28.5 → −21.9 | −11.8 → −15.5 |
| ambience: a burning base | I −32 | −32 | −31.5 | −15.7 → −15.7 | −8.2 → −20.4 |
| 300 v 300 on screen | M −19 | −17.3 | −18.6 | −7.4 → −6.9 | −19.5 → −24.7 |
| 300 v 300 with the score | M −17 | −18.8 | −18.6 | −8.2 → −5.2 | −19.9 → −24.2 |
| 300 v 300 off screen | M −30 | −37.1 | −31.6 | −21.9 → −16.6 | −29.1 → −26.1 |

- **Spread.** Each category used to span 10–25 LU around no target. Every scenario now lands within 2 LU of its target, so `audio-mix.mjs` is also a regression check.
- **Live, 600 units.** With 600 soldiers fighting on screen (`--game --gpu`), the peak was −9.6 dBFS and the RMS was −26 dBFS median and −22 dBFS p95. No sample clipped.
- **Off-screen falloff.** The old falloff was gentler: on-screen sounds were up to 12 dB down at the screen's edge, but sounds carried further. A fight half a screen out is now 13 LU under the one on screen (it was 20 LU under), and the screen's edge is now about 4 dB down instead of 12.

## Music

The score has three layers on one clock and crossfades between them:

| Layer | Plays when | Content |
| --- | --- | --- |
| Explore | Always (the base layer) | Drone, lute or frame drum, a solo melody |
| Tension | Hostile armies are in sight of each other, our units or buildings were hit in the last few seconds (even off-screen), or a ley storm rages | Spiccato low strings, timpani, a held dissonance |
| Combat | Three or more units are fighting within earshot | War drums, a faster ostinato, brass or horns |

The intensity rises in about a second and falls slowly: combat holds for 9 s and tension for 7 s, so the score doesn't flap with every skirmish. The tempo rises with intensity, by up to about 24 bpm.

Each people has its own theme: its mode, chords, tempo and instruments. Each is an homage to the musical identity of the game that people parodies, in the house sound (procedural, filtered, grim rather than bright) and without borrowing a note. `THEMES` in `music.ts` holds the modes and patterns. The Empire, the Gnash and the Night Elms share one explore arrangement (`oldGuard`) and one combat arrangement; the three newer peoples each have their own method (`swarm`, `company`, `council`).

| People | Mode (day / night), tempo | Explore | Combat |
| --- | --- | --- | --- |
| Empire (`crown`) | D mixolydian / aeolian, 76 | Formant choir, lute arpeggio, flute | Timpani and snare, a rising brass call, held brass fifths |
| Gnash (`horn`) | D phrygian / locrian, 72 | Low war horns, a hide-drum heartbeat, a sparse bone flute | Big war drums, horn blasts in fifths, a growled chant |
| Night Elms (`wild`) | D lydian / dorian, 80 | An "oo" choir, an off-beat harp, seed-pod shakers, birdlike pipes | Hand drums and rattles, darting pipes, a rising choir |
| Council (`well`), after SupCom: vast, mechanical, choral | D dorian / aeolian, 68 | A wide choir and a deep pad over a clockwork ostinato of muted metal ticks; a far anvil every four bars | Strings driving in two octaves, anvils on the beat, choir power chords, low brass blasts |
| Rimeswarm (`rime`), after the Zerg: organic, alien, pulsing | D phrygian dominant / locrian, 62 | A lub-dub heartbeat, a breathing pad (noise through formants opening "oo" to "ah"), a wide-detuned drone, wet chirps, a wail that slides into its notes | The heart races, chirps swarm, a growl in minor seconds, chromatic low strings |
| Company (`coin`), after Company of Heroes: martial, brass and drums | D aeolian, 72 | A brass chorale (massed soft horns) over a field snare, a lone trumpet | Bass drum, snare rolls into each bar, low brass stabs, a held chorale, timpani |

The tension layer is shared: low spiccato strings, the theme's timpani pulse and a held dissonance. The dissonance is a low horn for the Gnash, a breathing pad for the Rimeswarm, and a choir for the others. `Theme.db` trims each theme so all six land at their targets (explore I −30, combat I −27).

At night (`game.light` → 0) the score changes:
- Each theme's mode darkens to its night mode (see the table), and the chord progression changes.
- The tempo drops by up to 8 bpm.
- The lute thins to the downbeats.
- The Empire's flute gives way to a solo "oo" choir, and the Council's choir sings "oo" in place of "ah".
- A low-pass filter closes over the whole score, from 9 kHz by day to about 2 kHz at night.

**Stingers.** `play('victory')` and `play('defeat')` fade the score out and play the people's phrase. Victory targets M −21 and defeat, the softer of the two, M −26.

| People | Victory | Defeat |
| --- | --- | --- |
| Empire | A brass fanfare, a choir chord, a timpani roll | A falling "oo" line over tolling bells |
| Gnash | A drum roll into horns roaring in fifths | A falling horn line over dying drums |
| Night Elms | Pipes racing up the mode, the forest choir opening out | A falling pipe line over a low choir |
| Council | Three anvils, then a vast choir chord over a low horn | A falling choir line as the clockwork ticks slow down |
| Rimeswarm | The heart races, the swarm breathes out, wails rise | The heart slows and the breath fades under falling wails |
| Company | A snare roll into the chorale's full chord and a trumpet call | A lone trumpet over a tolling bass drum |

Stingers go through the SFX bus, so they still play with the music turned off.

## Sound effects

- **Variation.** Every call gets a random pitch spread of ±10% and a 0–30 ms start jitter, so a volley isn't one flat slap. Many sounds pick from several variants and never play the same variant twice in a row:
  - **`clang`**: blade on blade, blade on shield, blade across mail, heavy chop on plate. Each uses struck-metal partials at inharmonic ratios.
  - **`thunk`**: an arrow into flesh, into timber, or glancing off armour.
- **Density control.** Each battlefield sound has a token bucket and a cap on instances ringing at once (`SPEC`). Repeated hits are scaled by 1/√density and are pulled down further as the battle bed swells. 200 soldiers fighting become a bed plus a few distinct hits, not one sound looping at 60 Hz.
- **Space.** See *Distance* under Mixer. Sounds pan by their offset from the camera.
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

- **Alarm.** The `horn` alarm follows the player's faction: a trumpet call for the Lionguard and the Free Companies, a low war horn for the Tuskborn, a carved horn for the Thornwild, a pulsing stone tone for the Wellwrought, and a slow cold swell for the Rimebound.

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

Units don't speak. There are no recorded lines and never speech synthesis: `Sound.voice` plays the faction's wordless call from `src/audio/calls.ts`.

| Faction | Calls |
| --- | --- |
| Lionguard | A field bugle (D4), a jingle of mail, boot stomps, a bell and an anvil |
| Tuskborn | Formant grunts and bellows ("hrrm?", "hrah!"), hide drums, a low war horn, a lonely goat for empty pens |
| Thornwild | Wooden pipes (D5), knocks, leaf rustles and a carved horn |
| Wellwrought | The wrought speak in tones: hummed stone-bowl notes around D3, stone knocks, water let through a sluice, and a pulsing two-tone alarm |
| Rimebound | Quiet and slow: breath through a hood (noise through vowel formants), glass-thin ice struck softly, ice creaking; under attack, a cold hum swells under two cracks instead of a blare |
| Free Companies | A purse of coin, a soldier's whistle, a tabor, and a barked "hah!"; work done is coins counted out, low food a light purse |

### Roles

A unit's own calls (`select`, `ack`, `attacked` and `annoyed`) say what it is as well as whose it is. `callRole` in `calls.ts` reads the role from the unit's data:

- champion: a hero;
- worker;
- flyer: air;
- machine: siege, golems, guns, wagons;
- beast: wargs, trolls, bears, the Glacialisk;
- mounted: cavalry;
- caster: casters and anything with spells;
- ranged: range 3 or more;
- foot: everything else.

Each role has its own lead-in before the people's phrase, and its own register for that phrase. You can tell them apart with your eyes closed.

| Role | Lead-in | Phrase |
| --- | --- | --- |
| Worker | A tool set down: two iron taps, or wood and stone for the Night Elms, the Council and the Rimeswarm | 2 semitones up |
| Foot | A step and a rustle of kit | As is |
| Ranged | A bowstring drawn and plucked. The Gnash have a rocket's fuse hiss, the Company a crank's clicks, and the Council and the Rimeswarm a wet *bloop* | 3 up |
| Mounted | A canter of three hooves and a blow (a hog's squeal for the Gnash) | 2 down |
| Beast | A heavy footfall and a growl | 7 down |
| Caster | A shimmer swelling into the reverb | As is, with a ghost a fifth above in the reverb |
| Machine | Timber taking the strain and a pawl clicking round. For the Night Elms, a long groan of root; for the Rimeswarm, a gut's gurgle | 5 down |
| Flyer | Two wingbeats | 5 up |
| Champion | A war drum | 1 down, with its own weight an octave below |

- **Annoyed.** When the Many-Fingered clicks one soldier over and over, `src/ui/quips.ts` floats a line and plays the people's `annoyed` call in that unit's voice. Each line climbs a level (0 to 3), and so does the call:
  - the Empire's bugle sags and a boot taps;
  - the Gnash's rumble turns to a snort, then a bellow;
  - the Night Elms' pipe falls over knocks on bark;
  - the Council's hum bends upward and starts to hiss ("pressure rising");
  - the Rimeswarm breathes longer each time, until the ice cracks;
  - the Company asks "Boss?" and then counts the clicks out in coin.
- **One at a time.** A new call cuts off the one still sounding, unless that one matters more. An annoyed call outranks the `select` from the same click.

- **Variation.** Each kind has 2–5 phrasings, drawn from a shuffled bag per faction and kind. A phrasing never repeats back to back, even across bag refills. Pipe and bugle pitches drift a few percent from call to call.
- **Throttling.** A call is skipped when the same kind sounded a moment ago:

  | Kind | Minimum gap |
  | --- | --- |
  | `select`, `ack` | 0.3 s |
  | `workDone` | 2.5 s |
  | `built`, `ready` | 1.5 s |

  Fifty workers finishing in one frame call once, and a box-select of 50 units calls once.
- **Priority.** A call never cuts off a more important one that is still sounding. The order is `attacked` > `lowFood` > `ready`/`built`/`annoyed` > `ack` > `select`/`workDone`.
- **Levels.** `select` sits 1 dB back, `ack` 3 dB, `workDone` 2 dB; `attacked` comes 2 dB forward. Per role (`ROLE_DB`), champions sit 4 dB back, because their doubled voice already carries them, and the mounted come 1 dB forward. The Voices slider plays a `select` call of your people as you let go.
- **Ducking.** The score ducks under each call.
