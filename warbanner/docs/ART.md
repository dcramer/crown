# Warbanner: art and presentation notes

Warbanner pays homage to the mid-90s fantasy RTS. Everything here is procedural and original: no assets from the classic game are used. The table compares the original's technical baseline (public specs) with what Warbanner renders.

| | Classic (1995) | Warbanner |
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

Performance in a mid-game AI-vs-AI match with a 40-unit battle on screen: **80 fps High, 107 fps Medium, 204 fps Low** (press G in game to switch).

![Battle](battle-gpu.png)
![Town](town-gpu.png)
![Console](console.png)
![Navies](navy.png)
![Menu](menu.png)

## Audio

All sound is synthesised at runtime with WebAudio: about 30 effects (clangs, chops, bowstrings, catapults, cannon, explosions, spells, horns, a sheep) plus a generative score in D dorian (drone, lute arpeggios, flute phrases, frame drum). [`audio-sample.webm`](audio-sample.webm) is a 13-second capture of the actual output: music, then a run of effects.

![Spectrogram of the sample](audio-spectrogram.png)

Unit acknowledgements ("Yes, my lord?", "Work complete!") use the browser's speech synthesis. Toggle them with V or from the game menu.
