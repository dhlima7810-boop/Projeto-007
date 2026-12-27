/* ===== Abertura: contagem regressiva + dossiê do agente =====
   0,0–1,8  o sistema liga: linha que acende, varredura, "Acesso autorizado · Agente X"
   1,8–4,2  contagem 3, 2, 1 (cada número bate na tela e a tela treme)
   4,2–4,5  zero: clarão
   4,5–7,3  dossiê: pasta abre, carimbo CONFIDENCIAL, páginas viram, missão do dia
   7,3–7,9  a pasta se fecha no centro e o título aparece */
const Opening = (() => {
  const GOLD = '#b89a55', GOLD_HI = '#d4b872', IVORY = '#e8e6df', RED = '#c8574b';
  const TAU = Math.PI * 2;
  const T = { boot: 0.9, auth: 1.0, c3: 1.8, c2: 2.6, c1: 3.4, zero: 4.2, doss: 4.5, stamp: 5.2, flip1: 5.9, flip2: 6.4, close: 7.3, title: 7.9 };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const easeOut = (t) => 1 - Math.pow(1 - t, 4);
  const easeIO = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
  const back = (t) => { const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const SERIF = '"Cormorant Garamond", Georgia, serif', COND = '"Barlow Condensed", "Arial Narrow", sans-serif', SANS = 'Inter, system-ui, sans-serif';

  let canvas, ctx, w = 0, h = 0, dpr = 1, raf = 0, t0 = 0, offset = 0, running = false;
  let onTitle = () => {}, onBeat = () => {}, titleShown = false, grain = null, beats = {}, sparks = [];
  const data = { code: 'AGENTE', rank: 'Recruta', photo: null, op: null, opRgb: '184,154,85', mission: 'Treino em casa', city: '', date: '' };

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

  // ---------- cenas ----------
  function boot(tt, cx, cy, U) {
    // linha de tubo de TV que acende e abre
    const on = easeOut(seg(tt, 0.05, 0.5)), open = easeIO(seg(tt, 0.4, 0.9)), out = 1 - seg(tt, T.c3 - 0.15, T.c3);
    if (out <= 0) return;
    ctx.save(); ctx.globalAlpha = out;
    const lw = w * on, lh = Math.max(2, h * 0.7 * open);
    const g = ctx.createLinearGradient(0, cy - lh / 2, 0, cy + lh / 2);
    g.addColorStop(0, 'rgba(184,154,85,0)'); g.addColorStop(0.5, `rgba(184,154,85,${0.1 + 0.25 * (1 - open)})`); g.addColorStop(1, 'rgba(184,154,85,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - lw / 2, cy - lh / 2, lw, lh);
    ctx.fillStyle = `rgba(255,240,200,${0.9 * (1 - open * 0.8)})`; ctx.fillRect(cx - lw / 2, cy - 1, lw, 2);
    // linhas de varredura
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = (tt * 60) % 4; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    // barra de leitura que desce
    const sy = cy - U * 0.55 + ((tt - 0.5) % 1.2) / 1.2 * U * 1.1;
    if (tt > 0.5) { ctx.fillStyle = 'rgba(212,184,114,0.35)'; ctx.fillRect(cx - U * 0.42, sy, U * 0.84, 2); }
    // textos
    const typed = (s, a, b) => s.slice(0, Math.floor(s.length * seg(tt, a, b)));
    text(typed('PROTOCOLO 007 · SISTEMA INICIANDO', 0.5, 1.0), cx, cy - U * 0.32, { f: font(600, U * 0.042, COND), c: GOLD, ls: U * 0.008 });
    const auth = seg(tt, T.auth, T.auth + 0.25);
    if (auth > 0) {
      const blink = tt < T.auth + 0.45 ? (Math.floor(tt * 12) % 2 ? 1 : 0.35) : 1;
      text('ACESSO AUTORIZADO', cx, cy - U * 0.06, { f: font(700, U * 0.085, COND), c: IVORY, a: auth * blink, ls: U * 0.02 });
      text(typed(`AGENTE ${data.code.toUpperCase()}`, T.auth + 0.2, T.auth + 0.6), cx, cy + U * 0.06, { f: font(500, U * 0.07, SERIF), c: GOLD_HI, ls: U * 0.012 });
      const p = easeOut(auth), bw = U * 0.86 * p, bh = U * 0.3;
      ctx.strokeStyle = `rgba(184,154,85,${0.6 * auth})`; ctx.lineWidth = 1; ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
    }
    ctx.restore();
  }

  function countdown(tt, cx, cy, U) {
    const nums = [[3, T.c3, T.c2], [2, T.c2, T.c1], [1, T.c1, T.zero]];
    nums.forEach(([n, a, b]) => {
      if (tt < a || tt >= b) return;
      const p = seg(tt, a, b), hit = easeOut(seg(tt, a, a + 0.22));
      ctx.save(); ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(184,154,85,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, U * 0.36, 0, TAU); ctx.stroke();
      ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, U * 0.36, -Math.PI / 2, -Math.PI / 2 + TAU * easeIO(p)); ctx.stroke();
      ctx.strokeStyle = 'rgba(184,154,85,0.6)'; ctx.lineWidth = 1;
      for (let i = 0; i < 60; i++) { const ang = i / 60 * TAU, r0 = U * 0.4, r1 = r0 + (i % 5 ? U * 0.015 : U * 0.035); ctx.beginPath(); ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0); ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1); ctx.stroke(); }
      const wv = seg(tt, a, a + 0.5);
      if (wv < 1) { ctx.strokeStyle = `rgba(255,236,190,${(1 - wv) * 0.7})`; ctx.lineWidth = 2 * (1 - wv) + 0.5; ctx.beginPath(); ctx.arc(0, 0, U * (0.36 + wv * 0.5), 0, TAU); ctx.stroke(); }
      ctx.restore();
      const sc = 1 + (1 - hit) * 1.4, al = Math.min(1, hit * 1.6) * (1 - seg(tt, b - 0.12, b));
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
      ctx.shadowColor = 'rgba(212,184,114,0.55)'; ctx.shadowBlur = U * 0.08 * (1 - p * 0.6);
      text(String(n), 0, U * 0.02, { f: `italic ${font(500, U * 0.5, SERIF)}`, c: GOLD_HI, a: al });
      ctx.restore();
      text('A MISSÃO COMEÇA EM', cx, cy - U * 0.5, { f: font(600, U * 0.04, COND), c: GOLD, a: 0.85, ls: U * 0.012 });
    });
  }

  function zeroFlash(tt, cx, cy) {
    const p = seg(tt, T.zero, T.doss + 0.25); if (p <= 0 || p >= 1) return;
    const a = Math.sin(p * Math.PI);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.9);
    g.addColorStop(0, `rgba(255,250,236,${a})`); g.addColorStop(0.3, `rgba(240,214,150,${0.6 * a})`); g.addColorStop(1, 'rgba(9,9,9,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }

  function sparksAt(tt, a, cx, cy, U) { // faíscas que saem do carimbo
    const p = seg(tt, a, a + 0.8); if (p <= 0 || p >= 1) return;
    if (!sparks.length) sparks = Array.from({ length: 46 }, () => ({ a: Math.random() * TAU, v: 0.3 + Math.random(), r: 0.8 + Math.random() * 1.6 }));
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    sparks.forEach((s) => { const d = U * (0.08 + easeOut(p) * 0.55 * s.v); ctx.fillStyle = `rgba(255,220,160,${1 - p})`; ctx.beginPath(); ctx.arc(cx + Math.cos(s.a) * d, cy + Math.sin(s.a) * d + p * p * U * 0.15, s.r, 0, TAU); ctx.fill(); });
    ctx.restore();
  }

  function photoBox(x, y, W, H) {
    ctx.save();
    rr(x, y, W, H, 3); ctx.fillStyle = '#1d1b16'; ctx.fill(); ctx.save(); ctx.clip();
    if (data.photo && data.photo.complete && data.photo.naturalWidth) {
      const im = data.photo, r = Math.max(W / im.naturalWidth, H / im.naturalHeight);
      ctx.filter = 'grayscale(0.6) contrast(1.1) sepia(0.3)';
      ctx.drawImage(im, x + (W - im.naturalWidth * r) / 2, y + (H - im.naturalHeight * r) / 2.6, im.naturalWidth * r, im.naturalHeight * r);
      ctx.filter = 'none';
    } else { // silhueta
      ctx.fillStyle = '#3a362c'; ctx.beginPath(); ctx.arc(x + W / 2, y + H * 0.38, W * 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + W / 2, y + H * 1.02, W * 0.42, H * 0.38, 0, 0, TAU); ctx.fill();
    }
    ctx.restore(); ctx.strokeStyle = 'rgba(125,97,40,0.8)'; ctx.lineWidth = 1; rr(x, y, W, H, 3); ctx.stroke();
    ctx.restore();
  }

  function dossier(tt, cx, cy, U) {
    if (tt < T.doss || tt > T.title + 0.3) return;
    const inP = back(seg(tt, T.doss, T.doss + 0.55)), cl = easeIO(seg(tt, T.close, T.title));
    const W = Math.min(w * 0.86, U * 0.95), H = W * 1.25;
    const s = (0.6 + 0.4 * inP) * (1 - cl * 0.92), a = clamp(seg(tt, T.doss, T.doss + 0.2)) * (1 - seg(tt, T.title - 0.25, T.title));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.rotate((1 - inP) * -0.08 + cl * 0.3); ctx.globalAlpha = a;
    const x = -W / 2, y = -H / 2;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    rr(x + W * 0.06, y - H * 0.045, W * 0.34, H * 0.08, 6); ctx.fillStyle = '#2b2519'; ctx.fill();
    rr(x, y, W, H, 8); const fg = ctx.createLinearGradient(x, y, x + W, y + H); fg.addColorStop(0, '#2e281b'); fg.addColorStop(1, '#17140d'); ctx.fillStyle = fg; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(184,154,85,0.45)'; ctx.lineWidth = 1; rr(x, y, W, H, 8); ctx.stroke();
    text('DOSSIÊ · AGENTE', x + W * 0.23, y - H * 0.005, { f: font(700, W * 0.032, COND), c: GOLD, ls: W * 0.006 });

    // folha marfim com os dados
    const px = x + W * 0.06, py = y + H * 0.05, PW = W * 0.88, PH = H * 0.9;
    rr(px, py, PW, PH, 4); const pg = ctx.createLinearGradient(px, py, px, py + PH); pg.addColorStop(0, '#ece6d4'); pg.addColorStop(1, '#ddd4bc'); ctx.fillStyle = pg; ctx.fill();
    const ink = '#211d14';
    text('PROTOCOLO 007', px + PW / 2, py + PH * 0.07, { f: font(600, PW * 0.075, SERIF), c: ink, ls: PW * 0.01 });
    text('ARQUIVO DO AGENTE · USO RESTRITO', px + PW / 2, py + PH * 0.125, { f: font(600, PW * 0.032, COND), c: '#7d6128', ls: PW * 0.008 });
    ctx.fillStyle = 'rgba(33,29,20,0.35)'; ctx.fillRect(px + PW * 0.08, py + PH * 0.16, PW * 0.84, 1);
    const fx = px + PW * 0.08, fy = py + PH * 0.2, fw = PW * 0.3, fh = fw * 4 / 3;
    photoBox(fx, fy, fw, fh);
    const lx = fx + fw + PW * 0.06, lab = (l, v, yy) => { text(l, lx, yy, { f: font(600, PW * 0.03, COND), c: '#6b5a33', al: 'left', ls: PW * 0.006 }); text(v, lx, yy + PW * 0.05, { f: font(600, PW * 0.05, SANS), c: ink, al: 'left' }); };
    lab('CODINOME', data.code, fy + PW * 0.02); lab('PATENTE', data.rank, fy + PW * 0.15); lab('EMISSÃO', data.date, fy + PW * 0.28);
    // missão do dia (aparece depois das páginas virarem)
    const mp = easeOut(seg(tt, T.flip2 + 0.15, T.flip2 + 0.55));
    const my = fy + fh + PH * 0.07;
    ctx.fillStyle = 'rgba(33,29,20,0.35)'; ctx.fillRect(px + PW * 0.08, my - PH * 0.025, PW * 0.84, 1);
    text('MISSÃO DE HOJE', px + PW * 0.08, my + PH * 0.01, { f: font(700, PW * 0.034, COND), c: '#6b5a33', al: 'left', ls: PW * 0.008, a: mp });
    if (data.op) {
      ctx.save(); ctx.globalAlpha *= mp; ctx.fillStyle = `rgb(${data.opRgb})`; ctx.beginPath(); ctx.arc(px + PW * 0.1, my + PH * 0.075, PW * 0.018, 0, TAU); ctx.fill(); ctx.restore();
      text(`OP. ${data.op}`, px + PW * 0.14, my + PH * 0.075, { f: font(600, PW * 0.085, SERIF), c: ink, al: 'left', a: mp, ls: PW * 0.006 });
    }
    text(data.mission, px + PW * 0.08, my + PH * (data.op ? 0.135 : 0.075), { f: font(500, PW * 0.045, SANS), c: '#3b3528', al: 'left', a: mp });
    if (data.city) text(data.city.toUpperCase(), px + PW * 0.08, my + PH * 0.185, { f: font(600, PW * 0.034, COND), c: '#7d6128', al: 'left', ls: PW * 0.01, a: mp });
    // linhas tarjadas
    ctx.fillStyle = '#1b1810';
    [[0.7, 0.8], [0.74, 0.55], [0.78, 0.68]].forEach(([yy, ww], i) => { const k = easeOut(seg(tt, T.flip2 + 0.3 + i * 0.08, T.flip2 + 0.6 + i * 0.08)); ctx.fillRect(px + PW * 0.08, py + PH * (yy + 0.1), PW * ww * k, PH * 0.022); });

    // páginas virando por cima
    [T.flip1, T.flip2].forEach((ft) => {
      const p = seg(tt, ft, ft + 0.42); if (p <= 0 || p >= 1) return;
      const e = easeIO(p), sx = Math.cos(e * Math.PI);
      ctx.save(); ctx.translate(px, 0); ctx.scale(sx, 1);
      rr(0, py, PW, PH, 4); ctx.fillStyle = sx > 0 ? '#e6dfca' : '#cfc5aa'; ctx.fill();
      ctx.fillStyle = 'rgba(33,29,20,0.18)'; for (let i = 0; i < 9; i++) ctx.fillRect(PW * 0.1, py + PH * (0.15 + i * 0.08), PW * (0.5 + (i * 37 % 30) / 100), PH * 0.012);
      ctx.restore();
      ctx.fillStyle = `rgba(0,0,0,${0.25 * Math.sin(e * Math.PI)})`; ctx.fillRect(px, py, PW, PH);
    });

    // carimbo CONFIDENCIAL: cai, bate e fica
    const st = seg(tt, T.stamp, T.stamp + 0.18);
    if (st > 0) {
      const sc = 1 + (1 - st) * 2.2;
      ctx.save(); ctx.translate(px + PW * 0.56, py + PH * 0.89); ctx.rotate(-0.12); ctx.scale(sc, sc); ctx.globalAlpha *= Math.min(1, st * 2) * 0.88;
      const sw = PW * 0.62, sh = PW * 0.15;
      ctx.strokeStyle = RED; ctx.lineWidth = PW * 0.012; rr(-sw / 2, -sh / 2, sw, sh, 6); ctx.stroke();
      ctx.lineWidth = PW * 0.004; rr(-sw / 2 + PW * 0.018, -sh / 2 + PW * 0.018, sw - PW * 0.036, sh - PW * 0.036, 4); ctx.stroke();
      text('CONFIDENCIAL', 0, PW * 0.004, { f: font(800, PW * 0.075, COND), c: RED, ls: PW * 0.012 });
      ctx.restore();
    }
    ctx.restore();
  }

  function finale(tt, cx, cy) { // fundo do título: anéis e mira (o título em HTML aparece por cima)
    const p = easeOut(seg(tt, T.close, T.title + 0.6)); if (p <= 0) return;
    const R = Math.min(w * 0.4, h * (h > w ? 0.28 : 0.38));
    ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1;
    [1.0, 1.07, 1.24].forEach((k, i) => { const pp = clamp(p * 1.4 - i * 0.18); ctx.globalAlpha = (0.9 - i * 0.28) * pp; ctx.beginPath(); ctx.arc(cx, cy, R * k, -Math.PI / 2, -Math.PI / 2 + TAU * pp); ctx.stroke(); });
    ctx.globalAlpha = 0.5 * p; const L = Math.max(w, h);
    ctx.beginPath(); ctx.moveTo(cx, cy - L * 0.5 * p); ctx.lineTo(cx, cy - R * 1.32); ctx.moveTo(cx, cy + R * 1.32); ctx.lineTo(cx, cy + L * 0.5 * p); ctx.stroke();
    ctx.translate(cx, cy); ctx.rotate(tt * 0.05); ctx.globalAlpha = 0.6 * p;
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, long = i % 6 === 0, r0 = R * 1.24, r1 = r0 + (long ? R * 0.045 : R * 0.022); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke(); }
    ctx.restore();
    if (tt > T.title) { const b = 0.5 + 0.5 * Math.sin((tt - T.title) * 1.2); ctx.strokeStyle = `rgba(184,154,85,${0.1 + 0.1 * b})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R + b * 4, 0, TAU); ctx.stroke(); }
  }

  function shakeAmt(tt, U) { // tremor nas batidas da contagem, no zero e no carimbo
    let s = 0; [T.c3, T.c2, T.c1].forEach((a) => { const p = seg(tt, a, a + 0.25); if (p > 0 && p < 1) s = Math.max(s, (1 - p) * U * 0.025); });
    [[T.zero, 0.04], [T.stamp + 0.15, 0.03]].forEach(([a, k]) => { const p = seg(tt, a, a + 0.35); if (p > 0 && p < 1) s = Math.max(s, (1 - p) * U * k); });
    return s;
  }

  function frame(tt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#090909'; ctx.fillRect(0, 0, w, h);
    const portrait = h > w, U = Math.min(w, h * 0.62);
    const bx = w / 2, by = h * (portrait ? 0.42 : 0.5), sh = shakeAmt(tt, U);
    const cx = bx + (sh ? (Math.random() - 0.5) * sh : 0), cy = by + (sh ? (Math.random() - 0.5) * sh : 0);
    const vg = ctx.createRadialGradient(cx, cy, U * 0.2, cx, cy, Math.max(w, h) * 0.75); vg.addColorStop(0, 'rgba(184,154,85,0.06)'); vg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    boot(tt, cx, cy, U);
    countdown(tt, cx, cy, U);
    finale(tt, bx, by);
    dossier(tt, cx, cy, U);
    sparksAt(tt, T.stamp + 0.15, cx + U * 0.05, cy + U * 0.42, U);
    zeroFlash(tt, cx, cy);
    // faixas de cinema
    const lb = easeOut(seg(tt, 0, 0.8)) * (1 - easeIO(seg(tt, T.close, T.title + 0.4)));
    if (lb > 0) { const bh = h * 0.08 * lb; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh); ctx.fillStyle = `rgba(184,154,85,${0.45 * lb})`; ctx.fillRect(0, bh, w, 1); ctx.fillRect(0, h - bh - 1, w, 1); }
    if (grain) {
      ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'screen';
      const ox = (Math.random() * 128) | 0, oy = (Math.random() * 128) | 0;
      ctx.save(); ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, w + 128, h + 128); ctx.restore();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  const BEATS = () => [['boot', 0.05], ['auth', T.auth], ['c3', T.c3], ['c2', T.c2], ['c1', T.c1], ['zero', T.zero], ['stamp', T.stamp + 0.15], ['flip1', T.flip1], ['flip2', T.flip2], ['close', T.close]];
  function loop(now) {
    const tt = (now - t0) / 1000 + offset;
    frame(tt);
    BEATS().forEach(([n, at]) => { if (tt >= at && !beats[n]) { beats[n] = 1; onBeat(n); } });
    if (tt >= T.title && !titleShown) { titleShown = true; onTitle(); }
    if (running) raf = requestAnimationFrame(loop);
  }

  return {
    T,
    init(cv, cb, beatCb) {
      canvas = cv; ctx = cv.getContext('2d'); onTitle = cb; if (beatCb) onBeat = beatCb;
      grain = makeGrain();
      resize(); window.addEventListener('resize', () => { resize(); if (!running) frame(T.title + 1); });
    },
    setData(d) { // dados do agente para o dossiê
      Object.assign(data, d);
      if (d.photo && typeof d.photo === 'string') { const im = new Image(); im.src = d.photo; data.photo = im; }
    },
    play() { if (running) return; running = true; t0 = performance.now(); offset = 0; raf = requestAnimationFrame(loop); },
    skip() { BEATS().forEach(([n]) => { beats[n] = 1; }); offset = T.title + 0.6 - (performance.now() - t0) / 1000; if (!titleShown) { titleShown = true; onTitle(true); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    still(s) { frame(s); },
    isDone() { return titleShown; }
  };
})();
