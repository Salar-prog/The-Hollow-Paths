# The Hollow Path

A short, story-driven 2.5D browser action-adventure set in Amahara Vale — an original
mountain province of old footpaths and signal bells. As Ren, a former Pathkeeper,
you return to a valley that rings a bell with no clapper, and confront Sada, the
mentor who kept the survivors hidden for years. Approximately 20 minutes for a first
complete playthrough.

No account, backend, multiplayer, server, login or installation is required: the whole
game is a static web bundle.

## Play

Open the game in any modern desktop web browser at `http://localhost:3000` (dev) or
serve the production build with any static host (`npm run preview`, or your hosting).

### Controls

| Action | Default |
|---|---|
| Move | A / D or Left / Right |
| Move through the depth lane | W / S or Up / Down |
| Jump / vault at marked points | Space |
| Dodge / quickstep | Shift |
| Crouch | Ctrl |
| Quick sword attack | J or left mouse button |
| Heavy sword attack | K |
| Parry / guard | L or right mouse button |
| Interact / stealth takedown / finisher | E |
| Echo bell (Q) | Q |
| Pause | Escape |

Keyboard-only play is fully supported. Tap your parry just before an enemy strike
lands for a perfect deflection. Hold a direction while attacking to step in.

## Develop

Requirements: Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck    # strict TypeScript check
npm test             # Vitest unit tests (50 tests)
npm run build        # production build -> dist/
npm run preview      # serve the production build at http://127.0.0.1:4173
npm run smoke        # HTTP smoke test of dist/ (no browser needed)
npm run smoke:browser # headless-browser acceptance playtest of the whole chapter
npm run package      # build + write a distributable README into dist/
```

The dev server is for development only. The production build is fully static and can
be hosted on any static file server (GitHub Pages, Netlify, Cloudflare Pages, nginx,
`python3 -m http.server`, …) with no server code.

## Project structure

```
src/
  app/        Game orchestrator, GameState, SaveManager
  scene/      Renderer/scene manager, camera, backdrops, props, weather, effects, art
  characters/ Low-poly rigs, procedural animator, 2D sword sprite, player/enemy entities
  combat/     CombatConfig (all tuning), CombatCore, PostureSystem, AttackModel, BossBrain
  ai/         EnemyBrain state machine, Perception (FOV/LOS/hearing)
  world/      Kinematic movement + collision (Motion), geometry helpers
  stealth/    Stealth helpers (takedown eligibility, bell distraction)
  story/      ChapterData (dialogue, boss lines, endings), EchoPuzzle
  levels/     The five section definitions + types
  audio/      Procedural Web Audio synthesis (music moods, ambience, SFX)
  ui/         Title, HUD, dialogue, Echo overlay, pause, death, choice and ending screens
  input/      Keyboard/mouse input with buffering
  styles/     main.css
tests/        Vitest unit tests for the pure simulation modules
scripts/      smoke, package, and headless-browser verification helpers
```

Gameplay is data-driven: combat numbers live in `src/combat/CombatConfig.ts`, level
layout/collision/enemies/interactables in `src/levels/*.ts`, story text in
`src/story/ChapterData.ts`. See `DECISIONS.md` for the rationale behind the major
technical choices and `ASSET_CREDITS.md` for asset provenance (everything is original).

## Save data

Settings, checkpoint, defeated enemies, seen Echoes and the selected ending are stored
in `localStorage` under the key `the-hollow-path.*`. Corrupted or missing data is
sanitized to defaults so the game always starts. The ending screen can replay the final
choice without replaying the chapter.

## Performance notes

- Fixed 60 Hz simulation with delta clamping; rendering is renderer-driven.
- No real-time shadow maps (painted shadows only); a small number of point lights for
  lanterns and braziers.
- Internal render scale can be adjusted in Settings (default 100%).
- Tested with the built-in headless Chromium (SwiftShader software GL); on real
  integrated GPUs the scene is well under typical draw-call budgets.

## Licence

Original work, distributed as a static browser game. Source code and content are
provided for play and reference. All art, models, music (procedural), sound effects
(synthesized) and writing were created for this project — see `ASSET_CREDITS.md`.
