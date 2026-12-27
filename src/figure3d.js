/* ===== Figura 3D da demonstração (WebGL2, superfícies implícitas) =====
   Usa as mesmas poses da figura 2D (vista de lado) e as levanta para 3D: braço e perna "A" de um lado,
   "B" do outro. O corpo é feito de cones arredondados (ossos) e elipsoides (músculos), no estilo da
   silhueta anatômica do app: corpo escuro, músculos em cinza, músculo trabalhado em dourado e contorno luminoso.
   Arraste para girar; botões Frente, Lado, Costas e Girar. Sem WebGL2, fica a figura 2D. */
const Figure3D = (() => {
  const GROUPS = ['none', 'chest', 'core', 'back', 'glutes', 'quads'];
  const GI = Object.fromEntries(GROUPS.map((g, i) => [g, i]));
  const MAT = { base: 0, mus: 1, chest: 2, core: 3, back: 4, glutes: 5, quads: 6, head: 7 };

  /* ---------- montagem do corpo ----------
     joints: nomes → índice no uniforme uJ. Elipsoides: centro, eixo u (com raio), eixo v (com raio), raio w. */
  const J = ['neck0', 'neck1', 'hipA', 'kA', 'aA', 'tA', 'hipB', 'kB', 'aB', 'tB', 'shA', 'eA', 'hA', 'shB', 'eB', 'hB'];
  const JI = Object.fromEntries(J.map((n, i) => [n, i]));
  // cones arredondados: [a, b, r1, r2, grupo de limite]
  const RC = [
    ['neck0', 'neck1', 2.3, 1.85, 'T'],
    ['hipA', 'kA', 2.9, 2.0, 'LA'], ['kA', 'aA', 1.95, 1.1, 'LA'], ['aA', 'tA', 1.0, 0.6, 'LA'],
    ['hipB', 'kB', 2.9, 2.0, 'LB'], ['kB', 'aB', 1.95, 1.1, 'LB'], ['aB', 'tB', 1.0, 0.6, 'LB'],
    ['shA', 'eA', 1.9, 1.45, 'AA'], ['eA', 'hA', 1.45, 0.95, 'AA'],
    ['shB', 'eB', 1.9, 1.45, 'AB'], ['eB', 'hB', 1.45, 0.95, 'AB']
  ];
  // elipsoides: [nome, raios [ru, rv, rw], material, grupo de limite]
  // como nos corpos da tela de Treinos: quase tudo é músculo cinza, com o corpo escuro aparecendo só nas divisões
  const LEG = (s) => [['quad' + s, [7.6, 2.2, 1.9], 'quads'], ['vlat' + s, [6.6, 1.9, 1.9], 'quads'], ['vmed' + s, [3.3, 1.8, 1.6], 'quads'], ['add' + s, [5.8, 1.7, 1.8], 'mus'],
    ['ham' + s, [7.0, 2.4, 2.0], 'mus'], ['calf' + s, [4.6, 2.1, 2.0], 'mus'], ['sol' + s, [4.4, 1.7, 1.4], 'mus'], ['tib' + s, [5.0, 1.0, 1.0], 'mus'], ['foot' + s, [4.7, 1.75, 1.2], 'mus']].map((e) => [...e, 'L' + s]);
  const ARM = (s) => [['delt' + s, [3.2, 3.0, 3.0], 'mus'], ['bic' + s, [4.4, 1.75, 1.65], 'mus'], ['tri' + s, [4.8, 1.8, 1.7], 'mus'], ['farm' + s, [4.3, 1.75, 1.6], 'mus'], ['hand' + s, [2.1, 1.4, 0.9], 'mus']].map((e) => [...e, 'A' + s]);
  const EL = [
    ['pelvis', [4.2, 6.0, 4.1], 'base', 'T'], ['waist', [6.0, 5.3, 3.8], 'base', 'T'], ['ribs', [7.0, 7.0, 4.8], 'base', 'T'], ['head', [4.5, 3.55, 3.95], 'head', 'T'],
    ['pecA', [3.4, 4.2, 2.2], 'chest', 'T'], ['pecB', [3.4, 4.2, 2.2], 'chest', 'T'],
    ['abA1', [1.6, 1.55, 1.05], 'core', 'T'], ['abB1', [1.6, 1.55, 1.05], 'core', 'T'], ['abA2', [1.6, 1.55, 1.05], 'core', 'T'], ['abB2', [1.6, 1.55, 1.05], 'core', 'T'],
    ['abA3', [1.8, 1.55, 1.05], 'core', 'T'], ['abB3', [1.8, 1.55, 1.05], 'core', 'T'], ['oblA', [4.4, 1.5, 2.8], 'core', 'T'], ['oblB', [4.4, 1.5, 2.8], 'core', 'T'],
    ['serA', [2.6, 1.0, 1.5], 'mus', 'T'], ['serB', [2.6, 1.0, 1.5], 'mus', 'T'],
    ['latA', [6.2, 3.4, 2.2], 'back', 'T'], ['latB', [6.2, 3.4, 2.2], 'back', 'T'], ['trap', [3.6, 6.2, 2.1], 'back', 'T'], ['erect', [5.0, 2.5, 1.5], 'back', 'T'],
    ['gluA', [3.9, 3.4, 3.0], 'glutes', 'T'], ['gluB', [3.9, 3.4, 3.0], 'glutes', 'T'], ['scmA', [2.5, 0.8, 0.8], 'mus', 'T'], ['scmB', [2.5, 0.8, 0.8], 'mus', 'T'],
    ...LEG('A'), ...LEG('B'), ...ARM('A'), ...ARM('B')
  ];
  const EI = Object.fromEntries(EL.map((e, i) => [e[0], i]));
  const BOUNDS = ['T', 'LA', 'LB', 'AA', 'AB'];

  const f3 = (v) => v.toFixed(3);
  function buildShader() {
    let parts = {};
    BOUNDS.forEach((b) => { parts[b] = { base: [], mus: [] }; });
    RC.forEach(([a, b, r1, r2, g]) => parts[g].base.push(`sdRC(p,uJ[${JI[a]}],uJ[${JI[b]}],${f3(r1)},${f3(r2)})`));
    EL.forEach(([n, r, m, g], i) => {
      const call = `sdEl(p,${i},vec3(${f3(r[0])},${f3(r[1])},${f3(r[2])}))`;
      if (m === 'base') parts[g].base.push(call); else parts[g].mus.push([call, MAT[m]]);
    });
    let body = '';
    BOUNDS.forEach((b, bi) => {
      const P = parts[b];
      body += `  { float bd = length(p - uB[${bi}].xyz) - uB[${bi}].w;\n    if (bd > 1.5) { if (bd < res.x) res = vec2(bd, -1.0); } else {\n`;
      body += `    float db = ${P.base[0]};\n`;
      P.base.slice(1).forEach((c) => { body += `    db = smin(db, ${c}, 1.1);\n`; });
      body += `    float dm = 1e5; float dm2 = 1e5; float mm = 1.0; float t;\n`;
      P.mus.forEach(([c, m]) => { body += `    t = ${c}; if (t < dm) { dm2 = dm; dm = t; mm = ${m}.0; } else if (t < dm2) dm2 = t;\n`; });
      body += `    float d = smin(db, dm, 0.2);\n    float mat = dm < db + 0.2 ? mm : 0.0;\n    float cr = (1.0 - smoothstep(0.0, 0.5, dm2 - dm)) * (1.0 - smoothstep(0.1, 0.7, dm - d));\n    if (d < res.x) gC = cr;\n    float mt = (d < res.x || res.y < 0.0) ? mat : res.y; res = vec2(res.x > 1e4 || res.y < 0.0 ? min(res.x, d) : smin(res.x, d, 1.2), mt);\n  } }\n`;
    });
    return `#version 300 es
precision highp float;
uniform vec3 uJ[${J.length}];
uniform vec4 uE[${EL.length * 3}];
uniform vec4 uB[${BOUNDS.length}];
uniform vec4 uAll;
uniform vec3 uRo; uniform mat3 uCam; uniform vec2 uRes; uniform float uFov;
uniform float uOn[6]; uniform float uGlow; uniform float uFloor; uniform vec3 uTgt;
out vec4 outColor;
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float sdRC(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1.0 / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2; vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv);
  float y2 = y * y * l2; float z2 = z * z * l2; float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float sdEl(vec3 p, int i, vec3 r) {
  vec3 c = uE[i * 3].xyz, u = uE[i * 3 + 1].xyz, v = uE[i * 3 + 2].xyz, w = cross(u, v);
  vec3 q = p - c; vec3 l = vec3(dot(q, u), dot(q, v), dot(q, w));
  float k0 = length(l / r); float k1 = length(l / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float gC = 0.0;
vec2 map(vec3 p) {
  vec2 res = vec2(1e5, 0.0); gC = 0.0;
${body}  return res;
}
vec3 nrm(vec3 p) {
  const vec2 k = vec2(1.0, -1.0); float e = 0.02;
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
}
float ao(vec3 p, vec3 n) { float o = 0.0, s = 1.0; for (int i = 1; i <= 4; i++) { float h = 0.35 * float(i); o += (h - map(p + n * h).x) * s; s *= 0.6; } return clamp(1.0 - 0.55 * o, 0.0, 1.0); }
float floorShade(vec3 p) {
  float s = 0.0;
  for (int i = 2; i < ${J.length}; i++) { vec3 j = uJ[i]; float h = max(j.y - uFloor, 0.0); vec2 d = p.xz - j.xz; s += exp(-dot(d, d) / (6.0 + h * 1.4)) * (1.0 - smoothstep(0.0, 34.0, h)); }
  return clamp(s * 0.22, 0.0, 0.75);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec3 rd = normalize(uCam * vec3(uv * uFov, -1.0));
  vec3 ro = uRo;
  // chão
  float tf = rd.y < -1e-3 ? (uFloor - ro.y) / rd.y : 1e9;
  // limite geral
  vec3 oc = ro - uAll.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - uAll.w * uAll.w; float hdisc = b * b - c;
  float t = 1e9; vec2 hit = vec2(0.0); float mind = 1e5, mint = 0.0, minm = 0.0;
  if (hdisc > 0.0) {
    float sq = sqrt(hdisc); float t0 = max(-b - sq, 0.0), t1 = -b + sq; float tt = t0;
    for (int i = 0; i < 110; i++) {
      vec2 h = map(ro + rd * tt);
      if (h.x < 0.012 * (1.0 + tt * 0.02)) { t = tt; hit = h; break; }
      if (h.x < mind) { mind = h.x; mint = tt; minm = h.y; }
      tt += max(h.x * 0.85, 0.02); if (tt > t1 || tt > tf) break;
    }
  }
  vec3 V = -rd; vec3 camR = uCam[0], camU = uCam[1], camB = uCam[2];
  if (t < 1e8) {
    vec3 p = ro + rd * t, n = nrm(p);
    map(p); float crease = gC;
    float m = hit.y; float occ = ao(p, n);
    vec3 L = normalize(-camR * 0.55 + camU * 0.85 + camB * 0.55);
    vec3 L2 = normalize(camR * 0.9 + camU * 0.1 - camB * 0.4);
    float dif = max(dot(n, L), 0.0), dif2 = max(dot(n, L2), 0.0);
    float fr = pow(1.0 - max(dot(n, V), 0.0), 2.6);
    float sp = pow(max(dot(reflect(-L, n), V), 0.0), 28.0);
    vec3 alb = m < 0.5 ? vec3(0.075, 0.078, 0.085) : vec3(0.5, 0.51, 0.53);
    float on = 0.0;
    if (m > 6.5) alb = vec3(0.24, 0.245, 0.26);
    else if (m > 1.5) { int gi = int(m + 0.5) - 1; on = uOn[gi]; }
    vec3 gold = vec3(0.86, 0.68, 0.36);
    alb = mix(alb, gold, on);
    vec3 col = alb * (0.22 * occ + 1.05 * dif * (0.55 + 0.45 * occ) + 0.35 * dif2);
    col += sp * (0.22 + 0.4 * on);
    vec3 rimC = mix(vec3(0.91, 0.9, 0.86), vec3(1.0, 0.86, 0.55), on);
    col += rimC * fr * (0.9 + 0.6 * on);
    col += gold * on * (0.12 + 0.28 * uGlow);
    col *= mix(0.6, 1.0, occ);
    col *= 1.0 - 0.78 * crease;
    col = pow(col, vec3(0.92));
    outColor = vec4(col, 1.0);
  } else {
    // contorno claro em volta do corpo, como nos desenhos da tela de Treinos
    float px = mint * 2.0 * uFov / uRes.y;
    float ol = 1.0 - smoothstep(px * 0.6, px * 2.2, mind);
    vec4 bg = vec4(0.0);
    if (tf < 1e8) {
    vec3 p = ro + rd * tf;
    vec2 q = p.xz - uTgt.xz; float r = length(q);
    float glow = exp(-r * r / 900.0);
    vec2 g = abs(fract(p.xz / 8.0 + 0.5) - 0.5) * 8.0; float line = 1.0 - smoothstep(0.0, 0.12 + tf * 0.0016, min(g.x, g.y));
    float a = glow * (0.18 + 0.22 * line);
    float sh = floorShade(p);
    vec3 col = vec3(0.72, 0.6, 0.33) * (0.18 + 0.22 * line) * (1.0 - sh);
    a = clamp(a + sh * glow * 1.2, 0.0, 1.0);
    bg = vec4(col * a, a);
    }
    float onM = 0.0; if (minm > 1.5 && minm < 6.5) { int gi = int(minm + 0.5) - 1; onM = uOn[gi]; }
    vec3 oc2 = mix(vec3(0.91, 0.9, 0.86), vec3(1.0, 0.82, 0.45), onM);
    // halo dourado em volta do músculo trabalhado: aparece mesmo quando ele está virado para o chão
    float halo = onM * (1.0 - smoothstep(0.0, 3.2, mind)) * (0.35 + 0.4 * uGlow);
    vec3 hc = vec3(0.95, 0.74, 0.36) * halo;
    vec4 c1 = vec4(bg.rgb + hc, clamp(bg.a + halo, 0.0, 1.0));
    outColor = vec4(mix(c1.rgb, oc2, ol * 0.95), mix(c1.a, 1.0, ol * 0.95));
  }
}`;
  }

  const VS = `#version 300 es
in vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;

  let supported = null;
  function ok() {
    if (supported !== null) return supported;
    try { const c = document.createElement('canvas'); supported = !!c.getContext('webgl2'); } catch (_) { supported = false; }
    return supported;
  }

  function setup(canvas) {
    if (canvas.__f3) return canvas.__f3;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, buildShader()); if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(pr)); return null; }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'aP'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uJ', 'uE', 'uB', 'uAll', 'uRo', 'uCam', 'uRes', 'uFov', 'uOn', 'uGlow', 'uFloor', 'uTgt'].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
    canvas.__f3 = { gl, pr, U };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); canvas.__f3 = null; });
    return canvas.__f3;
  }

  /* ---------- vetores ---------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const nz = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const S = [0, 0, 1];
  const fwdOf = (u) => [-u[1], u[0], 0];   // para um segmento no plano de lado: a frente do corpo

  // pose 2D → pontos 3D
  function lift(j2, cx) {
    const P = (p, z = 0) => [p[0] - cx, G - p[1], z];
    const near = (a, b, th) => Math.hypot(a[0] - b[0], a[1] - b[1]) < th;
    // braços e pernas quase iguais nas duas vistas viram simétricos
    const legSym = near(j2.kA, j2.kB, 3.5) && near(j2.aA, j2.aB, 3.5), armSym = near(j2.hA, j2.hB, 3.5) && near(j2.eA, j2.eB, 3.5);
    const avg = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const kA = legSym ? avg(j2.kA, j2.kB) : j2.kA, kB = legSym ? kA : j2.kB, aA = legSym ? avg(j2.aA, j2.aB) : j2.aA, aB = legSym ? aA : j2.aB;
    const tA = legSym ? avg(j2.tA, j2.tB) : j2.tA, tB = legSym ? tA : j2.tB;
    const eA = armSym ? avg(j2.eA, j2.eB) : j2.eA, eB = armSym ? eA : j2.eB, hA = armSym ? avg(j2.hA, j2.hB) : j2.hA, hB = armSym ? hA : j2.hB;
    const LZ = 3.4, AZ = 7.5;
    return {
      hip: P(j2.hip), sh: P(j2.sh), head: P(j2.head), shoulder: P(j2.shoulder),
      hipA: P(j2.hip, LZ), kA: P(kA, LZ), aA: P(aA, LZ), tA: P(tA, LZ),
      hipB: P(j2.hip, -LZ), kB: P(kB, -LZ), aB: P(aB, -LZ), tB: P(tB, -LZ),
      shA: P(j2.shoulder, AZ), eA: P(eA, AZ + 0.6), hA: P(hA, AZ + 0.4),
      shB: P(j2.shoulder, -AZ), eB: P(eB, -AZ - 0.6), hB: P(hB, -AZ - 0.4)
    };
  }

  function bodyData(p) {
    const d = nz(sub(p.sh, p.hip)), f = mul(fwdOf(d), -1), at = (t) => add(p.hip, mul(d, t));
    const Jv = {
      neck0: add(p.sh, mul(d, -1.5)), neck1: add(p.sh, mul(d, 2.4)),
      hipA: p.hipA, kA: p.kA, aA: p.aA, tA: p.tA, hipB: p.hipB, kB: p.kB, aB: p.aB, tB: p.tB,
      shA: add(p.shA, mul(d, -1.2)), eA: p.eA, hA: p.hA, shB: add(p.shB, mul(d, -1.2)), eB: p.eB, hB: p.hB
    };
    const E = {};
    const el = (n, c, u, v) => { E[n] = [c, nz(u), nz(cross(cross(u, v), u))]; };
    // tronco (u = ao longo da coluna, v = para o lado)
    el('pelvis', add(at(1.5), mul(f, -0.3)), d, S);
    el('waist', at(8), d, S);
    el('ribs', add(at(15.2), mul(f, 0.2)), d, S);
    el('pecA', add(add(at(16.4), mul(f, 3.3)), mul(S, 3.5)), d, S); el('pecB', add(add(at(16.4), mul(f, 3.3)), mul(S, -3.5)), d, S);
    [[11.4, 1], [8.5, 2], [5.5, 3]].forEach(([t, i]) => { el('abA' + i, add(add(at(t), mul(f, 2.75)), mul(S, 1.6)), d, S); el('abB' + i, add(add(at(t), mul(f, 2.75)), mul(S, -1.6)), d, S); });
    el('serA', add(add(at(13.2), mul(f, 1.9)), mul(S, 5.3)), d, S); el('serB', add(add(at(13.2), mul(f, 1.9)), mul(S, -5.3)), d, S);
    const nk = mix3(Jv.neck0, Jv.neck1, 0.55);
    el('scmA', add(add(nk, mul(f, 0.9)), mul(S, 1.0)), d, S); el('scmB', add(add(nk, mul(f, 0.9)), mul(S, -1.0)), d, S);
    el('oblA', add(add(at(8.8), mul(f, 0.9)), mul(S, 4.1)), d, S); el('oblB', add(add(at(8.8), mul(f, 0.9)), mul(S, -4.1)), d, S);
    el('latA', add(add(at(13.6), mul(f, -2.8)), mul(S, 4.3)), d, S); el('latB', add(add(at(13.6), mul(f, -2.8)), mul(S, -4.3)), d, S);
    el('trap', add(at(19.6), mul(f, -1.9)), d, S);
    el('erect', add(at(7), mul(f, -2.7)), d, S);
    el('gluA', add(add(at(-0.3), mul(f, -2.4)), mul(S, 2.6)), d, S); el('gluB', add(add(at(-0.3), mul(f, -2.4)), mul(S, -2.6)), d, S);
    const hd = nz(sub(p.head, p.sh));
    el('head', add(p.head, mul(hd, 0.4)), hd, S);
    // pernas e braços
    ['A', 'B'].forEach((s) => {
      const hipS = Jv['hip' + s], k = Jv['k' + s], a = Jv['a' + s], sg = s === 'A' ? 1 : -1;
      const ut = nz(sub(k, hipS)), ft = fwdOf(ut), us = nz(sub(a, k)), fs = fwdOf(us);
      el('quad' + s, add(mix3(hipS, k, 0.45), mul(ft, 1.55)), ut, S);
      el('vlat' + s, add(add(mix3(hipS, k, 0.52), mul(ft, 0.5)), mul(S, 1.75 * sg)), ut, S);
      el('vmed' + s, add(add(mix3(hipS, k, 0.8), mul(ft, 0.9)), mul(S, -1.25 * sg)), ut, S);
      el('add' + s, add(add(mix3(hipS, k, 0.3), mul(ft, 0.2)), mul(S, -1.7 * sg)), ut, S);
      el('ham' + s, add(mix3(hipS, k, 0.5), mul(ft, -1.2)), ut, S);
      el('calf' + s, add(mix3(k, a, 0.28), mul(fs, -1.05)), us, S);
      el('sol' + s, add(mix3(k, a, 0.6), mul(fs, -0.6)), us, S);
      el('tib' + s, add(add(mix3(k, a, 0.42), mul(fs, 1.15)), mul(S, 0.45 * sg)), us, S);
      const t = Jv['t' + s], uft = nz(sub(t, a));
      el('foot' + s, add(mix3(a, t, 0.4), [0, -0.3, 0]), uft, S);
      const sh = Jv['sh' + s], e = Jv['e' + s], h = Jv['h' + s];
      const ua = nz(sub(e, sh)), fa = fwdOf(ua), uf = nz(sub(h, e));
      el('delt' + s, add(add(sh, mul(S, 0.3 * sg)), mul(ua, 0.9)), ua, S);
      el('bic' + s, add(mix3(sh, e, 0.55), mul(fa, 0.85)), ua, S);
      el('tri' + s, add(mix3(sh, e, 0.5), mul(fa, -0.9)), ua, S);
      el('farm' + s, add(mix3(e, h, 0.33), mul(fwdOf(uf), 0.3)), uf, S);
      el('hand' + s, add(h, mul(uf, 1.3)), uf, S);
    });
    // limites: centro e raio de cada parte
    const bound = (pts, pad) => { let c = [0, 0, 0]; pts.forEach((q) => { c = add(c, q); }); c = mul(c, 1 / pts.length); let r = 0; pts.forEach((q) => { r = Math.max(r, len(sub(q, c))); }); return [...c, r + pad]; };
    const B = [
      bound([p.hip, p.sh, p.head, at(-2)], 8.5),
      bound([Jv.hipA, Jv.kA, Jv.aA, Jv.tA], 5), bound([Jv.hipB, Jv.kB, Jv.aB, Jv.tB], 5),
      bound([Jv.shA, Jv.eA, Jv.hA], 5), bound([Jv.shB, Jv.eB, Jv.hB], 5)
    ];
    return { Jv, E, B };
  }

  function player(canvas, ex) {
    if (!ok()) return null;
    const ctx = setup(canvas); if (!ctx) return null;
    const { gl, pr, U } = ctx;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const hold = ex.hold ? 0 : 220;
    // enquadramento fixo, calculado com as duas poses
    const ja = Figure.solve(ex.a), jb = Figure.solve(ex.b);
    const xs = [], ys = [];
    [ja, jb].forEach((j) => ['hip', 'sh', 'head', 'kA', 'aA', 'tA', 'kB', 'aB', 'tB', 'eA', 'hA', 'eB', 'hB'].forEach((k) => { xs.push(j[k][0]); ys.push(j[k][1]); }));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const top = G - Math.min(...ys) + 6, bot = Math.max(0, G - Math.max(...ys) - 1);
    const spanX = Math.max(...xs) - Math.min(...xs) + 16, spanY = top - bot + 4;
    const tgt = [0, (top + bot) / 2 + 5, 0];
    const rad = Math.max(spanX, spanY, 30) / 2;
    const FOV = 0.42;
    let dist = rad / FOV * 1.1 + 5;
    let yaw = 0.62, pitch = 0.12, vYaw = 0, auto = false, dragging = null;
    let raf = 0, playing = true, running = false, rate = 1, clock = 0, last = 0, scale = Math.min(window.devicePixelRatio || 1, 1.5), slow = 0;
    const onArr = new Float32Array(6); (ex.focus || []).forEach((g) => { if (GI[g]) onArr[GI[g]] = 1; });

    // controles por cima do canvas
    const host = canvas.parentElement;
    let ui = host.querySelector('.f3-ui');
    if (!ui) { ui = document.createElement('div'); ui.className = 'f3-ui'; host.appendChild(ui); }
    ui.innerHTML = `<div class="f3-views" role="group" aria-label="Ângulo da câmera">
      <button type="button" data-v="front">Frente</button><button type="button" data-v="side">Lado</button><button type="button" data-v="back">Costas</button>
      <button type="button" data-v="spin" aria-pressed="false">Girar</button></div><p class="f3-hint" aria-hidden="true">Arraste para girar</p>`;
    host.classList.add('f3-on');
    canvas.setAttribute('aria-label', 'Demonstração em 3D do exercício. Arraste para girar ou use os botões de ângulo.');
    const VIEWS = { front: [Math.PI / 2, 0.1], side: [0, 0.08], back: [-Math.PI / 2, 0.12] };
    let goal = null;
    const onUi = (e) => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      if (b.dataset.v === 'spin') { auto = !auto; b.setAttribute('aria-pressed', String(auto)); goal = null; }
      else { auto = false; ui.querySelector('[data-v="spin"]').setAttribute('aria-pressed', 'false'); const [y, p] = VIEWS[b.dataset.v]; let dy = y - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); goal = [yaw + dy, p]; }
      ui.querySelectorAll('[data-v]:not([data-v="spin"])').forEach((x) => x.classList.toggle('on', x === b));
      if (!running) render();
    };
    ui.addEventListener('click', onUi);
    const pd = (e) => { dragging = { x: e.clientX, y: e.clientY, yaw, pitch, t: performance.now(), lx: e.clientX }; goal = null; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grab'); ui.classList.add('used'); };
    const pm = (e) => {
      if (!dragging) return;
      const w = canvas.clientWidth || 300;
      yaw = dragging.yaw - (e.clientX - dragging.x) / w * Math.PI * 1.6;
      pitch = Math.max(-0.15, Math.min(1.0, dragging.pitch + (e.clientY - dragging.y) / w * 1.6));
      const now = performance.now(); vYaw = -(e.clientX - dragging.lx) / w * Math.PI * 1.6 / Math.max(8, now - dragging.t) * 16; dragging.t = now; dragging.lx = e.clientX;
      if (!running) render();
    };
    const pu = () => { dragging = null; canvas.classList.remove('grab'); };
    canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm); canvas.addEventListener('pointerup', pu); canvas.addEventListener('pointercancel', pu);
    canvas.style.touchAction = 'pan-y';

    function size() {
      const r = canvas.getBoundingClientRect();
      const w = Math.max(10, Math.round(r.width * scale)), h = Math.max(10, Math.round((r.height || r.width * 104 / 120) * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    function phase(ms) {
      const T = ex.tempo, cyc = 2 * (T + hold), m = ms % cyc;
      if (m < T) return m / T; if (m < T + hold) return 1; if (m < 2 * T + hold) return 1 - (m - T - hold) / T; return 0;
    }
    let tNow = 0;
    function render(t = tNow, time = clock / 1000) {
      tNow = t; size();
      const k = ease(t), j2 = Figure.solve(Figure.mix(ex.a, ex.b, k));
      const p3 = lift(j2, cx), bd = bodyData(p3);
      const jArr = new Float32Array(J.length * 3); J.forEach((n, i) => jArr.set(bd.Jv[n], i * 3));
      const eArr = new Float32Array(EL.length * 12);
      EL.forEach(([n], i) => { const [c, u, v] = bd.E[n]; eArr.set([...c, 0, ...u, 0, ...v, 0], i * 12); });
      const bArr = new Float32Array(BOUNDS.length * 4); bd.B.forEach((b, i) => bArr.set(b, i * 4));
      let all = [0, 0, 0], rr = 0; bd.B.forEach((b) => { all = add(all, b.slice(0, 3)); }); all = mul(all, 1 / bd.B.length);
      bd.B.forEach((b) => { rr = Math.max(rr, len(sub(b.slice(0, 3), all)) + b[3]); });
      // câmera em órbita
      const cp = Math.cos(pitch), eye = add(tgt, [Math.sin(yaw) * cp * dist, Math.sin(pitch) * dist, Math.cos(yaw) * cp * dist]);
      const bz = nz(sub(eye, tgt)), bx = nz(cross([0, 1, 0], bz)), by = cross(bz, bx);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(pr);
      gl.uniform3fv(U.uJ, jArr); gl.uniform4fv(U.uE, eArr); gl.uniform4fv(U.uB, bArr); gl.uniform4f(U.uAll, all[0], all[1], all[2], rr);
      gl.uniform3fv(U.uRo, eye); gl.uniformMatrix3fv(U.uCam, false, [...bx, ...by, ...bz]);
      gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uFov, FOV);
      gl.uniform1fv(U.uOn, onArr); gl.uniform1f(U.uGlow, ex.hold ? 0.5 + 0.5 * Math.sin(time * 2.4) : Math.sin(k * Math.PI));
      gl.uniform1f(U.uFloor, 0); gl.uniform3fv(U.uTgt, tgt);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      const dt = Math.min(64, now - last);
      if (playing) clock += dt * rate;
      last = now;
      if (!dragging) {
        if (goal) { yaw += (goal[0] - yaw) * 0.14; pitch += (goal[1] - pitch) * 0.14; if (Math.abs(goal[0] - yaw) < 0.002) goal = null; }
        else if (auto) yaw += dt * 0.00045;
        else if (Math.abs(vYaw) > 0.0005) { yaw += vYaw; vYaw *= 0.92; }
      }
      const t0 = performance.now();
      render(phase(clock), clock / 1000);
      gl.finish && dt > 0 && (slow = slow * 0.9 + (performance.now() - t0 > 24 || dt > 40 ? 1 : 0) * 0.1);
      if (slow > 0.6 && scale > 0.55) { scale *= 0.85; slow = 0; }
      if (running) raf = requestAnimationFrame(frame);
    }
    return {
      start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
      stop() {
        running = false; cancelAnimationFrame(raf);
        canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm); canvas.removeEventListener('pointerup', pu); canvas.removeEventListener('pointercancel', pu);
        ui.removeEventListener('click', onUi);
      },
      toggle() { playing = !playing; return playing; },
      isPlaying() { return playing; },
      setRate(r) { rate = r; },
      still(t) { render(t, 0); },
      is3d: true
    };
  }
  return { ok, player };
})();
// a demonstração passa a ser 3D quando o aparelho permite
if (typeof Figure !== 'undefined') {
  const player2d = Figure.player;
  Figure.player = (canvas, ex) => {
    let p = null;
    try { p = Figure3D.player(canvas, ex); } catch (e) { p = null; }
    if (p) return p;
    const host = canvas.parentElement; if (host) { host.classList.remove('f3-on'); const ui = host.querySelector('.f3-ui'); if (ui) ui.remove(); }
    return player2d(canvas, ex);
  };
}
