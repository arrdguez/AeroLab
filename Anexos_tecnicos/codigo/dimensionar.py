"""Calculadora de dimensionamiento preliminar AeroLab v0.4.

Unificada con AeroLab_Manual_v04.pdf, AeroLab_Web_v04.html y Compras_y_balance.xlsx.
"""
import argparse
import math

G = 9.81


def calcular_geometria_trapezoidal(b_mm: float, cr_mm: float, ct_mm: float) -> tuple[float, float]:
    """Devuelve (area_dm2, cma_mm) para un ala trapezoidal."""
    area_dm2 = 0.5 * b_mm * (cr_mm + ct_mm) / 10000.0
    lam = ct_mm / cr_mm
    cma_mm = (2.0 / 3.0) * cr_mm * (1.0 + lam + lam * lam) / (1.0 + lam)
    return area_dm2, cma_mm


def dimensionar(
    masa: float = 47.4,
    envergadura: float = 450.0,
    area: float = 3.825,
    clmax: float = 0.90,
    cd0: float = 0.045,
    oswald_e: float = 0.75,
    rho: float = 1.20,
    motor: float = 2.00,
    servos: float = 2.0,
    servo_pico: float = 0.25,
    logic_pico: float = 0.50,
    vbat: float = 3.30,
    voc: float = 3.70,
    eta: float = 0.85,
    extra: float = 0.01,
    mah: float = 250.0,
    media: float = 1.40,
    fraccion: float = 0.80,
    margen: float = 1.25,
    resistencia: float = 0.10,
) -> dict[str, float]:
    w = (masa / 1000.0) * G
    s_m2 = area * 0.01
    b_m = envergadura / 1000.0
    ar = (b_m * b_m) / s_m2
    k_ind = 1.0 / (math.pi * oswald_e * ar)
    vs = math.sqrt(2.0 * w / (rho * s_m2 * clmax))
    cl_opt = math.sqrt(cd0 / k_ind)
    ld_max = 1.0 / (2.0 * math.sqrt(cd0 * k_ind))
    v_opt = math.sqrt(2.0 * w / (rho * s_m2 * min(cl_opt, clmax)))
    vz_min = v_opt / ld_max
    empuje_nivelado_gf = (masa / ld_max)

    i_logic_in = 3.3 * logic_pico / (vbat * eta)
    i_pico = motor + servos * servo_pico + i_logic_in + extra
    i_diseno = i_pico * margen
    c_min = i_diseno / (mah / 1000.0)
    autonomia_min = 60.0 * (mah / 1000.0) * fraccion / media
    caida_v = i_pico * resistencia

    return {
        "peso_n": w,
        "carga_alar_g_dm2": masa / area,
        "alargamiento_ar": ar,
        "empuje_min_entrenador_gf": masa * 0.5,
        "empuje_max_entrenador_gf": masa * 0.8,
        "empuje_vuelo_nivelado_gf": empuje_nivelado_gf,
        "vs_m_s": vs,
        "ld_max": ld_max,
        "v_planeo_opt_m_s": v_opt,
        "tasa_descenso_m_s": vz_min,
        "i_pico_a": i_pico,
        "i_diseno_a": i_diseno,
        "c_min": c_min,
        "autonomia_min": autonomia_min,
        "caida_v": caida_v,
        "v_bajo_carga": voc - caida_v,
    }


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    defaults = [
        ("masa", 47.4), ("envergadura", 450.0), ("area", 3.825), ("clmax", 0.90),
        ("cd0", 0.045), ("oswald-e", 0.75), ("rho", 1.20), ("motor", 2.00),
        ("servos", 2.0), ("servo-pico", 0.25), ("logic-pico", 0.50), ("vbat", 3.30),
        ("voc", 3.70), ("eta", 0.85), ("extra", 0.01), ("mah", 250.0),
        ("media", 1.40), ("fraccion", 0.80), ("margen", 1.25), ("resistencia", 0.10),
    ]
    for name, val in defaults:
        p.add_argument("--" + name, type=float, default=val)
    p.add_argument("--cuerda-raiz", type=float, default=None, help="Opcional: calcula área y CMA trapezoidal (mm)")
    p.add_argument("--cuerda-punta", type=float, default=None, help="Opcional: cuerda de punta trapezoidal (mm)")
    a = p.parse_args()

    area = a.area
    cma_txt = ""
    if a.cuerda_raiz is not None and a.cuerda_punta is not None:
        if min(a.cuerda_raiz, a.cuerda_punta, a.envergadura) <= 0:
            p.error("Geometría trapezoidal fuera del dominio físico")
        area, cma = calcular_geometria_trapezoidal(a.envergadura, a.cuerda_raiz, a.cuerda_punta)
        cma_txt = f" (ala trapezoidal: área={area:.3f} dm2, CMA={cma:.1f} mm)"

    if (
        min(a.masa, a.envergadura, area, a.clmax, a.cd0, a.oswald_e, a.rho, a.vbat, a.voc, a.eta, a.mah, a.media, a.fraccion, a.margen) <= 0
        or max(a.eta, a.fraccion) > 1.0
        or min(a.motor, a.servos, a.servo_pico, a.logic_pico, a.extra, a.resistencia) < 0
        or a.margen < 1.0
    ):
        p.error("Entradas fuera del dominio físico")

    r = dimensionar(
        masa=a.masa, envergadura=a.envergadura, area=area, clmax=a.clmax,
        cd0=a.cd0, oswald_e=a.oswald_e, rho=a.rho, motor=a.motor,
        servos=a.servos, servo_pico=a.servo_pico, logic_pico=a.logic_pico,
        vbat=a.vbat, voc=a.voc, eta=a.eta, extra=a.extra, mah=a.mah,
        media=a.media, fraccion=a.fraccion, margen=a.margen, resistencia=a.resistencia,
    )
    print(f"Peso: {r['peso_n']:.3f} N; carga alar: {r['carga_alar_g_dm2']:.2f} g/dm2{cma_txt}")
    print(f"Empuje orientativo entrenador (T/W 0.5-0.8): {r['empuje_min_entrenador_gf']:.2f}-{r['empuje_max_entrenador_gf']:.2f} gf (sostener nivelado: ~{r['empuje_vuelo_nivelado_gf']:.1f} gf)")
    print(f"Velocidad de perdida (CLmax={a.clmax:.2f}, rho={a.rho:.3f}): {r['vs_m_s']:.2f} m/s ({r['vs_m_s']*3.6:.1f} km/h)")
    print(f"Planeo estimado (AR={r['alargamiento_ar']:.2f}): L/D max ~{r['ld_max']:.1f} a {r['v_planeo_opt_m_s']:.2f} m/s (descenso ~{r['tasa_descenso_m_s']:.2f} m/s)")
    print(f"Pico estimado bateria: {r['i_pico_a']:.3f} A; con margen (x{a.margen:.2f}): {r['i_diseno_a']:.3f} A")
    print(f"C minimo de diseno: {r['c_min']:.2f} C")
    print(f"Autonomia estimada ({a.fraccion*100:.0f}% util a {a.media:.2f} A): {r['autonomia_min']:.2f} min")
    print(f"Caida de tension bateria+cables: {r['caida_v']:.3f} V (tension estimada bajo pico: {r['v_bajo_carga']:.2f} V)")


if __name__ == "__main__":
    main()
