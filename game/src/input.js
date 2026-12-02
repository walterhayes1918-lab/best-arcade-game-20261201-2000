// STAR SALVAGE — keyboard + mouse input, with per-frame edge detection.
import { W, H } from './config.js';

const GAME_KEYS = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyX', 'KeyR', 'KeyM', 'KeyP', 'Enter',
]);

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, cleared each frame
    this.mouse = { x: W / 2, y: H - 140, down: false, rdown: false, movedAt: -9999 };
    this.frame = 0;
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      this.mouse.rdown = false;
    });
    const toGame = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * W,
        y: ((e.clientY - r.top) / Math.max(1, r.height)) * H,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toGame(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.movedAt = this.frame;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toGame(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.movedAt = this.frame;
      if (e.button === 0) this.mouse.down = true;
      if (e.button === 2) this.mouse.rdown = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rdown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(code) {
    return this.keys.has(code);
  }
  hit(code) {
    return this.pressed.has(code);
  }
  get left() { return this.down('ArrowLeft') || this.down('KeyA'); }
  get right() { return this.down('ArrowRight') || this.down('KeyD'); }
  get up() { return this.down('ArrowUp') || this.down('KeyW'); }
  get downKey() { return this.down('ArrowDown') || this.down('KeyS'); }
  get fireHeld() { return this.down('Space') || this.mouse.down; }
  get bombKey() { return this.hit('KeyX') || this.mouse.rdown; }

  endFrame() {
    this.pressed.clear();
    this.frame++;
  }
}
