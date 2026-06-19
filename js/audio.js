// LIBRETA — audio procedural (WebAudio, cero assets)
// Todo se sintetiza: rasgueo de lápiz, golpes, goma de borrar, musiquilla.

window.AU = {
  ctx: null, master: null, musicGain: null, sfxGain: null,
  muted: false, started: false,
  noiseBuf: null,
  scratchNode: null, scratchGain: null,
  rumbleNode: null, rumbleGain: null,
  musicTimer: null, musicStep: 0, musicNext: 0, bossMode: false,

  init() {
    if (this.started) return;
    this.started = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.6;
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    // buffer de ruido blanco reutilizable (2s)
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startMusic();
  },

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.6;
    return this.muted;
  },

  now() { return this.ctx ? this.ctx.currentTime : 0; },

  tone(opts) {
    if (!this.ctx) return;
    const t0 = this.now() + (opts.delay || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(opts.f0 || 440, t0);
    if (opts.f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t0 + (opts.dur || 0.2));
    const v = opts.vol || 0.2;
    const a = opts.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (opts.dur || 0.2));
    o.connect(g); g.connect(opts.dest || this.sfxGain);
    o.start(t0); o.stop(t0 + (opts.dur || 0.2) + 0.05);
  },

  noise(opts) {
    if (!this.ctx) return;
    const t0 = this.now() + (opts.delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = opts.rate || 1;
    const f = this.ctx.createBiquadFilter();
    f.type = opts.ftype || 'bandpass';
    f.frequency.setValueAtTime(opts.f0 || 1000, t0);
    if (opts.f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.f1), t0 + (opts.dur || 0.2));
    f.Q.value = opts.q || 1;
    const g = this.ctx.createGain();
    const v = opts.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (opts.dur || 0.2));
    src.connect(f); f.connect(g); g.connect(opts.dest || this.sfxGain);
    src.start(t0); src.stop(t0 + (opts.dur || 0.2) + 0.05);
  },

  // ——— SFX ———
  slash() {
    this.noise({ f0: 2600, f1: 500, dur: 0.13, vol: 0.25, q: 1.6 });
    this.tone({ type: 'triangle', f0: 700, f1: 220, dur: 0.09, vol: 0.06 });
  },
  hitEnemy() {
    this.tone({ type: 'square', f0: 320, f1: 110, dur: 0.08, vol: 0.16 });
    this.noise({ f0: 1400, f1: 700, dur: 0.06, vol: 0.14, q: 2 });
  },
  enemyDie() {
    this.tone({ type: 'square', f0: 460, f1: 60, dur: 0.22, vol: 0.18 });
    this.noise({ f0: 900, f1: 200, dur: 0.2, vol: 0.16 });
  },
  hurt() {
    this.tone({ type: 'sawtooth', f0: 200, f1: 55, dur: 0.3, vol: 0.26 });
    this.noise({ f0: 500, f1: 120, dur: 0.25, vol: 0.2, q: 0.8 });
  },
  dash() {
    this.noise({ f0: 600, f1: 3200, dur: 0.16, vol: 0.16, q: 1.2 });
  },
  pickup() {
    this.tone({ type: 'sine', f0: 880, f1: 1320, dur: 0.09, vol: 0.14 });
    this.tone({ type: 'sine', f0: 1320, f1: 1760, dur: 0.1, vol: 0.1, delay: 0.06 });
  },
  heal() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone({ type: 'sine', f0: f, dur: 0.18, vol: 0.12, delay: i * 0.07 }));
  },
  shoot() {
    this.tone({ type: 'triangle', f0: 950, f1: 420, dur: 0.07, vol: 0.1 });
  },
  pageFlip() {
    this.noise({ f0: 700, f1: 2600, dur: 0.32, vol: 0.3, q: 0.7, attack: 0.05 });
    this.noise({ f0: 3500, f1: 1200, dur: 0.14, vol: 0.16, delay: 0.18 });
  },
  pageLand() {
    this.noise({ f0: 420, f1: 120, dur: 0.13, vol: 0.2, ftype: 'lowpass' });
    this.tone({ type: 'sine', f0: 90, f1: 50, dur: 0.12, vol: 0.12 });
  },
  thump() {
    this.tone({ type: 'sine', f0: 120, f1: 40, dur: 0.25, vol: 0.4 });
    this.noise({ f0: 300, f1: 80, dur: 0.18, vol: 0.2, ftype: 'lowpass' });
  },
  pop() {
    this.tone({ type: 'sine', f0: 300, f1: 900, dur: 0.1, vol: 0.2 });
    this.noise({ f0: 2000, f1: 4000, dur: 0.05, vol: 0.1 });
  },
  card() {
    this.noise({ f0: 1800, f1: 3600, dur: 0.08, vol: 0.14 });
    this.tone({ type: 'sine', f0: 660, f1: 990, dur: 0.12, vol: 0.1, delay: 0.03 });
  },
  roundGo() {
    this.tone({ type: 'triangle', f0: 523, dur: 0.12, vol: 0.16 });
    this.tone({ type: 'triangle', f0: 784, dur: 0.2, vol: 0.16, delay: 0.12 });
  },
  bossRoar() {
    this.tone({ type: 'sawtooth', f0: 140, f1: 45, dur: 1.1, vol: 0.3 });
    this.tone({ type: 'sawtooth', f0: 142, f1: 48, dur: 1.1, vol: 0.2 });
    this.noise({ f0: 250, f1: 60, dur: 1.0, vol: 0.22, ftype: 'lowpass' });
  },
  eraseSwipe() {
    this.noise({ f0: 400, f1: 1600, dur: 0.4, vol: 0.3, q: 0.6, attack: 0.04 });
  },
  gameOver() {
    [392, 370, 311, 233].forEach((f, i) =>
      this.tone({ type: 'triangle', f0: f, dur: 0.4, vol: 0.18, delay: i * 0.3 }));
  },
  victory() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      this.tone({ type: 'triangle', f0: f, dur: 0.22, vol: 0.16, delay: i * 0.13 }));
  },

  // rasgueo de lápiz continuo (cinemática de dibujo)
  scratchStart() {
    if (!this.ctx || this.scratchNode) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 2800; f.Q.value = 1.4;
    const g = this.ctx.createGain(); g.gain.value = 0.0;
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start();
    this.scratchNode = src; this.scratchGain = g;
  },
  scratchSet(v) { // 0..1: intensidad según velocidad del lápiz
    if (this.scratchGain) this.scratchGain.gain.value = 0.10 * v * (0.7 + 0.3 * Math.random());
  },
  scratchStop() {
    if (this.scratchNode) { try { this.scratchNode.stop(); } catch (e) {} }
    this.scratchNode = null; this.scratchGain = null;
  },

  // frotado de goma continuo (game over)
  rubStart() {
    if (!this.ctx || this.rumbleNode) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = 0.6;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start();
    this.rumbleNode = src; this.rumbleGain = g;
  },
  rubSet(v) { if (this.rumbleGain) this.rumbleGain.gain.value = 0.28 * v; },
  rubStop() {
    if (this.rumbleNode) { try { this.rumbleNode.stop(); } catch (e) {} }
    this.rumbleNode = null; this.rumbleGain = null;
  },

  // ——— música: loop lo-fi sutil con tap de lápiz ———
  startMusic() {
    if (this.musicTimer) return;
    this.musicNext = this.now() + 0.1;
    this.musicStep = 0;
    this.musicTimer = setInterval(() => this.schedMusic(), 40);
  },
  schedMusic() {
    if (!this.ctx) return;
    const bpm = this.bossMode ? 124 : 88;
    const stepDur = 60 / bpm / 2; // corcheas
    while (this.musicNext < this.now() + 0.15) {
      this.playStep(this.musicStep, this.musicNext, stepDur);
      this.musicNext += stepDur;
      this.musicStep = (this.musicStep + 1) % 32;
    }
  },
  playStep(s, t, dur) {
    const delay = Math.max(0, t - this.now());
    const D = this.musicGain;
    // "kick" suave
    if (s % 8 === 0) this.tone({ type: 'sine', f0: 95, f1: 42, dur: 0.16, vol: 0.5, delay, dest: D });
    // tap de lápiz (hi-hat)
    if (s % 2 === 0) this.noise({ f0: 6000, f1: 7000, dur: 0.03, vol: s % 4 === 2 ? 0.25 : 0.12, delay, dest: D });
    // bajo
    const bassSeq = this.bossMode
      ? [110, 0, 0, 110, 0, 104, 0, 0, 87, 0, 0, 87, 0, 98, 0, 110]
      : [87, 0, 0, 0, 0, 0, 110, 0, 65, 0, 0, 0, 98, 0, 0, 0];
    const b = bassSeq[s % 16];
    if (b) this.tone({ type: 'triangle', f0: b, dur: dur * 1.8, vol: 0.5, delay, dest: D });
    // melodía pentatónica dispersa (kalimba-ish)
    const mel = this.bossMode
      ? [440, 0, 0, 523, 0, 0, 415, 0, 349, 0, 0, 0, 440, 0, 466, 0, 523, 0, 0, 0, 622, 0, 0, 523, 0, 0, 466, 0, 440, 0, 0, 0]
      : [523, 0, 0, 0, 0, 587, 0, 0, 659, 0, 0, 0, 0, 0, 0, 0, 784, 0, 0, 659, 0, 0, 0, 0, 587, 0, 0, 0, 0, 0, 523, 0];
    const m = mel[s];
    if (m) this.tone({ type: 'sine', f0: m, dur: 0.3, vol: 0.35, delay, dest: D });
  },
};
