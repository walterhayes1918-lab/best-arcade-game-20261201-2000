// STAR SALVAGE — tuning constants. One place for every number that shapes feel.
export const W = 1280;
export const H = 720;

export const COLORS = {
  bg: '#070b1d',
  bg2: '#0d1330',
  cyan: '#37e6ff',
  magenta: '#ff4fd8',
  gold: '#ffc94d',
  green: '#5dffa0',
  red: '#ff5d6c',
  orange: '#ff9a3d',
  purple: '#c77dff',
  white: '#eaf6ff',
  dim: '#8fa3c8',
};

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 540,
  drag: 0.86, // per-frame velocity retention at 60fps
  fireInterval: 9, // frames between shots
  rapidInterval: 5,
  bulletSpeed: 780,
  bulletRadius: 4,
  invulnFrames: 120, // after a hit
};

export const ENEMY_DEFS = {
  drifter: { hp: 1, speed: 95, score: 100, radius: 18, cost: 1, color: '#ff5d6c' },
  weaver: { hp: 2, speed: 75, score: 150, radius: 17, cost: 2, color: '#ff9a3d' },
  splitter: { hp: 3, speed: 85, score: 200, radius: 20, cost: 3, color: '#c77dff' },
  elite: { hp: 14, speed: 48, score: 500, radius: 30, cost: 5, color: '#ff4fd8' },
  mini: { hp: 1, speed: 195, score: 50, radius: 10, cost: 0, color: '#e0aaff' },
};

export const POWERUP_DEFS = {
  spread: { color: '#37e6ff', label: 'SPREAD', dur: 12 },
  shield: { color: '#5dffa0', label: 'SHIELD', dur: 0 },
  rapid: { color: '#ffc94d', label: 'RAPID', dur: 10 },
  magnet: { color: '#ff4fd8', label: 'MAGNET', dur: 12 },
};
export const POWERUP_KINDS = ['spread', 'shield', 'rapid', 'magnet'];

export const COMBO_WINDOW_FRAMES = 240; // 4s to keep the chain alive
export const BOMB_RADIUS = 280;
export const BOMB_CORES_PER_CHARGE = 8;
export const MAX_LIVES = 3;
export const MAX_BOMBS = 3;
export const HI_KEY = 'star-salvage-high';
