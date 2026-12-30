(() => {
  const K = { pitch: 0, roll: 0, yaw: 0 };
  const keys = new Set();
  let drag = null, camAz = 0, camEl = 0.3, camDist = 3.8, dragMode = 'controls', showVectors = true;
  let throttle = 0.35, propAngle = 0, frame = 0, lastT = 0, simTime = 0, lastSample = 0;
  const hist = [];
  let cmpRes = null, cmpTimer = 0;
  const st = AeroSim.createState();
  st.throttle = throttle;
  let note = '';

  const scheduleCmp = () => { clearTimeout(cmpTimer); cmpTimer = setTimeout(runComparison, 180); };
  makeControl('simctrl', 'sim_mass', 'Masa en vuelo', 15, 150, 1, 47, 'g', scheduleCmp);
  makeControl('simctrl', 'sim_cg', 'CG (% de la CMA, 51% = neutro)', 18, 60, 0.5, 30, '%', scheduleCmp);
  makeControl('simctrl', 'sim_thrust', 'Empuje máximo del motor', 0.05, 1.2, 0.01, 0.25, 'N', scheduleCmp);
  makeControl('simctrl', 'sim_span', 'Envergadura b', 300, 1000, 10, 600, 'mm', scheduleCmp);
  makeControl('simctrl', 'sim_chord', 'Cuerda media aerodinámica c', 80, 250, 5, 140, 'mm', scheduleCmp);

  const shade = (hex, k) => {
    if (!hex || hex[0] !== '#') return hex;
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
    const b = Math.min(255, Math.round((n & 255) * k));
    return `rgb(${r},${g},${b})`;
  };
  const norm = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const spots = [];
  let seed = 20261229;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 52; i++) spots.push({ uy: (rnd() * 2 - 1) * 0.93, ux: 0.04 + rnd() * 0.88, sz: 0.008 + rnd() * 0.007 });
  const fusSpots = [[0.46, 0.02, 0.012], [0.31, -0.03, 0.014], [0.29, 0.035, 0.011], [0.09, -0.04, 0.013], [-0.16, 0.025, 0.013], [-0.36, -0.02, 0.014], [-0.56, 0.012, 0.011]];
  const leds = [[0.43, 0, -0.085, '#3cf08f'], [0.32, 0, -0.108, '#b06cff'], [0.02, 0.58, -0.115, '#3cf08f'], [0.02, -0.58, -0.115, '#ffd257'], [-0.52, 0, -0.10, '#3cf08f'], [-0.70, 0.23, -0.065, '#3cf08f']];

  function buildFaces(d) {
    const F = [];
    const quad = (a, b, c, e, col, flat) => F.push({ p: [a, b, c, e], c: col, flat: !!flat });
    const half = clamp(d.spanM || 0.6, 0.25, 1.4);
    const cVis = clamp(d.chordM || 0.14, 0.06, 0.35) * 1.86;
    const rootLE = 0.08 + cVis / 2, rootTE = 0.08 - cVis / 2, tipLE = rootTE + cVis * 0.69;
    const LEat = y => rootLE - (rootLE - tipLE) * Math.abs(y) / half;
    const strip = Math.max(0.03, 0.19 * cVis);
    const wingZ = y => -0.072 - 0.03 * Math.abs(y) / half;
    const rings = [[0.55, 0.028, 0.028], [0.38, 0.06, 0.055], [0.0, 0.07, 0.07], [-0.45, 0.045, 0.055], [-0.72, 0.03, 0.04]];
    const ring = (x, hw, hd) => [[x, -hw, -hd], [x, hw, -hd], [x, hw, hd], [x, -hw, hd]];
    for (let i = 0; i < rings.length - 1; i++) {
      const a = ring(...rings[i]), b = ring(...rings[i + 1]);
      quad(a[0], a[1], b[1], b[0], '#3b73bd');
      quad(a[1], a[2], b[2], b[1], '#2b5ca3');
      quad(a[2], a[3], b[3], b[2], '#1b3d6f');
      quad(a[3], a[0], b[0], b[3], '#234c90');
    }
    quad(...ring(...rings[0]), '#214681');
    quad(...ring(...rings[4]), '#1a3968');
    for (const s of [-1, 1]) {
      const y0 = 0, y1 = half * s;
      const z0 = wingZ(0), z1 = wingZ(y1);
      quad([rootLE, y0, z0], [tipLE, y1, z1], [rootTE, y1, z1], [rootTE, y0, z0], '#3268b5');
      quad([rootLE, y0, z0 + 0.014], [tipLE, y1, z1 + 0.014], [rootTE, y1, z1 + 0.014], [rootTE, y0, z0 + 0.014], '#234c90');
      const ya = 0.5 * half * s, yb = 0.96 * half * s, hz = wingZ(ya), tz = wingZ(yb);
      const te = -0.036 * d.roll * s;
      quad([rootTE, ya, hz], [rootTE, yb, tz], [rootTE - strip, yb, tz + te], [rootTE - strip, ya, hz + te], '#4a84cc', true);
      const zt = -0.055 - 0.04 * d.pitch;
      quad([-0.60, 0.24 * s, -0.055], [-0.60, 0, -0.055], [-0.67, 0, -0.055], [-0.67, 0.24 * s, -0.055], '#3268b5');
      quad([-0.67, 0, -0.055], [-0.67, 0.24 * s, -0.055], [-0.74, 0.24 * s, zt], [-0.74, 0, zt], '#4a84cc', true);
      quad([-0.60, 0.24 * s, -0.045], [-0.60, 0, -0.045], [-0.67, 0, -0.045], [-0.67, 0.24 * s, -0.045], '#234c90');
    }
    for (const sp of spots) {
      const y = sp.uy * half, x = rootTE + sp.ux * (LEat(y) - rootTE), z = wingZ(y) - 0.004;
      const sz = sp.sz * (cVis / 0.26);
      quad([x - sz, y - sz, z], [x + sz, y - sz, z], [x + sz, y + sz, z], [x - sz, y + sz, z], '#e3a13d', true);
    }
    for (const fs of fusSpots) {
      const [x, y, sz] = fs;
      quad([x - sz, y - sz, -0.078], [x + sz, y - sz, -0.078], [x + sz, y + sz, -0.078], [x - sz, y + sz, -0.078], '#e3a13d', true);
    }
    quad([-0.60, 0, -0.04], [-0.72, 0, -0.04], [-0.76, 0, -0.34], [-0.66, 0, -0.34], '#2d5fa8');
    const ry = 0.045 * d.yaw;
    quad([-0.70, 0, -0.05], [-0.755, 0, -0.34], [-0.805, ry, -0.34], [-0.75, ry, -0.05], '#4a84cc', true);
    quad([0.53, 0, -0.035], [0.46, -0.05, -0.065], [0.30, -0.06, -0.082], [0.22, -0.04, -0.085], 'rgba(205,235,250,0.72)', true);
    quad([0.53, 0, -0.035], [0.46, 0.05, -0.065], [0.30, 0.06, -0.082], [0.22, 0.04, -0.085], 'rgba(205,235,250,0.72)', true);
    quad([0.40, -0.028, -0.092], [0.40, 0.028, -0.092], [0.33, 0.028, -0.096], [0.33, -0.028, -0.096], '#6d55c4', true);
    quad([0.49, -0.016, -0.074], [0.49, 0.016, -0.074], [0.44, 0.016, -0.082], [0.44, -0.016, -0.082], '#34454f', true);
    const ca = Math.cos(propAngle), sa = Math.sin(propAngle), px = 0.585;
    for (const sgn of [1, -1]) {
      const dy = 0.22 * ca * sgn, dz = 0.22 * sa * sgn;
      const ny = -0.018 * sa, nz = 0.018 * ca;
      quad([px, ny, nz], [px, dy + ny, dz + nz], [px, dy - ny, dz - nz], [px, -ny, -nz], '#27343d', true);
    }
    quad([0.585, 0, -0.022], [0.62, 0, 0], [0.585, 0, 0.022], [0.585, -0.022, 0], '#d99a3a', true);
    return F;
  }

  function resetSim() {
    AeroSim.reset(st);
    throttle = 0.35;
    st.throttle = throttle;
    K.pitch = K.roll = K.yaw = 0;
    note = 'Despegue asistido: ya vas a 7 m/s y 25 m de altura. Mantén el rumbo y usa el empuje.';
    hist.length = 0; simTime = 0; lastSample = 0;
    renderHud();
    drawLive();
  }
  function renderHud() {
    const alt = -st.pos[2];
    const state = st.landed ? 'En tierra' : st.stalled ? '¡Pérdida!' : 'En vuelo';
    renderMetrics('simhud', [
      ['Velocidad', f(st.speed, 1) + ' m/s'],
      ['Altitud', f(alt, 1) + ' m'],
      ['Ángulo α', f(st.alpha * 57.2958, 1) + '°'],
      ['Vel. vertical', f(-st.vel[2], 1) + ' m/s'],
      ['Empuje', f(throttle * 100, 0) + '%'],
      ['Estado', state]
    ]);
    const el = $('simnote');
    if (el && el.textContent !== note) el.textContent = note;
    const cg = val('sim_cg'), mg = val('sim_mass'), sm = 51 - cg;
    const spn = val('sim_span') / 1000, chd = val('sim_chord') / 1000, S0 = spn * chd, AR0 = spn / chd;
    const Cma = -4.5 * (0.51 - cg / 100);
    const aTrim = Math.abs(Cma) > 1e-6 ? 0.005 / (-Cma) : NaN;
    const CLt = 0.12 + 4.6 * aTrim;
    const vTrim = sm > 1 && CLt > 0.1 ? Math.sqrt(2 * (mg / 1000) * 9.81 / (1.225 * S0 * CLt)) : NaN;
    renderMetrics('simdiag', [
      ['CG actual', f(cg, 1) + '% de la CMA'],
      ['Margen estático', f(sm, 1) + '% · ' + (sm > 0 ? 'estable' : sm === 0 ? 'neutro' : 'inestable')],
      ['α de trim', Number.isFinite(aTrim) ? f(aTrim * 57.2958, 1) + '°' : '—'],
      ['Velocidad de trim', Number.isFinite(vTrim) ? f(vTrim, 1) + ' m/s' : 'sin trim estable'],
      ['Envergadura × cuerda', (spn * 1000).toFixed(0) + ' × ' + (chd * 1000).toFixed(0) + ' mm · AR ' + f(AR0, 2)]
    ]);
  }

  function draw() {
    const o = canvasCtx('sim3d');
    if (!o) return;
    const { ctx, w, h } = o;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#5b9fd4'); sky.addColorStop(1, '#d8eef8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const fwd = AeroSim.qrot(st.q, [1, 0, 0]);
    let hf = [fwd[0], fwd[1], 0]; const hn = Math.hypot(hf[0], hf[1]) || 1; hf = [hf[0] / hn, hf[1] / hn, 0];
    const azCam = Math.atan2(fwd[1], fwd[0]) + Math.PI + camAz;
    const ch = camDist * Math.cos(camEl), cv = camDist * Math.sin(camEl);
    const camPos = [st.pos[0] + Math.cos(azCam) * ch, st.pos[1] + Math.sin(azCam) * ch, st.pos[2] - cv];
    const target = [st.pos[0] + hf[0] * 0.5, st.pos[1] + hf[1] * 0.5, st.pos[2] - 0.1];
    const camFwd = norm([target[0] - camPos[0], target[1] - camPos[1], target[2] - camPos[2]]);
    const camRight = norm(cross(camFwd, [0, 0, -1]));
    const camUp = cross(camRight, camFwd);
    const focal = h * 1.05, cx = w * 0.5, cy = h * 0.52;
    const proj = p => {
      const d = [p[0] - camPos[0], p[1] - camPos[1], p[2] - camPos[2]];
      const zc = dot(d, camFwd);
      if (zc < 0.05) return null;
      return [cx + dot(d, camRight) * focal / zc, cy - dot(d, camUp) * focal / zc, zc];
    };
    let cfh = [camFwd[0], camFwd[1], 0]; const cfn = Math.hypot(cfh[0], cfh[1]) || 1; cfh = [cfh[0] / cfn, cfh[1] / cfn, 0];
    const horizonP = proj([camPos[0] + cfh[0] * 5000, camPos[1] + cfh[1] * 5000, camPos[2]]);
    const hy = horizonP ? clamp(horizonP[1], 0, h) : h * 0.45;
    const grd = ctx.createLinearGradient(0, hy, 0, h);
    grd.addColorStop(0, '#b7d3bd'); grd.addColorStop(0.25, '#8fbd99'); grd.addColorStop(1, '#4f8562');
    ctx.fillStyle = grd; ctx.fillRect(0, hy, w, h - hy);
    const haze = ctx.createLinearGradient(0, hy - 26, 0, hy + 30);
    haze.addColorStop(0, 'rgba(225,240,246,0)'); haze.addColorStop(0.5, 'rgba(225,240,246,0.55)'); haze.addColorStop(1, 'rgba(225,240,246,0)');
    ctx.fillStyle = haze; ctx.fillRect(0, hy - 26, w, 56);
    const yawCam = Math.atan2(camFwd[1], camFwd[0]);
    ctx.beginPath(); ctx.moveTo(0, hy + 1);
    for (let x = 0; x <= w; x += 10) {
      const ph = (x / w) * 6.5 + yawCam * 2.4;
      const mh = 8 + 24 * Math.abs(Math.sin(ph * 0.9 + 0.4)) + 10 * Math.abs(Math.sin(ph * 2.3 + 1.1));
      ctx.lineTo(x, hy - mh);
    }
    ctx.lineTo(w, hy + 1); ctx.closePath();
    ctx.fillStyle = 'rgba(108,142,158,0.55)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, hy + 1);
    for (let x = 0; x <= w; x += 10) {
      const ph = (x / w) * 9 + yawCam * 3.1 + 2;
      const mh = 4 + 15 * Math.abs(Math.sin(ph * 1.1 + 0.8)) + 6 * Math.abs(Math.sin(ph * 2.7));
      ctx.lineTo(x, hy - mh);
    }
    ctx.lineTo(w, hy + 1); ctx.closePath();
    ctx.fillStyle = 'rgba(77,116,102,0.6)'; ctx.fill();
    const seg3 = (A, B, col) => {
      let a = proj(A), b = proj(B);
      if (!a || !b) return;
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    };
    const poly3 = (pts, fill, stroke) => {
      const pr = pts.map(proj);
      if (pr.some(x => !x)) return;
      ctx.beginPath(); ctx.moveTo(pr[0][0], pr[0][1]);
      for (let i = 1; i < pr.length; i++) ctx.lineTo(pr[i][0], pr[i][1]);
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    };
    const cell = 60, ci = Math.floor(st.pos[0] / cell), cj = Math.floor(st.pos[1] / cell);
    for (let di = -5; di <= 5; di++) for (let dj = -5; dj <= 5; dj++) {
      const ix = ci + di, iy = cj + dj;
      const x0 = ix * cell, y0 = iy * cell;
      poly3([[x0, y0, 0], [x0 + cell, y0, 0], [x0 + cell, y0 + cell, 0], [x0, y0 + cell, 0]], (ix + iy) & 1 ? 'rgba(126,170,134,0.55)' : 'rgba(160,190,142,0.45)');
    }
    const bx = Math.round(st.pos[0] / 20) * 20, by = Math.round(st.pos[1] / 20) * 20, R = 420;
    for (let i = -20; i <= 20; i++) {
      const x = bx + i * 20, y = by + i * 20;
      const majorX = Math.round(x / 100) * 100 === x, majorY = Math.round(y / 100) * 100 === y;
      seg3([x, by - R, 0], [x, by + R, 0], majorX ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.16)');
      seg3([bx - R, y, 0], [bx + R, y, 0], majorY ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.16)');
    }
    poly3([[-300, -10, 0], [300, -10, 0], [300, 10, 0], [-300, 10, 0]], '#69767d', 'rgba(255,255,255,0.5)');
    for (let x = -296; x < 296; x += 20) poly3([[x, -0.5, 0], [x + 8, -0.5, 0], [x + 8, 0.5, 0], [x, 0.5, 0]], '#efe6bd');
    for (const s of [-1, 1]) {
      poly3([[s * 300, -9.4, 0], [s * 292, -9.4, 0], [s * 292, -2.5, 0], [s * 300, -2.5, 0]], '#f2efe2');
      poly3([[s * 300, 2.5, 0], [s * 292, 2.5, 0], [s * 292, 9.4, 0], [s * 300, 9.4, 0]], '#f2efe2');
    }
    seg3([-300, -10, 0], [300, -10, 0], 'rgba(255,255,255,0.7)');
    seg3([-300, 10, 0], [300, 10, 0], 'rgba(255,255,255,0.7)');
    const builds = [[62, 46, 18, 10, 5, '#8a5a3c'], [26, -58, 5, 5, 12, '#b55a42'], [-75, 62, 20, 12, 4, '#7a5540'], [-42, -78, 14, 9, 4, '#8a5a3c'], [115, -32, 8, 8, 7, '#b55a42']];
    for (const [cx0, cy0, bw, bd, bh, roof] of builds) {
      const x0 = cx0 - bw / 2, x1 = cx0 + bw / 2, y0 = cy0 - bd / 2, y1 = cy0 + bd / 2;
      const bf = [
        { p: [[x0, y0, 0], [x1, y0, 0], [x1, y0, -bh], [x0, y0, -bh]], c: '#d6cfc0' },
        { p: [[x1, y0, 0], [x1, y1, 0], [x1, y1, -bh], [x1, y0, -bh]], c: '#b4ac9c' },
        { p: [[x1, y1, 0], [x0, y1, 0], [x0, y1, -bh], [x1, y1, -bh]], c: '#968e7f' },
        { p: [[x0, y1, 0], [x0, y0, 0], [x0, y0, -bh], [x0, y1, -bh]], c: '#c2baa9' },
        { p: [[x0, y0, -bh], [x1, y0, -bh], [x1, y1, -bh], [x0, y1, -bh]], c: roof }
      ];
      const drawn = [];
      for (const f of bf) {
        const pr = f.p.map(proj);
        if (pr.some(q => !q)) continue;
        let dp = 0;
        for (const p of f.p) dp += dot([p[0] - camPos[0], p[1] - camPos[1], p[2] - camPos[2]], camFwd);
        drawn.push({ pr, c: f.c, d: dp / 4 });
      }
      drawn.sort((a, b) => b.d - a.d);
      for (const f of drawn) {
        ctx.beginPath(); ctx.moveTo(f.pr[0][0], f.pr[0][1]);
        for (let i = 1; i < f.pr.length; i++) ctx.lineTo(f.pr[i][0], f.pr[i][1]);
        ctx.closePath(); ctx.fillStyle = f.c; ctx.fill();
        ctx.strokeStyle = 'rgba(60,70,75,0.4)'; ctx.lineWidth = 0.8; ctx.stroke();
      }
    }
    const faces = buildFaces({ pitch: K.pitch * 0.8, roll: K.roll * 0.8, yaw: K.yaw * 0.8, spanM: val('sim_span') / 1000, chordM: val('sim_chord') / 1000 });
    const light = norm([-0.35, -0.25, -1]);
    const drawList = [];
    for (const f of faces) {
      const wp = f.p.map(p => {
        const r = AeroSim.qrot(st.q, p);
        return [st.pos[0] + r[0], st.pos[1] + r[1], st.pos[2] + r[2]];
      });
      const nrm = norm(cross([wp[1][0] - wp[0][0], wp[1][1] - wp[0][1], wp[1][2] - wp[0][2]], [wp[2][0] - wp[0][0], wp[2][1] - wp[0][1], wp[2][2] - wp[0][2]]));
      const pr = wp.map(proj);
      if (pr.some(x => !x)) continue;
      let depth = 0;
      for (const p of wp) depth += dot([p[0] - camPos[0], p[1] - camPos[1], p[2] - camPos[2]], camFwd);
      depth /= wp.length;
      drawList.push({ pr, depth, col: f.flat ? f.c : shade(f.c, 0.58 + 0.42 * Math.abs(dot(nrm, light))), flat: f.flat, base: f.c });
    }
    drawList.sort((a, b) => b.depth - a.depth);
    for (const f of drawList) {
      ctx.beginPath();
      ctx.moveTo(f.pr[0][0], f.pr[0][1]);
      for (let i = 1; i < f.pr.length; i++) ctx.lineTo(f.pr[i][0], f.pr[i][1]);
      ctx.closePath();
      ctx.fillStyle = f.col; ctx.fill();
      if (!f.flat) { ctx.strokeStyle = shade(f.base, 0.55); ctx.lineWidth = 0.7; ctx.stroke(); }
    }
    for (const L of leds) {
      const r = AeroSim.qrot(st.q, [L[0], L[1], L[2]]);
      const p = proj([st.pos[0] + r[0], st.pos[1] + r[1], st.pos[2] + r[2]]);
      if (!p) continue;
      const pulse = 0.55 + 0.45 * Math.sin(propAngle * 0.9 + L[0] * 20);
      ctx.save();
      ctx.shadowBlur = 14; ctx.shadowColor = L[3];
      ctx.fillStyle = L[3]; ctx.globalAlpha = pulse;
      ctx.beginPath(); ctx.arc(p[0], p[1], 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p[0], p[1], 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (showVectors) {
      const W = Math.max(0.05, st.weight || 0.465);
      const c0 = AeroSim.qrot(st.q, [0, 0, -0.04]);
      const originW = [st.pos[0] + c0[0], st.pos[1] + c0[1], st.pos[2] + c0[2]];
      const upW = AeroSim.qrot(st.q, [0, 0, -1]);
      const fwdW = AeroSim.qrot(st.q, [1, 0, 0]);
      const sp = Math.hypot(st.vel[0], st.vel[1], st.vel[2]) || 1;
      const dragW = [-st.vel[0] / sp, -st.vel[1] / sp, -st.vel[2] / sp];
      const arrows = [
        { dir: [0, 0, 1], mag: st.weight || W, col: '#e0524a', label: 'Peso' },
        { dir: upW, mag: st.lift || 0, col: '#22b07d', label: 'Sustentación' },
        { dir: dragW, mag: st.drag || 0, col: '#e39a2d', label: 'Resistencia' },
        { dir: fwdW, mag: st.thrustN || 0, col: '#4b8ef0', label: 'Empuje' }
      ];
      const o2 = proj(originW);
      if (o2) {
        for (const a of arrows) {
          const len = 0.95 * a.mag / W;
          const tip = [originW[0] + a.dir[0] * len, originW[1] + a.dir[1] * len, originW[2] + a.dir[2] * len];
          const t2 = proj(tip);
          if (!t2) continue;
          const dx = t2[0] - o2[0], dy = t2[1] - o2[1], dl = Math.hypot(dx, dy);
          if (dl < 1.5) continue;
          ctx.save();
          ctx.strokeStyle = a.col; ctx.fillStyle = a.col; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(o2[0], o2[1]); ctx.lineTo(t2[0], t2[1]); ctx.stroke();
          const ang = Math.atan2(dy, dx), hd = Math.min(11, 4 + dl * 0.12);
          ctx.beginPath(); ctx.moveTo(t2[0], t2[1]);
          ctx.lineTo(t2[0] - hd * Math.cos(ang - 0.42), t2[1] - hd * Math.sin(ang - 0.42));
          ctx.lineTo(t2[0] - hd * Math.cos(ang + 0.42), t2[1] - hd * Math.sin(ang + 0.42));
          ctx.closePath(); ctx.fill();
          ctx.font = 'bold 11px system-ui';
          const gf = (a.mag / 0.00981).toFixed(1);
          const txt = a.label + ' ' + gf + ' gf';
          const tw = ctx.measureText(txt).width;
          const lx = clamp(t2[0] + 8, 4, w - tw - 4), ly = clamp(t2[1] - 4, 14, h - 6);
          ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.fillRect(lx - 3, ly - 11, tw + 6, 15);
          ctx.fillStyle = a.col; ctx.fillText(txt, lx, ly);
          ctx.restore();
        }
        ctx.fillStyle = '#20323c';
        ctx.beginPath(); ctx.arc(o2[0], o2[1], 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(12,42,58,0.72)';
      ctx.fillRect(w - 186, 10, 176, 20);
      ctx.fillStyle = '#fff'; ctx.font = '11px system-ui';
      ctx.fillText('Flechas = fuerzas (escala vs. Peso)', w - 178, 24);
    }
    ctx.fillStyle = 'rgba(12,42,58,0.72)';
    ctx.fillRect(10, 10, 224, 46);
    ctx.fillStyle = '#fff'; ctx.font = '11px system-ui';
    if (dragMode === 'camera') {
      ctx.fillText('Arrastra para girar la cámara · rueda = zoom', 18, 27);
      ctx.fillText('Botón «Arrastrar: cámara» para volver a mandos', 18, 43);
    } else {
      ctx.fillText('Arrastra para mandar: ↔ alabeo · ↕ cabeceo', 18, 27);
      ctx.fillText('Botón derecho / Shift = girar cámara · rueda = zoom', 18, 43);
    }
  }

  window.addEventListener('keydown', e => {
    const codes = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'];
    if (activeTab !== 'simulador' || !codes.includes(e.code)) return;
    if (e.target && e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')) return;
    e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  const cv = $('sim3d');
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    if (e.button === 2 || e.shiftKey || dragMode === 'camera') drag = { cam: true, x: e.clientX, y: e.clientY, az: camAz, el: camEl };
    else drag = { cam: false, x: e.clientX, y: e.clientY, roll: 0, pitch: 0 };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.cam) {
      camAz = drag.az - (e.clientX - drag.x) * 0.009;
      camEl = clamp(drag.el + (e.clientY - drag.y) * 0.007, 0.04, 1.38);
    } else {
      drag.roll = clamp((e.clientX - drag.x) / 70, -1, 1);
      drag.pitch = clamp((e.clientY - drag.y) / 70, -1, 1);
    }
  });
  const endDrag = () => { drag = null; };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    camDist = clamp(camDist + e.deltaY * 0.003, 2.2, 13);
  }, { passive: false });
  $('sim_cam_mode').onclick = () => {
    dragMode = dragMode === 'camera' ? 'controls' : 'camera';
    $('sim_cam_mode').textContent = dragMode === 'camera' ? 'Arrastrar: cámara' : 'Arrastrar: mandos';
    $('sim_cam_mode').classList.toggle('selected', dragMode === 'camera');
  };
  $('sim_cam_reset').onclick = () => { camAz = 0; camEl = 0.3; camDist = 3.8; };
  $('sim_vectors').classList.add('selected');
  $('sim_vectors').onclick = () => {
    showVectors = !showVectors;
    $('sim_vectors').textContent = showVectors ? 'Vectores: ON' : 'Vectores: OFF';
    $('sim_vectors').classList.toggle('selected', showVectors);
  };
  $('sim_reset').onclick = resetSim;
  $('sim_sync').onclick = () => {
    const m = val('mass');
    if (Number.isFinite(m) && m > 0) setControl('sim_mass', clamp(m, 15, 150).toFixed(1), 'g');
    const thEl = document.getElementById('thrust');
    const th = thEl ? +thEl.value : null;
    if (th && Number.isFinite(th)) setControl('sim_thrust', clamp(th * 9.81 / 1000, 0.05, 1.2).toFixed(2), 'N');
    const spEl = document.getElementById('span_aero'), arEl = document.getElementById('area');
    if (spEl) {
      const b0 = clamp(+spEl.value, 300, 1000);
      setControl('sim_span', b0.toFixed(0), 'mm');
      if (arEl) {
        const c0 = (+arEl.value / 100) / (b0 / 1000) * 1000;
        setControl('sim_chord', clamp(c0, 80, 250).toFixed(0), 'mm');
      }
    }
    scheduleCmp();
    note = 'Masa, empuje y dimensiones sincronizados con tus medidas de AeroLab.';
  };
  function plotFrame(ctx, w, h, xmin, xmax, ymin, ymax, xlab, ylab, yfmt) {
    ctx.fillStyle = '#fbfdfe'; ctx.fillRect(0, 0, w, h);
    const L = 38, R = 10, T = 20, B = 24;
    const X = v => L + (v - xmin) / Math.max(1e-6, xmax - xmin) * (w - L - R);
    const Y = v => h - B - (v - ymin) / Math.max(1e-6, ymax - ymin) * (h - T - B);
    ctx.strokeStyle = '#e2edf0'; ctx.lineWidth = 1; ctx.font = '10px system-ui'; ctx.fillStyle = '#5a7685';
    for (let i = 0; i <= 4; i++) {
      const yy = Y(ymin + (ymax - ymin) * i / 4);
      ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(w - R, yy); ctx.stroke();
      ctx.fillText(yfmt(ymin + (ymax - ymin) * i / 4), 2, yy + 3);
    }
    for (let i = 0; i <= 4; i++) {
      const xx = X(xmin + (xmax - xmin) * i / 4);
      ctx.beginPath(); ctx.moveTo(xx, T); ctx.lineTo(xx, h - B); ctx.stroke();
      ctx.fillText((xmin + (xmax - xmin) * i / 4).toFixed(0) + 's', xx - 9, h - 8);
    }
    ctx.fillText(ylab, L + 4, 12);
    return { X, Y };
  }
  function drawLive() {
    const o = canvasCtx('simplot');
    if (!o) return;
    const { ctx, w, h } = o;
    if (hist.length < 2) {
      ctx.fillStyle = '#fbfdfe'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#5a7685'; ctx.font = '12px system-ui';
      ctx.fillText('Volando… aquí aparecerán los puntos de altitud y velocidad.', 14, h / 2);
      return;
    }
    const t0 = hist[0].t, t1 = Math.max(hist[hist.length - 1].t, t0 + 4);
    const a0 = Math.min(...hist.map(p => p.alt)), a1 = Math.max(...hist.map(p => p.alt));
    const v0 = Math.min(...hist.map(p => p.v)), v1 = Math.max(...hist.map(p => p.v));
    const aMin = Math.floor(a0 - 2), aMax = Math.ceil(a1 + 2), vMin = Math.max(0, Math.floor(v0 - 1)), vMax = Math.ceil(v1 + 1);
    const { X, Y } = plotFrame(ctx, w, h, t0, t1, aMin, aMax, 't', 'Altitud (m, azul) · Velocidad (m/s, naranja)', v => v.toFixed(0));
    const { X: X2 } = plotFrame;
    const Yv = v => h - 24 - (v - vMin) / Math.max(1e-6, vMax - vMin) * (h - 44);
    const line = (get, Yfn, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
      hist.forEach((p, i) => { const px = X(p.t), py = Yfn(get(p)); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
      ctx.stroke();
      ctx.fillStyle = col;
      hist.forEach((p, i) => { if (i % 3 === 0) { ctx.beginPath(); ctx.arc(X(p.t), Yfn(get(p)), 2, 0, Math.PI * 2); ctx.fill(); } });
    };
    line(p => p.alt, Y, '#157e83');
    line(p => p.v, Yv, '#c07a2c');
    ctx.font = '10px system-ui';
    ctx.fillStyle = '#157e83'; ctx.fillText('■ Altitud ' + aMin + '–' + aMax + ' m', w - 210, 12);
    ctx.fillStyle = '#c07a2c'; ctx.fillText('■ Velocidad ' + vMin + '–' + vMax + ' m/s', w - 108, 12);
  }
  function runComparison() {
    const massG = val('sim_mass'), thrustMax = val('sim_thrust'), spanMM = val('sim_span'), chordMM = val('sim_chord');
    const cgs = [30, 50, 58], cols = ['#1c8a6f', '#2b6cb0', '#c0492f'];
    const res = [];
    for (const cg of cgs) {
      const s2 = AeroSim.createState();
      s2.throttle = 0.35;
      const pts = [];
      let lateMax = 0, landed = false;
      for (let i = 0; i <= 1000; i++) {
        const t = i / 100;
        const inp = t >= 1.0 && t < 1.4 ? 0.35 : 0;
        if (i > 0) {
          AeroSim.step(s2, 0.01, { pitch: inp, roll: 0, yaw: 0 }, { massG, cgPct: cg, thrustMax, spanMM, chordMM });
          if (s2.landed) landed = true;
        }
        const fw = AeroSim.qrot(s2.q, [1, 0, 0]);
        const pit = Math.asin(clamp(-fw[2], -1, 1)) * 57.2958;
        if (t >= 6) lateMax = Math.max(lateMax, Math.abs(pit));
        if (i % 10 === 0) pts.push([t, pit]);
      }
      const verdict = landed || lateMax > 45 ? 'inestable / pierde el control' : lateMax > 12 ? 'oscila mucho, vuelve lento' : 'vuelve solo: estable';
      res.push({ cg, pts, col: cols[res.length], verdict, landed });
    }
    cmpRes = res;
    const noteEl = $('simcmpnote');
    noteEl.innerHTML = '<b>Resultado con tu masa y empuje:</b> ' + res.map(r =>
      `<span style="color:${r.col};font-weight:700">CG ${r.cg}%: ${r.verdict}</span>`).join(' · ') +
      '. Pulso de elevador (morro arriba) de 0.4 s en t = 1 s; el resto del tiempo sin tocar los mandos. ' +
      'Con el CG adelantado respecto al punto neutro (51% de la CMA) el avión vuelve solo; si el CG queda detrás del 51% el margen es negativo y el morro se va.';
    drawCmp();
  }
  function drawCmp() {
    const o = canvasCtx('simcmp');
    if (!o) return;
    const { ctx, w, h } = o;
    if (!cmpRes) return;
    const { X, Y } = plotFrame(ctx, w, h, 0, 10, -90, 90, 't', 'Cabeceo (°) · pulso elevador en 1–1.4 s', v => v.toFixed(0));
    ctx.strokeStyle = '#9fb4be'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(10), Y(0)); ctx.stroke(); ctx.setLineDash([]);
    cmpRes.forEach((r, idx) => {
      ctx.strokeStyle = r.col; ctx.lineWidth = 2; ctx.beginPath();
      r.pts.forEach((p, i) => { const px = X(p[0]), py = Y(clamp(p[1], -90, 90)); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
      ctx.stroke();
      ctx.fillStyle = r.col;
      r.pts.forEach((p, i) => { if (i % 2 === 0) { ctx.beginPath(); ctx.arc(X(p[0]), Y(clamp(p[1], -90, 90)), 2.1, 0, Math.PI * 2); ctx.fill(); } });
      ctx.fillText('CG ' + r.cg + '%', 46, 34 + idx * 13);
    });
  }
  resetSim();
  setTimeout(runComparison, 50);

  function loop(t) {
    requestAnimationFrame(loop);
    if (activeTab !== 'simulador') { lastT = 0; return; }
    const dt = lastT ? Math.min(0.04, (t - lastT) / 1000) : 0.016;
    lastT = t;
    let tp = 0, tr = 0, ty = 0;
    if (keys.has('KeyS') || keys.has('ArrowDown')) tp += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) tp -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) tr += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) tr -= 1;
    if (keys.has('KeyE')) ty += 1;
    if (keys.has('KeyQ')) ty -= 1;
    if (drag && !drag.cam) { tp += drag.pitch; tr += drag.roll; }
    tp = clamp(tp, -1, 1); tr = clamp(tr, -1, 1); ty = clamp(ty, -1, 1);
    const rate = 5 * dt;
    K.pitch += clamp(tp - K.pitch, -rate, rate);
    K.roll += clamp(tr - K.roll, -rate, rate);
    K.yaw += clamp(ty - K.yaw, -rate, rate);
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttle += 0.8 * dt;
    if (keys.has('ControlLeft') || keys.has('ControlRight')) throttle -= 0.9 * dt;
    throttle = clamp(throttle, 0, 1);
    st.throttle = throttle;
    propAngle += dt * (4 + throttle * 85);
    if (!st.landed) {
      AeroSim.step(st, dt, K, { massG: val('sim_mass'), cgPct: val('sim_cg'), thrustMax: val('sim_thrust'), spanMM: val('sim_span'), chordMM: val('sim_chord') });
      simTime += dt;
      if (simTime - lastSample >= 0.08) {
        lastSample = simTime;
        hist.push({ t: simTime, alt: -st.pos[2], v: st.speed, al: st.alpha * 57.2958 });
        if (hist.length > 320) hist.shift();
      }
      if (st.landed) note = 'Tomó tierra. Pulsa «Reiniciar vuelo» para despegar de nuevo.';
      else if (st.stalled) note = '¡Pérdida! Baja el morro (W) o suelta el cabeceo para recuperar velocidad.';
      else if (note.startsWith('¡Pérdida') || note.startsWith('Despegue') || note.startsWith('Tomó')) note = 'Vuelo estable: ajusta el empuje y prueba derribar suavemente.';
    }
    draw();
    frame++;
    if (frame % 4 === 0) drawLive();
    if (frame % 6 === 0) { renderHud(); if (activeTab === 'simulador' && frame % 48 === 0) drawCmp(); }
  }
  requestAnimationFrame(loop);
})();
