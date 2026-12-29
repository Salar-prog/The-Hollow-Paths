import { el, button, buildControlsPanel, buildSettingsPanel } from './UIFactory';
import { ENDINGS, type DialogueLine, type EndingDef } from '../story/ChapterData';
import type { Settings, EndingId } from '../app/SaveManager';
import { audio } from '../audio/AudioManager';

// --------------------------------------------------------------------- HUD

export interface EnemyTagInfo {
  id: string;
  x: number; // screen px
  y: number;
  healthFraction: number;
  postureFraction: number;
  postureBroken: boolean;
  cue: '!' | '?' | 'none';
  postureLabel: string;
}

export class HUD {
  private root: HTMLElement;
  private healthFill: HTMLElement;
  private healthGhost: HTMLElement;
  private postureFill: HTMLElement;
  private postureBar: HTMLElement;
  private bossRoot: HTMLElement;
  private bossName: HTMLElement;
  private bossHealth: HTMLElement;
  private bossPosture: HTMLElement;
  private promptEl: HTMLElement;
  private objectiveEl: HTMLElement;
  private sectionCard: HTMLElement;
  private sectionTitle: HTMLElement;
  private sectionKicker: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer: number | null = null;
  private tagsLayer: HTMLElement;
  private tagElements = new Map<string, { root: HTMLElement; health: HTMLElement; posture: HTMLElement; cue: HTMLElement }>();

  constructor(uiRoot: HTMLElement) {
    this.root = el('div', 'hud');
    const player = el('div', 'hud-player');
    player.appendChild(el('div', 'hud-name', 'Ren'));
    const health = el('div', 'bar bar-health');
    this.healthGhost = el('div', 'bar-ghost');
    this.healthFill = el('div', 'bar-fill');
    health.append(this.healthGhost, this.healthFill);
    const posture = el('div', 'bar bar-posture');
    this.postureBar = posture;
    this.postureFill = el('div', 'bar-fill');
    posture.appendChild(this.postureFill);
    player.append(health, posture);
    this.root.appendChild(player);

    this.bossRoot = el('div', 'hud-boss');
    this.bossName = el('div', 'hud-name', 'Sada, the Last Guardian');
    const bh = el('div', 'bar');
    bh.appendChild(el('div', 'bar-fill', ''));
    this.bossHealth = bh.firstElementChild as HTMLElement;
    const bp = el('div', 'bar bar-posture');
    this.bossPosture = el('div', 'bar-fill posture-fill');
    bp.appendChild(this.bossPosture);
    this.bossRoot.append(this.bossName, bh, bp);
    this.root.appendChild(this.bossRoot);

    this.objectiveEl = el('div', 'objective');
    this.root.appendChild(this.objectiveEl);

    this.promptEl = el('div', 'prompt');
    this.root.appendChild(this.promptEl);

    this.sectionCard = el('section-card', 'section-card');
    this.sectionKicker = el('div', 'sc-kicker');
    this.sectionTitle = el('div', 'sc-title');
    this.sectionCard.append(this.sectionKicker, this.sectionTitle);
    this.root.appendChild(this.sectionCard);

    this.toastEl = el('div', 'toast');
    this.root.appendChild(this.toastEl);

    this.tagsLayer = el('div');
    this.tagsLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    this.root.appendChild(this.tagsLayer);
    uiRoot.appendChild(this.root);
  }

  show(): void {
    this.root.classList.add('visible');
  }

  hide(): void {
    this.root.classList.remove('visible');
    this.promptEl.classList.remove('visible');
  }

  setPlayer(healthFraction: number, postureFraction: number, broken: boolean): void {
    const h = Math.max(0, Math.min(1, healthFraction));
    this.healthFill.style.width = `${h * 100}%`;
    if (h > 0.001) this.healthGhost.style.width = `${Math.max(h - 0.01, 0) * 100}%`;
    const p = Math.max(0, Math.min(1, postureFraction));
    this.postureFill.style.width = `${p * 100}%`;
    this.postureBar.classList.toggle('broken', broken);
  }

  setBoss(name: string, healthFraction: number, postureFraction: number, visible: boolean): void {
    this.bossRoot.classList.toggle('visible', visible);
    if (!visible) return;
    this.bossName.textContent = name;
    this.bossHealth.style.width = `${Math.max(0, Math.min(1, healthFraction)) * 100}%`;
    this.bossPosture.style.width = `${Math.max(0, Math.min(1, postureFraction)) * 100}%`;
  }

  setPrompt(content: string | null): void {
    if (!content) {
      this.promptEl.classList.remove('visible');
      return;
    }
    this.promptEl.innerHTML = '';
    // content may embed "[E]" keys
    const parts = content.split(/(\[[A-Z0-9 /]+\])/g);
    for (const part of parts) {
      if (!part) continue;
      if (/^\[.*\]$/.test(part)) {
        const key = el('span', 'key', part.slice(1, -1));
        this.promptEl.appendChild(key);
      } else {
        this.promptEl.appendChild(document.createTextNode(part));
      }
    }
    this.promptEl.classList.add('visible');
  }

  setObjective(kicker: string, text: string): void {
    this.objectiveEl.innerHTML = '';
    const k = el('span', 'obj-kicker', kicker);
    const body = el('span', undefined, text);
    this.objectiveEl.append(k, body);
    this.objectiveEl.classList.add('visible');
  }

  showSectionCard(kicker: string, name: string): void {
    this.sectionKicker.textContent = kicker;
    this.sectionTitle.textContent = name;
    this.sectionCard.classList.add('visible');
    window.setTimeout(() => this.sectionCard.classList.remove('visible'), 3200);
  }

  toast(text: string): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('visible');
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('visible'), 3400);
  }

  updateTags(tags: EnemyTagInfo[]): void {
    const seen = new Set<string>();
    for (const t of tags) {
      seen.add(t.id);
      let entry = this.tagElements.get(t.id);
      if (!entry) {
        const root = el('div', 'enemy-tag');
        const cue = el('div', 'enemy-cue');
        const health = el('div', 'bar health');
        const healthFill = el('div', 'bar-fill');
        health.appendChild(healthFill);
        const posture = el('div', 'bar');
        const postureFill = el('div', 'bar-fill');
        posture.appendChild(postureFill);
        root.append(cue, health, posture);
        this.tagsLayer.appendChild(root);
        entry = { root, health: healthFill, posture: postureFill, cue };
        this.tagElements.set(t.id, entry);
      }
      entry.root.style.left = `${t.x}px`;
      entry.root.style.top = `${t.y}px`;
      entry.root.style.opacity = t.healthFraction > 0 ? '1' : '0';
      entry.health.style.width = `${Math.max(0, Math.min(1, t.healthFraction)) * 100}%`;
      entry.posture.style.width = `${Math.max(0, Math.min(1, t.postureFraction)) * 100}%`;
      entry.cue.textContent = t.cue === 'none' ? '' : t.cue;
      entry.cue.className = `enemy-cue ${t.cue !== 'none' ? 'show' : ''} ${t.cue === '!' ? 'alert' : ''}`;
      entry.cue.style.left = '50%';
      entry.cue.style.top = '-16px';
    }
    for (const [id, entry] of this.tagElements) {
      if (!seen.has(id)) {
        entry.root.remove();
        this.tagElements.delete(id);
      }
    }
  }

  dispose(): void {
    this.root.remove();
  }
}

// ----------------------------------------------------------------- Dialogue

export class DialogueUI {
  onFinish: (() => void) | null = null;
  private root: HTMLElement;
  private speakerEl: HTMLElement;
  private lineEl: HTMLElement;
  private advanceEl: HTMLElement;
  private lines: DialogueLine[] = [];
  private index = 0;
  private fullText = '';
  private shown = 0;
  private timer: number | null = null;
  private active = false;
  private gen = 0;
  private uiRoot: HTMLElement;

  constructor(uiRoot: HTMLElement) {
    this.uiRoot = uiRoot;
    this.root = el('div', 'dialogue');
    this.speakerEl = el('div', 'speaker');
    this.lineEl = el('div', 'line');
    this.advanceEl = el('div', 'advance', 'E / Enter — continue');
    this.root.append(this.speakerEl, this.lineEl, this.advanceEl);
    this.root.style.display = 'none';
    this.uiRoot.appendChild(this.root);
    this.root.addEventListener('click', () => this.advance());
  }

  get isActive(): boolean {
    return this.active;
  }

  start(lines: DialogueLine[]): void {
    this.gen++;
    this.lines = lines.slice();
    this.index = 0;
    this.active = true;
    this.root.style.display = 'block';
    requestAnimationFrame(() => this.root.classList.add('visible'));
    this.showLine();
  }

  private showLine(): void {
    const line = this.lines[this.index]!;
    this.speakerEl.textContent = line.speaker;
    this.fullText = line.text;
    this.shown = 0;
    this.lineEl.textContent = '';
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = window.setInterval(() => {
      this.shown += 2;
      if (this.shown >= this.fullText.length) {
        this.lineEl.textContent = this.fullText;
        if (this.timer !== null) {
          clearInterval(this.timer);
          this.timer = null;
        }
        return;
      }
      this.lineEl.textContent = this.fullText.slice(0, this.shown);
    }, 14);
  }

  advance(): void {
    if (!this.active) return;
    // Finish the current line first.
    if (this.lineEl.textContent !== this.fullText) {
      this.lineEl.textContent = this.fullText;
      this.shown = this.fullText.length;
      if (this.timer !== null) {
        clearInterval(this.timer);
        this.timer = null;
      }
      return;
    }
    this.index++;
    if (this.index >= this.lines.length) {
      this.close();
    } else {
      this.showLine();
    }
  }

  skip(): void {
    if (!this.active) return;
    this.close();
  }

  private close(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.active = false;
    this.root.classList.remove('visible');
    const cb = this.onFinish;
    const gen = ++this.gen;
    window.setTimeout(() => {
      if (this.gen === gen) this.root.style.display = 'none';
    }, 260);
    cb?.();
  }

  dispose(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.root.remove();
  }
}

// --------------------------------------------------------------------- Echo

export type EchoMotif = 'bell' | 'fire' | 'refuge' | 'shrine' | 'gate' | 'clapper' | 'lantern';

const ECHO_MOTIFS: Record<EchoMotif, string> = {
  bell: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6b25a" stroke-width="1.5" opacity="0.7"/><path d="M42 30 Q60 22 78 30 L86 78 Q60 88 34 78 Z" fill="none" stroke="#d9a056" stroke-width="2.5"/><line x1="60" y1="88" x2="60" y2="98" stroke="#d9a056" stroke-width="3"/><circle cx="60" cy="16" r="5" fill="none" stroke="#d9a056" stroke-width="2"/><circle cx="60" cy="56" r="7" fill="none" stroke="#b8543f" stroke-width="2" opacity="0.8"/><path d="M20 58 Q30 40 20 30 M100 58 Q90 40 100 30" fill="none" stroke="#e6b25a" stroke-width="1.2" opacity="0.5"/></svg>`,
  fire: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6b25a" stroke-width="1.5" opacity="0.7"/><path d="M60 24 Q78 48 72 66 Q68 80 60 84 Q52 80 48 66 Q42 48 60 24 Z" fill="none" stroke="#e08a4c" stroke-width="2.5"/><path d="M60 56 Q66 64 63 72 Q60 76 57 72 Q54 64 60 56 Z" fill="#b8543f" opacity="0.75"/><line x1="34" y1="92" x2="86" y2="92" stroke="#d9a056" stroke-width="2.5"/><path d="M60 44 L60 34 M46 50 L40 40 M74 50 L80 40" stroke="#e6b25a" stroke-width="1.5"/></svg>`,
  refuge: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6b25a" stroke-width="1.5" opacity="0.7"/><path d="M28 76 L28 48 L60 30 L92 48 L92 76" fill="none" stroke="#d9a056" stroke-width="2.5"/><path d="M48 76 L48 60 L72 60 L72 76" fill="none" stroke="#b8543f" stroke-width="2.2"/><path d="M52 66 Q60 60 68 66" fill="none" stroke="#e6b25a" stroke-width="1.8"/><line x1="28" y1="82" x2="92" y2="82" stroke="#d9a056" stroke-width="2"/></svg>`,
  shrine: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6b25a" stroke-width="1.5" opacity="0.7"/><path d="M30 78 L30 40 L90 40 L90 78" fill="none" stroke="#d9a056" stroke-width="2.5"/><path d="M24 40 Q60 24 96 40" fill="none" stroke="#d9a056" stroke-width="2.5"/><path d="M54 78 L54 54 L66 54 L66 78" fill="none" stroke="#b8543f" stroke-width="2.2"/><circle cx="60" cy="46" r="4" fill="#e6b25a"/></svg>`,
  gate: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6b25a" stroke-width="1.5" opacity="0.7"/><path d="M34 84 L34 36 L86 36 L86 84" fill="none" stroke="#d9a056" stroke-width="2.5"/><path d="M28 36 Q60 22 92 36" fill="none" stroke="#d9a056" stroke-width="2.2"/><line x1="60" y1="28" x2="60" y2="38" stroke="#e6b25a" stroke-width="2"/><circle cx="60" cy="44" r="4" fill="#b8543f"/><path d="M40 84 Q60 70 80 84" fill="none" stroke="#e6b25a" stroke-width="1.8"/></svg>`,
  clapper: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6b25a" stroke-width="1.5" opacity="0.7"/><path d="M34 34 Q60 48 86 34" fill="none" stroke="#d9a056" stroke-width="2.2"/><line x1="60" y1="44" x2="60" y2="66" stroke="#d9a056" stroke-width="3"/><circle cx="60" cy="74" r="9" fill="none" stroke="#e6b25a" stroke-width="2.5"/><path d="M44 84 Q60 92 76 84" fill="none" stroke="#b8543f" stroke-width="2"/></svg>`,
  lantern: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#e6b25a" stroke-width="1.5" opacity="0.7"/><line x1="60" y1="22" x2="60" y2="34" stroke="#d9a056" stroke-width="2"/><path d="M44 34 L76 34 L86 78 L34 78 Z" fill="none" stroke="#d9a056" stroke-width="2.5"/><path d="M34 78 L86 78 L84 88 L36 88 Z" fill="none" stroke="#d9a056" stroke-width="2"/><circle cx="60" cy="58" r="10" fill="none" stroke="#e08a4c" stroke-width="2.2"/><path d="M60 50 Q64 56 60 64 Q56 56 60 50" fill="#b8543f" opacity="0.75"/></svg>`,
};

export class EchoOverlay {
  onClose: (() => void) | null = null;
  private root: HTMLElement;
  private artEl: HTMLElement;
  private textEl: HTMLElement;
  private titleEl: HTMLElement;
  private gen = 0;

  constructor(uiRoot: HTMLElement) {
    this.root = el('div', 'echo-overlay');
    const frame = el('div', 'echo-frame');
    this.titleEl = el('div', 'echo-title');
    this.artEl = el('div', 'echo-art');
    this.textEl = el('p', 'echo-text');
    const skip = el('div', 'echo-skip', 'E / Enter / Click — let the memory fade');
    frame.append(this.titleEl, this.artEl, this.textEl, skip);
    this.root.appendChild(frame);
    this.root.style.display = 'none';
    uiRoot.appendChild(this.root);
    this.root.addEventListener('click', () => this.close());
  }

  get isActive(): boolean {
    return this.root.style.display !== 'none';
  }

  show(title: string, text: string, motif: EchoMotif): void {
    this.gen++;
    this.titleEl.textContent = title;
    this.textEl.textContent = text;
    this.artEl.innerHTML = ECHO_MOTIFS[motif] ?? ECHO_MOTIFS.bell;
    this.root.style.display = 'flex';
    requestAnimationFrame(() => this.root.classList.add('visible'));
  }

  close(): void {
    if (!this.isActive) return;
    this.root.classList.remove('visible');
    const gen = ++this.gen;
    window.setTimeout(() => {
      if (this.gen === gen) this.root.style.display = 'none';
    }, 450);
    const cb = this.onClose;
    cb?.();
  }

  dispose(): void {
    this.root.remove();
  }
}

// -------------------------------------------------------------------- Pause

export interface PauseCallbacks {
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onReturnToTitle: () => void;
  onSettingsChange: (patch: Partial<Settings>) => void;
  settings: Settings;
}

export class PauseMenu {
  private root: HTMLElement;
  private uiRoot: HTMLElement;
  private cb: PauseCallbacks;

  constructor(uiRoot: HTMLElement, cb: PauseCallbacks) {
    this.uiRoot = uiRoot;
    this.cb = cb;
    this.root = el('div', 'pause-menu');
    this.root.style.display = 'none';
    uiRoot.appendChild(this.root);
  }

  get isActive(): boolean {
    return this.root.style.display !== 'none';
  }

  show(): void {
    this.root.innerHTML = '';
    const h = el('h2', undefined, 'Paused');
    const resume = button('Resume', { cls: 'primary', onClick: () => this.hide() });
    const controls = button('Controls', { onClick: () => buildControlsPanel(this.uiRoot, () => this.show()) });
    const settingsBtn = button('Settings', {
      onClick: () =>
        buildSettingsPanel(this.uiRoot, this.cb.settings, {
          onChange: (p) => this.cb.onSettingsChange(p),
          onClose: () => this.show(),
        }),
    });
    const restart = button('Restart from checkpoint', { onClick: () => this.cb.onRestartCheckpoint() });
    const title = button('Return to title', { onClick: () => this.cb.onReturnToTitle() });
    this.root.append(h, resume, controls, settingsBtn, restart, title);
    this.root.style.display = 'flex';
    resume.focus();
  }

  hide(): void {
    this.root.style.display = 'none';
    this.uiRoot.querySelectorAll('.modal-backdrop').forEach((n) => n.remove());
    this.cb.onResume();
  }

  dispose(): void {
    this.root.remove();
  }
}

// -------------------------------------------------------------------- Death

export class DeathScreen {
  private root: HTMLElement;
  onRetry: (() => void) | null = null;
  onTitle: (() => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.root = el('div', 'death-screen');
    this.root.style.display = 'none';
    uiRoot.appendChild(this.root);
  }

  show(): void {
    this.root.innerHTML = '';
    const fall = el('div', 'fall', 'The Path Fades');
    const sub = el('p', 'sub', 'The valley is patient. Walk it again.');
    const retry = button('Return to checkpoint', { cls: 'primary', onClick: () => { this.hide(); this.onRetry?.(); } });
    const title = button('Return to title', { cls: 'small', onClick: () => { this.hide(); this.onTitle?.(); } });
    this.root.append(fall, sub, retry, title);
    this.root.style.display = 'flex';
    retry.focus();
  }

  hide(): void {
    this.root.style.display = 'none';
  }

  dispose(): void {
    this.root.remove();
  }
}

// ------------------------------------------------------------------- Choice

export class ChoiceScreen {
  private root: HTMLElement;
  onChoose: ((ending: EndingId) => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.root = el('div', 'choice-screen');
    this.root.style.display = 'none';
    uiRoot.appendChild(this.root);
  }

  show(): void {
    this.root.innerHTML = '';
    const h = el('h2', undefined, 'The Bell Waits');
    const sub = el('p', 'choice-sub', 'Sada has yielded. The tower is listening. Ren stands with the clapper in his hand and the valley holding its breath — and the choice is his.');
    const opts = el('div', 'choice-options');
    for (const id of ['open', 'hidden'] as EndingId[]) {
      const def = ENDINGS[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'choice-card clickable';
      const h3 = el('h3', undefined, def.choiceVerb);
      const tag = el('div', 'choice-tag', def.choiceTag);
      const body = el('p', undefined, def.choiceBody);
      card.append(h3, tag, body);
      card.addEventListener('click', () => {
        audio.play('uiConfirm');
        this.hide();
        this.onChoose?.(id);
      });
      card.addEventListener('mouseenter', () => audio.play('uiMove', { volume: 0.5 }));
      opts.appendChild(card);
    }
    this.root.append(h, sub, opts);
    this.root.style.display = 'flex';
    (this.root.querySelector('.choice-card') as HTMLButtonElement | null)?.focus();
  }

  hide(): void {
    this.root.style.display = 'none';
  }

  dispose(): void {
    this.root.remove();
  }
}

// ------------------------------------------------------------------- Ending

export class EndingScreen {
  private root: HTMLElement;
  onReplayChoice: (() => void) | null = null;
  onReturnToTitle: (() => void) | null = null;
  onBeginAnew: (() => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.root = el('div', 'ending-screen');
    this.root.style.display = 'none';
    uiRoot.appendChild(this.root);
  }

  show(ending: EndingDef, playTimeSeconds: number): void {
    this.root.className = `ending-screen ${ending.id === 'open' ? 'open' : 'hidden-path'} visible`;
    this.root.innerHTML = '';
    const card = el('div', 'ending-card');
    card.appendChild(el('div', 'ending-kicker', ending.kicker));
    card.appendChild(el('h1', 'ending-title', ending.title));
    card.appendChild(el('p', 'ending-subtitle', ending.subtitle));
    card.appendChild(el('div', 'ending-rule'));
    const epi = el('div', 'ending-epilogue', ending.epilogue);
    card.appendChild(epi);
    card.appendChild(el('div', 'ending-rule'));
    const stats = el('div', 'ending-stats', formatPlayTime(playTimeSeconds));
    card.appendChild(stats);
    const actions = el('div', 'ending-actions');
    actions.appendChild(button('Replay the final choice', { onClick: () => this.onReplayChoice?.() }));
    actions.appendChild(button('Return to title', { cls: 'small', onClick: () => this.onReturnToTitle?.() }));
    actions.appendChild(button('Begin anew', { cls: 'small', onClick: () => this.onBeginAnew?.() }));
    card.appendChild(actions);
    this.root.appendChild(card);
    this.root.style.display = 'flex';
  }

  hide(): void {
    this.root.style.display = 'none';
  }

  dispose(): void {
    this.root.remove();
  }
}

function formatPlayTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `Chapter time — ${m}:${String(s).padStart(2, '0')}`;
}

export { ENDINGS };
