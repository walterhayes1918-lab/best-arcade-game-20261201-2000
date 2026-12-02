// STAR SALVAGE — boot, fixed-timestep loop, state machine, shot mode.
import { W, H } from './config.js';
import { World } from './world.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { drawWorld, drawHUD, drawTitle, drawGameOver } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 1337);

const world = new World(seed);
const input = new Input();
input.attach(canvas);
const audio = new AudioSys();
world.input = input;
world.audio = audio;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function render() {
  ctx.clearRect(0, 0, W, H);
  drawWorld(ctx, world);
  if (world.state === 'play') drawHUD(ctx, world);
  else if (world.state === 'title') drawTitle(ctx, world);
  else if (world.state === 'over') drawGameOver(ctx, world);
}

if (shotMode) {
  // Deterministic frozen frame for screenshots: simulate, render once, stop.
  setupShot(world, shotMode, seed);
  render();
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1000 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min(100, now - last);
    last = now;
    // state transitions on edge-triggered keys / clicks
    if (world.state === 'title') {
      if (input.hit('Enter') || input.mouse.down) {
        audio.ensure();
        world.startGame();
      }
    } else if (world.state === 'over') {
      if (input.hit('KeyR') || input.mouse.down) {
        audio.ensure();
        world.startGame();
      }
    } else if (world.state === 'play') {
      if (input.hit('KeyP')) world.paused = !world.paused;
      if (input.hit('KeyM')) audio.toggleMute();
      if (input.hit('Enter')) audio.ensure();
    }
    if (input.hit('KeyM')) audio.toggleMute();
    while (acc >= STEP) {
      acc -= STEP;
      world.update();
      if (world.state === 'play' && world.paused) break;
    }
    render();
    input.endFrame();
  }
  requestAnimationFrame(frame);
  // first user gesture unlocks audio
  window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
  window.addEventListener('keydown', () => audio.ensure(), { once: true });
}
