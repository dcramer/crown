# Tuskmarch: art and presentation notes

Tuskmarch pays homage to the mid-90s fantasy RTS. Everything here is procedural and original: no assets from the classic game are used. The table compares the original's technical baseline (public specs) with what Tuskmarch renders.

| | Classic (1995) | Tuskmarch |
| --- | --- | --- |
| Resolution | 640×480 | Native resolution (tested at 1920×1080) |
| Colour | 256-colour palette | HDR linear lighting, ACES tone mapping |
| Units | Hand-drawn sprites, 5 facings mirrored to 8 | Real-time 3D models, continuous facing, ~60 distinct models in two faction styles |
| Animation | Few frames per action | Procedural walk, attack, bow-draw, throw, cast, work, gallop and wing-flap cycles; recoil, sinking ships, falling flyers |
| Lighting | Baked into sprites | Sun with real-time shadows, image-based light, ambient occlusion (N8AO), bloom |
| Terrain | 32×32 tiles | Blended heightfield with detail normals, instanced grass, flowers, reeds and boulders; animated water with depth, foam and caustics |
| Forests | Static tree tiles | ~3k instanced, wind-swayed trees that shake when chopped and leave stumps |
| Effects | Sprite explosions | Particle fire, smoke, sparks, debris, scorch decals, blizzard shards, plague swarms, dragon breath |
| Fog of war | Black shroud + grey fog | Soft-edged shroud + desaturated explored fog, in shaders on every material |
| UI | Stone/wood console | Faction-themed stone (Valmire) / timber (Grimhorn) console, 3D-rendered portraits, SVG command glyphs |

## Captures (real GPU: AMD Radeon 8060S, Vulkan, 1920×1080)

Performance in a mid-game AI-vs-AI match with a 40-unit battle on screen at the default zoom: **about 38 fps on High, 47 fps on Medium and 88 fps on Low** on this integrated GPU (numbers vary by roughly ±10 between runs). The game steps down from High to Medium automatically when a session sustains under 40 fps, and you can press G to cycle quality. Medium drops forest shadows and renders ambient occlusion at half resolution. Low turns ambient occlusion off.

| | |
| --- | --- |
| ![Valmire town](01-crown-town.png) | ![Grimhorn warcamp](02-horn-town.png) |
| ![Battle with spells](03-battle.png) | ![Navies](04-navy.png) |
| ![Grimhorn console](05-horn-console.png) | ![Valmire console](06-crown-console.png) |
| ![Main menu over a live AI battle](07-menu.png) | ![A burning warcamp](08-burning.png) |

### Independent art review

Each art pass was judged by a fresh reviewer agent with no access to the code or my notes. It looked only at the screenshots and compared them, criterion by criterion, with its knowledge of Warcraft II. The first review called the art clearly below Warcraft II. It flagged concrete-slab foundations, weak team colour, tiny units, flat lime grass, a plain console and generic effects. Each later pass fixed the listed issues:

- inverted-hull ink outlines on units
- earthen pads with cobble rims and yard clutter
- olive macro-varied ground with canopy shade
- dense forests with smooth canopies
- painted gradient flames, rising smoke and charred damage states
- relief normals, eave trim, ridge rolls and furrowed fields
- fortified, team-banded Grimhorn buildings
- feathered gryphon wings and team-coloured sails and cloaks
- faction-textured consoles with a ledger, a blurb and socketed resource counters

Since the fourth pass, every reviewer has judged that it looks at least as good as Warcraft II. The tenth review was the first to also call the artwork exceptional for a homage, though narrowly. It rated buildings, terrain, water and effects better than Warcraft II, and its remaining notes (idle console, water banding, gold mine and rocks, melee readability, scorch decals) were then fixed.

## Audio

All sound is synthesised at runtime with WebAudio: about 30 effects (clangs, chops, bowstrings, catapults, cannon, explosions, spells, horns, a sheep) plus a generative score in D dorian (drone, lute arpeggios, flute phrases, frame drum). [`audio-sample.webm`](audio-sample.webm) is a 13-second capture of the actual output: music, then a run of effects.

![Spectrogram of the sample](audio-spectrogram.png)

### Unit voices

28 recorded voice lines ship in `public/warbanner/voices/`: selection, acknowledgement, "ready", "work complete", "under attack", "need more farms", "construction complete". They were rendered offline with the [Piper](https://github.com/rhasspy/piper) neural TTS (voice *northern_english_male*, trained on the [OpenSLR 83](http://www.openslr.org/83/) dataset, CC BY-SA 4.0). Each faction is then processed with ffmpeg: Valmire is compressed with a light reverb; the Grimhorn are pitched down by about 20%, slowed and gritty, with a cavernous echo. The clips play through WebAudio on their own voice bus, and each line cuts off the previous one. Browser speech synthesis is only a fallback. Toggle voices with V or from the game menu.

Verification: a headless Chrome session clicked a worker, right-clicked an order and triggered alerts in game, and recorded the game's audio output. Whisper (`base.en`) transcribed the Valmire recording as *"At your service, moving out, we are under attack, ready for duty"*. Every clip also transcribes individually (for example "Yes, my lord", "Construction complete", "We're attacked", "Need more goat pens?"). The wordless Grimhorn grunts ("Hrrm?", "Grrah!") are the exception, by design.

The voice clips are licensed CC BY-SA 4.0 (derived from OpenSLR 83 via Piper).
