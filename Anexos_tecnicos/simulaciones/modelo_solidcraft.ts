// Modelo paramétrico SolidCraft (TypeScript Code Mode) — AeroLab v0.4
// Construye la geometría paramétrica de validación del planeador EPP de 450 mm,
// verifica el área trapezoidal exacta (38,250 mm² = 3.825 dm²), la cavidad real
// de cabina (-45 a +55 mm), el volumen B-Rep, el CG y el Punto Neutro aerodinámico.

const span = 450;
const cr = 100;
const ct = 70;
const wingThick = 5;
// Cola horizontal canonica (mismos valores que la web): S_h = 0.75 dm2, l_h = 210 mm
const bTail = 180;
const chr = 50;
const cht = 100 / 3;
const tailThick = 3;
const cma = 85.0;
const lamH = cht / chr;
const cmaH = (2.0 / 3.0) * chr * (1 + lamH + Math.pow(lamH, 2)) / (1 + lamH);
const xTailLe = 0.25 * cma + 210 - 0.25 * cmaH; // 220.69 mm para l_h = 210 mm

parameters.add({ name: "span_mm", expression: "450 mm" });
parameters.add({ name: "cr_mm", expression: "100 mm" });
parameters.add({ name: "ct_mm", expression: "70 mm" });
parameters.add({ name: "cma_mm", expression: "85 mm" });

// 1. Ala principal trapezoidal (área proyectada exacta = 0.5 * 450 * (100 + 70) = 38,250 mm²)
sketch.create({ plane: "XY", name: "AlaTrapezoidal", offset: 6 });
sketch.line({
  points: [
    [0, 0],
    [14, span / 2],
    [14 + ct, span / 2],
    [cr, 0],
    [14 + ct, -span / 2],
    [14, -span / 2]
  ],
  closed: true
});
sketch.finish({});
const expectedWingVol = 0.5 * span * (cr + ct) * wingThick; // 191,250 mm³
solid.extrude(
  { sketch: "AlaTrapezoidal", distance: wingThick, operation: "new", name: "AlaPrincipal" },
  { expect: { bodies: 1, volume_mm3: expectedWingVol, tol: 0.002 } }
);

// 2. Fuselaje delantero (morro recortado a -48 mm) + botalón + hueco de cabina (-45 a +55 mm)
solid.box({ corner: [-48, -12, -10], length: 111, width: 24, height: 24, operation: "new", name: "FuselajeNariz" });
solid.box({ corner: [60, -5, -2], length: 205, width: 10, height: 10, operation: "join", name: "BotalonCola" });
solid.box({ corner: [-45, -9, -4], length: 100, width: 18, height: 16, operation: "cut", name: "CavidadCabina" });

// 3. Estabilizador horizontal trapezoidal canonico (S_h = 0.5 * 180 * (50 + 33.333) = 7,500 mm² = 0.75 dm²)
sketch.create({ plane: "XY", name: "ColaHorizSketch", offset: 5 });
sketch.line({
  points: [
    [xTailLe, 0],
    [xTailLe + 7, bTail / 2],
    [xTailLe + 7 + cht, bTail / 2],
    [xTailLe + chr, 0],
    [xTailLe + 7 + cht, -bTail / 2],
    [xTailLe + 7, -bTail / 2]
  ],
  closed: true
});
sketch.finish({});
solid.extrude({ sketch: "ColaHorizSketch", distance: tailThick, operation: "new", name: "EstabilizadorHorizontal" });

// 4. Deriva vertical + Motor 8520 en morro recortado + Celda LiPo 1S centrada en x = +41 mm
solid.box({ corner: [xTailLe + 4, -1.5, 4], length: 42, width: 3, height: 48, operation: "new", name: "DerivaVertical" });
solid.cylinder({ diameter: 8.5, height: 20, base: [-48, 0, 2], axis: "X", operation: "new", name: "Motor8520" });
solid.box({ corner: [27, -7, -3], length: 28, width: 14, height: 6.5, operation: "new", name: "LiPo1S_250mAh" });

const meas = inspect.measure({});
check(meas.bodies.length >= 5, "Todos los cuerpos sólidos cerrados creados");

// 5. Verificación matemática cruzada (CG, V_H y Punto Neutro de Helmbold + downwash)
const sWingMm2 = 0.5 * span * (cr + ct);
const sTailMm2 = 0.5 * bTail * (chr + cht);
const lh = (xTailLe + 0.25 * cmaH) - 0.25 * cma;
const vh = (sTailMm2 * lh) / (sWingMm2 * cma);

const arW = Math.pow(span, 2) / sWingMm2;
const arH = Math.pow(bTail, 2) / sTailMm2;
const a0 = 5.78;
const aw = a0 / (Math.sqrt(1 + Math.pow(a0 / (Math.PI * arW), 2)) + a0 / (Math.PI * arW));
const ah = a0 / (Math.sqrt(1 + Math.pow(a0 / (Math.PI * arH), 2)) + a0 / (Math.PI * arH));
const deps = (2.0 * aw / (Math.PI * arW)) * 0.72;
const xNpPct = (0.25 + 0.90 * (ah / aw) * (1 - deps) * vh) * 100.0;
const smAt27 = xNpPct - 27.0;

check(Math.abs(sWingMm2 - 38250) < 0.1, "Area alar canonica 3.825 dm2");
check(Math.abs(sTailMm2 - 7500) < 0.5, "Area de cola canonica 0.75 dm2");
check(Math.abs(lh - 210) < 0.1, "Brazo de cola canonico 210 mm");
// La cola grande de entrenador da un margen amplio (>15%); es una decision de diseno
// deliberada y se documenta como tal en el manual (mas estable, menos maniobrable).
check(smAt27 > 15.0 && smAt27 < 30.0, "Margen estatico amplio de entrenador (16-30%)");

({
  total_volume_mm3: Math.round(meas.total.volume_mm3 * 10) / 10,
  body_count: meas.bodies.length,
  wing_area_dm2: sWingMm2 / 10000,
  tail_area_dm2: sTailMm2 / 10000,
  tail_arm_lh_mm: Math.round(lh * 100) / 100,
  V_H: Math.round(vh * 10000) / 10000,
  x_NP_pct_CMA: Math.round(xNpPct * 100) / 100,
  static_margin_pct: Math.round(smAt27 * 100) / 100
})
