import { Game } from './game.js';
import { Audio3 } from './audio.js';

const loading = document.getElementById('loading');
try {
  window.pitthu = new Game(document.getElementById('game'));
  loading.remove();
} catch (error) {
  console.error(error);
  loading.textContent = 'The game could not start: this browser may have WebGL switched off. ' + error.message;
}

// browsers only allow sound after a tap or key press
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => Audio3.unlock(), { capture: true });
