const $ = id => document.getElementById(id);
const f = (x, n = 2) => Number(x).toFixed(n);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rad = x => x * Math.PI / 180;
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem('aerolab04_' + key) ?? localStorage.getItem('aerolab03_' + key);
    return raw ? (JSON.parse(raw) ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}
function saveStore(key, valObj) {
  try { localStorage.setItem('aerolab04_' + key, JSON.stringify(valObj)); } catch {}
}
function downloadFile(name, content, mime) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 600);
}
function renderMetrics(id, items) {
  $(id).innerHTML = items.map(([k, v]) => `<div class="metric"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
}
function makeControl(parent, id, label, min, max, step, valInit, unit, cb) {
  const d = document.createElement('div');
  d.className = 'control';
  d.innerHTML = `<label for="${id}"><span>${label}</span><output id="${id}out"></output></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${valInit}">`;
  $(parent).append(d);
  const el = $(id);
  const upd = () => {
    $(id + 'out').textContent = el.value + (unit ? ' ' + unit : '');
    cb?.();
  };
  el.oninput = upd;
  $(id + 'out').textContent = el.value + (unit ? ' ' + unit : '');
  return el;
}
const val = id => +$(id).value;
function setControl(id, x, unit) {
  const el = $(id);
  if (!el) return;
  el.value = x;
  $(id + 'out').textContent = el.value + (unit ? ' ' + unit : '');
}

function canvasCtx(id) {
  const c = $(id);
  if (!c) return null;
  const r = c.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  const d = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(r.width), h = Math.round(r.height);
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
  }
  const ctx = c.getContext('2d');
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}
function drawArrow(ctx, x, y, X, Y, color, label) {
  const a = Math.atan2(Y - y, X - x);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(X, Y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(X, Y);
  ctx.lineTo(X - 8 * Math.cos(a - 0.46), Y - 8 * Math.sin(a - 0.46));
  ctx.lineTo(X - 8 * Math.cos(a + 0.46), Y - 8 * Math.sin(a + 0.46));
  ctx.fill();
  if (label) {
    ctx.font = '600 12px system-ui';
    ctx.fillText(label, X + 5, Y - 4);
  }
}
function drawLine(ctx, pts, color, width = 1.2, dash = []) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  ctx.restore();
}
function drawPoly(ctx, pts, fillCol, strokeCol = '#567687') {
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
function drawChart(id, series, xmin, xmax, ymin, ymax, xlabel, ylabel, marker) {
  const o = canvasCtx(id);
  if (!o) return;
  const { ctx, w, h } = o;
  const l = 46, t = 16, r = w - 14, b = h - 32;
  const X = x => l + (x - xmin) / (xmax - xmin) * (r - l);
  const Y = y => b - (y - ymin) / (ymax - ymin) * (b - t);
  ctx.font = '11px system-ui';
  ctx.fillStyle = '#587482';
  for (let i = 0; i <= 4; i++) {
    const y = ymin + (ymax - ymin) * i / 4;
    drawLine(ctx, [[l, Y(y)], [r, Y(y)]], '#d7e5e8');
    ctx.fillText(f(y, 1), 5, Y(y) + 4);
  }
  for (let i = 0; i <= 5; i++) {
    const x = xmin + (xmax - xmin) * i / 5;
    drawLine(ctx, [[X(x), t], [X(x), b]], '#e3eeef');
    ctx.fillText(f(x, 0), X(x) - 8, b + 14);
  }
  ctx.fillText(xlabel, r - ctx.measureText(xlabel).width, b + 27);
  ctx.fillText(ylabel, 6, 12);
  ctx.save();
  ctx.beginPath();
  ctx.rect(l, t, r - l, b - t);
  ctx.clip();
  for (const [pts, col, dash] of series) {
    if (pts.length > 0) drawLine(ctx, pts.map(([x, y]) => [X(x), Y(y)]), col, 2.2, dash || []);
  }
  if (marker) {
    ctx.beginPath();
    ctx.fillStyle = '#b77b36';
    ctx.arc(X(marker[0]), Y(marker[1]), 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// NAVIGATION
let activeTab = 'ruta';
let visitedTabs = readStore('visited', {});
$('nav').innerHTML = TABS.map(([id, label]) => `<button data-tab="${id}" aria-selected="${id === 'ruta'}">${esc(label)}</button>`).join('');
function markVisited(id) {
  visitedTabs[id] = true;
  saveStore('visited', visitedTabs);
  document.querySelectorAll('#readstops .stop').forEach(b => {
    const on = !!visitedTabs[b.dataset.target];
    b.classList.toggle('visited', on);
    const st = b.querySelector('[data-state]');
    if (st) st.textContent = on ? 'Leído ✓' : 'Leer →';
  });
}
function showTab(id) {
  if (!TABS.some(t => t[0] === id)) return;
  activeTab = id;
  document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== id; });
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
  if (id === 'ruta') drawWingPlanform();
  if (id === 'vuelo') updateAero();
  if (id === 'balance') updateCG();
  if (id === 'mandos') updateCommands();
  if (id === 'potencia') updatePower();
  if (id === 'estab') drawPid();
  if (id === 'compras') renderBOM();
  markVisited(id);
  window.scrollTo({ top: 0, behavior: 'instant' });
}
$('nav').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) showTab(b.dataset.tab);
});
document.querySelectorAll('#readstops .stop').forEach(b => b.addEventListener('click', () => showTab(b.dataset.target)));
document.querySelectorAll('#readstops .stop').forEach(b => {
  if (visitedTabs[b.dataset.target]) {
    b.classList.add('visited');
    const st = b.querySelector('[data-state]');
    if (st) st.textContent = 'Leído ✓';
  }
});

// 1. RUTA & FICHA
let progress = readStore('progress', {});
let selectedPhase = 0;
function ensurePhase(i) {
  const id = PHASES[i].id;
  if (!progress[id]) progress[id] = { checks: [], done: false };
  return progress[id];
}
function renderRoute() {
  const doneCount = PHASES.filter((_, i) => ensurePhase(i).done).length;
  $('routebar').style.width = (doneCount / PHASES.length * 100) + '%';
  $('progress').textContent = `${doneCount} de ${PHASES.length} puertas de avance superadas`;
  $('phaselist').innerHTML = PHASES.map((p, i) => {
    const st = ensurePhase(i);
    const avail = i === 0 || ensurePhase(i - 1).done;
    return `<button class="phase ${selectedPhase === i ? 'active' : ''} ${st.done ? 'done' : ''}" data-i="${i}">
      <span class="num">${esc(p.id)}</span>
      <span><b>${esc(p.name)}</b><small>${esc(p.goal)}</small></span>
      <span class="state">${st.done ? '✓ Superada' : avail ? 'En curso' : 'Bloqueada'}</span>
    </button>`;
  }).join('');

  const p = PHASES[selectedPhase], s = ensurePhase(selectedPhase);
  $('phaseid').textContent = 'Fase ' + p.id;
  $('phasetitle').textContent = p.name;
  $('phasegoal').textContent = p.goal;
  $('phasewhy').innerHTML = `<strong>¿Por qué hacemos esto primero?</strong> ${esc(p.why)}`;
  $('phasesteps').innerHTML = p.steps.map(step => `<li>${esc(step)}</li>`).join('');
  $('checks').innerHTML = p.checks.map((c, i) => `<label class="check"><input type="checkbox" data-ck="${i}" ${s.checks[i] ? 'checked' : ''}> <span>${esc(c)}</span></label>`).join('');
  $('phasegate').textContent = p.gate;

  const locked = selectedPhase > 0 && !ensurePhase(selectedPhase - 1).done;
  const allChecked = p.checks.every((_, i) => s.checks[i]);
  $('complete').disabled = locked || !allChecked || s.done;
  $('complete').textContent = s.done ? '✓ Fase ya registrada' : 'Registrar fase superada';
  $('phasehint').textContent = locked
    ? 'Supera y registra la fase anterior antes de desbloquear esta puerta.'
    : s.done
      ? 'Fase validada en tu cuaderno local. Recuerda: ante cualquier modificación física, repite la prueba.'
      : 'Marca cada casilla únicamente cuando la hayas comprobado en la realidad.';
  saveStore('progress', progress);
}
$('phaselist').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (b) { selectedPhase = +b.dataset.i; renderRoute(); }
};
$('checks').onchange = e => {
  if (e.target.dataset.ck !== undefined) {
    const s = ensurePhase(selectedPhase);
    s.checks[+e.target.dataset.ck] = e.target.checked;
    if (!e.target.checked) {
      for (let i = selectedPhase; i < PHASES.length; i++) ensurePhase(i).done = false;
    }
    renderRoute();
  }
};
$('complete').onclick = () => {
  if (!$('complete').disabled) { ensurePhase(selectedPhase).done = true; renderRoute(); }
};
$('openlab').onclick = () => showTab(PHASES[selectedPhase].lab);

let measure = { ...EXAMPLE_MEASURE, ...readStore('measure', EXAMPLE_MEASURE) };
const MEASURE_FIELDS = [
  ['span', 'Envergadura b (mm)'],
  ['cr', 'Cuerda raíz cr (mm)'],
  ['ct', 'Cuerda punta ct (mm)'],
  ['cma', 'CMA resultante (mm)'],
  ['area', 'Área alar S (dm²)'],
  ['mass', 'Masa vacía estructura (g)'],
  ['origcg', 'CG original medido (mm)'],
  ['cabinMax', 'Límite hueco cabina (mm)'],
  ['notes', 'Espuma / notas']
];
function renderMeasureForm() {
  $('measuregrid').innerHTML = MEASURE_FIELDS.map(([id, label]) =>
    `<div><label for="m_${id}" class="small">${esc(label)}</label><input type="${id === 'notes' ? 'text' : 'number'}" id="m_${id}" ${id === 'notes' ? '' : 'step="any"'} value="${esc(measure[id])}"></div>`
  ).join('');
  MEASURE_FIELDS.forEach(([id]) => {
    $('m_' + id).addEventListener('input', drawWingPlanform);
  });
}
function collectMeasure() {
  const m = {};
  for (const [id] of MEASURE_FIELDS) m[id] = id === 'notes' ? $('m_' + id).value : +$('m_' + id).value;
  return m;
}
function drawWingPlanform() {
  const m = collectMeasure();
  const b = clamp(m.span || 450, 100, 1500);
  const cr = clamp(m.cr || 100, 20, 400);
  const ct = clamp(m.ct || 70, 10, 400);
  const cma = clamp(m.cma || 85, 20, 400);
  const area = m.area > 0 ? m.area : (0.5 * b * (cr + ct) / 10000);
  const ar = ((b / 1000) ** 2) / (area / 100);
  $('wingformula').textContent = `AR = b²/S = ${f(ar, 2)} · Carga vacía = ${f((m.mass || 20) / area, 2)} g/dm²`;

  const o = canvasCtx('wingcanvas');
  if (!o) return;
  const { ctx, w, h } = o;
  const scale = Math.min((w - 40) / b, (h - 46) / Math.max(cr, ct));
  const cx = w / 2, topY = (h - cr * scale) / 2;
  const halfB = (b / 2) * scale;
  const rootH = cr * scale, tipH = ct * scale;
  const sweepTipY = topY + (rootH - tipH) * 0.25;

  drawPoly(ctx, [
    [cx - halfB, sweepTipY],
    [cx, topY],
    [cx + halfB, sweepTipY],
    [cx + halfB, sweepTipY + tipH],
    [cx, topY + rootH],
    [cx - halfB, sweepTipY + tipH]
  ], '#d4eaf0', '#2b5f75');

  // CMA position along semispan
  const lam = ct / cr;
  const yMacFrac = (1 + 2 * lam) / (3 * (1 + lam));
  const xMac = cx + halfB * yMacFrac;
  const yMacTop = topY + (sweepTipY - topY) * yMacFrac;
  drawLine(ctx, [[xMac, yMacTop], [xMac, yMacTop + cma * scale]], '#157e83', 3);
  ctx.fillStyle = '#123b50';
  ctx.font = '600 11px system-ui';
  ctx.fillText(`CMA ${f(cma, 1)} mm`, clamp(xMac + 6, 10, w - 95), yMacTop + 14);

  // CG dot on centerline
  const cgY = topY + clamp(m.origcg || 27, -40, cr) * scale;
  ctx.fillStyle = '#b5443f';
  ctx.beginPath();
  ctx.arc(cx, cgY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText(`CG ${f(m.origcg || 0, 1)} mm`, cx + 7, cgY + 4);
  ctx.fillStyle = '#54707e';
  ctx.fillText(`Vista superior del ala (${f(b, 0)} × ${f(cr, 0)}/${f(ct, 0)} mm)`, 10, h - 8);
}

$('calctrap').onclick = () => {
  const m = collectMeasure();
  if (!(m.span > 0 && m.cr > 0 && m.ct > 0)) {
    $('measuremsg').textContent = 'Ingresa envergadura, cuerda raíz y cuerda punta mayores que cero.';
    return;
  }
  const area = 0.5 * m.span * (m.cr + m.ct) / 10000;
  const lam = m.ct / m.cr;
  const cma = (2 / 3) * m.cr * (1 + lam + lam * lam) / (1 + lam);
  $('m_area').value = f(area, 3);
  $('m_cma').value = f(cma, 1);
  $('measuremsg').textContent = `Trapecio calculado: Área S = ${f(area, 3)} dm², CMA = ${f(cma, 1)} mm (estrechamiento λ = ${f(lam, 2)}). Pulsa "Aplicar medidas" para actualizar los laboratorios.`;
  drawWingPlanform();
};

// 2. RADIO CONTROL DECISION
let rcGoal = 'all';
function renderRCDecision() {
  $('rccards').innerHTML = RC_ROUTES.map(r => {
    const match = rcGoal === 'all' || r.goals.includes(rcGoal);
    return `<div class="rc-card ${rcGoal !== 'all' && match ? 'highlight' : ''}" style="${!match ? 'opacity:0.55' : ''}">
      <span class="badge ${r.tagClass}">${esc(r.tag)}</span>
      <h3 style="margin-top:8px">${esc(r.title)}</h3>
      <p class="small"><b>Avión Etapa 1:</b> ${esc(r.costAvion)} · <b>Masa:</b> ${esc(r.massAvion)}<br>
      <b>Alcance exterior:</b> ${esc(r.range)} · <b>Servos:</b> ${esc(r.servos)}</p>
      <p class="small">${esc(r.summary)}</p>
      <p class="small muted" style="margin-bottom:0"><b>Punto clave:</b> ${esc(r.watchout)}</p>
    </div>`;
  }).join('');

  $('rctable').innerHTML = RC_ROUTES.map(r => `<tr>
    <td><b>${esc(r.title)}</b></td>
    <td>${esc(r.costAvion)}</td>
    <td>${esc(r.massAvion)}</td>
    <td>${esc(r.range)}</td>
    <td>${esc(r.servos)}</td>
    <td><span class="badge ${r.tagClass}">${esc(r.tag)}</span></td>
  </tr>`).join('');
}
$('rcgoals').onclick = e => {
  const b = e.target.closest('[data-goal]');
  if (!b) return;
  rcGoal = b.dataset.goal;
  document.querySelectorAll('[data-goal]').forEach(x => x.classList.toggle('active', x === b));
  renderRCDecision();
};

// 3. AERODYNAMICS & GLIDE
const CL_MAX = 0.90, CD0 = 0.045, OSWALD_E = 0.75;
function clModel(a) {
  return a <= 13 ? 0.15 + (0.75 / 13) * a : Math.max(0.18, CL_MAX - 0.048 * (a - 13));
}
function cdModel(a, ar) {
  const cl = clModel(a);
  const k = 1 / (Math.PI * OSWALD_E * Math.max(2.5, ar));
  const stallDrag = a > 13 ? 0.012 * ((a - 13) ** 1.35) : 0;
  return CD0 + k * cl * cl + stallDrag;
}

$('altpresets').innerHTML = ALTITUDE_PRESETS.map((p, i) =>
  `<button class="pill ${i === 1 ? 'active' : ''}" data-rho="${p.rho}">${esc(p.label)}</button>`
).join('');
$('altpresets').onclick = e => {
  const b = e.target.closest('[data-rho]');
  if (!b) return;
  document.querySelectorAll('[data-rho]').forEach(x => x.classList.toggle('active', x === b));
  setControl('rho', +b.dataset.rho, 'kg/m³');
  updateAero();
};

makeControl('aeroctrl', 'mass', 'Masa total en vuelo', 5, 250, 0.1, 47.4, 'g', updateAero);
makeControl('aeroctrl', 'span_aero', 'Envergadura b', 200, 1200, 5, 450, 'mm', updateAero);
makeControl('aeroctrl', 'area', 'Superficie alar S', 0.5, 15, 0.005, 3.825, 'dm²', updateAero);
makeControl('aeroctrl', 'speed', 'Velocidad del aire V', 1, 15, 0.1, 5.5, 'm/s', updateAero);
makeControl('aeroctrl', 'alpha', 'Ángulo de ataque α', -6, 25, 0.5, 7.5, '°', updateAero);
makeControl('aeroctrl', 'rho', 'Densidad del aire ρ', 0.85, 1.25, 0.005, 1.20, 'kg/m³', updateAero);
makeControl('bankctrl', 'bank', 'Inclinación de alas en giro φ', 0, 70, 1, 35, '°', updateAero);

function updateAero() {
  const m = val('mass'), b_m = val('span_aero') / 1000, S = val('area') / 100;
  const v = val('speed'), a = val('alpha'), rho = val('rho');
  const ar = (b_m * b_m) / S;
  const W = (m / 1000) * 9.81;
  const cl = clModel(a), cd = cdModel(a, ar);
  const L = 0.5 * rho * v * v * S * cl;
  const D = 0.5 * rho * v * v * S * cd;
  const ld = cl > 0.01 ? cl / cd : 0;
  const vs = Math.sqrt((2 * W) / (rho * S * CL_MAX));
  const vz = ld > 0.5 ? v / ld : v;
  const thrustReqGf = (D / 9.81) * 1000;

  renderMetrics('aerometrics', [
    ['Peso W', f(W, 3) + ' N'],
    ['Sustentación L', f(L, 3) + ' N'],
    ['Resistencia D', f(D, 3) + ' N'],
    ['Planeo L / D', ld > 0 ? f(ld, 1) + ' : 1' : '—'],
    ['Vel. pérdida Vs', f(vs, 2) + ' m/s (' + f(vs * 3.6, 1) + ' km/h)'],
    ['Carga alar', f(m / (S * 100), 2) + ' g/dm²'],
    ['Empuje sostener', f(thrustReqGf, 1) + ' gf'],
    ['Descenso planeo', f(vz, 2) + ' m/s']
  ]);

  $('aerostatus').className = a > 13 ? 'danger-box' : L < W * 0.96 ? 'warn' : 'good';
  $('aerostatus').innerHTML = a > 13
    ? `<strong>¡Entrada en pérdida (α = ${f(a, 1)}° > 13°)!</strong> El flujo se despega del extradós. Nunca jales más el elevador: cede suavemente la nariz para bajar α y recuperar velocidad.`
    : L < W * 0.96
      ? `<strong>Sustentación menor que el peso (L/W = ${f(L / W, 2)}):</strong> A ${f(v, 1)} m/s y α = ${f(a, 1)}° el avión desciende para ganar energía; necesita al menos ~${f(vs * 1.15, 1)} m/s para volar cómodo.`
      : `<strong>Vuelo sustentado (L/W = ${f(L / W, 2)}):</strong> Necesitas apenas ~${f(thrustReqGf, 1)} gf de empuje para mantener altura nivelada (con ~${f(m * 0.5, 0)} gf tendrás buen margen de ascenso).`;

  const n = 1 / Math.cos(rad(val('bank')));
  renderMetrics('bankmetrics', [
    ['Factor de carga n', f(n, 2) + ' G'],
    ['Vs en este giro', f(vs * Math.sqrt(n), 2) + ' m/s'],
    ['Penalización Vs', '+' + f((Math.sqrt(n) - 1) * 100, 1) + ' %']
  ]);

  const alphas = Array.from({ length: 32 }, (_, i) => i - 6);
  drawChart('clplot', [
    [alphas.map(x => [x, clModel(x)]), '#157e83'],
    [alphas.map(x => [x, cdModel(x, ar) * 3]), '#a94437', [4, 3]]
  ], -6, 25, -0.2, 1.05, 'α (°)', 'CL / 3·CD', [a, cl]);

  drawChart('ldplot', [
    [alphas.map(x => [x, Math.max(0, clModel(x) / cdModel(x, ar))]), '#123b50']
  ], -6, 25, 0, 11, 'α (°)', 'L / D', [a, Math.max(0, ld)]);

  drawFlow(0);
  updateParkExperiment();
}

function drawFlow(t) {
  const o = canvasCtx('flow');
  if (!o) return;
  const { ctx, w, h } = o;
  const aDeg = val('alpha'), a = rad(aDeg), v = val('speed');
  const cx = w * 0.46, cy = h * 0.53, s = w * 0.46, stall = aDeg > 13;
  ctx.fillStyle = '#54707e';
  ctx.font = '12px system-ui';
  ctx.fillText(`Viento relativo (${f(v, 1)} m/s) →`, 12, 19);

  for (let j = -3; j <= 3; j++) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const x = i * w / 60, u = (x - cx) / s, offset = j * h * 0.11;
      const def = (Math.sign(j) || 1) * Math.exp(-u * u * 13) * h * 0.11;
      let y = cy + offset + def + (x > cx ? Math.sin(a) * Math.min(1, (x - cx) / s) * h * 0.27 : 0);
      if (stall && j <= 0 && x > cx + 12) y += Math.sin((x - cx) / 16 + t * 0.006) * 10;
      pts.push([x, y]);
    }
    drawLine(ctx, pts, stall && j < 0 ? '#d8a59e' : '#96c2cd', 1.25);
    let k = Math.floor((t * 0.011 * v + j * 9 + 900) % 60);
    if (k < 0) k += 60;
    ctx.fillStyle = '#1b8693';
    ctx.beginPath();
    ctx.arc(pts[k][0], pts[k][1], 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, 0);
  ctx.bezierCurveTo(-s * 0.45, -h * 0.23, -s * 0.05, -h * 0.18, s * 0.5, 0);
  ctx.bezierCurveTo(s * 0.05, h * 0.035, -s * 0.43, h * 0.09, -s * 0.5, 0);
  ctx.fillStyle = '#d3e8ee';
  ctx.fill();
  ctx.strokeStyle = '#2d5c6f';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawLine(ctx, [[-s * 0.5, 0], [s * 0.5, 0]], '#526d79', 1.2, [5, 4]);
  ctx.restore();

  const cl = Math.max(0, clModel(aDeg));
  const ar = ((val('span_aero') / 1000) ** 2) / (val('area') / 100);
  const cd = cdModel(aDeg, ar);
  drawArrow(ctx, cx, cy - 8, cx, Math.max(22, cy - 28 - 44 * cl), '#157e83', 'L');
  drawArrow(ctx, cx + 10, cy, Math.min(w - 30, cx + 26 + 150 * cd), cy, '#a94437', 'D');
  ctx.fillStyle = '#9c6828';
  ctx.font = '600 12px system-ui';
  ctx.fillText(`α = ${f(aDeg, 1)}°`, 12, h - 12);
  if (stall) {
    ctx.fillStyle = '#a94437';
    ctx.fillText('¡Flujo separado (pérdida)!', w - 168, 19);
  }
}

function updateParkExperiment() {
  const h = Math.max(0.2, +$('exp_h').value || 1.5);
  const d = Math.max(0.2, +$('exp_d').value || 11);
  const t = Math.max(0.2, +$('exp_t').value || 2.1);
  const ld = d / h;
  const dist3d = Math.sqrt(d * d + h * h);
  const vReal = dist3d / t;
  const vz = h / t;
  renderMetrics('expmetrics', [
    ['Planeo real L/D', f(ld, 1) + ' : 1'],
    ['Velocidad media', f(vReal, 2) + ' m/s (' + f(vReal * 3.6, 1) + ' km/h)'],
    ['Tasa descenso', f(vz, 2) + ' m/s']
  ]);
  $('expnote').textContent = ld >= 5.5
    ? `¡Excelente planeador base (L/D ≈ ${f(ld, 1)})! Tiene buena eficiencia aerodinámica para iniciar la conversión RC.`
    : ld >= 3.5
      ? `Planeo aceptable (L/D ≈ ${f(ld, 1)}), aunque algo corto: revisa si picó (CG adelantado) o subió la nariz al lanzarlo.`
      : `Planeo muy corto (L/D ≈ ${f(ld, 1)}): corrige el lanzamiento horizontal, la alineación de la cola o el CG antes de comprar electrónica.`;
}
['exp_h', 'exp_d', 'exp_t'].forEach(id => $(id).addEventListener('input', updateParkExperiment));

// 4. WEIGHT, CG & TAIL STABILITY
let parts = readStore('parts', BASE_PARTS_DIY.map(p => [...p]));
let lastSolvedBatX = null;

makeControl('cgctrl', 'cmacg', 'Cuerda media aerodinámica (CMA)', 20, 250, 0.5, measure.cma || 85, 'mm', updateCG);
makeControl('cgctrl', 'acg', 'Área alar S', 0.5, 15, 0.005, measure.area || 3.825, 'dm²', updateCG);
makeControl('cgctrl', 'target', 'CG objetivo (% de la CMA)', 18, 36, 0.5, 27, '%', updateCG);
makeControl('cgctrl', 'cabinlim', 'Límite trasero del hueco de cabina', 15, 140, 1, measure.cabinMax || 55, 'mm', updateCG);

function renderCGRows() {
  $('cgrows').innerHTML = parts.map((p, i) => `<tr>
    <td>${esc(p[0])}</td>
    <td><input aria-label="Masa ${esc(p[0])}" type="number" min="0" max="500" step="0.1" value="${p[1]}" data-part="${i}" data-col="1"></td>
    <td><input aria-label="Posición ${esc(p[0])}" type="number" min="-300" max="500" step="0.5" value="${p[2]}" data-part="${i}" data-col="2"></td>
    <td id="mom${i}"></td>
  </tr>`).join('');
}
$('cgrows').oninput = e => {
  const i = e.target.dataset.part, k = e.target.dataset.col;
  if (i !== undefined) {
    let v = +e.target.value;
    if (!Number.isFinite(v)) v = 0;
    parts[i][k] = k === '1' ? Math.max(0, v) : v;
    saveStore('parts', parts);
    updateCG();
  }
};
function calcCGSums() {
  const m = parts.reduce((a, p) => a + (+p[1] || 0), 0);
  const mom = parts.reduce((a, p) => a + (+p[1] || 0) * (+p[2] || 0), 0);
  return { m, mom, x: m > 0 ? mom / m : 0 };
}

const topImg = new Image();
topImg.src = TOP_PLANE_SVG_DATA_URI;
topImg.onload = () => { if (activeTab === 'balance') updateCG(); };

function updateTailStability(cgPct, cma, areaDm2) {
  const sh = Math.max(0.05, +$('tail_sh').value || 0.75);
  const lh = Math.max(30, +$('tail_lh').value || 210);
  const bh = Math.max(40, +$('tail_bh').value || 180);
  const span = +measure.span || 450;
  const vh = (sh * lh) / (areaDm2 * cma);
  // Punto Neutro (Helmbold + downwash), misma fórmula que el CAD FreeCAD/SolidCraft
  const arW = (span * span) / (areaDm2 * 10000);
  const arH = (bh * bh) / (sh * 10000);
  const a0 = 5.78;
  const slope = ar => a0 / (Math.sqrt(1 + Math.pow(a0 / (Math.PI * ar), 2)) + a0 / (Math.PI * ar));
  const aw = slope(arW), ah = slope(arH);
  const deps = (2 * aw / (Math.PI * arW)) * 0.72;
  const npPct = 100 * (0.25 + 0.90 * (ah / aw) * (1 - deps) * vh);
  const smPct = npPct - cgPct;
  renderMetrics('tailmetrics', [
    ['Volumen de cola VH', f(vh, 3)],
    ['Punto Neutro (Helmbold)', f(npPct, 1) + ' % CMA'],
    ['Margen estático', (smPct >= 0 ? '+' : '') + f(smPct, 1) + ' %']
  ]);
  return { npPct, smPct };
}
['tail_sh', 'tail_lh', 'tail_bh'].forEach(id => $(id).addEventListener('input', updateCG));

function updateCG() {
  const { m, mom, x } = calcCGSums();
  const c = val('cmacg'), area = val('acg'), pc = (x / c) * 100;
  const tarPct = val('target'), tarMm = (tarPct / 100) * c, cabMax = val('cabinlim');
  parts.forEach((p, i) => {
    const el = $('mom' + i);
    if (el) el.textContent = f(p[1] * p[2], 1);
  });

  const { npPct, smPct } = updateTailStability(pc, c, area);
  const npMm = (npPct / 100) * c;

  renderMetrics('cgmetrics', [
    ['Masa total', f(m, 1) + ' g'],
    ['CG actual', f(x, 2) + ' mm (' + f(pc, 1) + '%)'],
    ['CG objetivo', f(tarMm, 2) + ' mm (' + f(tarPct, 1) + '%)'],
    ['Carga alar', f(m / area, 2) + ' g/dm²'],
    ['Momento neto', f(mom, 0) + ' g·mm'],
    ['Batería actual', f(parts[6][2], 1) + ' mm']
  ]);

  if (m <= 0) {
    $('cgstatus').className = 'warn';
    $('cgstatus').textContent = 'Introduce masas positivas en la tabla.';
  } else if (smPct < 3) {
    $('cgstatus').className = 'danger-box';
    $('cgstatus').innerHTML = `<strong>¡Peligro: CG demasiado atrasado (${f(pc, 1)}% CMA, cerca del Punto Neutro ${f(npPct, 1)}%)!</strong> El avión encabritará violentamente. Adelanta la batería o el motor antes de lanzar.`;
  } else if (Math.abs(pc - tarPct) <= 2.5) {
    $('cgstatus').className = 'good';
    $('cgstatus').innerHTML = `<strong>Equilibrio en rango ideal (${f(pc, 1)}% CMA, margen estático ~${f(smPct, 1)}%):</strong> Comprueba ahora sobre dos dedos que coincida con la realidad y que las dos alas pesen igual.`;
  } else if (pc < tarPct) {
    $('cgstatus').className = 'warn';
    $('cgstatus').innerHTML = `<strong>CG adelantado (${f(pc, 1)}% vs ${f(tarPct, 1)}%):</strong> El avión tenderá a picar rápido. Pulsa <em>Calcular dónde poner la batería</em> para retrasarla sin agregar plomo.`;
  } else {
    $('cgstatus').className = 'warn';
    $('cgstatus').innerHTML = `<strong>CG algo atrasado (${f(pc, 1)}% vs ${f(tarPct, 1)}%):</strong> Adelanta la batería hacia la nariz para recuperar un margen tranquilo.`;
  }

  drawBalanceCanvas(x, tarMm, npMm, cabMax, c);
}

function drawBalanceCanvas(x, target, npMm, cabMax, c) {
  const o = canvasCtx('balancecanvas');
  if (!o) return;
  const { ctx, w, h } = o;
  const sw = Math.min(w - 20, (h - 36) * 760 / 480), sh = sw * 480 / 760;
  const ox = (w - sw) / 2, oy = (h - sh) / 2;
  if (topImg.complete && topImg.naturalWidth) ctx.drawImage(topImg, ox, oy, sw, sh);
  const X = q => ox + sw * (257 + (q / c) * 134) / 760;
  const Y = oy + sh * 240 / 480;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();

  // Cabin feasible zone (-45 mm to cabMax mm)
  const cabX0 = X(-45), cabX1 = X(cabMax);
  ctx.fillStyle = 'rgba(36, 123, 108, 0.13)';
  ctx.fillRect(cabX0, Y - 24, Math.max(4, cabX1 - cabX0), 48);
  drawLine(ctx, [[cabX1, Y - 30], [cabX1, Y + 30]], '#247b6c', 1.5, [4, 3]);

  drawLine(ctx, [[X(npMm), oy + 22], [X(npMm), oy + sh - 22]], '#6b4e9b', 1.8, [5, 4]);
  drawLine(ctx, [[X(target), oy + 15], [X(target), oy + sh - 15]], '#248879', 2.2);
  drawLine(ctx, [[X(x), oy + 12], [X(x), oy + sh - 12]], '#b5443f', 2.6);

  parts.forEach((p, i) => {
    if (i === 0 || p[1] <= 0) return;
    const py = Y + (i % 2 === 0 ? -1 : 1) * (10 + (i % 3) * 10);
    ctx.fillStyle = i === 6 ? '#dca655' : '#4e7e9b';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(X(p[2]), py, Math.min(9.5, 3.2 + Math.sqrt(p[1])), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  ctx.fillStyle = '#b5443f';
  ctx.beginPath();
  ctx.arc(X(x), Y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 12px system-ui';
  ctx.fillText(`CG ${f(x, 1)} mm`, clamp(X(x) + 8, 8, w - 115), oy + 16);
  ctx.restore();
}

$('solvebat').onclick = () => {
  const { m, mom } = calcCGSums();
  const bat = parts[6], tarMm = val('cmacg') * val('target') / 100, cabMax = val('cabinlim');
  if (bat[1] <= 0) {
    $('batsolve').textContent = 'Asigna una masa mayor que cero a la batería LiPo.';
    $('applybat').disabled = true;
    return;
  }
  const reqX = (tarMm * m - (mom - bat[1] * bat[2])) / bat[1];
  lastSolvedBatX = Number(f(reqX, 1));
  $('applybat').disabled = false;
  if (reqX > cabMax) {
    $('batsolve').innerHTML = `⚠️ Para lograr ${f(val('target'), 1)}% CMA con el motor en <code>x = ${parts[1][2]} mm</code>, la batería tendría que ir hasta <b>x = ${f(reqX, 1)} mm</b>, ¡pero tu hueco de cabina termina en <b>${f(cabMax, 0)} mm</b>! <b>Solución real sin plomo:</b> acerca el motor hacia el ala (p. ej. de -60 a -38 mm) o retrasa ligeramente servos/receptor.`;
  } else {
    $('batsolve').innerHTML = `✓ Posición ideal de batería: <b>x = ${f(reqX, 1)} mm</b> desde el borde de ataque (cabe dentro de tu cabina de ${f(cabMax, 0)} mm). Pulsa <em>Mover batería a esa posición</em>.`;
  }
};
$('applybat').onclick = () => {
  if (lastSolvedBatX !== null) {
    parts[6][2] = lastSolvedBatX;
    saveStore('parts', parts);
    renderCGRows();
    updateCG();
  }
};
$('configphase').onchange = () => {
  const ph = $('configphase').value;
  parts = BASE_PARTS_DIY.map(p => [...p]);
  parts[0][1] = measure.mass;
  parts[0][2] = measure.origcg;
  if (ph === '0') {
    for (let i = 1; i < parts.length; i++) parts[i][1] = 0;
  } else if (ph === '1B') {
    parts[1][1] = 0; parts[5][1] = 0; parts[7][1] = 1.0; parts[8][1] = 2.5;
  } else if (ph === '1C_FS2A') {
    // Micro-RX FS2A (0.9 g), sin Buck-Boost (0 g), Micro-ESC 1S (1.2 g) => 44.0 g!
    parts[2][1] = 0.9; parts[3][1] = 0.0; parts[5][1] = 1.2;
  } else if (ph === '2' || ph === '3') {
    parts[9][1] = 3.7;
    if (ph === '3') parts[10][1] = 3.0;
  }
  setControl('cmacg', measure.cma, 'mm');
  setControl('acg', measure.area, 'dm²');
  setControl('cabinlim', measure.cabinMax || 55, 'mm');
  saveStore('parts', parts);
  renderCGRows();
  $('batsolve').textContent = '';
  $('applybat').disabled = true;
  updateCG();
};
$('resetcg').onclick = () => {
  measure = { ...EXAMPLE_MEASURE };
  $('configphase').value = '1C';
  parts = BASE_PARTS_DIY.map(p => [...p]);
  setControl('cmacg', 85, 'mm');
  setControl('acg', 3.825, 'dm²');
  setControl('target', 27, '%');
  setControl('cabinlim', 55, 'mm');
  saveStore('parts', parts);
  renderCGRows();
  $('batsolve').textContent = '';
  $('applybat').disabled = true;
  updateCG();
};
$('usemass').onclick = () => {
  const m = calcCGSums().m;
  if (m >= 5 && m <= 250) {
    setControl('mass', f(m, 1), 'g');
    setControl('area', val('acg'), 'dm²');
    showTab('vuelo');
  }
};

// Apply Ficha button (wired after Aero + CG exist)
$('applymeasure').onclick = () => {
  const m = collectMeasure();
  if (![m.span, m.cma, m.area, m.mass].every(x => Number.isFinite(x) && x > 0) || !Number.isFinite(m.origcg)) {
    $('measuremsg').textContent = 'Revisa que envergadura, CMA, área y masa sean números positivos.';
    return;
  }
  measure = m;
  saveStore('measure', m);
  setControl('cmacg', clamp(m.cma, 20, 250), 'mm');
  setControl('acg', clamp(m.area, 0.5, 15), 'dm²');
  setControl('cabinlim', clamp(m.cabinMax || 55, 15, 140), 'mm');
  setControl('span_aero', clamp(m.span, 200, 1200), 'mm');
  setControl('area', clamp(m.area, 0.5, 15), 'dm²');
  parts[0][1] = m.mass;
  parts[0][2] = m.origcg;
  saveStore('parts', parts);
  renderCGRows();
  const totalM = calcCGSums().m;
  setControl('mass', clamp(totalM, 5, 250), 'g');
  $('measuremsg').textContent = `✓ Medidas sincronizadas con Aerodinámica (b = ${m.span} mm, S = ${m.area} dm²) y Peso/CG (estructura = ${m.mass} g).`;
  drawWingPlanform();
  updateCG();
  updateAero();
};
$('example').onclick = () => {
  measure = { ...EXAMPLE_MEASURE };
  renderMeasureForm();
  $('applymeasure').click();
};
$('export').onclick = () => {
  const payload = {
    version: '0.4',
    fecha: new Date().toISOString(),
    ficha: collectMeasure(),
    avance: progress,
    componentes_cg: parts,
    bitacora: logs
  };
  downloadFile('AeroLab_respaldo_v04.json', JSON.stringify(payload, null, 2), 'application/json');
};
$('importbtn').onclick = () => $('importfile').click();
$('importfile').onchange = e => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (data.ficha && typeof data.ficha === 'object') {
        measure = { ...EXAMPLE_MEASURE, ...data.ficha };
        saveStore('measure', measure);
        renderMeasureForm();
      }
      if (data.avance && typeof data.avance === 'object') {
        progress = data.avance;
        saveStore('progress', progress);
        renderRoute();
      }
      if (Array.isArray(data.componentes_cg) && data.componentes_cg.length >= 9) {
        parts = data.componentes_cg;
        saveStore('parts', parts);
        renderCGRows();
      }
      if (Array.isArray(data.bitacora)) {
        logs = data.bitacora;
        saveStore('logs', logs);
        renderLogs();
      }
      $('applymeasure').click();
      $('measuremsg').textContent = '✓ Respaldo JSON importado correctamente.';
    } catch {
      $('measuremsg').textContent = 'No se pudo leer el archivo JSON. Verifica que sea un respaldo de AeroLab.';
    }
    e.target.value = '';
  };
  reader.readAsText(file);
};
$('printbtn').onclick = () => window.print();

// 5. 3D CONTROLS, DUAL-RATES/EXPO & LINKAGE SIMULATOR
let camera = { az: -0.82, el: 0.61 }, viewMode = 'iso', showAtt = false, mode4 = false, dualRate = 0.4;
const COL3D = { wing: '#c5e0e7', wing2: '#a6ccd9', body: '#d7e5ea', fin: '#c6dce3', ail: '#e4a45b', elev: '#6ba0cc', rud: '#a689cf', canopy: '#356d8e', prop: '#778f9b' };

function build3DMesh(controls = { pitch: 0, yaw: 0, roll: 0 }, stage4 = true) {
  const faces = [];
  const push = (p, c) => faces.push({ p, c });
  const rr = rad(controls.roll), rp = rad(controls.pitch), ry = rad(controls.yaw);
  const deflectX = (x, h, z, ang) => [h + (x - h) * Math.cos(ang) + z * Math.sin(ang), (x - h) * Math.sin(ang) + z * Math.cos(ang)];
  for (const s of [-1, 1]) {
    const root = [0, s * 0.14, 0.04], lead = [0.38, s * 2.1, 0.26], tip = [1.02, s * 2.24, 0.29];
    push([root, [0.18, s * 0.98, 0.16], [0.75, s * 0.98, 0.16], [0.94, s * 0.14, 0.03]], COL3D.wing);
    push([[0.18, s * 0.98, 0.16], lead, tip, [0.84, s * 2.06, 0.26], [0.75, s * 0.98, 0.16]], COL3D.wing);
    push([root, lead, [0.39, s * 2.1, 0.21], [0, s * 0.14, -0.02]], COL3D.wing2);
    push([lead, tip, [1.02, s * 2.24, 0.24], [0.39, s * 2.1, 0.21]], COL3D.wing2);
    const h0 = 0.75, h1 = 0.84, z0 = 0.16, z1 = 0.26, ang = stage4 ? s * rr : 0;
    const a = deflectX(1.09, h0, 0, ang), b = deflectX(1.08, h1, 0, ang);
    push([[h0, s * 0.98, z0], [h1, s * 2.06, z1], [b[0], s * 2.06, z1 + b[1]], [a[0], s * 0.98, z0 + a[1]]], stage4 ? COL3D.ail : COL3D.wing);
    push([[2.22, s * 0.07, 0.14], [2.48, s * 0.76, 0.16], [2.80, s * 0.83, 0.16], [2.80, s * 0.07, 0.14]], COL3D.wing);
    const h = 2.80, da = deflectX(3.15, h, 0, rp);
    push([[h, s * 0.07, 0.14], [h, s * 0.83, 0.16], [da[0], s * 0.83, 0.16 + da[1]], [da[0], s * 0.07, 0.14 + da[1]]], COL3D.elev);
  }
  const rings = [[-1.30, 0.075, 0.065], [-1.17, 0.18, 0.15], [-0.80, 0.27, 0.23], [-0.33, 0.27, 0.24], [0.15, 0.23, 0.19], [0.72, 0.16, 0.13], [1.50, 0.085, 0.075], [2.45, 0.055, 0.05], [3.17, 0.028, 0.025]];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8, b = (j + 1) * Math.PI / 8;
      const pts = [rings[i], rings[i + 1]].flatMap((r, k) => (k ? [b, a] : [a, b]).map(q => [r[0], r[1] * Math.cos(q), r[2] * Math.sin(q)]));
      const sh = Math.round(195 + 35 * (Math.sin((a + b) / 2) + 1) / 2);
      faces.push({ p: pts, c: `rgb(${sh - 13},${sh + 4},${sh + 11})`, smooth: true });
    }
  }
  push([[-0.98, 0, 0.17], [-0.65, -0.17, 0.21], [-0.42, -0.14, 0.27], [0.04, 0, 0.17], [-0.36, 0, 0.38], [-0.65, 0, 0.35]], COL3D.canopy);
  push([[-0.98, 0, 0.17], [-0.65, 0.17, 0.21], [-0.42, 0.14, 0.27], [0.04, 0, 0.17], [-0.36, 0, 0.38], [-0.65, 0, 0.35]], '#4786a4');
  push([[2.02, 0, 0.045], [2.45, 0, 0.82], [2.76, 0, 0.86], [2.92, 0, 0.08]], COL3D.fin);
  push([[2.76, 0, 0.86], [2.92, 0, 0.08], [2.92 + 0.27 * Math.cos(ry), 0.27 * Math.sin(ry), 0.08], [2.76 + 0.12 * Math.cos(ry), 0.12 * Math.sin(ry), 0.83]], COL3D.rud);
  push([[-1.34, 0, -0.25], [-1.34, 0.045, -0.20], [-1.34, 0.015, 0.27], [-1.34, -0.04, 0.23]], COL3D.prop);
  return faces;
}
function rot3D(p, att) {
  let [x, y, z] = p;
  let q = rad(-(att.roll || 0)), c = Math.cos(q), s = Math.sin(q);
  [y, z] = [y * c - z * s, y * s + z * c];
  q = rad(att.pitch || 0); c = Math.cos(q); s = Math.sin(q);
  [x, z] = [x * c + z * s, -x * s + z * c];
  q = rad(-(att.yaw || 0)); c = Math.cos(q); s = Math.sin(q);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}
function renderPlane3D(id, controls, att, which = 'iso', stage4 = true) {
  const o = canvasCtx(id);
  if (!o) return;
  const { ctx, w, h } = o;
  const az = which === 'top' || which === 'side' ? 0 : which === 'front' ? Math.PI / 2 : camera.az;
  const el = which === 'top' ? Math.PI / 2 : which === 'side' || which === 'front' ? 0 : camera.el;
  const scale = Math.min(w / 5.1, h / 4.15) * (which === 'side' ? 1.08 : 1), cx = w * 0.51, cy = h * 0.50;
  const project = pt => {
    const [x, y, z] = rot3D([pt[0] - 0.7, pt[1], pt[2]], att);
    const u = x * Math.cos(az) - y * Math.sin(az), v = x * Math.sin(az) + y * Math.cos(az);
    return [cx + u * scale, cy - (z * Math.cos(el) + v * Math.sin(el)) * scale, v * Math.cos(el) - z * Math.sin(el)];
  };
  for (let j = -6; j <= 6; j++) drawLine(ctx, [[0, h / 2 + j * 26], [w, h / 2 + j * 26]], '#dce9eb', 0.8);
  for (let j = -10; j <= 10; j++) drawLine(ctx, [[w / 2 + j * 26, 0], [w / 2 + j * 26, h]], '#dce9eb', 0.8);
  const faces = build3DMesh(controls, stage4).map(fObj => ({ c: fObj.c, p: fObj.p.map(project), smooth: fObj.smooth }));
  faces.sort((a, b) => b.p.reduce((s, p) => s + p[2], 0) / b.p.length - a.p.reduce((s, p) => s + p[2], 0) / a.p.length);
  for (const fc of faces) drawPoly(ctx, fc.p.map(p => p.slice(0, 2)), fc.c, fc.smooth ? fc.c : '#7894a0');
  const cgPt = project([0.24, 0, 0.16]);
  ctx.fillStyle = '#238c78';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cgPt[0], cgPt[1], 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = '11px system-ui';
  ctx.fillStyle = '#426474';
  ctx.fillText(which === 'iso' ? 'Vista 3D · arrastra para orbitar' : which === 'top' ? 'Vista superior · nariz a la izquierda' : which === 'side' ? 'Vista lateral · nariz a la izquierda' : 'Vista frontal', 12, 18);
}

makeControl('cmdctrl', 'pitch', 'Stick Profundidad (Elevador)', -100, 100, 2, 0, '%', updateCommands);
makeControl('cmdctrl', 'yaw', 'Stick Dirección (Timón)', -100, 100, 2, 0, '%', updateCommands);
makeControl('cmdctrl', 'roll', 'Stick Alabeo (Alerones)', -100, 100, 2, 0, '%', updateCommands).disabled = true;
makeControl('cmdctrl', 'expo', 'Suavizado central (Expo)', 0, 60, 5, 25, '%', updateCommands);

makeControl('linkctrl', 'rservo', 'Agujero brazo del servo r_servo', 4, 16, 0.5, 6, 'mm', updateCommands);
makeControl('linkctrl', 'rhorn', 'Altura agujero en el horn r_horn', 6, 22, 0.5, 13, 'mm', updateCommands);

function shapeStick(pct, expoPct, rateFrac) {
  const n = clamp(pct / 100, -1, 1);
  const e = clamp(expoPct / 100, 0, 0.8);
  return rateFrac * ((1 - e) * n + e * n * n * n);
}

function updateCommands() {
  const ePct = val('expo');
  const sPitch = shapeStick(val('pitch'), ePct, dualRate);
  const sYaw = shapeStick(val('yaw'), ePct, dualRate);
  const sRoll = mode4 ? shapeStick(val('roll'), ePct, dualRate) : 0;

  const ratio = val('rservo') / val('rhorn');
  const degPitch = sPitch * 40 * ratio;
  const degYaw = sYaw * 40 * ratio;
  const degRoll = sRoll * 40 * ratio;

  renderPlane3D('plane', { pitch: degPitch, yaw: degYaw, roll: degRoll }, showAtt ? { pitch: degPitch * 0.85, yaw: degYaw * 0.85, roll: degRoll * 1.25 } : {}, viewMode, mode4);

  $('cmdnote').textContent = `Elevador: ${degPitch > 0.4 ? 'ARRIBA (+' + f(degPitch, 1) + '°)' : degPitch < -0.4 ? 'ABAJO (' + f(degPitch, 1) + '°)' : 'neutro'} · Timón: ${degYaw > 0.4 ? 'DERECHA (+' + f(degYaw, 1) + '°)' : degYaw < -0.4 ? 'IZQUIERDA (' + f(degYaw, 1) + '°)' : 'neutro'} · ${mode4 ? (degRoll > 0.4 ? 'Alerón der. ARRIBA / izq. ABAJO' : degRoll < -0.4 ? 'Alerón izq. ARRIBA / der. ABAJO' : 'Alerones neutros') : '3 canales (sin alerones)'}.`;

  drawServoWave(sPitch, sYaw, sRoll);
  drawLinkageSVG(sPitch * 40, degPitch);
}

function drawServoWave(sPitch, sYaw, sRoll) {
  const ch = $('wavechannel').value;
  const sig = ch === 'pitch' ? sPitch : ch === 'yaw' ? sYaw : sRoll;
  const us = Math.round(1500 + sig * 500);
  $('waveout').textContent = `Pulso = ${us} µs cada 20 ms (50 Hz) · Ciclo útil = ${f(us / 200, 2)}%`;
  const o = canvasCtx('wave');
  if (!o) return;
  const { ctx, w, h } = o;
  const X = ms => 34 + (ms / 20) * (w - 52);
  drawLine(ctx, [[X(0), h - 30], [X(0), 28], [X(us / 1000), 28], [X(us / 1000), h - 30], [X(20), h - 30]], '#157e83', 2.6);
  ctx.font = '11px system-ui';
  ctx.fillStyle = '#54707e';
  ctx.fillText('3.3V', 4, 32);
  ctx.fillText('0V', 10, h - 28);
  ctx.fillText('0 ms', 24, h - 10);
  ctx.fillText('20 ms', w - 48, h - 10);
  ctx.fillStyle = '#123b50';
  ctx.fillText(`${us} µs`, X(us / 1000) + 6, 22);
}
$('wavechannel').onchange = updateCommands;

function drawLinkageSVG(servoDeg, surfDeg) {
  const rs = val('rservo'), rh = val('rhorn');
  const sx = 145, sy = 92;
  const armLen = rs * 3.2;
  const th = rad(-90 + servoDeg);
  const ax = sx + armLen * Math.cos(th), ay = sy + armLen * Math.sin(th);

  const hx = 470, hy = 138;
  const hornLen = rh * 2.8;
  const dRad = rad(-surfDeg);
  const tx = hx + hornLen * Math.sin(dRad), ty = hy - hornLen * Math.cos(dRad);
  const surfEndX = hx + 150 * Math.cos(dRad), surfEndY = hy + 150 * Math.sin(dRad);

  $('linkage_svg').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 205">
    <path d="M70 132 L470 132 L470 148 L70 148 Z" fill="#dbe9ec" stroke="#476a7c" stroke-width="2"/>
    <line x1="${hx}" y1="${hy}" x2="${surfEndX}" y2="${surfEndY}" stroke="#e4a45b" stroke-width="12" stroke-linecap="round"/>
    <circle cx="${hx}" cy="${hy}" r="5" fill="#123b50"/>
    <rect x="95" y="80" width="84" height="52" rx="7" fill="#3f7da2" stroke="#24485a" stroke-width="2"/>
    <circle cx="${sx}" cy="${sy}" r="10" fill="#eef5f7" stroke="#24485a" stroke-width="1.5"/>
    <line x1="${sx}" y1="${sy}" x2="${ax}" y2="${ay}" stroke="#123b50" stroke-width="7" stroke-linecap="round"/>
    <circle cx="${ax}" cy="${ay}" r="3.8" fill="#fff"/>
    <line x1="${hx}" y1="${hy}" x2="${tx}" y2="${ty}" stroke="#517685" stroke-width="6" stroke-linecap="round"/>
    <circle cx="${tx}" cy="${ty}" r="3.8" fill="#fff"/>
    <line x1="${ax}" y1="${ay}" x2="${tx}" y2="${ty}" stroke="#263b44" stroke-width="3.2"/>
    <g font-family="system-ui" font-size="12" fill="#163747" font-weight="600">
      <text x="98" y="168">Servo (θ = ${f(servoDeg, 1)}°)</text>
      <text x="260" y="54">Varilla rígida sin pandeo</text>
      <text x="450" y="182">Bisagra + Superficie (δ = ${f(surfDeg, 1)}°)</text>
    </g>
  </svg>`;

  renderMetrics('linkmetrics', [
    ['Relación r_s / r_h', f(rs / rh, 2)],
    ['Multiplicador torque', f(rh / rs, 2) + ' ×'],
    ['Ángulo máx. superficie', '±' + f(dualRate * 40 * (rs / rh), 1) + '°']
  ]);
}

function setMode4(b) {
  mode4 = b;
  $('roll').disabled = !b;
  $('mode4').classList.toggle('selected', b);
  $('mode3').classList.toggle('selected', !b);
  updateCommands();
}
$('mode3').onclick = () => setMode4(false);
$('mode4').onclick = () => setMode4(true);
$('ratesel').onclick = e => {
  const b = e.target.closest('[data-rate]');
  if (!b) return;
  dualRate = +b.dataset.rate;
  document.querySelectorAll('[data-rate]').forEach(x => x.classList.toggle('active', x === b));
  updateCommands();
};
$('neutral').onclick = () => {
  ['pitch', 'yaw', 'roll'].forEach(id => setControl(id, 0, '%'));
  updateCommands();
};
$('attitude').onclick = () => {
  showAtt = !showAtt;
  $('attitude').textContent = showAtt ? 'Ver solo superficies' : 'Mostrar giro del avión';
  updateCommands();
};
$('views').onclick = e => {
  if (e.target.dataset.view) {
    viewMode = e.target.dataset.view;
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('selected', b.dataset.view === viewMode));
    updateCommands();
  }
};
let drag3D = null;
$('plane').onpointerdown = e => {
  if (viewMode === 'iso') { drag3D = [e.clientX, e.clientY]; $('plane').setPointerCapture(e.pointerId); }
};
$('plane').onpointermove = e => {
  if (drag3D) {
    camera.az += (e.clientX - drag3D[0]) * 0.012;
    camera.el = clamp(camera.el - (e.clientY - drag3D[1]) * 0.01, 0.1, 1.35);
    drag3D = [e.clientX, e.clientY];
    updateCommands();
  }
};
$('plane').onpointerup = $('plane').onpointercancel = () => { drag3D = null; };

// 6. POWER 1S & SCHEMATICS
let currentSchem = 'pinout';
function renderSchematic() {
  $('schem_view').innerHTML = EMBEDDED_SCHEMATICS[currentSchem] || '';
}
$('schem_tabs').onclick = e => {
  const b = e.target.closest('[data-schem]');
  if (!b) return;
  currentSchem = b.dataset.schem;
  document.querySelectorAll('[data-schem]').forEach(x => x.classList.toggle('active', x === b));
  renderSchematic();
};

let currentIso = 'potencia_iso';
function renderIso() {
  $('iso_view').innerHTML = EMBEDDED_SCHEMATICS[currentIso] || '';
}
$('iso_tabs').onclick = e => {
  const b = e.target.closest('[data-iso]');
  if (!b) return;
  currentIso = b.dataset.iso;
  document.querySelectorAll('[data-iso]').forEach(x => x.classList.toggle('active', x === b));
  renderIso();
};

const POWER_FIELDS = [
  ['mah', 'Capacidad LiPo 1S', 100, 650, 25, 250, 'mAh'],
  ['crate', 'Tasa de descarga C nominal', 10, 60, 5, 25, 'C'],
  ['im', 'Corriente pico motor 8520', 0.3, 6, 0.1, 2.0, 'A'],
  ['ns', 'Número de servos activos', 1, 4, 1, 2, ''],
  ['is', 'Pico por cada microservo', 50, 600, 25, 250, 'mA'],
  ['ilog', 'Pico lógica ESP32-C3 (3.3 V)', 0.05, 0.8, 0.05, 0.50, 'A'],
  ['eta', 'Eficiencia Buck-Boost 3.3 V', 65, 95, 1, 85, '%'],
  ['vmin', 'Umbral mínimo de diseño bajo carga', 2.9, 3.8, 0.05, 3.30, 'V'],
  ['voc', 'Voltaje batería en reposo (50% ≈ 3.7V)', 3.3, 4.2, 0.05, 3.70, 'V'],
  ['res', 'Resistencia interna celda + cables', 0.03, 0.4, 0.01, 0.10, 'Ω'],
  ['avg', 'Corriente media en vuelo mixto', 0.2, 4, 0.1, 1.40, 'A'],
  ['thrust', 'Empuje estático medido en banco', 5, 100, 1, 25, 'gf']
];
for (const pf of POWER_FIELDS) makeControl('powctrl', ...pf, updatePower);

function updatePower() {
  const qAh = val('mah') / 1000, C = val('crate'), motor = val('im');
  const servo = val('ns') * val('is') / 1000;
  const logic = 3.3 * val('ilog') / ((val('eta') / 100) * val('vmin'));
  const peak = motor + servo + logic + 0.01;
  const design = 1.25 * peak;
  const drop = peak * val('res');
  const avail = qAh * C;
  const avg = val('avg');
  const flightMin = (60 * qAh * 0.80) / avg;
  const thrust = val('thrust'), mass = calcCGSums().m;

  renderMetrics('powmetrics', [
    ['Pico batería', f(peak, 2) + ' A'],
    ['Diseño (×1.25)', f(design, 2) + ' A'],
    ['Capacidad C celda', f(avail, 2) + ' A (' + f(design / qAh, 1) + 'C mín)'],
    ['Autonomía (80%)', f(flightMin, 2) + ' min'],
    ['Caída pico ΔV', f(drop, 2) + ' V'],
    ['V bajo carga pico', f(val('voc') - drop, 2) + ' V'],
    ['Relación T / W', mass > 0 ? f(thrust / mass, 2) : '—'],
    ['Potencia pico', f(motor * (val('voc') - drop), 1) + ' W'],
    ['Reserva segura', '20% (≥3.5 V reposo)']
  ]);

  const vLoaded = val('voc') - drop;
  $('powstatus').className = avail < design || vLoaded < val('vmin') ? 'danger-box' : 'good';
  $('powstatus').innerHTML = (avail < design ? '<strong>⚠️ Tasa C insuficiente para el pico con margen.</strong> ' : '<strong>✓ Tasa C dentro de margen.</strong> ')
    + (vLoaded < val('vmin')
      ? `Al acelerar a fondo cae a <b>${f(vLoaded, 2)} V</b> (debajo de ${f(val('vmin'), 2)} V): riesgo de reinicio. Usa celda con menor resistencia interna, cables más cortos/gruesos y C<sub>bulk</sub> 220 µF.`
      : `A ${f(val('voc'), 2)} V en reposo mantiene <b>${f(vLoaded, 2)} V</b> bajo pico máximo.`);

  $('powformula').textContent = `I_pico = ${f(motor, 2)}A (motor) + ${f(servo, 2)}A (servos) + ${f(logic, 3)}A (lógica) + 0.01A = ${f(peak, 3)} A · Con margen ×1.25 = ${f(design, 3)} A`;
  drawSagBars(drop, val('vmin'));
  drawBrownout();
  updateBrownoutMetrics();
}

function drawBrownout(now) {
  const o = canvasCtx('brownoutcanvas');
  if (!o || typeof SIM_BROWNOUT === 'undefined') return;
  const { ctx, w, h } = o;
  const l = 48, r = w - 16, top = 16, bot = h - 30;
  const T = SIM_BROWNOUT.t;
  const tmax = T[T.length - 1] || 1;
  const vminAxis = 2.9, vmaxAxis = 4.05;
  const X = x => l + (x / tmax) * (r - l);
  const Y = v => bot - (v - vminAxis) / (vmaxAxis - vminAxis) * (bot - top);
  ctx.font = '11px system-ui';
  for (let v = 3.0; v <= 4.01; v += 0.25) {
    drawLine(ctx, [[l, Y(v)], [r, Y(v)]], '#d7e5e8');
    ctx.fillStyle = '#587482';
    ctx.fillText(f(v, 2) + ' V', 4, Y(v) + 4);
  }
  for (let i = 0; i <= 5; i++) {
    const ms = tmax * i / 5;
    ctx.fillStyle = '#587482';
    ctx.fillText(f(ms, 1) + ' ms', X(ms) - 14, h - 8);
  }
  const drawSeries = (arr, col, fillAlpha) => {
    const upper = arr.map((v, i) => [X(T[i]), Y(v[2])]);
    const lower = arr.map((v, i) => [X(T[i]), Y(v[0])]);
    ctx.save();
    ctx.beginPath();
    upper.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    for (let i = lower.length - 1; i >= 0; i--) ctx.lineTo(lower[i][0], lower[i][1]);
    ctx.closePath();
    ctx.globalAlpha = fillAlpha;
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
    drawLine(ctx, arr.map((v, i) => [X(T[i]), Y(v[1])]), col, 2);
  };
  drawSeries(SIM_BROWNOUT.nocap, '#c45144', 0.16);
  drawSeries(SIM_BROWNOUT.cbulk, '#1b858a', 0.22);
  drawLine(ctx, [[l, Y(3.45)], [r, Y(3.45)]], '#a94437', 1.5, [5, 4]);
  ctx.fillStyle = '#a94437';
  ctx.font = '600 11px system-ui';
  ctx.fillText('LOW_BAT 3.45 V', l + 6, Y(3.45) - 5);
  if (now != null) {
    const prog = (Math.sin(now / 900) + 1) / 2;
    const x = l + prog * (r - l);
    drawLine(ctx, [[x, top], [x, bot]], '#b77b36', 1.4);
  }
}

function updateBrownoutMetrics() {
  if (typeof SIM_BROWNOUT === 'undefined') return;
  const minAll = arr => Math.min(...arr.map(v => v[0]));
  const win = key => {
    const vals = [];
    SIM_BROWNOUT.t.forEach((t, i) => {
      if (t >= 1.5 && t <= 2.0) vals.push(SIM_BROWNOUT[key][i]);
    });
    return vals;
  };
  const pp = vals => (Math.max(...vals.map(v => v[2])) - Math.min(...vals.map(v => v[0]))) * 1000;
  const cmin = minAll(SIM_BROWNOUT.cbulk), nmin = minAll(SIM_BROWNOUT.nocap);
  renderMetrics('brownoutmetrics', [
    ['Sin C_bulk: mínima', f(nmin, 3) + ' V'],
    ['Sin C_bulk: rizado p-p', f(pp(win('nocap')), 0) + ' mV'],
    ['Con C_bulk: mínima', f(cmin, 3) + ' V'],
    ['Con C_bulk: rizado p-p', f(pp(win('cbulk')), 0) + ' mV'],
    ['Margen sobre 3.45 V', f((cmin - 3.45) * 1000, 0) + ' mV']
  ]);
}

function drawSagBars(drop, vmin) {
  const o = canvasCtx('sagcanvas');
  if (!o) return;
  const { ctx, w, h } = o;
  const states = [
    ['Llena 100% (4.20 V)', 4.20],
    ['Mitad 50% (3.70 V)', 3.70],
    ['Final vuelo 20% (3.50 V)', 3.50]
  ];
  const X = v => 155 + clamp((v - 2.5) / (4.35 - 2.5), 0, 1) * (w - 195);
  ctx.font = '11.5px system-ui';
  states.forEach(([lbl, voc], idx) => {
    const y = 26 + idx * 42;
    const vLoad = voc - drop;
    ctx.fillStyle = '#163747';
    ctx.fillText(lbl, 10, y + 15);
    ctx.fillStyle = '#dce8eb';
    ctx.fillRect(155, y, X(voc) - 155, 22);
    ctx.fillStyle = vLoad < vmin ? '#c45144' : '#1b858a';
    ctx.fillRect(155, y, Math.max(4, X(vLoad) - 155), 22);
    ctx.fillStyle = '#fff';
    ctx.font = '700 11px system-ui';
    ctx.fillText(f(vLoad, 2) + ' V', 162, y + 15);
    ctx.font = '11.5px system-ui';
  });
  drawLine(ctx, [[X(vmin), 14], [X(vmin), h - 22]], '#a94437', 2, [4, 3]);
  ctx.fillStyle = '#a94437';
  ctx.font = '600 11px system-ui';
  ctx.fillText(`Umbral mín. ${f(vmin, 2)} V`, clamp(X(vmin) - 42, 155, w - 120), h - 7);
}

// 7. PID STABILIZATION + MOTOR VIBRATION & DLPF
let pidState = {
  theta: 15, omega: 0, integral: 0, u: 0,
  freeTheta: 15, freeOmega: 0,
  t: 0, ptsPid: [[0, 15]], ptsFree: [[0, 15]],
  run: false, last: 0, acc: 0
};
makeControl('pidctrl', 'kp', 'Ganancia Proporcional Kp (resorte)', 0, 5, 0.05, 1.3, '', drawPid);
makeControl('pidctrl', 'ki', 'Ganancia Integral Ki (memoria)', 0, 3, 0.05, 0.25, '', drawPid);
makeControl('pidctrl', 'kd', 'Ganancia Derivativa Kd (amortiguador)', 0, 3, 0.05, 0.55, '', drawPid);
makeControl('pidctrl', 'vib', 'Vibración mecánica del motor 8520', 0, 100, 5, 35, '%', drawPid);

function stepPid(dt) {
  // Open-loop reference plant
  const accFree = -0.85 * pidState.freeTheta - 0.55 * pidState.freeOmega;
  pidState.freeOmega += accFree * dt;
  pidState.freeTheta += pidState.freeOmega * dt;

  // Sensor vibration noise (attenuated ~88% when 44 Hz DLPF is active)
  const vibAmp = val('vib') * ($('dlpfon').checked ? 0.12 : 1.15);
  const gyroNoise = vibAmp * (Math.sin(pidState.t * 95) + 0.6 * Math.cos(pidState.t * 143));

  const e = -pidState.theta;
  const enabled = $('pidon').checked;
  const kp = val('kp'), ki = val('ki'), kd = val('kd');
  const omegaMeas = pidState.omega + gyroNoise;
  const candInt = clamp(pidState.integral + e * dt, -28, 28);
  const rawU = kp * e + ki * candInt - kd * omegaMeas;
  if (enabled && Math.abs(rawU) < 20) pidState.integral = candInt;
  pidState.u = enabled ? clamp(kp * e + ki * pidState.integral - kd * omegaMeas, -20, 20) : 0;

  const acc = -0.85 * pidState.theta - 0.55 * pidState.omega + 3.0 * pidState.u;
  pidState.omega += acc * dt;
  pidState.theta += pidState.omega * dt;
  pidState.t += dt;

  if (pidState.ptsPid.length === 0 || pidState.t - pidState.ptsPid[pidState.ptsPid.length - 1][0] >= 0.04) {
    pidState.ptsPid.push([pidState.t, pidState.theta]);
    pidState.ptsFree.push([pidState.t, pidState.freeTheta]);
  }
  pidState.ptsPid = pidState.ptsPid.filter(p => p[0] >= pidState.t - 16);
  pidState.ptsFree = pidState.ptsFree.filter(p => p[0] >= pidState.t - 16);
  if (pidState.t >= 60) {
    pidState.run = false;
    $('pidpause').textContent = 'Continuar';
  }
}

function drawPid() {
  renderPlane3D('pidscene', { pitch: pidState.u * 1.1, yaw: 0, roll: 0 }, { pitch: clamp(pidState.theta, -65, 65) }, 'side', true);
  const xmax = Math.max(10, pidState.t), xmin = Math.max(0, xmax - 14);
  const maxAbs = Math.max(20, ...pidState.ptsPid.map(p => Math.abs(p[1])), ...pidState.ptsFree.map(p => Math.abs(p[1]))) * 1.15;
  drawChart('pidplot', [
    [pidState.ptsFree, '#94a7b0', [5, 4]],
    [pidState.ptsPid, '#157e83'],
    [[[xmin, 0], [xmax, 0]], '#c8d6dc']
  ], xmin, xmax, -maxAbs, maxAbs, 'tiempo (s)', 'θ (°)');

  renderMetrics('pidmetrics', [
    ['Ángulo con PID', f(pidState.theta, 1) + '°'],
    ['Ángulo sin control', f(pidState.freeTheta, 1) + '°'],
    ['Orden al servo u', f(pidState.u, 1)]
  ]);
}
$('pidstart').onclick = () => {
  pidState = { theta: 15, omega: 0, integral: 0, u: 0, freeTheta: 15, freeOmega: 0, t: 0, ptsPid: [[0, 15]], ptsFree: [[0, 15]], run: true, last: 0, acc: 0 };
  $('pidpause').textContent = 'Pausar';
  drawPid();
};
$('pidpause').onclick = () => {
  pidState.run = !pidState.run;
  pidState.last = 0;
  $('pidpause').textContent = pidState.run ? 'Pausar' : 'Continuar';
};
$('pidkick').onclick = () => {
  pidState.theta += 12;
  pidState.freeTheta += 12;
  if (!pidState.run) pidState.run = true;
  drawPid();
};
$('pidon').onchange = () => { pidState.integral = 0; drawPid(); };
$('dlpfon').onchange = drawPid;

// 8. BOM
let bom = readStore('bom', BASE_BOM.map(b => ({ ...b, price: b.lo > 0 ? Math.round((b.lo + b.hi) / 2) : 0 })));
if (!Array.isArray(bom) || bom.length !== BASE_BOM.length) {
  bom = BASE_BOM.map(b => ({ ...b, price: b.lo > 0 ? Math.round((b.lo + b.hi) / 2) : 0 }));
}
function visibleBOM() {
  const flt = $('filterbom').value;
  return bom.map((b, i) => ({ ...b, i })).filter(b =>
    flt === 'all' ? (b.stage !== 'Alternativa RC' && b.stage !== 'Juguete 3B') : b.stage === flt
  );
}
function updateBOMTotals() {
  const rows = visibleBOM();
  const cost = rows.reduce((a, b) => a + b.qty * b.price, 0);
  const mass = rows.reduce((a, b) => a + b.qty * b.g, 0);
  renderMetrics('bommetrics', [
    ['Total selección', '$' + f(cost, 0) + ' MXN'],
    ['Masa en el avión', f(mass, 1) + ' g'],
    ['Partidas visibles', String(rows.length)]
  ]);
  for (const b of rows) {
    const el = $('bt' + b.i);
    if (el) el.textContent = '$' + f(b.qty * b.price, 0);
  }
  saveStore('bom', bom);
}
function renderBOM() {
  $('bomrows').innerHTML = visibleBOM().map(b => `<tr>
    <td><span class="badge">${esc(b.stage)}</span></td>
    <td><a target="_blank" rel="noopener" href="${esc(b.url)}">${esc(b.name)}</a>
      <small>${esc(b.evidence)} · Rango ref: $${f(b.lo, 0)}–$${f(b.hi, 0)} MXN</small>
      <small>${esc(b.note)}</small>
    </td>
    <td><input aria-label="Cantidad ${esc(b.name)}" type="number" min="0" step="1" value="${b.qty}" data-bom="${b.i}" data-key="qty"></td>
    <td><input aria-label="Precio ${esc(b.name)}" type="number" min="0" step="1" value="${f(b.price, 0)}" data-bom="${b.i}" data-key="price"></td>
    <td>${f(b.g, 1)} g</td>
    <td id="bt${b.i}" style="font-weight:700"></td>
  </tr>`).join('');
  updateBOMTotals();
}
$('bomrows').oninput = e => {
  const i = e.target.dataset.bom, k = e.target.dataset.key;
  if (i !== undefined) {
    bom[i][k] = Math.max(0, +e.target.value || 0);
    updateBOMTotals();
  }
};
$('filterbom').onchange = renderBOM;
$('resetbom').onclick = () => {
  bom = BASE_BOM.map(b => ({ ...b, price: b.lo > 0 ? Math.round((b.lo + b.hi) / 2) : 0 }));
  renderBOM();
};
$('exportbom').onclick = () => {
  const lines = [['Etapa', 'Pieza', 'Cantidad', 'MXN/u', 'g/u', 'Subtotal MXN', 'Evidencia', 'URL'],
    ...visibleBOM().map(b => [b.stage, b.name, b.qty, b.price, b.g, b.qty * b.price, b.evidence, b.url])];
  downloadFile('AeroLab_BOM_v04.csv', '\ufeff' + lines.map(r => r.map(s => '"' + String(s).replace(/"/g, '""') + '"').join(',')).join('\r\n'), 'text/csv;charset=utf-8');
};

// 9. PREFLIGHT CHECKLIST, LOGBOOK & LIBRARY
let preflight = readStore('preflight', []);
function renderPreflight() {
  $('preflight_list').innerHTML = PREFLIGHT_CHECKS.map((txt, i) =>
    `<label class="check"><input type="checkbox" data-pf="${i}" ${preflight[i] ? 'checked' : ''}> <span>${esc(txt)}</span></label>`
  ).join('');
  $('preflight_msg').hidden = !PREFLIGHT_CHECKS.every((_, i) => preflight[i]);
  saveStore('preflight', preflight);
}
$('preflight_list').onchange = e => {
  if (e.target.dataset.pf !== undefined) {
    preflight[+e.target.dataset.pf] = e.target.checked;
    renderPreflight();
  }
};
$('reset_preflight').onclick = () => { preflight = []; renderPreflight(); };

let logs = readStore('logs', [
  { date: '2026-12-28', phase: 'Fase 0 · Planeo', mass: '20.0', cg: '27.0', elec: 'L/D = 7.3 (11 m / 1.5 m)', note: 'Ejemplo inicial de referencia (sustitúyelo con tus pruebas)', next: 'Simular 45 g en el CG' }
]);
$('log_date').value = new Date().toISOString().slice(0, 10);
function renderLogs() {
  $('log_rows').innerHTML = logs.length === 0
    ? '<tr><td colspan="7" class="muted">Aún no hay ensayos registrados.</td></tr>'
    : logs.map((l, idx) => `<tr>
      <td>${esc(l.date)}</td>
      <td><span class="badge">${esc(l.phase)}</span></td>
      <td>${esc(l.mass ? l.mass + ' g' : '—')} / ${esc(l.cg ? l.cg + ' mm' : '—')}</td>
      <td>${esc(l.elec || '—')}</td>
      <td>${esc(l.note || '—')}</td>
      <td><b>${esc(l.next || '—')}</b></td>
      <td class="no-print"><button class="btn secondary" data-del-log="${idx}" style="padding:4px 8px;font-size:11px">Borrar</button></td>
    </tr>`).join('');
  saveStore('logs', logs);
}
$('add_log').onclick = () => {
  logs.unshift({
    date: $('log_date').value || new Date().toISOString().slice(0, 10),
    phase: $('log_phase').value,
    mass: $('log_mass').value.trim(),
    cg: $('log_cg').value.trim(),
    elec: $('log_elec').value.trim(),
    note: $('log_note').value.trim() || 'Ensayo registrado',
    next: $('log_next').value.trim() || 'Sin cambio'
  });
  $('log_note').value = '';
  $('log_next').value = '';
  renderLogs();
};
$('log_rows').onclick = e => {
  const b = e.target.closest('[data-del-log]');
  if (b) { logs.splice(+b.dataset.delLog, 1); renderLogs(); }
};
$('export_log_csv').onclick = () => {
  const lines = [['Fecha', 'Fase', 'Masa_g', 'CG_mm', 'Medicion', 'Resultado', 'Siguiente_cambio'],
    ...logs.map(l => [l.date, l.phase, l.mass, l.cg, l.elec, l.note, l.next])];
  downloadFile('AeroLab_Bitacora_v04.csv', '\ufeff' + lines.map(r => r.map(s => '"' + String(s ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n'), 'text/csv;charset=utf-8');
};
$('exp_log_btn').onclick = () => {
  const h = +$('exp_h').value || 1.5, d = +$('exp_d').value || 11, t = +$('exp_t').value || 2.1;
  logs.unshift({
    date: new Date().toISOString().slice(0, 10),
    phase: 'Fase 0 · Planeo',
    mass: String(measure.mass || 20),
    cg: String(measure.origcg || 27),
    elec: `L/D=${f(d / h, 1)} · V=${f(Math.hypot(d, h) / t, 2)} m/s`,
    note: `Lanzamiento desde ${h} m, avanzó ${d} m en ${t} s`,
    next: 'Repetir 3 veces para confirmar consistencia'
  });
  renderLogs();
  showTab('bitacora');
};

function renderLinkList(id, items, isRef = false) {
  $(id).innerHTML = items.map(([u, n, t, d]) => `<div class="video">
    <span class="play">${isRef ? '↗' : '▶'}</span>
    <div><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a><br>
      <span class="badge">${esc(t)}</span>
      <p class="small" style="margin:4px 0 0">${esc(d)}</p>
    </div>
  </div>`).join('');
}

// ANIMATION LOOP & INIT
function animLoop(t) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (activeTab === 'vuelo' && !reduceMotion) drawFlow(t);
  if (activeTab === 'potencia' && !reduceMotion) drawBrownout(t);
  if (activeTab === 'estab' && pidState.run) {
    if (pidState.last) {
      pidState.acc += Math.min(0.05, (t - pidState.last) / 1000);
      while (pidState.acc >= 0.01) { stepPid(0.01); pidState.acc -= 0.01; }
    }
    pidState.last = t;
    drawPid();
  } else {
    pidState.last = 0;
  }
  requestAnimationFrame(animLoop);
}

renderMeasureForm();
renderRoute();
renderRCDecision();
renderCGRows();
renderSchematic();
renderIso();
renderPreflight();
renderLogs();
renderLinkList('vid1', VIDEOS_BEFORE);
renderLinkList('vid2', VIDEOS_BUILD);
renderLinkList('refs', TECH_REFS, true);
drawWingPlanform();
if (readStore('measure', null)) $('applymeasure').click();
window.addEventListener('resize', () => {
  if (activeTab === 'ruta') drawWingPlanform();
  if (activeTab === 'vuelo') updateAero();
  if (activeTab === 'balance') updateCG();
  if (activeTab === 'mandos') updateCommands();
  if (activeTab === 'potencia') updatePower();
  if (activeTab === 'estab') drawPid();
});
requestAnimationFrame(animLoop);
