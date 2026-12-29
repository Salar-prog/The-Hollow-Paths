# The Hollow Path — Asset Credits

**All assets in this project are original work created for this game.**

There are no third-party art, audio, music, font, model, animation or
texture assets in the repository or the production build.

| Asset | Source | Author | Licence |
|---|---|---|---|
| Environment backdrops (all sections) | Procedurally generated SVG in `src/scene/art/Painter.ts` | Project author | Original work |
| Character models (Ren, Sada, Wayfinder, Iron Guard, Lookout) | Custom low-poly geometry in `src/characters/CharacterModel.ts` | Project author | Original work |
| 2D sword sprite and slash arcs | Canvas 2D drawing in `src/characters/SwordSprite.ts` | Project author | Original work |
| Props (lanterns, gates, carts, braziers, bells, shrine) | Custom geometry in `src/scene/Props.ts` | Project author | Original work |
| Effects (sparks, rings, dust, blossoms) | Canvas textures in `src/scene/Effects.ts` | Project author | Original work |
| Weather particles | Procedural points in `src/scene/Weather.ts` | Project author | Original work |
| Sound effects | Web Audio synthesis in `src/audio/AudioManager.ts` | Project author | Original work |
| Music and ambience | Procedural Web Audio synthesis in `src/audio/AudioManager.ts` | Project author | Original work |
| Favicon | Inline SVG in `public/favicon.svg` | Project author | Original work |
| Typography | CSS system serif stack (`Iowan Old Style`, `Palatino`, Georgia, fallbacks) | System fonts — no bundled files | N/A |
| Story, dialogue, names | Written for this project in `src/story/ChapterData.ts` | Project author | Original work |

## Third-party libraries

These are code dependencies, not creative assets, and are all MIT-licensed:

| Library | Version | Licence |
|---|---|---|
| three | ^0.188.0 | MIT |
| @types/three | ^0.188.0 | MIT |
| typescript | ^7.1.2 | Apache-2.0 |
| vite | ^8.4.6 | MIT |
| vitest | ^5.1.2 | MIT |
| playwright-core | ^1.66.1 (dev tooling only, not shipped) | Apache-2.0 |

No game assets are fetched from a remote URL at runtime. All visuals and
audio are generated locally in the browser or bundled in the build.
