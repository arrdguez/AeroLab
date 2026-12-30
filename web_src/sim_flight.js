(function (root) {
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const qmul = (a, b) => ({
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w
  });
  const qconj = q => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
  const qnorm = q => {
    const n = Math.hypot(q.w, q.x, q.y, q.z) || 1;
    return { w: q.w / n, x: q.x / n, y: q.y / n, z: q.z / n };
  };
  const qrot = (q, v) => {
    const p = qmul(qmul(q, { w: 0, x: v[0], y: v[1], z: v[2] }), qconj(q));
    return [p.x, p.y, p.z];
  };
  const fromEuler = (pitch, yaw, roll) => {
    const qy = { w: Math.cos(yaw / 2), x: 0, y: 0, z: Math.sin(yaw / 2) };
    const qp = { w: Math.cos(pitch / 2), x: 0, y: Math.sin(pitch / 2), z: 0 };
    const qr = { w: Math.cos(roll / 2), x: Math.sin(roll / 2), y: 0, z: 0 };
    return qnorm(qmul(qmul(qy, qp), qr));
  };
  const GEO = { b: 0.6, c: 0.14, S: 0.084, AR: 0.6 * 0.6 / 0.084, rho: 1.225, g: 9.81 };

  function createState() {
    const st = {};
    reset(st);
    return st;
  }
  function reset(st) {
    st.pos = [0, 0, -25];
    st.q = fromEuler(2 * Math.PI / 180, 0, 0);
    st.vel = qrot(st.q, [7, 0, 0]);
    st.rates = [0, 0, 0];
    st.alpha = 0;
    st.beta = 0;
    st.stalled = false;
    st.landed = false;
    st.speed = 7;
    st.throttle = 0;
    st.lift = 0; st.drag = 0; st.thrustN = 0; st.weight = 0.047 * GEO.g;
    return st;
  }
  function step(st, dt, ctrl, p) {
    if (st.landed) return st;
    dt = Math.min(dt, 0.04);
    const n = 2, h = dt / n;
    const m = clamp(p.massG, 10, 200) / 1000;
    const Tmax = clamp(p.thrustMax, 0.02, 2);
    const cg = clamp(p.cgPct, 15, 65) / 100;
    const b = clamp(p.spanMM ?? 600, 250, 1400) / 1000;
    const c = clamp(p.chordMM ?? 140, 60, 350) / 1000;
    const S = b * c, AR = b / c;
    const de = clamp(ctrl.pitch, -1, 1), da = clamp(ctrl.roll, -1, 1), dr = clamp(ctrl.yaw, -1, 1);
    const Ix = 0.0028 * (m / 0.047) * (b / 0.6) * (b / 0.6);
    const Iy = 0.0030 * (m / 0.047) * (0.5 + 0.5 * c / 0.14);
    const Iz = 0.0045 * (m / 0.047) * (b / 0.6) * (b / 0.6);
    for (let k = 0; k < n; k++) {
      const qc = qconj(st.q);
      const vb = qrot(qc, st.vel);
      const u = vb[0], v = vb[1], w = vb[2];
      const V = Math.max(0.5, Math.hypot(u, v, w));
      const al = Math.atan2(w, Math.max(0.2, u));
      const be = Math.atan2(v, Math.sqrt(u * u + w * w));
      const stallA = 0.26, CLmax = 1.2;
      let CL;
      if (Math.abs(al) <= stallA) CL = 0.12 + 4.6 * al;
      else {
        const s = Math.sign(al);
        const drop = 1 - 0.85 * clamp((Math.abs(al) - stallA) / 0.45, 0, 1);
        CL = s * CLmax * drop;
      }
      const CD = 0.032 + CL * CL / (Math.PI * 0.8 * AR) + 0.02 * (da * da + dr * dr);
      const qbar = 0.5 * GEO.rho * V * V;
      const T = Tmax * clamp(st.throttle, 0, 1);
      st.lift = qbar * S * CL;
      st.drag = qbar * S * CD;
      st.thrustN = T;
      st.weight = m * GEO.g;
      const F = [T, 0, 0];
      F[2] -= qbar * S * CL;
      F[1] += qbar * S * (-1.1 * be + 0.35 * dr);
      const dscale = -qbar * S * CD / V;
      F[0] += dscale * u; F[1] += dscale * v; F[2] += dscale * w;
      const gb = qrot(qc, [0, 0, GEO.g]);
      F[0] += m * gb[0]; F[1] += m * gb[1]; F[2] += m * gb[2];
      const aw = qrot(st.q, [F[0] / m, F[1] / m, F[2] / m]);
      st.vel[0] += aw[0] * h; st.vel[1] += aw[1] * h; st.vel[2] += aw[2] * h;
      st.pos[0] += st.vel[0] * h; st.pos[1] += st.vel[1] * h; st.pos[2] += st.vel[2] * h;
      const Vd = Math.max(V, 1);
      const L = qbar * S * b * (-0.06 * be + 0.045 * da - 0.38 * st.rates[0] * b / (2 * Vd));
      const M = qbar * S * c * (0.005 - 4.5 * (0.51 - cg) * al + 0.035 * de - 9.0 * st.rates[1] * c / (2 * Vd));
      const N = qbar * S * b * (0.06 * be + 0.012 * dr - 0.5 * st.rates[2] * b / (2 * Vd));
      st.rates[0] = clamp(st.rates[0] + (L / Ix) * h, -12, 12);
      st.rates[1] = clamp(st.rates[1] + (M / Iy) * h, -12, 12);
      st.rates[2] = clamp(st.rates[2] + (N / Iz) * h, -12, 12);
      const wq = { w: 0, x: st.rates[0], y: st.rates[1], z: st.rates[2] };
      const dq = qmul(st.q, wq);
      st.q = qnorm({ w: st.q.w + 0.5 * h * dq.w, x: st.q.x + 0.5 * h * dq.x, y: st.q.y + 0.5 * h * dq.y, z: st.q.z + 0.5 * h * dq.z });
      st.alpha = al; st.beta = be; st.speed = Math.hypot(st.vel[0], st.vel[1], st.vel[2]);
      st.stalled = Math.abs(al) > stallA;
      if (st.pos[2] > -0.08) {
        st.pos[2] = -0.08;
        st.vel = [0, 0, 0];
        st.rates = [0, 0, 0];
        st.landed = true;
        st.speed = 0;
      }
    }
    return st;
  }
  const api = { createState, reset, step, fromEuler, qrot, qmul, qconj, GEO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AeroSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
