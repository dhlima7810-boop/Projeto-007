/* ===== Globo de operações (Central) =====
   Terra em preto e branco feita em WebGL: continentes escuros com a costa em branco, luzes das cidades
   como pontos, borda acesa pelo sol e uma grade de pontos em volta. Gira sozinha, pode ser arrastada com
   o dedo (com inércia) e tem um marcador (mira) que viaja pela superfície até a missão escolhida.
   Sem WebGL, vira um globo de pontos em canvas. Os alvos são botões HTML posicionados por cima do canvas
   a cada quadro (acessíveis por teclado). */
const Globe = (() => {
  const RAD = Math.PI / 180;
  let LAND = null;
  // vetor unitário [X, Y, Z]: X e Y no plano do equador, Z para o polo norte
  const v3 = (lat, lon) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  const toLL = (p) => [Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD, Math.atan2(p[1], p[0]) / RAD];
  function slerp(A, B, s) {
    const dot = Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])), om = Math.acos(dot);
    if (om < 1e-4) return B.slice();
    const k1 = Math.sin((1 - s) * om) / Math.sin(om), k2 = Math.sin(s * om) / Math.sin(om);
    return [A[0] * k1 + B[0] * k2, A[1] * k1 + B[1] * k2, A[2] * k1 + B[2] * k2];
  }
  function land() { // globo de pontos (para quando não há WebGL)
    if (LAND) return LAND;
    const raw = atob(TERRA.bits), W = TERRA.w, H = TERRA.h, pts = [];
    for (let j = 0; j < H; j++) {
      const lat = 90 - (j + 0.5) * 180 / H, step = Math.max(1, Math.round(1 / Math.max(0.15, Math.cos(lat * RAD))));
      for (let i = 0; i < W; i += step) {
        const k = j * W + i;
        if (raw.charCodeAt(k >> 3) & (1 << (k & 7))) pts.push(v3(lat, -180 + (i + 0.5) * 360 / W));
      }
    }
    LAND = pts; return pts;
  }

  // imagens da Terra (também usadas pela janelinha de localização)
  const IMG = {};
  function img(k) {
    if (IMG[k] || typeof TERRA_IMG === 'undefined') return IMG[k];
    const im = new Image(); im.src = TERRA_IMG[k]; IMG[k] = im; return im;
  }
  const okImg = (im) => im && im.complete && im.naturalWidth > 0;

  // ---------- Terra em WebGL ----------
  const Earth = (() => {
    let gl = null, cv = null, U = {}, ready = false, tried = false, loaded = 0;
    const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}';
    const FS = `precision highp float;varying vec2 v;uniform sampler2D uLand,uNight;uniform vec4 uRot;uniform float uK;
float landAt(vec2 uv){return step(.12,texture2D(uLand,uv).r);}
void main(){
  vec2 s=v*uK;float r=length(s);
  vec3 L=normalize(vec3(.55,.5,.25));
  if(r>1.){float g=exp(-(r-1.)*40.)*.3;gl_FragColor=vec4(vec3(.85)*g,g);return;}
  float d=sqrt(1.-r*r);vec3 q=vec3(d,s.y,s.x);
  float c0=uRot.x,s0=uRot.y,cL=uRot.z,sL=uRot.w;
  float A=cL*q.x-sL*q.y,pz=sL*q.x+cL*q.y,px=A*c0-q.z*s0,py=A*s0+q.z*c0;
  float lat=asin(clamp(pz,-1.,1.)),lon=atan(py,px);
  vec2 uv=vec2(lon/6.2831853+.5,.5-lat/3.1415927);
  float rel=texture2D(uLand,uv).r,isL=step(.12,rel);
  vec2 e=vec2(1.2/2048.,1.2/1024.)*(1.+2.5*(1.-d));
  float nb=landAt(uv+vec2(e.x,0.))+landAt(uv-vec2(e.x,0.))+landAt(uv+vec2(0.,e.y))+landAt(uv-vec2(0.,e.y));
  float coast=isL*step(nb,3.5);
  float lights=texture2D(uNight,uv).r;
  float sun=smoothstep(.62,.98,dot(vec3(s.x,s.y,d),L));
  vec3 col=vec3(.012);
  col=mix(col,vec3(.045+.07*rel),isL);
  col+=vec3(.85)*sun*isL*(.3+.7*rel);
  col+=vec3(.8)*coast*(.45+.55*sun);
  col+=vec3(1.)*smoothstep(.2,.7,lights)*(1.-sun*.7)*1.15;
  col+=vec3(.3)*pow(1.-d,3.)*(.25+sun);
  gl_FragColor=vec4(col,1.);}`;
    function sh(t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    function tex(unit, im) {
      const t = gl.createTexture();
      const up = () => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (++loaded === 2) ready = true;
      };
      if (okImg(im)) up(); else im.addEventListener('load', up, { once: true });
    }
    function init() {
      tried = true;
      if (typeof TERRA_IMG === 'undefined') return;
      try {
        cv = document.createElement('canvas');
        gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
        if (!gl) return;
        const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return; }
        gl.useProgram(prog);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        ['uLand', 'uNight', 'uRot', 'uK'].forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
        gl.uniform1i(U.uLand, 0); gl.uniform1i(U.uNight, 1);
        tex(0, img('land')); tex(1, img('night'));
      } catch (_) { gl = null; }
    }
    const K = 1.08; // a imagem vai um pouco além do raio, para o brilho da borda
    return {
      K,
      render(px, rot) {
        if (!tried) init();
        if (!gl || !ready) return null;
        px = Math.max(64, Math.min(1100, Math.round(px)));
        if (cv.width !== px) { cv.width = cv.height = px; gl.viewport(0, 0, px, px); }
        gl.uniform4f(U.uRot, rot[0], rot[1], rot[2], rot[3]); gl.uniform1f(U.uK, K);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return cv;
      }
    };
  })();

  // janelinha "Localização": recorte das luzes da cidade, com a costa por baixo
  function mini(cv, lat, lon) {
    const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(10, Math.round(r.width * dpr)), H = Math.max(10, Math.round(r.height * dpr));
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const n = img('night'), l = img('land');
    const draw = () => {
      if (!okImg(n) || !okImg(l)) return;
      const span = 16, x0 = ((lon + 180) / 360) * n.naturalWidth, y0 = ((90 - lat) / 180) * n.naturalHeight;
      const sw = span / 360 * n.naturalWidth, shh = sw * H / W;
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      c.globalAlpha = 0.12; c.drawImage(l, x0 - sw / 2, y0 - shh / 2, sw, shh, 0, 0, W, H);
      c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) c.drawImage(n, x0 - sw / 2, y0 - shh / 2, sw, shh, 0, 0, W, H);
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = dpr;
      c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 1.4 * dpr; const b = 7 * dpr; c.strokeRect(W / 2 - b, H / 2 - b, b * 2, b * 2);
    };
    if (okImg(n) && okImg(l)) draw(); else { if (n) n.addEventListener('load', draw, { once: true }); if (l) l.addEventListener('load', draw, { once: true }); }
  }

  function create(canvas, layer, opts) {
    const ctx = canvas.getContext('2d');
    const o = Object.assign({ lon: -40, lat: 12, reduced: false, base: null }, opts);
    let holdTill = 0, rotLon = o.lon, rotLat = o.lat, vel = 0.045, drag = null, raf = 0, running = false, markers = [], t0 = performance.now(), w = 0, h = 0, dpr = 1, lastMove = 0;
    // marcador: sai de "from" (a base do agente) e anda pela superfície até "to" (a missão)
    const mk = { from: o.base ? v3(o.base[0], o.base[1]) : null, to: null, pos: null, t1: 0, dur: 2200, follow: 0, arrived: 0 };

    function size() {
      const r = canvas.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.max(10, Math.round(r.width * dpr)), H = Math.max(10, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      w = W; h = H;
    }
    // ortográfica centrada em (rotLat, rotLon): devolve [profundidade, y, x]; profundidade > 0 = lado da frente
    let c0 = 1, s0 = 0, cL = 1, sL = 0;
    function setRot() { c0 = Math.cos(rotLon * RAD); s0 = Math.sin(rotLon * RAD); cL = Math.cos(rotLat * RAD); sL = Math.sin(rotLat * RAD); }
    function rot(p) {
      const a = p[0] * c0 + p[1] * s0;
      return [sL * p[2] + cL * a, cL * p[2] - sL * a, p[1] * c0 - p[0] * s0];
    }
    function proj(p, R, cx, cy) { const q = rot(p); return { x: cx + q[2] * R, y: cy - q[1] * R, z: q[0] }; }

    let pLon = rotLon, pLat = rotLat;
    function report() { // avisa quanto o globo girou desde o último quadro (só quando é a pessoa que gira)
      const d = Math.abs(rotLon - pLon) + Math.abs(rotLat - pLat); pLon = rotLon; pLat = rotLat;
      if (o.onSpin && (drag || Math.abs(vel - 0.045) > 0.03)) o.onSpin(d, !!drag);
    }
    const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

    function frame(now) {
      size();
      const t = (now - t0) / 1000;
      // marcador andando
      let mkK = 1;
      if (mk.to) {
        mkK = o.reduced ? 1 : Math.min(1, (now - mk.t1) / mk.dur);
        mk.pos = mk.from ? slerp(mk.from, mk.to, ease(mkK)) : mk.to;
        if (mkK >= 1 && !mk.arrived) mk.arrived = now;
      }
      // o globo acompanha o marcador enquanto ele anda e por alguns segundos depois; fora isso, gira sozinho
      if (mk.pos && !drag && now > holdTill && now < mk.follow) {
        const [la, lo] = toLL(mk.pos), tLat = Math.max(-35, Math.min(45, la * 0.6));
        const dLon = ((lo - rotLon + 540) % 360) - 180, f = o.reduced ? 1 : 0.09;
        rotLon += dLon * f; rotLat += (tLat - rotLat) * f; vel = 0.045;
      } else if (!drag && !o.reduced && now > holdTill) { rotLon += vel; vel += (0.045 - vel) * 0.02; }
      setRot(); report();
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.34;
      ctx.clearRect(0, 0, w, h);
      // anéis, mira cruzando o quadro e réguas
      ctx.lineWidth = 1 * dpr; ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      [1.32, 1.62].forEach((k) => { ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, Math.PI * 2); ctx.stroke(); });
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      [-1.62, -1.32, 1.32, 1.62].forEach((k) => ctx.fillRect(cx + R * k - 2 * dpr, cy - 1 * dpr, 4 * dpr, 2 * dpr));
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      for (let i = 0; i <= 40; i++) { // régua da direita
        const y = h * 0.3 + i * (h * 0.4 / 40), L = i % 5 ? 3 : 7;
        ctx.beginPath(); ctx.moveTo(w - 12 * dpr, y); ctx.lineTo(w - 12 * dpr - L * dpr, y); ctx.stroke();
      }
      for (let i = 0; i <= 60; i++) { // régua de baixo
        const x = w * 0.14 + i * (w * 0.72 / 60), L = i % 10 ? 4 : 9;
        ctx.beginPath(); ctx.moveTo(x, h - 8 * dpr); ctx.lineTo(x, h - 8 * dpr - L * dpr); ctx.stroke();
      }
      // a Terra
      const ec = Earth.render(R * 2 * Earth.K, [c0, s0, cL, sL]);
      if (ec) { const sp = R * Earth.K; ctx.drawImage(ec, cx - sp, cy - sp, sp * 2, sp * 2); }
      else {
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#070707'; ctx.fill();
        const pts = land(), ds = Math.max(1.1, R / 150);
        for (let i = 0; i < pts.length; i++) { const q = rot(pts[i]); if (q[0] <= 0) continue; ctx.fillStyle = `rgba(232,232,232,${(0.2 + q[0] * 0.6).toFixed(3)})`; ctx.fillRect(cx + q[2] * R - ds / 2, cy - q[1] * R - ds / 2, ds, ds); }
      }
      // grade de pontos em volta da esfera (meridianos pontilhados)
      const gd = Math.max(1, R / 300) * 1.1;
      for (let lon = -180; lon < 180; lon += 15) {
        for (let lat = -84; lat <= 84; lat += 3) {
          const q = rot(v3(lat, lon)), a = q[0] > 0 ? 0.05 + 0.2 * Math.pow(1 - q[0], 2) : 0.04 + 0.08 * (1 + q[0]);
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; const sc = q[0] > 0 ? 1.01 : 1.0;
          ctx.fillRect(cx + q[2] * R * sc - gd / 2, cy - q[1] * R * sc - gd / 2, gd, gd);
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let k = 0; k < 360; k += 1.2) { const an = k * RAD; ctx.fillRect(cx + Math.cos(an) * R * 1.025 - gd / 2, cy + Math.sin(an) * R * 1.025 - gd / 2, gd, gd); }
      // alvos
      markers.forEach((m) => {
        const p = proj(v3(m.lat, m.lon), R, cx, cy), front = p.z > 0.05;
        if (front) {
          const col = m.rgb || (m.threat ? '208,103,92' : '230,230,230');
          if (m.threat) { const ph = (t * 0.8) % 1; ctx.beginPath(); ctx.arc(p.x, p.y, (4 + ph * 16) * dpr, 0, Math.PI * 2); ctx.strokeStyle = `rgba(${col},${(1 - ph) * 0.7})`; ctx.lineWidth = 1.2 * dpr; ctx.stroke(); }
          ctx.beginPath(); ctx.arc(p.x, p.y, 3 * dpr, 0, Math.PI * 2); ctx.fillStyle = `rgba(${col},${m.done ? 1 : 0.9})`; ctx.fill();
          const sg = p.x > w * 0.56 ? -1 : 1;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + sg * 14 * dpr, p.y - 14 * dpr); ctx.lineTo(p.x + sg * 26 * dpr, p.y - 14 * dpr);
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1 * dpr; ctx.stroke();
        }
        if (m.el) {
          const ow = m.el.offsetWidth, X = p.x / dpr, Wc = w / dpr;
          const fl = X + 26 + ow > Wc - 6 ? X > Wc / 2 : p.x > w * 0.56 && X - 26 - ow > 6;
          const left = Math.max(6, Math.min(Wc - ow - 6, fl ? X - 26 - ow : X + 26));
          m.el.style.transform = `translate(${left}px, ${(p.y / dpr - 14)}px) translate(0, -50%)`;
          m.el.classList.toggle('back', !front);
          if (front) m.el.removeAttribute('inert'); else m.el.setAttribute('inert', '');
        }
      });
      // rastro e mira do marcador
      if (mk.pos) {
        if (mk.from && mkK < 1) {
          ctx.beginPath(); let pen = false;
          for (let s = 0; s <= 1.0001; s += 1 / 40) {
            const pp = proj(slerp(mk.from, mk.pos, s), R, cx, cy);
            if (pp.z > 0) { if (pen) ctx.lineTo(pp.x, pp.y); else { ctx.moveTo(pp.x, pp.y); pen = true; } } else pen = false;
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2 * dpr; ctx.setLineDash([3 * dpr, 3 * dpr]); ctx.stroke(); ctx.setLineDash([]);
        }
        const p = proj(mk.pos, R, cx, cy);
        if (p.z > 0) {
          const lock = mk.arrived ? Math.min(1, (now - mk.arrived) / 350) : 0, gap = (16 - 7 * lock) * dpr, arm = 6 * dpr;
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * dpr;
          ctx.beginPath(); ctx.moveTo(p.x - 5 * dpr, p.y); ctx.lineTo(p.x + 5 * dpr, p.y); ctx.moveTo(p.x, p.y - 5 * dpr); ctx.lineTo(p.x, p.y + 5 * dpr); ctx.stroke();
          ctx.beginPath();
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { const x = p.x + sx * gap, y = p.y + sy * gap; ctx.moveTo(x, y - sy * arm); ctx.lineTo(x, y); ctx.lineTo(x - sx * arm, y); });
          ctx.stroke();
          if (lock >= 1 && !o.reduced) { const ph = ((now - mk.arrived) / 1400) % 1; ctx.beginPath(); ctx.arc(p.x, p.y, (8 + ph * 22) * dpr, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,255,255,${(1 - ph) * 0.5})`; ctx.lineWidth = 1 * dpr; ctx.stroke(); }
        }
      }
      if (running) raf = requestAnimationFrame(frame);
    }

    // arrastar para girar
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, lon: rotLon, lat: rotLat, t: performance.now() }; lastMove = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grab'); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const k = 180 / (canvas.getBoundingClientRect().width * 0.68) * 0.9;
      vel = -(e.clientX - lastMove) * k * 0.6; lastMove = e.clientX;
      rotLon = drag.lon - (e.clientX - drag.x) * k;
      rotLat = Math.max(-35, Math.min(45, drag.lat + (e.clientY - drag.y) * k));
      if (!running) frame(performance.now());
    });
    // ao soltar: segura uns segundos onde a pessoa deixou e depois volta para a missão
    const end = () => { if (drag) { holdTill = performance.now() + 3000; if (mk.pos) mk.follow = holdTill + 6000; } drag = null; canvas.classList.remove('grab'); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

    return {
      setMarkers(list) {
        layer.innerHTML = ''; markers = list.map((m) => Object.assign({}, m));
        markers.forEach((m) => { if (m.html) { const d = document.createElement('div'); d.innerHTML = m.html; m.el = d.firstElementChild; layer.appendChild(m.el); } });
      },
      // o marcador viaja da posição atual até (lat, lon) e o globo acompanha
      focus(lat, lon) {
        const now = performance.now(), to = v3(lat, lon);
        mk.from = mk.pos || mk.from || to; mk.to = to; mk.t1 = now; mk.arrived = 0; holdTill = 0;
        const dot = mk.from[0] * to[0] + mk.from[1] * to[1] + mk.from[2] * to[2];
        mk.dur = 900 + 1600 * Math.acos(Math.max(-1, Math.min(1, dot))) / Math.PI;
        mk.follow = now + mk.dur + 6000;
        if (!running) { frame(now); if (o.reduced) frame(now + mk.dur); }
      },
      start() { if (running) return; running = true; raf = requestAnimationFrame(frame); },
      stop() { running = false; cancelAnimationFrame(raf); },
      still() { frame(performance.now()); }
    };
  }
  return { create, mini };
})();
