// STAR SALVAGE — entities: player, enemies, bullets, cores, power-ups, particles.
// Every sprite is drawn as vector art (no image assets). Plain data + update + draw.
import { W, H, PLAYER, ENEMY_DEFS, POWERUP_DEFS } from './config.js';

// ---------------------------------------------------------------- player
export class Player {
  constructor() {
    this.x = W / 2;
    this.y = H - 130;
    this.vx = 0;
    this.vy = 0;
    this.radius = PLAYER.radius;
    this.fireTimer = 0;
    this.invuln = 0;
    this.shield = false;
    this.spread = 0; // frames remaining
    this.rapid = 0;
    this.magnet = 0;
    this.thrust = 0; // engine flame flicker 0..1
    this.tilt = 0; // banking angle from lateral velocity
  }
  reset() {
    this.x = W / 2; this.y = H - 130; this.vx = 0; this.vy = 0;
    this.fireTimer = 0; this.invuln = 0;
    this.shield = false; this.spread = 0; this.rapid = 0; this.magnet = 0;
  }
  draw(ctx, t) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);
    if (this.invuln > 0 && Math.floor(t / 4) % 2 === 0) ctx.globalAlpha = 0.35;
    // engine flame
    const fl = 10 + Math.sin(t * 0.9) * 4 + this.thrust * 8;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + fl);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fillStyle = '#ff9a3d';
    ctx.globalAlpha *= 0.9;
    ctx.fill();
    ctx.globalAlpha = this.invuln > 0 && Math.floor(t / 4) % 2 === 0 ? 0.35 : 1;
    // hull — sleek salvage skiff dart
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(7, -6);
    ctx.lineTo(20, 8);
    ctx.lineTo(20, 14);
    ctx.lineTo(8, 12);
    ctx.lineTo(0, 16);
    ctx.lineTo(-8, 12);
    ctx.lineTo(-20, 14);
    ctx.lineTo(-20, 8);
    ctx.lineTo(-7, -6);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -22, 0, 16);
    g.addColorStop(0, '#bdf6ff');
    g.addColorStop(0.45, '#37e6ff');
    g.addColorStop(1, '#0e7fa8');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#eaf6ff';
    ctx.stroke();
    // gold trim + cockpit
    ctx.beginPath();
    ctx.moveTo(0, -22); ctx.lineTo(4, -4); ctx.lineTo(-4, -4); ctx.closePath();
    ctx.fillStyle = '#ffc94d';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -4, 3.4, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0b2b45';
    ctx.fill();
    ctx.restore();
    // shield ring (drawn unrotated, outside the tilt transform)
    if (this.shield) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.beginPath();
      ctx.arc(0, 0, 30 + Math.sin(t * 0.25) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(93,255,160,0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 34 + Math.sin(t * 0.25) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(93,255,160,0.25)';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- enemies
export class Enemy {
  constructor(kind, x, y, rng, wave) {
    const def = ENEMY_DEFS[kind];
    this.kind = kind;
    this.x = x; this.y = y;
    this.hp = def.hp + (kind === 'elite' ? Math.floor(wave / 4) : 0);
    this.maxHp = this.hp;
    this.speed = def.speed * (1 + wave * 0.03);
    this.score = def.score;
    this.radius = def.radius;
    this.color = def.color;
    this.t = 0; // age in frames
    this.baseX = x;
    this.phase = rng.range(0, Math.PI * 2);
    this.vx = 0;
    this.flash = 0; // white hit flash
    this.telegraph = 0; // frames left before firing (elite/weaver)
    this.fireTimer = rng.int(90, 180);
    this.spin = rng.range(-1.2, 1.2);
    this.angle = 0;
    this.dead = false;
  }
  update(dt, world) {
    this.t++;
    if (this.flash > 0) this.flash--;
    const s = this.speed * dt;
    if (this.kind === 'drifter') {
      this.y += s;
      this.x += Math.sin(this.t * 0.02 + this.phase) * 0.35;
    } else if (this.kind === 'weaver') {
      this.y += s;
      this.x = this.baseX + Math.sin(this.t * 0.045 + this.phase) * 95;
    } else if (this.kind === 'splitter') {
      this.y += s;
      this.angle += this.spin * dt;
    } else if (this.kind === 'mini') {
      this.y += s * 1.5;
      this.x += this.vx * dt;
    } else if (this.kind === 'elite') {
      // descend to y~130, then strafe slowly and fire aimed bursts
      if (this.y < 130) this.y += s;
      else this.x = this.baseX + Math.sin(this.t * 0.02 + this.phase) * 220;
      this.fireTimer--;
      if (this.fireTimer <= 0 && this.telegraph <= 0 && this.y > 40) {
        this.telegraph = 26; // flash warning before the burst
      }
      if (this.telegraph > 0) {
        this.telegraph--;
        if (this.telegraph === 0) {
          world.enemyFire(this);
          this.fireTimer = Math.max(70, 150 - world.wave * 5);
        }
      }
    }
    if (this.y > H + 60) this.dead = true; // slipped past — no penalty beyond missed cores
  }
  draw(ctx, t) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const flash = this.flash > 0;
    const tele = this.telegraph > 0 && Math.floor(t / 3) % 2 === 0;
    const body = tele ? '#ffffff' : this.color;
    if (this.kind === 'drifter') {
      // spiky red mine-drone
      ctx.rotate(Math.sin(this.t * 0.03) * 0.2);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? 20 : 11;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = body; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffd7da'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#fff' : '#7a0e1a'; ctx.fill();
    } else if (this.kind === 'weaver') {
      // swept-wing orange dart
      ctx.rotate(Math.cos(this.t * 0.045 + this.phase) * 0.45);
      ctx.beginPath();
      ctx.moveTo(0, 16); ctx.lineTo(6, 2); ctx.lineTo(20, -12); ctx.lineTo(6, -6);
      ctx.lineTo(0, -18); ctx.lineTo(-6, -6); ctx.lineTo(-20, -12); ctx.lineTo(-6, 2);
      ctx.closePath();
      ctx.fillStyle = body; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffe1b8'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#fff' : '#5c2a00'; ctx.fill();
    } else if (this.kind === 'splitter') {
      // pulsing purple blob with a bright core
      ctx.rotate(this.angle);
      const p = 1 + Math.sin(this.t * 0.12) * 0.08;
      ctx.scale(p, p);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = 20 + Math.sin(a * 3 + this.t * 0.1) * 4;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = body; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#eedcff'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#fff' : '#2a0a4d'; ctx.fill();
    } else if (this.kind === 'mini') {
      ctx.rotate(this.t * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.lineTo(9, 0); ctx.lineTo(0, 11); ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fillStyle = body; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#f3e8ff'; ctx.stroke();
    } else if (this.kind === 'elite') {
      // big magenta war-drone: hex hull, rotating ring, glowing core
      ctx.rotate(Math.sin(this.t * 0.015) * 0.08);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
      }
      ctx.closePath();
      ctx.fillStyle = body; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd2f2'; ctx.stroke();
      ctx.save();
      ctx.rotate(this.t * 0.03);
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.strokeStyle = tele ? '#ffffff' : '#ff9ae4'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -21, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#fff' : '#4d0033'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = tele ? '#fff' : '#ffd2f2'; ctx.fill();
      // hp bar
      if (this.hp < this.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(-24, -42, 48, 5);
        ctx.fillStyle = '#ff4fd8';
        ctx.fillRect(-24, -42, 48 * (this.hp / this.maxHp), 5);
      }
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- bullets
export class Bullet {
  constructor(x, y, vx, vy, friendly) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.friendly = friendly;
    this.radius = friendly ? 4 : 6;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y < -20 || this.y > H + 20 || this.x < -20 || this.x > W + 20) this.dead = true;
  }
  draw(ctx) {
    ctx.save();
    if (this.friendly) {
      ctx.strokeStyle = '#9ff3ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + 8);
      ctx.lineTo(this.x, this.y - 8);
      ctx.stroke();
      ctx.fillStyle = '#eafcff';
      ctx.beginPath(); ctx.arc(this.x, this.y - 6, 2.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ff4fd8';
      ctx.beginPath(); ctx.arc(this.x, this.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(this.x, this.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- cores & power-ups
export class Core {
  constructor(x, y, rng) {
    this.x = x; this.y = y;
    this.vx = rng.range(-30, 30);
    this.vy = rng.range(95, 135);
    this.radius = 9;
    this.phase = rng.range(0, Math.PI * 2);
    this.t = 0;
    this.dead = false;
    this.missed = false;
  }
  update(dt, world) {
    this.t++;
    const p = world.player;
    if (p.magnet > 0) {
      const dx = p.x - this.x, dy = p.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 240 && d > 1) {
        const pull = 900 * dt;
        this.x += (dx / d) * pull;
        this.y += (dy / d) * pull;
      }
    }
    this.x += this.vx * dt + Math.sin(this.t * 0.06 + this.phase) * 0.4;
    this.y += this.vy * dt;
    if (this.y > H + 12) { this.dead = true; this.missed = true; }
  }
  draw(ctx, t) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.t * 0.05);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffc94d'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff3c4'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
  }
}

export class PowerUp {
  constructor(x, y, kind) {
    this.x = x; this.y = y;
    this.kind = kind;
    this.def = POWERUP_DEFS[kind];
    this.vy = 70;
    this.radius = 15;
    this.t = 0;
    this.dead = false;
  }
  update(dt) {
    this.t++;
    this.y += this.vy * dt;
    if (this.y > H + 20) this.dead = true;
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const bob = Math.sin(this.t * 0.08) * 2;
    ctx.translate(0, bob);
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7,11,29,0.85)'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = this.def.color; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.strokeStyle = this.def.color; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.def.color;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph = { spread: 'S', shield: 'O', rapid: 'R', magnet: 'M' }[this.kind];
    ctx.fillText(glyph, 0, 0.5);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- particles & floating text
export class Particle {
  constructor(x, y, vx, vy, life, size, color) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life;
    this.size = size; this.color = color;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.985; this.vy *= 0.985;
    this.life -= dt;
    if (this.life <= 0) return false;
    return true;
  }
  draw(ctx) {
    const a = Math.max(0, this.life / this.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.globalAlpha = 1;
  }
}

export class FloatText {
  constructor(x, y, text, color, size = 16) {
    this.x = x; this.y = y;
    this.text = text; this.color = color; this.size = size;
    this.life = 1.1; this.maxLife = 1.1;
  }
  update(dt) {
    this.y -= 42 * dt;
    this.life -= dt;
    return this.life > 0;
  }
  draw(ctx) {
    const a = Math.max(0, Math.min(1, this.life / this.maxLife));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `bold ${this.size}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

export function burst(particles, x, y, color, n, speed, rng) {
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2);
    const v = rng.range(speed * 0.3, speed);
    particles.push(new Particle(
      x, y, Math.cos(a) * v, Math.sin(a) * v,
      rng.range(0.35, 0.8), rng.range(2, 5), color,
    ));
  }
}
