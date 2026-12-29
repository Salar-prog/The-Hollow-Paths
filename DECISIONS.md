# The Hollow Path — Decisions

Meaningful deviations, simplified systems and technical choices, in the
order they were made.

## Stack

- **TypeScript 7 / Vite 8 / Vitest 5** — the current stable versions at project creation.
  `tsconfig.json` uses `strict`, `noUnusedLocals`, `noUnusedParameters`.
- **No game framework, no physics engine.** Three.js for rendering only; movement,
  collision, combat, AI and perception are hand-written pure modules under `src/world`,
  `src/combat`, `src/ai`, `src/story` so they can be unit-tested in Node without WebGL.
- **`base: './'`** in Vite so the built game works from any static path or subdirectory.
- **No external art or audio assets.** All backdrop art is generated as SVG in
  `src/scene/art/Painter.ts`, all characters are custom low-poly geometry, all audio is
  Web Audio synthesis. This guarantees the "no remote runtime assets" rule and keeps the
  build small.

## Rendering

- **Orthographic camera with a slight downward pitch (11°)** instead of a fully
  three-quarter camera. The pitch is small enough that the 2D parallax layers stay
  readable while the low-poly characters still show volume.
- **Backdrop layers** are camera-facing planes textured with SVG-to-data-URL images.
  Because the SVG sizes (1920×900) are in artwork pixels, not world units, the planes are
  sized explicitly in world units (~30–54 wide) so their key lines (ridge base, tree base,
  ground line) land in the ~10-unit-tall view. `parallax` is applied as
  `x = cameraX + (anchorX - cameraX) * parallax`.
- **Painted shadows only** — real-time shadow maps are disabled for integrated-GPU
  performance. Directional + hemisphere + ambient lights give the low-poly shading.
- **ACES tone mapping** with exposure 1.22 for a consistent painted warmth.
- **Render order + depthTest**: background layers sit at z ≈ −12 (behind gameplay),
  foreground layer at z ≈ +5 with depthTest off and renderOrder 50 so it frames the
  scene without hiding telegraphs or hit effects.

## Simulation

- **Fixed 1/60 s simulation step** with an accumulator (max 6 steps/frame, delta clamped
  to 0.1 s). Rendering interpolates nothing; movement is smoothed visually by the camera
  and animation blending. This keeps combat windows deterministic in tests and in game.
- **Attack timing lives in `CombatConfig.ts`** as `AttackDef` records (windup / active /
  recovery / damage / posture / range / depth tolerance / y tolerance / impulse / combo
  window / cue / trail).
- **`CombatantCore`** is shared by Ren, common enemies and the boss so parry, block,
  dodge, hit-stun, i-frames and one-hit-per-swing behave identically. A swing's hit set
  is keyed by target id; `resolveIncoming` refuses a second hit in the same swing.
- **Posture** is a separate `PostureSystem` (accumulate → break → stagger window →
  reset; decay after a delay). Boss posture resets slower (longer decay delay) and has a
  shorter stagger window (1.6 s) than common enemies.
- **Parry** is a timed window (0.20 s, 0.30 s with assist). "Perfect" is the first 0.10 s
  of that window and produces a distinct sound, ring effect, hit-stop and much stronger
  posture damage. A normal block is produced only while the guard key is held; an
  expired parry with the key held degrades to a block.
- **Input buffering** of 0.19 s for attacks / dodge / parry / interact. Buffered inputs
  are only consumed when the controller accepts them, so a press during hit-stun still
  counts once control returns.
- **Hit-stop** of 45–75 ms on perfect deflects and heavy hits; the simulation pauses
  combat resolution for that many seconds without blocking the animation clock.
- **Depth lane** is constrained per section to z ∈ [−1.1, 1.1] and characters collide
  with authored axis-aligned solids (walls, carts, ledges, gate piers) using capsule
  approximation. Ledges ≤ 0.55 units are auto step-up; a marked "vault" zone gives a
  small jump boost when Space is pressed there.

## AI

- **`EnemyBrain`** is a pure state machine: `PATROL → INVESTIGATE → ALERT → APPROACH →
  STRAFE → WINDUP → ATTACK → RECOVER → STAGGERED → SEARCH → RETURN → DEFEATED`.
  Decisions use a seeded `Rng` so tests are deterministic.
- **Perception** uses distance + facing half-cone + line-of-sight against authored
  blocker rectangles + crouch range reduction; a notice meter fills while visible and
  decays when hidden. A close-range "heard at your back" rule makes melee attackers
  turn even when out of the cone.
- **Distraction**: the Echo bell charm sends nearby non-aware enemies to the spot via
  `INVESTIGATE` (walking, not teleporting) with a 7.5 s cooldown and 10.5-unit range.
  The Lookout's alert raises a signal that sends neighbours to investigate its position.
- **Stealth takedown**: from behind (dot product) or any side of a posture-broken enemy
  at ≤ 1.9 units; `E`. It is a silent kill, not a damage roll.
- **Boss** has its own deterministic `BossBrain` (pattern cycles, not random), with
  phase 1 = slash → delayed heavy → thrust rhythm and phase 2 adding bell resonance
  (`bellWave`), `doubleCut`, `leapingCut` and faster cooldowns. The thrust is
  `unblockable: true` and `canDeflect: false` so it must be dodged.

## Story and UI

- **All story content is data** in `src/story/ChapterData.ts` (dialogue beats, boss
  lines, two endings, Echo text) and each level definition (`src/levels/*`).
- **Echo memories** are a full-screen translucent overlay with an SVG motif, skippable
  with `E`, `Enter`, `Q` or click; they never block progress.
- **Chapter flow** is a `GameMode` union: title / playing / dialogue / echo / pause /
  dead / choice / ending / transition.
- **Checkpoints** are written to `localStorage` on section entry and key beats (before
  the guard, village lookout, bamboo elite, shrine puzzle, boss). On death the player is
  returned to the last checkpoint position within the same section; enemies placed on
  the same spawn are re-created, while defeated enemies stay defeated.
- **Endings** are stored as `'open' | 'hidden'` with the whole save sanitized on load;
  the ending screen can replay the final choice without replaying the chapter.
- **No blocking OS dialogs**: `window.confirm`/`alert` are never used. Wrong save data
  is silently sanitized to defaults.

## Audio

- **Web Audio synthesis only.** `AudioManager` builds short envelopes, band-passed
  noise bursts, inclusive metal partials for sword/bell sounds, an LFO-driven drone with
  a deterministic wandering pluck melody per mood, and filtered-noise ambience. Audio
  is created only on the first user gesture (`Begin` / `Continue`), respecting autoplay.
- **Music moods** exist per section (road, village, bamboo, shrine, boss, ending, title)
  and are cross-faded by stopping and starting the drone/pluck loops.

## Testing

- **Pure modules** (`Motion`, `CombatCore`, `PostureSystem`, `EnemyBrain`, `Perception`,
  `BossBrain`, `EchoPuzzle`, `SaveManager`) are covered by 50 Vitest tests.
- **Browser smoke tests** use the locally installed `chrome-headless-shell` via
  `playwright-core` (dev only, not required by `npm run build`). The base smoke script
  checks the production output and assets over HTTP without a browser; a browser pass
  is available as `npm run smoke:browser`.
- **Manual / scripted acceptance** is done with `scripts/playtest2.mjs` (title → road
  → village → bamboo → shrine → tower → both endings) in the dev environment.

## Trade-offs made under time constraints

- Enemy and boss attack *animation* is procedural pose blending (no keyframe clips).
  It reads clearly and is consistent, but it is simpler than a hand-authored animation
  set.
- Only one main-arm sword swing animation per attack archetype (quick / heavy / thrust /
  swing), rather than a unique clip per attack id.
- The shrine puzzle's bells each accept only one ring; the Echo memory teaches the
  order and a wrong ring resets the sequence.
- The Iron Guard and Lookout use the same attack-resolution core as the Wayfinder; they
  differ in profile stats, silhouette, guards vs. signal tool, patrol behaviour and
  intended counterplay (heavy attacks vs. stealth/distraction).
