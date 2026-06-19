// LIBRETA — entidades: jugador, monstruos de papelería y LA GOMA.

// estado global compartido del juego
const G = {
  state: 'cover',       // cover | opening | drawing | play | upgrade | gameover | victory
  t: 0, stateT: 0,
  round: 0,
  score: 0, best: 0,
  kills: 0,
  player: null,
  enemies: [], bullets: [], drops: [], parts: [], fx: [],
  eraseMarks: [], crayonTrails: [],
  spawnQueue: [], spawnT: 0,
  shake: 0, hitstop: 0, flash: 0,
  boss: null, bossIntroT: 0,
  announce: null, // {txt, t, dur, sub}
  upgradeChoices: [], upgradeHover: -1,
  paused: false,
  introSkip: false,
};

function shake(n) { G.shake = Math.max(G.shake, n); }
function hitstop(n) { G.hitstop = Math.max(G.hitstop, n); }
function clampPlay(o, pad = 0) {
  o.x = Math.max(PLAY_L + pad, Math.min(PLAY_R - pad, o.x));
  o.y = Math.max(PLAY_T + pad, Math.min(PLAY_B - pad, o.y));
}
function dist2(a, b) { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }

// ——— partículas ———
function puff(x, y, n, opts = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (opts.sp || 80) * (0.4 + Math.random());
    G.parts.push({
      x, y,
      vx: Math.cos(a) * sp + (opts.vx || 0),
      vy: Math.sin(a) * sp + (opts.vy || 0),
      life: (opts.life || 0.5) * (0.6 + Math.random() * 0.7),
      t: 0, r: (opts.r || 3) * (0.5 + Math.random()),
      color: opts.color || INK,
      kind: opts.kind || 'dot', // dot | shaving | paper | spark
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 8,
      grav: opts.grav || 0,
    });
  }
}
function floatText(x, y, txt, color, size = 26) {
  G.fx.push({ kind: 'text', x, y, txt, color, size, t: 0, life: 0.7, vy: -55 });
}
function swoosh(x, y, ang, dir, range) {
  G.fx.push({ kind: 'swoosh', x, y, ang, dir, range, t: 0, life: 0.18 });
}
function ringFx(x, y, r0, r1, life, color) {
  G.fx.push({ kind: 'ring', x, y, r0, r1, t: 0, life, color: color || INK });
}

function updateParts(dt) {
  for (const p of G.parts) {
    p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.pow(0.05, dt); p.vy *= Math.pow(0.05, dt);
    p.vy += (p.grav || 0) * dt;
    p.rot += p.vr * dt;
  }
  G.parts = G.parts.filter(p => p.t < p.life);
  for (const f of G.fx) { f.t += dt; if (f.vy) f.y += f.vy * dt; }
  G.fx = G.fx.filter(f => f.t < f.life);
}

function drawParts(ctx) {
  for (const p of G.parts) {
    const k = 1 - p.t / p.life;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.kind === 'paper') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
      ctx.strokeStyle = 'rgba(43,43,58,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
    } else if (p.kind === 'shaving') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 1.3);
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.r, 0); ctx.lineTo(p.r, 0);
      ctx.moveTo(0, -p.r); ctx.lineTo(0, p.r);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * k + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const f of G.fx) {
    const k = 1 - f.t / f.life;
    ctx.save();
    ctx.globalAlpha = k;
    if (f.kind === 'text') {
      hand(ctx, f.txt, f.x, f.y, f.size, { color: f.color });
    } else if (f.kind === 'swoosh') {
      const prog = f.t / f.life;
      const a0 = f.ang - f.dir * (1.3 - prog * 0.4);
      const a1 = f.ang + f.dir * (0.2 + prog * 0.5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4 * k + 1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.range * (0.85 + prog * 0.2), Math.min(a0, a1), Math.max(a0, a1));
      ctx.stroke();
      ctx.lineWidth = 2 * k;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.range * 0.65, Math.min(a0, a1) + 0.2, Math.max(a0, a1) - 0.1);
      ctx.stroke();
    } else if (f.kind === 'ring') {
      const prog = f.t / f.life;
      const r = f.r0 + (f.r1 - f.r0) * prog;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3.5 * k + 0.5;
      wcircle(ctx, f.x, f.y, r, { segs: 22 });
    }
    ctx.restore();
  }
}

// ——— JUGADOR ———
class Player {
  constructor() {
    this.x = (PLAY_L + PLAY_R) / 2;
    this.y = (PLAY_T + PLAY_B) / 2 + 60;
    this.vx = 0; this.vy = 0;
    this.r = 14;
    this.hp = 5; this.maxHp = 5;
    this.stats = {
      dmg: 10, atkCd: 0.38, range: 80, spd: 245,
      crit: 0.05, projectile: false, dashDmg: false,
      magnet: 90, arcMul: 1, trail: false, thorns: false, vampire: false,
    };
    this.aim = 0;
    this.atkT = 0;
    this.swing = null; // {t,dur,dir,ang,hit:Set}
    this.swingDir = 1;
    this.dashT = 0; this.dashCd = 0; this.dashAng = 0;
    this.hurtT = 0; // invulnerable tras golpe
    this.blinkT = 2 + Math.random() * 2;
    this.blink = 0;
    this.walkT = 0;
    this.trailMarks = [];
    this.dead = false;
  }
  get invuln() { return this.hurtT > 0 || this.dashT > 0; }

  update(dt, input) {
    if (this.dead) return;
    const st = this.stats;
    // puntería
    this.aim = Math.atan2(input.my - this.y, input.mx - this.x);

    // dash
    if (this.dashCd > 0) this.dashCd -= dt;
    if (input.dash && this.dashCd <= 0 && this.dashT <= 0) {
      let dx = input.ax, dy = input.ay;
      if (!dx && !dy) { dx = Math.cos(this.aim); dy = Math.sin(this.aim); }
      const L = Math.hypot(dx, dy) || 1;
      this.dashAng = Math.atan2(dy / L, dx / L);
      this.dashT = 0.18;
      this.dashCd = 0.85;
      AU.dash();
      puff(this.x, this.y, 6, { sp: 60, r: 2.5, life: 0.4 });
    }

    if (this.dashT > 0) {
      this.dashT -= dt;
      const sp = 560;
      this.x += Math.cos(this.dashAng) * sp * dt;
      this.y += Math.sin(this.dashAng) * sp * dt;
      if (Math.random() < 0.7)
        G.parts.push({ x: this.x, y: this.y, vx: 0, vy: 0, t: 0, life: 0.3, r: 6, color: 'rgba(43,43,58,0.25)', kind: 'dot', rot: 0, vr: 0 });
      if (st.dashDmg) {
        for (const e of G.enemies) {
          if (!e.dashHit && dist2(this, e) < (this.r + e.r + 6) ** 2) {
            e.hurt(st.dmg * 0.8, this.dashAng, 200);
            e.dashHit = true;
          }
        }
      }
    } else {
      for (const e of G.enemies) e.dashHit = false;
      const L = Math.hypot(input.ax, input.ay);
      if (L > 0) {
        this.x += (input.ax / L) * st.spd * dt;
        this.y += (input.ay / L) * st.spd * dt;
        this.walkT += dt * 11;
      } else {
        this.walkT = 0;
      }
    }
    clampPlay(this, this.r);

    // estela del subrayador
    if (st.trail && (Math.abs(input.ax) + Math.abs(input.ay) > 0 || this.dashT > 0)) {
      this.trailMarks.push({ x: this.x, y: this.y + 6, t: 0, life: 1.6 });
    }
    for (const m of this.trailMarks) {
      m.t += dt;
      for (const e of G.enemies) {
        if (!e.trailTick) e.trailTick = 0;
        e.trailTick -= dt;
        if (e.trailTick <= 0 && dist2(m, e) < (e.r + 10) ** 2) {
          e.hurt(3, Math.random() * Math.PI * 2, 0, true);
          e.trailTick = 0.4;
        }
      }
    }
    this.trailMarks = this.trailMarks.filter(m => m.t < m.life);

    // ataque
    if (this.atkT > 0) this.atkT -= dt;
    if (input.atk && this.atkT <= 0 && !this.swing) {
      this.swingDir *= -1;
      this.swing = { t: 0, dur: 0.20, dir: this.swingDir, ang: this.aim, hit: new Set() };
      this.atkT = st.atkCd;
      AU.slash();
      swoosh(this.x, this.y - 14, this.aim, this.swingDir, st.range * st.arcMul);
      if (st.projectile) {
        const a = this.aim;
        G.bullets.push({
          x: this.x + Math.cos(a) * 20, y: this.y - 14 + Math.sin(a) * 20,
          vx: Math.cos(a) * 480, vy: Math.sin(a) * 480,
          r: 4, dmg: st.dmg * 0.5, friendly: true, t: 0, life: 0.9, kind: 'shard',
        });
        AU.shoot();
      }
    }
    if (this.swing) {
      this.swing.t += dt;
      const arcHalf = 1.15 * this.stats.arcMul;
      // daño en sector
      for (const e of G.enemies) {
        if (this.swing.hit.has(e)) continue;
        const d = Math.hypot(e.x - this.x, e.y - (this.y - 14));
        if (d < st.range * st.arcMul + e.r) {
          let da = Math.atan2(e.y - (this.y - 14), e.x - this.x) - this.swing.ang;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          if (Math.abs(da) < arcHalf) {
            this.swing.hit.add(e);
            const crit = Math.random() < st.crit;
            const dmg = st.dmg * (crit ? 2 : 1);
            e.hurt(dmg, this.swing.ang, crit ? 320 : 190, false, crit);
            if (st.vampire && Math.random() < 0.06 && this.hp < this.maxHp) {
              this.hp++; AU.heal();
              floatText(this.x, this.y - 56, '+♥', '#d4646f', 24);
            }
          }
        }
      }
      // la jefa también recibe
      if (G.boss && !this.swing.hit.has(G.boss) && G.boss.hittable) {
        const d = Math.hypot(G.boss.x - this.x, G.boss.y - (this.y - 14));
        if (d < st.range * st.arcMul + G.boss.r) {
          let da = Math.atan2(G.boss.y - (this.y - 14), G.boss.x - this.x) - this.swing.ang;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          if (Math.abs(da) < arcHalf) {
            this.swing.hit.add(G.boss);
            const crit = Math.random() < st.crit;
            G.boss.hurt(st.dmg * (crit ? 2 : 1), crit);
          }
        }
      }
      if (this.swing.t >= this.swing.dur) this.swing = null;
    }

    // parpadeo
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blinkT = 1.5 + Math.random() * 3; this.blink = 0.14; }
    if (this.blink > 0) this.blink -= dt;

    if (this.hurtT > 0) this.hurtT -= dt;
  }

  hurt(dmg) {
    if (this.invuln || this.dead) return;
    this.hp -= dmg;
    this.hurtT = 1.0;
    AU.hurt();
    shake(10);
    hitstop(0.09);
    G.flash = 0.18;
    puff(this.x, this.y - 16, 10, { sp: 140, r: 3, color: '#c0504f' });
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
  }

  draw(ctx) {
    if (this.dead) return;
    const moving = this.walkT > 0;
    // dirección visual según la mira: espalda / frente / perfil
    const a = this.aim;
    let dir = 'side';
    if (a > Math.PI * 0.32 && a < Math.PI * 0.68) dir = 'down';
    else if (a < -Math.PI * 0.32 && a > -Math.PI * 0.68) dir = 'up';
    const pose = {
      bounce: moving ? Math.abs(Math.sin(this.walkT)) * 3 : Math.sin(G.t * 2.2) * 1.2,
      blink: this.blink > 0 ? 1 : 0,
      legT: this.walkT,
      dir,
      flip: Math.cos(a) >= 0 ? 1 : -1,
      eyeDX: Math.cos(a) * 1.7,
      eyeDY: Math.sin(a) * 1.4 + 0.3,
      lean: this.dashT > 0 ? Math.cos(this.dashAng) * 2 : 0,
    };
    // brazo y lápiz apuntan a la mira; durante el swing barren el arco
    let pa = this.aim;
    if (this.swing) {
      const k = this.swing.t / this.swing.dur;
      const ease = 1 - Math.pow(1 - k, 3);
      pa = this.swing.ang + this.swing.dir * (-1.3 + 2.6 * ease);
    }
    pose.armA = pa; pose.pencilA = pa;

    ctx.save();
    if (this.hurtT > 0 && Math.floor(this.hurtT * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    // más "borrado" cuanta menos vida
    const fade = 0.55 + 0.45 * (this.hp / this.maxHp);
    hatchShadow(ctx, this.x, this.y + 3, 16, 5);
    drawPlayerArt(ctx, this.x, this.y, pose, Math.min(1, fade + 0.2));
    ctx.restore();
  }
}

// ——— base de enemigo ———
class Enemy {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.r = 16; this.hp = 20; this.maxHp = 20;
    this.spd = 90; this.touchDmg = 1;
    this.kbx = 0; this.kby = 0;
    this.hurtT = 0;
    this.spawnT = 0.45; // se "dibujan" al aparecer
    this.dead = false;
    this.seed = Math.random() * 100;
    this.score = 20;
  }
  hurt(dmg, ang, kb = 180, silent = false, crit = false) {
    if (this.spawnT > 0) return;
    this.hp -= dmg;
    this.hurtT = 0.12;
    this.kbx += Math.cos(ang) * kb;
    this.kby += Math.sin(ang) * kb;
    if (!silent) {
      AU.hitEnemy();
      hitstop(crit ? 0.06 : 0.025);
      shake(crit ? 6 : 2.5);
      floatText(this.x, this.y - this.r - 12, Math.round(dmg), crit ? '#d4646f' : INK, crit ? 30 : 22);
      puff(this.x, this.y, crit ? 8 : 4, { sp: 120, r: 2.5 });
    }
    if (this.hp <= 0 && !this.dead) this.die();
  }
  die() {
    this.dead = true;
    G.kills++;
    G.score += this.score;
    AU.enemyDie();
    puff(this.x, this.y, 12, { sp: 150, r: 3 });
    puff(this.x, this.y, 5, { sp: 90, r: 4, kind: 'shaving', life: 0.7 });
    // drops
    if (Math.random() < 0.75)
      G.drops.push({ x: this.x, y: this.y, kind: 'ink', t: 0, vx: (Math.random() - 0.5) * 100, vy: -80 });
    if (Math.random() < 0.055)
      G.drops.push({ x: this.x, y: this.y, kind: 'heart', t: 0, vx: (Math.random() - 0.5) * 80, vy: -90 });
  }
  baseMove(dt, tx, ty, sp) {
    const a = Math.atan2(ty - this.y, tx - this.x);
    this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp;
    this.x += (this.vx + this.kbx) * dt;
    this.y += (this.vy + this.kby) * dt;
    this.kbx *= Math.pow(0.01, dt); this.kby *= Math.pow(0.01, dt);
    clampPlay(this, this.r * 0.7);
  }
  touchPlayer(p) {
    if (this.spawnT > 0) return;
    if (dist2(this, p) < (this.r + p.r) ** 2) p.hurt(this.touchDmg);
  }
  preDraw(ctx) {
    if (this.spawnT > 0) {
      const k = 1 - this.spawnT / 0.45;
      ctx.globalAlpha = k;
      ctx.translate(this.x, this.y);
      ctx.scale(0.5 + k * 0.5, 0.5 + k * 0.5);
      ctx.translate(-this.x, -this.y);
    }
    if (this.hurtT > 0) { this.hurtT -= 1 / 60; ctx.globalAlpha *= 0.55; }
  }
}

// GARABATO: bola de garabato enfadada, persigue
class Garabato extends Enemy {
  constructor(x, y, big = false) {
    super(x, y);
    this.big = big;
    this.r = big ? 44 : 16;
    this.hp = this.maxHp = big ? 260 : 20;
    this.spd = big ? 46 : 95;
    this.score = big ? 300 : 20;
    this.slamT = 0;
  }
  update(dt, p) {
    if (this.spawnT > 0) { this.spawnT -= dt; return; }
    if (this.big) {
      this.slamT -= dt;
      if (this.slamT <= 0 && dist2(this, p) < 180 ** 2) {
        this.slamT = 2.6;
        ringFx(this.x, this.y, this.r, 150, 0.45);
        AU.thump(); shake(8);
        const d = Math.sqrt(dist2(this, p));
        if (d < 150 && d > this.r * 0.5) p.hurt(1);
      }
    }
    this.baseMove(dt, p.x, p.y, this.spd * (0.85 + 0.3 * Math.sin(G.t * 3 + this.seed)));
    this.touchPlayer(p);
  }
  die() {
    super.die();
    if (this.big) {
      for (let i = 0; i < 3; i++) {
        const e = new Garabato(this.x + (Math.random() - 0.5) * 60, this.y + (Math.random() - 0.5) * 60);
        e.spawnT = 0.3;
        G.enemies.push(e);
      }
    }
  }
  draw(ctx) {
    ctx.save();
    this.preDraw(ctx);
    hatchShadow(ctx, this.x, this.y + this.r * 0.9, this.r, this.r * 0.3);
    const wob = Math.sin(G.t * 6 + this.seed) * 2;
    ctx.strokeStyle = INK;
    ctx.lineWidth = this.big ? 3 : 2;
    scribbleBall(ctx, this.x, this.y + wob, this.r, this.seed, this.big ? 12 : 6);
    // ojos enfadados
    const ex = this.r * 0.32, ey = -this.r * 0.15 + wob;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.ellipse(this.x - ex, this.y + ey, this.r * 0.22, this.r * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(this.x + ex, this.y + ey, this.r * 0.22, this.r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    const pa = Math.atan2(G.player.y - this.y, G.player.x - this.x);
    ctx.beginPath();
    ctx.arc(this.x - ex + Math.cos(pa) * 2, this.y + ey + Math.sin(pa) * 2, this.r * 0.09 + 1, 0, Math.PI * 2);
    ctx.arc(this.x + ex + Math.cos(pa) * 2, this.y + ey + Math.sin(pa) * 2, this.r * 0.09 + 1, 0, Math.PI * 2);
    ctx.fill();
    // cejas
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(this.x - ex - 5, this.y + ey - this.r * 0.32);
    ctx.lineTo(this.x - ex + 5, this.y + ey - this.r * 0.18);
    ctx.moveTo(this.x + ex + 5, this.y + ey - this.r * 0.32);
    ctx.lineTo(this.x + ex - 5, this.y + ey - this.r * 0.18);
    ctx.stroke();
    ctx.restore();
  }
}

// CRAYÓN: telegrafia y embiste dejando rastro de cera
class Crayon extends Enemy {
  constructor(x, y) {
    super(x, y);
    this.r = 18;
    this.hp = this.maxHp = 35;
    this.spd = 55;
    this.score = 45;
    this.state = 'walk'; this.st = 0;
    this.chargeAng = 0;
    this.color = ['#e2574c', '#3f8fce', '#52a877', '#ce8f3f', '#9b59b6'][Math.floor(Math.random() * 5)];
  }
  update(dt, p) {
    if (this.spawnT > 0) { this.spawnT -= dt; return; }
    this.st += dt;
    if (this.state === 'walk') {
      this.baseMove(dt, p.x, p.y, this.spd);
      if (this.st > 1.2 && dist2(this, p) < 340 ** 2) {
        this.state = 'aim'; this.st = 0;
        this.chargeAng = Math.atan2(p.y - this.y, p.x - this.x);
      }
    } else if (this.state === 'aim') {
      // tiembla apuntando
      this.x += (Math.random() - 0.5) * 2;
      if (this.st > 0.55) { this.state = 'charge'; this.st = 0; AU.dash(); }
    } else if (this.state === 'charge') {
      this.x += Math.cos(this.chargeAng) * 430 * dt;
      this.y += Math.sin(this.chargeAng) * 430 * dt;
      if (Math.random() < 0.9)
        G.crayonTrails.push({ x: this.x, y: this.y + 10, r: 7 + Math.random() * 4, color: this.color, t: 0, life: 4, rot: this.chargeAng });
      this.touchPlayer(p);
      const hitWall = this.x <= PLAY_L + this.r || this.x >= PLAY_R - this.r || this.y <= PLAY_T + this.r || this.y >= PLAY_B - this.r;
      clampPlay(this, this.r * 0.7);
      if (this.st > 0.75 || hitWall) {
        if (hitWall) { shake(4); AU.thump(); puff(this.x, this.y, 6, { sp: 100, r: 2.5, color: this.color }); }
        this.state = 'walk'; this.st = -0.6;
      }
    }
    if (this.state !== 'charge') this.touchPlayer(p);
  }
  draw(ctx) {
    ctx.save();
    this.preDraw(ctx);
    const ang = this.state === 'charge' || this.state === 'aim'
      ? this.chargeAng
      : Math.atan2(G.player.y - this.y, G.player.x - this.x);
    hatchShadow(ctx, this.x, this.y + 16, 16, 5);
    ctx.translate(this.x, this.y);
    if (this.state === 'aim') ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
    ctx.rotate(ang + Math.PI / 2);
    // cuerpo del crayón apuntando hacia ang
    ctx.fillStyle = this.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -26);          // punta
    ctx.lineTo(9, -12);
    ctx.lineTo(9, 22);
    ctx.lineTo(-9, 22);
    ctx.lineTo(-9, -12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // banda de papel
    ctx.fillStyle = 'rgba(253,250,239,0.85)';
    ctx.fillRect(-9, -2, 18, 14);
    ctx.strokeRect(-9, -2, 18, 14);
    // carita enfadada en la banda
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-3.5, 3, 1.6, 0, Math.PI * 2);
    ctx.arc(3.5, 3, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, 0); ctx.lineTo(-2, 2);
    ctx.moveTo(6, 0); ctx.lineTo(2, 2);
    ctx.moveTo(-3, 8); ctx.lineTo(3, 8);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
}

// CLIP: zigzaguea rápido hacia ti, gira
class Clip extends Enemy {
  constructor(x, y) {
    super(x, y);
    this.r = 13;
    this.hp = this.maxHp = 14;
    this.spd = 175;
    this.score = 30;
    this.phase = Math.random() * 10;
    this.rot = 0;
  }
  update(dt, p) {
    if (this.spawnT > 0) { this.spawnT -= dt; return; }
    const a = Math.atan2(p.y - this.y, p.x - this.x);
    const zig = Math.sin(G.t * 7 + this.phase) * 1.1;
    const fa = a + zig;
    this.x += (Math.cos(fa) * this.spd + this.kbx) * dt;
    this.y += (Math.sin(fa) * this.spd + this.kby) * dt;
    this.kbx *= Math.pow(0.01, dt); this.kby *= Math.pow(0.01, dt);
    this.rot += dt * 9;
    clampPlay(this, this.r * 0.7);
    this.touchPlayer(p);
  }
  draw(ctx) {
    ctx.save();
    this.preDraw(ctx);
    hatchShadow(ctx, this.x, this.y + 14, 12, 4);
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#7c89a8';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    // forma de clip: trombón clásico
    ctx.beginPath();
    ctx.moveTo(-5, 13);
    ctx.lineTo(-5, -8); ctx.arc(0, -8, 5, Math.PI, 0);
    ctx.lineTo(5, 9); ctx.arc(1.5, 9, 3.5, 0, Math.PI);
    ctx.lineTo(-2, -4);
    ctx.stroke();
    // contorno a lápiz
    ctx.strokeStyle = 'rgba(43,43,58,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.rotate(-this.rot);
    // ojitos enfadados flotando sobre el clip
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-4, -2, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// CHINCHETA: mantiene distancia y dispara puntitos de grafito
class Chincheta extends Enemy {
  constructor(x, y) {
    super(x, y);
    this.r = 14;
    this.hp = this.maxHp = 25;
    this.spd = 70;
    this.score = 50;
    this.shootT = 1.2 + Math.random();
  }
  update(dt, p) {
    if (this.spawnT > 0) { this.spawnT -= dt; return; }
    const d = Math.sqrt(dist2(this, p));
    const want = 260;
    if (d < want - 30) this.baseMove(dt, 2 * this.x - p.x, 2 * this.y - p.y, this.spd);
    else if (d > want + 60) this.baseMove(dt, p.x, p.y, this.spd);
    else {
      // orbita
      const a = Math.atan2(this.y - p.y, this.x - p.x) + 0.5 * dt;
      this.x = p.x + Math.cos(a) * d + this.kbx * dt;
      this.y = p.y + Math.sin(a) * d + this.kby * dt;
      this.kbx *= Math.pow(0.01, dt); this.kby *= Math.pow(0.01, dt);
      clampPlay(this, this.r * 0.7);
    }
    this.shootT -= dt;
    if (this.shootT <= 0 && d < 480) {
      this.shootT = 2.1 + Math.random() * 0.6;
      const a = Math.atan2(p.y - this.y, p.x - this.x);
      G.bullets.push({
        x: this.x + Math.cos(a) * 14, y: this.y + Math.sin(a) * 14,
        vx: Math.cos(a) * 230, vy: Math.sin(a) * 230,
        r: 5, dmg: 1, friendly: false, t: 0, life: 3.2, kind: 'dot',
      });
      AU.shoot();
    }
    this.touchPlayer(p);
  }
  draw(ctx) {
    ctx.save();
    this.preDraw(ctx);
    hatchShadow(ctx, this.x, this.y + 13, 12, 4);
    ctx.translate(this.x, this.y);
    const tilt = Math.sin(G.t * 4 + this.seed) * 0.12;
    ctx.rotate(tilt);
    // pincho hacia abajo
    ctx.strokeStyle = '#8a8f98';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, 14); ctx.stroke();
    // cuerpo rojo de chincheta
    ctx.fillStyle = '#d95555';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, 2); ctx.lineTo(12, 2); ctx.lineTo(7, -6); ctx.lineTo(7, -10);
    ctx.lineTo(-7, -10); ctx.lineTo(-7, -6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillRect(-9, -14, 18, 5);
    ctx.strokeRect(-9, -14, 18, 5);
    // carita
    ctx.fillStyle = PAPER;
    ctx.beginPath(); ctx.arc(-4, -3.5, 2.6, 0, Math.PI * 2); ctx.arc(4, -3.5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-4, -3.5, 1.1, 0, Math.PI * 2); ctx.arc(4, -3.5, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// TIJERAS: lentas, embisten con tijeretazo
class Tijeras extends Enemy {
  constructor(x, y) {
    super(x, y);
    this.r = 22;
    this.hp = this.maxHp = 70;
    this.spd = 62;
    this.touchDmg = 1;
    this.score = 90;
    this.state = 'walk'; this.st = 0;
    this.lungeAng = 0;
    this.open = 0.5;
  }
  update(dt, p) {
    if (this.spawnT > 0) { this.spawnT -= dt; return; }
    this.st += dt;
    if (this.state === 'walk') {
      this.open = 0.4 + Math.sin(G.t * 5) * 0.25;
      this.baseMove(dt, p.x, p.y, this.spd);
      if (dist2(this, p) < 150 ** 2 && this.st > 1) {
        this.state = 'tele'; this.st = 0;
        this.lungeAng = Math.atan2(p.y - this.y, p.x - this.x);
      }
    } else if (this.state === 'tele') {
      this.open = Math.min(1, this.open + dt * 4);
      if (this.st > 0.45) { this.state = 'lunge'; this.st = 0; AU.dash(); }
    } else if (this.state === 'lunge') {
      this.open = Math.max(0, this.open - dt * 8);
      this.x += Math.cos(this.lungeAng) * 380 * dt;
      this.y += Math.sin(this.lungeAng) * 380 * dt;
      clampPlay(this, this.r * 0.7);
      if (dist2(this, p) < (this.r + p.r) ** 2) p.hurt(2);
      if (this.st > 0.32) { this.state = 'walk'; this.st = -0.4; }
    }
    if (this.state === 'walk') this.touchPlayer(p);
  }
  draw(ctx) {
    ctx.save();
    this.preDraw(ctx);
    hatchShadow(ctx, this.x, this.y + 20, 18, 6);
    const ang = this.state === 'walk'
      ? Math.atan2(G.player.y - this.y, G.player.x - this.x)
      : this.lungeAng;
    ctx.translate(this.x, this.y);
    ctx.rotate(ang);
    if (this.state === 'tele') ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
    const o = this.open * 0.5;
    // dos hojas
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.rotate(s * o);
      ctx.fillStyle = '#aab4c4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.quadraticCurveTo(10, s * -4, 26, s * -2);
      ctx.quadraticCurveTo(12, s * 3, -2, s * 3);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // mango (anilla)
      ctx.strokeStyle = '#d95555';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(-13, s * 6, 7, 5, s * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(43,43,58,0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    // tornillo + ojos
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(-ang);
    ctx.fillStyle = PAPER;
    ctx.beginPath(); ctx.arc(-5, -10, 3.4, 0, Math.PI * 2); ctx.arc(5, -10, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-5, -10, 3.4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(5, -10, 3.4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-5, -9.4, 1.4, 0, Math.PI * 2); ctx.arc(5, -9.4, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// VIRUTA: miga de goma, rápida y débil (esbirro de la jefa)
class Viruta extends Enemy {
  constructor(x, y) {
    super(x, y);
    this.r = 9;
    this.hp = this.maxHp = 6;
    this.spd = 190;
    this.score = 10;
  }
  update(dt, p) {
    if (this.spawnT > 0) { this.spawnT -= dt; return; }
    this.baseMove(dt, p.x, p.y, this.spd * (0.8 + 0.4 * Math.sin(G.t * 9 + this.seed)));
    this.touchPlayer(p);
  }
  draw(ctx) {
    ctx.save();
    this.preDraw(ctx);
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.sin(G.t * 8 + this.seed) * 0.4);
    ctx.fillStyle = '#f2bfca';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.quadraticCurveTo(-6, -7, 2, -6);
    ctx.quadraticCurveTo(9, -5, 7, 3);
    ctx.quadraticCurveTo(2, 7, -8, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-2, -1, 1.2, 0, Math.PI * 2); ctx.arc(3, -1, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ——— LA GOMA (jefa final) ———
class Goma {
  constructor() {
    this.x = (PLAY_L + PLAY_R) / 2;
    this.y = PLAY_T + 120;
    this.r = 56;
    this.hp = this.maxHp = 700;
    this.state = 'enter'; this.st = 0;
    this.hittable = false;
    this.dead = false;
    this.swipe = null;   // {x0,y0,x1,y1}
    this.slamTarget = null;
    this.float = 0;
    this.angry = false;  // fase 2
    this.eraseTick = 0;
    this.hurtT = 0;
    this.vx = 0; this.vy = 0;
  }
  hurt(dmg, crit = false) {
    if (!this.hittable || this.dead) return;
    this.hp -= dmg;
    this.hurtT = 0.1;
    AU.hitEnemy();
    hitstop(crit ? 0.05 : 0.02);
    shake(crit ? 5 : 2);
    floatText(this.x + (Math.random() - 0.5) * 40, this.y - this.r - 16, Math.round(dmg), crit ? '#d4646f' : INK, crit ? 30 : 22);
    puff(this.x, this.y, 4, { sp: 120, r: 3, color: '#f2a7b8' });
    if (!this.angry && this.hp < this.maxHp * 0.5) {
      this.angry = true;
      AU.bossRoar();
      shake(14);
      G.announce = { txt: '¡LA GOMA SE ENFADA!', sub: '', t: 0, dur: 1.6 };
      // borra un buen trozo de página del cabreo
      for (let i = 0; i < 8; i++) {
        G.eraseMarks.push({
          x: PLAY_L + Math.random() * (PLAY_R - PLAY_L),
          y: PLAY_T + Math.random() * (PLAY_B - PLAY_T),
          r: 30 + Math.random() * 40, rot: Math.random() * Math.PI, a: 0.9,
        });
      }
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.state = 'dying'; this.st = 0;
      G.kills++;
      hitstop(0.3); shake(18);
    }
  }
  update(dt, p) {
    this.st += dt;
    this.float = Math.sin(G.t * 2) * 8;
    if (this.hurtT > 0) this.hurtT -= dt;
    const speedMul = this.angry ? 1.45 : 1;

    switch (this.state) {
      case 'enter': {
        this.y = -150 + (PLAY_T + 140 + 150) * Math.min(1, this.st / 1.6);
        if (this.st > 2.2) { this.state = 'hover'; this.st = 0; this.hittable = true; }
        break;
      }
      case 'hover': {
        // flota persiguiendo suavemente
        const a = Math.atan2(p.y - this.y, p.x - this.x);
        this.x += Math.cos(a) * 55 * speedMul * dt;
        this.y += Math.sin(a) * 55 * speedMul * dt;
        clampPlay(this, this.r);
        if (dist2(this, p) < (this.r + p.r) ** 2) p.hurt(1);
        const wait = this.angry ? 1.6 : 2.4;
        if (this.st > wait) {
          this.st = 0;
          const roll = Math.random();
          if (roll < 0.42) this.startSwipe(p);
          else if (roll < 0.75) { this.state = 'slamRise'; this.slamTarget = { x: p.x, y: p.y }; }
          else { this.state = 'spawn'; }
        }
        break;
      }
      case 'spawn': {
        if (this.st > 0.5) {
          const n = this.angry ? 4 : 3;
          for (let i = 0; i < n; i++) {
            const a = (Math.PI * 2 * i) / n;
            G.enemies.push(new Viruta(this.x + Math.cos(a) * 70, this.y + Math.sin(a) * 70));
          }
          AU.pop();
          this.state = 'hover'; this.st = 0;
        }
        break;
      }
      case 'swipeTele': {
        if (this.st > (this.angry ? 0.55 : 0.8)) {
          this.state = 'swipeGo'; this.st = 0;
          AU.eraseSwipe();
        }
        break;
      }
      case 'swipeGo': {
        const dur = 0.4;
        const k = Math.min(1, this.st / dur);
        const e = 1 - Math.pow(1 - k, 2);
        const s = this.swipe;
        this.x = s.x0 + (s.x1 - s.x0) * e;
        this.y = s.y0 + (s.y1 - s.y0) * e;
        this.eraseTick -= dt;
        if (this.eraseTick <= 0) {
          this.eraseTick = 0.035;
          G.eraseMarks.push({ x: this.x, y: this.y + 10, r: 26 + Math.random() * 14, rot: Math.atan2(s.y1 - s.y0, s.x1 - s.x0), a: 0.95 });
          puff(this.x, this.y, 2, { sp: 70, r: 3, kind: 'shaving', color: '#f2bfca', life: 0.8 });
        }
        if (dist2(this, p) < (this.r + p.r) ** 2) p.hurt(1);
        shake(3);
        if (k >= 1) {
          this.state = 'hover'; this.st = 0;
          if (this.angry && Math.random() < 0.5) this.startSwipe(p); // doble pasada
        }
        break;
      }
      case 'slamRise': {
        this.y -= 320 * dt;
        // la sombra sigue al jugador un poco
        this.slamTarget.x += (p.x - this.slamTarget.x) * 1.8 * dt;
        this.slamTarget.y += (p.y - this.slamTarget.y) * 1.8 * dt;
        if (this.st > (this.angry ? 0.6 : 0.85)) {
          this.state = 'slamFall'; this.st = 0;
          this.x = this.slamTarget.x;
        }
        break;
      }
      case 'slamFall': {
        const ty = this.slamTarget.y;
        this.y += 1500 * dt;
        if (this.y >= ty) {
          this.y = ty;
          this.state = 'slamLand'; this.st = 0;
          AU.thump(); shake(16);
          ringFx(this.x, this.y + 20, this.r * 0.6, 190, 0.5);
          G.eraseMarks.push({ x: this.x, y: this.y + 14, r: 55, rot: Math.random(), a: 1 });
          const d = Math.sqrt(dist2(this, p));
          if (d < 190) p.hurt(1);
          puff(this.x, this.y + 14, 14, { sp: 220, r: 3.5, kind: 'shaving', color: '#f2bfca', life: 0.9 });
          for (let i = 0; i < 2; i++)
            G.enemies.push(new Viruta(this.x + (Math.random() - 0.5) * 90, this.y + (Math.random() - 0.5) * 90));
        }
        break;
      }
      case 'slamLand': {
        if (this.st > 0.7) { this.state = 'hover'; this.st = 0; }
        break;
      }
      case 'dying': break;
    }
    // limita marcas de borrado para no saturar
    if (G.eraseMarks.length > 120) G.eraseMarks.splice(0, G.eraseMarks.length - 120);
  }
  startSwipe(p) {
    // línea que atraviesa al jugador de lado a lado
    const ang = Math.atan2(p.y - this.y, p.x - this.x);
    const cx = p.x, cy = p.y;
    const L = 700;
    this.swipe = {
      x0: cx - Math.cos(ang) * L * 0.5, y0: cy - Math.sin(ang) * L * 0.5,
      x1: cx + Math.cos(ang) * L * 0.5, y1: cy + Math.sin(ang) * L * 0.5,
    };
    // empieza desde el extremo más cercano a la jefa
    if (dist2(this, { x: this.swipe.x0, y: this.swipe.y0 }) > dist2(this, { x: this.swipe.x1, y: this.swipe.y1 })) {
      const t = { x: this.swipe.x0, y: this.swipe.y0 };
      this.swipe.x0 = this.swipe.x1; this.swipe.y0 = this.swipe.y1;
      this.swipe.x1 = t.x; this.swipe.y1 = t.y;
    }
    const m = 80;
    this.swipe.x0 = Math.max(PLAY_L + m, Math.min(PLAY_R - m, this.swipe.x0));
    this.swipe.y0 = Math.max(PLAY_T + m, Math.min(PLAY_B - m, this.swipe.y0));
    this.swipe.x1 = Math.max(PLAY_L + m, Math.min(PLAY_R - m, this.swipe.x1));
    this.swipe.y1 = Math.max(PLAY_T + m, Math.min(PLAY_B - m, this.swipe.y1));
    this.state = 'swipeTele'; this.st = 0;
  }
  draw(ctx) {
    // sombra del slam
    if (this.state === 'slamRise' || this.state === 'slamFall') {
      const t = this.slamTarget;
      ctx.save();
      ctx.globalAlpha = 0.35;
      hatchShadow(ctx, t.x, t.y + 18, 60, 18, 0.8);
      ctx.restore();
    }
    // telegrafía del barrido
    if (this.state === 'swipeTele' && this.swipe) {
      ctx.save();
      ctx.strokeStyle = `rgba(217,85,85,${0.4 + 0.4 * Math.sin(G.t * 18)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(this.swipe.x0, this.swipe.y0);
      ctx.lineTo(this.swipe.x1, this.swipe.y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.save();
    if (this.hurtT > 0) ctx.globalAlpha = 0.6;
    const y = this.y + this.float;
    if (this.state !== 'slamRise' && this.state !== 'slamFall')
      hatchShadow(ctx, this.x, this.y + this.r * 0.85, this.r * 1.1, this.r * 0.28);
    ctx.translate(this.x, y);
    const tilt = Math.sin(G.t * 1.4) * 0.06 + (this.state === 'swipeGo' ? 0.25 : 0);
    ctx.rotate(tilt);
    // cuerpo: goma blanca-azulada con funda de cartón
    ctx.fillStyle = '#eef3f6';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-62, -20, 124, 62, 10); else ctx.rect(-62, -20, 124, 62);
    ctx.fill(); ctx.stroke();
    // funda
    ctx.fillStyle = this.angry ? '#c95a6a' : '#7d9ec9';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-66, -46, 132, 36, 8); else ctx.rect(-66, -46, 132, 36);
    ctx.fill(); ctx.stroke();
    hand(ctx, 'BORRA-MAX', 0, -28, 24, { color: 'rgba(253,250,239,0.95)', still: true });
    // desgaste
    ctx.strokeStyle = 'rgba(43,43,58,0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-50, 30); ctx.lineTo(-38, 36);
    ctx.moveTo(30, 32); ctx.lineTo(44, 26);
    ctx.stroke();
    // cara enfadada
    const eo = this.angry ? 1.4 : 0;
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(-20, 4, 9, 10 + eo, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(20, 4, 9, 10 + eo, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const pa = Math.atan2(G.player.y - this.y, G.player.x - this.x);
    ctx.fillStyle = this.angry ? '#c0392b' : INK;
    ctx.beginPath();
    ctx.arc(-20 + Math.cos(pa) * 3, 4 + Math.sin(pa) * 3, 3.4, 0, Math.PI * 2);
    ctx.arc(20 + Math.cos(pa) * 3, 4 + Math.sin(pa) * 3, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // cejas
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-32, -10); ctx.lineTo(-10, -3);
    ctx.moveTo(32, -10); ctx.lineTo(10, -3);
    ctx.stroke();
    // boca
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    if (this.angry) { ctx.arc(0, 30, 9, Math.PI * 1.15, Math.PI * 1.85); }
    else { ctx.moveTo(-10, 26); ctx.lineTo(10, 24); }
    ctx.stroke();
    ctx.restore();
  }
}

// ——— balas, drops, rastros ———
function updateBullets(dt, p) {
  for (const b of G.bullets) {
    b.t += dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.friendly) {
      for (const e of G.enemies) {
        if (!e.dead && e.spawnT <= 0 && dist2(b, e) < (b.r + e.r) ** 2) {
          e.hurt(b.dmg, Math.atan2(b.vy, b.vx), 120);
          b.t = b.life;
          break;
        }
      }
      if (G.boss && G.boss.hittable && !G.boss.dead && b.t < b.life && dist2(b, G.boss) < (b.r + G.boss.r) ** 2) {
        G.boss.hurt(b.dmg);
        b.t = b.life;
      }
    } else if (!p.dead && dist2(b, p) < (b.r + p.r) ** 2) {
      p.hurt(b.dmg);
      b.t = b.life;
    }
    if (b.x < PLAY_L - 20 || b.x > PLAY_R + 20 || b.y < PLAY_T - 20 || b.y > PLAY_B + 20) b.t = b.life;
  }
  G.bullets = G.bullets.filter(b => b.t < b.life);
}

function drawBullets(ctx) {
  for (const b of G.bullets) {
    ctx.save();
    if (b.kind === 'shard') {
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(6, 0); ctx.lineTo(-5, 3); ctx.lineTo(-5, -3);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(43,43,58,0.3)';
      ctx.lineWidth = 1.5;
      wcircle(ctx, b.x, b.y, b.r + 2.5, { segs: 8 });
    }
    ctx.restore();
  }
}

function updateDrops(dt, p) {
  for (const d of G.drops) {
    d.t += dt;
    d.x += d.vx * dt; d.y += d.vy * dt;
    d.vx *= Math.pow(0.02, dt); d.vy *= Math.pow(0.02, dt);
    // imán
    const dd = Math.sqrt(dist2(d, p));
    if (dd < p.stats.magnet && d.t > 0.3) {
      const a = Math.atan2(p.y - d.y, p.x - d.x);
      const pull = 380 * (1 - dd / p.stats.magnet) + 80;
      d.x += Math.cos(a) * pull * dt;
      d.y += Math.sin(a) * pull * dt;
    }
    if (dd < p.r + 10 && d.t > 0.15 && !p.dead) {
      d.got = true;
      if (d.kind === 'ink') {
        G.score += 10;
        AU.pickup();
        puff(d.x, d.y, 3, { sp: 60, r: 2 });
      } else {
        if (p.hp < p.maxHp) { p.hp++; floatText(p.x, p.y - 60, '+♥', '#d4646f', 30); }
        else G.score += 50;
        AU.heal();
        puff(d.x, d.y, 6, { sp: 80, r: 2.5, color: '#d4646f' });
      }
    }
  }
  G.drops = G.drops.filter(d => !d.got && d.t < 14);
}

function drawDrops(ctx) {
  for (const d of G.drops) {
    const bob = Math.sin(G.t * 4 + d.x) * 3;
    const blinkOut = d.t > 11 && Math.floor(d.t * 6) % 2 === 0;
    if (blinkOut) continue;
    ctx.save();
    ctx.translate(d.x, d.y + bob);
    if (d.kind === 'ink') {
      // gota de tinta
      ctx.fillStyle = '#3b4a8f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.bezierCurveTo(5, -2, 6, 2, 0, 6);
      ctx.bezierCurveTo(-6, 2, -5, -2, 0, -8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(-1.5, 0, 1.4, 0, Math.PI * 2); ctx.fill();
    } else {
      doodleHeart(ctx, 0, -4, 9, '#e88a96');
    }
    ctx.restore();
  }
}

function updateTrails(dt) {
  for (const t of G.crayonTrails) t.t += dt;
  G.crayonTrails = G.crayonTrails.filter(t => t.t < t.life);
  for (const m of G.eraseMarks) {
    if (m.a > 0.35) m.a -= dt * 0.04; // las marcas se asientan pero no desaparecen
  }
}

function drawTrails(ctx) {
  for (const t of G.crayonTrails) {
    const k = 1 - t.t / t.life;
    ctx.save();
    ctx.globalAlpha = 0.5 * k;
    ctx.translate(t.x, t.y);
    ctx.rotate(t.rot);
    ctx.fillStyle = t.color;
    ctx.fillRect(-t.r, -t.r * 0.35, t.r * 2, t.r * 0.7);
    ctx.restore();
  }
}

function drawPlayerTrailMarks(ctx, p) {
  if (!p || !p.stats.trail) return;
  for (const m of p.trailMarks) {
    const k = 1 - m.t / m.life;
    ctx.save();
    ctx.globalAlpha = 0.4 * k;
    ctx.fillStyle = '#ffe261';
    ctx.fillRect(m.x - 9, m.y - 5, 18, 10);
    ctx.restore();
  }
}
