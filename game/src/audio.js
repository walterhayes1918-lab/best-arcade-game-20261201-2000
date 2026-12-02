// STAR SALVAGE — tiny WebAudio synth. No audio files, everything is generated.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastShoot = 0;
  }

  ensure() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch (e) { /* audio unavailable — game stays silent */ }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  tone({ freq = 440, freq2 = 0, dur = 0.1, type = 'square', vol = 0.12, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(1, freq2), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.2, vol = 0.2, cutoff = 1200 }) {
    if (!this.ctx || this.muted) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start();
  }

  shoot() {
    const now = performance.now();
    if (now - this.lastShoot < 45) return;
    this.lastShoot = now;
    this.tone({ freq: 920, freq2: 240, dur: 0.07, type: 'square', vol: 0.045 });
  }
  enemyShoot() { this.tone({ freq: 300, freq2: 140, dur: 0.12, type: 'sawtooth', vol: 0.05 }); }
  explode(big = false) {
    this.noise({ dur: big ? 0.45 : 0.22, vol: big ? 0.28 : 0.16, cutoff: big ? 900 : 1600 });
    this.tone({ freq: 180, freq2: 38, dur: big ? 0.4 : 0.22, type: 'sine', vol: 0.2 });
  }
  hit() {
    this.noise({ dur: 0.3, vol: 0.25, cutoff: 700 });
    this.tone({ freq: 140, freq2: 30, dur: 0.35, type: 'sawtooth', vol: 0.22 });
  }
  core() { this.tone({ freq: 1320, freq2: 1760, dur: 0.08, type: 'sine', vol: 0.09 }); }
  power() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.12, type: 'triangle', vol: 0.12, delay: i * 0.06 }));
  }
  bomb() {
    this.noise({ dur: 0.6, vol: 0.3, cutoff: 500 });
    this.tone({ freq: 90, freq2: 24, dur: 0.6, type: 'sine', vol: 0.3 });
  }
  wave() {
    this.tone({ freq: 392, dur: 0.1, type: 'triangle', vol: 0.1 });
    this.tone({ freq: 587, dur: 0.16, type: 'triangle', vol: 0.1, delay: 0.09 });
  }
  gameover() {
    [392, 311, 233, 175].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.28, type: 'triangle', vol: 0.14, delay: i * 0.16 }));
  }
  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
