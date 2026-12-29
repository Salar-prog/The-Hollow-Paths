import './styles/main.css';
import { Game } from './app/Game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root');

if (!canvas || !uiRoot) {
  throw new Error('The Hollow Path could not find its canvas or UI root.');
}

const game = new Game(canvas, uiRoot);

// Expose a small read-only surface for automated smoke checks and debugging.
interface WindowWithApp extends Window {
  __app?: unknown;
}
(window as WindowWithApp).__app = game.debugApi;

// A gentle boot fade so the first painted frame settles before the title appears.
const fade = document.getElementById('fade');
if (fade) {
  fade.classList.add('visible');
  requestAnimationFrame(() => {
    window.setTimeout(() => fade.classList.remove('visible'), 40);
  });
}
