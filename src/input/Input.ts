/**
 * Keyboard + mouse input with edge detection and a short action buffer.
 *
 * The buffer is the key to responsive combat: a press recorded up to
 * `bufferTime` ago still counts, so a parry tapped slightly early still
 * registers when the defender becomes free.
 */

export type ActionName =
  | 'quickAttack'
  | 'heavyAttack'
  | 'parry'
  | 'dodge'
  | 'jump'
  | 'interact'
  | 'echoBell'
  | 'confirm'
  | 'pause';

export interface InputState {
  moveX: number;
  moveZ: number;
  run: boolean;
  crouch: boolean;
  /** Movement direction vector clamped to a sensible magnitude. */
  moveMagnitude: number;
}

export class InputBuffer {
  private actions: Array<{ action: ActionName; time: number }> = [];
  private bufferTime: number;
  private now = 0;

  constructor(bufferTime = 0.19) {
    this.bufferTime = bufferTime;
  }

  push(action: ActionName): void {
    this.actions.push({ action, time: this.now });
  }

  /** Consume an action if one was pressed within the buffer window. */
  consume(action: ActionName, earliestAge = -1): boolean {
    const idx = this.actions.findIndex((a) => a.action === action && this.now - a.time <= this.bufferTime);
    if (idx === -1) return false;
    const age = this.now - this.actions[idx]!.time;
    if (earliestAge >= 0 && age < earliestAge) return false;
    this.actions.splice(idx, 1);
    return true;
  }

  peek(action: ActionName): boolean {
    return this.actions.some((a) => a.action === action && this.now - a.time <= this.bufferTime);
  }

  /** Age in seconds of the most recent press, or Infinity if none in window. */
  ageOf(action: ActionName): number {
    let best = Infinity;
    for (const a of this.actions) {
      if (a.action !== action) continue;
      const age = this.now - a.time;
      if (age <= this.bufferTime && age < best) best = age;
    }
    return best;
  }

  clear(): void {
    this.actions = [];
  }

  update(dt: number): void {
    this.now += dt;
    this.actions = this.actions.filter((a) => this.now - a.time <= this.bufferTime);
  }

  get currentTime(): number {
    return this.now;
  }
}

const KEY_BINDINGS: Record<string, ActionName | 'crouch' | 'run' | 'moveL' | 'moveR' | 'moveF' | 'moveB'> = {
  KeyA: 'moveL',
  ArrowLeft: 'moveL',
  KeyD: 'moveR',
  ArrowRight: 'moveR',
  KeyW: 'moveF',
  ArrowUp: 'moveF',
  KeyS: 'moveB',
  ArrowDown: 'moveB',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  ControlLeft: 'crouch',
  ControlRight: 'crouch',
  Space: 'jump',
  KeyJ: 'quickAttack',
  KeyK: 'heavyAttack',
  KeyL: 'parry',
  KeyE: 'interact',
  KeyQ: 'echoBell',
  Enter: 'confirm',
  Escape: 'pause',
};

/**
 * DOM input handling. A pure source-of-truth for keys/buttons, edge
 * detection and the combat action buffer.
 */
export class InputManager {
  readonly buffer: InputBuffer;
  /** Set by callers to consume e.g. a buffered jump. */
  private keys = new Set<string>();
  private mouseLeft = false;
  private mouseRight = false;
  private changeHandlers: Array<() => void> = [];
  private attached = false;
  /** True while the game owns the viewport (prevents scrolling). */
  gameActive = true;

  constructor(bufferTime = 0.19) {
    this.buffer = new InputBuffer(bufferTime);
  }

  attach(el: HTMLElement = document.body): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    el.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
    // Prevent text selection & scroll while the game has focus.
    el.addEventListener('contextmenu', this.onContextMenu);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  onChange(fn: () => void): void {
    this.changeHandlers.push(fn);
  }

  private emit(): void {
    for (const fn of this.changeHandlers) fn();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const binding = KEY_BINDINGS[e.code];
    if (binding) {
      if (this.gameActive && (binding === 'moveL' || binding === 'moveR' || binding === 'moveF' || binding === 'moveB' || binding === 'jump')) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(e.code);
        if (isActionName(binding)) this.buffer.push(binding);
      }
    } else {
      this.keys.add(e.code);
    }
    this.emit();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    this.emit();
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.gameActive) return;
    if (e.button === 0) {
      if (!this.mouseLeft) this.buffer.push('quickAttack');
      this.mouseLeft = true;
    } else if (e.button === 2) {
      if (!this.mouseRight) this.buffer.push('parry');
      this.mouseRight = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeft = false;
    if (e.button === 2) this.mouseRight = false;
  };

  private onContextMenu = (e: Event): void => {
    if (this.gameActive) e.preventDefault();
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.buffer.clear();
    this.emit();
  };

  private onVisibility = (): void => {
    if (document.hidden) this.onBlur();
  };

  get state(): InputState {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const fwd = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const back = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const moveX = (right ? 1 : 0) - (left ? 1 : 0);
    const moveZ = (back ? 1 : 0) - (fwd ? 1 : 0);
    const len = Math.hypot(moveX, moveZ);
    const mag = len > 0 ? Math.min(1, len) : 0;
    const nx = len > 0 ? moveX / len : 0;
    const nz = len > 0 ? moveZ / len : 0;
    return {
      moveX: nx,
      moveZ: nz,
      run: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      crouch: this.keys.has('ControlLeft') || this.keys.has('ControlRight'),
      moveMagnitude: mag,
    };
  }

  /** Edge-triggered "just pressed" for pause etc. (keyboard only). */
  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  get mouseDown(): boolean {
    return this.mouseLeft;
  }

  get mouseRightDown(): boolean {
    return this.mouseRight;
  }

  /** True while the guard/parry key is held (L or right mouse button). */
  get parryHeld(): boolean {
    return this.keys.has('KeyL') || this.mouseRight;
  }

  /** Per-frame hook: advance the buffer clock and clear per-frame flags. */
  update(dt: number): void {
    this.buffer.update(dt);
  }

  consume(action: ActionName): boolean {
    return this.buffer.consume(action);
  }

  clearBuffer(): void {
    this.buffer.clear();
  }
}

function isActionName(v: string): v is ActionName {
  return v !== 'moveL' && v !== 'moveR' && v !== 'moveF' && v !== 'moveB' && v !== 'run' && v !== 'crouch';
}

export const KEY_LABELS: Record<ActionName, string> = {
  quickAttack: 'J / Mouse',
  heavyAttack: 'K',
  parry: 'L / R-Mouse',
  dodge: 'Shift',
  jump: 'Space',
  interact: 'E',
  echoBell: 'Q',
  confirm: 'Enter',
  pause: 'Esc',
};
