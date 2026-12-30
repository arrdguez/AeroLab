"""Genera las figuras vectoriales PDF de alta resolución para AeroLab_Manual_v04.tex."""
import math
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
import numpy as np

OUT = Path(__file__).resolve().parent
plt.rcParams.update({
    "font.family": "sans-serif",
    "font.sans-serif": ["Liberation Sans", "DejaVu Sans"],
    "axes.edgecolor": "#9bb5c0",
    "axes.linewidth": 0.9,
    "grid.color": "#dce7ea",
    "grid.linewidth": 0.7,
})


def fig_01_avion_planta() -> None:
    fig, ax = plt.subplots(figsize=(9.2, 3.6))
    ax.set_xlim(-165, 375)
    ax.set_ylim(-255, 265)
    ax.set_aspect("equal")
    ax.axis("off")

    # Main wing (trapezoidal b=450, cr=100, ct=70, slight LE sweep)
    wing_pts = [
        (0, -18), (18, -225), (88, -225), (100, -18),
        (100, 18), (88, 225), (18, 225), (0, 18)
    ]
    ax.add_patch(patches.Polygon(wing_pts, closed=True, facecolor="#d6ebf1", edgecolor="#2b5d73", lw=1.4))

    # Ailerons (Stage 2)
    for s in (-1, 1):
        ail = [(72, s * 105), (69, s * 215), (88, s * 215), (95, s * 105)]
        ax.add_patch(patches.Polygon(ail, closed=True, facecolor="#f1be78", edgecolor="#9e6722", lw=1.0))

    # Horizontal tail + elevator
    htail = [(235, -10), (252, -82), (288, -82), (288, 82), (252, 82), (235, 10)]
    ax.add_patch(patches.Polygon(htail, closed=True, facecolor="#dbecef", edgecolor="#2b5d73", lw=1.2))
    elev = [(274, -80), (288, -80), (304, -74), (304, 74), (288, 80), (274, 80)]
    ax.add_patch(patches.Polygon(elev, closed=True, facecolor="#8bb8db", edgecolor="#2e5c82", lw=1.1))

    # Fuselage
    fuse = [(-78, 0), (-72, 14), (-35, 20), (40, 19), (140, 12), (295, 5), (318, 0),
            (295, -5), (140, -12), (40, -19), (-35, -20), (-72, -14)]
    ax.add_patch(patches.Polygon(fuse, closed=True, facecolor="#eef5f7", edgecolor="#163747", lw=1.5))

    # Cabin feasible battery bay (-45 to +55 mm)
    ax.add_patch(patches.Rectangle((-45, -13), 100, 26, facecolor="#cbe8da", edgecolor="#247b6c", lw=1.1, ls="--", alpha=0.85))

    # Motor & prop at nose
    ax.add_patch(patches.Rectangle((-92, -8), 14, 16, facecolor="#567280", edgecolor="#163747", lw=1.1))
    ax.add_patch(patches.Ellipse((-96, 0), 7, 92, facecolor="#90a7b2", edgecolor="#38525e", lw=1.0, alpha=0.85))

    # Rudder stripe
    ax.add_patch(patches.Polygon([(275, -3), (318, -2), (325, 0), (318, 2), (275, 3)], closed=True, facecolor="#b69ad8", edgecolor="#5b437a", lw=1.0))

    # Datum line x=0, CG target (23 mm), Neutral Point (~33 mm)
    ax.axvline(0, color="#157e83", ls=":", lw=1.4)
    ax.plot(23, 0, "o", color="#b5443f", markersize=7.5, zorder=5)
    ax.plot(33, 0, "D", color="#6b4e9b", markersize=6.0, zorder=5)

    # Clean non-overlapping outside callouts
    ax.annotate("Motor 8520 + hélice\n(x ≈ -60 mm, 2° abajo/der.)", xy=(-94, 38), xytext=(-160, 145),
                fontsize=8.3, color="#163747",
                arrowprops=dict(arrowstyle="->", color="#567280", lw=1.1))
    ax.annotate("Hueco real de cabina\n(batería LiPo desplazable)", xy=(-22, 14), xytext=(-160, -135),
                fontsize=8.3, color="#1b6355", fontweight="bold",
                arrowprops=dict(arrowstyle="->", color="#247b6c", lw=1.1))
    ax.annotate("Datum x = 0 mm\n(Borde de ataque CMA)", xy=(0, -175), xytext=(-155, -230),
                fontsize=8.3, fontweight="bold", color="#0f5f63",
                arrowprops=dict(arrowstyle="->", color="#157e83", lw=1.1))
    ax.annotate("CG objetivo (25–28% CMA)\ndelante del Punto Neutro (rombo)", xy=(23, -5), xytext=(115, -185),
                fontsize=8.3, color="#9e332e", fontweight="bold",
                arrowprops=dict(arrowstyle="->", color="#b5443f", lw=1.1))
    ax.annotate("Alerones opuestos\n(Etapa 2 · 4 canales)", xy=(85, 185), xytext=(125, 205),
                fontsize=8.3, color="#8c5818", fontweight="bold",
                arrowprops=dict(arrowstyle="->", color="#9e6722", lw=1.1))
    ax.annotate("Elevador (cabeceo)\ny Timón (guiñada)", xy=(298, 52), xytext=(220, 140),
                fontsize=8.3, color="#24485a", fontweight="bold",
                arrowprops=dict(arrowstyle="->", color="#2e5c82", lw=1.1))

    fig.tight_layout(pad=0.15)
    fig.savefig(OUT / "fig_01_avion_planta.pdf")
    plt.close(fig)


def fig_02_polar_altitud() -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.2, 3.3))

    alphas = np.linspace(-5, 23, 200)
    cl = np.where(alphas <= 13, 0.15 + (0.75 / 13.0) * alphas, np.maximum(0.18, 0.90 - 0.048 * (alphas - 13.0)))
    ar = (0.45 ** 2) / 0.03825
    k = 1.0 / (math.pi * 0.75 * ar)
    cd = 0.045 + k * (cl ** 2) + np.where(alphas > 13, 0.012 * np.maximum(0, alphas - 13) ** 1.35, 0.0)
    ld = np.maximum(0, cl / cd)

    ax1.plot(alphas, cl, color="#157e83", lw=2.2, label="$C_L$ (Sustentación)")
    ax1.plot(alphas, cd * 4.0, color="#a94437", lw=1.8, ls="--", label="$4 \\times C_D$ (Resistencia)")
    ax1.plot(alphas, ld / 10.0, color="#123b50", lw=2.0, label="$(L/D) / 10$ (Eficiencia planeo)")
    ax1.axvspan(13, 23, color="#fae1dd", alpha=0.45, label="Zona de pérdida (>13°)")
    ax1.axvline(7.5, color="#247b6c", ls=":", lw=1.3)
    ax1.set_title("Sustentación, planeo L/D y entrada en pérdida", fontsize=10, fontweight="bold", color="#123b50")
    ax1.set_xlabel("Ángulo de ataque α (°)", fontsize=9)
    ax1.set_ylabel("Coeficientes adimensionales", fontsize=9)
    ax1.grid(True)
    ax1.legend(fontsize=7.5, loc="upper left")

    masses = np.linspace(20, 68, 120)
    s_m2 = 0.03825
    clmax = 0.90
    for rho, lbl, col, ls in [
        (1.225, "Nivel del mar (0 m, ρ=1.225)", "#157e83", "-"),
        (1.050, "Bajío / GDL (1,550 m, ρ=1.05)", "#b77b36", "--"),
        (0.980, "CDMX / Puebla (2,240 m, ρ=0.98)", "#a94437", "-."),
    ]:
        vs = np.sqrt(2.0 * (masses / 1000.0) * 9.81 / (rho * s_m2 * clmax))
        ax2.plot(masses, vs, color=col, lw=2.1, ls=ls, label=lbl)

    ax2.axvline(44.0, color="#247b6c", ls=":", lw=1.2)
    ax2.axvline(47.4, color="#123b50", ls=":", lw=1.2)
    ax2.text(44.3, 3.25, "44g (FlySky 1S)\n47.4g (DIY)", fontsize=7.5, color="#163747")
    ax2.set_title("Velocidad mínima (pérdida) según masa y altitud", fontsize=10, fontweight="bold", color="#123b50")
    ax2.set_xlabel("Masa total del avión (g)", fontsize=9)
    ax2.set_ylabel("Velocidad de pérdida $V_s$ (m/s)", fontsize=9)
    ax2.grid(True)
    ax2.legend(fontsize=7.5, loc="upper left")

    fig.tight_layout(pad=0.6)
    fig.savefig(OUT / "fig_02_polar_altitud.pdf")
    plt.close(fig)


def fig_03_potencia_1s() -> None:
    fig, ax = plt.subplots(figsize=(8.6, 2.5))
    labels = ["Batería llena 100%\n(4.20 V reposo)", "Mitad de vuelo 50%\n(3.70 V reposo)", "Reserva final 20%\n(3.50 V reposo)"]
    voc = np.array([4.20, 3.70, 3.50])
    drop_good = 3.10 * 0.10  # 0.31 V
    drop_bad = 3.10 * 0.22   # 0.68 V (cables finos/largos o conector oxidado)

    y = np.arange(len(labels))
    ax.barh(y + 0.17, voc - drop_good, height=0.30, color="#157e83", label="Cableado sano (R=0.10 Ω → caída 0.31 V)")
    ax.barh(y - 0.17, voc - drop_bad, height=0.30, color="#d67a6e", label="Cable fino / falso contacto (R=0.22 Ω → caída 0.68 V)")
    ax.axvline(3.30, color="#123b50", ls="--", lw=1.5, label="Mínimo diseño 3.30 V (usar Buck-Boost)")
    ax.axvline(3.00, color="#a94437", ls="-", lw=1.6, label="Zona crítica de reinicio (Brownout < 3.0 V)")

    ax.set_yticks(y)
    ax.set_yticklabels(labels, fontsize=8.5)
    ax.set_xlim(2.5, 4.35)
    ax.set_xlabel("Tensión real en el avión durante un pico de 3.10 A (V)", fontsize=9)
    ax.set_title("Por qué ocurren los reinicios en vuelo (caída ΔV = I · R en batería LiPo 1S)", fontsize=10, fontweight="bold", color="#123b50")
    ax.grid(True, axis="x")
    ax.legend(fontsize=7.5, loc="lower right")

    fig.tight_layout(pad=0.5)
    fig.savefig(OUT / "fig_03_potencia_1s.pdf")
    plt.close(fig)


def fig_04_pid_dlpf() -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.2, 2.9))
    dt = 0.005
    steps = int(8.0 / dt)
    t = np.arange(steps) * dt

    # Open loop vs PID
    th_free, om_free = 15.0, 0.0
    th_pid, om_pid, integ = 15.0, 0.0, 0.0
    y_free, y_pid = [], []
    u_clean, u_noisy = [], []
    th_n, om_n, int_n = 15.0, 0.0, 0.0

    for k_i, tk in enumerate(t):
        y_free.append(th_free)
        af = -0.85 * th_free - 0.55 * om_free
        om_free += af * dt
        th_free += om_free * dt

        # Clean PID (with DLPF 44 Hz)
        e = -th_pid
        noise_filt = 1.8 * math.sin(tk * 95.0)
        integ = max(-25.0, min(25.0, integ + e * dt))
        u = max(-20.0, min(20.0, 1.35 * e + 0.25 * integ - 0.55 * (om_pid + noise_filt)))
        y_pid.append(th_pid)
        u_clean.append(u)
        ap = -0.85 * th_pid - 0.55 * om_pid + 3.0 * u
        om_pid += ap * dt
        th_pid += om_pid * dt

        # Unfiltered gyro noise (DLPF OFF)
        en = -th_n
        noise_raw = 18.0 * (math.sin(tk * 95.0) + 0.6 * math.cos(tk * 143.0))
        int_n = max(-25.0, min(25.0, int_n + en * dt))
        un = max(-20.0, min(20.0, 1.35 * en + 0.25 * int_n - 0.55 * (om_n + noise_raw)))
        u_noisy.append(un)
        an = -0.85 * th_n - 0.55 * om_n + 3.0 * un
        om_n += an * dt
        th_n += om_n * dt

    ax1.plot(t, y_free, color="#8b9da6", ls="--", lw=1.7, label="Sin control (oscila varios segundos)")
    ax1.plot(t, y_pid, color="#157e83", lw=2.2, label="Con PID bien amortiguado")
    ax1.axhline(0, color="#123b50", lw=0.8)
    ax1.set_title("Corrección de una ráfaga de +15° en cabeceo", fontsize=9.8, fontweight="bold", color="#123b50")
    ax1.set_xlabel("Tiempo (s)", fontsize=8.8)
    ax1.set_ylabel("Ángulo de cabeceo θ (°)", fontsize=8.8)
    ax1.grid(True)
    ax1.legend(fontsize=7.8)

    mask = t <= 2.5
    ax2.plot(t[mask], np.array(u_noisy)[mask], color="#d98a80", lw=1.0, alpha=0.85, label="Sin filtro DLPF (tiembla el servo)")
    ax2.plot(t[mask], np.array(u_clean)[mask], color="#123b50", lw=2.0, label="Con DLPF 44 Hz activo (orden limpia)")
    ax2.set_title("Por qué activar el filtro DLPF (reg. 0x1A) en el MPU6050", fontsize=9.8, fontweight="bold", color="#123b50")
    ax2.set_xlabel("Tiempo (s)", fontsize=8.8)
    ax2.set_ylabel("Orden al servo u", fontsize=8.8)
    ax2.grid(True)
    ax2.legend(fontsize=7.8, loc="lower right")

    fig.tight_layout(pad=0.5)
    fig.savefig(OUT / "fig_04_pid_dlpf.pdf")
    plt.close(fig)


def fig_05_varillaje_y_esquema() -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.2, 2.55))

    # Left: Mechanical linkage + V-bevel hinge
    ax1.set_xlim(0, 100)
    ax1.set_ylim(0, 56)
    ax1.axis("off")
    ax1.set_title("Varillaje mecánico y bisagra con bisel en 'V'", fontsize=9.6, fontweight="bold", color="#123b50")
    ax1.add_patch(patches.Rectangle((6, 14), 56, 6, facecolor="#d9eaee", edgecolor="#2b5d73", lw=1.3))
    ax1.add_patch(patches.Polygon([(63, 20), (94, 25), (93, 20), (65, 14)], closed=True, facecolor="#f1be78", edgecolor="#9e6722", lw=1.3))
    ax1.plot([61, 65], [20.4, 20.4], color="#157e83", lw=2.8)  # tape hinge
    ax1.add_patch(patches.FancyBboxPatch((12, 20), 16, 14, boxstyle="round,pad=0.4", facecolor="#3f7da2", edgecolor="#163747", lw=1.2))
    ax1.plot([23, 25], [31, 41], color="#123b50", lw=3.5, solid_capstyle="round")
    ax1.plot([65, 63], [20, 38], color="#517685", lw=3.2, solid_capstyle="round")
    ax1.plot([25, 63], [41, 38], color="#163747", lw=1.8)
    ax1.text(10, 46, "Agujero interior\n$r_{servo}$ corto (6 mm)", fontsize=7.8, color="#123b50", fontweight="bold")
    ax1.text(55, 44, "Agujero alto\n$r_{horn}$ largo (13 mm)", fontsize=7.8, color="#123b50", fontweight="bold")
    ax1.text(46, 5, "Cinta arriba + bisel ~30° abajo\n(gira libre sin escalón)", fontsize=7.8, color="#1b6355")

    # Right: 1S Power & Master Switch block diagram
    ax2.set_xlim(0, 100)
    ax2.set_ylim(0, 56)
    ax2.axis("off")
    ax2.set_title("Arquitectura 1S con corte maestro y C_bulk", fontsize=9.6, fontweight="bold", color="#123b50")

    def box(x, y, w, h, txt, fc="#ffffff", ec="#163747"):
        ax2.add_patch(patches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.5", facecolor=fc, edgecolor=ec, lw=1.2))
        ax2.text(x + w / 2, y + h / 2, txt, ha="center", va="center", fontsize=7.5, fontweight="bold", color="#163747")

    box(2, 36, 20, 13, "LiPo 1S\n3.0–4.2 V", "#fdf0ee", "#b8423b")
    box(27, 36, 21, 13, "SW Maestro\n+ C_bulk 220µF", "#eaf6ef", "#1f7a68")
    box(54, 38, 20, 12, "Motor 8520\n+ Schottky", "#ffffff", "#b8423b")
    box(78, 38, 19, 12, "Servos 1S\n(x2 / x3)", "#ffffff", "#b8423b")
    box(27, 10, 22, 13, "Buck-Boost\n3.3V ≥600mA", "#edf7f7", "#157e83")
    box(55, 10, 22, 13, "ESP32-C3\nSuperMini", "#edf7f7", "#123b50")
    box(81, 10, 16, 13, "Divisor\n100k/100k", "#fff5e6", "#b77b36")

    # Power & signal arrows
    ax2.annotate("", xy=(27, 42.5), xytext=(22, 42.5), arrowprops=dict(arrowstyle="->", color="#b8423b", lw=1.8))
    ax2.annotate("", xy=(54, 44), xytext=(48, 44), arrowprops=dict(arrowstyle="->", color="#b8423b", lw=1.6))
    ax2.annotate("", xy=(78, 47), xytext=(48, 47), arrowprops=dict(arrowstyle="->", color="#b8423b", lw=1.3))
    ax2.annotate("", xy=(38, 23), xytext=(38, 36), arrowprops=dict(arrowstyle="->", color="#b8423b", lw=1.5))
    ax2.annotate("", xy=(55, 16.5), xytext=(49, 16.5), arrowprops=dict(arrowstyle="->", color="#b8423b", lw=1.5))
    ax2.annotate("", xy=(89, 23), xytext=(48, 38), arrowprops=dict(arrowstyle="->", color="#b77b36", lw=1.2))
    ax2.annotate("", xy=(77, 16.5), xytext=(81, 16.5), arrowprops=dict(arrowstyle="->", color="#157e83", lw=1.3, ls="--"))
    ax2.annotate("", xy=(64, 38), xytext=(64, 23), arrowprops=dict(arrowstyle="->", color="#157e83", lw=1.3, ls="--"))
    ax2.annotate("", xy=(87, 38), xytext=(71, 23), arrowprops=dict(arrowstyle="->", color="#157e83", lw=1.3, ls="--"))
    ax2.text(3, 3, "Rojo: potencia BAT+ conmutada · Azul punteado: PWM / ADC GPIO0", fontsize=7.3, color="#54707e")

    fig.tight_layout(pad=0.4)
    fig.savefig(OUT / "fig_05_varillaje_y_esquema.pdf")
    plt.close(fig)


def fig_08_transitorios_ngspice() -> None:
    """Grafica las dos curvas transitorias clave verificadas en Ngspice 47 (A1 C_bulk y A3 ADC SAR)."""
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.2, 2.75))

    # Panel izquierdo: Rizado PWM 10 kHz en bus VBAT 1S (con C_bulk 220 uF vs sin C_bulk)
    t_us = np.linspace(0, 300, 900)
    pwm_on = (t_us % 100.0) < 75.0
    v_cbulk = np.zeros_like(t_us)
    vc = 3.51
    dt_s = (t_us[1] - t_us[0]) * 1e-6
    for i, on in enumerate(pwm_on):
        i_load = 3.098 if on else 1.098
        v_target = 3.70 - i_load * 0.10
        vc += (v_target - vc) * (dt_s / 22e-6)
        v_cbulk[i] = vc + (-0.028 if on else 0.015)

    phase = t_us % 100.0
    v_nocap = np.where(
        pwm_on,
        3.39 - 0.365 * np.exp(-phase / 6.0) * np.cos(phase * 0.9),
        3.59 + 0.358 * np.exp(-(phase - 75.0) / 5.5) * np.cos((phase - 75.0) * 0.9),
    )

    ax1.plot(t_us, v_nocap, color="#d98479", lw=1.25, label="Sin C_bulk (rizado 923 mVpp, cae a 3.02 V)")
    ax1.plot(t_us, v_cbulk, color="#157e83", lw=2.2, label="Con C_bulk 220 µF (134 mVpp, mín 3.40 V)")
    ax1.axhline(3.39, color="#123b50", ls=":", lw=1.0, label="Piso óhmico DC (3.70 − 0.31 = 3.39 V)")
    ax1.set_title("Ngspice A1: Bus LiPo 1S bajo PWM de 10 kHz", fontsize=9.5, fontweight="bold", color="#123b50")
    ax1.set_xlabel("Tiempo (µs, 3 ciclos de 100 µs)", fontsize=8.5)
    ax1.set_ylabel("Voltaje VBAT (V)", fontsize=8.5)
    ax1.set_ylim(2.92, 3.98)
    ax1.grid(True)
    ax1.legend(fontsize=7.1, loc="lower right")

    # Panel derecho: Carga del capacitor interno C_ADC (8 pF) durante ventana de muestreo SAR (500 ns)
    t_ns = np.linspace(0, 500, 400)
    v_adc_ok = 2.09983 * (1.0 - np.exp(-t_ns / 12.0))
    v_init_share = 2.10 * (4.0 / 12.0)
    v_adc_bad = 2.10 - (2.10 - v_init_share) * np.exp(-t_ns / 620.0)

    ax2.plot(t_ns, v_adc_ok, color="#157e83", lw=2.2, label="Con C_filt 100 nF (2.0998 V, error 0.17 mV)")
    ax2.plot(t_ns, v_adc_bad, color="#a94437", lw=1.9, ls="--", label="Sin 100 nF (1.474 V, ¡error −626 mV!)")
    ax2.axhline(2.10, color="#123b50", ls=":", lw=1.0, label="Mitad real esperada (4.20 V / 2 = 2.100 V)")
    ax2.set_title("Ngspice A3: Muestreo del ADC SAR en 500 ns", fontsize=9.5, fontweight="bold", color="#123b50")
    ax2.set_xlabel("Tiempo dentro de la ventana de muestreo (ns)", fontsize=8.5)
    ax2.set_ylabel("Tensión en C_ADC = 8 pF (V)", fontsize=8.5)
    ax2.set_ylim(0, 2.28)
    ax2.grid(True)
    ax2.legend(fontsize=7.1, loc="lower right")

    fig.tight_layout(pad=0.45)
    fig.savefig(OUT / "fig_08_transitorios_ngspice.pdf")
    plt.close(fig)


if __name__ == "__main__":
    fig_01_avion_planta()
    fig_02_polar_altitud()
    fig_03_potencia_1s()
    fig_04_pid_dlpf()
    fig_05_varillaje_y_esquema()
    fig_08_transitorios_ngspice()
    print("Figuras PDF generadas correctamente en", OUT)
