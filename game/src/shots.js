// STAR SALVAGE — deterministic screenshot hooks (?shot=title|play|power|over, ?seed=).
// Each state is built by simulating the real game forward a fixed number of
// frames from a fixed seed, then freezing — so every render is reproducible.
import { W, H } from './config.js';
import { Enemy } from './entities.js';

const SHOT_SEED = 1337;

// Snap world.time to a multiple of 60 so the blinking prompts (title /
// game-over) are always in their visible phase in the frozen frame.
function snapBlink(world) {
  world.time = Math.floor(world.time / 60) * 60;
}

export function setupShot(world, mode, seed = SHOT_SEED) {
  world.audio = null; // shots are silent
  if (mode === 'title') {
    world.reset(seed);
    world.state = 'title';
    for (let i = 0; i < 150; i++) world.update();
    snapBlink(world);
    return;
  }
  if (mode === 'play') {
    world.reset(seed);
    world.seed = seed;
    world.state = 'play';
    world.autopilot = true;
    world.nextWave();
    // wave 3, mid-action: fast-forward through waves 1–2 with the autopilot
    world.wave = 2;
    world.nextWave(); // now wave 3
    // stop at the first dense mid-fight frame (deterministic): at least 6
    // enemies alive, at least 2 kills banked (so score + combo are visible),
    // and the wave in its fight phase, after 6s at the earliest
    for (let i = 0; i < 60 * 18; i++) {
      world.update();
      if (world.time > 60 * 6 && world.wavePhase === 'fight' && world.enemies.length >= 6 && world.kills >= 2) break;
    }
    return;
  }
  if (mode === 'power') {
    world.reset(seed);
    world.seed = seed;
    world.state = 'play';
    world.autopilot = true;
    world.nextWave();
    world.wave = 2;
    world.nextWave(); // wave 3
    // shield + spread active, elite on screen
    world.player.shield = true;
    world.player.spread = 12 * 60;
    world.player.rapid = 10 * 60;
    const elite = new Enemy('elite', W / 2 + 120, 120, world.rng, 3);
    world.enemies.push(elite);
    for (let i = 0; i < 60 * 8; i++) world.update();
    // make sure the elite is still visible for the shot
    if (!world.enemies.some((e) => e.kind === 'elite')) {
      world.enemies.push(new Enemy('elite', W / 2 - 140, 110, world.rng, 3));
    }
    return;
  }
  if (mode === 'over') {
    world.reset(seed);
    world.seed = seed;
    world.state = 'play';
    world.autopilot = false; // idle pilot — drones will win
    world.nextWave();
    for (let i = 0; i < 60 * 50 && world.state !== 'over'; i++) world.update();
    if (world.state !== 'over') {
      // deterministic fallback: force the end with the score earned so far
      world.lives = 0;
      world.gameOver();
    }
    for (let i = 0; i < 90; i++) world.update();
    snapBlink(world);
    return;
  }
  // unknown mode → title
  world.reset(seed);
  world.state = 'title';
}
