/* ===== Rostos dos vilões =====
   Retratos originais em SVG, com luz de recorte vermelha, no tom de cartaz de filme de espionagem.
   Rostos.svg(id) devolve o retrato: 'boss' (Viktor Torpor), 'hesitacao', 'cansaco' ou 'rotina'. */
const Rostos = (() => {
  let n = 0;
  const defs = (u, skin, rim) => `<defs>
    <radialGradient id="${u}bg" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#3a1512"/><stop offset="1" stop-color="#070404"/></radialGradient>
    <linearGradient id="${u}sk" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skin[0]}"/><stop offset=".55" stop-color="${skin[1]}"/><stop offset="1" stop-color="${skin[2]}"/></linearGradient>
    <linearGradient id="${u}cl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1a1d"/><stop offset="1" stop-color="#050506"/></linearGradient>
    <filter id="${u}gl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>
  </defs><circle cx="50" cy="50" r="50" fill="url(#${u}bg)"/>`;
  const rimLine = (u, d, c = '#e2503b') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" filter="url(#${u}gl)" opacity=".9"/><path d="${d}" fill="none" stroke="${c}" stroke-width=".7" stroke-linecap="round"/>`;
  const F = {
    // Viktor Torpor: cabelo grisalho penteado para trás, pálpebras pesadas, cavanhaque, gola alta
    boss: (u) => `${defs(u, ['#b98a73', '#6e4a3d', '#2a1915'])}
      <path d="M14 100c3-18 16-26 36-28 20 2 33 10 36 28z" fill="url(#${u}cl)"/>
      <path d="M38 74h24v10c-4 4-20 4-24 0z" fill="#121013"/>
      <path d="M50 18c13 0 21 9 21 23 0 9-2 17-6 23-4 7-9 11-15 11s-11-4-15-11c-4-6-6-14-6-23 0-14 8-23 21-23z" fill="url(#${u}sk)"/>
      <path d="M29 38c0-14 9-22 21-22s21 7 22 20c-4-6-11-9-21-9-10 0-17 4-22 11z" fill="#8d8a86"/>
      <path d="M31 33c5-6 12-9 20-9 8 0 15 3 20 9" fill="none" stroke="#c9c6c0" stroke-width=".8" opacity=".6"/>
      <path d="M36 44q5-3 10 0M54 44q5-3 10 0" stroke="#2a1713" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M37 48q4 1.5 8 0M55 48q4 1.5 8 0" stroke="#120a08" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M49 49l-2 10q3 2 6 0" fill="none" stroke="#3a231c" stroke-width="1.2"/>
      <path d="M43 64q7 2 14 0" stroke="#1d100d" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M44 67c2 6 10 6 12 0-2 3-10 3-12 0z" fill="#9c9893"/>
      ${rimLine(u, 'M70 34c2 8 1 18-3 27-3 6-7 11-12 13')}${rimLine(u, 'M66 76c9 3 16 10 19 22')}`,
    // A Hesitação (AMANHÃ): capuz, metade do rosto na sombra, olhar desviado
    hesitacao: (u) => `${defs(u, ['#c39a86', '#7a5446', '#2c1b16'])}
      <path d="M12 100c2-26 14-44 38-48 24 4 36 22 38 48z" fill="url(#${u}cl)"/>
      <path d="M50 12c18 0 30 14 30 34 0 14-4 26-10 34H30c-6-8-10-20-10-34 0-20 12-34 30-34z" fill="#141217"/>
      <path d="M50 26c11 0 17 9 17 21 0 13-7 24-17 24s-17-11-17-24c0-12 6-21 17-21z" fill="url(#${u}sk)"/>
      <path d="M33 46c0-12 6-20 17-20-6 4-9 12-9 22 0 10 3 18 9 23-10 0-17-11-17-25z" fill="#0b0a0c" opacity=".88"/>
      <path d="M52 47q4-2 8 0" stroke="#170d0a" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="58" cy="47.5" r="1.1" fill="#e9d2c4"/>
      <path d="M53 58q4 1.5 8-1" stroke="#2a1510" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      <path d="M30 22c6-6 13-9 20-9" fill="none" stroke="#2b2830" stroke-width="1"/>
      ${rimLine(u, 'M66 34c2 6 2 16-1 24-2 6-6 11-11 13')}${rimLine(u, 'M74 22c6 8 8 18 7 30')}`,
    // O Cansaço (CHUMBO): careca, sobrancelha pesada, olheiras, pescoço largo, pele acinzentada
    cansaco: (u) => `${defs(u, ['#9d948e', '#5d5551', '#221d1b'])}
      <path d="M8 100c2-20 18-30 42-31 24 1 40 11 42 31z" fill="url(#${u}cl)"/>
      <path d="M34 66h32l4 14c-8 5-32 5-40 0z" fill="#4a4340"/>
      <path d="M50 16c15 0 24 10 24 25 0 10-2 18-6 25-4 7-10 11-18 11s-14-4-18-11c-4-7-6-15-6-25 0-15 9-25 24-25z" fill="url(#${u}sk)"/>
      <path d="M33 25c5-6 11-8 17-8s12 2 17 8" fill="none" stroke="#c2bab4" stroke-width=".9" opacity=".5"/>
      <path d="M34 41q7-4 13 0M53 41q7-4 13 0" stroke="#1c1715" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <path d="M36 46q5 2 10 0M54 46q5 2 10 0" stroke="#0e0b0a" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M36 50q5 3 10 0M54 50q5 3 10 0" stroke="#3a3230" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>
      <path d="M48 48l-3 11q4 3 9 0l-2-11" fill="none" stroke="#2a2422" stroke-width="1.2"/>
      <path d="M42 66q8-3 16 0" stroke="#171211" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${rimLine(u, 'M73 32c2 9 1 20-4 30-3 6-8 11-14 13')}${rimLine(u, 'M70 78c10 3 17 10 20 22')}`,
    // A Rotina (SOFÁ): moletom com capuz baixo, fones, rosto iluminado de baixo pela tela do celular
    rotina: (u) => `${defs(u, ['#a98572', '#5d4034', '#21140f'])}
      <radialGradient id="${u}ph" cx=".5" cy="1" r=".8"><stop offset="0" stop-color="#7fb2ff" stop-opacity=".55"/><stop offset="1" stop-color="#7fb2ff" stop-opacity="0"/></radialGradient>
      <path d="M10 100c3-22 17-32 40-33 23 1 37 11 40 33z" fill="#1d2230"/>
      <path d="M30 70c4-4 10-6 20-6s16 2 20 6l-4 8H34z" fill="#151925"/>
      <path d="M50 20c13 0 21 9 21 22 0 9-2 17-6 23-4 6-9 9-15 9s-11-3-15-9c-4-6-6-14-6-23 0-13 8-22 21-22z" fill="url(#${u}sk)"/>
      <path d="M29 40c0-13 8-21 21-21s21 8 21 21c-3-7-9-11-21-11s-18 4-21 11z" fill="#17130f"/>
      <path d="M26 40c0-16 10-27 24-27s24 11 24 27" fill="none" stroke="#2a2d33" stroke-width="3.4"/>
      <rect x="22" y="38" width="8" height="13" rx="3" fill="#2f333b"/><rect x="70" y="38" width="8" height="13" rx="3" fill="#2f333b"/>
      <path d="M37 48q5-1 9 1M54 49q5-2 9-1" stroke="#130b08" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M43 63q7 1.5 14 0" stroke="#1d100c" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <rect x="30" y="20" width="40" height="58" fill="url(#${u}ph)"/>
      <rect x="40" y="82" width="20" height="12" rx="2" fill="#9cc4ff" opacity=".85"/>
      ${rimLine(u, 'M70 36c2 8 1 18-3 26-3 6-7 10-12 12')}`
  };
  const NAMES = { boss: 'Viktor Torpor', hesitacao: 'A Hesitação', cansaco: 'O Cansaço', rotina: 'A Rotina' };
  function svg(id, cls = '') {
    const u = `rf${++n}`, f = F[id] || F.boss;
    return `<svg class="rosto ${cls}" viewBox="0 0 100 100" aria-hidden="true">${f(u)}<circle cx="50" cy="50" r="49" fill="none" stroke="rgba(226,80,59,.45)" stroke-width="1"/></svg>`;
  }
  return { svg, NAMES };
})();
if (typeof module !== 'undefined') module.exports = { Rostos };
