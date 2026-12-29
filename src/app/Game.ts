/**
 * Game orchestrator: main loop, authoritative local game state, section
 * loading, combat resolution, camera, story beats, UI and checkpoints.
 */

import * as THREE from 'three';
import { SceneManager } from '../scene/SceneManager';
import { CameraController } from '../scene/CameraController';
import { InputManager } from '../input/Input';
import { GameState } from '../app/GameState';
import { PlayerEntity } from '../characters/PlayerEntity';
import { EnemyEntity } from '../characters/EnemyEntity';
import { CollisionDebug } from '../scene/CollisionDebug';
import { TitleScreen } from '../ui/TitleScreen';
import { HUD, DialogueUI, EchoOverlay, PauseMenu, DeathScreen, ChoiceScreen, EndingScreen } from '../ui/Screens';
import { audio } from '../audio/AudioManager';
import { AbandonedRoad } from '../levels/AbandonedRoad';
import { SilentVillage } from '../levels/SilentVillage';
import { BambooPassage } from '../levels/BambooPassage';
import { ForgottenShrine } from '../levels/ForgottenShrine';
import { BellTower } from '../levels/BellTower';
import type { LevelDef, PropDef } from '../levels/types';
import { stepMover, resolveActorOverlap, type Solid, type WorldBounds } from '../world/Motion';
import type { Rect2 } from '../ai/Perception';
import { TIMINGS, BOSS, type AttackDef } from '../combat/CombatConfig';
import { BossBrain } from '../combat/BossBrain';
import { EchoPuzzle, SHRINE_SOLUTION } from '../story/EchoPuzzle';
import { NARRATION, ENDINGS, type DialogueLine } from '../story/ChapterData';
import type { EndingId } from '../app/SaveManager';

const LEVELS: LevelDef[] = [AbandonedRoad, SilentVillage, BambooPassage, ForgottenShrine, BellTower];
const FIXED_DT = 1 / 60;
const MAX_ACCUM = 0.1;

type GameMode = 'title' | 'playing' | 'dialogue' | 'echo' | 'pause' | 'dead' | 'choice' | 'ending' | 'transition';

export class Game {
  private canvas: HTMLCanvasElement;
  private sceneMgr: SceneManager;
  private cameraCtl: CameraController;
  private input: InputManager;
  private state: GameState;
  private debug: CollisionDebug;
  private player: PlayerEntity;
  private enemies: EnemyEntity[] = [];
  private boss: EnemyEntity | null = null;
  private bossBrain = new BossBrain();
  private bossStarted = false;
  private bossPatternActive = false;

  private title: TitleScreen;
  private hud: HUD;
  private dialogue: DialogueUI;
  private echo: EchoOverlay;
  private pause: PauseMenu;
  private death: DeathScreen;
  private choice: ChoiceScreen;
  private ending: EndingScreen;

  private mode: GameMode = 'title';
  private level: LevelDef = AbandonedRoad;
  private activeSolids: Solid[] = [];
  private activeBlockers: Rect2[] = [];
  private firedTriggers = new Set<string>();
  private hitStop = 0;
  private deathTimer = 0;
  private bellCooldown = 0;
  private lockTimer = 0;
  private stepTimer = 0;
  private accumulator = 0;
  private lastFrame = performance.now();
  private worldTime = 0;
  private transitionTimer = 0;
  private pendingSection: number | null = null;
  private shrinePuzzle: EchoPuzzle | null = null;
  private shrineBellsAnswered = new Set<string>();
  private pendingDialogueResume: (() => void) | null = null;
  private dialogueQueue: Array<{ lines: DialogueLine[]; onDone?: () => void }> = [];
  private readonly fade: HTMLElement;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.canvas = canvas;
    this.fade = document.getElementById('fade') ?? document.createElement('div');
    this.sceneMgr = new SceneManager(canvas);
    this.cameraCtl = new CameraController({ viewHeight: 8.8, pitchDeg: 11 });
    this.input = new InputManager(TIMINGS.inputBuffer);
    this.state = new GameState();
    this.debug = new CollisionDebug();
    this.sceneMgr.scene.add(this.debug.group);
    this.player = new PlayerEntity();
    this.sceneMgr.gameplay.add(this.player.root);

    this.title = new TitleScreen(uiRoot, {
      onBegin: () => {
        audio.start();
        this.state.resetProgress();
        this.loadSection(0);
      },
      onContinue: () => {
        audio.start();
        this.loadSection(this.state.saves.save.section, this.state.saves.save.checkpoint ?? undefined);
      },
      onSettingsChange: (p) => this.onSettingsChange(p),
    }, this.state.settings, this.state.hasContinue);

    this.hud = new HUD(uiRoot);
    this.dialogue = new DialogueUI(uiRoot);
    this.echo = new EchoOverlay(uiRoot);
    this.pause = new PauseMenu(uiRoot, {
      onResume: () => this.resumeFromPause(),
      onRestartCheckpoint: () => {
        this.pause.hide();
        this.state.paused = false;
        this.loadSection(this.state.section, this.state.checkpoint ?? undefined);
      },
      onReturnToTitle: () => this.returnToTitle(),
      onSettingsChange: (p) => this.onSettingsChange(p),
      settings: this.state.settings,
    });
    this.death = new DeathScreen(uiRoot);
    this.death.onRetry = () => this.loadSection(this.state.section, this.state.checkpoint ?? undefined);
    this.death.onTitle = () => this.returnToTitle();
    this.choice = new ChoiceScreen(uiRoot);
    this.choice.onChoose = (ending) => this.selectEnding(ending);
    this.ending = new EndingScreen(uiRoot);
    this.ending.onReplayChoice = () => {
      this.mode = 'choice';
      audio.applyMood('ending');
      this.choice.show();
    };
    this.ending.onReturnToTitle = () => this.returnToTitle();
    this.ending.onBeginAnew = () => {
      this.state.resetProgress();
      audio.applyMood('title');
      this.title.updateSettings(this.state.settings, false);
      this.mode = 'title';
      this.title.show();
      this.returnToTitle();
    };

    this.dialogue.onFinish = () => {
      const cb = this.pendingDialogueResume;
      this.pendingDialogueResume = null;
      if (this.mode === 'dialogue') this.mode = 'playing';
      cb?.();
      // If another beat queued up while reading, play it now.
      const next = this.dialogueQueue.shift();
      if (next && this.mode === 'playing') this.queueDialogue(next.lines, next.onDone);
    };
    this.echo.onClose = () => {
      if (this.mode === 'echo') this.mode = 'playing';
      this.input.clearBuffer();
    };

    this.input.attach();
    this.onResize();
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('blur', this.onBlur);

    // Opening title backdrop: illustrated mountain road with Ren standing in silhouette.
    this.sceneMgr.setSection('title', 0);
    this.sceneMgr.setWeather('leaves', 31);
    this.player.reset(-1.2, 0, 0, 1);
    this.player.animator.setAction('idle');
    this.cameraCtl.snapTo(0, 2.8);
    audio.applyMood('silent');
    this.title.show();
    (window as unknown as { __game?: Game }).__game = this;

    this.loop(performance.now());
  }

  // ------------------------------------------------------------- lifecycle

  private onResize = (): void => {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.sceneMgr.resize(w, h);
    this.cameraCtl.setAspect(w / h);
  };

  private onVisibility = (): void => {
    if (document.hidden && this.state.playing && this.mode === 'playing') {
      this.openPause();
      audio.suspend();
    }
  };

  private onBlur = (): void => {
    this.input.clearBuffer();
    if (this.state.playing && this.mode === 'playing') this.openPause();
  };

  private onSettingsChange(patch: Partial<typeof this.state.settings>): void {
    this.state.onSettingsChange(patch);
    this.debug.setVisible(this.state.settings.debugCollisions);
    this.cameraCtl.setShakeScale(this.state.settings.screenShake);
    this.sceneMgr.setRenderScale(this.state.settings.renderScale);
    this.player.controller.state.core.parryWindow = this.state.settings.parryAssist ? TIMINGS.parryAssistWindow : TIMINGS.parryWindow;
  }

  // -------------------------------------------------------------- sections

  private loadSection(index: number, checkpointOverride?: string): void {
    const levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    this.level = LEVELS[levelIndex]!;
    this.clearRuntime();

    this.activeSolids = this.level.solids.map((s) => ({ ...s }));
    this.activeBlockers = this.level.blockers.map((r) => ({ ...r }));
    this.firedTriggers.clear();
    this.shrinePuzzle = this.level.shrineBells ? new EchoPuzzle(SHRINE_SOLUTION) : null;
    this.shrineBellsAnswered.clear();
    this.bossStarted = false;
    this.hitStop = 0;
    this.deathTimer = 0;
    this.bellCooldown = 0;
    this.lockTimer = 0;
    this.transitionTimer = 0;
    this.pendingSection = null;
    this.dialogueQueue = [];
    this.pendingDialogueResume = null;

    // Scene + backdrops + props
    this.sceneMgr.setSection(this.level.id, 0);
    this.sceneMgr.setWeather(this.level.weather, 100 + levelIndex * 37);
    this.sceneMgr.spawnProps(this.level);
    if (this.level.shrineBells) {
      for (const b of this.level.shrineBells) {
        const p: PropDef = { kind: 'shrinebell', x: b.x, y: 0.35, z: b.z ?? 0 };
        this.sceneMgr.addProp(p);
      }
    }
    this.debug.rebuild(this.activeSolids, this.bounds, this.activeBlockers);
    this.debug.setVisible(this.state.settings.debugCollisions);

    // Spawn the section's enemies fresh. Checkpoint retries give a clean
    // fight rather than a pre-cleared one, which is fairer and simpler.
    for (const def of this.level.enemies) {
      const e = new EnemyEntity(def.id, def.role, def.x, def.z ?? 0, def.facing ?? -1, def.patrol, def.seed, { elite: def.elite });
      this.enemies.push(e);
      this.sceneMgr.gameplay.add(e.rig.root);
    }

    // Player state — either fresh section spawn or checkpoint position.
    let spawnX = this.level.spawn.x;
    let spawnZ = this.level.spawn.z;
    if (checkpointOverride) {
      const cp = this.checkpointPosition(checkpointOverride);
      if (cp) { spawnX = cp.x; spawnZ = cp.z; }
    }
    this.player.reset(spawnX, 0, spawnZ, 1);
    this.player.heal();

    this.cameraCtl.setBounds({
      minX: this.level.camera.minX,
      maxX: this.level.camera.maxX,
      minY: this.level.camera.minY,
      maxY: this.level.camera.maxY,
    });
    this.cameraCtl.setZoom(1);
    this.cameraCtl.setShakeScale(this.state.settings.screenShake);
    this.cameraCtl.snapTo(spawnX, 2.8);
    this.cameraCtl.update(FIXED_DT, spawnX, 0, 1, false, true);

    this.state.playing = true;
    this.state.paused = false;
    this.input.gameActive = true;
    this.input.clearBuffer();
    this.mode = 'playing';
    this.title.hide();
    this.death.hide();
    this.choice.hide();
    this.ending.hide();
    this.hud.show();
    this.hud.setBoss('', 1, 0, false);
    this.hud.setObjective(this.level.kicker, this.level.objective);
    this.hud.showSectionCard(this.level.kicker, this.level.name);
    this.state.setCheckpoint(checkpointOverride && this.checkpointExists(checkpointOverride) ? checkpointOverride : this.level.checkpoint, levelIndex);
    audio.applyMood(this.level.music);
    audio.setAmbience(this.level.ambience);
    audio.resume();
    this.fade.classList.remove('visible');
  }

  private checkpointExists(id: string): boolean {
    return id.startsWith(`${this.level.id}:`);
  }

  /** Checkpoint coordinates for continuing / restarting mid-section. */
  private checkpointPosition(id: string): { x: number; z: number } | null {
    const table: Record<string, { x: number; z: number }> = {
      'road:entrance': { x: -3, z: 0 },
      'road:guard': { x: 29, z: 0 },
      'village:entrance': { x: -3, z: 0 },
      'village:lookout': { x: 20, z: 0 },
      'bamboo:entrance': { x: -3, z: 0 },
      'bamboo:elite': { x: 36, z: 0 },
      'shrine:entrance': { x: -3, z: 0 },
      'shrine:puzzle': { x: 22, z: 0 },
      'tower:courtyard': { x: -3, z: 0 },
      'tower:choice': { x: 36, z: 0 },
    };
    return table[id] ?? null;
  }

  private clearRuntime(): void {
    for (const e of this.enemies) {
      this.sceneMgr.gameplay.remove(e.rig.root);
      e.dispose();
    }
    this.enemies = [];
    if (this.boss) {
      this.sceneMgr.gameplay.remove(this.boss.rig.root);
      this.boss.dispose();
      this.boss = null;
    }
    this.sceneMgr.effects.clear();
    this.hud.updateTags([]);
    this.hud.setPrompt(null);
  }

  private returnToTitle(): void {
    this.state.playing = false;
    this.state.paused = false;
    this.mode = 'title';
    this.clearRuntime();
    this.sceneMgr.clearProps();
    this.sceneMgr.setSection('title', 0);
    this.sceneMgr.setWeather('leaves', 31);
    this.player.reset(-1.2, 0, 0, 1);
    this.cameraCtl.snapTo(0, 2.8);
    this.cameraCtl.setBounds(null);
    this.hud.hide();
    this.pause.hide();
    this.death.hide();
    this.choice.hide();
    this.ending.hide();
    this.dialogue.skip();
    this.echo.close();
    this.title.updateSettings(this.state.settings, this.state.hasContinue);
    this.title.show();
    audio.applyMood('title');
    audio.setAmbience('none');
    audio.resume();
  }

  private openPause(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'pause';
    this.state.paused = true;
    this.input.gameActive = false;
    this.pause.show();
  }

  private resumeFromPause(): void {
    this.mode = 'playing';
    this.state.paused = false;
    this.input.gameActive = true;
    audio.resume();
  }

  // ----------------------------------------------------------------- loop

  private loop = (now: number): void => {
    const frameDt = Math.min((now - this.lastFrame) / 1000, MAX_ACCUM);
    this.lastFrame = now;
    this.worldTime += frameDt;
    this.accumulator += frameDt;

    // Fixed-step simulation for deterministic combat timing.
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 6) {
      this.stepSimulation(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }

    // Visual-only updates run every frame.
    this.player.billboardSword(this.cameraCtl.camera.quaternion);
    this.cameraCtl.update(frameDt, this.player.mover.x, this.player.mover.y, this.player.controller.facing, Math.abs(this.player.mover.vx) > 0.4);
    this.sceneMgr.updateBackdrop(this.cameraCtl.focusX);
    this.sceneMgr.update(frameDt);
    this.updateHudTags();
    this.sceneMgr.render(this.cameraCtl.camera);
    requestAnimationFrame(this.loop);
  };

  private stepSimulation(dt: number): void {
    this.input.update(dt);
    // Menu / modal keys
    if (this.input.buffer.peek('pause')) {
      this.input.buffer.consume('pause');
      if (this.mode === 'playing') { this.openPause(); return; }
      if (this.mode === 'pause') { this.pause.hide(); return; }
      if (this.mode === 'dialogue') { this.dialogue.skip(); return; }
      if (this.mode === 'echo') { this.echo.close(); return; }
    }
    if (this.mode === 'dialogue') {
      if (this.input.buffer.peek('confirm') || this.input.buffer.peek('interact') || this.input.buffer.peek('echoBell')) {
        this.input.buffer.clear();
        this.dialogue.advance();
      }
      return;
    }
    if (this.mode === 'echo') {
      if (this.input.buffer.peek('confirm') || this.input.buffer.peek('interact') || this.input.buffer.peek('echoBell')) {
        this.input.buffer.clear();
        this.echo.close();
      }
      return;
    }
    if (this.mode === 'transition') {
      this.transitionTimer += dt;
      this.player.update(dt, { moving: false, speed: 0, airborne: false, crouched: false, actionOverride: null, attackDef: null, attackPhase: 'idle', grounded: true });
      if (this.transitionTimer >= 0.75) {
        const next = this.pendingSection;
        this.pendingSection = null;
        if (next !== null && next < LEVELS.length) {
          this.loadSection(next);
        } else {
          this.returnToTitle();
        }
      }
      return;
    }
    if (this.mode === 'dead') {
      this.player.update(dt, { moving: false, speed: 0, airborne: false, crouched: false, actionOverride: null, attackDef: null, attackPhase: 'idle', grounded: true });
      return;
    }
    if (this.mode !== 'playing') return;

    this.state.update(dt);
    this.bellCooldown = Math.max(0, this.bellCooldown - dt);
    this.lockTimer = Math.max(0, this.lockTimer - dt);

    // Hit-stop freezes combat for a couple of frames on deflections/heavy blows.
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      this.player.update(dt, { moving: false, speed: 0, airborne: !this.player.mover.grounded, crouched: false, actionOverride: null, attackDef: null, attackPhase: 'idle', grounded: this.player.mover.grounded });
      return;
    }

    // Interactions resolve before story triggers so a same-frame Q/E press is
    // never swallowed by a tutorial dialogue that starts that step.
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.resolveCombat();
    this.resolveInteractions();
    this.checkTriggers();
    this.checkExit();
    this.checkPlayerDeath(dt);

    this.debug.setVisible(this.state.settings.debugCollisions);
  }

  // ---------------------------------------------------------------- player

  private updatePlayer(dt: number): void {
    const p = this.player;
    const core = p.controller.state.core;
    const st = this.input.state;
    const buffer = this.input.buffer;
    const locked = this.lockTimer > 0 || this.mode !== 'playing';

    // Non-blocking look-ahead: only consume a buffered action once the
    // controller actually accepts it (so presses during hitstun still buffer).
    const canAct = !core.isAttacking && core.hitstun <= 0 && !core.posture.isBroken;
    const inputs = {
      moveX: st.moveX,
      moveZ: st.moveZ,
      run: st.run,
      crouch: st.crouch,
      quickAttack: canAct && buffer.peek('quickAttack'),
      heavyAttack: canAct && buffer.peek('heavyAttack'),
      parryPress: (canAct || core.parryTimer > 0) && buffer.peek('parry'),
      parryHeld: this.input.parryHeld,
      dodge: canAct && buffer.peek('dodge'),
      jump: buffer.peek('jump'),
      interact: buffer.peek('interact'),
    };

    const plan = p.controller.update(dt, inputs, this.state.settings.parryAssist, locked, !p.mover.grounded);
    if (plan.events.includes('quickStart')) { buffer.consume('quickAttack'); this.onSwing(plan.startAttack, false); }
    if (plan.events.includes('heavyStart')) { buffer.consume('heavyAttack'); this.onSwing(plan.startAttack, true); }
    if (plan.beginParry) buffer.consume('parry');
    if (plan.beginDodge) { buffer.consume('dodge'); audio.play('dodge', { pan: this.panFor(p.mover.x) }); this.sceneMgr.effects.dust(p.mover.x, p.mover.y, p.mover.z, 0.8); }
    if (plan.beginGuard && buffer.peek('parry')) buffer.consume('parry');
    if (plan.jumpAllowed) {
      buffer.consume('jump');
      p.mover.vy = p.moveCfg.jumpVelocity;
      p.mover.grounded = false;
      audio.play('jump', { pan: this.panFor(p.mover.x) });
      this.sceneMgr.effects.dust(p.mover.x, p.mover.y, p.mover.z, 0.7);
    }
    if (plan.requestInteract || plan.requestFinisher) {
      // Do not consume: resolveInteractions() performs the actual E action
      // (finisher, shrine bell) and consumes the buffered press itself.
    }

    const m = p.mover;
    const speedScale = plan.speedScale;
    const moveInput = { x: st.moveX * speedScale, z: st.moveZ * speedScale, run: st.run, crouch: st.crouch && canAct, jump: false };
    const res = stepMover(m, moveInput, p.moveCfg, this.bounds, this.activeSolids, dt);

    if (plan.beginDodge) {
      m.vx = plan.impulseX;
      m.vz = plan.impulseZ;
    } else if (plan.impulseX !== 0) {
      m.vx += plan.impulseX * dt * 8;
    }
    if (res.landed) {
      audio.play('land', { pan: this.panFor(m.x) });
      this.sceneMgr.effects.dust(m.x, m.y, m.z, 1.0);
      this.cameraCtl.addShake(0.035);
    }
    if (plan.facing) p.controller.face(plan.facing);

    // Footsteps
    if (m.grounded && speedScale > 0) {
      const spd = Math.hypot(m.vx, m.vz);
      if (spd > 0.8) {
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.stepTimer = st.crouch ? 0.55 : spd > 5.5 ? 0.28 : 0.38;
          const foot = this.level.surface === 'stone' ? 'stepStone' : this.level.surface === 'wood' ? 'stepWood' : 'stepEarth';
          audio.play(foot, { pan: this.panFor(m.x), volume: st.crouch ? 0.4 : 0.8 });
          if (spd > 4.5) this.sceneMgr.effects.dust(m.x, m.y, m.z, 0.35, 0xc4b89c, 0.25);
        }
      }
    }

    // Update animation
    p.update(dt, {
      moving: Math.hypot(m.vx, m.vz) > 0.55,
      speed: Math.hypot(m.vx, m.vz),
      airborne: !m.grounded,
      crouched: st.crouch && m.grounded && canAct,
      actionOverride: this.lockTimer > 0 ? 'finisher' : null,
      attackDef: core.attack.def,
      attackPhase: core.attack.phase,
      grounded: m.grounded,
    });
  }

  private onSwing(def: AttackDef | null, heavy: boolean): void {
    if (!def) return;
    const p = this.player;
    audio.play(def.cue, { pan: this.panFor(p.mover.x) });
    this.sceneMgr.effects.slash(p.mover.x + p.controller.facing * 0.2, p.mover.y + 0.35, p.mover.z, p.controller.facing, heavy);
  }

  // --------------------------------------------------------------- enemies

  private updateEnemies(dt: number): void {
    const pSnap = {
      x: this.player.mover.x,
      z: this.player.mover.z,
      crouched: this.player.isCrouched,
      noisy: Math.hypot(this.player.mover.vx, this.player.mover.vz) > 4.8 || this.player.controller.state.core.isAttacking,
      dead: this.player.isDead,
    };
    for (const e of this.enemies) {
      e.windupScale = this.state.settings.difficulty === 'keen' ? 0.88 : 1;
      if (e.dead) {
        // keep death pose animating once
        e.update(dt, pSnap, this.bounds, this.activeSolids, this.activeBlockers);
        continue;
      }
      const { events } = e.update(dt, pSnap, this.bounds, this.activeSolids, this.activeBlockers);
      if (events.alerted) {
        audio.play('alert', { pan: this.panFor(e.x) });
        this.sceneMgr.effects.pulse(e.x, e.y + 1.9, e.z, 0xf05a3c, 1.4, 0.35);
        if (e.role === 'lookout' || e.isAware) {
          const taunt = this.level.enemies.find((d) => d.id === e.id)?.taunt;
          if (taunt) {
            this.queueDialogue([{ speaker: e.role === 'lookout' ? 'Lookout' : e.role === 'iron' ? 'Iron Guard' : 'Wayfinder Guard', text: taunt }]);
          }
        }
      }
      if (events.signalRaised) {
        audio.play('alertRecall', { pan: this.panFor(e.x) });
        this.sceneMgr.effects.ring(e.x, e.y + 1.6, e.z, 0xd69a4a, 6, 0.65, 0.5);
        for (const other of this.enemies) {
          if (other !== e && !other.dead && Math.hypot(other.x - e.x, other.z - e.z) < 12) {
            other.hearSignal(e.x, e.z);
          }
        }
      }
      if (events.attackStarted) {
        audio.play(events.attackStarted.cue, { pan: this.panFor(e.x) });
        if (events.attackStarted.heavy) {
          this.sceneMgr.effects.slash(e.x, e.y + 0.45, e.z, e.facing, true, 0xffcfa0);
        } else if (e.role === 'lookout') {
          this.sceneMgr.effects.pulse(e.x + e.facing * 1.0, e.y + 1.3, e.z, 0xe6b25a, 1.1, 0.28);
        }
      }
      // Soft separation from the player.
      resolveActorOverlap(this.player.mover, e.mover, 0.78, this.bounds);
    }
  }

  // ------------------------------------------------------------------ boss

  private updateBoss(dt: number): void {
    if (!this.boss) return;
    const b = this.boss;
    if (b.dead) {
      b.animateBoss(dt, b.mover.grounded);
      return;
    }

    const intent = this.bossBrain.update({
      dt,
      bossX: b.mover.x,
      bossZ: b.mover.z,
      playerX: this.player.mover.x,
      playerZ: this.player.mover.z,
      healthFraction: b.core.health / b.core.maxHealth,
      canAttack: !b.core.isAttacking && b.core.hitstun <= 0 && !b.core.posture.isBroken,
      attackPhase: b.core.attack.phase,
      postureBroken: b.core.posture.isBroken,
      preferredRange: BOSS.minSpacing,
    });

    if (intent.justEnteredPhase2) {
      audio.play('phaseChange', { pan: 0 });
      this.sceneMgr.effects.ring(b.mover.x, b.mover.y + 1.2, b.mover.z, 0xf2c06a, 10, 1.1, 0.9);
      this.cameraCtl.addShake(0.24);
      this.queueDialogue(NARRATION['boss-phase2'] ?? []);
    }
    if (intent.facing) b.setBossFacing(intent.facing);

    const oldPhase = b.core.attack.phase;
    if (intent.kind === 'START_MOVE' && intent.moveId) {
      const def = BOSS.attacks[intent.moveId as keyof typeof BOSS.attacks];
      if (def && !b.core.isAttacking && b.core.hitstun <= 0 && !b.core.posture.isBroken) {
        if (b.core.tryStartAttack(def)) {
          this.bossPatternActive = true;
          audio.play(def.cue, { pan: this.panFor(b.mover.x) });
          if (def.trail === 'heavy' || def.trail === 'slash') {
            this.sceneMgr.effects.slash(b.mover.x, b.mover.y + 0.45, b.mover.z, b.facing, def.heavy, 0xffd29e);
          } else if (def.trail === 'thrust') {
            this.sceneMgr.effects.ring(b.mover.x + b.facing * 1.4, b.mover.y + 1.0, b.mover.z, 0xf05a3c, 1.4, 0.25, 0.7);
          } else if (def.trail === 'bell') {
            audio.play('bellWave', { pan: this.panFor(b.mover.x) });
            this.sceneMgr.effects.ring(b.mover.x, b.mover.y + 1.2, b.mover.z, 0xf2c06a, 11, 0.9, 0.85);
            this.cameraCtl.addShake(0.14);
          }
        }
      }
    } else if (this.bossPatternActive && oldPhase === 'recovery' && b.core.attack.phase === 'idle') {
      this.bossPatternActive = false;
    }
    if (intent.kind === 'WALK') {
      b.moveBoss(dt, intent.moveX, intent.moveZ, BOSS.approachSpeed, this.bounds, this.activeSolids);
    } else {
      b.moveBoss(dt, 0, 0, BOSS.approachSpeed, this.bounds, this.activeSolids);
    }
    resolveActorOverlap(this.player.mover, b.mover, 0.95, this.bounds);
    b.animateBoss(dt, b.mover.grounded);

    this.hud.setBoss('Sada, the Last Guardian', b.core.health / b.core.maxHealth, b.core.posture.fraction, true);
  }

  // --------------------------------------------------------- combat resolve

  private resolveCombat(): void {
    const playerCore = this.player.controller.state.core;
    const playerSnap = this.player.snapshot;

    // Player swings vs enemies & boss.
    if (playerCore.attack.phase === 'active' && playerCore.attack.def) {
      const targets = this.boss && !this.boss.dead ? [...this.enemies, this.boss] : this.enemies;
      for (const e of targets) {
        if (e.dead) continue;
        const beforeBroken = e.core.posture.isBroken;
        const r = e.core.resolveIncoming(playerCore, playerSnap, e.snapshot);
        if (r.outcome === 'none') continue;
        const pan = this.panFor(e.x);
        const hx = (this.player.mover.x + e.x) / 2;
        const hy = e.y + 1.1;
        this.sceneMgr.effects.spark(hx, hy, e.z, r.heavy, 0xffdfa8);
        audio.play(r.heavy ? 'hitArmor' : 'hitBody', { pan });
        this.cameraCtl.addShake(r.heavy ? 0.14 : 0.055);
        if (r.heavy) this.hitStop = Math.max(this.hitStop, 0.055);
        e.knockback(this.player.controller.facing, r.heavy ? 2.2 : 0.9);
        if (!beforeBroken && e.core.posture.isBroken) {
          e.onPostureBroken();
          this.sceneMgr.effects.ring(e.x, e.y + 1.1, e.z, 0xf2c06a, 2.4, 0.42, 0.85);
          audio.play('bellSoft', { pan });
          if (!e.isBoss) this.hud.toast('Posture broken — [E] Finisher');
          else this.hud.toast('Sada’s guard breaks — strike now');
        }
        if (e.dead) this.onEnemyDefeated(e);
      }
    }

    // Enemy / boss swings vs Ren.
    const attackers = this.boss && !this.boss.dead ? [...this.enemies, this.boss] : this.enemies;
    for (const e of attackers) {
      if (e.dead || e.core.attack.phase !== 'active' || !e.core.attack.def) continue;
      const wasBroken = e.core.posture.isBroken;
      const r = playerCore.resolveIncoming(e.core, e.snapshot, playerSnap);
      if (r.outcome === 'none') continue;
      const hx = (this.player.mover.x + e.x) / 2;
      const hy = this.player.mover.y + 1.05;
      const pan = this.panFor(this.player.mover.x);
      switch (r.outcome) {
        case 'perfectDeflect':
          audio.play('perfectParry', { pan });
          this.sceneMgr.effects.spark(hx, hy, this.player.mover.z, true, 0xfff3d0);
          this.sceneMgr.effects.ring(hx, hy, this.player.mover.z, 0xf2c06a, 4.5, 0.55, 0.95);
          this.hitStop = 0.075;
          this.cameraCtl.addShake(0.11);
          this.hud.toast('Perfect deflection — resonance');
          break;
        case 'deflected':
          audio.play('parry', { pan });
          this.sceneMgr.effects.spark(hx, hy, this.player.mover.z, false, 0xffe2a8);
          this.sceneMgr.effects.ring(hx, hy, this.player.mover.z, 0xe6b25a, 1.8, 0.3, 0.65);
          this.hitStop = 0.045;
          this.cameraCtl.addShake(0.055);
          break;
        case 'blocked':
          audio.play('block', { pan });
          this.sceneMgr.effects.spark(hx, hy, this.player.mover.z, false, 0xd0a060);
          this.cameraCtl.addShake(0.04);
          break;
        case 'dodged':
          this.sceneMgr.effects.dust(this.player.mover.x, this.player.mover.y, this.player.mover.z, 0.5);
          break;
        case 'hit':
        case 'dead': {
          // Difficulty: Keen makes enemy blows land harder.
          if (this.state.settings.difficulty === 'keen' && r.damage > 0) {
            const extra = Math.round(r.damage * 0.2);
            playerCore.health = Math.max(0, playerCore.health - extra);
            if (playerCore.health <= 0) playerCore.dead = true;
          }
          audio.play(r.heavy ? 'hitArmor' : 'hitBody', { pan });
          this.sceneMgr.effects.spark(hx, hy, this.player.mover.z, r.heavy, 0xff9a70);
          this.cameraCtl.addShake(r.heavy ? 0.16 : 0.08);
          this.hitStop = r.heavy ? 0.065 : 0.035;
          this.player.mover.vx += (this.player.mover.x >= e.x ? 1 : -1) * (r.heavy ? 4 : 2.2);
          this.player.controller.onDamaged(r.event!);
          break;
        }
        default:
          break;
      }
      if (!wasBroken && e.core.posture.isBroken) {
        e.onPostureBroken();
        this.sceneMgr.effects.ring(e.x, e.y + 1.1, e.z, 0xf2c06a, 2.4, 0.42, 0.85);
        audio.play('bellSoft', { pan: this.panFor(e.x) });
        if (!e.isBoss) this.hud.toast('Posture broken — [E] Finisher');
        else this.hud.toast('Sada’s guard breaks — strike now');
      }
      if (e.dead) this.onEnemyDefeated(e);
    }
  }

  private onEnemyDefeated(e: EnemyEntity): void {
    this.state.saves.markEnemyDefeated(e.id);
    this.sceneMgr.effects.ring(e.x, e.y + 0.9, e.z, 0xe6b25a, e.isBoss ? 7 : 2.2, e.isBoss ? 1.2 : 0.45, 0.8);
    if (e.isBoss) {
      audio.play('victory', { pan: 0 });
      this.hud.setBoss('', 0, 0, false);
      this.queueDialogue(NARRATION['boss-defeat'] ?? [], () => {
        this.state.setCheckpoint('tower:choice', 4);
        this.mode = 'choice';
        audio.applyMood('ending');
        this.choice.show();
      });
    } else {
      audio.play('finisher', { pan: this.panFor(e.x) });
    }
  }

  private checkPlayerDeath(dt: number): void {
    if (!this.player.isDead) return;
    this.deathTimer += dt;
    if (this.deathTimer > 0.85 && this.mode === 'playing') {
      this.mode = 'dead';
      audio.play('death');
      this.death.show();
    }
  }

  // ------------------------------------------------------- interact & echo

  private findNearestEcho(): { echo: LevelDef['echoes'][number]; dist: number } | null {
    let best: { echo: LevelDef['echoes'][number]; dist: number } | null = null;
    for (const ec of this.level.echoes) {
      const d = Math.hypot(this.player.mover.x - ec.x, (this.player.mover.z - (ec.z ?? 0)) * 1.4);
      if (d < 2.15 && (!best || d < best.dist)) best = { echo: ec, dist: d };
    }
    return best;
  }

  private findNearestBellSpot(): { spot: LevelDef['bellSpots'][number]; dist: number } | null {
    let best: { spot: LevelDef['bellSpots'][number]; dist: number } | null = null;
    for (const bs of this.level.bellSpots) {
      const d = Math.hypot(this.player.mover.x - bs.x, (this.player.mover.z - (bs.z ?? 0)) * 1.4);
      const r = bs.radius ?? 2.4;
      if (d < r && (!best || d < best.dist)) best = { spot: bs, dist: d };
    }
    return best;
  }

  private findNearestShrineBell(): { bell: NonNullable<LevelDef['shrineBells']>[number]; dist: number } | null {
    if (!this.level.shrineBells) return null;
    let best: { bell: NonNullable<LevelDef['shrineBells']>[number]; dist: number } | null = null;
    for (const b of this.level.shrineBells) {
      const d = Math.hypot(this.player.mover.x - b.x, (this.player.mover.z - (b.z ?? 0)) * 1.4);
      if (d < 2.1 && (!best || d < best.dist)) best = { bell: b, dist: d };
    }
    return best;
  }

  /** Nearest stealth takedown / finisher candidate. */
  private findFinisherTarget(): EnemyEntity | null {
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = this.player.mover.x - e.x;
      const dz = Math.abs(this.player.mover.z - e.z);
      if (Math.abs(dx) > 1.9 || dz > 0.95) continue;
      if (e.core.posture.isBroken) return e;
      const behind = dx * e.facing < -0.15;
      if (!e.isAware && behind) return e;
    }
    return null;
  }

  private findVault(): LevelDef['vaults'][number] | null {
    for (const v of this.level.vaults) {
      const w = v.w ?? 1.1;
      if (Math.abs(this.player.mover.x - v.x) < w && Math.abs(this.player.mover.z - (v.z ?? 0)) < 1.3) return v;
    }
    return null;
  }

  private resolveInteractions(): void {
    const nearestEcho = this.findNearestEcho();
    const nearestBell = this.findNearestBellSpot();
    const nearestShrine = this.findNearestShrineBell();
    const finisher = this.findFinisherTarget();
    const vault = this.findVault();

    // Prompt priority: finisher / shrine bell / echo / bell distraction / vault.
    let prompt: string | null = null;
    if (finisher) {
      prompt = finisher.core.posture.isBroken ? '[E] Finisher' : '[E] Silent takedown';
    } else if (nearestShrine) {
      prompt = `[E] Ring ${nearestShrine.bell.name}`;
    } else if (nearestEcho) {
      prompt = `[Q] Echo — ${nearestEcho.echo.title.replace('Echo — ', '')}`;
    } else if (nearestBell && this.bellCooldown <= 0) {
      prompt = `[Q] ${nearestBell.spot.label ?? 'Echo bell distraction'}`;
    } else if (vault) {
      prompt = '[Space] Vault';
    }
    this.hud.setPrompt(prompt);

    // Echo bell / distraction (Q)
    if (this.input.buffer.peek('echoBell') && this.mode === 'playing') {
      if (nearestEcho) {
        this.input.buffer.consume('echoBell');
        this.openEcho(nearestEcho.echo);
      } else if (nearestBell && this.bellCooldown <= 0) {
        this.input.buffer.consume('echoBell');
        this.castBellDistraction(nearestBell.spot);
      }
    }

    // E / interact (handled in updatePlayer via plan.requestInteract, but
    // shrine bells need resolving here too)
    if (finisher && this.lockTimer <= 0 && this.input.buffer.peek('interact')) {
      // Already consumed in updatePlayer; perform the actual takedown/finisher here.
      this.performFinisher(finisher);
    } else if (nearestShrine && this.input.buffer.peek('interact')) {
      this.ringShrineBell(nearestShrine.bell.id, nearestShrine.bell.name);
    }

    // Vault: jump grants an extra boost when near a marked vault.
    // Note: the buffered jump was already consumed by updatePlayer (it jumped).
    if (vault && this.player.mover.grounded === false && this.player.mover.vy > 6.5) {
      this.player.mover.vy = 9.4;
      this.player.mover.vx += this.player.controller.facing * 2.6;
      audio.play('jump', { pan: this.panFor(this.player.mover.x), volume: 0.6 });
    }
  }

  private performFinisher(target: EnemyEntity): void {
    this.input.buffer.consume('interact');
    const p = this.player;
    p.controller.face(target.x >= p.mover.x ? 1 : -1);
    p.mover.vx = p.controller.facing * 3.2;
    p.controller.state.action = 'FINISHER';
    p.controller.state.lockTimer = 0.55;
    this.lockTimer = 0.55;
    target.core.applyLethalHit();
    this.sceneMgr.effects.slash((p.mover.x + target.x) / 2, target.y + 0.9, target.z, p.controller.facing, true, 0xffe0b0);
    this.sceneMgr.effects.spark(target.x, target.y + 1.1, target.z, true, 0xffd39a);
    this.cameraCtl.addShake(0.12);
    this.onEnemyDefeated(target);
  }

  private openEcho(ec: LevelDef['echoes'][number]): void {
    this.mode = 'echo';
    this.state.saves.markEcho(ec.id);
    audio.play('echoOpen', { pan: this.panFor(ec.x) });
    this.sceneMgr.effects.ring(ec.x, 0.9, ec.z ?? 0, 0xf2c06a, 3.2, 0.75, 0.75);
    this.echo.show(ec.title, ec.text, ec.motif);
  }

  private castBellDistraction(spot: LevelDef['bellSpots'][number]): void {
    this.bellCooldown = 7.5;
    const tx = spot.targetX ?? spot.x;
    const tz = spot.targetZ ?? spot.z ?? 0;
    audio.play('distractCast', { pan: this.panFor(this.player.mover.x) });
    audio.play('bellSoft', { pan: this.panFor(tx), volume: 0.75 });
    this.sceneMgr.effects.ring(tx, 0.5, tz, 0xe6b25a, 5.5, 0.9, 0.8);
    let lured = 0;
    for (const e of this.enemies) {
      if (e.dead || e.isAware) continue;
      const d = Math.hypot(e.x - tx, e.z - tz);
      if (d < 10.5 && e.distract(tx, tz)) lured++;
    }
    this.hud.toast(lured > 0 ? 'The Echo bell answers. They turn toward the sound.' : 'The Echo bell rings, but no one is close enough to hear.');
  }

  private ringShrineBell(id: string, name: string): void {
    this.input.buffer.consume('interact');
    if (!this.shrinePuzzle || this.shrinePuzzle.solved) {
      audio.play('bellSoft');
      return;
    }
    if (this.shrineBellsAnswered.has(id)) {
      audio.play('bellSoft', { volume: 0.4 });
      return;
    }
    const result = this.shrinePuzzle.ring(id);
    const bell = this.level.shrineBells?.find((b) => b.id === id);
    if (bell) this.sceneMgr.effects.ring(bell.x, 1.4, bell.z ?? 0, 0xf2c06a, 3.5, 0.7, 0.8);
    if (result === 'correct') {
      audio.play('bell');
      this.hud.toast(`${name} — the note settles. ${this.shrinePuzzle.progress} / 3`);
    } else if (result === 'solved') {
      this.shrineBellsAnswered.add(id);
      audio.play('bell');
      audio.play('bellSoft', { volume: 0.7, rate: 1.2 });
      this.openShrineGate();
      this.queueDialogue(NARRATION['shrine-solved'] ?? [], () => {
        this.state.setCheckpoint('shrine:puzzle', 3);
      });
    } else {
      audio.play('bellWrong');
      this.hud.toast('The bells fall out of tune. Listen to the Echo again.');
    }
  }

  private openShrineGate(): void {
    const ids = new Set(['bell-gate-pier-a', 'bell-gate-pier-b']);
    this.activeSolids = this.activeSolids.filter((s) => !ids.has(s.id));
    this.activeBlockers = this.activeBlockers.filter((r) => !(r.minX >= 42.9 && r.maxX <= 44.3));
    this.debug.rebuild(this.activeSolids, this.bounds, this.activeBlockers);
    this.sceneMgr.effects.ring(43.6, 1.2, 0, 0xf2c06a, 5, 1.0, 0.8);
  }

  // ------------------------------------------------------------ story beats

  private queueDialogue(lines: DialogueLine[], onDone?: () => void): void {
    if (lines.length === 0) {
      onDone?.();
      return;
    }
    // Never interrupt a line already on screen: queue behind it.
    if (this.mode === 'dialogue' || this.dialogue.isActive) {
      this.dialogueQueue.push({ lines, onDone });
      return;
    }
    this.pendingDialogueResume = onDone ?? null;
    this.mode = 'dialogue';
    this.input.clearBuffer();
    this.dialogue.start(lines);
  }

  private checkTriggers(): void {
    if (this.mode !== 'playing') return;
    // Fire at most one story trigger per step so beats never overwrite each other.
    for (const t of this.level.triggers) {
      if (this.firedTriggers.has(t.id)) continue;
      if (this.player.mover.x >= t.x) {
        this.firedTriggers.add(t.id);
        this.onBeat(t.beat);
        break;
      }
    }
    // Objective hints at key x positions.
    if (this.level.id === 'road') {
      if (this.player.mover.x > 2 && this.player.mover.x < 5 && !this.firedTriggers.has('hint-depth')) {
        this.firedTriggers.add('hint-depth');
        this.hud.toast('A / D — walk · W / S — move through the depth lane');
      }
      if (this.player.mover.x > 8 && this.player.mover.x < 11 && !this.firedTriggers.has('hint-echo')) {
        this.firedTriggers.add('hint-echo');
        this.hud.toast('Q — listen to the Echo memory at the stone');
      }
    }
  }

  private onBeat(beat: string): void {
    const lines = NARRATION[beat];
    if (lines && lines.length > 0 && beat !== 'boss-start') {
      this.queueDialogue(lines);
    }
    switch (beat) {
      case 'road-first-guard':
        this.state.setCheckpoint('road:guard', 0);
        break;
      case 'village-stealth':
        this.state.setCheckpoint('village:lookout', 1);
        break;
      case 'bamboo-elite':
        this.state.setCheckpoint('bamboo:elite', 2);
        break;
      case 'shrine-intro':
        this.hud.toast('Ring the three bells in the order taught by the Echoes: Reed → Deep → Crane');
        break;
      case 'shrine-solved':
        break;
      case 'boss-start':
        this.startBossFight();
        break;
      default:
        break;
    }
  }

  private startBossFight(): void {
    if (this.bossStarted) return;
    this.bossStarted = true;
    this.bossBrain.reset();
    const b = new EnemyEntity('sada', 'wayfinder', 23, 0, -1, [], 999, { boss: true });
    this.boss = b;
    this.sceneMgr.gameplay.add(b.rig.root);
    // Close the arena entrance behind Ren.
    const gate = {
      id: 'boss-arena-gate',
      minX: this.level.bossArena?.x ?? 9.5,
      maxX: (this.level.bossArena?.x ?? 9.5) + 0.6,
      minY: -1,
      maxY: 3.0,
      minZ: -3,
      maxZ: 3,
    };
    this.activeSolids.push(gate);
    this.activeBlockers.push({ minX: gate.minX, maxX: gate.maxX, minZ: gate.minZ, maxZ: gate.maxZ });
    this.debug.rebuild(this.activeSolids, this.bounds, this.activeBlockers);
    this.state.setCheckpoint('tower:courtyard', 4);
    audio.applyMood('boss');
    this.cameraCtl.setZoom(0.92);
    this.queueDialogue(NARRATION['boss-start'] ?? []);
  }

  // ------------------------------------------------------------ transitions

  private checkExit(): void {
    if (!this.level.hasExit || this.mode !== 'playing') return;
    if (this.player.mover.x < this.level.exitX) return;
    if (this.level.id === 'shrine' && (!this.shrinePuzzle || !this.shrinePuzzle.solved)) return; // gate keeps player out
    this.pendingSection = this.level.index + 1;
    this.transitionTimer = 0;
    this.mode = 'transition';
    this.fade.classList.add('visible');
    audio.play('checkpoint');
  }

  private selectEnding(id: EndingId): void {
    this.mode = 'ending';
    this.state.saveEndingEnding(id);
    this.hud.hide();
    audio.play('bell', { pan: 0 });
    audio.applyMood('ending');
    this.ending.show(ENDINGS[id], this.state.playTimeSeconds);
  }

  // ------------------------------------------------------------------- HUD

  private updateHudTags(): void {
    if (this.mode === 'title' || this.mode === 'ending') {
      this.hud.updateTags([]);
      return;
    }
    const tags: import('../ui/Screens').EnemyTagInfo[] = [];
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const targets = this.enemies.filter((e) => !e.dead && Math.abs(e.x - this.player.mover.x) < 14);
    for (const e of targets) {
      const p = this.cameraCtl.project(e.x, e.y + 1.95, e.z, w, h);
      if (!p.visible) continue;
      tags.push({
        id: e.id,
        x: p.x,
        y: p.y,
        healthFraction: e.core.health / e.core.maxHealth,
        postureFraction: e.core.posture.fraction,
        postureBroken: e.core.posture.isBroken,
        cue: e.core.posture.isBroken ? '?' : (e.isAware ? '!' : 'none'),
        postureLabel: '',
      });
    }
    this.hud.updateTags(tags);

    const pc = this.player.controller.state.core;
    this.hud.setPlayer(pc.health / pc.maxHealth, pc.posture.fraction, pc.posture.isBroken);
  }

  private panFor(x: number): number {
    return Math.max(-0.7, Math.min(0.7, (x - this.player.mover.x) / 10));
  }

  private get bounds(): WorldBounds {
    return {
      minX: this.level.minX,
      maxX: this.level.maxX,
      minZ: this.level.minZ,
      maxZ: this.level.maxZ,
      groundY: 0,
    };
  }

  /** @internal dev diagnostics. */
  get diagnostics() {
    const r = this.sceneMgr.renderer;
    const cam = this.cameraCtl.camera;
    const clear = new THREE.Color();
    r.getClearColor(clear);
    return {
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
      sceneChildren: this.sceneMgr.scene.children.length,
      cam: { l: cam.left, r: cam.right, t: cam.top, b: cam.bottom, pos: cam.position.toArray(), zoom: cam.zoom },
      canvas: { w: this.canvas.width, h: this.canvas.height, cw: this.canvas.clientWidth, ch: this.canvas.clientHeight },
      pixelRatio: r.getPixelRatio(),
      clearColor: clear.getHexString(),
      toneMapping: r.toneMapping,
      outputColorSpace: r.outputColorSpace,
      layers: this.sceneMgr.scene.children.map((c) => `${c.type} children=${c.children.length} visible=${c.visible}`),
    };
  }

  /** Expose a small debug surface for automated smoke/acceptance checks. */
  get debugApi() {
    const self = this;
    return {
      get mode(): GameMode { return self.mode; },
      get section(): number { return self.level.index; },
      get sectionId(): string { return self.level.id; },
      get playerX(): number { return self.player.mover.x; },
      get playerY(): number { return self.player.mover.y; },
      get playerZ(): number { return self.player.mover.z; },
      get playerHealth(): number { return self.player.controller.state.core.health; },
      get playerAction(): string { return self.player.controller.state.action; },
      get enemyCount(): number { return self.enemies.filter((e) => !e.dead).length; },
      get hasBoss(): boolean { return self.boss !== null; },
      get bossPhase(): number { return self.bossBrain.phase; },
      get ending(): EndingId | null { return self.state.ending; },
      get canvas(): HTMLCanvasElement { return self.canvas; },
      loadSection: (i: number) => self.loadSection(i),
      teleport: (x: number, z = 0) => { self.player.mover.x = x; self.player.mover.z = z; self.player.mover.vx = 0; self.player.mover.vz = 0; },
      face: (dir: 1 | -1) => { self.player.controller.face(dir); self.player.mover.facing = dir; },
      startBoss: () => self.startBossFight(),
      showChoice: () => { self.mode = 'choice'; self.choice.show(); },
      state: () => ({ mode: self.mode, section: self.level.index, x: self.player.mover.x, y: self.player.mover.y, z: self.player.mover.z, hp: self.player.controller.state.core.health, enemies: self.enemies.length, boss: self.boss !== null, ending: self.state.ending }),
    };
  }
}
