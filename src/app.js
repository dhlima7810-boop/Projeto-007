/* ===== Aplicação ===== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches ||
    (() => { try { const x = JSON.parse(localStorage.getItem('p007.v2')); return !!(x && x.prefs && x.prefs.calm); } catch (_) { return false; } })();
  const KEY = 'p007.v1';

  /* ---------- estado ---------- */
  let mem = null;
  const blank = () => ({ profile: null, done: { A: {}, B: {}, C: {} }, history: [] });
  function load() {
    if (mem) return mem;
    try { const raw = localStorage.getItem(KEY); mem = raw ? Object.assign(blank(), JSON.parse(raw)) : blank(); } catch (e) { mem = blank(); }
    return mem;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* sem persistência: segue em memória */ } }
  const S = () => load();

  /* ---------- perfil → prescrição ---------- */
  function level() {
    const p = S().profile; if (!p) return 0;
    let l = p.exp;
    if (p.age < 18 || p.age >= 60 || (p.limits && p.limits.length)) l = Math.max(0, l - 1);
    return l;
  }
  function rxText(ex) {
    const l = level(), r = ex.rx;
    const sets = r.sets[l];
    const unit = r.secs ? `${r.secs[l]} s` : `${r.reps[l]}${r.note && r.note.startsWith('por') ? '' : ''}`;
    return { sets, amount: r.secs ? r.secs[l] : r.reps[l], unit: r.secs ? 'segundos' : 'repetições', rest: r.rest, note: r.note, label: r.secs ? `${sets} × ${unit}` : `${sets} × ${r.reps[l]}${r.note === 'por perna' ? ' por perna' : ''}` };
  }
  const flagged = (ex) => { const p = S().profile; if (!p) return false; return (p.limits || []).some((x) => ex.limits.includes(x)) || (ex.ageCare && p.age >= 60); };

  /* ---------- navegação e transição ---------- */
  let current = 'opening';
  const dock = $('#dock');
  function reveal(name) {
    $$('.view').forEach((v) => { v.classList.remove('is-active', 'enter'); });
    const v = $('#' + name); v.classList.add('is-active', 'enter');
    current = name;
    const tab = TAB_OF[name];
    if (TABS.includes(name)) lastTab = name;
    dock.hidden = !tab; document.body.classList.toggle('has-dock', !!tab);
    $$('.dock button[data-go]').forEach((b) => { if (b.dataset.go === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    if (name !== 'exercise') stopDemo(); if (name !== 'run') stopRun(); if (name === 'run') renderRun(); if (name === 'plan') renderPlan(); if (name === 'central') { renderCentral(); setTimeout(maybeAttack, 0); } if (name === 'library') renderLibrary(); if (name === 'progress') renderProgress(); if (name === 'agent') renderAgent(); if (name === 'settings') { renderSettings(); setTimeout(renderAtkSettings, 0); } if (name === 'phase') renderPhase(); if (name === 'threat') renderThreat(); if (name === 'lieutenant') renderLieutenant(); if (name === 'intercept') renderIntercept(); if (name === 'victory') renderVictory(); if (name === 'trainings') renderTrainings(); if (name === 'workout') renderWorkout(); if (name === 'exercise') renderExercise(); if (name === 'hq') renderHQ(); if (name === 'mission') renderMission(); if (name === 'report') renderReport();
    const h = v.querySelector('h1, h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); Fx.decrypt(h); }
    Fx.countAll(v);
    if (name === 'central') { if (globe) globe.start(); } else if (globe) globe.stop();
  }
  // navegação: durante a transição, o último destino pedido é o que vale
  let navTo = null, navBusy = false;
  function go(name) {
    if (navBusy) { navTo = name; return; }
    if (name === current) return;
    closeSheet(true);
    const wipe = $('#wipe');
    if (reduced || !wipe.animate) { reveal(name); return; }
    navBusy = true; navTo = name;
    // íris: o preto fecha a partir do ponto tocado e a nova tela abre em círculo, como a lente da abertura
    const t = Fx.lastTap(), R = Math.hypot(Math.max(t.x, innerWidth - t.x), Math.max(t.y, innerHeight - t.y));
    const e = 'cubic-bezier(.76,0,.24,1)';
    wipe.style.setProperty('--ix', `${t.x}px`); wipe.style.setProperty('--iy', `${t.y}px`);
    wipe.animate([{ clipPath: `circle(0px at ${t.x}px ${t.y}px)` }, { clipPath: `circle(${R}px at ${t.x}px ${t.y}px)` }], { duration: 380, easing: e, fill: 'forwards' }).onfinish = () => {
      if (navTo !== current) reveal(navTo);
      wipe.getAnimations().forEach((a) => a.cancel());
      const v = $('#' + current), cx = innerWidth / 2, cy = innerHeight / 2, R2 = Math.hypot(cx, cy);
      v.animate([{ clipPath: `circle(0px at ${cx}px ${cy}px)`, filter: 'brightness(2.2)' }, { clipPath: `circle(${R2 * 0.35}px at ${cx}px ${cy}px)`, filter: 'brightness(1.3)', offset: 0.35 }, { clipPath: `circle(${R2}px at ${cx}px ${cy}px)`, filter: 'brightness(1)' }],
        { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => {
        navBusy = false;
        if (navTo !== current) go(navTo);
      };
    };
  }
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));

  let toastT = 0;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

  /* ---------- abertura ---------- */
  const card = $('#titleCard'), skipBtn = $('#skipBtn');
  function showTitle() { card.classList.add('show'); skipBtn.hidden = true; $('#startBtn').focus({ preventScroll: true }); }
  Opening.init($('#stage'), (skipped) => { showTitle(); }, (b) => { try { Sfx.opening(b); } catch (_) {} });
  if (reduced) { Opening.still(Opening.T.title + 1); showTitle(); } else { Opening.play(); }
  skipBtn.addEventListener('click', () => Opening.skip());
  addEventListener('keydown', (e) => { if (current === 'opening' && !Opening.isDone() && (e.key === 'Escape' || e.key === 'Enter')) Opening.skip(); });
  $('#startBtn').addEventListener('click', () => { Opening.stop(); musicStop(1600); if (st2().plan) go('central'); else startOnboard(); });

  /* música da abertura: "Covert Operations", de artisticdude (OpenGameArt, CC0).
     O navegador só deixa tocar som depois de um toque; se bloquear, aparece o botão de som. */
  const music = new Audio('abertura.mp3'); music.loop = true; music.preload = 'auto'; music.volume = 0;
  let musicOn = false, fadeT = 0;
  function fadeTo(v, ms, done) {
    clearInterval(fadeT); const v0 = music.volume, t0 = performance.now();
    fadeT = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); try { music.volume = v0 + (v - v0) * k; } catch (_) {} if (k >= 1) { clearInterval(fadeT); if (done) done(); } }, 40);
  }
  function setSnd(on) { const b = $('#sndBtn'); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Desligar a música' : 'Ligar a música'); b.classList.toggle('on', on); }
  function musicPlay() {
    if (musicOn || current !== 'opening' || !prefs().music) return;
    music.play().then(() => { musicOn = true; setSnd(true); fadeTo(0.85, 1800); }).catch(() => { setSnd(false); $('#sndBtn').classList.add('ask'); });
  }
  function musicStop(ms = 1200) { if (!musicOn) return; musicOn = false; setSnd(false); fadeTo(0, ms, () => music.pause()); }
  $('#sndBtn').addEventListener('click', (e) => {
    e.stopPropagation(); $('#sndBtn').classList.remove('ask');
    if (musicOn) { musicStop(500); prefs().music = false; save2(); } else { prefs().music = true; save2(); musicPlay(); }
  });
  $('#opening').addEventListener('pointerdown', (e) => { if (!e.target.closest('#startBtn, #sndBtn')) musicPlay(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (musicOn) music.pause(); } else if (musicOn && current === 'opening') music.play().catch(() => {}); });
  setTimeout(() => { if (current === 'opening') { setSnd(false); musicPlay(); } }, 0);

  /* ---------- recrutamento: perguntas, uma por tela ---------- */
  const KEY2 = 'p007.v2';
  let st = null;
  function st2() {
    if (st) return st;
    try { st = JSON.parse(localStorage.getItem(KEY2)) || {}; } catch (e) { st = {}; }
    return st;
  }
  function save2() { try { localStorage.setItem(KEY2, JSON.stringify(st)); } catch (e) { /* segue em memória */ } }

  const obForm = $('#obForm'), steps = $$('.ob-step', obForm);
  let obI = 0;
  function obShow(i, dir) {
    obI = Math.max(0, Math.min(steps.length - 1, i));
    steps.forEach((s, k) => { s.hidden = k !== obI; s.classList.remove('from-left', 'from-right'); });
    const cur = steps[obI];
    if (!reduced && dir) { void cur.offsetWidth; cur.classList.add(dir > 0 ? 'from-right' : 'from-left'); }
    $('#obFill').style.transform = `scaleX(${(obI + 1) / steps.length})`;
    $('#obCount').textContent = `${obI + 1} de ${steps.length}`;
    $('span', $('#obNext')).textContent = obI === steps.length - 1 ? 'Gerar meu plano' : 'Avançar';
    const f = cur.querySelector('input:checked, input:not([type=radio]):not([type=checkbox])') || cur.querySelector('input');
    if (f && dir) setTimeout(() => f.focus({ preventScroll: true }), 30);
  }
  function ageNotice() {
    const a = Number($('#fAge').value), n = $('#ageNotice');
    let msg = '';
    if (a >= 12 && a < 18) msg = 'Menor de 18: treine com a ciência de um responsável e sem exagerar.';
    else if (a >= 60 && a <= 90) msg = 'A partir de 60, o plano começa com versões mais suaves e aquecimento mais longo.';
    n.hidden = !msg; n.textContent = msg;
  }
  const num = (id) => { const v = parseInt($(id).value, 10); return Number.isFinite(v) ? v : null; };
  const err = (id, msg, field) => { $(id).textContent = msg; if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); } return false; };
  const clear = (id, ...fields) => { $(id).textContent = ''; fields.forEach((f) => f.removeAttribute('aria-invalid')); return true; };
  function validate(name) {
    if (name === 'age') {
      const a = num('#fAge'), f = $('#fAge');
      if (!a) return err('#eAge', 'Informe sua idade.', f);
      if (a < 12) return err('#eAge', 'O programa é para quem tem 12 anos ou mais.', f);
      if (a > 90) return err('#eAge', 'Confira a idade informada.', f);
      return clear('#eAge', f);
    }
    if (name === 'body') {
      const h = num('#fHeight'), w = num('#fWeight');
      if (h !== null && (h < 100 || h > 230)) return err('#eBody', 'Altura entre 100 e 230 cm, ou deixe em branco.', $('#fHeight'));
      if (w !== null && (w < 30 || w > 250)) return err('#eBody', 'Peso entre 30 e 250 kg, ou deixe em branco.', $('#fWeight'));
      return clear('#eBody', $('#fHeight'), $('#fWeight'));
    }
    if (name === 'days') {
      const n = dayVals().length;
      if (n < 2) return err('#eDays', 'Escolha pelo menos 2 dias.');
      if (n > 6) return err('#eDays', 'Deixe pelo menos 1 dia de descanso.');
      return clear('#eDays');
    }
    return true;
  }
  const dayVals = () => $$('#fDays input:checked').map((i) => +i.value);
  function daysCount() { const n = dayVals().length; $('#daysCount').textContent = n === 1 ? '1 dia escolhido' : `${n} dias escolhidos`; }
  $('#fDays').addEventListener('change', () => { daysCount(); if ($('#eDays').textContent) validate('days'); });
  $('#fAge').addEventListener('input', ageNotice);
  $$('[data-step-age]').forEach((b) => b.addEventListener('click', () => {
    const f = $('#fAge'); f.value = Math.max(12, Math.min(90, (num('#fAge') || 30) + Number(b.dataset.stepAge))); ageNotice(); clear('#eAge', f);
  }));
  $('#codeIdeas').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $('#fCode').value = b.textContent; $('#fCode').focus(); } });
  $('#fCares').addEventListener('change', (e) => {
    const none = $('#careNone');
    if (e.target === none && none.checked) $$('#fCares input').forEach((i) => { if (i !== none) i.checked = false; });
    else if (e.target !== none) none.checked = !$$('#fCares input').some((i) => i !== none && i.checked);
  });
  $('#obBack').addEventListener('click', () => { if (obI === 0) go(st2().plan ? 'plan' : 'opening'); else obShow(obI - 1, -1); });
  obForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate(steps[obI].dataset.step)) return;
    if (obI < steps.length - 1) { obShow(obI + 1, 1); return; }
    const val = (n) => obForm.elements[n].value;
    const profile = {
      code: ($('#fCode').value.trim() || 'Agente').slice(0, 14), age: num('#fAge'),
      height: num('#fHeight'), weight: num('#fWeight'),
      exp: +val('exp'), goal: val('goal'), days: dayVals(), minutes: +val('minutes'),
      cares: $$('#fCares input:checked').map((i) => i.value).filter((v) => v !== 'none'),
      space: val('space'), jump: val('jump') === '1'
    };
    const s = st2(); s.profile = profile; s.plan = Planner.generate(profile); s.adj = {}; save2();
    planTab = 0; go('plan');
  });
  function fillOnboard() {
    const p = st2().profile; if (!p) return;
    $('#fCode').value = p.code === 'Agente' ? '' : p.code; $('#fAge').value = p.age;
    $('#fHeight').value = p.height || ''; $('#fWeight').value = p.weight || '';
    ['exp', 'goal', 'minutes', 'space'].forEach((n) => { obForm.elements[n].value = String(p[n]); });
    obForm.elements.jump.value = p.jump ? '1' : '0';
    $$('#fDays input').forEach((i) => { i.checked = p.days.includes(+i.value); });
    $$('#fCares input').forEach((i) => { i.checked = i.value === 'none' ? !p.cares.length : p.cares.includes(i.value); });
    ageNotice();
  }
  function startOnboard() { fillOnboard(); daysCount(); obShow(0); go('onboard'); }
  obShow(0); daysCount();

  /* ---------- plano gerado ---------- */
  let planTab = 0;
  const ORDER = ['A', 'B', 'AB', 'C', 'D'];
  // extras: aquecimento, alongamento, rápido (montado do plano) e os demais circuitos curtos de EXTRAS
  const EXTRA_KEYS = ['aquecimento', 'alongamento', 'rapido', ...Object.keys(EXTRAS).filter((k) => !['aquecimento', 'alongamento'].includes(k))];
  function renderPlan() {
    { const s0 = st2(); if (s0.plan && s0.plan.custom && s0.plan.v < 3) { s0.plan = Combinado.build(); save2(); } }
    const { profile: p, plan } = st2(); if (!plan) return;
    const keys = ORDER.filter((k) => plan.workouts[k]);
    const code = p && p.code ? `, Agente ${p.code}` : '';
    $('#planTitle').textContent = plan.custom ? `Plano completo${code}` : `Seu plano${code}`;
    const lvl = ['', 'leve', 'intermediário', 'avançado'][plan.level];
    $('#planLede').textContent = plan.custom
      ? `${keys.length} treinos: o seu treino com o melhor do plano gerado · cerca de ${plan.minutes} min cada.`
      : `${keys.length} treinos montados para você · nível ${lvl} · ${plan.minutes} min por treino · fase ${plan.phase || 1} de 3.`;
    $('#useCombined').hidden = !!plan.custom;
    $('#planWeek').innerHTML = Planner.DAY_SHORT.map((d, i) => {
      const x = plan.week.find((w) => w.day === i);
      return `<li class="${x ? 'on' : ''}"><span class="wd">${d}</span>${x ? x.keys.map((k) => `<b class="${k === 'D' ? 'opt' : ''}">${k === 'AB' ? 'A+B' : k}</b>`).join('') + `<small class="wt">${timeTxt()}</small>` : (plan.light && plan.light.includes(i) ? '<span class="rest">leve</span>' : '<span class="rest"><span aria-hidden="true">—</span><span class="sr-only">descanso</span></span>')}</li>`;
    }).join('');
    $('#planNotes').innerHTML = plan.notes.map((n) => `<li>${n}</li>`).join('');
    $('#planTabs').innerHTML = keys.map((k, i) => {
      const w = plan.workouts[k];
      return `<button type="button" role="tab" id="pt-${k}" aria-controls="pc-${k}" aria-selected="${i === planTab}" tabindex="${i === planTab ? 0 : -1}"><span class="lt">${k === 'AB' ? 'A+B' : k}</span><span class="nm">${w.name}</span></button>`;
    }).join('');
    $('#planCards').innerHTML = keys.map((k, i) => {
      const w = plan.workouts[k];
      const row = (it) => `<li><span class="nm">${it.name}</span><span class="dose">${Planner.doseText(it, w)}</span>${it.why ? `<span class="why">${it.why}</span>` : ''}<span class="mus">${it.muscles}</span></li>`;
      return `<div class="wcard" role="tabpanel" id="pc-${k}" aria-labelledby="pt-${k}" ${i === planTab ? '' : 'hidden'}>
        <header><p class="wk">Treino ${k === 'AB' ? 'A+B' : k}${w.optional ? ' · opcional' : ''}</p><h3>${w.name}</h3><p class="focus">${w.focus}</p>
          <p class="meta"><span>≈ ${w.minutes} min</span><span>${w.items.length} exercícios</span></p></header>
        <p class="fmt">${Planner.formatText(w)}</p>
        <p class="warm"><b>Aquecimento · ${w.warm} min</b> ${w.warmText || 'Marcha no lugar, círculos de ombros e de quadril, gato-e-vaca.'}</p>
        <ol class="wlist">${w.items.map(row).join('')}</ol>
        ${w.finisher ? `<p class="fin-t">${w.finisher.label} · 1 volta</p><ol class="wlist">${w.finisher.items.map(row).join('')}</ol>` : ''}
        <p class="warm"><b>Volta à calma · ${w.cool} min</b> ${w.coolText || 'Respiração lenta e alongamento das partes trabalhadas.'}</p>
        <button class="btn btn-gold" type="button" data-open-w="${k}"><span>Abrir treino ${k === 'AB' ? 'A+B' : k}</span><svg class="ic"><use href="#i-arrow"/></svg></button>
      </div>`;
    }).join('');
  }
  function setPlanTab(i, focus) {
    const tabs = $$('#planTabs button'); planTab = (i + tabs.length) % tabs.length;
    tabs.forEach((b, k) => { const on = k === planTab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    $$('#planCards .wcard').forEach((c, k) => { c.hidden = k !== planTab; });
    if (focus) tabs[planTab].focus();
  }
  $('#planTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setPlanTab($$('#planTabs button').indexOf(b)); });
  $('#planTabs').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setPlanTab(planTab + 1, true); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPlanTab(planTab - 1, true); }
  });
  $('#redo').addEventListener('click', startOnboard);
  function useCombined() {
    const s = st2(); s.plan = Combinado.build(); s.adj = {}; planTab = 0;
    const code = $('#fCode').value.trim();
    if (code) s.profile = Object.assign({}, s.profile || {}, { code });
    save2();
    toast('Plano completo ativado.'); go('plan'); if (current === 'plan') renderPlan();
  }
  $('#useCombined').addEventListener('click', useCombined);
  $('#obCombined').addEventListener('click', useCombined);
  let wipe2 = false;
  $('#wipePlan').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!wipe2) { wipe2 = true; b.textContent = 'Toque de novo para confirmar'; setTimeout(() => { wipe2 = false; b.textContent = 'Apagar meus dados'; }, 4000); return; }
    st = {}; try { localStorage.removeItem(KEY2); } catch (_) {}
    location.reload();
  });
  $('#editProfile').addEventListener('click', startOnboard);

  /* ---------- treinos, treino e exercício ---------- */
  const BANK_BY = Object.fromEntries(BANK.concat(EXTRA_BANK).map((e) => [e.id, e]));
  const label = (k) => (k === 'AB' ? 'A+B' : k);
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  function doneMap() {
    const s = st2();
    if (!s.done || s.done.day !== todayStr()) s.done = { day: todayStr(), items: {} };
    return s.done.items;
  }
  // monta qualquer treino (do plano ou extra) num formato único
  function getW(key) {
    const plan = st2().plan;
    if (plan && plan.workouts[key]) {
      const w = plan.workouts[key];
      const items = w.items.map((it) => ({ ...it }));
      if (w.finisher) w.finisher.items.forEach((it) => items.push({ ...it, finisher: true, sets: 1 }));
      const sets = applyAdj(key, items, w.sets), adjN = adjText(adjOf(key));
      return { key, adjN, title: `Treino ${label(key)} · ${w.name}`, warmText: w.warmText, coolText: w.coolText, short: w.name, letter: label(key), focus: w.focus, minutes: w.minutes, fmt: Planner.formatText(Object.assign({}, w, { sets })), warm: w.warm, cool: w.cool, sets, rest: w.rest, format: w.format, optional: w.optional, items, raw: Object.assign({}, w, { sets }) };
    }
    if (EXTRAS[key]) {
      const x = EXTRAS[key];
      return { key, title: x.name, short: x.name, letter: '', focus: x.focus, minutes: x.minutes, fmt: 'Uma vez cada, no seu ritmo', warm: 0, cool: 0, sets: 1, rest: 10, format: 'circuit', extra: true,
        items: x.items.map(([id, name, secs, side]) => ({ id, name, secs, side: !!side })) };
    }
    if (key === 'confronto' && plan) {
      const c = Vilao.confront(plan);
      return { key, title: 'Confronto final · Viktor Torpor', short: 'Confronto final', letter: '', focus: c.focus, minutes: c.minutes, fmt: Planner.formatText(c), warm: c.warm, cool: c.cool,
        sets: c.sets, rest: c.rest, format: c.format, items: c.items.map((it) => ({ ...it })), raw: c };
    }
    if (key === 'biblioteca') {
      return { key, title: 'Biblioteca', short: 'Biblioteca', letter: '', focus: '', minutes: 0, fmt: '', warm: 0, cool: 0, sets: 1, rest: 0, format: 'circuit', extra: true, library: true,
        items: libItems().map((x) => ({ id: x.id, name: x.name, muscles: x.muscles })) };
    }
    if (key === 'rapido' && plan) {
      const src = (k, n) => (plan.workouts[k] ? plan.workouts[k].items.slice(0, n) : []);
      const items = [].concat(src(plan.workouts.A ? 'A' : 'AB', 2), src(plan.workouts.B ? 'B' : 'AB', plan.workouts.B ? 2 : 0), src('C', 2))
        .filter((it, i, a) => a.findIndex((y) => y.id === it.id) === i)
        .map((it) => ({ ...it, reps: undefined, secs: 30 }));
      return { key, title: 'Treino rápido · 10 min', short: 'Treino rápido', letter: '', focus: 'Para os dias corridos: um pouco de tudo, em circuito', minutes: 10, fmt: 'Circuito · 2 voltas · 30 s por exercício · 15 s de descanso', warm: 1, cool: 1, sets: 2, rest: 15, format: 'circuit', extra: true, items };
    }
    return null;
  }
  function doseOf(it, w) {
    if (w.extra) return it.secs ? `${it.secs} s${it.side ? ' por lado' : ''}` : '';
    return Planner.doseText(it, w.raw || w);
  }
  const doneCount2 = (w) => w.items.filter((it) => doneMap()[`${w.key}:${it.id}`]).length;

  function tCard(w, letter) {
    const n = doneCount2(w);
    return `<li><button type="button" class="tcard" data-w="${w.key}">
      <span class="tl">${letter || '+'}</span>
      <span class="tb"><b>${w.short}${w.optional ? ' · opcional' : ''}</b><small>${w.focus}</small>
      <em>≈ ${w.minutes} min · ${w.items.length} exercícios${n ? ` · ${n} feito${n > 1 ? 's' : ''} hoje` : ''}</em></span>
      <svg class="ic"><use href="#i-right"/></svg></button></li>`;
  }
  function renderTrainings() {
    const plan = st2().plan; if (!plan) return;
    const ws = weekStart(), dd = doneDays(ws), today = dayIdx(), weekDone = Object.values(dd).flat();
    $('#trWeek').innerHTML = Planner.DAY_SHORT.map((d, i) => {
      const slot = plan.week.find((w) => w.day === i), date = new Date(ws); date.setDate(date.getDate() + i);
      return `<li class="${slot ? 'on' : ''}${i === today ? ' now' : ''}${dd[i] ? ' did' : ''}"><span class="wd">${d}</span><span class="dn">${date.getDate()}</span><i aria-hidden="true"></i>${slot ? `<span class="sr-only">treino ${slot.keys.map(label).join(' e ')}${dd[i] ? ', feito' : ''}</span>` : ''}</li>`;
    }).join('');
    const doneN = Object.keys(dd).length;
    $('#trWeekT').textContent = `Semana ${weekNo(plan)} · ${doneN} de ${plan.week.length} feitos`;
    $('#tList').innerHTML = ORDER.filter((k) => plan.workouts[k]).map((k) => { const w = getW(k), slot = plan.week.find((x) => x.keys.includes(k));
      const sets = w.items.reduce((a, it) => a + (it.sets || w.sets || 1), 0), ok = weekDone.includes(k);
      return `<li><button type="button" class="wcard${ok ? ' ok' : ''}" data-w="${k}" data-tilt>
        <span class="wc-h"><b>Treino ${label(k)}</b><small>${w.short}</small>${slot ? `<em>${Planner.DAY_NAMES[slot.day]}</em>` : ''}${ok ? '<svg class="ic wc-ok" aria-label="feito nesta semana"><use href="#i-check"/></svg>' : ''}</span>
        <span class="wc-body">${Body.svg(Body.muscles(w))}</span>
        <span class="wc-dl"><span><svg class="ic"><use href="#i-clock"/></svg>${w.minutes} min</span><span><svg class="ic"><use href="#i-train"/></svg>${w.items.length} exercícios</span><span><svg class="ic"><use href="#i-layers"/></svg>${sets} séries</span></span>
      </button></li>`; }).join('');
    $('#xList').innerHTML = EXTRA_KEYS.map((k) => tCard(getW(k), '')).join('');
    renderDays();
  }
  /* mudar os dias: cada treino escolhe um dia da semana; o D, opcional, pode ficar sem dia */
  function renderDays() {
    const plan = st2().plan; if (!plan) return;
    const keys = ORDER.filter((k) => plan.workouts[k]);
    $('#daysGrid').innerHTML = keys.map((k) => {
      const slot = plan.week.find((x) => x.keys.includes(k)), w = plan.workouts[k], opt = w.optional || k === 'D';
      const chip = (v, txt, on) => `<label class="de-chip"><input type="radio" name="day-${k}" value="${v}"${on ? ' checked' : ''}><span>${txt}</span></label>`;
      return `<fieldset class="de-row"><legend><b>Treino ${label(k)}</b> <small>${w.name}</small></legend><div class="de-days">
        ${Planner.DAY_SHORT.map((d, i) => chip(i, d, slot && slot.day === i)).join('')}${opt ? chip('x', 'Sem dia', !slot) : ''}</div></fieldset>`;
    }).join('');
  }
  $('#daysGrid').addEventListener('change', (e) => {
    const s = st2(), plan = s.plan; if (!plan || !e.target.name) return;
    const keys = ORDER.filter((k) => plan.workouts[k]), time = (plan.week[0] && plan.week[0].time) || undefined, pick = {};
    keys.forEach((k) => { const r = $(`#daysGrid input[name="day-${k}"]:checked`); if (r && r.value !== 'x') pick[k] = +r.value; });
    const days = [...new Set(Object.values(pick))].sort((a, b) => a - b);
    plan.week = days.map((d) => Object.assign({ day: d, keys: keys.filter((k) => pick[k] === d) }, time ? { time } : {}));
    plan.light = []; save2();
    const k = e.target.name.slice(4), d = pick[k];
    const back = days.some((x, i) => days.includes((x + 1) % 7) && plan.week[i].keys.some((y) => y !== 'D') && plan.week.find((w) => w.day === (x + 1) % 7).keys.some((y) => y !== 'D'));
    $('#daysNote').textContent = `${d === undefined ? `Treino ${label(k)} ficou sem dia fixo: faça quando quiser.` : `Treino ${label(k)} agora é ${Planner.DAY_NAMES[d].toLowerCase()}.`}${back ? ' Atenção: há treinos em dias seguidos; se sentir o corpo cansado, deixe um dia de descanso entre eles.' : ''}`;
    Fx.haptic && Fx.haptic();
    const keep = document.activeElement && document.activeElement.name ? [document.activeElement.name, document.activeElement.value] : null;
    renderTrainings(); $('#daysEdit').open = true;
    if (keep) { const r = $(`#daysGrid input[name="${keep[0]}"][value="${keep[1]}"]`); if (r) r.focus({ preventScroll: true }); }
  });
  $('#stDaysBtn').addEventListener('click', () => { go('trainings'); setTimeout(() => { $('#daysEdit').open = true; $('#daysEdit').scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }); }, 900); });
  function weekNo(plan) { return Math.max(1, Math.floor((Date.now() - (plan.phaseStart || plan.created || Date.now())) / (7 * 864e5)) + 1); }
  let curW = null, curI = 0, xPlayer = null;
  function openWorkout(key) { curW = key; go('workout'); }
  $('#trainings').addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) openWorkout(b.dataset.w); });
  $('#planCards').addEventListener('click', (e) => { const b = e.target.closest('[data-open-w]'); if (b) openWorkout(b.dataset.openW); });

  function renderWorkout() {
    const w = getW(curW); if (!w) return;
    $('#wTitle').textContent = w.title;
    $('#wFocus').textContent = w.focus;
    $('#wMeta').textContent = `≈ ${w.minutes} min · ${w.items.length} exercícios${w.optional ? ' · opcional' : ''}`;
    $('#wFmt').textContent = w.fmt + (w.adjN ? ` · Ajuste: ${w.adjN}` : '');
    const n = doneCount2(w);
    $('#wProgTxt').textContent = `${n} de ${w.items.length}`;
    $('#wProg').style.transform = `scaleX(${n / w.items.length})`;
    $('#wWarm').hidden = !w.warm; $('#wCool').hidden = !w.cool;
    $('#wWarm').innerHTML = `<b>Aquecimento · ${w.warm} min</b> <button type="button" class="link-btn" data-w="aquecimento">Ver aquecimento</button>`;
    $('#wCool').innerHTML = `<b>Volta à calma · ${w.cool} min</b> <button type="button" class="link-btn" data-w="alongamento">Ver alongamento</button>`;
    const row = (it, i) => {
      const d = !!doneMap()[`${w.key}:${it.id}`];
      return `<li><button type="button" class="xrow${d ? ' done' : ''}" data-i="${i}">
        <span class="nm">${it.name}</span><span class="dose">${doseOf(it, w)}</span>
        ${it.why ? `<span class="why">${it.why}</span>` : ''}<span class="xtick">${d ? '<svg class="ic"><use href="#i-check"/></svg>' : ''}</span></button></li>`;
    };
    const main = w.items.filter((it) => !it.finisher), fin = w.items.filter((it) => it.finisher);
    $('#wList').innerHTML = main.map((it) => row(it, w.items.indexOf(it))).join('');
    $('#wFinisher').innerHTML = fin.length ? `<p class="fin-t">Bloco final de condicionamento</p><ol class="xlist">${fin.map((it) => row(it, w.items.indexOf(it))).join('')}</ol>` : '';
  }
  $('#workout').addEventListener('click', (e) => {
    const r = e.target.closest('.xrow'); if (r) { curI = +r.dataset.i; go('exercise'); return; }
    const l = e.target.closest('[data-w]'); if (l) openWorkout(l.dataset.w);
  });
  $('#wStart').addEventListener('click', () => go('run'));

  function stopDemo() { if (xPlayer) { xPlayer.stop(); xPlayer = null; } }
  function renderExercise() {
    const w = getW(curW); if (!w) return;
    const it = w.items[curI], c = CONTENT[it.id] || {}, b = BANK_BY[it.id];
    $('#xCount').textContent = `${curI + 1} de ${w.items.length} · ${w.short}`;
    $('#xName').textContent = it.name;
    $('#xWhy').hidden = !it.why && !it.next; $('#xWhy').textContent = [it.why ? `Observação: ${it.why}.` : '', it.next ? `Próximo nível: ${it.next}, quando fizer as séries no topo da faixa com facilidade.` : ''].filter(Boolean).join(' ');
    // demonstração: vídeo real se houver, senão a figura animada
    stopDemo();
    const cv = $('#xDemo'), vid = $('#xVideo');
    if (c.video) { cv.hidden = true; $('#xCtl').hidden = true; vid.hidden = false; vid.src = c.video; }
    else {
      vid.hidden = true; vid.removeAttribute('src'); cv.hidden = false; $('#xCtl').hidden = false;
      xPlayer = Figure.player(cv, { a: c.a, b: c.b, tempo: c.tempo || 1300, focus: c.focus || [], hold: !!c.hold });
      const rate = +($('.seg-mini [aria-pressed="true"]').dataset.rate);
      xPlayer.setRate(rate);
      if (reduced) { xPlayer.still(1); xPlayer.toggle(); setPlay(false); } else { xPlayer.start(); setPlay(true); }
    }
    // dose
    const dose = [];
    if (w.extra) dose.push([it.secs ? `${it.secs} s` : '—', it.side ? 'por lado' : 'tempo']);
    else {
      if (w.format === 'circuit') dose.push([w.sets, 'voltas']); else dose.push([it.sets || w.sets, (it.sets || w.sets) > 1 ? 'séries' : 'série']);
      dose.push(it.secs ? [it.range || `${it.secs} s`, it.side ? 'por lado' : 'tempo'] : [it.range || it.reps, it.side ? 'repetições por lado' : 'repetições']);
      dose.push([`${w.rest} s`, 'descanso']);
    }
    $('#xDose').innerHTML = dose.map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('');
    $('#xMus').textContent = it.muscles || (b && b.muscles) || '';
    $('#xSteps').innerHTML = (c.steps || []).map((s) => `<li>${s}</li>`).join('');
    $('#xErrors').innerHTML = (c.errors || []).map((s) => `<li>${s}</li>`).join('');
    const care = [];
    if (b && b.tip) care.push(b.tip);
    care.push('Dor aguda, tontura ou falta de ar: pare e descanse.');
    $('#xCare').innerHTML = care.map((s) => `<li>${s}</li>`).join('');
    // versões
    let vers = '';
    if (b && Array.isArray(b.v)) vers = b.v.map((n, i) => `<li class="${n === it.name ? 'cur' : ''}"><span>${['Mais leve', 'Média', 'Mais difícil'][i]}</span>${n}${n === it.name ? ' <b>(sua versão)</b>' : ''}</li>`).join('');
    else if (b) vers = [['Sem impacto', b.v.low], ['Com impacto', b.v.high]].map(([l, n]) => `<li class="${n === it.name ? 'cur' : ''}"><span>${l}</span>${n}${n === it.name ? ' <b>(sua versão)</b>' : ''}</li>`).join('');
    $('#xVersSec').hidden = !vers; $('#xVers').innerHTML = vers;
    $('#xDone').hidden = !!w.library; $('#xDose').hidden = !!w.library;
    $('#xPrev').disabled = curI === 0; $('#xNext').disabled = curI === w.items.length - 1;
    syncDone2();
  }
  function setPlay(on) { const b = $('#xPlay'); b.setAttribute('aria-label', on ? 'Pausar demonstração' : 'Reproduzir demonstração'); $('use', b).setAttribute('href', on ? '#i-pause' : '#i-play'); }
  $('#xPlay').addEventListener('click', () => { if (!xPlayer) return; const on = xPlayer.toggle(); if (on) xPlayer.start(); setPlay(on); });
  $$('.seg-mini button').forEach((b) => b.addEventListener('click', () => {
    $$('.seg-mini button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (xPlayer) xPlayer.setRate(+b.dataset.rate);
  }));
  function syncDone2() {
    const w = getW(curW), it = w.items[curI], on = !!doneMap()[`${w.key}:${it.id}`];
    const b = $('#xDone'); b.setAttribute('aria-pressed', String(on));
    $('span', b).textContent = on ? 'Feito ✓' : 'Marcar como feito';
  }
  $('#xDone').addEventListener('click', () => {
    const w = getW(curW), k = `${w.key}:${w.items[curI].id}`, m = doneMap();
    if (m[k]) delete m[k]; else m[k] = true;
    save2(); syncDone2();
    if (m[k]) {
      const n = doneCount2(w);
      if (n === w.items.length) toast('Treino completo. Muito bem.');
      else if (curI < w.items.length - 1) { toast('Feito. Próximo exercício.'); stepX(1); }
    }
  });
  function stepX(d) { const w = getW(curW), i = curI + d; if (i < 0 || i >= w.items.length) return; curI = i; renderExercise(); window.scrollTo(0, 0); }
  $('#xPrev').addEventListener('click', () => stepX(-1));
  $('#xNext').addEventListener('click', () => stepX(1));
  $('#xBack').addEventListener('click', () => go(curW === 'biblioteca' ? 'library' : 'workout'));
  addEventListener('keydown', (e) => {
    if (current !== 'exercise' || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft') stepX(-1); if (e.key === 'ArrowRight') stepX(1);
  });
  (() => { // deslizar para trocar de exercício
    let sx = 0, sy = 0, on = false;
    const el = $('#exercise');
    el.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; on = true; }, { passive: true });
    el.addEventListener('touchend', (e) => { if (!on) return; on = false; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) stepX(dx < 0 ? 1 : -1); }, { passive: true });
  })();

  /* ---------- treino guiado (Etapa 3) ---------- */
  // passos: preparar (3-2-1) → exercício → descanso → … → relatório
  let R = null, rPlayer = null, rTick = 0, wake = null, exitArm = false;
  function buildSteps(w) {
    const steps = [], main = w.items.filter((it) => !it.finisher), fin = w.items.filter((it) => it.finisher);
    const work = (it, set, sets) => {
      if (it.secs && it.side) ['lado direito', 'lado esquerdo'].forEach((side) => steps.push({ type: 'work', it, set, sets, side }));
      else steps.push({ type: 'work', it, set, sets });
    };
    const rest = (secs) => steps.push({ type: 'rest', secs: Math.max(10, secs + (prefs().rest || 0)) });
    if (w.format === 'circuit') {
      for (let r = 1; r <= w.sets; r++) main.forEach((it) => { work(it, r, w.sets); rest(w.rest); });
    } else {
      main.forEach((it) => { const n = it.sets || w.sets; for (let k = 1; k <= n; k++) { work(it, k, n); rest(w.rest); } });
    }
    fin.forEach((it) => { work(it, 1, 1); rest(15); });
    while (steps.length && steps[steps.length - 1].type === 'rest') steps.pop();
    // descanso entre os dois lados do mesmo exercício: curto
    steps.forEach((s, i) => { if (s.type === 'rest' && steps[i - 1] && steps[i - 1].side === 'lado direito') s.secs = 5; });
    return [{ type: 'ready', secs: 3 }].concat(steps);
  }
  const nextWork = (i) => R.steps.slice(i + 1).find((s) => s.type === 'work');
  function renderRun() {
    const w = getW(curW); if (!w) return;
    R = { w, steps: buildSteps(w), i: -1, start: 0, left: 0, paused: false, last: 0 };
    $('#rIntro').hidden = false; $('#rStage').hidden = true; $('#rDebrief').hidden = true;
    $('#rTitle').textContent = w.title;
    const works = R.steps.filter((s) => s.type === 'work').length;
    $('#rIntroTxt').textContent = `${w.items.length} exercícios · ${works} etapas de esforço · cerca de ${w.minutes} min. ${w.warm ? 'Faça o aquecimento antes de começar.' : ''}`;
    $('#rPlanList').innerHTML = w.items.map((it) => `<li><span>${it.name}</span><b>${doseOf(it, w)}</b></li>`).join('');
    $('#rCount').textContent = 'Pronto para começar';
    $('#rProg').style.transform = 'scaleX(0)';
    exitArm = false; $('#rExit').setAttribute('aria-label', 'Sair do treino');
  }
  // segurar para começar
  (() => {
    const b = $('#rHold'), fill = $('.r-fill', b); let t = 0;
    const cancel = () => { clearTimeout(t); fill.style.transition = 'transform .2s'; fill.style.transform = 'scaleX(0)'; };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const ms = reduced ? 300 : 900;
      fill.style.transition = `transform ${ms}ms linear`; fill.style.transform = 'scaleX(1)';
      t = setTimeout(() => { cancel(); beginRun(); }, ms);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, cancel));
    b.addEventListener('click', (e) => { if (e.detail === 0) beginRun(); }); // teclado
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  })();
  async function beginRun() {
    if (!R || R.i >= 0) return;
    $('#rIntro').hidden = true; $('#rStage').hidden = false;
    R.t0 = Date.now();
    try { if (navigator.wakeLock && prefs().wake) wake = await navigator.wakeLock.request('screen'); } catch (_) { wake = null; }
    stepTo(0);
  }
  let actx = null;
  function beep(f, d) {
    if (!prefs().snd) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.frequency.value = f; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d);
    } catch (_) {}
  }
  /* efeitos sonoros, criados na hora pelo próprio app (sem arquivos, funcionam sem internet) */
  const Sfx = (() => {
    const ctx = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; } catch (_) { return null; } };
    function tone(c, { f = 440, f2 = null, type = 'sine', at = 0, d = 0.2, v = 0.12, a = 0.005 }) {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
      o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.05);
    }
    function noise(c, { at = 0, d = 0.5, v = 0.2, lp = 900 }) {
      const n = Math.round(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
      s.buffer = buf; f.type = 'lowpass'; f.frequency.value = lp; g.gain.value = v; s.connect(f).connect(g).connect(c.destination); s.start(t);
    }
    const on = () => prefs().sfx;
    const play = (fn) => { if (!on()) return; const c = ctx(); if (c) try { fn(c); } catch (_) {} };
    return {
      // alerta dos vilões: duas sirenes curtas, graves
      alarm: () => play((c) => { [0, 0.34].forEach((at) => { tone(c, { f: 520, f2: 880, type: 'sawtooth', at, d: 0.26, v: 0.05 }); tone(c, { f: 260, f2: 440, type: 'square', at, d: 0.26, v: 0.025 }); }); }),
      // medalha nova: brilho subindo
      medal: () => play((c) => { [1318, 1568, 1976, 2637].forEach((f, i) => tone(c, { f, at: i * 0.07, d: 0.5, v: 0.06, type: 'triangle' })); tone(c, { f: 659, at: 0, d: 0.9, v: 0.05 }); }),
      // fim do treino: acorde de missão cumprida
      done: () => play((c) => { [[392, 0], [494, 0.08], [587, 0.16], [784, 0.3]].forEach(([f, at]) => { tone(c, { f, at, d: 1.1, v: 0.06, type: 'triangle' }); tone(c, { f: f / 2, at, d: 1.1, v: 0.03 }); }); }),
      // vilão derrotado: impacto grave
      defeat: () => play((c) => { tone(c, { f: 110, f2: 38, type: 'sine', d: 0.9, v: 0.35, a: 0.003 }); noise(c, { d: 0.7, v: 0.35, lp: 700 }); tone(c, { f: 196, at: 0.25, d: 1.4, v: 0.04, type: 'triangle' }); tone(c, { f: 294, at: 0.25, d: 1.4, v: 0.035, type: 'triangle' }); }),
      // globo girando: sopro de vento que acompanha a velocidade + estalinhos de catraca a cada 7 graus
      spin: (() => {
        let src = null, bp = null, g = null, acc = 0, lastTick = 0, idleT = 0;
        function nodes(c) {
          if (src) return;
          const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), ch = buf.getChannelData(0);
          let b = 0; for (let i = 0; i < n; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); ch[i] = b * 6; } // ruído grave
          src = c.createBufferSource(); src.buffer = buf; src.loop = true;
          bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.value = 300;
          g = c.createGain(); g.gain.value = 0; src.connect(bp).connect(g).connect(c.destination); src.start();
        }
        return (deg, dragging) => {
          if (!prefs().sfx) return; const c = ctx(); if (!c) return;
          try {
            nodes(c); const t = c.currentTime, sp = Math.min(1, deg / 6); // 6 graus por quadro = máximo
            g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.02 + sp * 0.16, t, 0.05);
            bp.frequency.setTargetAtTime(220 + sp * 1100, t, 0.06);
            clearTimeout(idleT); idleT = setTimeout(() => { try { g.gain.setTargetAtTime(0, c.currentTime, 0.12); } catch (_) {} }, 90);
            acc += deg; const now = performance.now();
            if (acc >= 7 && now - lastTick > 38) { acc = acc % 7; lastTick = now; tone(c, { f: 1500 + sp * 900, type: 'triangle', d: 0.035, v: dragging ? 0.035 : 0.022, a: 0.001 }); }
          } catch (_) {}
        };
      })(),
      // abertura: pasta, contagem, travamento, credencial e lente
      opening: (b) => {
        if (b === 'glitch' && prefs().vib) try { navigator.vibrate && navigator.vibrate([60, 40, 30, 80, 20, 40, 120, 60, 30, 30, 200]); } catch (_) {}
        play((c) => {
          if (b === 'appear') tone(c, { f: 110, f2: 220, d: 0.6, v: 0.06 });
          if (b === 'open') { noise(c, { d: 0.35, v: 0.14, lp: 2500 }); tone(c, { f: 180, f2: 90, d: 0.3, v: 0.08 }); }
          if (b === 'c5' || b === 'c4' || b === 'c3') { const f = { c5: 880, c4: 880, c3: 880 }[b]; tone(c, { f, type: 'square', d: 0.09, v: 0.035, a: 0.001 }); tone(c, { f: 70, f2: 45, d: 0.3, v: 0.25, a: 0.002 }); }
          if (b === 'glitch') { noise(c, { d: 0.5, v: 0.25, lp: 6000 }); tone(c, { f: 2400, f2: 300, type: 'sawtooth', d: 0.4, v: 0.04 }); }
          if (/^g\d$/.test(b)) { const k = +b.slice(1); tone(c, { f: [880, 1320, 660, 1760, 440, 990, 1500, 520][k], type: 'square', d: 0.05 + (k % 3) * 0.03, v: 0.03, a: 0.001 }); noise(c, { d: 0.08, v: 0.15, lp: 7000 }); }
          if (b === 'cred') { tone(c, { f: 392, d: 1.6, v: 0.035, type: 'triangle' }); tone(c, { f: 587, at: 0.06, d: 1.6, v: 0.03, type: 'triangle' }); tone(c, { f: 784, at: 0.12, d: 1.4, v: 0.02, type: 'triangle' }); }
          if (b === 'iris') { noise(c, { d: 1.2, v: 0.1, lp: 500 }); tone(c, { f: 80, f2: 160, d: 1.3, v: 0.07 }); }
          if (b === 'boom') { tone(c, { f: 110, f2: 32, d: 1.3, v: 0.4, a: 0.002 }); noise(c, { d: 0.9, v: 0.35, lp: 1200 }); }
        });
      },
      // toque nos botões: clique bem baixo
      click: () => { if (!prefs().clicks) return; const c = ctx(); if (c) try { tone(c, { f: 1800, f2: 900, type: 'square', d: 0.03, v: 0.018, a: 0.001 }); } catch (_) {} }
    };
  })();
  document.addEventListener('pointerdown', (e) => { if (e.target.closest('button, [role="button"], .dock a, label.btn')) Sfx.click(); }, { passive: true });
  /* tema claro / escuro */
  function applyTheme(t, announce) {
    const light = t === 'light'; document.documentElement.dataset.theme = light ? 'light' : 'dark';
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = light ? '#f2efe7' : '#090909';
    $$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-label', light ? 'Mudar para o tema escuro' : 'Mudar para o tema claro'));
    $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === (light ? 'light' : 'dark'))));
    if (announce) toast(light ? 'Tema claro ligado.' : 'Tema escuro ligado.');
  }
  function setTheme(t) { prefs().theme = t; save2(); applyTheme(t, true); }
  document.addEventListener('click', (e) => {
    const tg = e.target.closest('[data-theme-toggle]'); if (tg) { setTheme(prefs().theme === 'light' ? 'dark' : 'light'); return; }
    const ts = e.target.closest('[data-theme-set]'); if (ts) setTheme(ts.dataset.themeSet);
  });
  applyTheme(prefs().theme);
  $('#stSfxTest').addEventListener('click', () => {
    if (!prefs().sfx) { toast('Ligue os efeitos sonoros primeiro.'); return; }
    const seq = [['Alerta da LETARGO', Sfx.alarm], ['Medalha nova', Sfx.medal], ['Fim do treino', Sfx.done], ['Vilão derrotado', Sfx.defeat]];
    seq.forEach(([n, f], i) => setTimeout(() => { f(); toast(n); }, i * 1700));
  });
  function buzz(p) {
    beep(Array.isArray(p) ? 523 : p >= 100 ? 660 : 880, Array.isArray(p) ? 0.35 : 0.09);
    if (!prefs().vib) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) {}
  }
  function stopTimers() { clearInterval(rTick); rTick = 0; if (rPlayer) { rPlayer.stop(); rPlayer = null; } }
  function demoFor(it, still) {
    const c = CONTENT[it.id] || {};
    if (!c.a) { $('#rDemo').hidden = true; return; }
    $('#rDemo').hidden = false;
    rPlayer = Figure.player($('#rDemo'), { a: c.a, b: c.b, tempo: c.tempo || 1300, focus: c.focus || [], hold: !!c.hold });
    if (still || reduced) rPlayer.still(1); else rPlayer.start();
  }
  function stepTo(i) {
    stopTimers();
    if (i >= R.steps.length) { finishRun(); return; }
    R.i = i; R.paused = false;
    const s = R.steps[i], works = R.steps.filter((x) => x.type === 'work'), done = R.steps.slice(0, i).filter((x) => x.type === 'work').length;
    $('#rProg').style.transform = `scaleX(${done / works.length})`;
    $('#rCount').textContent = `${Math.min(done + (s.type === 'work' ? 1 : 0), works.length)} de ${works.length}`;
    setPauseBtn(false);
    $('#rRing').hidden = true; $('#rWhy').textContent = ''; $('#rPlus').hidden = true; $('#rPause').hidden = false;
    const nx = nextWork(i);
    $('#rNext').textContent = !nx || s.type === 'rest' ? '' : nx.it === s.it ? `Depois: descanso e ${nx.side && nx.set === s.set ? nx.side : `série ${nx.set}`}` : `Depois: ${nx.it.name}`;
    if (s.type === 'ready') {
      $('#rKind').textContent = 'Prepare-se';
      const first = nextWork(i).it;
      $('#rName').textContent = first.name; $('#rSub').textContent = 'Primeiro exercício';
      demoFor(first, true);
      $('#rMain').hidden = true; $('#rPause').hidden = true; setPills(0);
      timed(s.secs, (left) => { $('#rBig').textContent = left > 0 ? String(left) : 'Já!'; if (left > 0) buzz(30); });
    } else if (s.type === 'work') {
      const it = s.it, w = R.w;
      $('#rKind').textContent = it.finisher ? 'Bloco final' : 'Exercício';
      $('#rName').textContent = it.name;
      const setTxt = s.sets > 1 ? `${w.format === 'circuit' ? 'Volta' : 'Série'} ${s.set} de ${s.sets}` : '';
      $('#rSub').textContent = [setTxt, s.side].filter(Boolean).join(' · ');
      setPills(s.sets, s.set, false);
      $('#rWhy').textContent = it.why ? `Lembrete: ${it.why}.` : '';
      demoFor(it, false);
      $('#rMain').hidden = false;
      if (it.secs) {
        $('span', $('#rMain')).textContent = 'Terminei';
        timed(it.secs, (left) => { $('#rBig').textContent = `${left} s`; if (left <= 3 && left > 0) buzz(40); });
      } else {
        $('span', $('#rMain')).textContent = 'Feito';
        $('#rPause').hidden = true;
        const amt = it.range || it.reps;
        $('#rBig').textContent = `${amt} repetições${it.side ? ' por lado' : ''}`;
      }
      buzz(120);
    } else {
      $('#rKind').textContent = 'Descanso';
      const nw = nextWork(i);
      $('#rName').textContent = nw ? `Próximo: ${nw.it.name}` : 'Descanso';
      $('#rSub').textContent = nw && nw.sets > 1 ? `${R.w.format === 'circuit' ? 'Volta' : 'Série'} ${nw.set} de ${nw.sets}${nw.side ? ' · ' + nw.side : ''}` : (nw && nw.side) || '';
      if (nw) demoFor(nw.it, true);
      if (nw) setPills(nw.sets, nw.set, true); else setPills(0);
      $('#rRing').hidden = false; $('#rPlus').hidden = false; $('#rMain').hidden = false;
      $('span', $('#rMain')).textContent = 'Pular descanso';
      R.total = s.secs;
      timed(s.secs, (left) => {
        $('#rBig').textContent = `${left} s`;
        $('#rArc').style.strokeDashoffset = String(100 - (left / R.total) * 100);
        if (left <= 3 && left > 0) buzz(40);
      });
    }
    const h = $('#rName'); h.focus({ preventScroll: true });
  }
  // contagem regressiva que respeita a pausa
  function timed(secs, onTick) {
    R.left = secs * 1000; R.last = performance.now();
    const shown = () => Math.ceil(R.left / 1000);
    let prev = -1;
    const tick = () => {
      const now = performance.now();
      if (!R.paused) R.left -= now - R.last;
      R.last = now;
      const v = Math.max(0, shown());
      if (v !== prev) { prev = v; onTick(v); }
      if (R.left <= 0) { clearInterval(rTick); rTick = 0; setTimeout(() => { if (R && R.i >= 0) stepTo(R.i + 1); }, R.steps[R.i].type === 'ready' ? 500 : 250); }
    };
    tick(); rTick = setInterval(tick, 100);
  }
  function setPauseBtn(p) { const b = $('#rPause'); b.setAttribute('aria-label', p ? 'Continuar' : 'Pausar'); $('use', b).setAttribute('href', p ? '#i-play' : '#i-pause'); }
  $('#rPause').addEventListener('click', () => {
    if (!R) return; R.paused = !R.paused; setPauseBtn(R.paused);
    if (rPlayer && rPlayer.isPlaying() === R.paused) rPlayer.toggle();
    $('#rKind').textContent = R.paused ? 'Pausado' : ({ work: 'Exercício', rest: 'Descanso', ready: 'Prepare-se' })[R.steps[R.i].type];
  });
  $('#rMain').addEventListener('click', () => { if (R && R.i >= 0) stepTo(R.i + 1); });
  $('#rPlus').addEventListener('click', () => { if (!R) return; R.left += 15000; R.total += 15; });
  $('#rExit').addEventListener('click', () => {
    if (!R || R.i < 0 || !$('#rDebrief').hidden) { leaveRun(); return; }
    if (!exitArm) { exitArm = true; toast('Toque de novo para sair. O progresso deste treino não é salvo.'); $('#rExit').setAttribute('aria-label', 'Toque de novo para sair'); setTimeout(() => { exitArm = false; }, 3000); return; }
    leaveRun();
  });
  function leaveRun() { stopRun(); go('workout'); }
  function stopRun() { stopTimers(); if (wake) { try { wake.release(); } catch (_) {} wake = null; } }
  function finishRun() {
    stopRun();
    const secs = Math.round((Date.now() - R.t0) / 1000);
    R.secs = secs; R.feel = null;
    $('#rStage').hidden = true; $('#rDebrief').hidden = false;
    $('#rProg').style.transform = 'scaleX(1)'; $('#rCount').textContent = 'Concluído';
    const works = R.steps.filter((x) => x.type === 'work').length;
    $('#rStats').innerHTML = [[`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 'tempo'], [R.w.items.length, 'exercícios'], [works, 'etapas']]
      .map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('');
    $$('#rFeel button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('#rTip').textContent = '';
    const m = doneMap(); R.w.items.forEach((it) => { m[`${R.w.key}:${it.id}`] = true; }); save2();
    buzz([100, 80, 100]);
    $('#rDoneTitle').focus({ preventScroll: true });
  }
  const FEEL_TIP = {
    leve: 'Anotado. Na próxima, mire na ponta de cima da faixa de repetições ou segure um pouco mais.',
    medida: 'Ótimo. Mantenha assim por mais algumas semanas.',
    pesado: 'Anotado. Na próxima, use a ponta de baixo da faixa ou a versão mais leve, e descanse mais entre as séries.'
  };
  $('#rFeel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-feel]'); if (!b || !R) return;
    $$('#rFeel button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    R.feel = b.dataset.feel; $('#rTip').textContent = FEEL_TIP[R.feel];
  });
  $('#rSave').addEventListener('click', () => {
    const s = st2(); s.history = s.history || [];
    const before = new Set(medals().filter((m) => m[2]).map((m) => m[0]));
    const ltBefore = s.plan ? vil().lts.filter((l) => l.defeated).length : 0;
    s.history.push({ at: new Date().toISOString(), key: R.w.key, title: R.w.title, secs: R.secs, feel: R.feel, phase: (s.plan && s.plan.phase) || 1 });
    if (s.plan && s.plan.workouts[R.w.key]) adjAfterRun(R.w.key, R.feel);
    const wasConfront = R.w.key === 'confronto';
    if (wasConfront) onConfrontWon();
    save2();
    const fresh = medals().filter((m) => m[2] && !before.has(m[0])).map((m) => m[0]);
    const ltNow = s.plan ? vil().lts.filter((l) => l.defeated).length : 0;
    if (wasConfront || ltNow > ltBefore) Sfx.defeat(); else if (fresh.length) { Sfx.done(); setTimeout(Sfx.medal, 900); } else Sfx.done();
    if (!wasConfront && ltNow > ltBefore) toast('Um tenente da LETARGO caiu.');
    toast(wasConfront ? 'Viktor Torpor caiu.' : fresh.length ? `Medalha nova: ${fresh.join(', ')}` : 'Treino salvo no histórico.'); R = null; go(wasConfront ? 'victory' : 'workout');
  });

  /* ---------- Etapa 4: Central, abas, biblioteca, progresso, agente, configurações ---------- */
  const TABS = ['central', 'trainings', 'library', 'progress', 'agent'];
  const TAB_OF = { central: 'central', trainings: 'trainings', library: 'library', progress: 'progress', agent: 'agent', plan: 'agent', phase: 'agent', threat: 'central', lieutenant: 'central', intercept: 'central', victory: 'central' };
  let lastTab = 'central';
  function prefs() { const s = st2(); s.prefs = Object.assign({ vib: true, wake: true, skip: false, time: '15:00', snd: true, rest: 0, calm: false, atk: true, push: false, music: true, sfx: true, clicks: false, theme: 'dark' }, s.prefs || {}); return s.prefs; }
  const timeTxt = () => { const [h, m] = prefs().time.split(':'); return m === '00' ? `${+h}h` : `${+h}h${m}`; };
  const dayIdx = (d = new Date()) => (d.getDay() + 6) % 7;
  const ymd = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  function weekStart(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - dayIdx(x)); return x; }
  const hist = () => st2().history || [];
  function doneDays(start) { // dias (0-6) com treino na semana que começa em start
    const end = new Date(start); end.setDate(end.getDate() + 7);
    const out = {};
    hist().forEach((h) => { const t = new Date(h.at); if (t >= start && t < end) (out[dayIdx(t)] = out[dayIdx(t)] || []).push(h.key); });
    return out;
  }
  function streakWeeks() {
    const plan = st2().plan; if (!plan) return 0;
    const need = plan.week.length; let n = 0; const ws = weekStart();
    for (let k = 0; k < 104; k++) {
      const s = new Date(ws); s.setDate(s.getDate() - 7 * k);
      const c = Object.keys(doneDays(s)).length;
      if (c >= need) n++; else if (k > 0) break;
    }
    return n;
  }
  const RANKS = [[0, 'Recruta'], [3, 'Operador'], [10, 'Agente de campo'], [25, 'Agente especial'], [50, 'Comandante'], [100, 'Duplo zero']];
  function rank() {
    const t = hist().length; let i = 0;
    RANKS.forEach((r, k) => { if (t >= r[0]) i = k; });
    const nx = RANKS[i + 1];
    return { name: RANKS[i][1], total: t, next: nx ? `${nx[0] - t} treino${nx[0] - t > 1 ? 's' : ''} para ${nx[1]}` : 'patente máxima' };
  }
  function todayInfo() {
    const plan = st2().plan; if (!plan) return null;
    const d = dayIdx(), slot = plan.week.find((w) => w.day === d);
    const done = (doneDays(weekStart())[d] || []);
    let next = null;
    for (let k = 1; k <= 7 && !next; k++) { const s = plan.week.find((w) => w.day === (d + k) % 7); if (s) next = { slot: s, inDays: k }; }
    return { plan, slot, done, next };
  }
  const wName = (k) => { const w = st2().plan.workouts[k]; return `Treino ${label(k)} · ${w.name}`; };

  function renderCentral() {
    const s = st2(), p = s.profile, ti = todayInfo(); if (!ti) return;
    const h = new Date().getHours();
    $('#cGreet').textContent = `${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${p && p.code ? `, Agente ${p.code}` : ''}`;
    // treino de hoje
    let html;
    if (ti.slot) {
      const main = ti.slot.keys[0], w = ti.plan.workouts[main], ok = ti.done.includes(main);
      const extra = ti.slot.keys.slice(1).map((k) => `${wName(k)} (opcional)`).join(', ');
      html = `<p class="r-kind">Hoje · ${timeTxt()}</p><h3>${wName(main)}</h3>
        <p class="lede">${ok ? 'Concluído hoje. Missão cumprida.' : `≈ ${w.minutes} min · ${w.items.length} exercícios`}${extra ? ` · depois: ${extra}` : ''}</p>
        <div class="plan-actions">${ok ? '' : `<button class="btn btn-gold" type="button" data-run="${main}"><span>Começar</span><svg class="ic"><use href="#i-arrow"/></svg></button>`}
        <button class="btn btn-ghost" type="button" data-open-w="${main}">Ver treino</button></div>`;
    } else {
      const n = ti.next;
      html = `<p class="r-kind">Hoje</p><h3>Dia de descanso</h3>
        <p class="lede">O músculo se recupera no descanso.${n ? ` Próximo: ${wName(n.slot.keys[0])}, ${n.inDays === 1 ? 'amanhã' : Planner.DAY_NAMES[n.slot.day].toLowerCase()} às ${timeTxt()}.` : ''}</p>
        <div class="plan-actions"><button class="btn btn-ghost" type="button" data-open-w="alongamento">Alongamento leve</button></div>`;
    }
    $('#cToday').innerHTML = html; $('#cToday').classList.toggle('rest', !ti.slot || ti.done.includes(ti.slot.keys[0]));
    // globo de operações: cada treino é um alvo no mapa-múndi
    const keys = ORDER.filter((k) => ti.plan.workouts[k]);
    const ws = weekStart(), dd = doneDays(ws), weekDone = Object.values(dd).flat();
    const V = Vilao.state(ti.plan, hist(), s.season);
    const todayKey = ti.slot && !ti.done.includes(ti.slot.keys[0]) ? ti.slot.keys[0] : null;
    targets = keys.map((k) => { const [lat, lon, city, country] = site(k); const w = ti.plan.workouts[k];
      return { id: `w:${k}`, k, lat, lon, city, country, t: `Op. ${opName(k)}`, sub: `Treino ${label(k)} · ${w.name}`, rgb: opRgb(k), today: k === todayKey, done: weekDone.includes(k), w }; });
    const [xla, xlo, xci, xco] = site('X');
    targets.push({ id: 'extras', x: true, lat: xla, lon: xlo, city: xci, country: xco, t: `Op. ${opName('X')}`, sub: `${EXTRA_KEYS.length} treinos extras`, rgb: opRgb('X') });
    targets.push({ id: 'threat', lat: 73.5, lon: 95, city: 'Base no Ártico', country: 'Sibéria · Rússia', t: 'LETARGO', sub: V.won ? 'Derrubada' : V.confrontReady ? 'Confronto liberado' : `Ameaça · ${V.overall}%`, threat: !V.won, V });
    if (!globe) {
      globe = Globe.create($('#globe'), $('#gLayer'), { reduced, base: [-15.8, -47.9], onSpin: (d, dr) => Sfx.spin(d, dr) });
      $('#gLayer').addEventListener('click', (e) => { const b = e.target.closest('[data-pin]'); if (b) pickTarget(b.dataset.pin, true); });
      $('#gTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-pin]'); if (b) pickTarget(b.dataset.pin, true); });
      $('#gMiniX').addEventListener('click', () => { $('#gMini').hidden = true; miniOff = true; });
    }
    globe.setMarkers(targets.map((m) => ({ lat: m.lat, lon: m.lon, today: m.today, done: m.done, threat: m.threat, rgb: m.rgb,
      html: `<button type="button" class="g-pin${m.today ? ' today' : ''}${m.done ? ' done' : ''}${m.threat ? ' threat' : ''}${m.rgb ? ' op' : ''}" style="${m.rgb ? `--c:${m.rgb}` : ''}" data-pin="${m.id}" aria-label="${m.city}, ${m.country}: ${m.t}, ${m.sub}${m.today ? ', treino de hoje' : ''}${m.done ? ', feito nesta semana' : ''}"><b>${m.city}</b><small>${m.country} · ${m.t}${m.today ? ' · Hoje' : m.done ? ' · Cumprida' : ''}</small></button>` })));
    $('#gTabs').innerHTML = targets.map((m) => `<button type="button" class="g-tab${m.threat ? ' threat' : ''}${m.rgb ? ' op' : ''}" style="${m.rgb ? `--c:${m.rgb}` : ''}" data-pin="${m.id}" aria-pressed="false"><i aria-hidden="true"></i>${m.k ? opName(m.k) : m.x ? 'Extras' : 'LETARGO'}</button>`).join('');
    if (!reduced) globe.start(); else globe.still();
    pickTarget(selTarget && targets.some((t) => t.id === selTarget) ? selTarget : (todayKey ? `w:${todayKey}` : targets[0].id), false);
    // números da semana
    const need = ti.plan.week.length, doneN = Object.keys(dd).length;
    const mins = Math.round(hist().filter((h) => new Date(h.at) >= ws).reduce((a, h) => a + (h.secs || 0), 0) / 60);
    const r = rank(), sw = streakWeeks();
    $('#cTiles').innerHTML = [[doneN, `de ${need}`, 'Treinos', 'nesta semana'], [mins, 'min', 'Tempo', 'nesta semana'], [sw, sw === 1 ? 'semana' : 'semanas', 'Sequência', 'cumprindo o plano'], [r.total, '', 'Total', r.name]]
      .map(([v, u, t, sub]) => `<div class="tile" data-tilt><span class="tile-t">${t}</span><b class="tile-n"><span data-count="${v}">${v}</span>${u ? `<small>${u}</small>` : ''}</b><span class="tile-s">${sub}</span></div>`).join('');
    // anel da semana
    const pct = need ? Math.min(1, doneN / need) : 0, C = 2 * Math.PI * 52;
    $('#cRing').innerHTML = `<svg viewBox="0 0 120 120" role="img" aria-label="${doneN} de ${need} treinos feitos nesta semana">
      <circle cx="60" cy="60" r="52" class="ring-bg"/>${Array.from({ length: 60 }, (_, i) => `<line x1="60" y1="2" x2="60" y2="${i % 5 ? 5 : 8}" transform="rotate(${i * 6} 60 60)" class="ring-tk"/>`).join('')}
      <circle cx="60" cy="60" r="52" class="ring-fg" style="stroke-dasharray:${C};stroke-dashoffset:${C};--off:${C * (1 - pct)}"/></svg>
      <span class="ring-n"><b data-count="${Math.round(pct * 100)}" data-fmt="pct">${Math.round(pct * 100)}%</b><small>da semana</small></span>`;
    requestAnimationFrame(() => requestAnimationFrame(() => { const f = $('#cRing .ring-fg'); if (f) f.style.strokeDashoffset = f.style.getPropertyValue('--off'); }));
    // faixa da semana
    const today = dayIdx();
    $('#cWeek').innerHTML = Planner.DAY_SHORT.map((d, i) => {
      const slot = ti.plan.week.find((w) => w.day === i), did = dd[i], date = new Date(ws); date.setDate(date.getDate() + i);
      return `<li class="${slot ? 'on' : ''}${i === today ? ' now' : ''}${did ? ' did' : ''}"><span class="wd">${d}</span><span class="dn">${date.getDate()}</span>${slot ? slot.keys.map((k) => `<b class="${k === 'D' ? 'opt' : ''}">${label(k)}</b>`).join('') : '<span class="rest"><span class="sr-only">descanso</span></span>'}${did ? '<svg class="ic wt" aria-label="feito"><use href="#i-check"/></svg>' : ''}</li>`;
    }).join('');
    $('#cStats').textContent = `Patente ${r.name} · ${r.next}`;
    // atalhos
    $('#cQuick').innerHTML = [['progress', 'i-report', 'Progresso', `${hist().length} registros`], ['library', 'i-book', 'Biblioteca', 'todos os exercícios'], ['threat', 'i-target', 'LETARGO', V.won ? 'derrubada' : V.confrontReady ? 'confronto liberado' : `ameaça ${V.overall}%`], ['plan', 'i-agent', 'Meu plano', `Fase ${ti.plan.phase || 1}`]]
      .map(([g, ic, t, sub]) => `<button type="button" class="q-btn${g === 'threat' && !V.won ? ' q-threat' : ''}" data-map="${g}" data-tilt><svg class="ic"><use href="#${ic}"/></svg><b>${t}</b><small>${sub}</small></button>`).join('');
    // mensagem da equipe
    let msg;
    if (!hist().length) msg = 'Bem-vindo à Central. A primeira missão é a mais importante: faça o aquecimento e priorize a técnica.';
    else if (ti.slot && ti.done.length) msg = 'Missão de hoje cumprida. Agora a parte que ninguém vê: comer bem e dormir bem.';
    else if (ti.slot) msg = 'Operação de hoje confirmada. Técnica antes de velocidade; descanse entre as séries.';
    else msg = sw ? `${sw} semana${sw > 1 ? 's' : ''} seguida${sw > 1 ? 's' : ''} cumprindo o plano. Mantenha o ritmo.` : 'Dia de recuperação. Beba água, coma bem e prepare-se para a próxima operação.';
    const due = Fases.due(ti.plan);
    if (due) msg = `Quatro semanas concluídas na Fase ${ti.plan.phase || 1}. Responda 3 perguntas para montar a próxima fase.`;
    const ic = V.interception, icNew = ic && s.readIc !== ic.id;
    $('#cMsg').innerHTML = (icNew ? `<div class="c-ic"><p class="r-kind">Transmissão interceptada · ${ic.from}</p><p>Uma mensagem da LETARGO chegou.</p><div class="plan-actions"><button class="btn btn-gold" type="button" data-map="intercept"><span>Decifrar</span><svg class="ic"><use href="#i-arrow"/></svg></button></div></div>` : '') + `<p class="r-kind">Mensagem da equipe</p><p>${msg}</p>${due ? '<div class="plan-actions"><button class="btn btn-gold" type="button" data-map="phase"><span>Troca de fase</span><svg class="ic"><use href="#i-arrow"/></svg></button></div>' : ''}<p class="c-sign">Dir. Vale · Operações</p>`;
  }
  let globe = null, targets = [], selTarget = null, gFocus = '', miniOff = false, typeT = 0;
  // texto do radar: país, cidade e GPS escritos letra por letra
  function hudType(m) {
    const lines = [[$('#hudCountry'), m.country.toUpperCase()], [$('#hudCity'), m.city.toUpperCase()], [$('#hudGps'), `GPS: ${m.lat.toFixed(6)}, ${m.lon.toFixed(6)}`]];
    clearInterval(typeT);
    $('#hudLoc').setAttribute('aria-label', `${m.city}, ${m.country}`);
    if (reduced) { lines.forEach(([el, t]) => { el.textContent = t; }); }
    else { lines.forEach(([el]) => { el.textContent = ''; }); let i = 0, li = 0; typeT = setInterval(() => { const [el, t] = lines[li]; el.textContent = t.slice(0, ++i); if (i >= t.length) { li++; i = 0; if (li >= lines.length) clearInterval(typeT); } }, 28); }
    if (!miniOff) { $('#gMini').hidden = false; $('#gMiniT').textContent = 'Localização'; Globe.mini($('#gMiniCv'), m.lat, m.lon); }
  }
  // cidades famosas por onde o 007 passou nos filmes: [lat, lon, cidade, país]
  const BOND = [[51.507, -0.128, 'Londres', 'Reino Unido'], [45.438, 12.335, 'Veneza', 'Itália'], [41.008, 28.978, 'Istambul', 'Turquia'], [-22.906, -43.173, 'Rio de Janeiro', 'Brasil'],
    [23.113, -82.366, 'Havana', 'Cuba'], [22.198, 113.544, 'Macau', 'China'], [31.230, 121.474, 'Xangai', 'China'], [22.320, 114.169, 'Hong Kong', 'China'], [35.676, 139.650, 'Tóquio', 'Japão'],
    [13.756, 100.502, 'Bangkok', 'Tailândia'], [24.585, 73.712, 'Udaipur', 'Índia'], [19.433, -99.133, 'Cidade do México', 'México'], [41.903, 12.496, 'Roma', 'Itália'], [48.857, 2.352, 'Paris', 'França'],
    [43.738, 7.425, 'Monte Carlo', 'Mônaco'], [48.208, 16.373, 'Viena', 'Áustria'], [59.934, 30.335, 'São Petersburgo', 'Rússia'], [52.520, 13.405, 'Berlim', 'Alemanha'], [17.971, -76.793, 'Kingston', 'Jamaica'],
    [25.048, -77.355, 'Nassau', 'Bahamas'], [25.762, -80.192, 'Miami', 'Estados Unidos'], [29.951, -90.072, 'Nova Orleans', 'Estados Unidos'], [36.170, -115.140, 'Las Vegas', 'Estados Unidos'],
    [40.713, -74.006, 'Nova York', 'Estados Unidos'], [37.775, -122.419, 'São Francisco', 'Estados Unidos'], [30.044, 31.236, 'Cairo', 'Egito'], [40.667, 16.606, 'Matera', 'Itália'], [43.318, 11.331, 'Siena', 'Itália'],
    [36.140, -5.353, 'Gibraltar', 'Reino Unido'], [43.263, -2.935, 'Bilbao', 'Espanha'], [40.409, 49.867, 'Baku', 'Azerbaijão'], [35.759, -5.834, 'Tânger', 'Marrocos'], [38.722, -9.139, 'Lisboa', 'Portugal']];
  // cada operação vai para uma cidade diferente a cada semana; com o tempo, o agente passa por todas
  const SITE_I = { A: 0, AB: 0, B: 1, C: 2, D: 3, X: 4 };
  function site(k, d = new Date()) {
    const wk = Math.floor((weekStart(d).getTime() + 3 * 864e5) / (7 * 864e5)), n = BOND.length;
    return BOND[(((wk * 5 + (SITE_I[k] || 0) * 7) % n) + n) % n];
  }
  const SITES = new Proxy({}, { get: (_, k) => site(String(k)) });
  // cada operação tem codinome e cor própria, como a LETARGO tem o vermelho
  const OPS = { A: ['MARTELO', '111,168,220'], AB: ['MARTELO', '111,168,220'], B: ['BASALTO', '123,196,127'], C: ['TUFÃO', '232,162,74'], D: ['NÚCLEO', '169,142,224'], X: ['RESERVA', '95,201,192'] };
  const opName = (k) => (OPS[k] || OPS.X)[0], opRgb = (k) => (OPS[k] || OPS.X)[1];
  function fmtCoord(lat, lon) { const f = (v, p, n) => `${Math.floor(Math.abs(v))}°${String(Math.round((Math.abs(v) % 1) * 60)).padStart(2, '0')}′${v >= 0 ? p : n}`; return `${f(lat, 'N', 'S')} ${f(lon, 'L', 'O')}`; }
  function pickTarget(id, focus) {
    const m = targets.find((t) => t.id === id); if (!m) return;
    selTarget = id;
    $$('#gLayer .g-pin').forEach((b) => b.classList.toggle('sel', b.dataset.pin === id));
    $$('#gTabs .g-tab').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pin === id)));
    if (globe && (focus || gFocus !== `${id}@${m.city}`)) { globe.focus(m.lat, m.lon); gFocus = `${id}@${m.city}`; hudType(m); }
    $('#hudOp').textContent = m.k ? `OP·${opName(m.k)}` : m.x ? 'OP·RESERVA' : 'OP·LTG';
    let body;
    if (m.x) {
      body = `<p class="tg-k">${m.city} · ${fmtCoord(m.lat, m.lon)}</p><h3>${m.t} <span>Treinos extras</span></h3>
        <p class="tg-p">Missões curtas para os dias livres ou para quando os treinos da semana já foram feitos.</p>
        <ul class="tg-extras">${EXTRA_KEYS.map((k) => { const w = getW(k); return w ? `<li><button type="button" data-open-w="${k}"><b>${w.short}</b><small>${w.minutes} min</small></button></li>` : ''; }).join('')}</ul>`;
    } else if (m.k) {
      const w = m.w, ok = m.done;
      body = `<p class="tg-k">${m.city} · ${fmtCoord(m.lat, m.lon)}</p><h3>${m.t} <span>${w.name}</span></h3>
        <div class="tg-row"><div class="tg-body">${Body.svg(Body.muscles(w))}</div>
        <dl class="tg-dl"><div><dt>Tempo</dt><dd>${w.minutes} min</dd></div><div><dt>Exercícios</dt><dd>${w.items.length}</dd></div><div><dt>Status</dt><dd>${ok ? 'Cumprida' : m.today ? 'Hoje' : 'Disponível'}</dd></div></dl></div>
        <div class="plan-actions">${ok ? '' : `<button class="btn btn-gold" type="button" data-run="${m.k}"><span>${m.today ? 'Começar agora' : 'Começar'}</span><svg class="ic"><use href="#i-arrow"/></svg></button>`}<button class="btn btn-ghost" type="button" data-open-w="${m.k}">Ver treino</button></div>`;
    } else {
      const V = m.V;
      body = `<p class="tg-k tg-red">${m.city} · ${fmtCoord(m.lat, m.lon)}</p><h3>LETARGO <span>${Vilao.BOSS.name}</span></h3>
        <p class="tg-p">${V.won ? 'Organização derrubada nesta temporada.' : V.confrontReady ? 'Os três tenentes caíram. O chefe está exposto.' : `Influência geral em ${V.overall}%. ${V.lts.filter((l) => l.defeated).length} de 3 tenentes neutralizados.`}</p>
        <div class="infl-bar"><i style="transform:scaleX(${V.overall / 100})"></i></div>
        <div class="plan-actions"><button class="btn ${V.confrontReady && !V.won ? 'btn-gold' : 'btn-ghost'}" type="button" data-map="threat"><span>Abrir dossiê</span><svg class="ic"><use href="#i-arrow"/></svg></button></div>`;
    }
    const box = $('#cTarget'); box.classList.remove('swap'); void box.offsetWidth; box.innerHTML = body; box.classList.add('swap');
    box.classList.toggle('red', !m.k && !m.x);
    box.style.setProperty('--c', m.rgb || '');
    box.classList.toggle('op', !!m.rgb);
  }
  $('#central').addEventListener('click', (e) => {
    const r = e.target.closest('[data-run]'); if (r) { curW = r.dataset.run; go('run'); return; }
    const o = e.target.closest('[data-open-w]'); if (o) { openWorkout(o.dataset.openW); return; }
    const m = e.target.closest('[data-map]'); if (!m) return;
    const g = m.dataset.map;
    if (g.startsWith('w:')) openWorkout(g.slice(2));
    
    else go(g);
  });

  /* biblioteca: busca, filtros e guias */
  const GROUP_NAME = { A: 'Superiores', B: 'Inferiores', C: 'Condicionamento', D: 'Abdômen', X: 'Do Plano completo' };
  const FILTERS = [['todos', 'Todos', () => true], ['peito', 'Peito', (x) => /Peito/.test(x.muscles)], ['costas', 'Costas', (x) => /Costas|Lombar/.test(x.muscles)],
    ['ombros', 'Ombros', (x) => /Ombro/.test(x.muscles)], ['pernas', 'Pernas', (x) => /Coxas|Panturrilha|Posterior|Tornozelo|Quadríceps/.test(x.muscles)],
    ['gluteos', 'Glúteos', (x) => /Glúteo/.test(x.muscles)], ['abdomen', 'Abdômen', (x) => /Abdômen|Oblíquo/.test(x.muscles) || x.g === 'D'],
    ['folego', 'Fôlego', (x) => x.g === 'C' || /Coração/.test(x.muscles)], ['semimpacto', 'Sem impacto', (x) => !x.impact]];
  const GUIDES = [
    ['Como aquecer', ['3 a 5 minutos antes de todo treino.', 'Marcha no lugar, círculos de ombros e de quadril, gato-e-vaca.', 'Comece devagar e aumente o ritmo aos poucos.']],
    ['Postura', ['Coluna longa, sem arredondar as costas.', 'Abdômen firme, como quem vai levar um empurrão.', 'Joelhos na direção dos pés; ombros longe das orelhas.']],
    ['Respiração', ['Solte o ar no esforço (subir, empurrar, puxar).', 'Puxe o ar na volta, com controle.', 'Nunca prenda a respiração, principalmente nas pranchas.']],
    ['Quando parar', ['Dor aguda ou pontada em articulação.', 'Tontura, enjoo, falta de ar fora do normal ou dor no peito.', 'Cansaço é normal; dor não é. Na dúvida, pare e procure um profissional.']]];
  let libFilter = 'todos';
  function libItems() {
    return BANK.map((b) => ({ id: b.id, g: b.g, name: Array.isArray(b.v) ? b.v[1] : b.v.low, muscles: b.muscles, impact: b.id === 'burpee' || !!b.move }))
      .concat(EXTRA_BANK.map((b) => ({ id: b.id, g: 'X', name: b.v[1], muscles: b.muscles, impact: false })));
  }
  $('#libChips').innerHTML = FILTERS.map(([k, n]) => `<button type="button" data-f="${k}" aria-pressed="${k === 'todos'}">${n}</button>`).join('');
  $('#libGuides').innerHTML = GUIDES.map(([t, l]) => `<details class="guide"><summary>${t}</summary><ul class="cautions">${l.map((x) => `<li>${x}</li>`).join('')}</ul></details>`).join('');
  const norm = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const F2G = { peito: ['peito'], costas: ['costas', 'lombar', 'biceps'], ombros: ['ombros', 'triceps'], pernas: ['quad', 'posterior', 'pant'], gluteos: ['gluteos'], abdomen: ['abdomen', 'obliquos'] };
  const G2F = {"peito": "peito", "costas": "costas", "lombar": "costas", "ombros": "ombros", "triceps": "ombros", "biceps": "costas", "abdomen": "abdomen", "obliquos": "abdomen", "gluteos": "gluteos", "quad": "pernas", "posterior": "pernas", "pant": "pernas"};
  function renderLibMap() {
    $('#libBody').innerHTML = Body.svg(new Set(F2G[libFilter] || []), 'Mapa do corpo: toque num músculo para filtrar');
    const fn = FILTERS.find((x) => x[0] === libFilter);
    $('#libMapT').textContent = F2G[libFilter] ? `Filtrando: ${fn[1]} · toque de novo para limpar` : 'Toque num músculo para filtrar';
  }
  const partName = (el) => { const g = el && el.closest('.m'); const t = g && g.querySelector('title'); return t ? t.textContent.replace(' (trabalhado)', '') : ''; };
  $('#libBody').addEventListener('pointerover', (e) => { const n = partName(e.target); if (n) $('#libMapT').textContent = n; });
  $('#libBody').addEventListener('pointerleave', () => renderLibMap());
  $('#libBody').addEventListener('click', (e) => {
    const g = e.target.closest('[data-m]');
    if (!g) { const n = partName(e.target); if (n) $('#libMapT').textContent = `${n}: não tem filtro próprio`; return; }
    const f = G2F[g.dataset.m]; libFilter = libFilter === f ? 'todos' : f;
    $$('#libChips button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === libFilter))); renderLibrary();
  });
  function renderLibrary() {
    renderLibMap();
    const items = libItems(), q = norm($('#libSearch').value.trim()), f = FILTERS.find((x) => x[0] === libFilter)[2];
    let n = 0;
    $('#libList').innerHTML = Object.keys(GROUP_NAME).map((g) => {
      const rows = items.map((it, i) => [it, i]).filter(([it]) => it.g === g && f(it) && (!q || norm(it.name + ' ' + it.muscles).includes(q)));
      n += rows.length;
      return rows.length ? `<h3 class="sec-t">${GROUP_NAME[g]}</h3><ol class="xlist">${rows.map(([it, i]) => `<li><button type="button" class="xrow" data-lib="${i}"><span class="nm">${it.name}</span><span class="dose"></span><span class="why">${it.muscles}</span></button></li>`).join('')}</ol>` : '';
    }).join('');
    $('#libCount').textContent = n ? `${n} exercício${n > 1 ? 's' : ''}` : 'Nenhum exercício encontrado. Tente outra palavra ou outro filtro.';
  }
  $('#libSearch').addEventListener('input', renderLibrary);
  $('#libChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    libFilter = b.dataset.f; $$('#libChips button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderLibrary();
  });
  $('#library').addEventListener('click', (e) => { const b = e.target.closest('[data-lib]'); if (!b) return; curW = 'biblioteca'; curI = +b.dataset.lib; go('exercise'); });

  /* medalhas */
  function weeksComplete() { // quantas semanas (desde o primeiro treino) tiveram todos os treinos planejados
    const plan = st2().plan, H = hist(); if (!plan || !H.length) return 0;
    let n = 0; const first = weekStart(new Date(H[0].at));
    for (let s = new Date(first); s <= new Date(); s.setDate(s.getDate() + 7)) if (Object.keys(doneDays(new Date(s))).length >= plan.week.length) n++;
    return n;
  }
  // medalhas: [nome, como ganhar, conquistada, categoria, nível (1 bronze, 2 prata, 3 ouro)]
  function medals() {
    const s = st2(), H = hist(), plan = s.plan, keys = plan ? ORDER.filter((k) => plan.workouts[k] && !plan.workouts[k].optional) : [];
    const [ph, pm] = prefs().time.split(':').map(Number), target = ph * 60 + pm;
    const startMin = (h) => { const d = new Date(h.at); return d.getHours() * 60 + d.getMinutes() - Math.round((h.secs || 0) / 60); };
    const onTime = H.filter((h) => Math.abs(startMin(h) - target) <= 60).length;
    const n = H.length, mins = Math.round(H.reduce((a, h) => a + (h.secs || 0), 0) / 60);
    const cnt = (k) => H.filter((h) => h.key === k).length, has = (k) => cnt(k) > 0;
    const isX = (h) => EXTRA_KEYS.includes(h.key), xN = H.filter(isX).length, xKinds = new Set(H.filter(isX).map((h) => h.key)).size;
    const days = new Set(H.map((h) => new Date(h.at).toDateString()));
    let run = 0, bestRun = 0; [...days].map((d) => new Date(d).getTime()).sort((a, b) => a - b).forEach((t, i, a) => { run = i && t - a[i - 1] <= 864e5 + 36e5 ? run + 1 : 1; bestRun = Math.max(bestRun, run); });
    const dayMax = Math.max(0, ...[...days].map((d) => H.filter((h) => new Date(h.at).toDateString() === d).length));
    const early = H.some((h) => startMin(h) < 8 * 60), late = H.some((h) => startMin(h) >= 21 * 60);
    const weekend = H.some((h) => [0, 6].includes(new Date(h.at).getDay()));
    const feels = (f) => H.filter((h) => h.feel === f).length, longest = Math.max(0, ...H.map((h) => h.secs || 0));
    const months = new Set(H.map((h) => { const d = new Date(h.at); return d.getFullYear() * 12 + d.getMonth(); })).size;
    const V = plan ? Vilao.state(plan, H, s.season) : null, downs = V ? V.lts.filter((l) => l.defeated).length : 0;
    const ph2 = s.maxPhase || (plan && plan.phase) || 1, wc = weeksComplete(), sw = Math.max(streakWeeks(), longestWeeks());
    const op = (k) => [`Operação ${opName(k)}`, `Completar o Treino ${label(k)} 5 vezes`, cnt(k) >= 5, 'Operações', 2];
    const M = [
      ['Primeira missão', 'Terminar o primeiro treino guiado', n >= 1, 'Começo', 1],
      ['Recruta dedicado', 'Fazer 3 treinos', n >= 3, 'Começo', 1],
      ['Trio completo', 'Fazer todos os treinos do plano ao menos uma vez', keys.length > 0 && keys.every(has), 'Começo', 2],
      ['Dez treinos', 'Chegar a 10 treinos', n >= 10, 'Volume', 1],
      ['Vinte e cinco treinos', 'Chegar a 25 treinos', n >= 25, 'Volume', 2],
      ['Cinquenta treinos', 'Chegar a 50 treinos', n >= 50, 'Volume', 2],
      ['Centurião', 'Chegar a 100 treinos', n >= 100, 'Volume', 3],
      ['Duzentos', 'Chegar a 200 treinos', n >= 200, 'Volume', 3],
      ['Uma hora em campo', 'Somar 60 minutos de treino', mins >= 60, 'Tempo', 1],
      ['Dez horas em campo', 'Somar 10 horas de treino', mins >= 600, 'Tempo', 2],
      ['Cinquenta horas', 'Somar 50 horas de treino', mins >= 3000, 'Tempo', 3],
      ['Missão longa', 'Fazer um treino de 30 minutos ou mais', longest >= 1800, 'Tempo', 1],
      ['Semana cumprida', 'Fazer todos os treinos de uma semana', wc >= 1, 'Constância', 1],
      ['Três semanas seguidas', 'Cumprir o plano por 3 semanas seguidas', sw >= 3, 'Constância', 2],
      ['Mês de ferro', 'Cumprir o plano por 4 semanas seguidas', sw >= 4, 'Constância', 2],
      ['Doze semanas', 'Cumprir o plano por 12 semanas seguidas', sw >= 12, 'Constância', 3],
      ['Três dias seguidos', 'Treinar 3 dias seguidos (extras contam)', bestRun >= 3, 'Constância', 1],
      ['Sete dias seguidos', 'Treinar 7 dias seguidos (extras contam)', bestRun >= 7, 'Constância', 3],
      ['Três meses', 'Treinar em 3 meses diferentes', months >= 3, 'Constância', 2],
      op(plan && plan.workouts.AB ? 'AB' : 'A'), op('B'), op('C'),
      ['Operação NÚCLEO', 'Completar o Treino D 5 vezes', cnt('D') >= 5, 'Operações', 2],
      ['Mestre de operações', 'Completar cada treino do plano 20 vezes', keys.length > 0 && keys.every((k) => cnt(k) >= 20), 'Operações', 3],
      ['Dia dobrado', 'Fazer 2 treinos no mesmo dia', dayMax >= 2, 'Operações', 1],
      ['Primeiro extra', 'Fazer um treino extra', xN >= 1, 'Reserva', 1],
      ['Explorador', 'Fazer 5 treinos extras diferentes', xKinds >= 5, 'Reserva', 2],
      ['Arsenal completo', `Fazer todos os ${EXTRA_KEYS.length} treinos extras`, xKinds >= EXTRA_KEYS.length, 'Reserva', 3],
      ['Reserva ativa', 'Fazer 20 treinos extras', xN >= 20, 'Reserva', 2],
      ['Pontual', 'Treinar 5 vezes perto do seu horário', onTime >= 5, 'Horário', 1],
      ['Relógio suíço', 'Treinar 25 vezes perto do seu horário', onTime >= 25, 'Horário', 3],
      ['Madrugador', 'Começar um treino antes das 8h', early, 'Horário', 1],
      ['Turno da noite', 'Começar um treino depois das 21h', late, 'Horário', 1],
      ['Fim de semana', 'Treinar num sábado ou domingo', weekend, 'Horário', 1],
      ['Relatório em dia', 'Marcar o esforço em 10 treinos', H.filter((h) => h.feel).length >= 10, 'Esforço', 1],
      ['Na medida', 'Marcar "na medida" 10 vezes', feels('medida') >= 10, 'Esforço', 2],
      ['Sem medo do pesado', 'Encarar 5 treinos marcados como pesados', feels('pesado') >= 5, 'Esforço', 2],
      ['Primeiro tenente', 'Neutralizar um tenente da LETARGO', downs >= 1, 'LETARGO', 1],
      ['Dois tenentes', 'Neutralizar dois tenentes', downs >= 2, 'LETARGO', 2],
      ['Queda da LETARGO', 'Vencer o confronto final', (s.victories || 0) >= 1, 'LETARGO', 3],
      ['Duas temporadas', 'Vencer a LETARGO duas vezes', (s.victories || 0) >= 2, 'LETARGO', 3],
      ['Dossiê lido', 'Ler uma mensagem interceptada', !!s.readIc, 'LETARGO', 1],
      ['Fase 2', 'Subir para a fase de volume', ph2 >= 2, 'Fases', 2],
      ['Fase 3', 'Subir para a fase de intensidade', ph2 >= 3, 'Fases', 2],
      ['Ciclo completo', 'Passar pelas 3 fases', (s.cycles || 0) >= 1, 'Fases', 3]
    ];
    return M.filter((m, i) => M.findIndex((x) => x[0] === m[0]) === i && !(m[0] === 'Operação NÚCLEO' && !(plan && plan.workouts.D)));
  }

  /* progresso */
  const FEEL_NAME = { leve: 'leve', medida: 'na medida', pesado: 'pesado' };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function renderProgress() {
    const H = hist(), s = st2(), plan = s.plan, r = rank();
    const total = H.reduce((a, h) => a + (h.secs || 0), 0);
    // cartões 2×2 com números grandes
    const firstAt = H.length ? new Date(H[0].at) : null;
    const avgMin = H.length ? Math.round(H.reduce((a, h) => { const d = new Date(h.at); return a + d.getHours() * 60 + d.getMinutes(); }, 0) / H.length) : null;
    let goal = 0;
    if (plan) { const ps = plan.phaseStart || plan.created, wk = Math.max(1, Math.ceil((Date.now() - ps) / (7 * 864e5))), want = Math.min(4, wk) * plan.week.length;
      goal = Math.min(100, Math.round(100 * H.filter((h) => new Date(h.at).getTime() >= ps).length / (4 * plan.week.length))); void want; }
    const sw = streakWeeks(), best = Math.max(sw, longestWeeks());
    $('#pgStats').innerHTML = [
      ['i-flame', 'Sequência', sw, sw === 1 ? 'semana' : 'semanas', `Recorde: ${best}`],
      ['i-check', 'Total de treinos', H.length, '', firstAt ? `Desde ${firstAt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}` : 'Comece hoje'],
      ['i-clock', 'Horário médio', avgMin == null ? 0 : Math.floor(avgMin / 60), '', avgMin == null ? 'sem dados' : 'em que você treina'],
      ['i-medal', 'Meta da fase', goal, '%', `Fase ${(plan && plan.phase) || 1} · 4 semanas`]]
      .map(([ic, t, v, u, sub], i) => `<div class="tile" data-tilt><span class="tile-t"><svg class="ic"><use href="#${ic}"/></svg>${t}</span><b class="tile-n">${i === 2 && avgMin != null ? `<span>${String(Math.floor(avgMin / 60)).padStart(2, '0')}:${String(avgMin % 60).padStart(2, '0')}</span>` : `<span data-count="${v}">${v}</span>${u ? `<small>${u}</small>` : ''}`}</b>${i === 3 ? `<span class="tile-bar"><i style="transform:scaleX(${goal / 100})"></i></span>` : ''}<span class="tile-s">${sub}</span></div>`).join('');
    // calendário de quadradinhos: colunas = semanas, linhas = segunda a domingo
    const NW = innerWidth < 600 ? 12 : 20, ws = weekStart(), today = new Date(); today.setHours(0, 0, 0, 0);
    const since = plan ? new Date(plan.created) : today; since.setHours(0, 0, 0, 0);
    const end = new Date(ws); end.setDate(end.getDate() - 7 * heatOff * NW);
    const secsOf = {}; H.forEach((h) => { const d = new Date(h.at); d.setHours(0, 0, 0, 0); secsOf[d.getTime()] = (secsOf[d.getTime()] || 0) + (h.secs || 600); });
    let cells = Planner.DAY_SHORT.map((d, i) => `<span class="hm-h" style="grid-row:${i + 1};grid-column:1">${d[0]}</span>`).join(''), did = 0, k = 0;
    for (let c = NW - 1; c >= 0; c--) {
      const w0 = new Date(end); w0.setDate(w0.getDate() - 7 * c);
      for (let i = 0; i < 7; i++) {
        const d = new Date(w0); d.setDate(d.getDate() + i);
        const sec = secsOf[d.getTime()] || 0, planned = plan && plan.week.some((x) => x.day === i);
        const lv = sec ? (sec >= 1200 ? 3 : sec >= 600 ? 2 : 1) : 0;
        const cls = lv ? `l${lv}` : d > today ? 'fut' : planned && d >= since && d < today ? 'miss' : '';
        if (lv) did++;
        cells += `<span class="hm-d ${cls}${d.getTime() === today.getTime() ? ' today' : ''}" style="grid-row:${i + 1};grid-column:${NW - c + 1};--i:${k++}" title="${d.toLocaleDateString('pt-BR')}${lv ? ` · ${Math.round(sec / 60)} min` : ''}"></span>`;
      }
    }
    const first = new Date(end); first.setDate(first.getDate() - 7 * (NW - 1)); const last = new Date(end); last.setDate(last.getDate() + 6);
    const cal = $('#pgCal'); cal.style.setProperty('--nw', NW); cal.innerHTML = cells;
    cal.setAttribute('aria-label', `${did} dia${did === 1 ? '' : 's'} de treino entre ${first.toLocaleDateString('pt-BR')} e ${last.toLocaleDateString('pt-BR')}`);
    $('#heatRange').textContent = `${first.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })} — ${last.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    $('#heatNext').disabled = heatOff === 0;
    // gráfico de minutos por semana (8 semanas)
    const wk = Array.from({ length: 8 }, (_, i) => { const a = new Date(ws); a.setDate(a.getDate() - 7 * (7 - i)); const b = new Date(a); b.setDate(b.getDate() + 7);
      return { a, m: Math.round(H.filter((h) => { const t = new Date(h.at); return t >= a && t < b; }).reduce((x, h) => x + (h.secs || 0), 0) / 60) }; });
    const mx = Math.max(30, ...wk.map((x) => x.m)), X = (i) => 20 + i * (280 / 7), Y = (m) => 110 - (m / mx) * 90;
    const line = wk.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(x.m).toFixed(1)}`).join(' ');
    $('#pgChart').innerHTML = `<svg viewBox="0 0 320 132" class="chart" role="img" aria-label="Minutos por semana nas últimas 8 semanas: ${wk.map((x) => x.m).join(', ')}">
      <defs><linearGradient id="chG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d4b872" stop-opacity=".45"/><stop offset="1" stop-color="#d4b872" stop-opacity="0"/></linearGradient></defs>
      ${[0, .5, 1].map((f) => `<line x1="20" x2="300" y1="${110 - f * 90}" y2="${110 - f * 90}" class="ch-grid"/><text x="16" y="${113 - f * 90}" class="ch-y">${Math.round(mx * f)}</text>`).join('')}
      <path d="${line} L300 110 L20 110 Z" fill="url(#chG)" class="ch-area"/><path d="${line}" class="ch-line" pathLength="1"/>
      ${wk.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.m)}" r="${i === 7 ? 4 : 2.6}" class="ch-dot${i === 7 ? ' now' : ''}"/><text x="${X(i)}" y="126" class="ch-x">${x.a.getDate()}/${x.a.getMonth() + 1}</text>`).join('')}</svg>`;
    // evolução por treino
    const keys = plan ? ORDER.filter((k) => plan.workouts[k]) : [];
    $('#pgByW').innerHTML = keys.map((k) => {
      const hs = H.filter((h) => h.key === k), last = hs[hs.length - 1], a = adjOf(k);
      const feels = hs.slice(-3).map((h) => FEEL_NAME[h.feel] || '—').join(' → ');
      return `<li><button type="button" class="tcard" data-w="${k}"><span class="tl">${label(k)}</span><span class="tb"><b>${plan.workouts[k].name}</b>
        <small>${hs.length} vez${hs.length === 1 ? '' : 'es'}${last ? ` · último: ${new Date(last.at).toLocaleDateString('pt-BR')}` : ' · ainda não feito'}</small>
        ${feels ? `<small>Esforço: ${feels}</small>` : ''}${adjText(a) ? `<em>${adjText(a)}</em>` : ''}</span><svg class="ic"><use href="#i-right"/></svg></button></li>`;
    }).join('');
    // medalhas
    const M = medals(), got = M.filter((m) => m[2]).length;
    const TIER = ['', 'bronze', 'prata', 'ouro'], cats = [...new Set(M.map((m) => m[3]))];
    $('#pgMedals').innerHTML = cats.map((c) => { const L = M.filter((m) => m[3] === c);
      return `<li class="md-cat"><h4>${c} <small>${L.filter((m) => m[2]).length}/${L.length}</small></h4><ul>${L.map(([t, d, ok, , tier]) => `<li class="${ok ? 'got' : 'locked'} t${tier}"><svg class="ic md-ic" aria-hidden="true"><use href="#i-medal"/></svg><b>${t}</b><small>${d}</small><span class="sr-only">${ok ? 'conquistada' : 'bloqueada'}, ${TIER[tier]}</span></li>`).join('')}</ul></li>`; }).join('');
    $('#pgMedalsN').textContent = `${got} de ${M.length}`;
    $('#pgMedals').setAttribute('aria-label', `${got} de ${M.length} medalhas`);
    // histórico com detalhes
    const byM = {}; H.slice().reverse().forEach((h) => { const d = new Date(h.at), k2 = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`; (byM[k2] = byM[k2] || []).push(h); });
    $('#pgHist').innerHTML = H.length ? Object.keys(byM).sort().reverse().slice(0, 6).map((k2) => { const L = byM[k2], d0 = new Date(L[0].at);
      return `<section class="rec-m"><h4><span>${d0.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span><b>${L.length}</b></h4><ol class="pg-hist">${L.map((h) => { const d = new Date(h.at);
        return `<li><details><summary><b>${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })} · ${h.title}</b><span>${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span></summary>
        <p>Duração ${mmss(h.secs || 0)} · esforço ${h.feel ? FEEL_NAME[h.feel] : 'não marcado'}${h.phase ? ` · fase ${h.phase}` : ''}.</p></details></li>`; }).join('')}</ol></section>`; }).join('')
      : '<p class="empty">Nenhum treino ainda. Quando você terminar um treino guiado, ele aparece aqui.</p>';
    $('#pgTitle').dataset.rank = r.name;
  }
  $('#progress').addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) openWorkout(b.dataset.w); });
  let heatOff = 0;
  $('#heatPrev').addEventListener('click', () => { heatOff++; renderProgress(); });
  $('#heatNext').addEventListener('click', () => { heatOff = Math.max(0, heatOff - 1); renderProgress(); });
  function longestWeeks() {
    const plan = st2().plan; if (!plan) return 0;
    const need = plan.week.length; let best = 0, run = 0; const ws = weekStart();
    for (let k = 104; k >= 0; k--) { const s0 = new Date(ws); s0.setDate(s0.getDate() - 7 * k); if (Object.keys(doneDays(s0)).length >= need) { run++; best = Math.max(best, run); } else if (k > 0) run = 0; }
    return best;
  }

  /* agente: credencial, meu plano, patentes, equipe */
  const TEAM = [['Dir. Vale', 'Operações', 'Define as operações da semana e acompanha a sua constância.'],
    ['Ag. Lira', 'Inteligência', 'Lê os seus relatórios de esforço e ajusta repetições e séries.'],
    ['Dra. Sena', 'Equipe médica', 'Lembra: técnica, descanso, comida e sono. Dor não faz parte do treino.']];
  /* foto da credencial: abre a imagem (corrigindo a rotação), deixa enquadrar arrastando e com zoom, e guarda pequena */
  async function loadPhoto(f) {
    const heic = /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '');
    try { if (window.createImageBitmap) return await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (_) {}
    const url = await new Promise((res, rej) => { const rd = new FileReader(); rd.onload = () => res(rd.result); rd.onerror = rej; rd.readAsDataURL(f); });
    return await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(heic ? 'heic' : 'decode')); im.src = url; })
      .catch((e) => { throw new Error(heic ? 'heic' : e.message); });
  }
  const PE = { img: null, z: 1, x: 0, y: 0 };
  function peDraw() {
    const cv = $('#peCanvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height, im = PE.img; if (!im) return;
    const base = Math.max(W / im.width, H / im.height), sc = base * PE.z, w = im.width * sc, h = im.height * sc;
    PE.x = Math.min(0, Math.max(W - w, PE.x)); PE.y = Math.min(0, Math.max(H - h, PE.y));
    g.fillStyle = '#111'; g.fillRect(0, 0, W, H); g.drawImage(im, PE.x, PE.y, w, h);
  }
  function peOpen(im) {
    PE.img = im; PE.z = 1; const cv = $('#peCanvas'), W = cv.width, H = cv.height, base = Math.max(W / im.width, H / im.height);
    PE.x = (W - im.width * base) / 2; PE.y = (H - im.height * base) / 4; // rosto costuma ficar na parte de cima
    $('#peZoom').value = 1; $('#photoEd').hidden = false; peDraw(); $('#peOk').focus();
  }
  function peClose() { $('#photoEd').hidden = true; PE.img = null; $('#credFile').closest('label').focus(); }
  (() => {
    const cv = $('#peCanvas'); let drag = null; const pts = new Map(); let pinch = null;
    const k = () => cv.width / cv.getBoundingClientRect().width;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, px: PE.x, py: PE.y };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: PE.z }; } });
    cv.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoomTo(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d); return; }
      if (drag) { PE.x = drag.px + (e.clientX - drag.x) * k(); PE.y = drag.py + (e.clientY - drag.y) * k(); peDraw(); }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo(PE.z * (e.deltaY < 0 ? 1.08 : 0.93)); }, { passive: false });
    function zoomTo(z) {
      const W = cv.width, H = cv.height, im = PE.img; if (!im) return; z = Math.max(1, Math.min(4, z));
      const base = Math.max(W / im.width, H / im.height), cx = (W / 2 - PE.x) / (base * PE.z), cy = (H / 2 - PE.y) / (base * PE.z);
      PE.z = z; PE.x = W / 2 - cx * base * z; PE.y = H / 2 - cy * base * z; $('#peZoom').value = z; peDraw();
    }
    $('#peZoom').addEventListener('input', (e) => zoomTo(+e.target.value));
    $('#peCancel').addEventListener('click', peClose);
    $('#photoEd').addEventListener('keydown', (e) => { if (e.key === 'Escape') peClose(); });
    $('#peOk').addEventListener('click', () => {
      const out = document.createElement('canvas'); out.width = 300; out.height = 400;
      out.getContext('2d').drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, 300, 400);
      const s = st2(); s.profile = s.profile || {};
      let q = 0.85, data = out.toDataURL('image/jpeg', q);
      while (data.length > 90000 && q > 0.4) { q -= 0.1; data = out.toDataURL('image/jpeg', q); }
      s.profile.photo = data; save2(); peClose(); renderAgent(); toast('Foto colocada na credencial.');
    });
  })();
  $('#credFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try { const im = await loadPhoto(f); e.target.value = ''; peOpen(im); }
    catch (err) {
      e.target.value = '';
      toast(err.message === 'heic' ? 'Essa foto está em HEIC, que o navegador não abre. Use um print da foto ou mude a câmera para JPG.' : 'Não deu para abrir essa imagem. Tente outra foto ou um print dela.');
    }
  });
  // trocar o codinome
  function codeForm(open) {
    const f = $('#credCodeForm'); f.hidden = !open; $('#credCodeBtn').setAttribute('aria-expanded', String(open));
    if (open) { const p = st2().profile || {}; $('#credCodeIn').value = p.code && p.code !== 'Agente' ? p.code : ''; $('#credCodeIn').focus(); $('#credCodeIn').select(); } else $('#credCodeBtn').focus();
  }
  $('#credCodeBtn').addEventListener('click', () => codeForm($('#credCodeForm').hidden));
  $('#credCodeCancel').addEventListener('click', () => codeForm(false));
  $('#credCodeForm').addEventListener('keydown', (e) => { if (e.key === 'Escape') codeForm(false); });
  $('#credCodeForm').addEventListener('submit', (e) => {
    e.preventDefault(); const v = $('#credCodeIn').value.trim().replace(/\s+/g, ' ').slice(0, 14);
    if (!v) { toast('Escreva um codinome.'); $('#credCodeIn').focus(); return; }
    const s = st2(); s.profile = s.profile || {}; s.profile.code = v; save2();
    codeForm(false); renderAgent(); toast(`Codinome trocado: Agente ${v}.`);
  });
  $('#credDel').addEventListener('click', () => { const s = st2(); if (s.profile) delete s.profile.photo; save2(); renderAgent(); toast('Foto removida.'); $('#credFile').focus(); });
  function renderAgent() {
    const s = st2(), p = s.profile || {}, r = rank(), plan = s.plan;
    const since = new Date((hist()[0] && hist()[0].at) || (plan && plan.created) || Date.now());
    const id = String((plan && plan.created) || 7).slice(-6);
    const nx = RANKS.find((x) => x[0] > r.total), pv = RANKS.filter((x) => x[0] <= r.total).pop();
    const rp = nx ? (r.total - pv[0]) / (nx[0] - pv[0]) : 1, RC = 2 * Math.PI * 30;
    const bars = Array.from(id + id).map((c, i) => `<i style="width:${1 + (+c % 3)}px;margin-right:${1 + ((+c + i) % 2)}px"></i>`).join('');
    // credencial no formato de um documento: faixa do órgão, foto, campos, assinatura, chip, holograma e zona de leitura
    const name = p.code ? String(p.code).toUpperCase() : 'AGENTE';
    const issued = new Date((plan && plan.created) || Date.now()), valid = new Date(issued); valid.setFullYear(valid.getFullYear() + 2);
    const dmy = (d) => d.toLocaleDateString('pt-BR');
    const mrzTxt = (t, n) => (t.normalize('NFD').replace(/[^A-Z0-9]/gi, '').toUpperCase() + '<'.repeat(n)).slice(0, n);
    const ymd = (d) => String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    const mrz = [`ID<007<${mrzTxt(name, 10)}<<${mrzTxt(r.name, 14)}`.padEnd(36, '<').slice(0, 36), `${id}<BRA<${ymd(issued)}<${ymd(valid)}<00${r.total % 10}<<<<<<`.padEnd(36, '<').slice(0, 36)];
    let seed = [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) % 1000) / 1000;
    let sig = 'M4 22'; for (let i = 0; i < Math.min(9, 3 + name.length); i++) { const x = 10 + i * 11; sig += ` C${x - 4} ${4 + rnd() * 10} ${x + 2} ${30 - rnd() * 6} ${x + 7} ${12 + rnd() * 12}`; } sig += ' q10 -6 22 2';
    const photo = p.photo ? `<img src="${p.photo}" alt="">` : `<svg viewBox="0 0 60 70" class="cred-ph-ph"><circle cx="30" cy="24" r="12"/><path d="M8 70c2-16 11-24 22-24s20 8 22 24"/></svg>`;
    const base = BOND[0]; // QG em Londres
    const F = (pt, en, v, cls = '') => `<div class="bd-f ${cls}"><dt>${pt}<i>/${en}</i></dt><dd>${v}</dd></div>`;
    const ticks = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2, r1 = i % 4 ? 88 : 84; return `M${(100 + Math.cos(a) * r1).toFixed(1)} ${(100 + Math.sin(a) * r1).toFixed(1)}L${(100 + Math.cos(a) * 92).toFixed(1)} ${(100 + Math.sin(a) * 92).toFixed(1)}`; }).join('');
    const emblem = `<svg class="bd-emb" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="bdArc" d="M100 100m-74 0a74 74 0 1 1 148 0a74 74 0 1 1 -148 0"/></defs>
      <circle cx="100" cy="100" r="95"/><circle cx="100" cy="100" r="80"/><path d="${ticks}"/>
      <text><textPath href="#bdArc" startOffset="0">SERVIÇO DE OPERAÇÕES · PROTOCOLO 007 · AGENCY OF OPERATIONS ·</textPath></text>
      <circle cx="100" cy="100" r="58"/><ellipse cx="100" cy="100" rx="24" ry="58"/><ellipse cx="100" cy="100" rx="45" ry="58"/><path d="M42 100h116M48 72h104M48 128h104M100 42v116"/>
      <text class="bd-emb-n" x="100" y="114" text-anchor="middle">007</text></svg>`;
    $('#cred').classList.add('badge');
    $('#cred').innerHTML = `<div class="bd-clip" aria-hidden="true"><span class="bd-metal"></span><span class="bd-strap"><i></i></span></div>
      <div class="bd-sleeve"><div class="bd-top" aria-hidden="true"><i></i><b></b><i></i></div>
      <div class="bd-card">
        <svg class="bd-guil" viewBox="0 0 400 250" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<path d="M0 ${8 + i * 11} ${Array.from({ length: 16 }, (_, j) => `Q${j * 25 + 12.5} ${8 + i * 11 + (j % 2 ? 6 : -6)} ${j * 25 + 25} ${8 + i * 11}`).join(' ')}"/>`).join('')}</svg>
        ${emblem}
        <div class="bd-org bd-org-t"><span>Serviço de<br>Operações<br>Especiais</span><span>Agency of<br>Special<br>Operations</span></div>
        <div class="bd-title"><b>PROTOCOLO 007</b><small>Credencial de agente</small></div>
        <div class="bd-photo${p.photo ? ' has' : ''}">${photo}</div>
        <dl class="bd-dl">
          ${F('Nome de código', 'Codename', name, 'w2')}
          ${F('Patente', 'Rank', r.name, 'w2')}
          ${F('Nº do documento', 'Document No', `007-${id}`)}${F('Base', 'Base', base[2])}
          ${F('Emissão', 'Issued', dmy(issued))}${F('Validade', 'Expiry', dmy(valid))}
          ${F('Missões', 'Missions', String(r.total).padStart(3, '0'))}${F('Nível', 'Clearance', Math.min(7, 1 + RANKS.filter((x) => x[0] <= r.total).length))}
        </dl>
        <div class="bd-org bd-org-b"><span>Agencia de<br>Operaciones<br>Especiales</span><span>Agence des<br>Opérations<br>Spéciales</span></div>
        <div class="bd-sig"><svg viewBox="0 0 120 34" aria-hidden="true"><path d="${sig}"/></svg></div>
      </div><i class="bd-glare" aria-hidden="true"></i></div>`;
    void mrz;
    $('#cred').setAttribute('aria-label', `Credencial de agente: ${name}, ${r.name}, número 007-${id}, ${r.total} treinos, válida até ${dmy(valid)}${p.photo ? ', com foto' : ''}`);
    $('#credUpT').textContent = p.photo ? 'Trocar foto' : 'Colocar foto'; $('#credDel').hidden = !p.photo;
    $('#credProg').innerHTML = `<p class="infl-lbl"><span>${nx ? `Rumo a ${nx[1]}` : 'Patente máxima'} · ${r.next}</span><b>${Math.round(rp * 100)}%</b></p><div class="tile-bar"><i style="transform:scaleX(${rp})"></i></div>`;
    void bars; void RC;
    if (plan) {
      const ph = plan.phase || 1, due = Fases.due(plan);
      $('#agPlan').innerHTML = `<p><b>${plan.custom ? 'Plano completo' : 'Plano gerado'}</b> · ${plan.week.map((w) => `${Planner.DAY_SHORT[w.day]} ${w.keys.map(label).join('+')}`).join(' · ')} · ${timeTxt()}</p>
        <p>Fase ${ph} de 3 · ${Fases.NAMES[ph]}${s.cycles ? ` · ciclo ${s.cycles + 1}` : ''}</p>
        <p class="st-line">${due ? 'A troca de fase já está liberada.' : `Troca de fase em ${Fases.nextDate(plan).toLocaleDateString('pt-BR')}.`}</p>`;
      $('#agPhase').hidden = !due;
    } else { $('#agPlan').innerHTML = '<p>Nenhum plano ainda.</p>'; $('#agPhase').hidden = true; }
    $('#agRanks').innerHTML = RANKS.map(([n, t]) => `<li class="${r.total >= n ? 'got' : ''}${r.name === t ? ' cur' : ''}"><b>${t}</b><small>${n ? `${n} treinos` : 'início'}</small></li>`).join('');
    $('#agTeam').innerHTML = TEAM.map(([n, f, l]) => `<li><b>${n} · ${f}</b><span>${l}</span></li>`).join('');
  }
  $('#agPhase').addEventListener('click', () => go('phase'));

  /* troca de fase */
  function renderPhase() {
    const plan = st2().plan; if (!plan) return;
    const ph = plan.phase || 1;
    $('#phLede').textContent = `Você está na Fase ${ph} de 3 (${Fases.NAMES[ph]}). Três perguntas rápidas e o plano da próxima fase é gerado de novo.`;
    $('#phForm').reset(); $('#phForm').hidden = false; $('#phResult').hidden = true; $('#phErr').textContent = '';
  }
  $('#phForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (n) => { const x = $(`#phForm input[name="${n}"]:checked`); return x && x.value; };
    const ans = { ease: v('phEase'), freq: v('phFreq'), pain: v('phPain') };
    if (!ans.ease || !ans.freq || !ans.pain) { $('#phErr').textContent = 'Responda as três perguntas.'; return; }
    const s = st2(), old = s.plan, d = Fases.decide(ans, old.phase || 1);
    let base;
    if (old.custom) base = Combinado.build();
    else {
      if (d.levelUp && s.profile) s.profile.exp = Math.min((s.profile.exp || 0) + 1, 2);
      base = Planner.generate(s.profile);
    }
    if (d.levelUp) s.cycles = (s.cycles || 0) + 1;
    const plan = Fases.apply(base, d.phase, BANK.concat(EXTRA_BANK));
    plan.phaseStart = Date.now(); plan.created = old.created || plan.created;
    s.plan = plan; s.maxPhase = Math.max(s.maxPhase || 1, d.phase); s.adj = {};
    (s.phases = s.phases || []).push({ at: new Date().toISOString(), from: old.phase || 1, to: d.phase, ans });
    save2();
    $('#phForm').hidden = true; $('#phResult').hidden = false;
    $('#phResult').innerHTML = `<p class="r-kind">${d.stay ? 'Fase mantida' : 'Plano atualizado'}</p><h3>Fase ${d.phase} de 3 · ${Fases.NAMES[d.phase]}</h3><p class="lede">${d.msg}</p>
      <div class="plan-actions"><button class="btn btn-gold" type="button" data-go="plan"><span>Ver o novo plano</span><svg class="ic"><use href="#i-arrow"/></svg></button></div>`;
    $('[data-go]', $('#phResult')).addEventListener('click', () => go('plan'));
  });

  /* ajuste pelo esforço marcado (2 "leves" seguidos: +2 repetições · 1 "pesado": uma série a menos no próximo) */
  function adjOf(k) { const s = st2(); return (s.adj && s.adj[k]) || { reps: 0, minus: false }; }
  function adjText(a) { return [a.reps ? `+${a.reps} repetições (você marcou leve)` : '', a.minus ? '1 série a menos no próximo (último foi pesado)' : ''].filter(Boolean).join(' · '); }
  function adjAfterRun(k, feel) {
    const s = st2(); s.adj = s.adj || {}; const a = Object.assign({ reps: 0, minus: false }, s.adj[k]);
    a.minus = feel === 'pesado';
    const fs = hist().filter((h) => h.key === k).slice(-2).map((h) => h.feel);
    if (fs.length === 2 && fs.every((f) => f === 'leve')) a.reps = Math.min(a.reps + 2, 4);
    if (feel === 'pesado') a.reps = Math.max(a.reps - 2, 0);
    s.adj[k] = a;
  }
  function applyAdj(k, items, sets) {
    const a = adjOf(k);
    if (a.reps) items.forEach((it) => { if (it.reps && !it.finisher) { it.reps += a.reps; if (it.range) it.range = Fases.bumpRange(it.range, a.reps); } });
    return a.minus ? Math.max(1, sets - 1) : sets;
  }

  /* configurações */
  // séries do exercício atual: feitas em dourado, a atual acesa
  function setPills(n, cur, resting) {
    const el = $('#rSets'); if (!el) return;
    el.hidden = !(n > 1);
    el.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => { const k = i + 1, st = k < cur ? 'done' : k === cur ? (resting ? 'next' : 'cur') : '';
      return `<li class="${st}"><span>${k}</span>${st === 'done' ? '<svg class="ic"><use href="#i-check"/></svg>' : ''}</li>`; }).join('') : '';
  }
  function renderSettings() {
    const s = st2(), plan = s.plan, pr = prefs();
    $('#stPlan').textContent = plan ? `Em uso: ${plan.custom ? 'Plano completo (o seu treino com o melhor do plano gerado)' : 'Plano gerado pelas suas respostas'} · Fase ${plan.phase || 1} de 3.` : 'Nenhum plano ainda.';
    $('#stDays').textContent = plan ? `Treinos: ${plan.week.map((w) => `${Planner.DAY_NAMES[w.day]} (${w.keys.map(label).join(' + ')})`).join(', ')}.` : '';
    $('#stTime').value = pr.time; $('#stVib').checked = pr.vib; $('#stWake').checked = pr.wake; $('#stSkip').checked = pr.skip; $('#stMusic').checked = pr.music; $('#stSfx').checked = pr.sfx; $('#stClicks').checked = pr.clicks;
    $('#stSnd').checked = pr.snd; $('#stCalm').checked = pr.calm; $('#stRest').value = String(pr.rest);
  }
  $('#stTime').addEventListener('change', (e) => { if (e.target.value) { prefs().time = e.target.value; save2(); toast(`Horário: ${timeTxt()}.`); } });
  [['#stVib', 'vib'], ['#stWake', 'wake'], ['#stSkip', 'skip'], ['#stSnd', 'snd'], ['#stCalm', 'calm'], ['#stMusic', 'music'], ['#stSfx', 'sfx'], ['#stClicks', 'clicks']].forEach(([sel, k]) => $(sel).addEventListener('change', (e) => { prefs()[k] = e.target.checked; save2(); }));
  $('#stRest').addEventListener('change', (e) => { prefs().rest = +e.target.value; save2(); });
  $('#stCombined').addEventListener('click', useCombined);
  $('#stRedo').addEventListener('click', startOnboard);
  $('#stBack').addEventListener('click', () => go(lastTab));
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  $('#stIcs').addEventListener('click', () => {
    const plan = st2().plan; if (!plan) { toast('Crie um plano primeiro.'); return; }
    const [h, m] = prefs().time.split(':'), BY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], pad = (n) => String(n).padStart(2, '0');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ev = plan.week.map((w) => {
      const d = new Date(); d.setDate(d.getDate() + ((w.day - dayIdx(d) + 7) % 7));
      const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
      const k0 = w.keys[0], [, , city] = site(k0, d), V = vil(), lt = V.lts.find((l) => l.key === k0) || V.lts[w.day % V.lts.length];
      const who = lt ? lt.id : 'boss', L = ATK_MSG[who], nm = (st2().profile && st2().profile.code) || '';
      const said = L[w.day % L.length].replace(/\{city\}/g, city).replace(/\{name\}/g, nm).replace(' agente ,', ',').replace(/[,;\\]/g, (c) => '\\' + c);
      const title = `LETARGO ataca ${city} · Op. ${opName(k0)} (${w.keys.map((k) => `Treino ${label(k)}`).join(' + ')})`;
      return ['BEGIN:VEVENT', `UID:p007-${w.day}-${plan.created}@protocolo007`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${h}${m}00`, 'DURATION:PT45M',
        `RRULE:FREQ=WEEKLY;BYDAY=${BY[w.day]}`, `SUMMARY:${title}`, `DESCRIPTION:${Rostos.NAMES[who]}: “${said}” Contra-ataque: abra o PROTOCOLO 007 e toque em Começar.`,
        'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', `DESCRIPTION:${Rostos.NAMES[who]}: ${said}`, 'END:VALARM',
        'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'END:VALARM', 'END:VEVENT'].join('\r\n');
    });
    download('protocolo-007-treinos.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PROTOCOLO 007//PT-BR', 'CALSCALE:GREGORIAN'].concat(ev, ['END:VCALENDAR']).join('\r\n') + '\r\n', 'text/calendar');
    toast('Arquivo baixado. Abra-o para colocar os ataques na agenda.');
  });
  $('#stExport').addEventListener('click', () => {
    download(`protocolo-007-dados-${ymd(new Date())}.json`, JSON.stringify({ app: 'protocolo-007', v: 2, at: new Date().toISOString(), data: st2() }, null, 2), 'application/json');
    toast('Dados exportados.');
  });
  $('#stImport').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(rd.result);
        if (j.app !== 'protocolo-007' || !j.data || typeof j.data !== 'object') throw new Error('formato');
        localStorage.setItem(KEY2, JSON.stringify(j.data)); toast('Dados importados.'); setTimeout(() => location.reload(), 600);
      } catch (_) { toast('Arquivo não reconhecido. Use um arquivo exportado pelo PROTOCOLO 007.'); }
    };
    rd.readAsText(f); e.target.value = '';
  });
  (() => { // segurar para apagar tudo
    const b = $('#stWipe'), fill = $('.r-fill', b); let t = 0;
    const cancel = () => { clearTimeout(t); fill.style.transition = 'transform .2s'; fill.style.transform = 'scaleX(0)'; };
    const wipeAll = () => { try { localStorage.removeItem(KEY2); localStorage.removeItem(KEY); } catch (_) {} location.reload(); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); fill.style.transition = 'transform 1500ms linear'; fill.style.transform = 'scaleX(1)'; t = setTimeout(wipeAll, 1500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, cancel));
    b.addEventListener('click', (e) => { if (e.detail === 0) { if (confirm('Apagar todos os dados do PROTOCOLO 007 neste aparelho?')) wipeAll(); } });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  })();

  /* ---------- Etapa 6: o vilão ---------- */
  const vil = () => Vilao.state(st2().plan, hist(), st2().season);
  const bar = (v, lbl) => `<div class="infl-bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${lbl}: ${v}%"><i style="transform:scaleX(${v / 100})"></i></div>`;
  function renderThreat() {
    const V = vil(); if (!st2().plan) return;
    $('#thBoss').innerHTML = `<div class="boss-face" aria-hidden="true">${Rostos.svg('boss')}<i class="bf-scan"></i></div><p class="r-kind">Organização · ${Vilao.BOSS.org} · temporada ${V.season.n}</p><h3>${Vilao.BOSS.name}</h3><p>${Vilao.BOSS.about}</p>
      <p class="infl-lbl"><span>Influência geral</span><b>${V.overall}%</b></p>${bar(V.overall, 'Influência geral da LETARGO')}`;
    $('#thLts').innerHTML = V.lts.map((l) => `<li><button type="button" class="lt-card${l.defeated ? ' down' : ''}" data-lt="${l.id}">
      <span class="lt-face${l.defeated ? ' x' : ''}" aria-hidden="true">${Rostos.svg(l.id)}</span>
      <span class="lt-top"><b>${l.name}</b><small>${l.alias}</small></span><span class="lt-pow">${l.power} Ligado ao ${l.key ? `Treino ${label(l.key)}` : 'qualquer treino'}.</span>
      <span class="infl-lbl"><span>${l.defeated ? 'Neutralizado' : `Influência · ${l.wins} de ${V.toWin} treinos`}</span><b>${l.infl}%</b></span>${bar(l.infl, `Influência de ${l.name}`)}
      ${l.defeated ? '<span class="stamp" aria-hidden="true">Neutralizado</span>' : ''}</button></li>`).join('');
    const c = $('#thConfront');
    if (V.won) c.innerHTML = `<p class="r-kind">Confronto final</p><h3>A LETARGO caiu nesta temporada</h3><p>Viktor Torpor foi derrubado. A próxima temporada começa quando você quiser.</p>
      <button class="btn btn-gold" type="button" data-victory><span>Ver o relatório final</span></button>`;
    else if (V.confrontReady) c.innerHTML = `<p class="r-kind">Confronto final liberado</p><h3>Viktor Torpor está exposto</h3><p>Os três tenentes caíram. Missão especial: o melhor de cada treino, em circuito de 3 voltas.</p>
      <button class="btn btn-gold btn-wide" type="button" data-confront><span>Começar o confronto</span><svg class="ic"><use href="#i-arrow"/></svg></button>`;
    else c.innerHTML = `<p class="r-kind">Confronto final · trancado</p><h3>Viktor Torpor</h3><p>Neutralize os três tenentes para expor o chefe. Faltam ${V.lts.filter((l) => !l.defeated).length}.</p>`;
  }
  let curLt = null;
  $('#threat').addEventListener('click', (e) => {
    const l = e.target.closest('[data-lt]'); if (l) { curLt = l.dataset.lt; go('lieutenant'); return; }
    if (e.target.closest('[data-confront]')) { curW = 'confronto'; go('workout'); return; }
    if (e.target.closest('[data-victory]')) go('victory');
  });
  function renderLieutenant() {
    const V = vil(), l = V.lts.find((x) => x.id === curLt); if (!l) return;
    $('#ltFace').innerHTML = Rostos.svg(l.id); $('#ltFace').classList.toggle('x', l.defeated); $('#ltAlias').textContent = l.alias; $('#ltName').textContent = l.name; $('#ltPower').textContent = `${l.power} Ligado ao ${l.key ? `Treino ${label(l.key)}` : 'qualquer treino'}.`;
    $('#ltInfl').innerHTML = `<p class="infl-lbl"><span>${l.defeated ? 'Neutralizado' : `Influência · cada treino tira ${V.hit}%`}</span><b>${l.infl}%</b></p>${bar(l.infl, `Influência de ${l.name}`)}`;
    $('#ltDossier').innerHTML = l.dossier.map(([k, v], i) => `<div><dt>${k}</dt><dd><button type="button" class="tarja" aria-expanded="false" aria-label="Revelar: ${k}" data-i="${i}"><span class="tx">${v}</span></button></dd></div>`).join('');
    const f = $('#ltFight'); f.hidden = l.defeated;
  }
  // tarjas: toque para revelar ou arraste o dedo por cima para raspar
  const openTarja = (t) => { t.setAttribute('aria-expanded', 'true'); t.removeAttribute('aria-label'); t.classList.add('open'); t.style.removeProperty('--rev'); Fx.tick(900, 0.08, 0.05); };
  let tDrag = null;
  $('#ltDossier').addEventListener('pointerdown', (e) => { const t = e.target.closest('.tarja'); if (!t || t.classList.contains('open')) return; tDrag = { t, x: e.clientX, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!tDrag) return; const r = tDrag.t.getBoundingClientRect(), k = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (Math.abs(e.clientX - tDrag.x) > 6) { tDrag.moved = true; tDrag.t.classList.add('scrub'); tDrag.t.style.setProperty('--rev', k.toFixed(3)); if (k > 0.85) { openTarja(tDrag.t); tDrag = null; } }
  });
  addEventListener('pointerup', () => { if (tDrag && tDrag.moved) { tDrag.t.classList.remove('scrub'); tDrag.t.style.removeProperty('--rev'); } tDrag = null; });
  $('#ltDossier').addEventListener('click', (e) => { const t = e.target.closest('.tarja'); if (t && !t.classList.contains('open')) openTarja(t); });
  $('#ltFight').addEventListener('click', () => {
    const l = vil().lts.find((x) => x.id === curLt), plan = st2().plan; if (!l || !plan) return;
    const ti = todayInfo();
    curW = l.key || (ti && ti.slot ? ti.slot.keys[0] : ORDER.find((k) => plan.workouts[k]));
    go('run');
  });
  // interceptação decifrada letra a letra
  let icT = 0;
  function renderIntercept() {
    const V = vil(), m = V.interception; clearInterval(icT);
    if (!m) { $('#icFrom').textContent = 'Nenhuma mensagem nova'; $('#icText').textContent = 'A frequência está em silêncio. Continue treinando.'; $('#icReply').hidden = true; return; }
    const s = st2(); s.readIc = m.id; save2();
    $('#icFrom').textContent = `De: ${m.from} · LETARGO`; $('#icReplyText').textContent = m.reply; $('#icReply').hidden = true;
    const el = $('#icText'), txt = m.text, G = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*';
    el.setAttribute('aria-label', txt);
    if (reduced) { el.textContent = txt; $('#icReply').hidden = false; return; }
    let i = 0;
    icT = setInterval(() => {
      i += 1;
      el.textContent = txt.slice(0, i) + txt.slice(i).replace(/\S/g, () => G[Math.floor(Math.random() * G.length)]);
      if (i >= txt.length) { clearInterval(icT); el.textContent = txt; $('#icReply').hidden = false; }
    }, 35);
  }
  $('#icAnswer').addEventListener('click', () => {
    const plan = st2().plan, ti = todayInfo(); if (!plan) return;
    curW = ti && ti.slot ? ti.slot.keys[0] : ORDER.find((k) => plan.workouts[k]); go('workout');
  });
  function renderVictory() {
    const s = st2(), last = s.lastVictory || {};
    $('#vcText').textContent = `Viktor Torpor foi derrubado na temporada ${last.season || 1}. Os três tenentes estão neutralizados. Uma nova temporada começa agora: a LETARGO volta mais forte e cada treino tira menos influência.`;
    const vb = $('#vcBurst'); vb.innerHTML = '<span class="vc-stamp">Neutralizado</span>' + Array.from({ length: 24 }, (_, i) => `<i style="--a:${i * 15}deg;--d:${60 + (i * 37) % 70}px;--t:${(i % 5) * 0.04}s"></i>`).join('');
    $('#vcStats').innerHTML = [[last.workouts || 0, 'treinos na temporada'], [last.days || 0, 'dias de operação'], [s.victories || 1, 'vitórias']].map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('');
  }
  function onConfrontWon() {
    const s = st2(), V = vil(), start = V.season.start;
    const n = hist().filter((h) => new Date(h.at).getTime() >= start).length;
    s.victories = (s.victories || 0) + 1;
    s.lastVictory = { season: V.season.n, workouts: n, days: Math.max(1, Math.round((Date.now() - start) / 864e5)) };
    s.season = { n: V.season.n + 1, start: Date.now() + 1 };
    save2();
  }

  // abrir o app direto na Central, se a pessoa preferir pular a abertura
  (() => { // dados do agente para o dossiê da abertura
    try {
      const s = st2(), pr = s.profile || {}, ti = todayInfo();
      let op = null, rgb = '184,154,85', mission = 'Dia de descanso · recuperação', city = '';
      if (ti && ti.slot) { const k = ti.slot.keys[0], w = ti.plan.workouts[k]; op = opName(k); rgb = opRgb(k); mission = `Treino ${label(k)} · ${w ? w.name : ''} · ${timeTxt()}`; city = (SITES[k] || [])[2] || ''; }
      else if (!ti) mission = 'Recrutamento · monte o seu plano';
      Opening.setData({ code: pr.code || 'Recruta', rank: rank().name, photo: pr.photo || null, op, opRgb: rgb, mission, city, date: new Date().toLocaleDateString('pt-BR') });
    } catch (_) {}
  })();
  if (prefs().skip && st2().plan) { Opening.stop(); reveal('central'); }

  /* ---------- progresso ---------- */
  const dossierById = (id) => DOSSIERS.find((d) => d.id === id);
  const doneCount = (d) => d.ex.filter((k) => S().done[d.id][k]).length;
  function lastWeek() { const cut = Date.now() - 7 * 864e5; return S().history.filter((h) => new Date(h.d).getTime() >= cut); }
  function nextDossier() {
    const hist = S().history;
    const last = {}; hist.forEach((h) => { last[h.dossier] = new Date(h.d).getTime(); });
    // continuar um dossiê já iniciado, senão o menos recente
    const started = DOSSIERS.find((d) => doneCount(d) > 0 && doneCount(d) < d.ex.length);
    if (started) return started;
    return DOSSIERS.slice().sort((a, b) => (last[a.id] || 0) - (last[b.id] || 0))[0];
  }
  const fmtDay = (iso) => { const d = new Date(iso); return { day: String(d.getDate()).padStart(2, '0'), text: d.toLocaleDateString('pt-BR', { weekday: 'long' }) + ', ' + d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') }; };

  function weekBar(el, n) {
    el.innerHTML = [0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
    el.setAttribute('aria-label', `${Math.min(n, 3)} de 3 missões na semana`);
  }

  /* ---------- central ---------- */
  function renderHQ() {
    const p = S().profile, wk = lastWeek().length, nd = nextDossier(), dn = doneCount(nd);
    $('#hqWho').textContent = `Agente ${p.code} · credencial ativa`;
    const nm = $('#nextMission');
    nm.dataset.letter = nd.id;
    nm.innerHTML = `
      <h3>Dossiê ${nd.id}<br>${nd.name}</h3>
      <p class="sub">${nd.sub}</p>
      <p class="meta"><span>${nd.ex.length} exercícios</span><span>≈ ${nd.min} min</span><span>${dn ? dn + ' concluído' + (dn > 1 ? 's' : '') : 'sem equipamento'}</span></p>
      <button class="btn btn-gold" type="button" data-open="${nd.id}"><span>${dn ? 'Continuar missão' : 'Iniciar missão'}</span><svg class="ic"><use href="#i-arrow"/></svg></button>`;
    $('[data-open]', nm).addEventListener('click', () => { carouselIndex = DOSSIERS.indexOf(nd); go('mission'); });
    const seed = (S().history.length + p.age) % 4;
    const lvlNote = level() < p.exp ? ' Volume ajustado ao seu perfil.' : '';
    $('#briefVale').innerHTML = `<div class="insignia" data-letter="V"></div><div><strong>Dir. Vale · Operações</strong><p>${DIRECTOR[seed]}${lvlNote}</p></div>`;
    $('#briefLira').innerHTML = `<div class="insignia" data-letter="L"></div><div><strong>Ag. Lira · Inteligência</strong><p>${INTEL[(seed + 1) % 4]}</p></div>`;
    $('#weekText').textContent = wk ? `${wk} de 3 missões nos últimos 7 dias` : 'Nenhuma missão nos últimos 7 dias. A primeira é a mais importante.';
    weekBar($('#weekBar'), wk);
  }

  /* ---------- missão: carrossel ---------- */
  let carouselIndex = 0;
  const track = $('#track'), carousel = $('#carousel');
  function exRow(d, key) {
    const ex = EXERCISES[key], r = rxText(ex), done = !!S().done[d.id][key];
    return `<li><button class="ex-row${done ? ' done' : ''}" type="button" data-d="${d.id}" data-k="${key}" aria-label="${ex.name}, ${r.label}${done ? ', concluído' : ''}. Abrir ficha">
      <span><span class="nm">${ex.name}</span><span class="rx">${r.label} · descanso ${r.rest} s${flagged(ex) ? ' · versão ajustada sugerida' : ''}</span></span>
      <span class="tick"><svg class="ic"><use href="#i-check"/></svg></span></button></li>`;
  }
  function panel(d) {
    const n = doneCount(d), tot = d.ex.length;
    return `<section class="panel" role="tabpanel" id="panel-${d.id}" aria-label="Dossiê ${d.id}" data-d="${d.id}">
      <div class="panel-split">
        <div class="panel-head"><h3>Dossiê ${d.id}<br>${d.name}</h3><p>${d.sub}</p><p class="warm"><b>Aquecimento · 3 min.</b> ${d.warm}</p></div>
        <div>
          <ul class="ex-list">${d.ex.map((k) => exRow(d, k)).join('')}</ul>
          <div class="panel-foot">
            <div class="progress"><div class="lbl"><span>Progresso do dossiê</span><span>${n} de ${tot}</span></div><div class="bar"><i style="transform:scaleX(${n / tot})"></i></div></div>
            <button class="btn ${n ? 'btn-gold' : 'btn-ghost'} end-btn" type="button" data-end="${d.id}" ${n ? '' : 'disabled'}><span>Encerrar missão</span></button>
          </div>
        </div>
      </div></section>`;
  }
  function renderMission() {
    track.innerHTML = DOSSIERS.map(panel).join('');
    $('#dTabs').innerHTML = DOSSIERS.map((d, i) => `<button type="button" role="tab" aria-selected="${i === carouselIndex}" data-i="${i}" aria-controls="panel-${d.id}">Dossiê ${d.id}</button>`).join('');
    $('#dDots').innerHTML = DOSSIERS.map(() => '<i></i>').join('');
    setIndex(carouselIndex, true);
  }
  function setIndex(i, instant) {
    carouselIndex = Math.max(0, Math.min(DOSSIERS.length - 1, i));
    track.classList.toggle('no-anim', !!instant || reduced);
    track.style.transform = `translateX(${-carouselIndex * 100}%)`;
    $$('#dTabs button').forEach((b, k) => b.setAttribute('aria-selected', String(k === carouselIndex)));
    $$('#dDots i').forEach((d, k) => d.classList.toggle('on', k === carouselIndex));
    $$('.panel', track).forEach((p, k) => { p.inert = k !== carouselIndex; p.setAttribute('aria-hidden', String(k !== carouselIndex)); });
    $('#prevD').disabled = carouselIndex === 0; $('#nextD').disabled = carouselIndex === DOSSIERS.length - 1;
  }
  $('#dTabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) setIndex(+b.dataset.i); });
  $('#prevD').addEventListener('click', () => setIndex(carouselIndex - 1));
  $('#nextD').addEventListener('click', () => setIndex(carouselIndex + 1));
  addEventListener('keydown', (e) => {
    if (current !== 'mission' || sheetOpen || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft') setIndex(carouselIndex - 1); if (e.key === 'ArrowRight') setIndex(carouselIndex + 1);
  });
  // deslizar com o dedo (ou arrastar com o mouse)
  (() => {
    let sx = 0, sy = 0, dx = 0, id = null, lock = null, moved = false;
    carousel.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; lock = null; moved = false; });
    carousel.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const mx = e.clientX - sx, my = e.clientY - sy;
      if (!lock) { if (Math.abs(mx) > 8 || Math.abs(my) > 8) lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; else return; }
      if (lock !== 'x') return;
      if (!moved) { moved = true; try { carousel.setPointerCapture(id); } catch (_) {} carousel.classList.add('dragging'); track.classList.add('no-anim'); }
      dx = mx;
      const edge = (carouselIndex === 0 && dx > 0) || (carouselIndex === DOSSIERS.length - 1 && dx < 0);
      const pct = (edge ? dx * 0.3 : dx) / carousel.clientWidth * 100;
      track.style.transform = `translateX(${-carouselIndex * 100 + pct}%)`;
    });
    const end = (e) => {
      if (e.pointerId !== id) return; id = null;
      carousel.classList.remove('dragging'); track.classList.remove('no-anim');
      if (moved) { const th = Math.min(90, carousel.clientWidth * 0.18); setIndex(carouselIndex + (dx < -th ? 1 : dx > th ? -1 : 0)); suppressClick = true; setTimeout(() => { suppressClick = false; }, 60); }
      moved = false;
    };
    carousel.addEventListener('pointerup', end); carousel.addEventListener('pointercancel', end);
  })();
  let suppressClick = false;
  track.addEventListener('click', (e) => {
    if (suppressClick) { e.preventDefault(); return; }
    const row = e.target.closest('.ex-row'); if (row) { openSheet(row.dataset.d, row.dataset.k, row); return; }
    const end = e.target.closest('[data-end]'); if (end) endMission(end.dataset.end);
  });

  function endMission(id) {
    const d = dossierById(id), n = doneCount(d);
    if (!n) return;
    S().history.unshift({ d: new Date().toISOString(), dossier: id, done: n, total: d.ex.length });
    S().history = S().history.slice(0, 60);
    S().done[id] = {}; save();
    lastDebrief = { id, n, total: d.ex.length };
    go('report');
  }
  let lastDebrief = null;

  /* ---------- ficha do exercício ---------- */
  const sheet = $('#sheet'), scrim = $('#scrim');
  let sheetOpen = false, cur = { d: null, k: null }, player = null, lastFocus = null;
  function openSheet(did, key, from) {
    cur = { d: did, k: key }; lastFocus = from || document.activeElement;
    fillSheet();
    sheet.hidden = false; scrim.hidden = false; void sheet.offsetWidth;
    sheet.classList.add('show'); scrim.classList.add('show'); sheetOpen = true;
    document.body.style.overflow = 'hidden';
    $('#sheetClose').focus({ preventScroll: true });
    startDemo();
  }
  function closeSheet(instant) {
    if (!sheetOpen) return; sheetOpen = false;
    if (player) { player.stop(); player = null; }
    sheet.classList.remove('show'); scrim.classList.remove('show');
    document.body.style.overflow = '';
    const fin = () => { sheet.hidden = true; scrim.hidden = true; };
    if (instant || reduced) fin(); else setTimeout(fin, 520);
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  function fillSheet() {
    const d = dossierById(cur.d), ex = EXERCISES[cur.k], r = rxText(ex);
    $('#exName').textContent = ex.name; $('#exGoal').textContent = ex.goal;
    $('#exRx').innerHTML = `<div><b>${r.sets}</b><span>séries</span></div><div><b>${r.amount}</b><span>${r.unit}${r.note === 'por perna' ? ' por perna' : ''}</span></div><div><b>${r.rest} s</b><span>descanso</span></div>`;
    const af = $('#altFirst');
    if (flagged(ex)) { af.hidden = false; af.innerHTML = `<b>Recomendado para o seu perfil:</b> ${ex.alt}`; } else af.hidden = true;
    $('#exSteps').innerHTML = ex.steps.map((s) => `<li>${s}</li>`).join('');
    $('#exCautions').innerHTML = ex.cautions.map((s) => `<li>${s}</li>`).join('');
    $('#exAlt').innerHTML = `<b>Alternativa mais leve.</b> ${ex.alt} <br><span style="color:var(--ivory-dim);font-size:.85rem">${ex.muscles}. Dor aguda, tontura ou falta de ar: pare e descanse.</span>`;
    const idx = d.ex.indexOf(cur.k);
    $('#exPrev').disabled = idx === 0; $('#exNext').disabled = idx === d.ex.length - 1;
    syncDone();
    $('#sheetBody').scrollTop = 0;
  }
  function syncDone() {
    const done = !!S().done[cur.d][cur.k], b = $('#exDone');
    b.setAttribute('aria-pressed', String(done));
    $('span', b).textContent = done ? 'Concluído' : 'Marcar como concluído';
  }
  function startDemo() {
    const ex = EXERCISES[cur.k], cv = $('#demo'), vid = $('#demoVideo'), tg = $('#demoToggle');
    if (player) player.stop();
    if (ex.video) { cv.hidden = true; vid.hidden = false; vid.src = ex.video; tg.hidden = true; $('#demoNote').textContent = ''; return; }
    vid.hidden = true; vid.removeAttribute('src'); cv.hidden = false; tg.hidden = false;
    $('#demoNote').textContent = ex.fast ? 'Ritmo rápido' : ex.hold ? 'Posição mantida' : 'Ritmo controlado';
    player = Figure.player(cv, ex);
    if (reduced) { player.still(1); setToggle(false); player.toggle(); } else { player.start(); setToggle(true); }
  }
  function setToggle(playing) {
    const b = $('#demoToggle'); b.setAttribute('aria-label', playing ? 'Pausar demonstração' : 'Reproduzir demonstração');
    $('use', b).setAttribute('href', playing ? '#i-pause' : '#i-play');
  }
  $('#demoToggle').addEventListener('click', () => { if (player) setToggle(player.toggle()); });
  $('#sheetClose').addEventListener('click', () => closeSheet());
  scrim.addEventListener('click', () => closeSheet());
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetOpen) closeSheet(); });
  $('#exDone').addEventListener('click', () => {
    const m = S().done[cur.d]; if (m[cur.k]) delete m[cur.k]; else m[cur.k] = true;
    save(); syncDone();
    const row = $(`.ex-row[data-d="${cur.d}"][data-k="${cur.k}"]`, track); if (row) row.classList.toggle('done', !!m[cur.k]);
    refreshPanel(cur.d);
    if (m[cur.k]) { const d = dossierById(cur.d); toast(doneCount(d) === d.ex.length ? 'Dossiê completo. Encerre a missão para registrar.' : 'Exercício registrado.'); }
  });
  function refreshPanel(id) {
    const d = dossierById(id), p = $(`.panel[data-d="${id}"]`, track); if (!p) return;
    const n = doneCount(d), tot = d.ex.length;
    $('.progress .lbl span:last-child', p).textContent = `${n} de ${tot}`;
    $('.bar i', p).style.transform = `scaleX(${n / tot})`;
    const eb = $('.end-btn', p); eb.disabled = !n; eb.classList.toggle('btn-gold', !!n); eb.classList.toggle('btn-ghost', !n);
  }
  function step(dir) {
    const d = dossierById(cur.d), i = d.ex.indexOf(cur.k) + dir; if (i < 0 || i >= d.ex.length) return;
    cur.k = d.ex[i]; fillSheet(); startDemo();
  }
  $('#exPrev').addEventListener('click', () => step(-1)); $('#exNext').addEventListener('click', () => step(1));
  // deslizar na ficha para trocar de exercício
  (() => {
    let sx = 0, sy = 0, on = false;
    const body = $('#sheetBody');
    body.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; on = true; }, { passive: true });
    body.addEventListener('touchend', (e) => { if (!on) return; on = false; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx < 0 ? 1 : -1); }, { passive: true });
  })();
  // prender o foco dentro da ficha
  sheet.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = $$('button:not([disabled]), [href], video[controls]', sheet).filter((x) => !x.hidden && x.offsetParent !== null); if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });

  /* ---------- relatório ---------- */
  function renderReport() {
    const p = S().profile, h = S().history, wk = lastWeek();
    $('#reportWho').textContent = `Agente ${p.code}`;
    const deb = $('#debrief');
    if (lastDebrief) {
      const full = lastDebrief.n === lastDebrief.total;
      deb.hidden = false;
      deb.innerHTML = `<strong>Dir. Vale · Relatório da missão</strong>${full ? `Dossiê ${lastDebrief.id} concluído por inteiro, Agente ${p.code}. Missão cumprida.` : `Dossiê ${lastDebrief.id} registrado com ${lastDebrief.n} de ${lastDebrief.total} exercícios. Completa o resto na próxima, sem pressa.`}`;
      lastDebrief = null;
    } else deb.hidden = true;
    $('#rBig').innerHTML = `${wk.length} <small>${wk.length === 1 ? 'missão encerrada' : 'missões encerradas'} nos últimos 7 dias. Meta: 3.</small>`;
    weekBar($('#rBar'), wk.length);
    $('#rProg').innerHTML = DOSSIERS.map((d) => { const n = doneCount(d); return `<li><div class="lbl"><b>Dossiê ${d.id} · ${d.name}</b><span>${n} de ${d.ex.length}</span></div><div class="bar"><i style="transform:scaleX(${n / d.ex.length})"></i></div></li>`; }).join('');
    $('#rHistory').innerHTML = h.length ? h.slice(0, 12).map((x) => { const f = fmtDay(x.d); return `<li><span class="d">${f.day}</span><span class="t">${f.text} · Dossiê ${x.dossier}</span><span class="n">${x.done}/${x.total}</span></li>`; }).join('') : '<li class="empty">Nenhuma missão registrada ainda. Quando você encerrar a primeira, ela aparece aqui.</li>';
  }
  let wipeArmed = false;
  $('#wipeData').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!wipeArmed) { wipeArmed = true; b.textContent = 'Toque de novo para confirmar'; setTimeout(() => { wipeArmed = false; b.textContent = 'Apagar meus dados'; }, 4000); return; }
    wipeArmed = false; b.textContent = 'Apagar meus dados';
    mem = blank(); try { localStorage.removeItem(KEY); } catch (_) {}
    go('opening'); setTimeout(() => location.reload(), 900);
  });


  /* ---------- ataques da LETARGO: os vilões mandam os avisos ----------
     Três jeitos de chegar: (1) alerta no canto da tela ao abrir o app, com o rosto do vilão e a cidade atacada;
     (2) notificação do celular, com vibração, enquanto o app está aberto ou em segundo plano;
     (3) agenda: o arquivo de calendário leva a mensagem do vilão e avisa mesmo com o app fechado. */
  const ATK_MSG = {
    hesitacao: ['Aqui é a Hesitação. {city} está coberta de névoa. Deixa para amanhã, agente {name}... ninguém vai notar.', 'Começa segunda, né? Enquanto isso eu fico com {city}.', 'Só mais cinco minutinhos. Depois mais cinco. {city} já está esperando.'],
    cansaco: ['O Cansaço chegou a {city}. Seus braços já estão pesados, não estão? Fica deitado.', 'Metade de {city} já parou no meio. Você vai parar também.', 'Hoje não, agente {name}. Você está cansado demais. {city} entende.'],
    rotina: ['A Rotina tomou as telas de {city}. Mais um episódio e depois você treina... prometo.', 'O sofá de {city} está quentinho, agente {name}. Fica.', 'Celular, série, "depois eu faço". {city} já caiu nessa.'],
    boss: ['Viktor Torpor falando. {city} pegou no sono. Você é o próximo, agente {name}.', 'Cada treino que você pula é uma cidade minha. Hoje é {city}.', 'A LETARGO não ataca de frente. Só espera você desistir. {city} desistiu.']
  };
  function attackNow(force) {
    const s = st2(), plan = s.plan, ti = plan && todayInfo(); if (!plan || !ti) return null;
    const H = hist(), last = H.length ? new Date(H[H.length - 1].at) : new Date(plan.created || Date.now());
    const idle = Math.floor((Date.now() - last.getTime()) / 864e5);
    const key = ti.slot && !ti.done.includes(ti.slot.keys[0]) ? ti.slot.keys[0] : null;
    if (!force && !key && idle < 3) return null;
    const V = vil(), live = V.lts.filter((l) => !l.defeated);
    let who = 'boss', k = key || (ti.next && ti.next.slot.keys[0]) || 'A';
    const lt = live.find((l) => l.key === k) || (idle >= 3 ? live.find((l) => l.id === 'rotina') : null);
    if (lt) who = lt.id; else if (live.length && !V.confrontReady) who = live[new Date().getDate() % live.length].id;
    const [lat, lon, city] = SITES[k] || SITES.A, L = ATK_MSG[who], name = (s.profile && s.profile.code) || '';
    const msg = L[(new Date().getDate() + H.length) % L.length].replace(/\{city\}/g, city).replace(/\{name\}/g, name).replace(' agente ,', ',');
    return { who, name: Rostos.NAMES[who], alias: who === 'boss' ? 'Chefe da LETARGO' : (V.lts.find((l) => l.id === who) || {}).alias, city, lat, lon, k, key, idle, msg,
      title: `LETARGO ataca ${city}`, sub: key ? `Op. ${opName(key)} · Treino ${label(key)} às ${timeTxt()}` : idle >= 3 ? `${idle} dias sem treinar` : 'Alerta da LETARGO' };
  }
  let atkT;
  function showAttack(a) {
    const el = $('#atk'); if (!a) return;
    el.innerHTML = `<div class="atk-face">${Rostos.svg(a.who)}<i class="atk-scan" aria-hidden="true"></i></div>
      <div class="atk-tx"><p class="atk-k"><span class="atk-dot" aria-hidden="true"></span>Transmissão interceptada · ${a.name}</p><b>${a.title}</b><p class="atk-m">“${a.msg}”</p><p class="atk-s">${a.sub}</p>
      <div class="atk-b">${a.key ? `<button class="btn btn-gold" type="button" data-atk="run">Contra-atacar</button>` : `<button class="btn btn-gold" type="button" data-atk="x">Treino extra</button>`}<button class="btn btn-ghost" type="button" data-atk="close">Agora não</button></div></div>
      <button class="icon-btn atk-x" type="button" data-atk="close" aria-label="Fechar alerta"><svg class="ic"><use href="#i-close"/></svg></button>`;
    el.dataset.key = a.key || ''; el.hidden = false; requestAnimationFrame(() => el.classList.add('show'));
    Sfx.alarm(); if (prefs().vib) try { navigator.vibrate && navigator.vibrate([90, 60, 90, 60, 220]); } catch (_) {}
    if (globe && targets && $('#central').classList.contains('is-active')) { const t = targets.find((x) => x.k === a.k); if (t) setTimeout(() => { try { if ($('#central').classList.contains('is-active')) pickTarget(t.id, true); } catch (_) {} }, 400); }
    clearTimeout(atkT); atkT = setTimeout(hideAttack, 14000);
  }
  function hideAttack() { const el = $('#atk'); el.classList.remove('show'); clearTimeout(atkT); setTimeout(() => { el.hidden = true; }, 400); }
  $('#atk').addEventListener('click', (e) => {
    const b = e.target.closest('[data-atk]'); if (!b) return; const k = $('#atk').dataset.key; hideAttack();
    if (b.dataset.atk === 'run' && k) { curW = k; go('run'); } else if (b.dataset.atk === 'x') { go('central'); setTimeout(() => pickTarget('extras', true), 300); }
  });
  $('#atk').addEventListener('pointerenter', () => clearTimeout(atkT));
  // uma vez por dia, ao chegar na Central
  function maybeAttack() {
    const s = st2(), pr = prefs(), today = ymd(new Date()); if (!pr.atk || s.atkDay === today) return;
    const a = attackNow(false); if (!a) return;
    const [h, m] = pr.time.split(':').map(Number), now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    if (a.key && mins < h * 60 + m - 180) return;   // dia de treino: avisa a partir de 3 h antes do horário
    s.atkDay = today; save2(); setTimeout(() => showAttack(a), 1600);
  }
  // rosto do vilão como imagem, para o ícone da notificação do celular
  function faceIcon(who) {
    return new Promise((res) => {
      const img = new Image(), svg = Rostos.svg(who).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" ');
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 192; c.getContext('2d').drawImage(img, 0, 0, 192, 192); try { res(c.toDataURL('image/png')); } catch (_) { res(undefined); } };
      img.onerror = () => res(undefined); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  async function pushAttack(a) {
    if (!a || !('Notification' in window) || Notification.permission !== 'granted') return false;
    const opt = { body: a.msg, icon: await faceIcon(a.who), badge: 'icon-192.png', tag: 'p007-letargo', renotify: true, vibrate: [90, 60, 90, 60, 220], data: { key: a.key } };
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) { await reg.showNotification(a.title, opt); return true; } } catch (_) {}
    try { new Notification(a.title, opt); return true; } catch (_) { return false; }
  }
  // com o app aberto ou em segundo plano: no horário do treino, o vilão ataca
  setInterval(() => {
    const s = st2(), pr = prefs(); if (!pr.push || !s.plan) return;
    const now = new Date(), [h, m] = pr.time.split(':').map(Number), today = ymd(now);
    if (now.getHours() * 60 + now.getMinutes() < h * 60 + m - 10 || s.pushDay === today) return;
    const a = attackNow(false); if (!a || !a.key) return;
    s.pushDay = today; save2(); pushAttack(a);
  }, 60000);
  function renderAtkSettings() {
    const pr = prefs(), N = 'Notification' in window ? Notification.permission : 'none';
    $('#stAtk').checked = pr.atk;
    $('#stPush').checked = pr.push && N === 'granted'; $('#stPush').disabled = N === 'denied' || N === 'none';
    $('#stPushNote').textContent = N === 'none' ? 'Este navegador não mostra notificações. Use a agenda.' : N === 'denied' ? 'As notificações estão bloqueadas nas configurações do navegador para este site.' : 'Funciona com o app aberto ou em segundo plano. Com o app fechado, quem avisa é a agenda.';
  }
  $('#stAtk').addEventListener('change', (e) => { prefs().atk = e.target.checked; save2(); });
  $('#stPush').addEventListener('change', async (e) => {
    if (e.target.checked && 'Notification' in window && Notification.permission !== 'granted') { const r = await Notification.requestPermission(); if (r !== 'granted') e.target.checked = false; }
    prefs().push = e.target.checked; save2(); renderAtkSettings();
    if (e.target.checked) toast('Avisos ligados. A LETARGO vai atacar no horário do treino.');
  });
  $('#stAtkTest').addEventListener('click', async () => {
    const a = attackNow(true); if (!a) { toast('Crie um plano primeiro.'); return; }
    showAttack(a); if (prefs().push) pushAttack(a);
  });

  /* ---------- início ---------- */
  window.__p007 = { go, S, st2, Planner, Opening, Figure, openSheet };
  // instalável e offline quando servido por http(s); aberto como arquivo, já funciona sem internet
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    // versão nova: o app procura atualização ao abrir e, quando chega, recarrega sozinho (menos no meio de um treino)
    const hadCtl = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadCtl || reloaded) return;
      if (['opening', 'central', 'agent', 'settings', 'trainings', 'library', 'progress', 'threat'].includes(current)) { reloaded = true; location.reload(); }
      else toast('Versão nova do app pronta. Feche e abra de novo para usar.');
    });
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {}));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}); });
  }
  // dados já existentes: a abertura continua sendo a porta de entrada
})();
