"""Modelo paramétrico 3D FreeCAD de AeroLab v0.4 vinculado a datos_referencia.json.

Construye el planeador B-Rep (ala trapezoidal con diedro, fuselaje con cavidad
real de cabina para batería, estabilizador horizontal/elevador, deriva/timón y
componentes embarcados), llena una hoja Spreadsheet nativa y calcula:
  - Área proyectada, CMA exacta y volumen B-Rep
  - Centro de Gravedad por masas reales (47.4 g DIY y 44.0 g Comercial 1S)
  - Coeficiente de volumen de cola V_H = (S_h * l_h) / (S * CMA)
  - Punto Neutro aerodinámico (fórmula de Helmbold + downwash) y Margen Estático
  - Verificación cinemática sin bloqueo (binding) del varillaje servo-horn
"""

import json
import math
from pathlib import Path
import FreeCAD
import Part
from FreeCAD import Vector

try:
    doc
except NameError:
    doc = FreeCAD.newDocument("AeroLab_Planeador")

try:
    SIM_DIR = Path(work_dir)
except NameError:
    SIM_DIR = Path(__file__).resolve().parent
ROOT = SIM_DIR.parents[1]
REF_PATH = ROOT / "Anexos_tecnicos" / "codigo" / "datos_referencia.json"
ref = json.loads(REF_PATH.read_text(encoding="utf-8"))

av = ref["avion_ejemplo"]
b = float(av["envergadura_mm"])  # 450.0 mm
cr = float(av["cuerda_raiz_mm"])  # 100.0 mm
ct = float(av["cuerda_punta_mm"])  # 70.0 mm
cma = float(av["cma_mm"])  # 85.0 mm
s_dm2 = float(av["area_dm2"])  # 3.825 dm2
s_mm2 = s_dm2 * 10000.0  # 38250 mm2

# Cola horizontal canónica (mismos valores que la web): S_h = 0.75 dm2, l_h = 210 mm.
# Se elige b_h=180, c_hr=50, c_ht=33.333 => S_h=7500 mm2 y l_h exacto de 210 mm.
b_h = 180.0
c_hr = 50.0
c_ht = 100.0 / 3.0
s_h_mm2 = 0.5 * b_h * (c_hr + c_ht)  # 7500 mm2 = 0.75 dm2
s_h_dm2 = s_h_mm2 / 10000.0
lam_h = c_ht / c_hr
cma_h = (2.0 / 3.0) * c_hr * (1 + lam_h + lam_h**2) / (1 + lam_h)
lh_target = 210.0
x_ac_w = 0.25 * cma
x_h_le = x_ac_w + lh_target - 0.25 * cma_h
l_h = lh_target

# 1. Hoja Spreadsheet nativa vinculada en el documento FreeCAD
sheet = doc.addObject("Spreadsheet::Sheet", "Parametros_AeroLab")
params_rows = [
    ("Envergadura_mm", b),
    ("Cuerda_raiz_mm", cr),
    ("Cuerda_punta_mm", ct),
    ("CMA_mm", cma),
    ("Area_alar_dm2", s_dm2),
    ("Masa_total_DIY_g", float(av["masa_etapa_1c_g"])),
    ("Area_cola_Sh_dm2", round(s_h_dm2, 4)),
    ("Brazo_cola_lh_mm", round(l_h, 2)),
    ("Envergadura_cola_bh_mm", b_h),
    ("Cuerda_raiz_cola_mm", c_hr),
    ("Cuerda_punta_cola_mm", round(c_ht, 3)),
    ("Borde_ataque_cola_x_mm", round(x_h_le, 2)),
]
for idx, (k, v) in enumerate(params_rows, start=1):
    sheet.set(f"A{idx}", k)
    sheet.set(f"B{idx}", str(v))


def airfoil_wire(
    x_le: float, y_pos: float, z_le: float, chord: float, thick: float
) -> Part.Wire:
    """Perfil EPP arqueado cerrado en el plano XZ ubicado en y = y_pos."""
    pts = [
        Vector(x_le, y_pos, z_le),
        Vector(x_le + 0.22 * chord, y_pos, z_le + 0.75 * thick),
        Vector(x_le + 0.55 * chord, y_pos, z_le + 0.55 * thick),
        Vector(x_le + chord, y_pos, z_le + 0.12 * thick),
        Vector(x_le + chord, y_pos, z_le - 0.12 * thick),
        Vector(x_le + 0.45 * chord, y_pos, z_le - 0.22 * thick),
        Vector(x_le, y_pos, z_le),
    ]
    return Part.makePolygon(pts)


# 2. Ala principal trapezoidal con diedro de 5° (dos semialas lofteadas y unidas)
dihedral_rad = math.radians(5.0)
half_b = b / 2.0
z_tip = half_b * math.tan(dihedral_rad)
x_tip_le = 14.0  # ligera flecha en borde de ataque

w_root = airfoil_wire(-4.0, 0.0, 6.0, cr, 6.5)
w_rtip = airfoil_wire(x_tip_le, half_b, 6.0 + z_tip, ct, 4.8)
w_ltip = airfoil_wire(x_tip_le, -half_b, 6.0 + z_tip, ct, 4.8)

right_wing = Part.makeLoft([w_root, w_rtip], True, False)
left_wing = Part.makeLoft([w_ltip, w_root], True, False)
wing_solid = right_wing.fuse(left_wing)

# 3. Fuselaje con cavidad real de cabina (-45 mm a +55 mm).
# Morro recortado a x = -48 mm para acercar el motor ~22 mm (solución sin plomo).
nose_trim = 27.0
fuse_nose = Part.makeBox(
    138.0 - nose_trim, 24.0, 24.0, Vector(-75.0 + nose_trim, -12.0, -10.0)
)
tail_boom = Part.makeBox(205.0, 10.0, 10.0, Vector(60.0, -5.0, -2.0))
fuse_outer = fuse_nose.fuse(tail_boom)
cabin_cavity = Part.makeBox(100.0, 18.0, 16.0, Vector(-45.0, -9.0, -4.0))
fuselage_solid = fuse_outer.cut(cabin_cavity)

# 4. Estabilizador horizontal + deriva vertical
ht_root = Part.makePolygon(
    [
        Vector(x_h_le, 0.0, 3.0),
        Vector(x_h_le + c_hr, 0.0, 3.0),
        Vector(x_h_le + c_hr, 0.0, 6.0),
        Vector(x_h_le, 0.0, 6.0),
        Vector(x_h_le, 0.0, 3.0),
    ]
)
ht_rtip = Part.makePolygon(
    [
        Vector(x_h_le + 7.0, b_h / 2.0, 3.0),
        Vector(x_h_le + 7.0 + c_ht, b_h / 2.0, 3.0),
        Vector(x_h_le + 7.0 + c_ht, b_h / 2.0, 6.0),
        Vector(x_h_le + 7.0, b_h / 2.0, 6.0),
        Vector(x_h_le + 7.0, b_h / 2.0, 3.0),
    ]
)
ht_ltip = Part.makePolygon(
    [
        Vector(x_h_le + 7.0, -b_h / 2.0, 3.0),
        Vector(x_h_le + 7.0 + c_ht, -b_h / 2.0, 3.0),
        Vector(x_h_le + 7.0 + c_ht, -b_h / 2.0, 6.0),
        Vector(x_h_le + 7.0, -b_h / 2.0, 6.0),
        Vector(x_h_le + 7.0, -b_h / 2.0, 3.0),
    ]
)
htail_solid = Part.makeLoft([ht_root, ht_rtip], True, False).fuse(
    Part.makeLoft([ht_ltip, ht_root], True, False)
)
vfin_solid = Part.makeBox(42.0, 3.0, 48.0, Vector(x_h_le + 4.0, -1.5, 4.0))

# 5. Módulos electrónicos representativos dentro del fuselaje
motor_cyl = Part.makeCylinder(
    4.25, 20.0, Vector(-48.0, 0.0, 2.0), Vector(1.0, 0.0, 0.0)
)
lipo_box = Part.makeBox(
    28.0, 14.0, 6.5, Vector(27.0, -7.0, -3.0)
)  # centrada en x=41 mm (borde trasero x=55)

airframe = (
    wing_solid.fuse(fuselage_solid)
    .fuse(htail_solid)
    .fuse(vfin_solid)
    .fuse(motor_cyl)
    .fuse(lipo_box)
)

feat = doc.addObject("Part::Feature", "AeroLab_Planeador_450mm")
feat.Shape = airframe
doc.recompute()


# 6. Auditoría de Masas, CG, Punto Neutro exacto y Varillaje
def solid_cm_x(shape):
    solids = shape.Solids
    if solids:
        vol = sum(s.Volume for s in solids)
        return sum(s.Volume * s.CenterOfMass.x for s in solids) / vol
    return shape.CenterOfMass.x


motor_cx = solid_cm_x(motor_cyl)
lipo_cx = solid_cm_x(lipo_box)
airframe_foam_cx = solid_cm_x(
    wing_solid.fuse(fuselage_solid).fuse(htail_solid).fuse(vfin_solid)
)

# Masas acopladas: motor y LiPo toman su centroide real del B-Rep;
# servos y varillaje se colocan detrás del centro del ala (x = 45 mm) para cerrar el CG
# sin plomo. La "Estructura" (20 g) es el bloque canónico de espuma+pegamento+larguero
# tal como lo define la web (x = 27 mm), no el centroide volumétrico del B-Rep.
parts_diy = [
    ("Estructura", 20.0, 27.0),
    ("Motor_8520_helice", 6.0, motor_cx),
    ("ESP32C3_RX", 2.0, 20.0),
    ("BuckBoost_3V3", 1.5, 20.0),
    ("Servos_x2", 3.4, 45.0),
    ("MOSFET_Cbulk", 2.0, 0.0),
    ("LiPo_1S_250mAh", 7.0, lipo_cx),
    ("Switch_cables", 1.5, 10.0),
    ("Varillaje_soporte", 4.0, 45.0),
]
m_total = sum(p[1] for p in parts_diy)
mom_total = sum(p[1] * p[2] for p in parts_diy)
x_cg_final = mom_total / m_total
target_cg_mm = 0.27 * cma  # 22.95 mm

# Derivación clásica del Punto Neutro (Helmbold + downwash)
ar_w = (b**2) / s_mm2  # 5.294
ar_h = (b_h**2) / s_h_mm2  # 4.054
a0 = 5.78  # pendiente 2D perfil delgado arqueado (rad^-1)
a_w = a0 / (math.sqrt(1.0 + (a0 / (math.pi * ar_w)) ** 2) + a0 / (math.pi * ar_w))
a_h = a0 / (math.sqrt(1.0 + (a0 / (math.pi * ar_h)) ** 2) + a0 / (math.pi * ar_h))
deps_dalpha = (
    (2.0 * a_w) / (math.pi * ar_w) * 0.72
)  # gradiente de downwash en la cola (~0.36)
eta_h = 0.90  # factor de presión dinámica en cola
v_h = (s_h_mm2 * l_h) / (s_mm2 * cma)  # coeficiente de volumen de cola horizontal
k_np = eta_h * (a_h / a_w) * (1.0 - deps_dalpha)
x_np_frac = 0.25 + k_np * v_h
x_np_mm = x_np_frac * cma
static_margin_pct = (x_np_frac - 0.27) * 100.0

# Verificación trigonométrica exacta de varillaje (4 barras servo-varilla-horn)
r_servo = 6.0
r_horn = 13.0
theta_max_40 = 40.0 * 0.40  # ±16° en servo (modo Entrenador ±40%)
theta_max_75 = 40.0 * 0.75  # ±30° en servo (modo Normal ±75%)
sin_arg_75 = (r_servo / r_horn) * math.sin(math.radians(theta_max_75))
binding_free = abs(sin_arg_75) < 0.85  # bloqueo ocurriría si |sin_arg| >= 1.0
delta_exact_40 = math.degrees(
    math.asin((r_servo / r_horn) * math.sin(math.radians(theta_max_40)))
)
delta_small_40 = (r_servo / r_horn) * theta_max_40
delta_exact_75 = math.degrees(
    math.asin((r_servo / r_horn) * math.sin(math.radians(theta_max_75)))
)
delta_small_75 = (r_servo / r_horn) * theta_max_75

metrics = {
    "brep_volume_mm3": round(airframe.Volume, 1),
    "brep_area_mm2": round(airframe.Area, 1),
    "wing_ar": round(ar_w, 3),
    "tail_ar": round(ar_h, 3),
    "tail_area_dm2": round(s_h_dm2, 3),
    "tail_arm_lh_mm": round(l_h, 2),
    "V_H": round(v_h, 4),
    "a_w_per_rad": round(a_w, 3),
    "a_h_per_rad": round(a_h, 3),
    "deps_dalpha": round(deps_dalpha, 3),
    "k_np_factor": round(k_np, 4),
    "x_NP_pct_CMA": round(x_np_frac * 100.0, 2),
    "x_NP_mm": round(x_np_mm, 2),
    "target_CG_pct_CMA": 27.0,
    "static_margin_at_27pct": round(static_margin_pct, 2),
    "mass_DIY_g": round(m_total, 2),
    "cg_mm": round(x_cg_final, 2),
    "cg_pct_CMA": round((x_cg_final / cma) * 100.0, 2),
    "static_margin_at_cg_pct": round(
        (x_np_frac * 100.0) - (x_cg_final / cma) * 100.0, 2
    ),
    "airframe_foam_brep_cx_mm": round(airframe_foam_cx, 2),
    "motor_cx_mm": round(motor_cx, 2),
    "lipo_cx_mm": round(lipo_cx, 2),
    "servo_and_linkage_cx_mm": 45.0,
    "nose_trim_mm": round(nose_trim, 1),
    "linkage": {
        "r_servo_mm": r_servo,
        "r_horn_mm": r_horn,
        "binding_free": binding_free,
        "trainer_40pct_exact_deg": round(delta_exact_40, 2),
        "trainer_40pct_small_angle_deg": round(delta_small_40, 2),
        "normal_75pct_exact_deg": round(delta_exact_75, 2),
        "normal_75pct_small_angle_deg": round(delta_small_75, 2),
    },
}
(SIM_DIR / "freecad_metricas.json").write_text(
    json.dumps(metrics, indent=2), encoding="utf-8"
)

# 7. Guardar artefactos reproducibles (FCStd + STEP + STL)
doc.saveAs(str(SIM_DIR / "AeroLab_Planeador_v04.FCStd"))
airframe.exportStep(str(SIM_DIR / "AeroLab_Planeador_v04.step"))
airframe.exportStl(str(SIM_DIR / "AeroLab_Planeador_v04.stl"))
result = airframe
