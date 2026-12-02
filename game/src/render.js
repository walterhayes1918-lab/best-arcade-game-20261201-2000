// STAR SALVAGE — rendering: deep-space background, entities, HUD, screens.
import { W, H, COLORS, MAX_LIVES } from './config.js';
import { Player } from './entities.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COLORS.bg);
  g.addColorStop(0.6, COLORS.bg2);
  g.addColorStop(1, '#0a0f2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // soft nebula blobs
  for (const n of world.nebulae) {
    const ng = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    ng.addColorStop(0, n.color);
    ng.addColorStop(1, 'rgba(7,11,29,0)');
    ctx.fillStyle = ng;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  // parallax starfield (3 depths)
  for (const s of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(world.time * 0.02 + s.tw));
    ctx.globalAlpha = a * (0.4 + s.z * 0.5);
    ctx.fillStyle = s.z > 1 ? '#ffffff' : '#bcd6ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, world) {
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate(
      (Math.random() - 0.5) * world.shake,
      (Math.random() - 0.5) * world.shake,
    );
  }
  drawBackground(ctx, world);
  for (const u of world.powerups) u.draw(ctx);
  for (const c of world.cores) c.draw(ctx, world.time);
  for (const e of world.enemies) e.draw(ctx, world.time);
  if (world.state === 'play') world.player.draw(ctx, world.time);
  for (const b of world.pbullets) b.draw(ctx);
  for (const b of world.ebullets) b.draw(ctx);
  for (const pt of world.particles) pt.draw(ctx);
  for (const t of world.texts) t.draw(ctx);
  ctx.restore();
  // bomb / damage flash overlay
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(190,240,255,${(world.flash / 14) * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
  // vignette to keep the eye on the action
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,10,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

export function drawHUD(ctx, world) {
  const p = world.player;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // --- score, top-left
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('SCORE', 24, 30);
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 34px monospace';
  ctx.fillText(String(world.score).padStart(6, '0'), 24, 64);
  // --- combo meter under the score
  const mult = world.mult();
  if (world.combo > 1) {
    const frac = world.comboTimer / 240;
    ctx.fillStyle = 'rgba(255,201,77,0.25)';
    roundRect(ctx, 24, 74, 170, 10, 5); ctx.fill();
    ctx.fillStyle = COLORS.gold;
    roundRect(ctx, 24, 74, 170 * frac, 10, 5); ctx.fill();
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(`COMBO ${world.combo}  x${mult.toFixed(1)}`, 24, 106);
  }
  // --- wave, top-center
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('WAVE', W / 2, 30);
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(String(world.wave), W / 2, 62);
  // --- high score, top-right
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('HIGH SCORE', W - 24, 30);
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 24px monospace';
  ctx.fillText(String(Math.max(world.hi, world.score)).padStart(6, '0'), W - 24, 60);
  // --- lives, top-right corner under the high score (ship icons)
  ctx.fillStyle = COLORS.cyan;
  for (let i = 0; i < MAX_LIVES; i++) {
    const x = W - 34 - i * 30;
    const y = 108;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = i < world.lives ? 1 : 0.18;
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('LIVES', W - 24, 86);
  // --- wave banner
  if (world.wavePhase === 'banner' && world.state === 'play') {
    const a = world.waveTimer > 120 ? (150 - world.waveTimer) / 30 : world.waveTimer < 40 ? world.waveTimer / 40 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 24;
    ctx.fillText(`WAVE ${world.wave}`, W / 2, H / 2 - 40);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = COLORS.white;
    ctx.fillText('SALVAGE THE CORES — DON’T LET THEM FALL', W / 2, H / 2 - 4);
    ctx.restore();
  }
  // --- bomb charges, bottom-right
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('PULSE BOMB  [X]', W - 24, H - 44);
  for (let i = 0; i < 3; i++) {
    const x = W - 34 - i * 28;
    const y = H - 26;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2);
    if (i < world.bombCharges) {
      ctx.fillStyle = COLORS.cyan;
      ctx.fill();
      ctx.strokeStyle = '#eafcff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(143,163,200,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // bomb recharge progress (cores toward next charge)
  const prog = world.coresSinceBomb / 8;
  ctx.fillStyle = 'rgba(55,230,255,0.25)';
  roundRect(ctx, W - 124, H - 12, 100, 5, 2.5); ctx.fill();
  ctx.fillStyle = COLORS.cyan;
  roundRect(ctx, W - 124, H - 12, 100 * prog, 5, 2.5); ctx.fill();
  // --- active power-up timers, bottom-left
  const timers = [
    ['SPREAD', p.spread, 12 * 60, COLORS.cyan],
    ['RAPID', p.rapid, 10 * 60, COLORS.gold],
    ['MAGNET', p.magnet, 12 * 60, COLORS.magenta],
  ];
  let ty = H - 24;
  ctx.textAlign = 'left';
  for (const [label, left, total, color] of timers) {
    if (left > 0) {
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = color;
      ctx.fillText(label, 24, ty - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(ctx, 90, ty - 13, 110, 8, 4); ctx.fill();
      ctx.fillStyle = color;
      roundRect(ctx, 90, ty - 13, 110 * (left / total), 8, 4); ctx.fill();
      ty -= 22;
    }
  }
  if (p.shield) {
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = COLORS.green;
    ctx.fillText('SHIELD READY', 24, ty - 4);
  }
  ctx.restore();
}

export function drawTitle(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  // demo skiff + decorative drones drifting behind the title
  const t = world.time;
  const deco = (x, y, color, s, spin) => {
    ctx.save();
    ctx.translate(x + Math.sin(t * 0.01 + x) * 14, y + Math.cos(t * 0.013 + y) * 10);
    ctx.rotate(Math.sin(t * 0.008 + spin) * 0.3);
    ctx.scale(s, s);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 20 : 11;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };
  deco(180, 150, '#ff5d6c', 0.9, 1);
  deco(1120, 190, '#ff9a3d', 0.7, 2);
  deco(1020, 620, '#c77dff', 0.8, 3);
  deco(220, 600, '#ff4fd8', 0.6, 4);
  ctx.globalAlpha = 0.9;
  const demo = new Player();
  demo.x = W / 2 + Math.sin(t * 0.008) * 200;
  demo.y = H - 105 + Math.sin(t * 0.02) * 8;
  demo.tilt = Math.cos(t * 0.008) * 0.18;
  demo.draw(ctx, t);
  ctx.globalAlpha = 1;
  // title
  ctx.font = 'bold 84px monospace';
  ctx.fillStyle = COLORS.cyan;
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 32;
  ctx.fillText('STAR SALVAGE', W / 2, 218);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('— ROGUE DRONES · SALVAGE CORES · CHAIN THE COMBO —', W / 2, 258);
  // controls card
  ctx.fillStyle = 'rgba(7,11,29,0.72)';
  roundRect(ctx, W / 2 - 300, 300, 600, 150, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(55,230,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 17px monospace';
  const lines = [
    'MOVE   Arrow keys / WASD / Mouse',
    'FIRE   Auto-fire — just fly and aim',
    'BOMB   X or Right-click — clears the screen',
    'GOAL   Blast drones, catch falling cores,',
    '       keep the combo alive. 3 lives. Good hunting.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, 332 + i * 26));
  // high score + start prompt
  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`HIGH SCORE  ${String(world.hi).padStart(6, '0')}`, W / 2, 492);
  const blink = Math.floor(t / 30) % 2 === 0;
  if (blink) {
    ctx.font = 'bold 26px monospace';
    ctx.fillStyle = COLORS.white;
    ctx.shadowColor = COLORS.white;
    ctx.shadowBlur = 12;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', W / 2, 544);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

export function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,15,0.74)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px monospace';
  ctx.fillStyle = COLORS.red;
  ctx.shadowColor = COLORS.red;
  ctx.shadowBlur = 28;
  ctx.fillText('MISSION LOST', W / 2, 190);
  ctx.shadowBlur = 0;
  if (world.newBest) {
    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText('★ NEW HIGH SCORE ★', W / 2, 232);
  }
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('FINAL SCORE', W / 2, 292);
  ctx.font = 'bold 58px monospace';
  ctx.fillStyle = COLORS.white;
  ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 352);
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLORS.white;
  ctx.fillText(`WAVE REACHED   ${world.wave}`, W / 2, 404);
  ctx.fillText(`BEST COMBO   x${(1 + Math.min(world.bestCombo, 40) * 0.1).toFixed(1)}  (${world.bestCombo} chain)`, W / 2, 436);
  ctx.fillText(`CORES SALVAGED   ${world.coresCollected}    DRONES DOWN   ${world.kills}`, W / 2, 468);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`HIGH SCORE   ${String(world.hi).padStart(6, '0')}`, W / 2, 500);
  const blink = Math.floor(world.time / 30) % 2 === 0;
  if (blink) {
    ctx.font = 'bold 26px monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', W / 2, 566);
  }
  ctx.restore();
}
