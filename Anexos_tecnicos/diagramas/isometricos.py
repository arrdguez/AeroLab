"""Diagramas isometricos 3D (estilo breadboard/Fritzing) generados como SVG puro.

Sin dependencias externas: proyeccion isometrica, cajas/cylindros con caras
sombreadas, pistas y cables con curvas suaves. Son diagramas ilustrativos de
cableado completo, no un diseno de PCB; verifican el pinout canonico AeroLab.
"""

import math
from html import escape
from pathlib import Path

OUT = Path(__file__).resolve().parent
C30 = math.cos(math.radians(30))
S30 = math.sin(math.radians(30))

PAL = {
    "bg1": "#f6fbfc",
    "bg2": "#e7f3f5",
    "ink": "#10394c",
    "muted": "#55707d",
    "board": "#17616b",
    "board_r": "#0f4d56",
    "board_l": "#0a3e46",
    "vbat": "#d1493f",
    "v33": "#e08a1e",
    "gnd": "#2a3439",
    "sig": "#178d93",
    "i2c_sda": "#2f6fb5",
    "i2c_scl": "#7a51b8",
    "vbat_sense": "#5f9e3e",
}


def make_proj(ox, oy):
    def p(x, y, z=0.0):
        return (ox + (x - y) * C30, oy + (x + y) * S30 - z)

    return p


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def pts_str(pts):
    return " ".join(f"{f(x)},{f(y)}" for x, y in pts)


def poly(pts, fill, stroke="none", sw=1.0, op=1.0, extra=""):
    return (
        f"<polygon points='{pts_str(pts)}' fill='{fill}' stroke='{stroke}' "
        f"stroke-width='{sw}' opacity='{op}' stroke-linejoin='round' {extra}/>"
    )


def line(a, b, color, w=1.2, op=1.0, dash="", extra=""):
    return (
        f"<line x1='{f(a[0])}' y1='{f(a[1])}' x2='{f(b[0])}' y2='{f(b[1])}' "
        f"stroke='{color}' stroke-width='{w}' opacity='{op}' stroke-linecap='round' "
        f"{'stroke-dasharray=' + repr(dash) if dash else ''} {extra}/>"
    )


def box(P, x0, y0, z0, dx, dy, dz, top, right, left, stroke="#0b3037", sw=1.1, op=1.0):
    x1, y1, z1 = x0 + dx, y0 + dy, z0 + dz
    top_pts = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]
    right_pts = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)]
    left_pts = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]
    s = poly(left_pts, left, stroke, sw, op)
    s += poly(right_pts, right, stroke, sw, op)
    s += poly(top_pts, top, stroke, sw, op)
    # brillo de arista superior
    s += line(P(x0, y0, z1), P(x1, y0, z1), "#ffffff", 1.0, 0.28)
    return s


def plate(P, x0, y0, z0, dx, dy, dz, top, right, left, stroke="#0b3037", sw=1.2):
    s = box(P, x0, y0, z0, dx, dy, dz, top, right, left, stroke, sw)
    # bisel interior (silk screen)
    m = 7
    z1 = z0 + dz
    s += poly(
        [
            P(x0 + m, y0 + m, z1),
            P(x0 + dx - m, y0 + m, z1),
            P(x0 + dx - m, y0 + dy - m, z1),
            P(x0 + m, y0 + dy - m, z1),
        ],
        "none",
        "#8fd3d8",
        1.0,
        0.35,
        "stroke-dasharray='5 4'",
    )
    return s


def ellipse_pts(cx, cy, rx, ry, a0=0.0, a1=360.0, n=64):
    out = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        out.append((cx + rx * math.cos(a), cy + ry * math.sin(a)))
    return out


def cylinder(P, cx, cy, z0, r, h, body, top, stroke="#0b3037", sw=1.1, band=None):
    x, yt = P(cx, cy, z0 + h)
    _, yb = P(cx, cy, z0)
    rx, ry = r * math.sqrt(2) * C30, r * math.sqrt(2) * S30
    s = ""
    # silueta lateral + arco frontal inferior
    front = ellipse_pts(x, yb, rx, ry, 180, 0, 24)
    side = [(x - rx, yt)] + front + [(x + rx, yt)]
    s += poly(side, body, stroke, sw)
    s += f"<ellipse cx='{f(x)}' cy='{f(yt)}' rx='{f(rx)}' ry='{f(ry)}' fill='{top}' stroke='{stroke}' stroke-width='{sw}'/>"
    s += f"<ellipse cx='{f(x)}' cy='{f(yt)}' rx='{f(rx * 0.68)}' ry='{f(ry * 0.68)}' fill='#ffffff' opacity='0.18'/>"
    if band:
        s += f"<path d='M {f(x - rx)} {f(yt + (yb - yt) * band)} Q {f(x)} {f(yb - (yb - yt) * band * 0.35)} {f(x + rx)} {f(yt + (yb - yt) * band)}' fill='none' stroke='#d7dee2' stroke-width='3' opacity='0.7'/>"
    return s


def disc_cap(P, cx, cy, z0, r, h, body="#e0a12c", top="#f2c45f"):
    # capacitor de disco: cilindro bajo con domo
    return cylinder(P, cx, cy, z0, r, h, body, top)


def smooth_path(pts):
    if len(pts) < 2:
        return ""
    d = f"M {f(pts[0][0])} {f(pts[0][1])}"
    if len(pts) == 2:
        return d + f" L {f(pts[1][0])} {f(pts[1][1])}"
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C {f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}"
    return d


def wire(pts, color, w=5.5, shadow=True, op=1.0):
    d = smooth_path(pts)
    s = ""
    if shadow:
        s += (
            f"<path d='{d}' fill='none' stroke='#0b2a31' stroke-width='{w + 2.2}' "
            f"stroke-linecap='round' stroke-linejoin='round' opacity='0.16' transform='translate(0 4)'/>"
        )
    s += (
        f"<path d='{d}' fill='none' stroke='{color}' stroke-width='{w}' "
        f"stroke-linecap='round' stroke-linejoin='round' opacity='{op}'/>"
    )
    # brillo central
    s += (
        f"<path d='{d}' fill='none' stroke='#ffffff' stroke-width='{max(1.0, w * 0.22)}' "
        f"stroke-linecap='round' stroke-linejoin='round' opacity='0.30'/>"
    )
    return s


def dot(p, color, r=4.0, stroke="#ffffff", sw=1.2):
    return f"<circle cx='{f(p[0])}' cy='{f(p[1])}' r='{r}' fill='{color}' stroke='{stroke}' stroke-width='{sw}'/>"


def tag(
    ax, ay, tx, ty, title, sub="", align="start", accent="#10394c", color="#ffffff"
):
    text_w = max(len(title) * 6.7, len(sub) * 5.5 if sub else 0) + 18
    h = 36 if sub else 22
    rx = tx - 8 if align == "start" else tx - text_w + 8
    s = (
        f"<line x1='{f(ax)}' y1='{f(ay)}' x2='{f(tx)}' y2='{f(ty)}' stroke='{accent}' "
        f"stroke-width='1.4' opacity='0.55'/>"
        f"<circle cx='{f(ax)}' cy='{f(ay)}' r='2.6' fill='{accent}' opacity='0.8'/>"
        f"<rect x='{f(rx)}' y='{f(ty - (16 if sub else 12))}' width='{text_w}' height='{h}' rx='8' "
        f"fill='{color}' stroke='{accent}' stroke-width='1' opacity='0.94'/>"
        f"<text x='{f(tx)}' y='{f(ty)}' text-anchor='{align}' font-family='system-ui, -apple-system, Segoe UI, sans-serif' "
        f"font-size='12.5' font-weight='700' fill='{accent}'>{title}</text>"
    )
    if sub:
        s += (
            f"<text x='{f(tx)}' y='{f(ty + 14)}' text-anchor='{align}' "
            f"font-family='system-ui, -apple-system, Segoe UI, sans-serif' font-size='10.5' "
            f"fill='{PAL['muted']}'>{sub}</text>"
        )
    return s


def header(w, h, title, sub):
    title = escape(title)
    sub = escape(sub)
    return (
        f"<defs>"
        f"<linearGradient id='bggrad' x1='0' y1='0' x2='1' y2='1'>"
        f"<stop offset='0' stop-color='{PAL['bg1']}'/><stop offset='1' stop-color='{PAL['bg2']}'/>"
        f"</linearGradient></defs>"
        f"<rect x='2' y='2' width='{w - 4}' height='{h - 4}' rx='16' fill='url(#bggrad)' stroke='#d7e7ea' stroke-width='1.5'/>"
        f"<text x='30' y='38' font-family='system-ui, -apple-system, Segoe UI, sans-serif' font-size='21' font-weight='800' fill='{PAL['ink']}'>{title}</text>"
        f"<text x='30' y='58' font-family='system-ui, -apple-system, Segoe UI, sans-serif' font-size='12.5' fill='{PAL['muted']}'>{sub}</text>"
    )


def legend(items, y, x0=30):
    s = ""
    x = x0
    for color, text, w in items:
        s += f"<line x1='{x}' y1='{y - 4}' x2='{x + 26}' y2='{y - 4}' stroke='{color}' stroke-width='5' stroke-linecap='round'/>"
        s += f"<text x='{x + 33}' y='{y}' font-family='system-ui, -apple-system, Segoe UI, sans-serif' font-size='11.5' fill='{PAL['muted']}'>{text}</text>"
        x += w
    return s


def gen_10_potencia():
    W, H = 960, 640
    P = make_proj(300, 150)
    s = header(
        W,
        H,
        "10 · Circuito completo de potencia 1S (isométrico)",
        "Río de la energía: LiPo → interruptor maestro → C_bulk → Buck-Boost 3.3 V → lógica · bus 1S → MOSFET/Schottky → motor y servos",
    )

    # sombra del tablero
    s += poly(
        [P(6, 6, -10), P(514, 6, -10), P(514, 254, -10), P(6, 254, -10)],
        "#0b2a31",
        op=0.14,
    )

    # PCB base con grid de taladros
    s += plate(P, 0, 0, 0, 520, 260, 8, PAL["board"], PAL["board_r"], PAL["board_l"])
    for gx in range(24, 510, 22):
        for gy in range(22, 250, 22):
            p = P(gx, gy, 8)
            s += f"<circle cx='{f(p[0])}' cy='{f(p[1])}' r='1.15' fill='#0a3a41' opacity='0.5'/>"
    # pistas de cobre decorativas en el PCB
    for a, b in [
        ((20, 120), (150, 120)),
        ((150, 120), (180, 150)),
        ((300, 190), (390, 190)),
    ]:
        s += line(P(*a, 8.1), P(*b, 8.1), "#63b8bf", 2.0, 0.35)

    # ---- componentes ----
    # LiPo 1S
    s += box(P, 26, 46, 8, 112, 84, 26, "#3f82c9", "#2a5f99", "#1e4a78")
    s += box(
        P, 40, 60, 34, 84, 56, 2.5, "#6fb0ea", "#3f82c9", "#2a5f99", "#1e4a78", 1.0
    )
    # etiqueta LiPo en el cuerpo
    lp = P(82, 88, 36)
    s += f"<text x='{f(lp[0])}' y='{f(lp[1] + 2)}' text-anchor='middle' font-family='system-ui, sans-serif' font-size='12' font-weight='700' fill='#ffffff' transform='rotate(0)'>LiPo 1S</text>"
    s += f"<text x='{f(lp[0])}' y='{f(lp[1] + 15)}' text-anchor='middle' font-family='system-ui, sans-serif' font-size='9.5' fill='#d7ecff'>3.7 V · 250 mAh</text>"

    # Interruptor maestro SW1
    s += box(P, 168, 66, 8, 52, 40, 16, "#4a555c", "#353f45", "#2a3338")
    s += box(P, 178, 76, 24, 32, 20, 10, "#e0912c", "#c4791d", "#a56416")
    s += box(P, 188, 82, 34, 12, 8, 6, "#f4b85a", "#e0912c", "#c4791d")

    # C_bulk 220uF (cilindro)
    s += cylinder(P, 268, 88, 8, 18, 34, "#1f2c33", "#cfd8dc", band=0.55)
    s += f"<path d='M {f(P(268, 88, 42)[0] - 18 * 1.2247)} {f(P(268, 88, 42)[1])} l 0 0' />"

    # Buck-Boost 3.3V (modulito)
    s += box(P, 318, 58, 8, 104, 74, 14, "#16545d", "#0f4048", "#0b343b")
    s += box(P, 332, 72, 22, 42, 30, 7, "#3a4a52", "#2a363c", "#202a2f")  # chip
    s += cylinder(P, 396, 82, 22, 8, 12, "#2b2b2b", "#9fa8ad")
    s += cylinder(P, 396, 108, 22, 6, 10, "#2b2b2b", "#9fa8ad")
    s += box(P, 330, 108, 22, 26, 14, 6, "#4a555c", "#353f45", "#2a3338")

    # ESP32-C3 SuperMini
    s += box(P, 452, 56, 8, 62, 126, 9, "#1d2b3a", "#14202b", "#0e1821")
    # blindaje metalico + antena + USB
    s += box(P, 464, 84, 17, 38, 62, 5, "#cbd4d9", "#a9b5bc", "#8e9ba3")
    s += box(P, 474, 62, 17, 18, 14, 6, "#d7dee2", "#b3bcc1", "#96a0a6")  # USB-C
    for k in range(4):
        a = P(468, 166 + k * 6, 17)
        b = P(508, 166 + k * 6, 17)
        s += line(a, b, "#d9b24a", 1.6, 0.95)

    # MOSFET + Schottky
    s += box(P, 196, 186, 8, 34, 28, 13, "#232b30", "#171d21", "#101518")
    for k in (-1, 0, 1):
        pp = P(213 + k * 8, 186, 8)
        s += line(P(213 + k * 8, 176, 8), pp, "#c9d3d8", 2.2)
    s += cylinder(P, 262, 200, 8, 9, 16, "#1b2227", "#c9d2d6", band=0.62)

    # Motor 8520
    s += cylinder(P, 118, 206, 8, 25, 32, "#8b979d", "#d9e1e4", band=0.5)
    s += cylinder(P, 118, 206, 40, 12, 7, "#2a3338", "#6f7d84")
    # helice/montura
    s += cylinder(P, 118, 206, 47, 3, 7, "#404a50", "#8f9ba1")

    # Header de servos (rail 1S)
    s += box(P, 366, 188, 8, 78, 38, 16, "#2c3e47", "#1f2d34", "#18242a")
    for i in range(3):
        s += box(P, 374 + i * 22, 196, 24, 12, 10, 8, "#e8b33c", "#c89222", "#a57414")

    # ---- cables ----
    # LiPo + -> SW1
    s += wire([P(138, 70, 36), P(152, 76, 46), P(178, 86, 40)], PAL["vbat"])
    # SW1 -> nodo bus -> C_bulk / buckboost / MOSFET
    s += wire([P(220, 86, 42), P(240, 88, 54), P(268, 88, 46)], PAL["vbat"])
    s += wire([P(268, 88, 46), P(300, 88, 52), P(330, 92, 30)], PAL["vbat"])
    s += wire([P(240, 88, 54), P(232, 150, 44), P(213, 186, 22)], PAL["vbat"], 4.8)
    # Buck-Boost OUT 3.3V -> ESP32 3V3
    s += wire([P(422, 76, 30), P(438, 76, 40), P(456, 84, 22)], PAL["v33"])
    # MOSFET -> motor
    s += wire([P(196, 204, 16), P(168, 208, 26), P(142, 206, 34)], PAL["vbat"], 5.0)
    # Schottky entre motor+ y bus (flyback)
    s += wire(
        [P(143, 206, 34), P(160, 180, 40), P(200, 168, 30), P(240, 150, 44)],
        "#7a8790",
        3.4,
    )
    s += wire([P(262, 200, 24), P(250, 210, 18), P(213, 214, 14)], "#7a8790", 3.4)
    # GND bus (negro) recorriendo el tablero
    s += wire(
        [
            P(38, 130, 30),
            P(60, 150, 18),
            P(120, 152, 12),
            P(210, 152, 12),
            P(300, 150, 12),
            P(380, 152, 12),
        ],
        PAL["gnd"],
        4.6,
    )
    s += wire([P(380, 152, 12), P(452, 152, 18), P(470, 160, 16)], PAL["gnd"], 4.6)
    s += wire([P(300, 216, 14), P(360, 220, 14), P(390, 208, 16)], PAL["gnd"], 4.0)
    # Rail de servos desde el bus LiPo (rojo y negro)
    s += wire([P(245, 93, 56), P(330, 170, 46), P(390, 190, 26)], PAL["vbat"], 4.4)
    s += wire([P(420, 150, 12), P(440, 180, 18), P(430, 196, 20)], PAL["gnd"], 4.0)

    # nodos
    for p, c in [
        (P(240, 88, 54), PAL["vbat"]),
        (P(268, 88, 46), PAL["vbat"]),
        (P(390, 190, 26), PAL["vbat"]),
    ]:
        s += dot(p, c, 3.6)

    # ---- etiquetas ----
    s += tag(
        *P(60, 60, 34),
        36,
        150,
        "LiPo 1S 250 mAh · 25C",
        "3.7 V nominal · 0.10 Ω · hasta 6.25 A",
        accent="#1e4a78",
    )
    s += tag(
        *P(194, 86, 40),
        230,
        118,
        "SW1 maestro",
        "corta antes del divisor",
        accent="#a56416",
    )
    s += tag(
        *P(268, 92, 44),
        470,
        116,
        "C_bulk 220 µF",
        "low-ESR · τ = R·C ≈ 22 µs",
        accent="#1f2c33",
    )
    s += tag(
        *P(370, 80, 30),
        930,
        250,
        "Buck-Boost 3.3 V",
        "600 mA · ripple 5.5–115 mVpp",
        accent="#0f4048",
        align="end",
    )
    s += tag(
        *P(483, 182, 22),
        930,
        430,
        "ESP32-C3",
        "lógica 3.3 V · 600 mA",
        accent="#14202b",
        align="end",
    )
    s += tag(
        *P(213, 214, 20),
        300,
        565,
        "MOSFET AO3400A + SS34",
        "PWM 10 kHz · Vgs &lt; 33 mV en reset",
        accent="#171d21",
    )
    s += tag(
        *P(118, 232, 40),
        36,
        420,
        "Motor 8520",
        "2 A pico · 1.37 A medio (75%)",
        accent="#5c676d",
    )
    s += tag(
        *P(405, 226, 24),
        930,
        560,
        "Rail servos 1S",
        "2× 0.25 A · desde batería",
        accent="#2c3e47",
        align="end",
    )

    s += legend(
        [
            (PAL["vbat"], "Bus batería 1S", 150),
            (PAL["v33"], "3.3 V regulado", 140),
            (PAL["gnd"], "GND común", 120),
            ("#7a8790", "Flyback", 100),
        ],
        H - 26,
    )
    write_svg("10_potencia_iso", W, H, s)


def gen_11_control():
    W, H = 960, 640
    P = make_proj(300, 150)
    s = header(
        W,
        H,
        "11 · Circuito completo de control y sensores (isométrico)",
        "Río de la información: ESP32-C3 ↔ MPU6050 (I²C) · ADC VBAT (GPIO0) · LED (GPIO4) · PWM motor (GPIO3) y servos (GPIO5/6/7) · radio ESP-NOW",
    )

    s += poly(
        [P(6, 6, -10), P(514, 6, -10), P(514, 254, -10), P(6, 254, -10)],
        "#0b2a31",
        op=0.14,
    )
    s += plate(P, 0, 0, 0, 520, 260, 8, PAL["board"], PAL["board_r"], PAL["board_l"])
    for gx in range(24, 510, 22):
        for gy in range(22, 250, 22):
            p = P(gx, gy, 8)
            s += f"<circle cx='{f(p[0])}' cy='{f(p[1])}' r='1.15' fill='#0a3a41' opacity='0.5'/>"

    # ---- componentes ----
    # ESP32-C3 SuperMini (grande)
    s += box(P, 150, 58, 8, 140, 132, 12, "#1d2b3a", "#14202b", "#0e1821")
    s += box(P, 176, 96, 20, 66, 62, 6, "#cbd4d9", "#a9b5bc", "#8e9ba3")
    s += box(P, 196, 66, 20, 32, 16, 7, "#d7dee2", "#b3bcc1", "#96a0a6")
    # antena meandrada
    for k in range(5):
        a = P(182, 168 + k * 4.5, 20)
        b = P(256, 168 + k * 4.5, 20)
        s += line(a, b, "#d9b24a", 1.5, 0.9)
    # pines laterales (pads dorados)
    for k in range(8):
        pa = P(150, 72 + k * 15, 20)
        pb = P(144, 72 + k * 15, 20)
        s += line(pa, pb, "#e2b94a", 2.4, 0.95)
        pc = P(290, 72 + k * 15, 20)
        pd = P(296, 72 + k * 15, 20)
        s += line(pc, pd, "#e2b94a", 2.4, 0.95)
    # ondas de radio (ESP-NOW)
    ap = P(212, 50, 30)
    for rr in (14, 24, 34):
        s += f"<path d='M {f(ap[0] - rr)} {f(ap[1])} A {rr} {rr} 0 0 1 {f(ap[0] + rr)} {f(ap[1])}' fill='none' stroke='#e08a1e' stroke-width='2' opacity='0.75'/>"

    # MPU6050 modulo
    s += box(P, 372, 54, 8, 86, 62, 9, "#1f4e8c", "#173c6c", "#112f55")
    s += box(P, 392, 72, 17, 30, 26, 6, "#232b30", "#171d21", "#101518")
    for k in range(4):
        pp = P(382 + k * 6, 108, 17)
        s += f"<circle cx='{f(pp[0])}' cy='{f(pp[1])}' r='2.2' fill='#e2b94a'/>"
    s += box(P, 440, 66, 17, 10, 8, 5, "#cbd4d9", "#a9b5bc", "#8e9ba3")

    # Divisor VBAT (2 resistencias + 100 nF)
    s += box(P, 358, 152, 8, 118, 62, 9, "#16545d", "#0f4048", "#0b343b")
    # resistencias 100k (tan)
    s += box(P, 372, 170, 17, 18, 8, 6, "#e6c58f", "#c9a56c", "#a9854d")
    s += box(P, 372, 192, 17, 18, 8, 6, "#e6c58f", "#c9a56c", "#a9854d")
    for k, col in enumerate(("#5a3a1e", "#1b1b1b", "#e0b400", "#c9a227")):
        pp = P(374 + k * 4.5, 174, 23)
        s += f"<circle cx='{f(pp[0])}' cy='{f(pp[1])}' r='1.4' fill='{col}'/>"
    # capacitor 100 nF
    s += disc_cap(P, 440, 190, 17, 9, 11, "#e0a12c", "#f2c45f")
    # borneras / conectores
    s += box(P, 462, 178, 17, 8, 24, 8, "#2f6fb5", "#255a94", "#1b4573")

    # LED + resistencia 330
    s += box(P, 54, 66, 8, 58, 34, 12, "#16545d", "#0f4048", "#0b343b")
    s += box(P, 64, 78, 20, 22, 8, 6, "#e6c58f", "#c9a56c", "#a9854d")
    # LED dome
    s += cylinder(P, 102, 86, 20, 7, 12, "#c9433a", "#ff7b6e")
    lt = P(102, 86, 32)
    for dx, dy in ((-30, -18), (-18, -30), (30, -18), (18, -30)):
        s += line(lt, (lt[0] + dx * 0.55, lt[1] + dy * 0.55), "#e06a5f", 1.6, 0.7)

    # Header servos ELEV/RUD/AIL
    s += box(P, 52, 168, 8, 148, 54, 12, "#2c3e47", "#1f2d34", "#18242a")
    for i in range(3):
        bx = 62 + i * 44
        s += box(P, bx, 178, 20, 26, 30, 8, "#3a82c9", "#2a62a0", "#1e4a7d")
        s += box(P, bx + 8, 206, 28, 10, 8, 7, "#e8b33c", "#c89222", "#a57414")

    # Header motor (PWM) a MOSFET
    s += box(P, 62, 110, 8, 56, 34, 12, "#2c3e47", "#1f2d34", "#18242a")
    for i in range(3):
        pp = P(72 + i * 16, 120, 20)
        s += f"<circle cx='{f(pp[0])}' cy='{f(pp[1])}' r='3.2' fill='#e2b94a'/>"

    # ---- cables ----
    # I2C SDA (GPIO1) y SCL (GPIO10)
    s += wire([P(290, 88, 20), P(335, 82, 40), P(378, 78, 24)], PAL["i2c_sda"], 4.2)
    s += wire([P(290, 100, 20), P(330, 112, 42), P(378, 98, 24)], PAL["i2c_scl"], 4.2)
    # ADC VBAT (GPIO0) desde divisor
    s += wire(
        [P(290, 134, 20), P(326, 150, 38), P(360, 168, 22)], PAL["vbat_sense"], 3.8
    )
    # LED (GPIO4) -> R 330 -> LED
    s += wire([P(150, 88, 20), P(134, 74, 34), P(118, 82, 28)], PAL["sig"], 3.6)
    # PWM motor (GPIO3) -> header
    s += wire([P(150, 108, 20), P(124, 116, 34), P(108, 122, 26)], "#e08a1e", 3.6)
    # Servos (GPIO5/6/7) -> 3 headers
    for i, gy in enumerate((124, 136, 148)):
        s += wire(
            [P(150, gy, 20), P(132, 186 + i * 10, 32), P(80 + i * 44, 196, 30)],
            PAL["sig"],
            3.2,
        )
    # 3V3 y GND al ESP32 y modulos
    s += wire([P(150, 72, 20), P(130, 60, 30), P(120, 66, 24)], PAL["v33"], 4.0)
    s += wire([P(290, 164, 20), P(330, 190, 30), P(358, 200, 22)], PAL["gnd"], 3.6)
    s += wire([P(372, 98, 9), P(330, 140, 26), P(300, 158, 18)], PAL["v33"], 3.6)
    s += wire([P(440, 214, 17), P(440, 224, 12), P(400, 230, 12)], PAL["gnd"], 3.4)

    # nodos
    for p, c in [
        (P(290, 88, 20), PAL["i2c_sda"]),
        (P(290, 100, 20), PAL["i2c_scl"]),
        (P(290, 134, 20), PAL["vbat_sense"]),
    ]:
        s += dot(p, c, 3.2)

    # ---- etiquetas ----
    s += tag(
        *P(212, 186, 24),
        42,
        330,
        "ESP32-C3",
        "cerebro + radio ESP-NOW",
        accent="#14202b",
    )
    s += tag(
        *P(415, 72, 26),
        585,
        88,
        "MPU6050 (IMU)",
        "I²C · SDA=GPIO1 · SCL=GPIO10 · DLPF 44 Hz",
        accent="#173c6c",
        align="end",
    )
    s += tag(
        *P(417, 196, 26),
        930,
        470,
        "Divisor VBAT",
        "100k/100k + 100 nF → GPIO0 (21 µA)",
        accent="#0f4048",
        align="end",
    )
    s += tag(*P(86, 88, 30), 42, 96, "LED + 330 Ω", "GPIO4 · 3.9 mA", accent="#a94437")
    s += tag(
        *P(90, 122, 26),
        42,
        186,
        "PWM motor",
        "GPIO3 → MOSFET AO3400A",
        accent="#a56416",
    )
    s += tag(
        *P(126, 208, 26),
        42,
        500,
        "Servos ELEV/RUD/AIL",
        "GPIO5 / GPIO6 / GPIO7 · 50 Hz",
        accent="#1e4a7d",
    )
    s += f"<text x='442' y='205' text-anchor='middle' font-family='system-ui, sans-serif' font-size='11' font-weight='700' fill='{PAL['v33']}'>ESP-NOW</text>"

    s += legend(
        [
            (PAL["i2c_sda"], "I²C SDA / SCL", 150),
            (PAL["vbat_sense"], "ADC VBAT", 120),
            (PAL["v33"], "3.3 V", 90),
            (PAL["gnd"], "GND", 80),
            (PAL["sig"], "PWM / señal", 130),
        ],
        H - 26,
    )
    write_svg("11_control_iso", W, H, s)


def write_svg(name: str, w: int, h: int, body: str) -> None:
    svg = (
        f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {w} {h}' width='{w}' height='{h}'>"
        f"{body}</svg>\n"
    )
    (OUT / f"{name}.svg").write_text(svg, encoding="utf-8")


if __name__ == "__main__":
    gen_10_potencia()
    gen_11_control()
    print("Generados 2 diagramas isométricos SVG en", OUT)
