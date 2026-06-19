// LIBRETA — bucle principal, cinemáticas y rondas.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ——— escalado a ventana ———
function fit() {
  const k = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${W * k}px`;
  canvas.style.height = `${H * k}px`;
}
window.addEventListener('resize', fit);
fit();

// ——— input ———
const input = {
  keys: {}, mx: W / 2, my: H / 2, mdown: false,
  ax: 0, ay: 0, atk: false, dash: false,
};
function calcAxes() {
  const k = input.keys;
  input.ax = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0);
  input.ay = (k['KeyS'] || k['ArrowDown'] ? 1 : 0) - (k['KeyW'] || k['ArrowUp'] ? 1 : 0);
  input.atk = input.mdown || !!k['KeyX'] || !!k['KeyJ'];
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  AU.init(); AU.resume();
  if (e.repeat) { input.keys[e.code] = true; calcAxes(); return; }
  input.keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'KeyK') input.dash = true;
  if (e.code === 'KeyM') AU.toggleMute();
  if (e.code === 'Enter') onConfirm();
  if (e.code === 'Escape' && G.state === 'play') G.paused = !G.paused;
  if (e.code === 'KeyR' && (G.state === 'gameover' || G.state === 'victory' || G.paused)) restart();
  calcAxes();
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; calcAxes(); });

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  input.mx = (e.clientX - r.left) / r.width * W;
  input.my = (e.clientY - r.top) / r.height * H;
});
canvas.addEventListener('mousedown', (e) => {
  AU.init(); AU.resume();
  input.mdown = true; calcAxes();
  if (G.state === 'cover') onConfirm();
  else if (G.state === 'upgrade') clickUpgrade();
  else if (G.state === 'gameover' || G.state === 'victory') onConfirm();
});
window.addEventListener('mouseup', () => { input.mdown = false; calcAxes(); });

function onConfirm() {
  if (G.state === 'cover') {
    setState('opening');
    AU.pageFlip();
  } else if (G.state === 'opening') {
    if (G.stateT > 0.4) { setState('drawing'); }
  } else if (G.state === 'drawing') {
    if (G.stateT < DRAW_END - 0.3) {
      AU.scratchStop();
      G.stateT = DRAW_END - 0.3;
    }
  } else if (G.state === 'gameover' && G.stateT > 3.2) {
    restart();
  } else if (G.state === 'victory' && G.stateT > 4) {
    restart(true);
  }
}

function setState(s) {
  G.state = s;
  G.stateT = 0;
}

function restart(toCover = false) {
  AU.rubStop(); AU.scratchStop();
  AU.bossMode = false;
  G.round = 0; G.score = 0; G.kills = 0;
  G.enemies = []; G.bullets = []; G.drops = []; G.parts = []; G.fx = [];
  G.eraseMarks = []; G.crayonTrails = [];
  G.spawnQueue = [];
  G.boss = null; G.announce = null; G.paused = false;
  G.player = null;
  drawStrokes = null;
  G.victoryCrown = null; G.gameOverFade = 0;
  if (toCover) setState('cover');
  else setState('drawing'); // la mano te vuelve a dibujar
}

// ——— rondas ———
const ROUNDS = [
  { g: 4 },
  { g: 6, c: 1 },
  { g: 5, c: 3 },
  { g: 3, cl: 4 },
  { g: 5, cl: 3, ch: 2 },
  { t: 2, g: 5, c: 2 },
  { cl: 6, ch: 3, c: 3 },
  { big: 1, g: 6 },
  { t: 3, cl: 4, ch: 4, c: 3, g: 4 },
  { boss: 1 },
];
const FACTORY = {
  g: (x, y) => new Garabato(x, y),
  c: (x, y) => new Crayon(x, y),
  cl: (x, y) => new Clip(x, y),
  ch: (x, y) => new Chincheta(x, y),
  t: (x, y) => new Tijeras(x, y),
  big: (x, y) => new Garabato(x, y, true),
};

function startRound(n) {
  G.round = n;
  G.spawnQueue = [];
  const def = ROUNDS[n - 1];
  if (def.boss) {
    G.announce = { txt: '¡ÚLTIMA PÁGINA!', sub: 'la goma quiere borrarte', t: 0, dur: 2.2 };
    AU.bossRoar();
    AU.bossMode = true;
    G.boss = new Goma();
    shake(10);
    return;
  }
  for (const k in def) for (let i = 0; i < def[k]; i++) G.spawnQueue.push(k);
  // baraja
  for (let i = G.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [G.spawnQueue[i], G.spawnQueue[j]] = [G.spawnQueue[j], G.spawnQueue[i]];
  }
  G.spawnT = 0.4;
  G.announce = { txt: `RONDA ${n}`, sub: n === 1 ? 'muévete: WASD · ataca: clic · dash: espacio' : '', t: 0, dur: 1.6 };
  AU.roundGo();
}

function spawnEdgePos() {
  const side = Math.floor(Math.random() * 4);
  const mx = PLAY_L + 40 + Math.random() * (PLAY_R - PLAY_L - 80);
  const my = PLAY_T + 40 + Math.random() * (PLAY_B - PLAY_T - 80);
  if (side === 0) return { x: mx, y: PLAY_T + 20 };
  if (side === 1) return { x: mx, y: PLAY_B - 20 };
  if (side === 2) return { x: PLAY_L + 20, y: my };
  return { x: PLAY_R - 20, y: my };
}

function updateSpawns(dt) {
  if (!G.spawnQueue.length) return;
  G.spawnT -= dt;
  const alive = G.enemies.filter(e => !e.dead).length;
  if (G.spawnT <= 0 && alive < 11) {
    G.spawnT = 0.42;
    const k = G.spawnQueue.shift();
    const pos = spawnEdgePos();
    // que no aparezcan encima del jugador
    if (G.player && dist2(pos, G.player) < 120 ** 2) {
      pos.x = G.player.x > (PLAY_L + PLAY_R) / 2 ? PLAY_L + 30 : PLAY_R - 30;
    }
    const e = FACTORY[k](pos.x, pos.y);
    G.enemies.push(e);
    puff(pos.x, pos.y, 5, { sp: 70, r: 2.5, life: 0.4 });
  }
}

// ——— mejoras ———
const UPGRADES = [
  { id: 'punta', name: 'Punta afilada', desc: '+25% de daño', icon: 'pencil',
    apply: (s) => s.dmg *= 1.25 },
  { id: 'rapido', name: 'Trazo rápido', desc: 'atacas un 20% más rápido', icon: 'bolt',
    apply: (s) => s.atkCd *= 0.8 },
  { id: 'zapas', name: 'Pies de tinta', desc: '+18% de velocidad', icon: 'shoe',
    apply: (s) => s.spd *= 1.18 },
  { id: 'arco', name: 'Doble subrayado', desc: 'golpe más amplio y largo', icon: 'arc',
    apply: (s) => { s.range *= 1.22; s.arcMul *= 1.15; } },
  { id: 'virutas', name: 'Virutas afiladas', desc: 'cada golpe lanza un proyectil', icon: 'shard',
    once: true, apply: (s) => s.projectile = true },
  { id: 'dash', name: 'Dash con filo', desc: 'el dash hace daño y recarga antes', icon: 'dash',
    once: true, apply: (s) => { s.dashDmg = true; } },
  { id: 'pagina', name: 'Página gruesa', desc: '+1 corazón y te cura', icon: 'heart',
    apply: (s, p) => { p.maxHp++; p.hp = Math.min(p.maxHp, p.hp + 2); } },
  { id: 'iman', name: 'Imán de oficina', desc: 'atrae la tinta desde lejos', icon: 'magnet',
    apply: (s) => s.magnet *= 2.1 },
  { id: 'saca', name: 'Sacapuntas', desc: '+15% de golpes críticos', icon: 'crit',
    apply: (s) => s.crit += 0.15 },
  { id: 'subra', name: 'Subrayador', desc: 'dejas una estela que quema', icon: 'marker',
    once: true, apply: (s) => s.trail = true },
  { id: 'fresca', name: 'Tinta fresca', desc: 'a veces robas vida al golpear', icon: 'drop',
    once: true, apply: (s) => s.vampire = true },
];
const taken = new Set();

function rollUpgrades() {
  const pool = UPGRADES.filter(u => !(u.once && taken.has(u.id)));
  const picks = [];
  while (picks.length < 3 && pool.length) {
    const i = Math.floor(Math.random() * pool.length);
    picks.push(pool.splice(i, 1)[0]);
  }
  G.upgradeChoices = picks;
  G.upgradeHover = -1;
}

function cardRect(i) {
  const cw = 240, chh = 300;
  const cx = W / 2 + (i - 1) * 290;
  return { x: cx - cw / 2, y: H / 2 - chh / 2 + 20, w: cw, h: chh };
}

function clickUpgrade() {
  for (let i = 0; i < G.upgradeChoices.length; i++) {
    const r = cardRect(i);
    if (input.mx > r.x && input.mx < r.x + r.w && input.my > r.y && input.my < r.y + r.h) {
      pickUpgrade(i);
      return;
    }
  }
}
function pickUpgrade(i) {
  const u = G.upgradeChoices[i];
  if (!u) return;
  u.apply(G.player.stats, G.player);
  taken.add(u.id);
  AU.card();
  floatText(G.player.x, G.player.y - 70, u.name, INK, 28);
  setState('play');
  startRound(G.round + 1);
}

// ——— bucle principal ———
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(1 / 30, (now - lastT) / 1000);
  lastT = now;
  BOIL = Math.floor(now / 120);
  G.t += dt;

  if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.08; }
  if (!G.paused) {
    G.stateT += dt;
    update(dt);
  }
  render();
}

function update(dt) {
  if (G.announce) {
    G.announce.t += dt;
    if (G.announce.t > G.announce.dur) G.announce = null;
  }
  G.shake = Math.max(0, G.shake - dt * 40);
  if (G.flash > 0) G.flash -= dt;

  switch (G.state) {
    case 'cover': break;
    case 'opening': {
      const T = G.stateT;
      const cross = (m) => T > m && T - dt <= m;
      if (cross(0.55) || cross(1.95)) AU.pageFlip();
      if (cross(1.78) || cross(2.88)) AU.pageLand();
      if (T > 4.0) setState('drawing');
      break;
    }
    case 'drawing': updateDrawing(dt); break;
    case 'play': updatePlay(dt); break;
    case 'upgrade':
      G.upgradeHover = -1;
      for (let i = 0; i < G.upgradeChoices.length; i++) {
        const r = cardRect(i);
        if (input.mx > r.x && input.mx < r.x + r.w && input.my > r.y && input.my < r.y + r.h) G.upgradeHover = i;
      }
      if (input.keys['Digit1']) pickUpgrade(0);
      if (input.keys['Digit2']) pickUpgrade(1);
      if (input.keys['Digit3']) pickUpgrade(2);
      updateParts(dt);
      break;
    case 'gameover': updateGameOver(dt); break;
    case 'victory': updateVictory(dt); break;
  }
}

// ——— cinemática: la mano te dibuja ———
const NEUTRAL_POSE = { bounce: 0, blink: 0, legT: 0, flip: 1, dir: 'down', armA: -0.5, pencilA: -1.0 };
let drawStrokes = null, drawTotalLen = 0;
const DRAW_T0 = 0.6;     // la mano llega
const DRAW_T1 = 3.3;     // termina de dibujar
const ALIVE_T = 3.8;     // el doodle cobra vida
const DRAW_END = 5.4;    // empieza la ronda

function initDrawing() {
  G.player = new Player();
  drawStrokes = playerStrokes(NEUTRAL_POSE);
  drawTotalLen = drawStrokes.reduce((a, s) => a + strokeLen(s), 0);
}

function updateDrawing(dt) {
  if (!drawStrokes || !G.player || G.stateT <= dt * 1.5) initDrawing();
  const t = G.stateT;
  if (t > DRAW_T0 && t < DRAW_T1) {
    AU.scratchStart();
    AU.scratchSet(0.8 + Math.random() * 0.2);
  } else {
    AU.scratchSet(0);
    if (t > DRAW_T1) AU.scratchStop();
  }
  if (t > ALIVE_T - 0.05 && t - dt <= ALIVE_T - 0.05) { AU.pop(); puffStars(); }
  updateParts(dt);
  if (t >= DRAW_END) {
    setState('play');
    startRound(1);
  }
}

function puffStars() {
  const p = G.player;
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2;
    G.parts.push({
      x: p.x + Math.cos(a) * 30, y: p.y - 20 + Math.sin(a) * 30,
      vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 40,
      t: 0, life: 0.7, r: 5, color: '#e8b54a', kind: 'spark',
      rot: Math.random() * 3, vr: 4,
    });
  }
}

// progreso del dibujo 0..1 con easing suave por tramos
function drawProgress() {
  const t = G.stateT;
  if (t < DRAW_T0) return 0;
  if (t > DRAW_T1) return 1;
  return (t - DRAW_T0) / (DRAW_T1 - DRAW_T0);
}

function renderDrawingScene() {
  drawPaper(ctx, G.eraseMarks);
  const p = G.player;
  if (!p) return;
  const t = G.stateT;
  const prog = drawProgress();
  const target = drawTotalLen * prog;

  // posición de la punta del lápiz
  let tip = { x: p.x, y: p.y - 40 };
  if (t >= ALIVE_T) {
    // doodle vivo: bota
    const ht = (t - ALIVE_T) / (DRAW_END - 0.8 - ALIVE_T);
    const hop = Math.abs(Math.sin(ht * Math.PI * 3)) * 14 * (1 - ht * 0.5);
    const pose = Object.assign({}, NEUTRAL_POSE, {
      bounce: hop,
      blink: (t - ALIVE_T < 0.25 || (t - ALIVE_T > 0.7 && t - ALIVE_T < 0.85)) ? 1 : 0,
    });
    hatchShadow(ctx, p.x, p.y + 3, 16, 5);
    drawPlayerArt(ctx, p.x, p.y, pose);
  } else {
    // revelado trazo a trazo
    ctx.save();
    ctx.translate(p.x, p.y);
    let acc = 0;
    for (const s of drawStrokes) {
      const L = strokeLen(s);
      if (acc + L <= target) {
        drawStroke(ctx, s, 1, 3);
      } else if (acc < target) {
        const frac = (target - acc) / L;
        drawStroke(ctx, s, frac, 3);
        const pt = strokePoint(s, L * frac);
        tip = { x: p.x + pt.x, y: p.y + pt.y };
      }
      acc += L;
    }
    ctx.restore();
    if (prog >= 1) tip = { x: p.x + 30, y: p.y - 50 };
    // motitas de grafito en la punta
    if (prog > 0 && prog < 1 && Math.random() < 0.5) {
      G.parts.push({
        x: tip.x, y: tip.y, vx: (Math.random() - 0.5) * 40, vy: 20 + Math.random() * 30,
        t: 0, life: 0.4, r: 1.4, color: 'rgba(43,43,58,0.6)', kind: 'dot', rot: 0, vr: 0, grav: 60,
      });
    }
  }

  drawParts(ctx);

  // la mano
  let hx, hy, visible = true;
  if (t < DRAW_T0) {
    const k = easeOut(t / DRAW_T0);
    hx = W + 200 + (tip.x - (W + 200)) * k;
    hy = H + 200 + (tip.y - (H + 200)) * k;
  } else if (t < DRAW_T1) {
    const j = jit(1, 1.5, 9);
    hx = tip.x + j.x; hy = tip.y + j.y;
  } else if (t < ALIVE_T) {
    const k = easeOut(Math.min(1, (t - DRAW_T1) / 0.4));
    hx = tip.x + 60 * k; hy = tip.y - 30 * k;
  } else {
    const k = easeIn(Math.min(1, (t - ALIVE_T) / 0.9));
    hx = tip.x + 60 + (W + 260 - tip.x) * k;
    hy = tip.y - 30 + (H + 260 - tip.y) * k;
    if (k >= 1) visible = false;
  }
  if (visible) {
    const bob = (t > DRAW_T0 && t < DRAW_T1) ? Math.sin(t * 10) * 0.022 : 0;
    drawHand(ctx, hx, hy, 1.15, 'pencil', { rot: bob });
  }

  // texto guía
  if (t < DRAW_T0) hand(ctx, '...', W / 2, 90, 40, { alpha: 0.4 });
  hand(ctx, 'ENTER para saltar', W - 130, H - 26, 22, { alpha: 0.45, align: 'center' });
}

function easeOut(k) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3); }
function easeIn(k) { return Math.pow(Math.min(1, Math.max(0, k)), 3); }
function easeInOut(k) { k = Math.min(1, Math.max(0, k)); return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }

// ——— PLAY ———
function updatePlay(dt) {
  const p = G.player;
  p.update(dt, input);
  input.dash = false;

  for (const e of G.enemies) e.update(dt, p);
  G.enemies = G.enemies.filter(e => !e.dead);

  if (G.boss) {
    G.boss.update(dt, p);
    if (G.boss.state === 'dying') {
      G.boss.st += 0; // (st ya avanza en update)
      // se desmorona
      if (Math.random() < 0.4)
        puff(G.boss.x + (Math.random() - 0.5) * 90, G.boss.y + (Math.random() - 0.5) * 50, 3,
          { sp: 120, r: 4, kind: 'shaving', color: '#f2bfca', life: 0.9 });
      shake(3);
      if (G.boss.st > 2.2) {
        puff(G.boss.x, G.boss.y, 30, { sp: 260, r: 5, kind: 'shaving', color: '#f2bfca', life: 1.2 });
        puff(G.boss.x, G.boss.y, 20, { sp: 200, r: 3 });
        AU.enemyDie(); AU.victory();
        AU.bossMode = false;
        G.score += 1000;
        for (const e of G.enemies) { e.dead = true; puff(e.x, e.y, 6, { sp: 100, r: 2.5 }); }
        G.enemies = [];
        G.boss = null;
        G.victoryCrown = { progress: 0 };
        setState('victory');
        return;
      }
    }
  }

  updateSpawns(dt);
  updateBullets(dt, p);
  updateDrops(dt, p);
  updateTrails(dt);
  updateParts(dt);

  if (p.dead) {
    AU.gameOver();
    G.best = Math.max(G.best, G.score);
    try { localStorage.setItem('libreta_best', G.best); } catch (e) {}
    setState('gameover');
    return;
  }

  // ¿ronda superada?
  if (!G.boss && !G.spawnQueue.length && !G.enemies.length && !G.announce) {
    if (G.round >= ROUNDS.length) return;
    G.score += 50 + G.round * 25;
    AU.roundGo();
    rollUpgrades();
    setState('upgrade');
  }
}

// ——— GAME OVER: la mano te borra ———
function updateGameOver(dt) {
  const t = G.stateT;
  const p = G.player;
  if (t > 0.7 && t < 2.3) {
    AU.rubStart();
    AU.rubSet(0.7 + Math.random() * 0.3);
    G.gameOverFade = Math.min(1, (t - 0.7) / 1.4);
    if (Math.random() < 0.6) {
      G.parts.push({
        x: p.x + (Math.random() - 0.5) * 50, y: p.y - 10 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 60, vy: 30 + Math.random() * 40,
        t: 0, life: 0.7, r: 3, color: '#e8c4cc', kind: 'shaving', rot: 0, vr: 5, grav: 100,
      });
    }
    shake(1.5);
  } else {
    AU.rubSet(0);
    if (t > 2.3) AU.rubStop();
  }
  updateParts(dt);
}

function renderGameOver() {
  renderWorld(true);
  const t = G.stateT;
  const p = G.player;

  // borrón blanco creciendo sobre el jugador
  if (G.gameOverFade > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, G.gameOverFade * 1.3);
    ctx.fillStyle = '#fffef9';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 16, 50 * G.gameOverFade + 10, 36 * G.gameOverFade + 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // la mano con la goma
  if (t > 0.1 && t < 2.9) {
    let hx, hy;
    if (t < 0.7) {
      const k = easeOut((t - 0.1) / 0.6);
      hx = W + 260 + (p.x - (W + 260)) * k;
      hy = H + 260 + (p.y - 30 - (H + 260)) * k;
    } else if (t < 2.3) {
      hx = p.x + Math.sin((t - 0.7) * 13) * 42;
      hy = p.y - 30 + Math.cos((t - 0.7) * 9) * 10;
    } else {
      const k = easeIn((t - 2.3) / 0.6);
      hx = p.x + (W + 260 - p.x) * k;
      hy = p.y - 30 + (H + 260 - p.y) * k;
    }
    drawHand(ctx, hx, hy, 1.25, 'eraser');
  }

  drawParts(ctx);

  if (t > 3.0) {
    const a = Math.min(1, (t - 3.0) / 0.6);
    ctx.save();
    ctx.globalAlpha = a * 0.55;
    ctx.fillStyle = '#fdfaef';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    hand(ctx, 'TE HAN BORRADO', W / 2, H / 2 - 90, 92, { alpha: a, color: '#b8454f' });
    scrawlUnderline(ctx, W / 2, H / 2 - 38, 460, 4);
    hand(ctx, `llegaste a la ronda ${G.round} · ${G.kills} monstruos tachados`, W / 2, H / 2 + 16, 34, { alpha: a });
    hand(ctx, `puntos: ${G.score}   ·   récord: ${G.best}`, W / 2, H / 2 + 62, 34, { alpha: a });
    if (t > 3.6) hand(ctx, 'pulsa ENTER y la mano te dibujará otra vez', W / 2, H / 2 + 140, 30, { alpha: a * (0.6 + 0.4 * Math.sin(G.t * 4)) });
  }
}

// ——— VICTORIA: la mano te corona ———
function updateVictory(dt) {
  const t = G.stateT;
  if (t > 0.8 && t < 2.0 && G.victoryCrown) {
    G.victoryCrown.progress = Math.min(1, (t - 0.8) / 1.1);
    AU.scratchStart();
    AU.scratchSet(0.6);
  } else {
    AU.scratchSet(0);
    if (t > 2.0) AU.scratchStop();
  }
  if (t > 2.0 && t - dt <= 2.0) { AU.victory(); confetti(); }
  updateParts(dt);
}

function confetti() {
  for (let i = 0; i < 40; i++) {
    G.parts.push({
      x: Math.random() * W, y: -20 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 120,
      t: 0, life: 2.5 + Math.random(), r: 5,
      color: ['#e2574c', '#3f8fce', '#52a877', '#e8b54a', '#9b59b6'][i % 5],
      kind: 'paper', rot: Math.random() * 3, vr: (Math.random() - 0.5) * 10, grav: 30,
    });
  }
}

function crownStrokes(px, py) {
  const y = py - 64;
  return [
    { w: 3, pts: [
      { x: px - 16, y: y + 8 }, { x: px - 16, y: y - 6 }, { x: px - 8, y: y + 1 },
      { x: px, y: y - 10 }, { x: px + 8, y: y + 1 }, { x: px + 16, y: y - 6 },
      { x: px + 16, y: y + 8 }, { x: px - 16, y: y + 8 },
    ] },
  ];
}

function renderVictory() {
  drawPaper(ctx, G.eraseMarks);
  drawTrails(ctx);
  drawParts(ctx);
  const p = G.player;
  const t = G.stateT;
  // doodle saltando feliz
  const hop = Math.abs(Math.sin(G.t * 5)) * 12;
  hatchShadow(ctx, p.x, p.y + 3, 16, 5);
  drawPlayerArt(ctx, p.x, p.y, Object.assign({}, NEUTRAL_POSE, { bounce: hop, blink: Math.sin(G.t * 5) > 0.9 ? 1 : 0 }));

  // corona dibujada por la mano
  if (G.victoryCrown && G.victoryCrown.progress > 0) {
    const strokes = crownStrokes(p.x, p.y - hop);
    ctx.save();
    ctx.strokeStyle = '#c99a2e';
    let tip = null;
    for (const s of strokes) {
      ctx.lineWidth = s.w;
      const L = strokeLen(s);
      const frac = G.victoryCrown.progress;
      ctx.strokeStyle = '#c99a2e';
      drawStroke2(ctx, s, frac);
      if (frac < 1) tip = strokePoint(s, L * frac);
    }
    ctx.restore();
    // mano dibujando la corona
    if (t > 0.3 && t < 2.5) {
      let hx, hy;
      const tx = tip ? tip.x : p.x + 20, ty = tip ? tip.y : p.y - 70;
      if (t < 0.8) {
        const k = easeOut((t - 0.3) / 0.5);
        hx = W + 260 + (tx - (W + 260)) * k; hy = H + 260 + (ty - (H + 260)) * k;
      } else if (t < 2.0) { hx = tx; hy = ty; }
      else {
        const k = easeIn((t - 2.0) / 0.5);
        hx = tx + (W + 260 - tx) * k; hy = ty + (H + 260 - ty) * k;
      }
      drawHand(ctx, hx, hy, 1.1, 'pencil');
    }
  }

  if (t > 2.2) {
    const a = Math.min(1, (t - 2.2) / 0.6);
    hand(ctx, '¡PÁGINA COMPLETADA!', W / 2, 170, 86, { alpha: a });
    scrawlUnderline(ctx, W / 2, 220, 560, 11);
    hand(ctx, 'la goma ha sido tachada de la lista', W / 2, 270, 34, { alpha: a });
    hand(ctx, `puntos: ${G.score}   ·   monstruos: ${G.kills}   ·   récord: ${Math.max(G.best, G.score)}`, W / 2, H - 170, 34, { alpha: a });
    if (t > 3) hand(ctx, 'ENTER para cerrar la libreta', W / 2, H - 110, 30, { alpha: a * (0.6 + 0.4 * Math.sin(G.t * 4)) });
    G.best = Math.max(G.best, G.score);
    try { localStorage.setItem('libreta_best', G.best); } catch (e) {}
  }
}

// versión con color custom (corona)
function drawStroke2(ctx, s, frac) {
  const total = strokeLen(s);
  const target = total * frac;
  const out = [s.pts[0]];
  let acc = 0;
  for (let i = 0; i < s.pts.length - 1; i++) {
    const seg = Math.hypot(s.pts[i + 1].x - s.pts[i].x, s.pts[i + 1].y - s.pts[i].y);
    if (acc + seg >= target) {
      const t = (target - acc) / seg;
      out.push({
        x: s.pts[i].x + (s.pts[i + 1].x - s.pts[i].x) * t,
        y: s.pts[i].y + (s.pts[i + 1].y - s.pts[i].y) * t,
      });
      break;
    }
    out.push(s.pts[i + 1]);
    acc += seg;
  }
  if (out.length > 1) wline(ctx, out, { amp: 1.2, seed: 5 });
}

// ——— render ———
function render() {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  switch (G.state) {
    case 'cover': renderCover(); break;
    case 'opening': renderOpening(); break;
    case 'drawing': renderDrawingScene(); break;
    case 'play': renderWorld(); renderHUD(); break;
    case 'upgrade': renderWorld(); renderUpgrade(); break;
    case 'gameover': renderGameOver(); break;
    case 'victory': renderVictory(); break;
  }
  if (G.announce) renderAnnounce();
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(200,60,60,${G.flash * 0.8})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  if (G.paused) {
    ctx.fillStyle = 'rgba(253,250,239,0.75)';
    ctx.fillRect(0, 0, W, H);
    hand(ctx, 'PAUSA', W / 2, H / 2 - 40, 90);
    scrawlUnderline(ctx, W / 2, H / 2 + 8, 260, 3);
    hand(ctx, 'ESC para seguir · R para reiniciar · M silenciar', W / 2, H / 2 + 70, 32);
  }
  if (AU.muted) hand(ctx, '🔇', W - 30, 30, 26, { alpha: 0.6 });
  ctx.restore();
}

function renderWorld(frozen = false) {
  drawPaper(ctx, G.eraseMarks);
  drawTrails(ctx);
  drawPlayerTrailMarks(ctx, G.player);
  drawDrops(ctx);
  for (const e of G.enemies) e.draw(ctx);
  if (G.boss) G.boss.draw(ctx);
  if (G.player && !(G.state === 'gameover' && G.gameOverFade >= 1)) {
    if (G.state === 'gameover') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - G.gameOverFade * 1.15);
      G.player.dead = false;
      G.player.draw(ctx);
      G.player.dead = true;
      ctx.restore();
    } else {
      G.player.draw(ctx);
    }
  }
  drawBullets(ctx);
  if (!frozen) drawParts(ctx);
}

function renderHUD() {
  const p = G.player;
  // mira del ratón: circulito garabateado
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  wcircle(ctx, input.mx, input.my, 10, { segs: 10, seed: 8, amp: 1.6 });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(input.mx, input.my, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // corazones
  for (let i = 0; i < p.maxHp; i++) {
    const x = 150 + i * 34, y = 30;
    doodleHeart(ctx, x, y - 6, 11, i < p.hp ? '#e36571' : 'rgba(0,0,0,0)');
  }
  // ronda
  hand(ctx, `RONDA ${G.round}`, W / 2, 30, 40);
  // puntos
  hand(ctx, `✶ ${G.score}`, W - 110, 30, 36, { align: 'center' });
  // barra de la jefa
  if (G.boss && G.boss.hittable && !G.boss.dead) {
    const bw = 420, bx = W / 2 - bw / 2, by = H - 44;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    wline(ctx, [
      { x: bx, y: by }, { x: bx + bw, y: by },
      { x: bx + bw, y: by + 18 }, { x: bx, y: by + 18 },
    ], { close: true, amp: 1.5, seed: 2 });
    const k = G.boss.hp / G.boss.maxHp;
    ctx.fillStyle = G.boss.angry ? '#c95a6a' : '#7d9ec9';
    ctx.fillRect(bx + 3, by + 3, (bw - 6) * k, 12);
    ctx.restore();
    hand(ctx, 'LA GOMA', W / 2, by - 16, 26);
  }
  // aviso de enemigos restantes
  const left = G.enemies.length + G.spawnQueue.length;
  if (!G.boss && left > 0) hand(ctx, `quedan ${left}`, W / 2, 64, 24, { alpha: 0.5 });
}

function renderAnnounce() {
  const a = G.announce;
  const k = a.t / a.dur;
  const alpha = k < 0.12 ? k / 0.12 : k > 0.8 ? (1 - k) / 0.2 : 1;
  const pop = 1 + (k < 0.12 ? (1 - k / 0.12) * 0.25 : 0);
  ctx.save();
  ctx.translate(W / 2, H / 2 - 110);
  ctx.scale(pop, pop);
  hand(ctx, a.txt, 0, 0, 88, { alpha });
  ctx.globalAlpha = alpha;
  scrawlUnderline(ctx, 0, 46, Math.min(640, a.txt.length * 38), 8);
  ctx.restore();
  if (a.sub) hand(ctx, a.sub, W / 2, H / 2 - 30, 32, { alpha: alpha * 0.85 });
}

function renderUpgrade() {
  ctx.fillStyle = 'rgba(253,250,239,0.7)';
  ctx.fillRect(0, 0, W, H);
  hand(ctx, `¡Ronda ${G.round} superada!`, W / 2, 120, 64);
  scrawlUnderline(ctx, W / 2, 158, 440, 6);
  hand(ctx, 'elige una mejora (clic o 1/2/3)', W / 2, 200, 32, { alpha: 0.7 });

  const colors = ['#fff7c2', '#ffd9e0', '#d3ecff'];
  for (let i = 0; i < G.upgradeChoices.length; i++) {
    const u = G.upgradeChoices[i];
    const r = cardRect(i);
    const hov = G.upgradeHover === i;
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.rotate((i - 1) * 0.04 + (hov ? 0 : 0.01));
    const s = hov ? 1.07 : 1;
    ctx.scale(s, s);
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(-r.w / 2 + 6, -r.h / 2 + 10, r.w, r.h);
    // tarjeta
    ctx.fillStyle = colors[i % 3];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
    wline(ctx, [
      { x: -r.w / 2, y: -r.h / 2 }, { x: r.w / 2, y: -r.h / 2 },
      { x: r.w / 2, y: r.h / 2 }, { x: -r.w / 2, y: r.h / 2 },
    ], { close: true, amp: 1.8, seed: i * 3 });
    // celo arriba
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.save();
    ctx.rotate(0.06);
    ctx.fillRect(-34, -r.h / 2 - 12, 68, 24);
    ctx.restore();
    // icono
    drawUpgradeIcon(ctx, u.icon, 0, -r.h / 2 + 84);
    hand(ctx, u.name, 0, 26, 38, { still: true });
    // descripción en dos líneas si hace falta
    wrapHand(ctx, u.desc, 0, 72, 26, r.w - 36);
    hand(ctx, `${i + 1}`, -r.w / 2 + 24, r.h / 2 - 24, 28, { alpha: 0.45 });
    ctx.restore();
  }
}

function wrapHand(ctx, txt, x, y, size, maxW) {
  ctx.save();
  ctx.font = `500 ${size}px Caveat, "Patrick Hand", cursive`;
  const words = txt.split(' ');
  let line = '', lines = [];
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  ctx.restore();
  lines.forEach((l, i) => hand(ctx, l, x, y + i * (size + 4), size, { still: true }));
}

function drawUpgradeIcon(ctx, icon, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  switch (icon) {
    case 'pencil':
      ctx.save();
      ctx.rotate(-0.6);
      ctx.fillStyle = '#f6c945';
      ctx.fillRect(-8, -28, 16, 42);
      ctx.strokeRect(-8, -28, 16, 42);
      ctx.fillStyle = '#eccf9e';
      ctx.beginPath(); ctx.moveTo(-8, 14); ctx.lineTo(8, 14); ctx.lineTo(0, 32); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.moveTo(-3, 25); ctx.lineTo(3, 25); ctx.lineTo(0, 32); ctx.closePath(); ctx.fill();
      ctx.restore();
      break;
    case 'bolt':
      ctx.fillStyle = '#e8b54a';
      ctx.beginPath();
      ctx.moveTo(6, -30); ctx.lineTo(-12, 4); ctx.lineTo(-2, 4);
      ctx.lineTo(-6, 30); ctx.lineTo(12, -6); ctx.lineTo(2, -6);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      break;
    case 'shoe':
      wline(ctx, [
        { x: -22, y: -10 }, { x: -22, y: 10 }, { x: 24, y: 10 },
        { x: 24, y: 2 }, { x: 4, y: -4 }, { x: -2, y: -16 }, { x: -22, y: -10 },
      ], { amp: 1.5, seed: 3 });
      ctx.beginPath();
      ctx.moveTo(-26, 16); ctx.lineTo(-14, 16);
      ctx.moveTo(-10, 18); ctx.lineTo(2, 18);
      ctx.stroke();
      break;
    case 'arc':
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 4, 26, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 4, 17, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
      break;
    case 'shard':
      ctx.fillStyle = INK;
      for (const [dx, dy, a] of [[-14, 4, 0.4], [4, -8, -0.2], [14, 10, 0.9]]) {
        ctx.save(); ctx.translate(dx, dy); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-8, 5); ctx.lineTo(-8, -5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      break;
    case 'dash':
      ctx.beginPath();
      ctx.moveTo(-26, -10); ctx.lineTo(2, -10);
      ctx.moveTo(-20, 0); ctx.lineTo(8, 0);
      ctx.moveTo(-26, 10); ctx.lineTo(2, 10);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(8, -10); ctx.lineTo(12, 0); ctx.lineTo(8, 10); ctx.closePath(); ctx.fill();
      break;
    case 'heart':
      doodleHeart(ctx, 0, -10, 22, '#e36571');
      break;
    case 'magnet':
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#d95555';
      ctx.beginPath(); ctx.arc(0, -4, 16, Math.PI, 0, false); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -4, 20.5, Math.PI, 0); ctx.arc(0, -4, 11.5, 0, Math.PI, true); ctx.stroke();
      ctx.fillStyle = '#c6cbd4';
      ctx.fillRect(-21, -6, 9, 14); ctx.fillRect(12, -6, 9, 14);
      ctx.strokeRect(-21, -6, 9, 14); ctx.strokeRect(12, -6, 9, 14);
      break;
    case 'crit':
      doodleStar(ctx, 0, -2, 26, 8);
      doodleStar(ctx, 22, -20, 10, 9);
      break;
    case 'marker':
      ctx.fillStyle = '#ffe261';
      ctx.fillRect(-28, 8, 56, 14);
      ctx.save();
      ctx.rotate(0.5);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(-8, -34, 16, 36);
      ctx.strokeRect(-8, -34, 16, 36);
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(8, 2); ctx.lineTo(4, 14); ctx.lineTo(-4, 14); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
      break;
    case 'drop':
      ctx.fillStyle = '#3b4a8f';
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.bezierCurveTo(16, -6, 18, 6, 0, 18);
      ctx.bezierCurveTo(-18, 6, -16, -6, 0, -26);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(-5, 0, 4, 0, Math.PI * 2); ctx.fill();
      break;
  }
  ctx.restore();
}

// ——— PORTADA ———
function renderCover() {
  drawDesk();
  const t = G.t;
  // libreta cerrada centrada con respiración sutil
  const bw = 500, bh = 620;
  const bx = W / 2 - bw / 2, by = H / 2 - bh / 2 - 18 + Math.sin(t * 1.3) * 3;
  drawClosedNotebook(bx, by, bw, bh);

  // lápiz de atrezzo en la mesa
  ctx.save();
  ctx.translate(bx + bw + 90, by + 480);
  ctx.rotate(1.05);
  ctx.fillStyle = '#f6c945';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillRect(-9, -90, 18, 150);
  ctx.strokeRect(-9, -90, 18, 150);
  ctx.fillStyle = '#eccf9e';
  ctx.beginPath(); ctx.moveTo(-9, 60); ctx.lineTo(9, 60); ctx.lineTo(0, 86); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a3a44';
  ctx.beginPath(); ctx.moveTo(-3.4, 77); ctx.lineTo(3.4, 77); ctx.lineTo(0, 86); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2a7b8';
  ctx.fillRect(-9, -104, 18, 14);
  ctx.strokeRect(-9, -104, 18, 14);
  ctx.restore();

  // goma de atrezzo (ominosa) a la izquierda
  ctx.save();
  ctx.translate(bx - 110, by + 560);
  ctx.rotate(-0.2);
  ctx.fillStyle = '#eef3f6';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-34, -12, 68, 34, 6); else ctx.rect(-34, -12, 68, 34);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7d9ec9';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-36, -26, 72, 20, 5); else ctx.rect(-36, -26, 72, 20);
  ctx.fill(); ctx.stroke();
  // ojos cerrados (duerme... de momento)
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 2); ctx.quadraticCurveTo(-10, 5, -6, 2);
  ctx.moveTo(6, 2); ctx.quadraticCurveTo(10, 5, 14, 2);
  ctx.stroke();
  hand(ctx, 'zzz', 38, -34, 22, { alpha: 0.5 + 0.3 * Math.sin(t * 2), rot: -0.2 });
  ctx.restore();

  // prompt
  const blink = 0.55 + 0.45 * Math.sin(t * 3.4);
  hand(ctx, 'pulsa ENTER o haz CLIC para abrir', W / 2, H - 52, 34, { alpha: blink, color: '#f0e6d2' });

  if (G.best > 0)
    hand(ctx, `récord: ${G.best}`, 110, H - 40, 28, { alpha: 0.5, color: '#f0e6d2', align: 'left' });
}

function drawDesk() {
  // mesa de madera oscura
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a2c20');
  g.addColorStop(1, '#241a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // vetas
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const y = 40 + i * 90 + Math.sin(i * 3) * 18;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + 14, W * 0.6, y - 12, W, y + 6);
  }
  ctx.stroke();
  // luz de flexo (llega más allá de las esquinas para no dejar borde visible)
  const rg = ctx.createRadialGradient(W / 2, H / 2 - 60, 100, W / 2, H / 2, 1250);
  rg.addColorStop(0, 'rgba(255,236,190,0.13)');
  rg.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  rg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
}

function drawClosedNotebook(x, y, w, h, flat = false) {
  ctx.save();
  if (!flat) {
    // sombra suave
    const sg = ctx.createRadialGradient(x + w / 2 + 14, y + h / 2 + 24, h * 0.3, x + w / 2 + 14, y + h / 2 + 24, h * 0.62);
    sg.addColorStop(0, 'rgba(0,0,0,0.4)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + 14, y + h / 2 + 24, w * 0.72, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    // páginas que asoman por debajo
    ctx.fillStyle = '#e9e2cf';
    ctx.fillRect(x + 8, y + 6, w, h + 4);
    ctx.strokeStyle = 'rgba(43,43,58,0.5)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 8, y + 6, w, h + 4);
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      ctx.moveTo(x + w + 8, y + 6 + i * 2.5);
      ctx.lineTo(x + 8 + i * 1.5, y + 6 + i * 2.5);
    }
    ctx.stroke();
  }
  // tapa kraft
  ctx.fillStyle = '#b58b53';
  ctx.strokeStyle = '#5d4426';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10); else ctx.rect(x, y, w, h);
  ctx.fill(); ctx.stroke();
  // textura de cartón
  ctx.strokeStyle = 'rgba(93,68,38,0.18)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const yy = y + 20 + i * 46 + Math.sin(i * 7) * 8;
    ctx.moveTo(x + 14, yy);
    ctx.lineTo(x + w - 14, yy + Math.sin(i) * 10);
  }
  ctx.stroke();
  // espiral
  if (!flat) for (let yy = y + 28; yy < y + h - 10; yy += 52) {
    ctx.strokeStyle = '#8a8f98';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 26, yy);
    ctx.bezierCurveTo(x - 12, yy - 16, x - 12, yy + 26, x + 26, yy + 12);
    ctx.stroke();
    ctx.strokeStyle = '#c6cbd4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 25, yy - 1);
    ctx.bezierCurveTo(x - 9, yy - 15, x - 9, yy + 24, x + 25, yy + 10);
    ctx.stroke();
    // agujero
    ctx.fillStyle = 'rgba(40,28,15,0.8)';
    ctx.beginPath(); ctx.ellipse(x + 27, yy + 5, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  // etiqueta blanca con el título
  ctx.save();
  ctx.translate(x + w / 2 + 8, y + 218);
  ctx.rotate(-0.03);
  ctx.fillStyle = '#fdfaef';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(-185, -95, 370, 190);
  wline(ctx, [
    { x: -185, y: -95 }, { x: 185, y: -95 }, { x: 185, y: 95 }, { x: -185, y: 95 },
  ], { close: true, amp: 2, seed: 1 });
  // esquina doblada
  ctx.fillStyle = '#e9e2cf';
  ctx.beginPath();
  ctx.moveTo(185, 60); ctx.lineTo(185, 95); ctx.lineTo(150, 95);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  hand(ctx, 'LIBRETA', 0, -28, 110, { weight: 700 });
  scrawlUnderline(ctx, 0, 26, 300, 2);
  hand(ctx, 'un hack & slash de garabatos', 0, 60, 32, { alpha: 0.75 });
  ctx.restore();
  // garabatos en la tapa
  ctx.strokeStyle = 'rgba(50,35,18,0.65)';
  ctx.lineWidth = 2.4;
  doodleStar(ctx, x + 90, y + 70, 18, 2);
  doodleStar(ctx, x + w - 70, y + 90, 12, 3);
  // rayo
  ctx.save();
  ctx.translate(x + w - 90, y + h - 110);
  ctx.beginPath();
  ctx.moveTo(4, -20); ctx.lineTo(-8, 2); ctx.lineTo(-1, 2); ctx.lineTo(-4, 20); ctx.lineTo(8, -2); ctx.lineTo(1, -2);
  ctx.closePath(); ctx.stroke();
  ctx.restore();
  // carita del protagonista garabateada
  ctx.save();
  ctx.translate(x + 100, y + h - 130);
  wcircle(ctx, 0, 0, 22, { seed: 6 });
  ctx.fillStyle = 'rgba(50,35,18,0.65)';
  ctx.beginPath(); ctx.arc(-7, -3, 2.6, 0, Math.PI * 2); ctx.arc(7, -3, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 4, 10, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  wline(ctx, [{ x: 0, y: -22 }, { x: 2, y: -30 }, { x: -3, y: -34 }, { x: 3, y: -38 }], { seed: 7 });
  hand(ctx, '¡este soy yo!', 0, 48, 26, { color: 'rgba(50,35,18,0.75)', rot: -0.06 });
  ctx.restore();
  // mancha de café
  ctx.strokeStyle = 'rgba(120,80,40,0.30)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(x + w - 110, y + 350, 42, 0.3, Math.PI * 2.1); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + w - 110, y + 350, 52, 1.2, Math.PI * 1.7); ctx.stroke();
  // goma elástica
  ctx.strokeStyle = '#6b4f3a';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(x + w - 44, y - 4); ctx.lineTo(x + w - 44, y + h + 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + w - 40, y - 2); ctx.lineTo(x + w - 40, y + h + 2); ctx.stroke();
  ctx.restore();
}

// ——— APERTURA ———
function clamp01(v) { return Math.min(1, Math.max(0, v)); }

function renderOpening() {
  const t = G.stateT;
  const bw = 500, bh = 620;
  const by = H / 2 - bh / 2 - 18;
  // fase 0: deslizar para que el lomo quede en el centro
  const slide = easeInOut(clamp01(t / 0.5));
  const spineX = W / 2 - bw / 2 + (bw / 2) * slide;
  const coverK = easeInOut(clamp01((t - 0.55) / 1.2));   // tapa
  const pageK = easeInOut(clamp01((t - 1.95) / 0.9));    // hoja de cortesía
  const zoomK = easeInOut(clamp01((t - 3.05) / 0.9));    // cámara hacia la página

  drawDesk();

  ctx.save();
  if (zoomK > 0) {
    // la página derecha (spineX,by,bw,bh) acaba ocupando exactamente la pantalla
    const sx = 1 + (W / bw - 1) * zoomK;
    const sy = 1 + (H / bh - 1) * zoomK;
    ctx.translate(spineX * (1 - zoomK), by * (1 - zoomK));
    ctx.scale(sx, sy);
    ctx.translate(-spineX, -by);
  }
  drawOpenBook(spineX, by, bw, bh, coverK, pageK);
  ctx.restore();

  if (zoomK <= 0) hand(ctx, 'ENTER para saltar', W - 130, H - 26, 22, { alpha: 0.4, color: '#f0e6d2' });
}

function drawOpenBook(spineX, by, bw, bh, coverK, pageK) {
  if (coverK <= 0) {
    drawClosedNotebook(spineX, by, bw, bh);
    return;
  }

  // sombra suave bajo el conjunto (crece hacia la izquierda al abrirse)
  const spread = bw * Math.min(1, coverK * 1.1);
  const shCx = spineX + (bw - spread) / 2, shCy = by + bh / 2 + 26;
  const shRx = (bw + spread) * 0.58, shRy = bh * 0.56;
  ctx.save();
  ctx.translate(shCx, shCy);
  ctx.scale(shRx / shRy, 1);
  const sg = ctx.createRadialGradient(0, 0, shRy * 0.55, 0, 0, shRy);
  sg.addColorStop(0, 'rgba(0,0,0,0.30)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, shRy, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // pila derecha: tapa trasera + canto de hojas
  ctx.fillStyle = '#9c7a47';
  ctx.strokeStyle = '#5d4426';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(spineX - 2, by - 3, bw + 10, bh + 10, 8); else ctx.rect(spineX - 2, by - 3, bw + 10, bh + 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e9e2cf';
  ctx.fillRect(spineX, by - 1, bw + 5, bh + 5);
  ctx.strokeStyle = 'rgba(43,43,58,0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(spineX, by - 1, bw + 5, bh + 5);

  // izquierda: interior de la tapa, una vez aterrizada
  if (coverK >= 1) {
    ctx.fillStyle = '#a07a48';
    ctx.strokeStyle = '#5d4426';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(spineX - bw, by, bw, bh, 8); else ctx.rect(spineX - bw, by, bw, bh);
    ctx.fill(); ctx.stroke();
    // textura de cartón sutil
    ctx.strokeStyle = 'rgba(93,68,38,0.15)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const yy = by + 30 + i * 56;
      ctx.moveTo(spineX - bw + 16, yy);
      ctx.lineTo(spineX - 16, yy + Math.sin(i * 3) * 9);
    }
    ctx.stroke();
  }
  if (pageK >= 1) {
    // dorso de la hoja de cortesía, sobre la tapa interior
    ctx.fillStyle = '#f4efdd';
    ctx.strokeStyle = 'rgba(43,43,58,0.4)';
    ctx.lineWidth = 1.6;
    ctx.fillRect(spineX - bw + 7, by + 5, bw - 11, bh - 10);
    ctx.strokeRect(spineX - bw + 7, by + 5, bw - 11, bh - 10);
  }

  // página derecha visible: cortesía → hoja rayada de juego
  if (pageK <= 0) drawFlyleafFace(spineX, by, bw, bh);
  else drawMiniArena(spineX, by, bw, bh);

  // hojas en vuelo (la tapa por encima de la hoja)
  if (pageK > 0 && pageK < 1) drawFlap(spineX, by, bw, bh, pageK, 'flyleaf');
  if (coverK > 0 && coverK < 1) drawFlap(spineX, by, bw, bh, coverK, 'cover');

  // espiral sobre el lomo
  for (let yy = by + 26; yy < by + bh - 8; yy += 52) {
    ctx.strokeStyle = '#8a8f98';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(spineX + 2, yy + 6, 8, 13, 0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c6cbd4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(spineX + 2, yy + 6, 6, 11, 0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// hoja/tapa girando alrededor del lomo con combadura y sombra proyectada.
// k: 0 plana a la derecha → 1 plana a la izquierda
function drawFlap(spineX, by, bw, bh, k, kind) {
  const a = k * Math.PI;
  const c = Math.cos(a);
  const lift = Math.sin(a);          // 0..1..0 (altura del giro)
  const persp = lift * 20;
  const bow = lift * 34;             // la hoja se comba al girar

  // sombra que proyecta sobre la página de debajo
  ctx.save();
  ctx.beginPath();
  ctx.rect(spineX - bw, by - 30, bw * 2, bh + 60);
  ctx.clip();
  const shW = lift * 90 + 6;
  const right = c > 0;
  const g = ctx.createLinearGradient(right ? spineX : spineX - shW, 0, right ? spineX + shW : spineX, 0);
  g.addColorStop(right ? 0 : 1, `rgba(0,0,0,${0.26 * lift})`);
  g.addColorStop(right ? 1 : 0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(right ? spineX : spineX - shW, by - 10, shW, bh + 20);
  ctx.restore();

  ctx.save();
  const wNow = bw * Math.abs(c);
  const ox = right ? spineX + wNow : spineX - wNow; // borde exterior
  const bowX = right ? bow : -bow;
  ctx.beginPath();
  ctx.moveTo(spineX, by);
  ctx.quadraticCurveTo(spineX + (ox - spineX) * 0.5 + bowX * 0.5, by - persp * 0.75, ox, by - persp);
  ctx.lineTo(ox, by + bh + persp);
  ctx.quadraticCurveTo(spineX + (ox - spineX) * 0.5 + bowX * 0.5, by + bh + persp * 0.75, spineX, by + bh);
  ctx.closePath();

  if (right) {
    // cara delantera
    ctx.save();
    ctx.clip();
    ctx.translate(spineX, by);
    ctx.scale(Math.max(0.02, c), 1);
    if (kind === 'cover') drawClosedNotebook(0, 0, bw, bh, true);
    else drawFlyleafFace(0, 0, bw, bh);
    ctx.restore();
  } else {
    // dorso
    ctx.fillStyle = kind === 'cover' ? '#a07a48' : '#f4efdd';
    ctx.fill();
  }
  ctx.strokeStyle = kind === 'cover' ? '#5d4426' : 'rgba(43,43,58,0.45)';
  ctx.lineWidth = kind === 'cover' ? 3 : 1.8;
  ctx.stroke();
  // sombreado del propio giro (más oscura cuanto más vertical)
  ctx.fillStyle = `rgba(0,0,0,${0.22 * lift})`;
  ctx.fill();
  // brillo en el borde exterior al levantarse
  if (lift > 0.25) {
    ctx.strokeStyle = `rgba(255,255,240,${0.25 * lift})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, by - persp + 4);
    ctx.lineTo(ox, by + bh + persp - 4);
    ctx.stroke();
  }
  ctx.restore();
}

// primera página: "este cuaderno pertenece a"
function drawFlyleafFace(x, y, w, h) {
  ctx.fillStyle = '#f8f3e2';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(43,43,58,0.35)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  hand(ctx, 'este cuaderno pertenece a:', x + w / 2, y + h * 0.41, 30, { alpha: 0.6 });
  hand(ctx, 'DUDU', x + w / 2, y + h * 0.5, 64, { rot: -0.04 });
  scrawlUnderline(ctx, x + w / 2, y + h * 0.56, 180, 5);
  ctx.save();
  ctx.strokeStyle = 'rgba(43,43,58,0.45)';
  ctx.lineWidth = 2;
  doodleStar(ctx, x + w * 0.82, y + h * 0.84, 13, 12);
  ctx.restore();
}

// la página derecha con las rayas (versión miniatura del papel de juego)
function drawMiniArena(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / W, h / H);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  drawPaper(ctx, null);
  ctx.restore();
  ctx.strokeStyle = 'rgba(43,43,58,0.4)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, h);
}

// ——— arranque ———
try { G.best = parseInt(localStorage.getItem('libreta_best') || '0', 10) || 0; } catch (e) { G.best = 0; }
requestAnimationFrame(frame);
