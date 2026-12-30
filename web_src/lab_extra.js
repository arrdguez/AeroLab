(() => {
  const P = {}, W = {};
  P.d = makeControl('propctrl', 'prop_d', 'Diámetro de hélice D', 40, 100, 1, 65, 'mm', updateProp);
  P.pitch = makeControl('propctrl', 'prop_pitch', 'Paso de hélice P', 15, 60, 1, 30, 'mm', updateProp);
  P.blades = makeControl('propctrl', 'prop_blades', 'Número de palas', 2, 3, 1, 2, 'palas', updateProp);
  P.gas = makeControl('propctrl', 'prop_gas', 'Acelerador', 0, 100, 5, 100, '%', updateProp);
  P.mass = makeControl('propctrl', 'prop_mass', 'Masa total del avión', 20, 150, 0.5, 47.4, 'g', updateProp);
  function updateProp() {
    const D = P.d.value, pitch = P.pitch.value, blades = P.blades.value, gas = P.gas.value, mass = P.mass.value;
    const thr = gas / 100, Dr = D / 65, Pr = pitch / 30, Br = blades / 2;
    const rpm = 17500 * Math.pow(65 / D, 1.1) * Math.pow(30 / pitch, 0.12) * (0.15 + 0.85 * thr);
    const gf = 25 * Math.pow(thr, 1.7) * Math.pow(Dr, 2.2) * Math.pow(Pr, 0.65) * Math.pow(Br, 0.45);
    const amps = 0.12 + 1.88 * Math.pow(thr, 2) * Math.pow(Dr, 2.6) * Math.pow(Pr, 0.8) * Math.pow(Br, 0.6);
    const tw = gf / mass;
    const req = 6.5 * mass / 47.4;
    const pitchSpeed = (pitch / 1000) * (rpm / 60) * 3.6;
    renderMetrics('propmetrics', [
      ['RPM estimadas', Math.round(rpm).toLocaleString('es-MX')],
      ['Empuje estático', f(gf, 1) + ' gf (' + f(gf * 0.00981, 3) + ' N)'],
      ['Relación T/W', f(tw, 2) + ' · ' + (tw >= 0.5 && tw <= 0.8 ? 'zona entrenador' : tw < 0.5 ? 'escaso' : 'sobra empuje')],
      ['Requerido en nivel', f(req, 1) + ' gf aprox.'],
      ['Corriente estimada', f(amps, 2) + ' A'],
      ['Potencia eléctrica', f(3.7 * amps, 1) + ' W'],
      ['Velocidad de paso', f(pitchSpeed, 0) + ' km/h']
    ]);
    let msg;
    if (amps > 2.3) msg = 'Corriente demasiado alta para el 8520 (≈2 A máx): reduce el diámetro D antes que el paso, o baja el gas.';
    else if (tw < 0.5) msg = 'T/W menor a 0.50: costará ascender; prueba un diámetro algo mayor (si la corriente lo permite) o baja masa.';
    else if (tw > 0.9) msg = 'T/W mayor a 0.90: sobra empuje para un entrenador; añade peso, reduce gas máximo o usa hélice menor.';
    else msg = 'T/W en la zona recomendada 0.50–0.80. Confirma el empuje real en báscula: el modelo es orientativo.';
    $('propnote').innerHTML = '<b>Lectura:</b> ' + msg + '<br><b>Compensar peso:</b> cada gramo que añades al motor en la nariz se compensa moviendo la batería hacia atrás (momento = masa × distancia); usa la tabla de Peso y CG y el simulador 3D.';
  }

  W.d = makeControl('wirectrl', 'wire_d', 'Diámetro del alambre de acero', 0.5, 2, 0.1, 1.5, 'mm', updateWire);
  W.L = makeControl('wirectrl', 'wire_L', 'Largo de cada varilla', 30, 400, 10, 80, 'mm', updateWire);
  W.n = makeControl('wirectrl', 'wire_n', 'Cantidad de varillas', 1, 4, 1, 2, 'pzs', updateWire);
  W.T = makeControl('wirectrl', 'wire_T', 'Par transmitido (servo)', 0.1, 3, 0.1, 0.3, 'kg·cm', updateWire);
  function updateWire() {
    const d = W.d.value, L = W.L.value, n = W.n.value, Tkg = W.T.value;
    const per = Math.PI / 4 * d * d * L * 0.00785;
    const total = per * n;
    const Tnm = Tkg * 0.0980665, dm = d / 1000, J = Math.PI * Math.pow(dm, 4) / 32, G = 79e9;
    const twist = Tnm * (L / 1000) / (G * J) * 180 / Math.PI;
    const stiff = G * J / (L / 1000);
    renderMetrics('wiremetrics', [
      ['Peso por varilla', f(per, 2) + ' g'],
      ['Peso total (' + n + ')', f(total, 2) + ' g'],
      ['Momento polar J', J.toExponential(2) + ' m⁴'],
      ['Rigidez torsional GJ/L', f(stiff, 3) + ' N·m/rad'],
      ['Torsión con ' + Tkg + ' kg·cm', f(twist, 1) + '°']
    ]);
    let msg;
    if (twist > 5) msg = 'Demasiada torsión (>5°): el alerón se moverá tarde y con juego. Acorta la varilla, sube el diámetro (d⁴ pesa mucho) o usa dos servos, uno por alerón.';
    else if (twist > 2) msg = 'Torsión aceptable (2–5°), pero revisa que no roce ni tenga juego en las bisagras.';
    else msg = 'Varilla rígida a torsión (<2°): adecuada para mover el alerón con precisión.';
    $('wirenote').innerHTML = '<b>Lectura:</b> ' + msg + '<br><b>Pesos útiles (acero 7.85 g/cm³):</b> 0.8 mm = 3.95 g/m · 1.0 mm = 6.17 g/m · 1.2 mm = 8.88 g/m · 1.5 mm = 13.87 g/m · 2.0 mm = 24.66 g/m. Anota cada pieza en la tabla de Peso y CG.';
  }
  updateProp();
  updateWire();
})();
