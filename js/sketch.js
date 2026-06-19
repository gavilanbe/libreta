// LIBRETA — helpers de dibujo "a mano": líneas que tiemblan (boiling),
// papel rayado, la mano con lápiz, y los trazos del protagonista.

const W = 1280, H = 800;
const INK = '#2b2b3a';        // grafito
const PAPER = '#fdfaef';      // papel crema
const RULE = 'rgba(125,170,220,0.55)';   // raya azul
const MARGIN_RED = 'rgba(225,110,110,0.6)';
const PLAY_L = 130, PLAY_T = 56, PLAY_R = W - 36, PLAY_B = H - 36;

let BOIL = 0; // frame de "hervor" del trazo, avanza ~8 veces/seg

function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// jitter determinista por (índice de punto, frame de hervor)
function jit(i, amp, seed) {
  const k = i * 13.13 + (seed || 0) * 71.7 + BOIL * 977.77;
  return {
    x: (hash01(k) - 0.5) * 2 * amp,
    y: (hash01(k + 39.39) - 0.5) * 2 * amp,
  };
}

// polilínea temblorosa; subdivide segmentos largos para que tiemble por tramos
function wline(ctx, pts, opts = {}) {
  const amp = opts.amp !== undefined ? opts.amp : 1.4;
  const seed = opts.seed || 0;
  const step = opts.step || 14;
  ctx.beginPath();
  let idx = 0;
  let first = true;
  for (let p = 0; p < pts.length - 1; p++) {
    const a = pts[p], b = pts[p + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.round(d / step));
    for (let i = (p === 0 ? 0 : 1); i <= n; i++) {
      const t = i / n;
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      const j = jit(idx++, amp, seed);
      if (first) { ctx.moveTo(x + j.x, y + j.y); first = false; }
      else ctx.lineTo(x + j.x, y + j.y);
    }
  }
  if (opts.close) ctx.closePath();
  if (opts.fill) { ctx.fillStyle = opts.fill; ctx.fill(); }
  if (opts.stroke !== false) ctx.stroke();
}

function circPts(x, y, r, segs = 16, a0 = 0, a1 = Math.PI * 2) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + (a1 - a0) * (i / segs);
    pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
  }
  return pts;
}

function wcircle(ctx, x, y, r, opts = {}) {
  wline(ctx, circPts(x, y, r, opts.segs || Math.max(10, Math.round(r / 2.2)), opts.a0 || 0, opts.a1 !== undefined ? opts.a1 : Math.PI * 2), Object.assign({ step: 99 }, opts));
}

// elipse temblorosa
function wellipse(ctx, x, y, rx, ry, opts = {}) {
  const segs = opts.segs || 16;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (Math.PI * 2 * i) / segs;
    pts.push({ x: x + Math.cos(a) * rx, y: y + Math.sin(a) * ry });
  }
  wline(ctx, pts, Object.assign({ step: 99 }, opts));
}

// garabato relleno: bucles aleatorios dentro de un radio (cuerpo de los garabatos)
function scribbleBall(ctx, x, y, r, seed, loops = 7) {
  ctx.beginPath();
  let px = x + (hash01(seed) - 0.5) * r, py = y + (hash01(seed + 1) - 0.5) * r;
  ctx.moveTo(px, py);
  const n = loops * 4;
  for (let i = 0; i < n; i++) {
    const k = seed * 31 + i * 7 + Math.floor(BOIL / 2) * 113;
    const a = hash01(k) * Math.PI * 2;
    const rr = (0.25 + 0.75 * hash01(k + 5)) * r;
    const nx = x + Math.cos(a) * rr, ny = y + Math.sin(a) * rr;
    const cx = (px + nx) / 2 + (hash01(k + 9) - 0.5) * r;
    const cy = (py + ny) / 2 + (hash01(k + 13) - 0.5) * r;
    ctx.quadraticCurveTo(cx, cy, nx, ny);
    px = nx; py = ny;
  }
  ctx.stroke();
}

// sombra hecha con rayitas diagonales
function hatchShadow(ctx, x, y, rx, ry, alpha = 0.18) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const n = Math.max(3, Math.round(rx / 5));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const lx = -rx + 2 * rx * t;
    const h = ry * Math.sqrt(Math.max(0, 1 - (lx / rx) * (lx / rx)));
    ctx.moveTo(x + lx - h * 0.5, y + h);
    ctx.lineTo(x + lx + h * 0.5, y - h);
  }
  ctx.stroke();
  ctx.restore();
}

// ——— papel de libreta ———
function drawPaper(ctx, eraseMarks) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  // textura sutil: motitas
  ctx.fillStyle = 'rgba(160,140,110,0.05)';
  for (let i = 0; i < 60; i++) {
    const x = hash01(i * 3.3) * W, y = hash01(i * 7.7) * H;
    ctx.fillRect(x, y, 2, 2);
  }
  // rayas horizontales
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let y = 64; y < H; y += 34) {
    ctx.moveTo(0, y + Math.sin(y * 0.7) * 0.8);
    ctx.lineTo(W, y + Math.cos(y * 0.3) * 0.8);
  }
  ctx.stroke();
  // margen rojo vertical
  ctx.strokeStyle = MARGIN_RED;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(108, 0); ctx.lineTo(110, H);
  ctx.stroke();
  // agujeros de espiral + espiral
  for (let y = 50; y < H; y += 78) {
    ctx.fillStyle = '#16110d';
    ctx.beginPath(); ctx.ellipse(34, y, 9, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(34, y, 11, 11, 0, 0, Math.PI * 2); ctx.stroke();
    // alambre
    ctx.strokeStyle = '#8a8f98';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(34, y - 4);
    ctx.bezierCurveTo(8, y - 14, 8, y + 18, 34, y + 7);
    ctx.stroke();
    ctx.strokeStyle = '#c6cbd4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(33, y - 5);
    ctx.bezierCurveTo(10, y - 14, 10, y + 16, 33, y + 5);
    ctx.stroke();
  }
  // borde de página: sombra
  const g = ctx.createLinearGradient(0, 0, 60, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 60, H);
  // marcas de borrado (la Goma modifica el campo de batalla)
  if (eraseMarks) {
    for (const m of eraseMarks) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rot || 0);
      ctx.globalAlpha = Math.min(1, m.a !== undefined ? m.a : 1);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, m.r * 1.25, m.r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      // borde difuminado gris (restos de grafito)
      ctx.strokeStyle = 'rgba(120,120,130,0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, m.r * 1.22, m.r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ——— texto manuscrito ———
function hand(ctx, txt, x, y, size, opts = {}) {
  ctx.save();
  ctx.font = `${opts.weight || 700} ${size}px Caveat, "Patrick Hand", "Comic Sans MS", cursive`;
  ctx.textAlign = opts.align || 'center';
  ctx.textBaseline = opts.baseline || 'middle';
  ctx.fillStyle = opts.color || INK;
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  const j = opts.still ? { x: 0, y: 0 } : jit(Math.round(x + y), 1.2, 7);
  ctx.translate(x + j.x, y + j.y);
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.fillText(txt, 0, 0);
  ctx.restore();
}

// subrayado garabateado bajo un texto
function scrawlUnderline(ctx, x, y, w, seed = 0) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  wline(ctx, [
    { x: x - w / 2, y: y },
    { x: x + w / 2, y: y + 3 },
    { x: x + w / 2 - 14, y: y + 9 },
    { x: x - w / 2 + 6, y: y + 7 },
  ], { amp: 2.2, seed });
  ctx.restore();
}

// ——— la MANO (con lápiz o goma) ———
// origen: punta del lápiz (o centro de la goma). El brazo sale hacia abajo-derecha.
const SKIN = '#f7dfc4', SKIN_SH = '#eac9a4', SLEEVE = '#90aede';

// lápiz en marco local: punta en (0,0), cuerpo a lo largo de +X.
// fromX permite redibujar solo el tramo trasero (el que asoma del puño).
function drawPencilLocal(ctx, fromX = 0) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  if (fromX < 14) {
    // madera
    ctx.fillStyle = '#eccf9e';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(16, -6.4); ctx.lineTo(38, -7.5);
    ctx.lineTo(38, 7.5); ctx.lineTo(16, 6.4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // mina
    ctx.fillStyle = '#3a3a44';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(10, -4); ctx.lineTo(10, 4); ctx.closePath();
    ctx.fill();
  }
  // cuerpo amarillo
  const x0 = Math.max(38, fromX);
  ctx.fillStyle = '#f6c945';
  ctx.beginPath();
  ctx.rect(x0, -7.5, 190 - x0, 15);
  ctx.fill(); ctx.stroke();
  // aristas del hexágono
  ctx.save();
  ctx.strokeStyle = 'rgba(43,43,58,0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0 + 1, -2.6); ctx.lineTo(189, -2.6);
  ctx.moveTo(x0 + 1, 2.6); ctx.lineTo(189, 2.6);
  ctx.stroke();
  ctx.restore();
  // virola metálica
  ctx.fillStyle = '#cdd6e0';
  ctx.beginPath(); ctx.rect(190, -8, 13, 16); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(194, -8); ctx.lineTo(194, 8);
  ctx.moveTo(199, -8); ctx.lineTo(199, 8);
  ctx.stroke();
  ctx.restore();
  // gomita rosa
  ctx.fillStyle = '#f2a7b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(203, -7.5, 19, 15, 6); else ctx.rect(203, -7.5, 19, 15);
  ctx.fill(); ctx.stroke();
}

function drawHand(ctx, x, y, scale, tool, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.rot || 0);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (tool === 'pencil') {
    const A = 0.62; // inclinación del lápiz (la punta mira arriba-izquierda)
    ctx.rotate(A);
    // — marco local: lápiz a lo largo de +X, punta en (0,0) —
    // sombra suave de la mano sobre el papel
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#2b2b3a';
    ctx.beginPath(); ctx.ellipse(115, 34, 105, 44, 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 1) lápiz completo (los dedos taparán el tramo central)
    drawPencilLocal(ctx);

    // 2) muñeca + manga en un marco girado (el antebrazo cae separado del lápiz)
    ctx.save();
    ctx.translate(150, 10);
    ctx.rotate(0.85);
    ctx.fillStyle = SLEEVE;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, -46);
    ctx.lineTo(820, -110);
    ctx.lineTo(820, 130);
    ctx.lineTo(44, 50);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // costura del puño de la camisa
    ctx.beginPath();
    ctx.moveTo(56, -45); ctx.lineTo(58, 50);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(43,43,58,0.45)';
    ctx.stroke();
    // muñeca
    ctx.fillStyle = SKIN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -36);
    ctx.lineTo(46, -42);
    ctx.lineTo(46, 46);
    ctx.lineTo(-22, 40);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // 3) dorso de la mano (entre dedos y muñeca)
    ctx.fillStyle = SKIN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(104, -38);
    ctx.bezierCurveTo(136, -44, 162, -28, 164, 0);
    ctx.bezierCurveTo(166, 26, 150, 44, 124, 46);
    ctx.bezierCurveTo(102, 47, 88, 40, 86, 24);
    ctx.lineTo(86, -20);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 4) dedos envolviendo el lápiz (perpendiculares al cuerpo)
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.moveTo(118, -34);
    ctx.lineTo(70, -32);
    // borde del índice (lado de la punta) bajando con yemas
    ctx.quadraticCurveTo(56, -30, 56, -16);
    ctx.quadraticCurveTo(56, -6, 64, -4);   // yema índice
    ctx.quadraticCurveTo(58, 2, 58, 12);
    ctx.quadraticCurveTo(58, 22, 66, 24);   // yema corazón
    ctx.quadraticCurveTo(62, 30, 64, 38);
    ctx.quadraticCurveTo(66, 46, 76, 46);   // yema anular
    ctx.quadraticCurveTo(76, 52, 86, 52);
    ctx.quadraticCurveTo(96, 53, 100, 48)   // meñique
    ctx.lineTo(118, 46);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // separación de dedos
    ctx.strokeStyle = 'rgba(43,43,58,0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(64, -4); ctx.quadraticCurveTo(92, -8, 116, -8);
    ctx.moveTo(66, 24); ctx.quadraticCurveTo(94, 20, 117, 20);
    ctx.moveTo(76, 46); ctx.quadraticCurveTo(96, 40, 116, 38);
    ctx.stroke();

    // 5) el tramo trasero del lápiz asoma del puño
    drawPencilLocal(ctx, 132);

    // 6) pulgar por encima, presionando hacia la punta
    ctx.fillStyle = SKIN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(126, -36);
    ctx.bezierCurveTo(102, -46, 78, -40, 64, -24);
    ctx.quadraticCurveTo(57, -14, 66, -9);
    ctx.quadraticCurveTo(76, -5, 86, -12);
    ctx.bezierCurveTo(96, -20, 110, -24, 126, -20);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (tool === 'eraser') {
    const A = 0.30;
    ctx.rotate(A);
    // sombra
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#2b2b3a';
    ctx.beginPath(); ctx.ellipse(40, 36, 90, 40, 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // manga
    ctx.fillStyle = SLEEVE;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(96, -44);
    ctx.lineTo(900, -90);
    ctx.lineTo(900, 110);
    ctx.lineTo(100, 48);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(110, -43); ctx.lineTo(110, 47);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(43,43,58,0.45)';
    ctx.stroke();
    // muñeca
    ctx.fillStyle = SKIN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(58, -30); ctx.lineTo(104, -40); ctx.lineTo(104, 44); ctx.lineTo(56, 36);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // goma rosa
    ctx.fillStyle = '#f2a7b8';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-38, -14, 76, 38, 8); else ctx.rect(-38, -14, 76, 38);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(-32, -8, 64, 9);
    // puño agarrando la goma desde arriba
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.moveTo(-30, -8);
    ctx.bezierCurveTo(-34, -34, -2, -46, 28, -38);
    ctx.bezierCurveTo(58, -30, 66, -2, 52, 12);
    ctx.bezierCurveTo(40, 24, -20, 18, -30, -8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // dedos envolviendo el frontal
    ctx.strokeStyle = 'rgba(43,43,58,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const fx = -22 + i * 16;
      ctx.moveTo(fx, -6);
      ctx.quadraticCurveTo(fx + 4, 8, fx + 12, 6);
    }
    ctx.stroke();
    // pulgar por el lateral
    ctx.fillStyle = SKIN_SH;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(46, -4);
    ctx.bezierCurveTo(58, 2, 56, 18, 40, 22);
    ctx.quadraticCurveTo(28, 24, 26, 14);
    ctx.quadraticCurveTo(28, 2, 46, -4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ——— trazos del protagonista (DUDU el doodle) ———
// Origen en los pies. Cada trazo: {pts, w, fill?, dot?}. Mismo arte para la
// cinemática (revelado progresivo) y para el juego (animado con pose).
function playerStrokes(pose = {}) {
  const b = pose.bounce || 0;                  // botecito al andar
  const blink = pose.blink || 0;               // 0 abierto, 1 cerrado
  const lean = pose.lean || 0;                 // inclinación al hacer dash
  const armA = pose.armA !== undefined ? pose.armA : -0.45; // ángulo brazo del lápiz
  const flip = pose.flip || 1;                 // perfil: mira izq/dcha
  const legT = pose.legT || 0;                 // fase de caminar
  const dir = pose.dir || 'down';              // down | up | side
  const eyeDX = pose.eyeDX || 0;               // pupilas hacia la mira
  const eyeDY = pose.eyeDY || 0;

  const S = [];
  const hy = -36 - b;                          // centro de cabeza
  const f = (x) => x * flip;

  // cabeza
  S.push({ name: 'head', w: 3, pts: circPts(f(lean * 4), hy, 12, 14), close: true });
  // rizo antena (se desplaza hacia atrás en perfil)
  const antX = dir === 'side' ? f(-4) : 0;
  S.push({ name: 'antenna', w: 2.4, pts: [
    { x: antX + f(lean * 4), y: hy - 12 }, { x: antX + f(2 + lean * 4), y: hy - 19 },
    { x: antX + f(-3 + lean * 4), y: hy - 23 }, { x: antX + f(3 + lean * 4), y: hy - 26 },
  ] });
  if (dir === 'up') {
    // de espaldas: nuca con un garabatito de pelo, sin cara
    S.push({ name: 'hair', w: 2, pts: [
      { x: -5, y: hy + 2 }, { x: -1, y: hy + 6 }, { x: 3, y: hy + 1 },
      { x: 6, y: hy + 6 }, { x: 9, y: hy + 2 },
    ] });
  } else {
    // ojos (puntos) con pupilas mirando a la mira
    const eyeRy = 2.6 * (1 - blink * 0.92);
    const e1x = dir === 'side' ? f(2.5) : -4.5;
    const e2x = dir === 'side' ? f(8.5) : 4.5;
    S.push({ name: 'eyeL', dot: true, x: e1x + f(lean * 4) + eyeDX, y: hy - 1.5 + eyeDY, rx: 2.4, ry: eyeRy });
    S.push({ name: 'eyeR', dot: true, x: e2x + f(lean * 4) + eyeDX, y: hy - 1.5 + eyeDY, rx: 2.4, ry: eyeRy });
    // sonrisa (en perfil, desplazada hacia delante)
    const smx = dir === 'side' ? f(5) : 0;
    S.push({ name: 'smile', w: 2.2, pts: circPts(smx + f(lean * 4), hy + 1, dir === 'side' ? 5 : 6.5, 6, Math.PI * 0.2, Math.PI * 0.8) });
  }
  // cuerpo: judía
  S.push({ name: 'body', w: 3, pts: circPts(f(lean * 3), -16 - b * 0.6, 0, 12).map((p, i) => {
    const a = (Math.PI * 2 * i) / 12;
    return { x: f(lean * 3) + Math.cos(a) * 9, y: -16 - b * 0.6 + Math.sin(a) * 10.5 };
  }), close: true });
  // brazo libre
  S.push({ name: 'armL', w: 2.6, pts: [
    { x: f(-8 + lean * 3), y: -20 - b * 0.6 },
    { x: f(-16), y: -13 + Math.sin(legT * 2) * 2 },
  ] });
  // brazo del lápiz + LÁPIZ (espada): apuntan SIEMPRE al ángulo armA/pencilA
  const sx = f(8 + lean * 3), sy = -20 - b * 0.6;
  const ax = sx + Math.cos(armA) * 13, ay = sy + Math.sin(armA) * 13;
  S.push({ name: 'armR', w: 2.6, pts: [{ x: sx, y: sy }, { x: ax, y: ay }] });
  const pa = pose.pencilA !== undefined ? pose.pencilA : armA;
  const tipx = ax + Math.cos(pa) * 38, tipy = ay + Math.sin(pa) * 38;
  S.push({ name: 'pencil', w: 3.4, pencil: true, x0: ax, y0: ay, x1: tipx, y1: tipy });
  // piernas
  const l1 = Math.sin(legT) * 3.5, l2 = -Math.sin(legT) * 3.5;
  S.push({ name: 'legL', w: 2.6, pts: [
    { x: f(-4 + lean * 2), y: -7 - b * 0.3 }, { x: f(-5 + l1), y: 0 }, { x: f(-9 + l1), y: 0 },
  ] });
  S.push({ name: 'legR', w: 2.6, pts: [
    { x: f(4 + lean * 2), y: -7 - b * 0.3 }, { x: f(5 + l2), y: 0 }, { x: f(9 + l2), y: 0 },
  ] });
  // de espaldas, el brazo del arma queda detrás del cuerpo
  if (dir === 'up') {
    const arm = S.findIndex(s => s.name === 'armR');
    const moved = S.splice(arm, 2);
    S.unshift(...moved);
  }
  return S;
}

// longitud aproximada de un trazo (para pautar el revelado)
function strokeLen(s) {
  if (s.dot) return 8;
  if (s.pencil) return Math.hypot(s.x1 - s.x0, s.y1 - s.y0) + 10;
  let L = 0;
  for (let i = 0; i < s.pts.length - 1; i++)
    L += Math.hypot(s.pts[i + 1].x - s.pts[i].x, s.pts[i + 1].y - s.pts[i].y);
  return L;
}

// punto a distancia d a lo largo del trazo (para colocar la punta del lápiz)
function strokePoint(s, d) {
  if (s.dot) return { x: s.x, y: s.y };
  if (s.pencil) {
    const L = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
    const t = Math.min(1, d / L);
    return { x: s.x0 + (s.x1 - s.x0) * t, y: s.y0 + (s.y1 - s.y0) * t };
  }
  let acc = 0;
  for (let i = 0; i < s.pts.length - 1; i++) {
    const seg = Math.hypot(s.pts[i + 1].x - s.pts[i].x, s.pts[i + 1].y - s.pts[i].y);
    if (acc + seg >= d) {
      const t = (d - acc) / seg;
      return {
        x: s.pts[i].x + (s.pts[i + 1].x - s.pts[i].x) * t,
        y: s.pts[i].y + (s.pts[i + 1].y - s.pts[i].y) * t,
      };
    }
    acc += seg;
  }
  const last = s.pts[s.pts.length - 1];
  return { x: last.x, y: last.y };
}

// dibuja un trazo (entero o parcial: frac 0..1)
function drawStroke(ctx, s, frac = 1, seed = 0) {
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (s.dot) {
    if (frac < 0.5) return;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.rx, Math.max(0.4, s.ry), 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (s.pencil) {
    // el lápiz-espada: cuerpo amarillo con punta
    const t = frac;
    const x1 = s.x0 + (s.x1 - s.x0) * t, y1 = s.y0 + (s.y1 - s.y0) * t;
    const a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
    ctx.save();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#f6c945';
    ctx.beginPath(); ctx.moveTo(s.x0, s.y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(s.x0, s.y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (frac > 0.95) {
      // punta de grafito
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(x1 + Math.cos(a) * 8, y1 + Math.sin(a) * 8);
      ctx.lineTo(x1 + Math.cos(a + 2.2) * 5, y1 + Math.sin(a + 2.2) * 5);
      ctx.lineTo(x1 + Math.cos(a - 2.2) * 5, y1 + Math.sin(a - 2.2) * 5);
      ctx.closePath(); ctx.fill();
      // goma rosa atrás
      ctx.fillStyle = '#f2a7b8';
      ctx.beginPath();
      ctx.ellipse(s.x0 - Math.cos(a) * 3, s.y0 - Math.sin(a) * 3, 4, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.lineWidth = s.w || 2.6;
  if (frac >= 1) {
    wline(ctx, s.pts, { amp: 1.1, seed: seed + (s.name ? s.name.length : 0), close: s.close, fill: s.fill });
    return;
  }
  // parcial: recorta por longitud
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
  if (out.length > 1) wline(ctx, out, { amp: 1.1, seed });
}

function drawPlayerArt(ctx, x, y, pose, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const S = playerStrokes(pose);
  for (const s of S) drawStroke(ctx, s, 1, 3);
  ctx.restore();
}

// estrellita doodle
function doodleStar(ctx, x, y, r, seed, rot = 0) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const a = rot + (Math.PI * i) / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
  }
  wline(ctx, pts, { amp: 1, seed, close: true });
}

// corazoncito
function doodleHeart(ctx, x, y, r, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 10, r / 10);
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.bezierCurveTo(-1, -2, -9, -3, -9, 2);
  ctx.bezierCurveTo(-9, 7, -3, 9, 0, 13);
  ctx.bezierCurveTo(3, 9, 9, 7, 9, 2);
  ctx.bezierCurveTo(9, -3, 1, -2, 0, 3);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.lineWidth = 10 / r * 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}
