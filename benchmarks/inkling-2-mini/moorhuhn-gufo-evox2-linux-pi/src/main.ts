import './style.css';
import { AppController } from './ui/AppController';

const bootEl = document.getElementById('screen-boot');
const frameEl = document.getElementById('game-frame');
const gameMountEl = document.getElementById('game-mount');
const hudEl = document.getElementById('hud');
const screenRoot = document.getElementById('screen-root');

if (!bootEl || !frameEl || !hudEl || !screenRoot) {
  throw new Error('Boot elements missing from index.html');
}

// Scale the 1280×720 frame to fit the window
function fitFrame(): void {
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  frameEl!.style.transform = `translate(-50%, -50%) scale(${s})`;
}
fitFrame();
window.addEventListener('resize', fitFrame);
window.addEventListener('orientationchange', fitFrame);

const controller = new AppController({
  hudRoot: hudEl,
  screenRoot,
  frameRoot: gameMountEl ?? frameEl,
  bootRoot: bootEl,
});

controller.boot().catch((err) => {
  // Last-resort failure: show a visible error on the boot screen
  bootEl.innerHTML = `
    <div class="boot-card boot-error">
      <h1>Moorland Mayhem</h1>
      <p>Something broke during boot.</p>
      <p class="boot-debug">${String(err)}</p>
    </div>`;
  console.error(err);
});
