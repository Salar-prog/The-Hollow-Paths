# THE HOLLOW PATH — Codex Build Brief

> **Instruction:** Build the complete game described below in the current repository. Work autonomously through the milestones in order. Do not stop to ask questions. Where a detail is unspecified, choose the simplest option that preserves the intended experience and record the decision in `DECISIONS.md`. Do not stop after scaffolding or a prototype: the final result must be a complete, playable, approximately 20-minute single-player story game.

---

## 1. Product vision

Create **The Hollow Path**, an original, short, story-driven browser action-adventure with a distinctive **2.5D presentation**:

- **Environments:** illustrated 2D scenes, composed from layered, hand-crafted background artwork with parallax, foreground silhouettes, painted lighting and atmospheric effects.
- **Characters:** expressive, stylized, low-poly 3D characters with readable silhouettes and convincing movement and combat animation.
- **Sword:** a deliberately 2D illustrated sword sprite attached to the protagonist's hand, animated independently of the 3D character. The sword's visual sprite must not be used as the sole source of hit detection.
- **Camera:** cinematic side-on / slight three-quarter orthographic camera. The player moves horizontally and through a narrow depth lane, creating 2.5D combat and stealth without a fully 3D open world.
- **Experience:** approximately 20 minutes for a first complete playthrough, including a beginning, escalation, boss encounter, meaningful conclusion and replayable ending choice.
- **Platform:** desktop browser first. No account, backend, multiplayer, server, login, online dependency or installation required.

The game may take broad design inspiration from the precise sword deflections and posture pressure of *Sekiro*, the atmosphere and cinematic duels of *Ghost of Tsushima*, and the stealth, patrol observation and traversal of *Assassin's Creed*. These are reference points only. **The Hollow Path must have its own identity.** Do not reproduce their characters, names, maps, dialogue, interfaces, music, visual assets, story beats or distinctive proprietary designs.

### Non-negotiable priorities

1. The game must be fun to control and fight in.
2. The story must reach a satisfying conclusion in one short session.
3. The illustrated 2D / low-poly 3D hybrid must look intentional and visually cohesive, not like a collection of placeholders.
4. It must run well on modest integrated graphics and ordinary laptops.
5. Every required feature must work. A smaller polished game is better than a large unfinished one.

Do not add multiplayer, online services, procedural open-world generation, crafting, complex inventories, RPG loot systems, multiple playable characters or feature creep.

---

## 2. Story and setting

### Working premise

The story takes place in **Amahara Vale**, a fictional mountain province connected by old footpaths and signal bells. Years ago, the province's bell network guided travellers and warned settlements of danger. During a civil conflict, the bells became dangerous: a signal could guide rescuers, but it could also reveal the hiding places of refugees.

The protagonist, **Ren**, was once an apprentice Pathkeeper — a guardian responsible for maintaining the mountain paths and signal bells. During the Ashfall Night evacuation, Ren rang a warning bell against his mentor's instruction. The signal brought help too late and exposed the refugees' route. Ren fled, carrying the bell's clapper and years of guilt.

Years later, a bell rings from the abandoned village even though its clapper is missing. Ren returns. He finds soldiers searching the old path, traces of people who never left, and evidence that his former mentor **Sada** has been protecting survivors in secret. Sada has kept the bell network silent because he believes another signal will endanger them. Ren believes silence has become another kind of harm: it has buried the truth and left the survivors isolated.

The final confrontation is not a battle against a simple villain. Ren and Sada disagree about what protection requires. Their duel resolves the conflict physically; the player's final choice resolves it morally.

### Themes

- Silence can protect people, but it can also conceal wrongdoing.
- Guilt is not the same as responsibility.
- Protection without trust can become another form of control.
- Breaking a cycle does not erase what happened; it changes what happens next.

### Narrative requirements

- Tell the story through short dialogue exchanges, environmental details, found objects and brief illustrated memory echoes.
- Keep dialogue economical. No long lore dumps.
- Do not require voice acting. Use readable dialogue panels, character expressions, staging and sound.
- Establish Ren's past, Sada's motive and the refugees' situation clearly enough that the final choice makes sense.
- The story must be complete in this chapter. Do not end on a cliffhanger that requires a sequel.

### Ending choice

After the final duel, allow the player to choose:

1. **Ring the Bell — The Open Path:** Ren rings the restored bell. The survivors emerge and the truth of Ashfall Night can finally be shared. This risks exposing them in the short term, but gives them a chance to reconnect with neighbouring settlements.
2. **Keep the Bell Silent — The Hidden Path:** Ren leaves the bell silent and opens a concealed route for the survivors to leave safely. Their names and history remain private for now, but they are no longer trapped in the valley.

Both endings must be treated with dignity. Neither should be presented as a plainly correct or evil choice. Show the consequences in a short final scene and a distinct ending title. Save the selected ending locally so the player can revisit the choice from the chapter select / ending screen without replaying the entire game.

---

## 3. Twenty-minute chapter structure

Build one compact, continuous chapter with five connected sections. Target approximately 18–22 minutes on a first playthrough. Skilled players may finish faster; do not artificially slow movement or add filler to hit an exact timer.

| Section | Target time | Required experience |
|---|---:|---|
| 1. The Abandoned Road | 3 min | Opening scene, movement tutorial, first guard, first successful deflection. |
| 2. The Silent Village | 4 min | Exploration, environmental storytelling, first Echo memory, one stealth opportunity. |
| 3. The Bamboo Passage | 5 min | Patrol observation, bell distraction, stealth route, one elite encounter and a short traversal section. |
| 4. The Forgotten Shrine | 3 min | A short Echo-based environmental puzzle, story revelation and approach to the bell tower. |
| 5. The Last Guardian | 5 min | Boss duel against Sada, resolution and two ending choices. |

### Level design rules

- Use connected camera-width spaces and short transitions, not a sprawling map.
- Give each section a strong visual identity and one gameplay purpose.
- Provide a clear critical path. Optional detours may reveal extra story details but must not be required to finish.
- Include landmarks so players understand where they are and where they are going.
- Use foreground objects to create depth, but never obscure enemy attacks, the player or important interactables.
- Add checkpoints between major sections and immediately before the boss.
- Death must restart from the most recent checkpoint without replaying long dialogue or cutscenes.
- Do not make the game depend on pixel-perfect platforming.

---

## 4. Visual direction and presentation

### Overall art direction

Create an original **painterly mountain-fantasy aesthetic**: restrained, atmospheric, elegant and readable. It should evoke the emotional qualities of a hand-painted illustrated folktale rather than imitate a specific commercial game's art direction.

Use a controlled palette:

- deep indigo, charcoal and blue-grey for shadow and danger;
- muted pine, moss and bamboo green for the forest;
- warm amber and weathered cream for lanterns, interiors and memories;
- restrained vermilion / rust red for leaves, cloth accents and important story objects;
- pale mist and cool moonlight for depth.

Avoid a generic neon fantasy palette, excessive bloom, noisy particle spam, glossy plastic materials or a flat grey prototype look.

### 2D environment artwork

The environments must read as authored 2D illustrations, not as a row of primitive 3D boxes.

- Build each location from separate background, middle-ground, gameplay-ground and foreground layers.
- Use layered SVG or locally generated raster artwork as textures on camera-facing planes. A carefully drawn SVG with gradients, irregular silhouettes, textured overlays and selective detail is acceptable when raster art is unavailable.
- Add restrained parallax movement as the camera follows the player.
- Create atmospheric depth with painted fog layers, drifting leaves, rain where appropriate, lantern glow and subtle light shafts.
- Use foreground branches, roof edges, hanging cloth and grasses to frame the play area. These layers must not block gameplay readability.
- Use a small number of reusable illustrated environment modules, but vary composition, scale, palette and silhouettes between sections.
- Create distinct establishing compositions for the village, bamboo passage, shrine and bell tower.
- Do not use a single stretched background image for the entire game.

### 3D character art

Create low-poly 3D characters with a consistent scale, silhouette and material style.

- Ren must have a memorable silhouette: travel-worn layered clothing, a distinctive scarf or sash, tied-back hair, simple armour details and a restrained colour accent.
- Sada must be recognisably related in style but visually distinct: older, heavier stance, different armour silhouette and a weathered bell-keeper detail.
- Common enemies need readable silhouettes that communicate their role before they attack.
- Use flat-shaded or selectively smooth-shaded geometry, vertex colours and simple materials. Do not use high-resolution textures.
- Avoid visibly primitive mannequin characters. Add intentional proportions, layered garments, hair, belts, armour plates and small silhouette details.
- Characters must orient correctly toward movement, targets and the camera.
- Use local assets only at runtime. If using external models or animation assets, they must have a clearly compatible licence, be included in the project, and be listed in `ASSET_CREDITS.md`. Never fetch game assets from a remote URL while playing.
- If suitable freely licensed rigged models cannot be sourced efficiently, create original articulated low-poly models from custom geometry and joint-pivot groups, then animate them procedurally. Do not let asset hunting consume the project.

### The 2D sword

The protagonist's sword is intentionally **2D artwork**, not a conventional 3D weapon model.

- Draw an original sword sprite in SVG or a generated canvas texture, with a transparent background.
- Attach it to a hand socket on the 3D character and orient it toward the camera so it reads as a deliberate 2D/3D hybrid.
- Animate sword position, rotation, scale and swing arc for idle, ready, quick attack, heavy attack, deflection, finisher and sheathing.
- Create original slash trails and impact flashes as 2D effects.
- Keep the collision / hit volume independent of the sword sprite. Visual animation and actual attack timing must be synchronised through the same attack data.
- Ensure the blade remains visible against both light and dark backgrounds. Use a restrained outline or rim highlight if needed.

### Animation and effects

Animation quality is a primary feature, not optional polish.

Required player actions:

- idle with subtle breathing and cloth movement;
- walk, run and crouch;
- turn / change direction;
- jump and land;
- dodge / quickstep;
- quick attack combo;
- heavy attack;
- parry and successful deflection;
- stagger / hit reaction;
- stealth takedown;
- finisher;
- death and recovery;
- victory / sheathing.

Required enemy actions:

- idle / patrol / investigate;
- notice and alert;
- approach and strafe;
- attack wind-up, attack and recovery;
- parry reaction, stagger and hit reaction;
- defeat.

Use animation transitions rather than snapping between unrelated poses. Add brief, carefully controlled hit-stop, small camera impulse, sparks on metal contact, dust on landing, leaves disturbed by movement and clear telegraphs. Effects must reinforce timing and readability rather than cover the action.

---

## 5. Camera and world model

Use Three.js with an orthographic camera for a stable 2.5D presentation.

### Coordinate conventions

- `Y` is vertical and follows gravity.
- `X` is the main left/right movement axis.
- `Z` is a narrow depth lane used for near/far positioning, stealth and combat spacing.
- Keep the playable depth range constrained and explicitly defined per section.
- The camera looks across the `X/Y` play plane with a slight three-quarter angle so the 3D models show volume while the illustrated background remains readable.
- The camera may smoothly follow the player and make small authored framing adjustments during boss encounters. It must not rotate freely or become a fully 3D orbit camera.

### World and collision

- Use a lightweight custom kinematic movement and collision system. Do not install a full physics engine.
- Use capsules or simple bounding volumes for character collision, plus authored axis-aligned / segment collision for level geometry.
- Support ground detection, gravity, jump, landing, walls, low obstacles and simple step-up / vault interactions.
- Prevent the player from leaving the playable depth lane or walking through scenery.
- Use simple nav points / patrol paths for enemies. Do not implement a general-purpose navigation mesh.
- Keep collision geometry separate from decorative environment artwork.
- Make every collision shape visible in a development debug mode.

### Camera quality

- Keep the player and approaching enemies in frame.
- Never let foreground artwork hide a telegraph or hit effect.
- Use small camera shake only for heavy impacts and boss events; include a setting to reduce or disable it.
- Camera transitions between sections must be smooth and intentional.

---

## 6. Controls and interaction

Keyboard controls must be shown in the title screen's Controls panel and pause menu.

| Action | Default control |
|---|---|
| Move | A / D or Left / Right |
| Move through depth lane | W / S or Up / Down |
| Jump / vault at marked points | Space |
| Dodge / quickstep | Shift |
| Crouch | Ctrl |
| Quick sword attack | J or left mouse button |
| Heavy sword attack | K |
| Parry / guard | L or right mouse button |
| Interact / stealth takedown | E |
| Echo bell | Q |
| Pause | Escape |

Requirements:

- Support keyboard-only play. Mouse buttons are optional alternatives, not mandatory.
- Prevent browser scrolling and text selection while the game has focus, but preserve normal browser behaviour in menus and text fields.
- Provide clear prompts near interactable objects.
- Buffer appropriate combat inputs for a short, consistent window so the game feels responsive.
- Do not accept an attack input that bypasses a recovery or stun state.
- Include a restart-from-checkpoint option and a return-to-title option.
- Provide adjustable master volume, music volume, sound effects volume, screen shake and combat difficulty / parry assistance.

---

## 7. Combat system

Combat is the central gameplay system. It must feel deliberate, readable, responsive and fair. A small number of well-tuned actions is preferable to a large move list.

### Player moves

1. **Quick attack:** a fast, short-range slash. Supports a three-hit combo if the next input arrives within the combo window.
2. **Heavy attack:** slower, more committed strike with higher posture damage and better guard-breaking potential.
3. **Parry:** a timed defensive action. A correctly timed parry produces a distinct sound, bright but restrained impact effect, small hit-stop and strong enemy posture damage.
4. **Dodge / quickstep:** short directional movement with a brief invulnerability window. It must not travel through solid walls.
5. **Jump:** a modest jump for traversal and avoiding selected low attacks. Do not turn combat into a jumping game.
6. **Crouch / stealth takedown:** move quietly and take down unaware enemies from a valid close range and rear / side angle.
7. **Finisher:** contextual short finishing animation when a common enemy's posture is broken or it is otherwise exposed.

### Combat timing and feedback

- Use data-driven attack definitions in one shared combat configuration module.
- Each attack definition must specify wind-up, active and recovery phases, damage, posture damage, range, hit volume, movement impulse, combo link window and sound / effect cues.
- Suggested starting values: parry window around 0.18–0.22 seconds; dodge duration around 0.35 seconds with a shorter invulnerability window; ordinary attack telegraphs at least 0.45 seconds. Tune by playtesting rather than treating these as immutable.
- Use a small input buffer (approximately 150–220 ms) for attacks and defensive actions.
- Do not allow simultaneous attacks to stack damage repeatedly on one target during one swing.
- Add a modest hit-stop on a successful deflection or heavy hit. Never freeze the game long enough to feel unresponsive.
- Distinguish a normal block, a successful parry, a failed parry and an unblockable attack through animation, sound, effect and UI.
- Make enemy attacks physically readable: visible wind-up, attack direction, active interval and recovery.
- All combat values must be easy to tune without editing several files.

### Health and posture

- Ren has a health bar and a posture bar.
- Enemies have health and posture. Successful attacks and deflections build enemy posture.
- When an ordinary enemy's posture breaks, it enters a short stagger window that allows a finisher or decisive attack.
- Boss posture resets more slowly and creates a shorter but meaningful opening.
- Do not add a large equipment or consumable system.
- Player death restarts from a checkpoint. Avoid long death animations or repeated unskippable cinematics.

### Damage fairness

- Use explicit attack phases and hitboxes; do not apply damage based only on distance every frame.
- One attack may hit a given target at most once unless its data explicitly defines multiple hits.
- Give the player a brief hit-stun / invulnerability period after taking damage to prevent unfair rapid multi-hit deaths.
- Tune enemy damage so a new player can learn. Add difficulty / parry-assist settings without removing the core combat loop.

---

## 8. Enemies, stealth and boss

### Common enemy archetypes

Create exactly three common enemy roles, each with a distinct silhouette, combat pattern and patrol behaviour:

1. **Wayfinder:** light sword soldier. Quick approach, simple slash, easy to read and parry. Introduces basic combat.
2. **Iron Guard:** heavier soldier. Slow committed attacks, stronger posture and a guard-breaking heavy swing. Encourages dodging and heavy attacks.
3. **Lookout:** patrol / ranged observer. Uses a short-range signal tool or simple projectile to pressure the player and call nearby guards. Can be distracted or silently removed.

Do not create large enemy crowds. Most encounters should have one or two enemies; a maximum of three simultaneous common enemies is acceptable if the space remains readable.

### Enemy AI state machine

Implement explicit, testable states:

- `PATROL`
- `INVESTIGATE`
- `ALERT`
- `APPROACH`
- `STRAFE`
- `WINDUP`
- `ATTACK`
- `RECOVER`
- `STAGGERED`
- `SEARCH`
- `RETURN`
- `DEFEATED`

AI requirements:

- Enemies need line-of-sight checks, a limited hearing radius, facing direction and simple field-of-view logic.
- Crouching, cover and distance should affect detection.
- A bell distraction should send nearby enemies to investigate its location rather than teleporting them.
- Enemies must not see through solid level blockers.
- After losing sight, enemies search briefly before returning to patrol.
- Telegraphs must be readable and consistent. No random instant attacks.
- Use a small authored set of paths and waypoints. Avoid complex pathfinding.

### Stealth

- Crouch reduces movement speed and detection range.
- Guards have visible facing direction / awareness cues.
- Include at least two meaningful stealth opportunities, including one route that bypasses a direct fight.
- An unaware enemy can be taken down from close range and a suitable approach angle.
- A discovered player must be able to recover through line-of-sight break and searching; detection should not instantly fail the whole chapter.
- Do not create a full stealth sandbox. Build a few carefully staged stealth encounters.

### Boss: Sada, the Last Guardian

Sada is the final boss and the emotional centre of the chapter. He is a former mentor, not a monster.

- One complete boss encounter with two phases and clear visual / audio transitions.
- Phase 1 teaches a three-part rhythm: measured slash, delayed heavy strike, then a thrust that must be dodged or otherwise answered according to its telegraph.
- Phase 2 adds a bell-resonance attack and tighter combinations, but preserves readable openings.
- At least one attack should reward a perfect deflection; at least one should clearly require a dodge rather than a parry.
- Give the boss short, authored dialogue lines at the start, phase transition and defeat. Do not interrupt the fight with frequent dialogue.
- Boss posture, health, phase transitions and attack selection must be deterministic enough to test and fair enough to learn.
- On defeat, Sada yields. Do not present a mandatory graphic execution.
- Provide a pre-boss checkpoint and a retry that returns quickly to the fight.

---

## 9. The Echo mechanic

The Echo system is the game's original connective mechanic. It links exploration, story and combat without becoming a complicated resource-management system.

### Exploration Echoes

- The player can press `Q` near marked objects, places or bell mechanisms to listen to a brief memory.
- Show a short translucent, painterly memory overlay: silhouettes, a few animated shapes, a sound cue and concise text where necessary.
- Echoes reveal story information, clues or the intended order of an environmental interaction.
- Include at least three authored Echo memories in the chapter.
- Echoes must be skippable and must not trap the player in a long cutscene.

### Bell distraction

- At designated stealth points, Ren can use the small bell charm to send a sound pulse to a marked surface or nearby location.
- Nearby guards investigate the sound using their normal AI state machine.
- The distraction has a cooldown and clear feedback. Do not let it work through every wall or distract every enemy on the map.
- This is a limited, authored stealth tool, not a physics-based throwable simulation.

### Combat resonance

- A successful perfect deflection creates a distinctive resonance ring and briefly exposes the enemy's next opening / posture vulnerability.
- This is primarily feedback and a tactical window. Do not add several currencies, upgrade trees or complicated charge rules.
- The same sound and visual language should connect combat deflections to the memories found during exploration.

### Shrine puzzle

- Include one short puzzle where the player uses Echo memories to infer and activate a simple sequence of three bells or resonant objects.
- The solution must be inferable from the memory, with visual and audio confirmation for each correct step.
- Avoid obscure trial-and-error or a puzzle that blocks the main story for too long.

---

## 10. User interface and sound

### Screens

- Title screen with game logo, atmospheric animated background, `Begin`, `Continue` (when a save exists), `Controls` and `Settings`.
- Minimal in-game HUD: player health, player posture, enemy posture / boss health when relevant, interaction prompts and a small objective hint.
- Dialogue / memory presentation with readable typography and clear speaker identity.
- Pause menu with resume, controls, settings, restart checkpoint and return to title.
- Death / retry state that does not require returning to the title screen.
- Ending screen with ending title, short epilogue and options to replay the final choice or return to title.

### UI art direction

- Use restrained illustrated panels, paper / ink motifs and simple transitions.
- Avoid generic sci-fi HUD elements, clutter, excessive icons or tiny text.
- Keep important information readable at 1280×720 and 1920×1080.
- Respect browser viewport resizing and device pixel ratio without rendering the game at an unnecessarily high internal resolution.

### Audio

- Use original audio. Do not copy music or sound from reference games.
- Provide distinct cues for sword swings, metal deflection, body impacts, footsteps on different surfaces, stealth takedowns, bell / Echo, interaction, enemy alert, boss phase change, damage and death.
- Use short original ambient music layers and environmental ambience for the different locations.
- Web Audio API synthesis is acceptable for simple sound effects. For music, use a small original procedural motif or properly licensed local audio assets; do not create an unpleasant collection of raw beeps and call it a soundtrack.
- Use positional / panning cues sparingly where useful, but keep the mix clear.
- Provide separate master, music and effects volume controls. Audio must respect browser autoplay restrictions: begin playback only after the player interacts with the title screen.

---

## 11. Technical stack and project architecture

Use a small, reliable browser stack. Do not introduce a game framework or a physics engine.

- TypeScript with `strict: true`.
- Three.js for rendering and 3D character scenes.
- Vite for local development and production builds.
- Vitest for unit tests.
- Native Web Audio API for simple synthesized effects / audio control.
- `localStorage` for settings, checkpoint and ending choice.
- npm with a committed `package-lock.json`.

Use current stable compatible package versions when the project is created. Do not use prerelease packages. Avoid unnecessary dependencies.

### Required commands

- `npm install`
- `npm run dev` — starts the browser game at `http://localhost:3000`.
- `npm run typecheck`
- `npm test`
- `npm run build`
- `npm run preview` — serves the production build locally.
- `npm run smoke` — checks that the built game can be served and that required assets load.
- `npm run package` — creates a ZIP containing the production-ready static game and README / hosting instructions.

The project must be fully static. It must not require a Node server in production. Vite's development server is only for development.

### Suggested project layout

```text
.
├── public/
│   └── assets/
│       ├── backgrounds/
│       ├── characters/
│       ├── effects/
│       ├── audio/
│       └── ui/
├── src/
│   ├── main.ts
│   ├── app/
│   │   ├── Game.ts
│   │   ├── GameState.ts
│   │   └── SaveManager.ts
│   ├── scene/
│   │   ├── SceneManager.ts
│   │   ├── CameraController.ts
│   │   ├── EnvironmentLayers.ts
│   │   └── LevelCollision.ts
│   ├── characters/
│   │   ├── CharacterModel.ts
│   │   ├── CharacterAnimator.ts
│   │   ├── PlayerController.ts
│   │   └── EnemyController.ts
│   ├── combat/
│   │   ├── CombatConfig.ts
│   │   ├── CombatSystem.ts
│   │   ├── HitDetection.ts
│   │   ├── PostureSystem.ts
│   │   └── BossController.ts
│   ├── ai/
│   │   ├── EnemyBrain.ts
│   │   ├── Perception.ts
│   │   └── PatrolPaths.ts
│   ├── stealth/
│   │   └── StealthSystem.ts
│   ├── story/
│   │   ├── StoryDirector.ts
│   │   ├── Dialogue.ts
│   │   ├── EchoSystem.ts
│   │   └── ChapterData.ts
│   ├── levels/
│   │   ├── LevelLoader.ts
│   │   ├── AbandonedRoad.ts
│   │   ├── SilentVillage.ts
│   │   ├── BambooPassage.ts
│   │   ├── ForgottenShrine.ts
│   │   └── BellTower.ts
│   ├── audio/
│   │   └── AudioManager.ts
│   ├── ui/
│   │   ├── TitleScreen.ts
│   │   ├── HUD.ts
│   │   ├── DialogueUI.ts
│   │   ├── PauseMenu.ts
│   │   └── EndingScreen.ts
│   └── styles/
│       └── main.css
├── tests/
├── DECISIONS.md
├── PROGRESS.md
├── ASSET_CREDITS.md
├── README.md
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

This is a suggested separation, not a requirement to create empty files. Keep modules focused. Avoid enormous files, but do not split code into needless one-function files.

### Architecture rules

- Keep rendering, input, simulation, combat, AI, story and UI concerns separate.
- Use a fixed or semi-fixed simulation timestep with delta-time clamping so frame-rate changes do not break combat timing.
- Use one authoritative local game state. There is no network authority because the game is single-player.
- Use explicit finite state machines for the player, common enemies, boss and chapter flow.
- Put tunable combat and movement values in configuration modules.
- Use object pooling or reuse for frequent temporary effects where it materially helps performance.
- Dispose of Three.js geometries, materials, textures, event listeners and audio resources when leaving scenes.
- Handle browser resize, focus loss, pause and visibility changes correctly.
- Pause gameplay when the browser tab becomes hidden. Do not let enemies continue attacking while the player cannot see the game.
- Do not fetch assets from external services at runtime. All assets needed to play must be included in the build.
- Store save data defensively. If localStorage is unavailable or corrupted, the game must still start with default settings.

---

## 12. Performance and accessibility targets

The game should run on ordinary laptops with integrated graphics, including older Intel integrated GPUs.

### Performance goals

- Target 60 FPS on a typical modern integrated GPU at 720p–1080p.
- Remain playable at 30 FPS on a modest older integrated GPU at 720p.
- Use an internal render scale option if needed; do not render at excessive device-pixel ratios by default.
- Keep character geometry modest and use instancing for repeated background details where useful.
- Prefer baked / painted background lighting over expensive real-time global illumination.
- Keep real-time shadows limited to the characters and a small number of nearby objects. Use painted shadows for the environment.
- Keep particle counts controlled and avoid large full-screen transparent layers.
- Use compressed or appropriately sized textures; do not ship unnecessarily huge images.
- Load only the current section's expensive assets where practical. Avoid long loading stalls between adjacent sections.

### Accessibility and comfort

- Include a parry-assist option that slightly widens the timing window.
- Include a screen-shake toggle and volume controls.
- Do not communicate attacks through colour alone; use animation, sound and shape / timing cues.
- Use readable UI text and adequate contrast.
- Allow dialogue and memory sequences to be skipped or advanced.
- Provide pause at any safe moment, including during boss retries.

These are targets. Measure performance and document the actual test hardware / browser where available. Never claim an FPS result that has not been measured.

---

## 13. Testing and definition of done

### Automated tests

Write Vitest tests for at least:

- movement acceleration, direction changes, jumping and collision constraints;
- player state transitions and attack input buffering;
- attack active windows and one-hit-per-swing protection;
- parry success / failure timing;
- posture accumulation, break and recovery;
- enemy perception, line of sight, distraction and return-to-patrol;
- boss phase transitions and attack cooldowns;
- Echo puzzle sequence validation;
- checkpoint loading, ending selection and corrupted / missing save data.

### Smoke test

`npm run smoke` must:

1. build or serve the production output;
2. request the game entry page and confirm a successful response;
3. verify that referenced JavaScript, CSS and required local assets resolve;
4. fail on missing required assets or build exceptions.

If a headless browser is already available in the environment, add a browser smoke test that launches the game, verifies the title screen, starts a new game and checks that the game canvas is created. Do not make the base project depend on a large browser download just to run its normal build.

### Manual acceptance checklist

The project is not done until all of the following are true:

- A new player can open the game in a browser and start playing without setup beyond opening the URL.
- The title screen, controls, settings and pause menu work.
- Ren can move, turn, use the depth lane, jump / vault at marked points, crouch and dodge.
- The 2D sword is visibly attached to the 3D character and animates correctly through attacks and deflections.
- Quick attacks, combos, heavy attacks, parries, dodges, posture breaks and finishers work.
- Enemies patrol, detect, investigate, attack, recover, search and return to patrol correctly.
- Stealth takedowns and bell distractions work in the authored sections.
- All three common enemy archetypes are distinguishable and functional.
- The Echo memories and shrine puzzle work.
- The boss has two readable phases, can be defeated and leads to the ending choice.
- Both endings are playable, distinct and saved.
- The player can die, retry from checkpoints and finish the chapter without softlocks.
- The complete first playthrough takes approximately 18–22 minutes for a reasonably attentive player.
- No placeholder text, missing assets, debug UI, broken links or fatal console errors remain in the release build.
- `npm run typecheck`, `npm test`, `npm run build` and `npm run smoke` all pass.
- `README.md` explains development, controls, building, packaging and static hosting.
- `npm run package` produces a ZIP that can be extracted and hosted as a static browser game.

---

## 14. Milestones — complete in order

Do not start the next milestone until the current one runs and passes its required checks. After each milestone, update `PROGRESS.md`, run typecheck / tests / build, fix errors and create a Git commit if the repository is a Git repository.

### Milestone 0 — Inspect and establish the project

- Inspect the repository and preserve any useful existing work.
- Create the TypeScript / Vite / Three.js project structure.
- Configure strict typechecking, Vitest, development on port 3000 and production build.
- Create `README.md`, `DECISIONS.md`, `PROGRESS.md` and `ASSET_CREDITS.md`.
- Make a working title screen and a simple test scene.
- Confirm the game opens at `http://localhost:3000` using `npm run dev`.

**Exit criteria:** typecheck, tests and build pass; the title screen opens in the browser.

### Milestone 1 — 2.5D character and illustrated world prototype

- Implement the orthographic camera, coordinate system, depth lane and camera follow.
- Create one visually intentional illustrated environment for The Abandoned Road, with multiple 2D parallax layers.
- Create Ren as a low-poly 3D character with a useful articulated hierarchy and baseline idle / walk / run / jump animations.
- Add the 2D sword sprite attached to the hand.
- Implement movement, gravity, ground collision, walls, depth constraints, jump and dodge.
- Add a development collision-visualisation mode.

**Exit criteria:** the character moves reliably through the illustrated scene, the hybrid art style is immediately visible, and no collision or camera softlocks occur.

### Milestone 2 — Combat feel

- Implement the player combat finite state machine.
- Implement quick attack combo, heavy attack, parry, successful deflection, dodge, hit reaction and death.
- Synchronise 2D sword animation, hit windows, trails, impact effects and audio cues.
- Implement health, posture, stagger, finisher and input buffering.
- Create the Wayfinder enemy with complete patrol / combat / defeat behaviours.
- Add a compact combat test arena or replayable test encounter.

**Exit criteria:** the player can fight the Wayfinder repeatedly; parries feel responsive; attack timing is deterministic and covered by tests.

### Milestone 3 — Stealth, Echo and enemy variety

- Implement perception, line of sight, hearing, alert, search and return-to-patrol.
- Implement crouching, guard-facing cues, stealth takedowns and bell distractions.
- Add the Iron Guard and Lookout archetypes.
- Implement the Echo memory presentation and combat-resonance feedback.
- Test the main stealth and AI behaviours.

**Exit criteria:** a complete small stealth encounter can be played in more than one way and the three enemy roles behave distinctly.

### Milestone 4 — Complete story chapter and boss

- Build all five connected sections and their collision / traversal.
- Add authored dialogue, memory events, optional story details and checkpoint placement.
- Implement the three-object shrine puzzle.
- Build Sada as the boss with two phases, readable attacks and a retry checkpoint.
- Implement boss defeat, the final choice and both ending scenes.
- Implement save / continue and ending persistence.

**Exit criteria:** a new player can complete the whole chapter and reach either ending without developer intervention or softlocks.

### Milestone 5 — Art, animation, audio and presentation polish

- Replace rough art with final cohesive illustrated 2D layers for all locations.
- Improve character silhouettes, materials, movement, combat poses and transitions.
- Polish the 2D sword sprite and all attack / deflection effects.
- Add foliage movement, leaves, fog, rain / dust where appropriate, lanterns and subtle atmospheric movement.
- Add original sound effects, music, environmental ambience and UI sound.
- Complete title screen, HUD, dialogue, pause, settings, death, checkpoint and ending UI.
- Add reduced screen shake, parry assist and volume settings.

**Exit criteria:** no major placeholder visuals or audio remain; the game has a consistent art direction and a clear presentation identity.

### Milestone 6 — Performance, release and packaging

- Profile the game and reduce avoidable draw calls, texture sizes, overdraw and expensive effects.
- Test at 720p and 1080p; add an internal resolution / quality option if necessary.
- Fix resizing, tab visibility, focus loss, audio autoplay and local save edge cases.
- Run all automated tests and the full manual acceptance checklist.
- Write final README and asset credits.
- Implement `npm run package` and generate the static game ZIP.

**Exit criteria:** all definition-of-done checks pass and the packaged game runs from a static host without a backend.

---

## 15. Budget and agent operating instructions

The available model/API budget is approximately **US$10 total**. Treat it as a hard resource constraint.

- Prefer one capable coding model for implementation rather than repeatedly switching models and re-sending context.
- Keep the project brief and `PROGRESS.md` as the source of truth. At the beginning of a new session, read those files and only the source files relevant to the next task.
- Do not repeatedly reread unchanged files.
- Do not print entire source files into the conversation. Use concise diffs, summaries and command output.
- Use quiet command flags where possible. Do not dump dependency trees or enormous logs.
- Run focused tests after a change, then the full checks at milestone boundaries.
- Batch related file edits into coherent tasks, but do not attempt to implement the whole game in one unverified generation pass.
- Do not spend large amounts of inference searching for perfect external assets. Use a good-enough licensed asset or create an original procedural / illustrated asset and continue.
- Do not introduce unnecessary frameworks, agents, MCP servers, databases or services.
- If the same bug survives three well-targeted attempts, simplify the feature, document the trade-off in `DECISIONS.md` and move forward.
- If time or budget becomes constrained, protect the playable story, combat, boss and visual identity. Cut optional content before cutting the ending or core combat.
- Never mark a milestone complete unless its exit criteria have actually been tested.

### Required project records

`PROGRESS.md` must always contain:

- completed milestone and verified features;
- current known bugs / limitations;
- exact next task;
- commands to install, run, test and build;
- latest test results.

`DECISIONS.md` must record meaningful deviations, simplified systems, technical choices and why they were made.

`ASSET_CREDITS.md` must list every third-party asset, its source, author where known, licence and any required attribution. If all assets are original, say so explicitly.

---

## 16. Final instruction

Build **The Hollow Path** as a complete, compact and memorable game — not as a generic demo and not as a feature checklist.

The intended player experience is:

- They see an evocative illustrated world and a distinctive 3D protagonist.
- Movement feels immediate and the 2D sword feels connected to the character.
- They learn to read enemies, deflect, dodge and exploit openings.
- They use stealth and Echoes to move through the province.
- They become invested in Ren and Sada's disagreement.
- They face a satisfying final duel and make a choice that gives the short journey meaning.
- They reach a complete ending and can share the browser game with another person through a URL.

**A small, polished, cohesive 20-minute game is the goal. Do not sacrifice feel, clarity, visual identity or story completion for feature count.**
