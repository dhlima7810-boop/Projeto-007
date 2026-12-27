/* ===== Abertura: pasta → contagem que trava → lente da câmera → credencial → título =====
   0,0–2,0    a pasta CONFIDENCIAL aparece e a capa abre
   2,0–3,6    contagem 5, 4, 3
   3,6–5,8    no 3 o sistema trava: números engasgam, a imagem rasga e treme
   5,6–9,9    a lente da câmera aparece, abre com luz e fecha com clarão
   9,9–12,6   a credencial do agente
   12,9       Protocolo 007 · Alcance seus sonhos */
const Opening = (() => {
  const GOLD = '#b89a55', GOLD_HI = '#d4b872', IVORY = '#e8e6df', RED = '#c8574b';
  const TAU = Math.PI * 2;
  const N = 9; // lâminas da lente
  const I0 = 5.6, IK = 0.8; // a parte da lente começa em I0 e roda a 1/IK da velocidade original
  const IT = { cross: 1.1, open0: 1.0, open1: 2.6, flare0: 2.7, flare1: 4.3, close0: 4.5, close1: 5.4, title: 5.6 };
  const T = { open0: 1.0, open1: 1.9, c5: 2.0, c4: 2.8, c3: 3.6, glitch1: 5.8, iris: I0, cred: 9.95, title: 12.9 };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const easeOut = (t) => 1 - Math.pow(1 - t, 4);
  const easeIO = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
  const back = (t) => { const c = 2.0; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const SERIF = '"Cormorant Garamond", Georgia, serif', COND = '"Barlow Condensed", "Arial Narrow", sans-serif', SANS = 'Inter, system-ui, sans-serif';

  let canvas, ctx, w = 0, h = 0, dpr = 1, raf = 0, t0 = 0, offset = 0, running = false;
  let onTitle = () => {}, onBeat = () => {}, titleShown = false, grain = null, dust = [], beats = {};
  const data = { code: 'Agente', rank: 'Recruta', photo: null, op: null, opRgb: '184,154,85', mission: 'Treino em casa', city: '', date: '' };
  // números pseudoaleatórios fixos por quadro (o travamento muda em saltos, não a cada pixel)
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function makeGrain() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), d = g.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 18; }
    g.putImageData(d, 0, 0); return c;
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect(); w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const font = (wt, px, fam) => `${wt} ${Math.round(px)}px ${fam}`;
  function text(s, x, y, { f, c = IVORY, a = 1, al = 'center', bl = 'middle', ls = 0 }) {
    ctx.save(); ctx.globalAlpha *= a; ctx.font = f; ctx.fillStyle = c; ctx.textAlign = al; ctx.textBaseline = bl;
    if (ls && 'letterSpacing' in ctx) ctx.letterSpacing = `${ls}px`;
    ctx.fillText(s, x, y); ctx.restore();
  }
  function rr(x, y, W, H, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + W, y, x + W, y + H, r); ctx.arcTo(x + W, y + H, x, y + H, r); ctx.arcTo(x, y + H, x, y, r); ctx.arcTo(x, y, x + W, y, r); ctx.closePath(); }

  // Polígono da abertura (raio r, rotação a)
  function poly(cx, cy, r, a) {
    const pts = [];
    for (let i = 0; i < N; i++) { const t = a + (i / N) * TAU; pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
    return pts;
  }

  function light(cx, cy, R, tt, k) {
    // campo luminoso dentro da lente
    const g = ctx.createRadialGradient(cx, cy, R * 0.02, cx, cy, R);
    g.addColorStop(0, `rgba(255,248,228,${0.95 * k})`);
    g.addColorStop(0.3, `rgba(222,196,130,${0.85 * k})`);
    g.addColorStop(0.7, `rgba(120,94,42,${0.8 * k})`);
    g.addColorStop(1, 'rgba(22,17,8,1)');
    ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    // reflexos internos da lente (círculos concêntricos suaves)
    ctx.strokeStyle = `rgba(255,240,200,${0.12 * k})`; ctx.lineWidth = 1;
    [0.28, 0.5, 0.74].forEach((f, i) => { ctx.beginPath(); ctx.arc(cx, cy, R * f + Math.sin(tt * 1.3 + i) * 2, 0, TAU); ctx.stroke(); });
    // poeira
    ctx.fillStyle = `rgba(255,250,232,${0.6 * k})`;
    dust.forEach((d) => {
      const x = cx + (((d.x + tt * d.v) % 2) + 2) % 2 * R - R;
      const y = cy + d.y * R + Math.sin(tt * d.s + d.x * 9) * 4;
      ctx.beginPath(); ctx.arc(x, y, d.r, 0, TAU); ctx.fill();
    });
  }

  function flare(cx, cy, R, p, k) {
    // faixa anamórfica que atravessa a lente + fantasmas
    if (k <= 0) return;
    const x = cx - R * 1.6 + R * 3.2 * p;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lg = ctx.createLinearGradient(cx - R * 2, 0, cx + R * 2, 0);
    lg.addColorStop(0, 'rgba(255,230,170,0)'); lg.addColorStop(0.5, `rgba(255,236,190,${0.55 * k})`); lg.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.fillStyle = lg; ctx.fillRect(cx - R * 2, cy - 1.5, R * 4, 3);
    const hg = ctx.createRadialGradient(x, cy, 0, x, cy, R * 0.5);
    hg.addColorStop(0, `rgba(255,246,220,${0.7 * k})`); hg.addColorStop(1, 'rgba(255,246,220,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(x, cy, R * 0.5, R * 0.12, 0, 0, TAU); ctx.fill();
    [0.35, -0.5, 0.8].forEach((f, i) => {
      const gx = cx + (cx - x) * f, gr = R * (0.05 + i * 0.03);
      ctx.strokeStyle = `rgba(212,184,114,${0.35 * k})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(gx, cy, gr, 0, TAU); ctx.stroke();
    });
    ctx.restore();
  }

  function iris(cx, cy, R, open, rot) {
    // máscara opaca com abertura poligonal + arestas das lâminas
    const r = Math.max(0.5, R * open);
    const pts = poly(cx, cy, r, rot);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.005, 0, TAU);
    ctx.moveTo(pts[0][0], pts[0][1]); for (let i = N - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath();
    const bg = ctx.createRadialGradient(cx, cy, r, cx, cy, R);
    bg.addColorStop(0, '#3a3a3d'); bg.addColorStop(0.5, '#1d1d1f'); bg.addColorStop(1, '#0c0c0d');
    ctx.fillStyle = bg; ctx.fill('evenodd');
    // cada lâmina: aresta saindo de um vértice, tangente, até a borda
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    for (let i = 0; i < N; i++) {
      const p = pts[i], q = pts[(i + 1) % N];
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
      const ex = p[0] + (dx / L) * R * 2.2, ey = p[1] + (dy / L) * R * 2.2;
      ctx.strokeStyle = 'rgba(184,154,85,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(ex, ey); ctx.stroke();
      // leve sombreado de cada lâmina para dar volume
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(ex, ey);
      const n = pts[(i + 2) % N];
      const dx2 = n[0] - q[0], dy2 = n[1] - q[1], L2 = Math.hypot(dx2, dy2) || 1;
      ctx.lineTo(q[0] + (dx2 / L2) * R * 2.2, q[1] + (dy2 / L2) * R * 2.2); ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // fio dourado na aresta da abertura
    ctx.strokeStyle = `rgba(212,184,114,${0.35 + 0.4 * (1 - open)})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < N; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.stroke();
  }

  function rings(cx, cy, R, p, rot) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1;
    [1.0, 1.07, 1.24].forEach((k, i) => {
      const pp = clamp(p * 1.4 - i * 0.18);
      ctx.globalAlpha = (0.9 - i * 0.28) * pp;
      ctx.beginPath(); ctx.arc(0, 0, R * k, -Math.PI / 2, -Math.PI / 2 + TAU * pp); ctx.stroke();
    });
    ctx.rotate(rot); ctx.globalAlpha = 0.6 * p;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU, long = i % 6 === 0, r0 = R * 1.24, r1 = r0 + (long ? R * 0.045 : R * 0.022);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
    }
    ctx.restore();
  }


  // ---------- texturas (geradas uma vez) ----------
  let paperTex = null, kraftTex = null;
  function makeTex(base, fibers, n) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    const d = g.getImageData(0, 0, 256, 256);
    for (let i = 0; i < d.data.length; i += 4) { const v = (Math.random() - 0.5) * n; d.data[i] += v; d.data[i + 1] += v; d.data[i + 2] += v * 0.8; }
    g.putImageData(d, 0, 0);
    g.strokeStyle = fibers; g.lineWidth = 0.6;
    for (let i = 0; i < 260; i++) { const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * TAU, l = 3 + Math.random() * 9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    return c;
  }
  function texFill(tex, x, y, W, H, alpha = 1) { ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = ctx.createPattern(tex, 'repeat'); ctx.translate(x, y); ctx.fillRect(0, 0, W, H); ctx.restore(); }
  // carimbo com tinta falhada
  const stampCache = {};
  function stamp(cx, cy, W, label, rot, alpha) { // desenhado à parte e com falhas só na tinta
    const key = label + Math.round(W * dpr);
    let c = stampCache[key];
    if (!c) {
      const sw = W, sh = W * 0.22, pad = W * 0.04; c = document.createElement('canvas'); c.width = Math.ceil((sw + pad * 2) * dpr); c.height = Math.ceil((sh + pad * 2) * dpr);
      const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(sw / 2 + pad, sh / 2 + pad);
      const r = (x, y, ww, hh, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + ww, y, x + ww, y + hh, rad); g.arcTo(x + ww, y + hh, x, y + hh, rad); g.arcTo(x, y + hh, x, y, rad); g.arcTo(x, y, x + ww, y, rad); g.closePath(); };
      g.strokeStyle = 'rgba(176,52,42,0.9)'; g.lineWidth = W * 0.022; r(-sw / 2, -sh / 2, sw, sh, W * 0.02); g.stroke();
      g.lineWidth = W * 0.007; r(-sw / 2 + W * 0.03, -sh / 2 + W * 0.03, sw - W * 0.06, sh - W * 0.06, W * 0.01); g.stroke();
      g.font = font(800, W * 0.125, COND); g.fillStyle = 'rgba(176,52,42,0.92)'; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = `${W * 0.02}px`; g.fillText(label, 0, W * 0.005);
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 260; i++) { const q = hash(i * 7.3 + label.length); g.fillStyle = `rgba(0,0,0,${0.25 + q * 0.6})`; g.beginPath(); g.arc((hash(i * 3.1) - 0.5) * sw, (hash(i * 5.7) - 0.5) * sh, W * (0.002 + q * 0.006), 0, TAU); g.fill(); }
      stampCache[key] = c;
    }
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.globalAlpha *= alpha;
    ctx.drawImage(c, -c.width / dpr / 2, -c.height / dpr / 2, c.width / dpr, c.height / dpr); ctx.restore();
  }

  // ---------- pasta de papel ----------
  function clip(x, y, s) { // clipe de metal
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.12);
    const g = ctx.createLinearGradient(-s * 0.2, 0, s * 0.2, 0); g.addColorStop(0, '#6d6d6a'); g.addColorStop(0.5, '#e9e8e2'); g.addColorStop(1, '#7b7a76');
    ctx.strokeStyle = g; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.12, s * 0.75); ctx.lineTo(-s * 0.12, -s * 0.12); ctx.arc(0, -s * 0.12, s * 0.12, Math.PI, 0); ctx.lineTo(s * 0.12, s * 0.6); ctx.arc(s * 0.04, s * 0.6, s * 0.08, 0, Math.PI); ctx.lineTo(-s * 0.04, 0.05 * s); ctx.stroke();
    ctx.restore();
  }
  function cover(W, H, sx) { // capa (frente) presa na dobra da esquerda (x = 0)
    ctx.save(); ctx.scale(Math.abs(sx) < 0.02 ? 0.02 * Math.sign(sx || 1) : sx, 1);
    const y = -H / 2;
    rr(0, y, W, H, W * 0.02); ctx.save(); ctx.clip();
    texFill(kraftTex, 0, y, W, H);
    const sh = ctx.createLinearGradient(0, y, W, y + H); sh.addColorStop(0, 'rgba(255,230,180,0.10)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = sh; ctx.fillRect(0, y, W, H);
    if (sx > 0) {
      // vinco da dobra e marcas de uso
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(W * 0.035, y, W * 0.006, H);
      ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.beginPath(); ctx.ellipse(W * 0.72, y + H * 0.86, W * 0.18, H * 0.05, 0.3, 0, TAU); ctx.fill();
      // etiqueta branca colada
      const lx = W * 0.16, ly = y + H * 0.12, lw = W * 0.68, lh = H * 0.2;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; ctx.fillStyle = '#ece6d6'; ctx.fillRect(lx, ly, lw, lh); ctx.restore();
      texFill(paperTex, lx, ly, lw, lh, 0.6);
      ctx.fillStyle = 'rgba(33,29,20,0.25)'; [0.42, 0.7].forEach((f) => ctx.fillRect(lx + lw * 0.06, ly + lh * f + lh * 0.18, lw * 0.88, 1));
      text('PROTOCOLO 007', lx + lw / 2, ly + lh * 0.3, { f: font(700, lw * 0.11, '"Courier New", monospace'), c: '#1f1b13' });
      text('ARQUIVO Nº 007 · AGENTE', lx + lw / 2, ly + lh * 0.6, { f: font(600, lw * 0.06, '"Courier New", monospace'), c: '#3a3324' });
      text(data.code.toUpperCase(), lx + lw / 2, ly + lh * 0.86, { f: font(600, lw * 0.065, '"Courier New", monospace'), c: '#3a3324' });
      // emblema impresso em dourado
      const ex = W / 2, ey = y + H * 0.52, er = W * 0.13;
      ctx.strokeStyle = 'rgba(212,184,114,0.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.stroke(); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(ex, ey, er * 0.82, 0, TAU); ctx.stroke();
      text('007', ex, ey + er * 0.05, { f: `italic ${font(600, er * 0.9, SERIF)}`, c: 'rgba(212,184,114,0.9)' });
      stamp(W / 2, y + H * 0.78, W * 0.7, 'CONFIDENCIAL', -0.1, 0.95);
    } else { // verso (por dentro)
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, y, W, H);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; rr(0, y, W, H, W * 0.02); ctx.stroke();
    ctx.restore();
  }
  function glitchDigit(tt) { // o número que aparece enquanto trava
    if (tt < T.c4) return '5'; if (tt < T.c3) return '4';
    if (tt >= T.glitch1) return '3';
    const q = Math.floor(tt * 16), r = hash(q);
    const seq = ['3', '3', '3', '2', '3', '1', '3', '8', '2', '3', '0', '3', '1', '7', '3'];
    return r < 0.18 ? '3' : seq[q % seq.length];
  }
  function phone(x, y, W, H, tt) { // celular deitado na pasta com a contagem
    const gl = tt >= T.c3 ? seg(tt, T.c3, T.c3 + 0.4) : 0;
    // corpo
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = W * 0.12; ctx.shadowOffsetX = W * 0.04; ctx.shadowOffsetY = W * 0.06;
    rr(x, y, W, H, W * 0.14); const bg = ctx.createLinearGradient(x, y, x + W, y); bg.addColorStop(0, '#3b3b3e'); bg.addColorStop(0.08, '#1a1a1c'); bg.addColorStop(0.92, '#1a1a1c'); bg.addColorStop(1, '#4a4a4e'); ctx.fillStyle = bg; ctx.fill(); ctx.restore();
    // botões laterais
    ctx.fillStyle = '#2c2c2f'; ctx.fillRect(x + W - 1, y + H * 0.2, W * 0.025, H * 0.08); ctx.fillRect(x - W * 0.02, y + H * 0.18, W * 0.025, H * 0.05); ctx.fillRect(x - W * 0.02, y + H * 0.26, W * 0.025, H * 0.09);
    // tela
    const m = W * 0.045, sx = x + m, sy = y + m, sw = W - 2 * m, sh = H - 2 * m;
    rr(sx, sy, sw, sh, W * 0.11); ctx.save(); ctx.clip();
    const scr = ctx.createLinearGradient(sx, sy, sx, sy + sh); scr.addColorStop(0, '#121110'); scr.addColorStop(1, '#070707'); ctx.fillStyle = scr; ctx.fillRect(sx, sy, sw, sh);
    const on = easeOut(seg(tt, T.open1 - 0.2, T.c5));
    ctx.globalAlpha = on;
    // barra de status
    text('15:00', sx + sw * 0.12, sy + sh * 0.04, { f: font(600, sw * 0.06, SANS), c: IVORY, al: 'left' });
    ctx.fillStyle = IVORY; ctx.fillRect(sx + sw * 0.76, sy + sh * 0.032, sw * 0.1, sh * 0.016); ctx.fillRect(sx + sw * 0.66, sy + sh * 0.036, sw * 0.012, sh * 0.012); ctx.fillRect(sx + sw * 0.68, sy + sh * 0.032, sw * 0.012, sh * 0.016); ctx.fillRect(sx + sw * 0.70, sy + sh * 0.028, sw * 0.012, sh * 0.02);
    ctx.fillStyle = '#000'; rr(sx + sw * 0.36, sy + sh * 0.02, sw * 0.28, sh * 0.03, sh * 0.015); ctx.fill(); // câmera frontal
    text('MENSAGEM CRIPTOGRAFADA', sx + sw / 2, sy + sh * 0.14, { f: font(600, sw * 0.058, COND), c: GOLD, ls: sw * 0.01 });
    text('Abrindo arquivo em', sx + sw / 2, sy + sh * 0.2, { f: font(500, sw * 0.07, SANS), c: '#aaa79e' });
    const dgt = glitchDigit(tt), fs = sw * 0.78, ny = sy + sh * 0.46;
    const local = tt < T.c4 ? seg(tt, T.c5, T.c4) : tt < T.c3 ? seg(tt, T.c4, T.c3) : 0;
    const hit = tt < T.c3 ? easeOut(seg(local, 0, 0.25)) : 1, sc = 1 + (1 - hit) * 0.35;
    // anel de progresso
    ctx.strokeStyle = 'rgba(184,154,85,0.25)'; ctx.lineWidth = sw * 0.02; ctx.beginPath(); ctx.arc(sx + sw / 2, ny, sw * 0.36, 0, TAU); ctx.stroke();
    const prog = tt < T.c3 ? (tt < T.c4 ? 0 : 1) / 5 + local / 5 : 2 / 5 + (gl > 0 ? (hash(Math.floor(tt * 10)) - 0.5) * 0.3 : 0);
    ctx.strokeStyle = gl > 0 && Math.floor(tt * 10) % 2 ? RED : GOLD_HI; ctx.beginPath(); ctx.arc(sx + sw / 2, ny, sw * 0.36, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - prog)); ctx.stroke();
    ctx.save(); ctx.translate(sx + sw / 2, ny); ctx.scale(sc, sc);
    if (gl > 0) { const o = sw * 0.03 * (0.5 + hash(Math.floor(tt * 20)) * 1.5) * gl; text(dgt, -o, 0, { f: font(700, fs * 0.55, COND), c: 'rgba(230,60,50,0.8)' }); text(dgt, o, 0, { f: font(700, fs * 0.55, COND), c: 'rgba(40,190,210,0.7)' }); }
    text(dgt, 0, 0, { f: font(700, fs * 0.55, COND), c: '#f1e7cc', a: hit });
    ctx.restore();
    text('segundos', sx + sw / 2, sy + sh * 0.66, { f: font(500, sw * 0.065, SANS), c: '#aaa79e' });
    if (gl > 0) {
      text(hash(Math.floor(tt * 5)) > 0.5 ? 'SINAL INVADIDO' : 'ERRO · ERRO · ERRO', sx + sw / 2, sy + sh * 0.76, { f: font(700, sw * 0.075, COND), c: RED, ls: sw * 0.01, a: Math.floor(tt * 8) % 2 ? 1 : 0.4 });
      // faixas de cor na tela travada
      const q = Math.floor(tt * 14);
      for (let i = 0; i < 4; i++) { if (hash(q * 7 + i) < 0.5) continue; ctx.fillStyle = ['rgba(230,60,50,0.35)', 'rgba(40,190,210,0.3)', 'rgba(255,255,255,0.25)', 'rgba(184,154,85,0.4)'][i]; ctx.fillRect(sx, sy + hash(q * 11 + i) * sh, sw, sh * (0.01 + hash(q * 13 + i) * 0.05)); }
      if (hash(q * 17) < 0.07 * gl) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(sx, sy, sw, sh); }
    }
    ctx.globalAlpha = 1;
    // reflexo do vidro
    const rf = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh); rf.addColorStop(0, 'rgba(255,255,255,0.10)'); rf.addColorStop(0.35, 'rgba(255,255,255,0.02)'); rf.addColorStop(0.36, 'rgba(255,255,255,0)'); ctx.fillStyle = rf; ctx.fillRect(sx, sy, sw, sh);
    ctx.restore();
  }
  function folder(tt, cx, cy, U) {
    const out = 1 - easeIO(seg(tt, T.glitch1 - 0.25, T.glitch1 + 0.35)); if (out <= 0) return;
    const W = Math.min(w * 0.82, U * 0.88), H = W * 1.3;
    const inP = back(seg(tt, 0.05, 0.75)), a = clamp(seg(tt, 0.05, 0.35)) * out;
    // depois de abrir, a câmera chega perto do celular
    const zoom = 1 + 0.28 * easeIO(seg(tt, T.open1 - 0.3, T.c5 + 0.3));
    const float = Math.sin(tt * 1.6) * U * 0.006 * (1 - seg(tt, T.open0, T.open1));
    // o celular treme quando trava (vibrando)
    const vib = tt > T.c3 && tt < T.glitch1 ? (hash(Math.floor(tt * 40)) - 0.5) * U * 0.012 : 0;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy + float + H * 0.06 * (zoom - 1)); const sc = (0.7 + 0.3 * inP) * zoom * (0.7 + 0.3 * out); ctx.scale(sc, sc); ctx.rotate(-0.03);
    const x = -W / 2, y = -H / 2;
    // aba e fundo (parte de dentro da pasta)
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    rr(x + W * 0.58, y - H * 0.05, W * 0.36, H * 0.09, W * 0.02); ctx.fillStyle = '#7a6440'; ctx.fill();
    rr(x, y, W, H, W * 0.02); ctx.fillStyle = '#6e5a39'; ctx.fill(); ctx.restore();
    texFill(kraftTex, x + W * 0.58, y - H * 0.05, W * 0.36, H * 0.07, 0.9);
    ctx.save(); rr(x, y, W, H, W * 0.02); ctx.clip(); texFill(kraftTex, x, y, W, H); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, y, W, H); ctx.restore();
    text('Nº 007', x + W * 0.76, y - H * 0.015, { f: font(700, W * 0.045, '"Courier New", monospace'), c: '#2a2316' });
    // folha datilografada com clipe
    const px = x + W * 0.07, py = y + H * 0.04, PW = W * 0.86, PH = H * 0.92;
    ctx.save(); ctx.translate(px + PW / 2, py + PH / 2); ctx.rotate(0.015); ctx.translate(-(px + PW / 2), -(py + PH / 2));
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; ctx.fillStyle = '#e9e3d1'; ctx.fillRect(px, py, PW, PH); ctx.restore();
    texFill(paperTex, px, py, PW, PH, 0.7);
    text('PROTOCOLO 007 · RELATÓRIO DE MISSÃO', px + PW / 2, py + PH * 0.05, { f: font(700, PW * 0.04, '"Courier New", monospace'), c: '#2a2418' });
    ctx.fillStyle = 'rgba(42,36,24,0.55)'; for (let i = 0; i < 16; i++) { const lw = PW * (0.55 + hash(i * 3.3) * 0.3); ctx.fillRect(px + PW * 0.08, py + PH * (0.1 + i * 0.052), lw, PH * 0.008); if (i % 5 === 3) { ctx.fillStyle = '#16130c'; ctx.fillRect(px + PW * 0.3, py + PH * (0.1 + i * 0.052) - PH * 0.006, PW * 0.35, PH * 0.02); ctx.fillStyle = 'rgba(42,36,24,0.55)'; } }
    stamp(px + PW * 0.7, py + PH * 0.9, PW * 0.42, 'SECRETO', 0.12, 0.7);
    ctx.restore();
    clip(px + PW * 0.18, py - H * 0.005, W * 0.16);
    // celular
    const phW = W * 0.5, phH = phW * 2.05;
    ctx.save(); ctx.translate(vib, vib * 0.6); ctx.translate(x + W / 2, y + H * 0.53); ctx.rotate(0.05); phone(-phW / 2, -phH / 2, phW, phH, tt); ctx.restore();
    // capa abrindo
    const op = easeIO(seg(tt, T.open0, T.open1)), sx = Math.cos(op * Math.PI);
    if (op < 1) { ctx.save(); ctx.translate(x, 0); cover(W, H, sx); ctx.restore(); if (op > 0) { ctx.fillStyle = `rgba(0,0,0,${0.35 * Math.sin(op * Math.PI)})`; rr(x, y, W, H, W * 0.02); ctx.fill(); } }
    ctx.restore();
  }

  // ---------- travamento da tela inteira ----------
  let buf = null;
  function glitchFx(tt) {
    const g = seg(tt, T.c3, T.c3 + 0.4) * (1 - seg(tt, T.glitch1 - 0.15, T.glitch1));
    if (g <= 0) return;
    const q = Math.floor(tt * 18), W = canvas.width, H = canvas.height;
    if (!buf) buf = document.createElement('canvas');
    if (buf.width !== W || buf.height !== H) { buf.width = W; buf.height = H; }
    const b = buf.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H); b.drawImage(canvas, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (hash(q * 3.1) < 0.15 * g) { const dy = (hash(q) - 0.5) * H * 0.08; ctx.drawImage(buf, 0, dy); }
    const n = Math.floor(2 + 7 * g * hash(q + 7));
    for (let i = 0; i < n; i++) { const sy = hash(q * 13 + i) * H, sh = (0.01 + hash(q * 17 + i) * 0.05) * H, dx = (hash(q * 19 + i) - 0.5) * W * 0.14 * g; ctx.drawImage(buf, 0, sy, W, sh, dx, sy, W, sh); }
    ctx.fillStyle = `rgba(0,0,0,${0.25 * g})`; for (let y = (q * 3) % 5; y < H; y += 5 * dpr) ctx.fillRect(0, y, W, dpr);
    ctx.restore();
  }

  // ---------- credencial no porta-crachá ----------
  function photoBox(x, y, W, H) {
    rr(x, y, W, H, 3); ctx.fillStyle = '#1d1b16'; ctx.fill(); ctx.save(); ctx.clip();
    if (data.photo && data.photo.complete && data.photo.naturalWidth) {
      const im = data.photo, r = Math.max(W / im.naturalWidth, H / im.naturalHeight);
      ctx.drawImage(im, x + (W - im.naturalWidth * r) / 2, y + (H - im.naturalHeight * r) / 2.6, im.naturalWidth * r, im.naturalHeight * r);
    } else {
      ctx.fillStyle = '#3a362c'; ctx.beginPath(); ctx.arc(x + W / 2, y + H * 0.38, W * 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + W / 2, y + H * 1.02, W * 0.42, H * 0.38, 0, 0, TAU); ctx.fill();
    }
    ctx.restore(); ctx.strokeStyle = 'rgba(125,97,40,0.8)'; ctx.lineWidth = 1; rr(x, y, W, H, 3); ctx.stroke();
  }
  function credCard(tt, cx, cy, U) {
    if (tt < T.cred - 0.05 || tt > T.title + 0.1) return;
    const W = Math.min(w * 0.84, U * 0.9), H = W * 0.66; // cartão deitado, como um crachá
    const inP = back(seg(tt, T.cred - 0.05, T.cred + 0.55)), out = easeIO(seg(tt, T.title - 0.55, T.title));
    const sway = Math.sin((tt - T.cred) * 2.2) * 0.025 * (1 - seg(tt, T.cred, T.cred + 2));
    ctx.save(); ctx.globalAlpha = clamp(seg(tt, T.cred - 0.05, T.cred + 0.15)) * (1 - out);
    ctx.translate(cx, cy - H * 0.9 * (1 - inP)); const sc = 1 - out * 0.35; ctx.scale(sc, sc); ctx.translate(0, -H * 0.62); ctx.rotate(sway); ctx.translate(0, H * 0.62);
    // presilha de metal
    const mg = ctx.createLinearGradient(-W * 0.06, 0, W * 0.06, 0); mg.addColorStop(0, '#6f6e6a'); mg.addColorStop(0.5, '#f0efe9'); mg.addColorStop(1, '#73726e');
    ctx.fillStyle = mg; rr(-W * 0.05, -H * 0.86, W * 0.1, H * 0.26, W * 0.02); ctx.fill();
    ctx.fillStyle = '#2b2b2b'; for (let i = 0; i < 5; i++) ctx.fillRect(-W * 0.03, -H * 0.82 + i * H * 0.03, W * 0.06, H * 0.008);
    // capa plástica transparente
    const sw = W * 1.06, sh = H * 1.14, sy = -sh / 2 - H * 0.04;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
    rr(-sw / 2, sy, sw, sh, W * 0.04); ctx.fillStyle = 'rgba(220,225,230,0.16)'; ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2; rr(-sw / 2, sy, sw, sh, W * 0.04); ctx.stroke();
    ctx.fillStyle = '#0b0b0b'; rr(-W * 0.09, sy + sh * 0.035, W * 0.18, sh * 0.05, sh * 0.025); ctx.fill(); // furo
    // cartão
    const x = -W / 2, y = -H / 2 + sh * 0.06;
    rr(x, y, W, H, W * 0.025); const cg = ctx.createLinearGradient(x, y, x + W, y + H); cg.addColorStop(0, '#f1ebd9'); cg.addColorStop(1, '#ddd3b8'); ctx.fillStyle = cg; ctx.fill();
    ctx.save(); rr(x, y, W, H, W * 0.025); ctx.clip(); texFill(paperTex, x, y, W, H, 0.4);
    // guilhoché
    ctx.strokeStyle = 'rgba(154,122,53,0.16)'; ctx.lineWidth = 0.7; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.ellipse(x + W * 0.78, y + H * 0.6, W * (0.08 + i * 0.03), H * (0.06 + i * 0.025), 0.4, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = '#1e1a11'; ctx.fillRect(x, y, W, H * 0.17);
    ctx.restore();
    const ink = '#211d14';
    text('PROTOCOLO 007', x + W * 0.05, y + H * 0.085, { f: font(600, W * 0.048, SERIF), c: GOLD_HI, al: 'left', ls: W * 0.006 });
    text('CREDENCIAL DE AGENTE', x + W * 0.95, y + H * 0.085, { f: font(700, W * 0.026, COND), c: GOLD, al: 'right', ls: W * 0.004 });
    const fx = x + W * 0.05, fy = y + H * 0.24, fh = H * 0.64, fw = fh * 0.75; photoBox(fx, fy, fw, fh);
    const lx = fx + fw + W * 0.05, lab = (l, v, yy) => { text(l, lx, yy, { f: font(600, W * 0.026, COND), c: '#6b5a33', al: 'left', ls: W * 0.006 }); text(v, lx, yy + H * 0.075, { f: font(600, W * 0.045, SANS), c: ink, al: 'left' }); };
    lab('CODINOME', data.code, fy + H * 0.02); lab('PATENTE', data.rank, fy + H * 0.2); lab('EMISSÃO', data.date, fy + H * 0.38);
    if (data.op) { ctx.fillStyle = `rgb(${data.opRgb})`; ctx.beginPath(); ctx.arc(lx + W * 0.012, fy + H * 0.6, W * 0.012, 0, TAU); ctx.fill(); text(`HOJE: OP. ${data.op}`, lx + W * 0.034, fy + H * 0.6, { f: font(700, W * 0.032, COND), c: ink, al: 'left', ls: W * 0.006 }); }
    else text('HOJE: DESCANSO', lx, fy + H * 0.6, { f: font(700, W * 0.032, COND), c: ink, al: 'left', ls: W * 0.006 });
    // selo dourado
    const ex = x + W * 0.86, ey = y + H * 0.72; ctx.strokeStyle = 'rgba(154,122,53,0.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(ex, ey, W * 0.07, 0, TAU); ctx.stroke();
    text('007', ex, ey, { f: `italic ${font(600, W * 0.055, SERIF)}`, c: 'rgba(154,122,53,0.9)' });
    stamp(x + W * 0.8, y + H * 0.9, W * 0.3, 'APROVADO', -0.12, clamp(seg(tt, T.cred + 0.9, T.cred + 1.05)) * 0.85);
    // reflexo do plástico
    ctx.save(); rr(-sw / 2, sy, sw, sh, W * 0.04); ctx.clip(); ctx.globalCompositeOperation = 'screen';
    const gx = -sw + ((tt - T.cred) / 1.6) * sw * 2; const rg = ctx.createLinearGradient(gx, sy, gx + sw * 0.4, sy + sh); rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.22)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(-sw / 2, sy, sw, sh); ctx.restore();
    ctx.restore();
  }

  // legenda curta que explica cada parte
  function caption(tt, cx, U) {
    const C = [[0.2, T.open0, 'Arquivo confidencial'], [T.open0, T.c5, 'Abrindo a pasta'], [T.c5, T.c3, 'Mensagem no celular: contagem'], [T.c3, T.glitch1, 'Sinal invadido'],
      [I0 + 0.2, I0 + IT.close1 * IK, 'Câmera de reconhecimento'], [T.cred, T.title - 0.4, 'Agente identificado']];
    const c = C.find(([a, b]) => tt >= a && tt < b); if (!c) return;
    const k = Math.min(seg(tt, c[0], c[0] + 0.25), 1 - seg(tt, c[1] - 0.2, c[1]));
    const y = h - Math.max(84, h * 0.14);
    text(c[2].toUpperCase(), cx, y, { f: font(600, Math.max(13, U * 0.042), COND), c: c[2] === 'Sinal invadido' ? '#e06a5c' : GOLD_HI, a: k, ls: U * 0.012 });
    ctx.fillStyle = `rgba(184,154,85,${0.5 * k})`; ctx.fillRect(cx - U * 0.08, y + U * 0.035, U * 0.16, 1);
  }

  // ---------- lente da câmera (a parte que já existia), em tempo local tl ----------
  function barrel(cx, cy, R, p) { // anel de metal da lente
    if (p <= 0) return;
    ctx.save(); ctx.globalAlpha *= p;
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.2, cx, cy, R * 1.22);
    g.addColorStop(0, '#5a5a5e'); g.addColorStop(0.7, '#26262a'); g.addColorStop(0.86, '#3d3d42'); g.addColorStop(1, '#141416');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.2, 0, TAU); ctx.arc(cx, cy, R * 0.99, 0, TAU, true); ctx.fill();
    // recartilhado
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1;
    for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 1.12, cy + Math.sin(a) * R * 1.12); ctx.lineTo(cx + Math.cos(a) * R * 1.19, cy + Math.sin(a) * R * 1.19); ctx.stroke(); }
    // gravação no anel
    ctx.save(); ctx.translate(cx, cy); ctx.font = font(600, R * 0.055, COND); ctx.fillStyle = 'rgba(232,230,223,0.75)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = 'PROTOCOLO 007 · LENTE 50 mm · 1:1.4 · ', r0 = R * 1.055;
    [...label].forEach((ch, i) => { const a = -Math.PI / 2 + (i - label.length / 2) * 0.052; ctx.save(); ctx.rotate(a + Math.PI / 2); ctx.fillText(ch, 0, -r0); ctx.restore(); });
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R * 1.2, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    ctx.restore();
  }
  function glass(cx, cy, R, p) { // reflexos coloridos do vidro
    if (p <= 0) return;
    ctx.save(); ctx.globalAlpha *= p; ctx.globalCompositeOperation = 'screen';
    [['rgba(140,90,220,0.35)', 0.82, 3.6, 4.4], ['rgba(80,200,140,0.28)', 0.62, 0.4, 1.1], ['rgba(255,255,255,0.3)', 0.9, 3.9, 4.2]].forEach(([c, f, a0, a1]) => { ctx.strokeStyle = c; ctx.lineWidth = R * 0.03; ctx.beginPath(); ctx.arc(cx, cy, R * f, a0, a1); ctx.stroke(); });
    ctx.restore();
  }
  function irisScene(tl, cx, cy, R, a) {
    if (tl < 0) return;
    ctx.save(); ctx.globalAlpha = a;
    const pc = easeOut(seg(tl, 0.15, IT.cross));
    ctx.strokeStyle = 'rgba(184,154,85,0.5)'; ctx.lineWidth = 1;
    const L = Math.max(w, h);
    ctx.beginPath();
    ctx.moveTo(cx - L * pc * 0.5, cy); ctx.lineTo(cx - R * 1.32, cy); ctx.moveTo(cx + R * 1.32, cy); ctx.lineTo(cx + L * pc * 0.5, cy);
    ctx.moveTo(cx, cy - L * pc * 0.5); ctx.lineTo(cx, cy - R * 1.32); ctx.moveTo(cx, cy + R * 1.32); ctx.lineTo(cx, cy + L * pc * 0.5);
    ctx.stroke();
    const opening = easeIO(seg(tl, IT.open0, IT.open1)), closing = easeIO(seg(tl, IT.close0, IT.close1));
    const breathe = tl > IT.open1 && tl < IT.close0 ? 0.03 * Math.sin((tl - IT.open1) * 3) : 0;
    const open = tl < IT.close0 ? opening * (0.94 + breathe) : 0.94 * (1 - closing);
    const rot = 0.9 * (1 - open) + tl * 0.02;
    rings(cx, cy, R, easeOut(seg(tl, 0.05, IT.cross + 0.4)), tl * 0.05);
    if (open > 0.003) {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
      light(cx, cy, R, tl, clamp(open * 1.3));
      flare(cx, cy, R, seg(tl, IT.flare0, IT.flare1), Math.sin(seg(tl, IT.flare0, IT.flare1) * Math.PI));
      ctx.restore();
    }
    if (tl > 0.3 && tl < IT.title + 0.2) iris(cx, cy, R, open, rot);
    const bp = easeOut(seg(tl, 0, 0.6)) * (1 - seg(tl, IT.close1, IT.close1 + 0.6));
    barrel(cx, cy, R, bp); glass(cx, cy, R, bp);
    const fl = seg(tl, IT.close1 - 0.15, IT.close1 + 0.55);
    if (fl > 0 && fl < 1) {
      const k = Math.sin(fl * Math.PI);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.9);
      g.addColorStop(0, `rgba(255,250,236,${0.95 * k})`); g.addColorStop(0.25, `rgba(240,214,150,${0.55 * k})`); g.addColorStop(1, 'rgba(9,9,9,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(255,236,190,${0.6 * k})`; ctx.fillRect(0, cy - 1, w, 2);
    }
    if (tl > IT.title) {
      const b = 0.5 + 0.5 * Math.sin((tl - IT.title) * 1.2);
      ctx.strokeStyle = `rgba(184,154,85,${0.1 + 0.1 * b})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R + b * 4, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function frame(tt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#090909'; ctx.fillRect(0, 0, w, h);
    const portrait = h > w, U = Math.min(w, h * 0.62);
    const cx = w / 2, cy = h * (portrait ? 0.42 : 0.5);
    // tremor no travamento
    const gsh = seg(tt, T.c3, T.c3 + 0.3) * (1 - seg(tt, T.glitch1 - 0.2, T.glitch1));
    const jx = gsh ? (hash(Math.floor(tt * 30)) - 0.5) * U * 0.03 * gsh : 0, jy = gsh ? (hash(Math.floor(tt * 30) + 5) - 0.5) * U * 0.02 * gsh : 0;
    const vg = ctx.createRadialGradient(cx, cy, U * 0.2, cx, cy, Math.max(w, h) * 0.75); vg.addColorStop(0, 'rgba(184,154,85,0.07)'); vg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    const R = Math.min(w * 0.4, h * (portrait ? 0.28 : 0.38));
    irisScene((tt - I0) / IK, cx, cy, R, clamp(seg(tt, I0 - 0.1, I0 + 0.5)));
    folder(tt, cx + jx, cy + jy, U);
    glitchFx(tt);
    credCard(tt, cx, cy, U);
    caption(tt, cx, U);
    if (grain) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'screen';
      const ox = (Math.random() * 128) | 0, oy = (Math.random() * 128) | 0;
      ctx.save(); ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, w + 128, h + 128); ctx.restore();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  const BEATS = [['appear', 0.08], ['open', T.open0], ['c5', T.c5], ['c4', T.c4], ['c3', T.c3], ['glitch', T.c3 + 0.12],
    ...[0.35, 0.6, 0.8, 1.05, 1.2, 1.45, 1.7, 1.95].map((d, i) => [`g${i}`, T.c3 + d]), ['iris', I0 + IT.open0 * IK], ['boom', I0 + IT.close1 * IK], ['cred', T.cred + 0.05]];
  function loop(now) {
    const tt = (now - t0) / 1000 + offset;
    frame(tt);
    BEATS.forEach(([n, at]) => { if (tt >= at && !beats[n]) { beats[n] = 1; if (tt - at < 0.4) onBeat(n); } });
    if (tt >= T.title && !titleShown) { titleShown = true; onTitle(); }
    if (running) raf = requestAnimationFrame(loop);
  }

  return {
    T,
    init(cv, cb, beatCb) {
      canvas = cv; ctx = cv.getContext('2d'); onTitle = cb; if (beatCb) onBeat = beatCb;
      grain = makeGrain(); paperTex = makeTex('#e9e3d1', 'rgba(120,100,60,0.12)', 14); kraftTex = makeTex('#8a7148', 'rgba(60,40,15,0.25)', 22);
      dust = Array.from({ length: 36 }, () => ({ x: Math.random() * 2, y: -0.9 + Math.random() * 1.8, v: 0.012 + Math.random() * 0.02, s: 0.5 + Math.random() * 1.5, r: 0.6 + Math.random() * 1.3 }));
      resize(); window.addEventListener('resize', () => { resize(); if (!running) frame(T.title + 1); });
    },
    setData(d) { // dados do agente para a credencial
      Object.assign(data, d);
      if (d.photo && typeof d.photo === 'string') { const im = new Image(); im.src = d.photo; data.photo = im; }
    },
    play() { if (running) return; running = true; t0 = performance.now(); offset = 0; raf = requestAnimationFrame(loop); },
    skip() { BEATS.forEach(([n]) => { beats[n] = 1; }); offset = T.title + 0.6 - (performance.now() - t0) / 1000; if (!titleShown) { titleShown = true; onTitle(true); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    still(s) { frame(s); },
    isDone() { return titleShown; }
  };
})();
