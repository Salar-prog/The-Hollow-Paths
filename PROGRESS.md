# The Hollow Path — Progress

## Status: all milestones complete (M0–M6)

### Completed and verified

**M0 — Project establishment**
- TypeScript 7 strict + Vite 8 + Three.js 0.188 + Vitest 5. npm lockfile committed.
- Scripts: `dev` (port 3000), `typecheck`, `test`, `build`, `preview`, `smoke`, `smoke:browser`, `package`.
- Title screen (Begin / Continue / Controls / Settings), animated illustrated backdrop.
- Docs: `README.md`, `DECISIONS.md`, `PROGRESS.md`, `ASSET_CREDITS.md`.

**M1 — 2.5D character and illustrated world prototype**
- Orthographic camera (11° pitch, slight three-quarter), depth lane z ∈ [−1.1, 1.1], smoothed
  follow with look-ahead, level bounds, shake.
- Abandoned Road built from 5 authored SVG layers (far / mid / near / tiled ground /
  foreground) with parallax, plus weather particles.
- Ren: articulated low-poly rig (layered coat, sash, scarf, tied hair, bell charm) with
  procedural idle / walk / run / crouch / jump / fall / dodge / attacks / parry / hit /
  stagger / death poses and blended transitions.
- 2D illustrated sword sprite attached to the hand socket, billboarded, with swing rotation,
  slash arc trails, glow and scale animation.
- Movement: acceleration, run, crouch, jump, gravity, step-up ledges, walls, depth clamp,
  marked vault boost, dodge with i-frames; debug collision view in Settings.

**M2 — Combat feel**
- `CombatConfig` (single tuning file), `CombatCore` (windup/active/recovery, one hit per swing,
  parry / perfect parry / block / dodge / hit-stun / i-frames), `PostureSystem`.
- Player FSM: quick 3-hit combo (with combo queue), heavy attack, timed parry and guard,
  dodge, hit reaction, posture break, death, finisher. 0.19 s input buffer.
- Sword sprite animation, hit windows and audio cues all driven from the same `AttackDef`.
- Hit-stop, camera impulse, spark / ring / slash / dust effects, posture-break toasts.
- Wayfinder enemy with full patrol / alert / approach / strafe / windup / attack / recover /
  stagger / search / return / defeat behaviour, plus floating health/posture tags and cues.
- Unit tests: movement, collision, attack windows, one-hit-per-swing, parry timing, posture.

**M3 — Stealth, Echo and enemy variety**
- `Perception`: FOV cone, distance, crouch modifiers, line-of-sight against blockers, hearing.
- `EnemyBrain`: all 12 required states, seeded deterministic decisions, distraction and
  Lookout signal.
- Crouch movement, guard facing cues, stealth takedown from behind (or any side of a broken
  enemy), Echo bell distraction (cooldown 7.5 s, range 10.5, walks to investigate).
- Iron Guard (heavy, guard-breaking, elite variant) and Lookout (longer view, signal wand,
  calls neighbours) archetypes with distinct silhouettes and profiles.
- Echo memory overlay (7 SVG motifs, skippable) + combat resonance feedback on perfect
  deflects (ring, sound, extra posture damage, resonance toast).
- Tests: perception, LOS, crouch, distraction → investigate → search → return, signal,
  posture-break stagger, role profiles.

**M4 — Complete story chapter and boss**
- Five connected sections: Abandoned Road → Silent Village → Bamboo Passage → Forgotten
  Shrine → Bell Tower, each with its own level data, backdrop, props, music mood, ambience
  and weather.
- Authored dialogue beats (intro, tutorial hints, guard, village, bamboo, elite, shrine
  revelation, tower, boss), 8 Echo memories, optional details, checkpoints before each
  major encounter and before the boss.
- Three-bell shrine puzzle (Reed → Deep → Crane) taught by Echo memories; wrong ring resets;
  solving opens the bell gate.
- Sada boss: two phases (half-health transition with dialogue and bell sound), phase 1
  rhythm slash → delayed heavy → thrust, phase 2 adds bellWave, doubleCut, leapingCut and
  tighter links; thrust is unblockable and must be dodged; deterministic pattern cycle.
- Boss defeat → choice screen → both endings ("Ring the Bell — The Open Path" and
  "Keep the Bell Silent — The Hidden Path") with epilogues, saved to localStorage; replay
  final choice from the ending screen.
- Save / Continue / checkpoint restore / ending persistence, sanitized against corrupt or
  missing storage.
- Tests: boss phase transition + cooldowns + patterns, Echo puzzle sequence, save manager.

**M5 — Art, animation, audio and presentation polish**
- Cohesive illustrated palette and lighting per section (indigo/charcoal shadows, pine and
  bamboo greens, amber lanterns, vermilion accents, pale mist).
- Painted lighting (lanterns, braziers, bell glow, shrine), drifting weather per section
  (leaves, fireflies, petals, embers).
- Procedural Web Audio: distinct sword swings, metal deflection, block, body/armor hits,
  footsteps by surface, takedown, finisher, bell/Echo, interaction, alert, boss phase,
  death, victory; procedural drone + pluck music moods per section; ambience beds.
- Complete UI: title, controls, settings (master/music/sfx volume, screen shake, parry
  assist, difficulty, render scale, collision debug), HUD, dialogue, Echo overlay, pause,
  death/retry, choice, ending screens, section cards, toasts, prompts.
- Reduced screen shake, parry assist and volume settings wired to the simulation/audio.

**M6 — Performance, release and packaging**
- Renderer: no shadow maps, capped DPR (≤ 1.5), render scale option, single bundled chunk,
  pooled effects, shared textures, weather as one Points draw call per kind.
- Resize, tab visibility, window blur, pause, audio autoplay (starts on title gesture).
- `npm run typecheck` — pass
- `npm test` — 5 files, 50 tests pass
- `npm run build` — pass (dist ≈ 737 kB JS / 190 kB gzip + 16 kB CSS)
- `npm run smoke` — pass (entry page 200, all referenced assets resolve)
- `npm run smoke:browser` — pass (title, canvas, echo, guard fight, stealth takedown, bell
  distraction, shrine puzzle, boss two phases, both endings, no page errors)
- `npm run package` — writes `the-hollow-path.zip` (dist + README)

## Known limitations

- Combat animation is procedural pose blending, not authored keyframe clips; each attack
  archetype has one swing pose set rather than a unique clip per attack id.
- No gamepad support (keyboard + mouse only, per the brief's control table).
- Headless-browser runs use SwiftShader software GL; real-GPU FPS was not measured on
  hardware, so no FPS figures are claimed.
- Enemy count is kept small (≤ 3 per section) as designed.
- Echo memory text is presented as a translucent overlay with an SVG motif rather than
  animated silhouette cinematics.

## Exact next task

None required — release complete. Possible future polish: keyframe animation clips,
gamepad support, a fifth Echo memory, and an in-browser "chapter select" from the title
(Continue already resumes from the last checkpoint/section).

## Commands

```bash
npm install
npm run dev            # http://localhost:3000
npm run typecheck
npm test
npm run build
npm run preview        # http://127.0.0.1:4173
npm run smoke
npm run smoke:browser  # needs playwright-core + local Chromium
npm run package        # -> the-hollow-path.zip
```

## Latest test results

- Typecheck: pass
- Vitest: 50 passed (motion 9, combat 12, ai 12, boss+puzzle 9, save 8)
- Build: pass
- Smoke (HTTP): pass
- Browser acceptance: ACCEPTANCE PASS (17 checks, 0 page errors)
