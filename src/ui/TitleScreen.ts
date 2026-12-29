import { el, button, buildControlsPanel, buildSettingsPanel } from './UIFactory';
import type { Settings } from '../app/SaveManager';

export interface TitleCallbacks {
  onBegin: () => void;
  onContinue: () => void;
  onSettingsChange: (patch: Partial<Settings>) => void;
}

export class TitleScreen {
  private root: HTMLElement;
  private uiRoot: HTMLElement;
  private cb: TitleCallbacks;
  private settings: Settings;
  private hasSave: boolean;

  constructor(uiRoot: HTMLElement, cb: TitleCallbacks, settings: Settings, hasSave: boolean) {
    this.uiRoot = uiRoot;
    this.cb = cb;
    this.settings = settings;
    this.hasSave = hasSave;
    this.root = el('div', 'title-screen');
    this.build();
  }

  private build(): void {
    this.root.innerHTML = '';
    const version = el('div', 'title-version', 'v1.0 · desktop browser');
    const mark = el('h1', 'title-mark', 'The Hollow Path');
    const thin = el('span', 'thin', 'Amahara Vale');
    mark.appendChild(thin);
    const rule = el('div', 'title-rule');
    const tagline = el('p', 'title-tagline', 'A bell that rang with no clapper. A mentor who kept the silence. A path that must be walked.');
    const menu = el('div', 'title-menu');
    const begin = button(this.hasSave ? 'Begin anew' : 'Begin', { cls: 'primary', onClick: () => this.cb.onBegin() });
    begin.id = 'title-begin';
    menu.appendChild(begin);
    if (this.hasSave) {
      menu.appendChild(button('Continue', { onClick: () => this.cb.onContinue() }));
    } else {
      menu.appendChild(button('Continue', { disabled: true }));
    }
    menu.appendChild(
      button('Controls', {
        onClick: () => buildControlsPanel(this.uiRoot, () => this.show()),
      }),
    );
    menu.appendChild(
      button('Settings', {
        onClick: () =>
          buildSettingsPanel(this.uiRoot, this.settings, {
            onChange: (p) => this.cb.onSettingsChange(p),
            onClose: () => this.show(),
          }),
      }),
    );
    const footer = el('div', 'title-footer', 'A short story in five movements · ~20 minutes');
    this.root.append(version, mark, rule, tagline, menu, footer);
  }

  show(): void {
    if (!this.root.isConnected) this.uiRoot.appendChild(this.root);
    const begin = this.root.querySelector('#title-begin') as HTMLButtonElement | null;
    begin?.focus();
  }

  hide(): void {
    this.root.remove();
    this.uiRoot.querySelectorAll('.modal-backdrop').forEach((n) => n.remove());
  }

  updateSettings(settings: Settings, hasSave: boolean): void {
    this.settings = settings;
    this.hasSave = hasSave;
    this.build();
    if (this.root.isConnected) {
      const begin = this.root.querySelector('#title-begin') as HTMLButtonElement | null;
      begin?.focus();
    }
  }
}
