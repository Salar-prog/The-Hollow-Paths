import type { Settings } from '../app/SaveManager';
import { audio } from '../audio/AudioManager';

export function el(tag: string, cls?: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function button(label: string, opts?: { cls?: string; disabled?: boolean; onClick?: () => void }): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = `menu-btn clickable ${opts?.cls ?? ''}`.trim();
  if (opts?.disabled) b.disabled = true;
  if (opts?.onClick) {
    b.addEventListener('click', () => {
      audio.play('uiConfirm');
      opts.onClick?.();
    });
  }
  b.addEventListener('mouseenter', () => audio.play('uiMove', { volume: 0.5 }));
  return b;
}

export const CONTROLS_LIST: Array<{ action: string; actionKey: string; keys: string }> = [
  { action: 'moveKey', actionKey: 'Move', keys: 'A / D or Arrow Keys' },
  { action: 'depthKey', actionKey: 'Depth lane', keys: 'W / S or Up / Down' },
  { action: 'jumpKey', actionKey: 'Jump / vault', keys: 'Space' },
  { action: 'dodgeKey', actionKey: 'Dodge / quickstep', keys: 'Shift' },
  { action: 'crouchKey', actionKey: 'Crouch (quiet)', keys: 'Ctrl' },
  { action: 'quickKey', actionKey: 'Quick sword attack', keys: 'J or Left Mouse' },
  { action: 'heavyKey', actionKey: 'Heavy sword attack', keys: 'K' },
  { action: 'parryKey', actionKey: 'Parry / guard', keys: 'L or Right Mouse' },
  { action: 'interactKey', actionKey: 'Interact / takedown / finisher', keys: 'E' },
  { action: 'echoKey', actionKey: 'Echo bell', keys: 'Q' },
  { action: 'pauseKey', actionKey: 'Pause', keys: 'Esc' },
  { action: 'confirmKey', actionKey: 'Confirm / advance', keys: 'Enter' },
];

export function buildControlsPanel(container: HTMLElement, onClose?: () => void): HTMLElement {
  const backdrop = el('div', 'modal-backdrop clickable');
  const panel = el('div', 'panel');
  panel.appendChild(el('h2', undefined, 'Controls'));
  const grid = el('div', 'controls-grid');
  for (const c of CONTROLS_LIST) {
    const row = el('div', 'control-row');
    row.appendChild(el('span', undefined, c.actionKey));
    row.appendChild(el('span', 'control-key', c.keys));
    grid.appendChild(row);
  }
  panel.appendChild(grid);
  const note = el('p', undefined, 'Keyboard-only play is fully supported. Hold a direction while attacking to step in. Tap your parry just before the enemy strike lands for a perfect deflection.');
  note.style.cssText = 'font-size:0.82rem;color:var(--mist-dim);font-style:italic;margin:16px 0 0;line-height:1.5;';
  panel.appendChild(note);
  const actions = el('div', 'panel-actions');
  const close = button('Close', {
    cls: 'small',
    onClick: () => {
      backdrop.remove();
      onClose?.();
    },
  });
  actions.appendChild(close);
  panel.appendChild(actions);
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'panel-close clickable';
  x.textContent = '×';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', () => {
    backdrop.remove();
    onClose?.();
  });
  panel.appendChild(x);
  backdrop.appendChild(panel);
  container.appendChild(backdrop);
  return backdrop;
}

export interface SettingsCallbacks {
  onChange: (patch: Partial<Settings>) => void;
  onClose?: () => void;
}

export function buildSettingsPanel(container: HTMLElement, settings: Settings, cb: SettingsCallbacks): HTMLElement {
  const backdrop = el('div', 'modal-backdrop clickable');
  const panel = el('div', 'panel');
  panel.appendChild(el('h2', undefined, 'Settings'));

  const slider = (label: string, key: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'screenShake', min: number, max: number, step: number, fmt: (v: number) => string) => {
    const row = el('div', 'setting-row');
    const lab = el('label', undefined, label);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(settings[key]);
    input.className = 'clickable';
    const out = el('output', undefined, fmt(settings[key]));
    input.addEventListener('input', () => {
      const v = Number(input.value);
      out.textContent = fmt(v);
      cb.onChange({ [key]: v } as Partial<Settings>);
      if (key === 'masterVolume' || key === 'musicVolume' || key === 'sfxVolume') {
        audio.setVolumes({ master: key === 'masterVolume' ? v : settings.masterVolume, music: key === 'musicVolume' ? v : settings.musicVolume, sfx: key === 'sfxVolume' ? v : settings.sfxVolume });
      }
    });
    row.append(lab, input, out);
    return row;
  };

  panel.appendChild(slider('Master volume', 'masterVolume', 0, 1, 0.01, (v) => `${Math.round(v * 100)}%`));
  panel.appendChild(slider('Music volume', 'musicVolume', 0, 1, 0.01, (v) => `${Math.round(v * 100)}%`));
  panel.appendChild(slider('Sound effects', 'sfxVolume', 0, 1, 0.01, (v) => `${Math.round(v * 100)}%`));
  panel.appendChild(slider('Screen shake', 'screenShake', 0, 1, 0.01, (v) => (v === 0 ? 'Off' : `${Math.round(v * 100)}%`)));

  const toggles = el('div', 'settings-toggles');
  const toggle = (label: string, checked: boolean, onToggle: (v: boolean) => void, hint?: string) => {
    const row = el('div', 'toggle-row');
    const span = el('span', undefined, label);
    if (hint) span.appendChild(el('span', 'toggle-hint', hint));
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.className = 'clickable';
    input.addEventListener('change', () => onToggle(input.checked));
    row.append(span, input);
    return row;
  };
  toggles.appendChild(toggle('Parry assist', settings.parryAssist, (v) => cb.onChange({ parryAssist: v }), '— widens the parry window'));
  toggles.appendChild(toggle('Show collision debug', settings.debugCollisions, (v) => cb.onChange({ debugCollisions: v }), '— development aid'));
  panel.appendChild(toggles);

  const diffRow = el('div', 'setting-row');
  diffRow.appendChild(el('label', undefined, 'Combat difficulty'));
  const sel = document.createElement('select');
  sel.className = 'clickable';
  const o1 = document.createElement('option');
  o1.value = 'steady';
  o1.textContent = 'Steady';
  const o2 = document.createElement('option');
  o2.value = 'keen';
  o2.textContent = 'Keen (harder)';
  sel.append(o1, o2);
  sel.value = settings.difficulty;
  sel.addEventListener('change', () => cb.onChange({ difficulty: sel.value === 'keen' ? 'keen' : 'steady' }));
  diffRow.appendChild(sel);
  diffRow.appendChild(el('output', undefined, ''));
  panel.appendChild(diffRow);

  const scaleRow = el('div', 'setting-row');
  scaleRow.appendChild(el('label', undefined, 'Render scale'));
  const scaleInput = document.createElement('input');
  scaleInput.type = 'range';
  scaleInput.min = '0.7';
  scaleInput.max = '1.2';
  scaleInput.step = '0.05';
  scaleInput.value = String(settings.renderScale);
  scaleInput.className = 'clickable';
  const sout = el('output', undefined, `${Math.round(settings.renderScale * 100)}%`);
  scaleInput.addEventListener('input', () => {
    const v = Number(scaleInput.value);
    sout.textContent = `${Math.round(v * 100)}%`;
    cb.onChange({ renderScale: v });
  });
  scaleRow.append(scaleInput, sout);
  panel.appendChild(scaleRow);

  const actions = el('div', 'panel-actions');
  const close = button('Close', {
    cls: 'small',
    onClick: () => {
      backdrop.remove();
      cb.onClose?.();
    },
  });
  actions.appendChild(close);
  panel.appendChild(actions);
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'panel-close clickable';
  x.textContent = '×';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', () => {
    backdrop.remove();
    cb.onClose?.();
  });
  panel.appendChild(x);
  backdrop.appendChild(panel);
  container.appendChild(backdrop);
  return backdrop;
}
