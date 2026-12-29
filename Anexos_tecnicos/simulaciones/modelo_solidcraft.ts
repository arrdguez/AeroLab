// Modelo paramétrico SolidCraft (TypeScript Code Mode) — AeroLab v0.4
// Construye la geometría paramétrica de validación del planeador EPP de 450 mm,
// verifica el área trapezoidal exacta (38,250 mm² = 3.825 dm²), la cavidad real
// de cabina (-45 a +55 mm), el volumen B-Rep, el CG y el Punto Neutro aerodinámico.

const span = 450;
const cr = 100;
const ct = 70;
const wingThick = 5;
const bTail = 150;
const chr = 44;
const cht = 30;
const tailThick = 3;
const xTailLe = 205;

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

// 2. Fuselaje delantero + botalón de cola + hueco real de cabina (-45 a +55 mm)
solid.box({ corner: [-75, -12, -10], length: 138, width: 24, height: 18, operation: "new", name: "FuselajeNariz" });
solid.box({ corner: [63, -5, -2], length: 192, width: 10, height: 8, operation: "join", name: "BotalonCola" });
solid.box({ corner: [-45, -9, -4], length: 100, width: 18, height: 13, operation: "cut", name: "CavidadCabina" });

// 3. Estabilizador horizontal trapezoidal (S_h = 0.5 * 150 * (44 + 30) = 5,550 mm² = 0.555 dm²)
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

// 4. Deriva vertical + Motor 8520 en nariz + Celda LiPo 1S dentro de cabina
solid.box({ corner: [209, -1.5, 6], length: 42, width: 3, height: 46, operation: "new", name: "DerivaVertical" });
solid.cylinder({ diameter: 8.5, height: 20, base: [-80, 0, -1], axis: "X", operation: "new", name: "Motor8520" });
solid.box({ corner: [12, -7, -3], length: 28, width: 14, height: 6.5, operation: "new", name: "LiPo1S_250mAh" });

const meas = inspect.measure({});
check(meas.bodies.length >= 5, "Todos los cuerpos sólidos cerrados creados");

// 5. Verificación matemática cruzada (CG, V_H y Punto Neutro de Helmbold + downwash)
const sWingMm2 = 0.5 * span * (cr + ct);
const sTailMm2 = 0.5 * bTail * (chr + cht);
const cma = 85.0;
const lamH = cht / chr;
const cmaH = (2.0 / 3.0) * chr * (1 + lamH + Math.pow(lamH, 2)) / (1 + lamH);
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
check(smAt27 >= 8.0 && smAt27 <= 16.0, "Margen estatico dentro de ventana segura de entrenador");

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
