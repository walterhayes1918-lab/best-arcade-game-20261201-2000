// STAR SALVAGE — world: waves, spawning, collisions, scoring, combo, bombs.
import {
  W, H, PLAYER, ENEMY_DEFS, POWERUP_KINDS, COMBO_WINDOW_FRAMES,
  BOMB_RADIUS, BOMB_CORES_PER_CHARGE, MAX_LIVES, MAX_BOMBS, HI_KEY,
} from './config.js';
import { RNG } from './random.js';
import { Player, Enemy, Bullet, Core, PowerUp, Particle, FloatText, burst } from './entities.js';

const DT = 1 / 60;
const HI = (() => {
  try { return Number(localStorage.getItem(HI_KEY)) || 0; } catch (e) { return 0; }
})();

export class World {
  constructor(seed = 1337) {
    this.seed = seed;
    this.audio = null;
    this.input = null;
    this.autopilot = false;
    this.reset(seed);
  }

  reset(seed) {
    this.rng = new RNG(seed);
    this.state = 'title'; // title | play | over
    this.time = 0;
    this.score = 0;
    this.hi = HI;
    this.newBest = false;
    this.lives = MAX_LIVES;
    this.wave = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.comboTimer = 0;
    this.coresCollected = 0;
    this.coresSinceBomb = 0;
    this.bombCharges = 1;
    this.kills = 0;
    this.shake = 0;
    this.hitstop = 0;
    this.flash = 0;
    this.player = new Player();
    this.enemies = [];
    this.pbullets = [];
    this.ebullets = [];
    this.cores = [];
    this.powerups = [];
    this.particles = [];
    this.texts = [];
    this.spawnList = [];
    this.spawnTimer = 0;
    this.wavePhase = 'idle'; // idle | banner | fight | clear
    this.waveTimer = 0;
    this.overTimer = 0;
    this.paused = false;
    // starfield + nebula (seeded, deterministic)
    this.stars = [];
    for (let i = 0; i < 150; i++) {
      this.stars.push({
        x: this.rng.range(0, W), y: this.rng.range(0, H),
        z: this.rng.pick([0.35, 0.7, 1.2]), r: this.rng.range(0.6, 2.1),
        tw: this.rng.range(0, Math.PI * 2),
      });
    }
    this.nebulae = [];
    const nebCols = ['rgba(55,230,255,0.10)', 'rgba(255,79,216,0.09)', 'rgba(199,125,255,0.10)', 'rgba(255,201,77,0.07)'];
    for (let i = 0; i < 5; i++) {
      this.nebulae.push({
        x: this.rng.range(0, W), y: this.rng.range(0, H),
        r: this.rng.range(180, 340), color: nebCols[i % nebCols.length],
        drift: this.rng.range(2, 7) * this.rng.sign(),
      });
    }
  }

  startGame() {
    this.reset(this.seed);
    this.state = 'play';
    this.nextWave();
  }

  // ---------------------------------------------------------- waves
  nextWave() {
    this.wave++;
    const budget = 7 + this.wave * 4;
    const list = [];
    let b = budget;
    // elites from wave 3, at most 2 per wave
    const elites = this.wave >= 3 ? Math.min(2, Math.floor(this.wave / 3)) : 0;
    for (let i = 0; i < elites; i++) { list.push('elite'); b -= ENEMY_DEFS.elite.cost; }
    while (b > 0) {
      const roll = this.rng.next();
      let kind = 'drifter';
      if (this.wave >= 2 && roll < 0.3) kind = 'weaver';
      else if (this.wave >= 2 && roll < 0.5) kind = 'splitter';
      const cost = ENEMY_DEFS[kind].cost;
      if (cost > b) { list.push('drifter'); b -= 1; continue; }
      list.push(kind);
      b -= cost;
    }
    // shuffle with seeded rng
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    this.spawnList = list;
    this.spawnTimer = 30;
    this.wavePhase = 'banner';
    this.waveTimer = 150;
    if (this.audio) this.audio.wave();
  }

  spawnEnemy(kind) {
    const margin = 50;
    const x = kind === 'elite'
      ? W / 2 + this.rng.range(-160, 160)
      : this.rng.range(margin, W - margin);
    this.enemies.push(new Enemy(kind, x, -40, this.rng, this.wave));
  }

  // ---------------------------------------------------------- scoring
  mult() {
    return 1 + Math.min(this.combo, 40) * 0.1;
  }
  addScore(base, x, y, showText = true) {
    const pts = Math.round((base * this.mult()) / 5) * 5;
    this.score += pts;
    if (showText) {
      this.texts.push(new FloatText(x, y, `+${pts}`, '#ffc94d', pts >= 500 ? 22 : 16));
    }
    return pts;
  }
  bumpCombo() {
    this.combo++;
    this.comboTimer = COMBO_WINDOW_FRAMES;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
  }

  // ---------------------------------------------------------- combat
  playerFire() {
    const p = this.player;
    const spread = p.spread > 0;
    const angles = spread ? [-0.21, 0, 0.21] : [0];
    for (const a of angles) {
      const vx = Math.sin(a) * PLAYER.bulletSpeed;
      const vy = -Math.cos(a) * PLAYER.bulletSpeed;
      this.pbullets.push(new Bullet(p.x, p.y - 20, vx, vy, true));
    }
    if (this.audio) this.audio.shoot();
  }

  enemyFire(e) {
    const p = this.player;
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = 265;
    const base = Math.atan2(dy, dx);
    for (const off of [-0.16, 0, 0.16]) {
      const a = base + off;
      this.ebullets.push(new Bullet(e.x, e.y + 10, Math.cos(a) * sp, Math.sin(a) * sp, false));
    }
    if (this.audio) this.audio.enemyShoot();
  }

  fireBomb() {
    if (this.state !== 'play' || this.bombCharges <= 0 || this.paused) return;
    this.bombCharges--;
    this.flash = 14;
    this.shake = Math.max(this.shake, 14);
    const p = this.player;
    burst(this.particles, p.x, p.y, '#37e6ff', 40, 420, this.rng);
    burst(this.particles, p.x, p.y, '#ffffff', 20, 300, this.rng);
    // clear enemy bullets (+10 each) and damage enemies in radius
    for (const b of this.ebullets) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < BOMB_RADIUS) {
        b.dead = true;
        this.score += 10;
        burst(this.particles, b.x, b.y, '#ff4fd8', 3, 120, this.rng);
      }
    }
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < BOMB_RADIUS + e.radius) {
        e.hp -= 8;
        e.flash = 6;
        if (e.hp <= 0) this.killEnemy(e, true);
      }
    }
    if (this.audio) this.audio.bomb();
  }

  killEnemy(e, byBomb = false) {
    if (e.dead) return;
    e.dead = true;
    this.kills++;
    this.bumpCombo();
    this.hitstop = Math.max(this.hitstop, e.kind === 'elite' ? 5 : 3);
    this.addScore(e.score, e.x, e.y);
    burst(this.particles, e.x, e.y, e.color, e.kind === 'elite' ? 42 : 18, e.kind === 'elite' ? 380 : 260, this.rng);
    burst(this.particles, e.x, e.y, '#ffffff', 6, 200, this.rng);
    if (this.audio) this.audio.explode(e.kind === 'elite');
    // drops
    const cores = e.kind === 'elite' ? 3 : e.kind === 'splitter' ? 2 : 1;
    for (let i = 0; i < cores; i++) {
      this.cores.push(new Core(e.x + this.rng.range(-14, 14), e.y, this.rng));
    }
    if (e.kind === 'splitter') {
      for (const s of [-1, 1]) {
        const m = new Enemy('mini', e.x + s * 16, e.y, this.rng, this.wave);
        m.vx = s * 150;
        this.enemies.push(m);
      }
    }
    if (e.kind === 'elite' || this.rng.chance(0.12)) {
      this.powerups.push(new PowerUp(e.x, e.y, this.rng.pick(POWERUP_KINDS)));
    }
  }

  damagePlayer() {
    const p = this.player;
    if (p.invuln > 0 || this.state !== 'play') return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 90;
      burst(this.particles, p.x, p.y, '#5dffa0', 24, 300, this.rng);
      this.texts.push(new FloatText(p.x, p.y - 30, 'SHIELD DOWN', '#5dffa0', 18));
      if (this.audio) this.audio.hit();
      return;
    }
    this.lives--;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = Math.max(this.shake, 16);
    this.flash = 8;
    burst(this.particles, p.x, p.y, '#37e6ff', 36, 380, this.rng);
    burst(this.particles, p.x, p.y, '#ff5d6c', 20, 300, this.rng);
    if (this.audio) this.audio.hit();
    if (this.lives <= 0) {
      this.gameOver();
    } else {
      p.invuln = PLAYER.invulnFrames;
    }
  }

  gameOver() {
    this.state = 'over';
    this.overTimer = 0;
    this.player.invuln = 0;
    burst(this.particles, this.player.x, this.player.y, '#37e6ff', 60, 480, this.rng);
    if (this.score > this.hi) {
      this.hi = this.score;
      this.newBest = true;
      try { localStorage.setItem(HI_KEY, String(this.hi)); } catch (e) { /* storage unavailable */ }
    }
    if (this.audio) this.audio.gameover();
  }

  collectCore(c) {
    c.dead = true;
    this.coresCollected++;
    this.bumpCombo();
    this.addScore(25, c.x, c.y, false);
    burst(this.particles, c.x, c.y, '#ffc94d', 5, 140, this.rng);
    this.coresSinceBomb++;
    if (this.coresSinceBomb >= BOMB_CORES_PER_CHARGE && this.bombCharges < MAX_BOMBS) {
      this.bombCharges++;
      this.coresSinceBomb = 0;
      this.texts.push(new FloatText(this.player.x, this.player.y - 34, 'BOMB +1', '#37e6ff', 18));
    }
    if (this.audio) this.audio.core();
  }

  applyPowerUp(kind) {
    const p = this.player;
    if (kind === 'spread') p.spread = 12 * 60;
    if (kind === 'rapid') p.rapid = 10 * 60;
    if (kind === 'magnet') p.magnet = 12 * 60;
    if (kind === 'shield') p.shield = true;
    this.texts.push(new FloatText(p.x, p.y - 34, `${kind.toUpperCase()}!`, '#5dffa0', 20));
    if (this.audio) this.audio.power();
  }

  // ---------------------------------------------------------- update
  update() {
    this.time++;
    // starfield + nebula always drift, even on menus
    for (const s of this.stars) {
      s.y += s.z * 0.35;
      if (s.y > H + 2) { s.y = -2; s.x = this.rng.range(0, W); }
    }
    for (const n of this.nebulae) {
      n.x += n.drift * DT;
      if (n.x > W + n.r || n.x < -n.r) n.drift *= -1;
    }
    if (this.flash > 0) this.flash--;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.6);

    if (this.state === 'title') {
      this.updateParticles();
      return;
    }
    if (this.state === 'over') {
      this.overTimer++;
      this.updateParticles();
      this.updateTexts();
      return;
    }
    if (this.paused) return;
    if (this.hitstop > 0) {
      this.hitstop--;
      this.updateParticles();
      return;
    }

    const p = this.player;
    const input = this.input;

    // ---- player movement: accel + drag, keyboard or mouse-steer
    let ax = 0, ay = 0;
    if (input) {
      if (input.left) ax -= 1;
      if (input.right) ax += 1;
      if (input.up) ay -= 1;
      if (input.downKey) ay += 1;
    }
    if (this.autopilot) {
      // deterministic demo pilot: chase nearest threat / core, hover low
      let tx = p.x, ty = H - 150;
      let best = Infinity;
      for (const e of this.enemies) {
        const d = Math.abs(e.x - p.x) + Math.abs(e.y - 200);
        if (d < best) { best = d; tx = e.x; }
      }
      for (const c of this.cores) {
        if (Math.abs(c.x - p.x) < 160) { tx = c.x; break; }
      }
      ax = Math.max(-1, Math.min(1, (tx - p.x) / 60));
      ay = Math.max(-1, Math.min(1, (ty - p.y) / 60));
    } else if (input && this.time - input.mouse.movedAt < 240 && !input.left && !input.right && !input.up && !input.downKey) {
      // mouse steering when the mouse moved recently and no keys are held
      const mx = Math.max(20, Math.min(W - 20, input.mouse.x));
      const my = Math.max(H * 0.3, Math.min(H - 30, input.mouse.y));
      ax = Math.max(-1, Math.min(1, (mx - p.x) / 50));
      ay = Math.max(-1, Math.min(1, (my - p.y) / 50));
    }
    const len = Math.hypot(ax, ay) || 1;
    p.vx += (ax / len) * PLAYER.accel * DT * (ax !== 0 || ay !== 0 ? 1 : 0);
    p.vy += (ay / len) * PLAYER.accel * DT * (ax !== 0 || ay !== 0 ? 1 : 0);
    p.vx *= Math.pow(PLAYER.drag, 1);
    p.vy *= Math.pow(PLAYER.drag, 1);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) { p.vx *= PLAYER.maxSpeed / sp; p.vy *= PLAYER.maxSpeed / sp; }
    p.x = Math.max(20, Math.min(W - 20, p.x + p.vx * DT));
    p.y = Math.max(H * 0.3, Math.min(H - 30, p.y + p.vy * DT));
    p.tilt = Math.max(-0.35, Math.min(0.35, p.vx / 1400));
    p.thrust = Math.min(1, Math.hypot(ax, ay));
    if (p.invuln > 0) p.invuln--;
    if (p.spread > 0) p.spread--;
    if (p.rapid > 0) p.rapid--;
    if (p.magnet > 0) p.magnet--;

    // ---- auto-fire (hold Space / mouse also fires — same stream)
    p.fireTimer--;
    if (p.fireTimer <= 0) {
      this.playerFire();
      p.fireTimer = p.rapid > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
    }
    // ---- bomb
    if (input && input.bombKey) this.fireBomb();

    // ---- combo timer
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.combo = 0;
    }

    // ---- wave flow
    if (this.wavePhase === 'banner') {
      this.waveTimer--;
      if (this.waveTimer <= 0) this.wavePhase = 'fight';
    } else if (this.wavePhase === 'fight') {
      if (this.spawnList.length > 0) {
        this.spawnTimer--;
        if (this.spawnTimer <= 0) {
          this.spawnEnemy(this.spawnList.shift());
          this.spawnTimer = Math.max(16, 46 - this.wave * 5);
        }
      } else if (this.enemies.length === 0) {
        this.wavePhase = 'clear';
        this.waveTimer = 130;
        this.addScore(100 * this.wave, W / 2, H / 2 - 60);
        this.texts.push(new FloatText(W / 2, H / 2 - 90, `WAVE ${this.wave} CLEAR`, '#5dffa0', 26));
      }
    } else if (this.wavePhase === 'clear') {
      this.waveTimer--;
      if (this.waveTimer <= 0) this.nextWave();
    }

    // ---- entities
    for (const e of this.enemies) e.update(DT, this);
    for (const b of this.pbullets) b.update(DT);
    for (const b of this.ebullets) b.update(DT);
    for (const c of this.cores) c.update(DT, this);
    for (const u of this.powerups) u.update(DT);
    this.updateParticles();
    this.updateTexts();

    // ---- collisions: player bullets vs enemies
    for (const b of this.pbullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(b.x - e.x, b.y - e.y);
        if (d < b.radius + e.radius) {
          b.dead = true;
          e.hp--;
          e.flash = 5;
          burst(this.particles, b.x, b.y, '#9ff3ff', 4, 160, this.rng);
          if (e.hp <= 0) this.killEnemy(e);
          break;
        }
      }
    }
    // ---- enemy bullets vs player
    for (const b of this.ebullets) {
      if (b.dead) continue;
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.radius + p.radius - 3) {
        b.dead = true;
        this.damagePlayer();
      }
    }
    // ---- enemies vs player
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
        if (e.kind === 'elite') { e.hp -= 3; e.flash = 5; if (e.hp <= 0) this.killEnemy(e); }
        else this.killEnemy(e);
        this.damagePlayer();
      }
    }
    // ---- cores vs player
    for (const c of this.cores) {
      if (c.dead) continue;
      if (Math.hypot(c.x - p.x, c.y - p.y) < c.radius + p.radius + 6) this.collectCore(c);
    }
    // ---- missed cores break the combo
    for (const c of this.cores) {
      if (c.missed) {
        c.missed = false;
        if (this.combo > 0) {
          this.combo = 0;
          this.comboTimer = 0;
          this.texts.push(new FloatText(c.x, H - 40, 'CORE LOST — COMBO RESET', '#ff5d6c', 14));
        }
      }
    }
    // ---- power-ups vs player
    for (const u of this.powerups) {
      if (u.dead) continue;
      if (Math.hypot(u.x - p.x, u.y - p.y) < u.radius + p.radius + 4) {
        u.dead = true;
        this.applyPowerUp(u.kind);
      }
    }
    // ---- sweep dead
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.pbullets = this.pbullets.filter((b) => !b.dead);
    this.ebullets = this.ebullets.filter((b) => !b.dead);
    this.cores = this.cores.filter((c) => !c.dead);
    this.powerups = this.powerups.filter((u) => !u.dead);
  }

  updateParticles() {
    this.particles = this.particles.filter((pt) => pt.update(DT));
  }
  updateTexts() {
    this.texts = this.texts.filter((t) => t.update(DT));
  }
}
