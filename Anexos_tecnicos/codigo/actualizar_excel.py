"""Generador reproducible de Anexos_tecnicos/Compras_y_balance.xlsx (AeroLab v0.4).

Conserva exactamente la paleta, formatos numéricos y convención de colores
(azul = entradas editables, negro = fórmulas dinámicas) del libro original,
añade la comparativa completa de Rutas RC (incluyendo el helicóptero ULTRAX RC
de Tiendas 3B y la Ruta Comercial 1S real con receptor FS2A), y unifica los
parámetros físicos con dimensionar.py, Web y Manual PDF.
"""
from pathlib import Path
from xml.sax.saxutils import escape
import zipfile

ROOT = Path(__file__).resolve().parents[1]
XLSX_PATH = ROOT / "Compras_y_balance.xlsx"

# Style indices matching xl/styles.xml:
# 1: Header (#173D51 fill, bold white)
# 2: Text / label (slate #53616A, wrap)
# 3: Input number (blue #1755A5)
# 4: Input currency "$#,##0.00" (blue #1755A5)
# 5: Formula currency "$#,##0.00" (black)
# 6: Formula general number (black)
# 7: Formula 2-decimal "0.00" (black)
# 8: Input percent "0.0%" (blue #1755A5)
# 9: Formula percent "0.0%" (black)


def col_letter(idx: int) -> str:
    res = ""
    while idx > 0:
        idx, rem = divmod(idx - 1, 26)
        res = chr(65 + rem) + res
    return res


def cell_xml(r_idx: int, c_idx: int, kind: str, val, style: int, cached=None) -> str:
    ref = f"{col_letter(c_idx)}{r_idx}"
    if kind == "str":
        return f'<c r="{ref}" s="{style}" t="inlineStr"><is><t>{escape(str(val))}</t></is></c>'
    if kind == "num":
        return f'<c r="{ref}" s="{style}" t="n"><v>{val}</v></c>'
    if kind == "f":
        v_tag = f"<v>{cached}</v>" if cached is not None else ""
        return f'<c r="{ref}" s="{style}"><f>{escape(str(val))}</f>{v_tag}</c>'
    if kind == "f_str":
        v_tag = f"<v>{escape(str(cached))}</v>" if cached is not None else ""
        return f'<c r="{ref}" s="{style}" t="str"><f>{escape(str(val))}</f>{v_tag}</c>'
    return f'<c r="{ref}" s="{style}"/>'


def build_sheet(cols_widths: list[float], rows_data: list[tuple[int, list[tuple[str, object, int, object]]]], hyperlinks: list[tuple[str, str]] | None = None) -> tuple[str, str]:
    max_r = len(rows_data)
    max_c = max(len(r[1]) for r in rows_data)
    dim = f"A1:{col_letter(max_c)}{max_r}"
    cols_xml = "".join(
        f'<col width="{w}" customWidth="1" min="{i}" max="{i}"/>'
        for i, w in enumerate(cols_widths, start=1)
    )
    rows_xml = []
    for r_i, (ht, cells) in enumerate(rows_data, start=1):
        c_xml = "".join(cell_xml(r_i, c_i, k, v, s, cached) for c_i, (k, v, s, cached) in enumerate(cells, start=1))
        rows_xml.append(f'<row r="{r_i}" ht="{ht}" customHeight="1">{c_xml}</row>')

    hl_xml = ""
    rels_xml = ""
    if hyperlinks:
        hl_items = []
        rel_items = []
        for idx, (cell_ref, url) in enumerate(hyperlinks, start=1):
            rid = f"rId{idx}"
            hl_items.append(
                f'<hyperlink xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ref="{cell_ref}" r:id="{rid}"/>'
            )
            rel_items.append(
                f'<Relationship Type="http://schemas.openxmlformats.org/officeDocument/office/2006/relationships/hyperlink" '
                f'Target="{escape(url)}" TargetMode="External" Id="{rid}"/>'
            )
        hl_xml = f"<hyperlinks>{''.join(hl_items)}</hyperlinks>"
        rels_xml = (
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            + "".join(
                f'<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="{escape(url)}" TargetMode="External" Id="rId{idx}"/>'
                for idx, (_, url) in enumerate(hyperlinks, start=1)
            )
            + "</Relationships>"
        )

    sheet_xml = (
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/><pageSetUpPr/></sheetPr>'
        f'<dimension ref="{dim}"/>'
        '<sheetViews><sheetView showGridLines="0" workbookViewId="0">'
        '<pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/>'
        '<selection pane="topRight"/><selection pane="bottomLeft"/>'
        '<selection pane="bottomRight" activeCell="A1" sqref="A1"/>'
        '</sheetView></sheetViews>'
        '<sheetFormatPr baseColWidth="8" defaultRowHeight="15"/>'
        f"<cols>{cols_xml}</cols>"
        f"<sheetData>{''.join(rows_xml)}</sheetData>"
        f'<autoFilter ref="{dim}"/>'
        f"{hl_xml}"
        '<pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/>'
        "</worksheet>"
    )
    return sheet_xml, rels_xml


COMPRAS_ITEMS = [
    ("1", "ESP32 DevKit TX", 1, 199.00, 199.00, 0.0, "Precio publicado", "https://www.steren.com.mx/placa-de-programacion-tipo-esp32.html?resenas=todas", "Steren; mando en tierra"),
    ("1", "Joystick ARD-358", 2, 29.00, 29.00, 0.0, "Precio publicado", "https://www.steren.com.mx/joystick.html", "Alimentar a 3.3 V; calibrar ADC y ventana de falla"),
    ("1", "Potenciómetro 10 kΩ lineal", 1, 10.00, 25.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=10k%20linear%20potentiometer", "Gas sin resorte + pull-down 100k de seguridad"),
    ("1", "Interruptor de armado + caja + cable USB", 1, 35.00, 85.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=toggle%20switch%20project%20box%20USB%20cable", "Incluye switch Dual-Rate opcional y sujeción TX"),
    ("1", "Power bank USB 5 V (si no se tiene)", 1, 80.00, 180.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=5V%20USB%20power%20bank", "Solo transmisor; verificar que no corte por bajo consumo"),
    ("1", "ESP32-C3 SuperMini RX sin headers", 1, 86.16, 129.00, 2.0, "Precio publicado / peso estimado", "https://www.mercadolibre.com.mx/placa-de-desarrollo-esp32-c3-esp32-develop/p/MLM2063845204", "Habilitar USB CDC On Boot; respetar pinout unificado"),
    ("1", "Buck-boost 3.3 V ≥ 600 mA", 1, 45.00, 190.00, 1.5, "Estimación / ref. Pololu S7V8F3", "https://www.pololu.com/product/2122/", "Indispensable en 1S con ESP32-C3; no usar AMS1117"),
    ("1", "Microservo 1S PA030120-01 o equivalente", 2, 70.00, 150.00, 1.7, "Estimación / ficha verificada", "https://en.pz-servos.com/products_detail1/7.html", "PWM 50 Hz 1000-2000 µs, operación 2.8-4.2 V"),
    ("1", "Motor coreless 8520 1S + hélice emparejada", 1, 45.00, 100.00, 6.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=8520%20brushed%20motor%201S%20RC%20plane%20propeller", "Verificar curva empuje/corriente; masa conjunta"),
    ("1", "Hélice de repuesto idéntica", 1, 10.00, 30.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=8520%20RC%20airplane%20propeller%20spare", "Repuesto en tierra"),
    ("1", "Etapa MOSFET AO3400A + Schottky + C_bulk 220µF", 1, 25.00, 65.00, 2.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=AO3400A%20MOSFET%20SS34%20diode%20220uF%20capacitor", "Incluye Rg 100Ω, Rpd 100kΩ, C1 100nF y C_bulk 220µF"),
    ("1", "LiPo 1S 250 mAh ≥25C alta descarga", 1, 65.00, 140.00, 7.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=1S%20250mAh%2025C%20LiPo%20RC%20airplane", "4.2 V máx.; verificar polaridad real del conector"),
    ("1", "Cargador 1S 4.2 V 100–250 mA", 1, 45.00, 100.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=1S%20lipo%20charger%20200mA%204.2V%20micro%20RC", "No cargar a 1 A celdas de 250 mAh; máx. 1C (250 mA)"),
    ("1", "Conectores, switch maestro, cable 24-30 AWG", 1, 25.00, 55.00, 1.5, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=JST%20PH%202.0%20connector%20silicone%20wire%2026AWG", "Corte maestro antes de todo el bus BAT+ y divisor"),
    ("1", "Varillas acero/carbono, horns, cinta bisagra, foam-safe", 1, 45.00, 85.00, 4.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=micro%20rc%20plane%20control%20horns%20pushrods%20foam%20safe%20glue", "No usar cianoacrilato común en poliestireno/EPS"),
    ("1", "Planeador de espuma EPP 30–50 cm (si ya existe, $0)", 1, 0.00, 80.00, 20.0, "Estimación / ejemplo", "https://www.aliexpress.com/wholesale?SearchText=48cm%20EPP%20throwing%20glider", "Preferir espuma EPP flexible sobre EPS quebradizo"),
    ("2", "Microservo 1S adicional (alerones)", 1, 70.00, 150.00, 1.7, "Estimación", "https://en.pz-servos.com/products_detail1/7.html", "1 servo central con torque-rods o 2 independientes"),
    ("2", "Varillas y horns adicionales para alerones", 1, 25.00, 55.00, 2.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=micro%20RC%20plane%20linkage%20control%20horn", "Revalidar CG, rigidez torsional y consumo pico"),
    ("3", "IMU MPU6050 breakout ligero (GY-521)", 1, 30.00, 80.00, 2.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=MPU6050%20GY-521%20module", "I²C 3.3 V en GPIO1/GPIO10; activar DLPF 44 Hz"),
    ("3", "Placa ESP32-S3 para banco / avión mayor (madflight)", 1, 120.00, 250.00, 0.0, "Estimación", "https://madflight.com/Getting-Started/", "No embarcada en avión de 45 cm; plataforma etapa avanzada"),
    ("3", "Cableado 30 AWG, divisor VBAT 100k/100k y espuma IMU", 1, 25.00, 60.00, 1.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=silicone%20wire%2030AWG%20foam%20tape", "Montar IMU cerca del CG y aislada de vibración"),
    ("Herramientas", "Cautín Steren CAU-115A + soldadura", 1, 199.00, 199.00, 0.0, "Precio publicado", "https://www.steren.com.mx/cautin-economico-tipo-lapiz-de-35-watts-con-accesorios.html", "Uso exclusivo adulto con ventilación y soporte"),
    ("Herramientas", "Multímetro digital", 1, 100.00, 250.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=digital%20multimeter", "Continuidad, voltaje bajo carga y corriente"),
    ("Herramientas", "Báscula 0.1 g y regla milimétrica", 1, 100.00, 220.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=0.1g%20digital%20scale", "Indispensable desde Fase 0"),
    ("Herramientas", "Cutter, pinzas, gafas seguridad, bolsa ignífuga LiPo", 1, 100.00, 250.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=precision%20hobby%20knife%20safety%20glasses%20lipo%20bag", "Protección ocular obligatoria en banco de hélice"),
    ("Alternativa RC", "Radio FlySky FS-i6X 2.4 GHz AFHDS 2A (kit)", 1, 1150.00, 1299.00, 0.0, "Precio mercado MX", "https://www.mercadolibre.com.mx/ofertas?q=flysky+fs-i6x", "Receptor FS-iA6B incluido (~15g, 4-6.5V) se guarda para aviones 2S+"),
    ("Alternativa RC", "Micro-receptor FS2A 4CH PWM (AFHDS 2A, 1S 3.3-10V)", 1, 120.00, 190.00, 0.9, "Estimación mercado MX/AliExpress", "https://www.aliexpress.com/wholesale?SearchText=FS2A%204CH%20AFHDS%202A%20receiver", "Opera directo en LiPo 1S sin Buck-Boost; alcance >300 m"),
    ("Alternativa RC", "Micro-ESC brushed 1S 5A (PWM estándar)", 1, 65.00, 110.00, 1.2, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=1S%205A%20micro%20brushed%20ESC", "Conecta entre canal 3 del FS2A y motor 8520"),
    ("Alternativa RC", "4 pilas AA (alcalinas o NiMH recargables)", 1, 40.00, 80.00, 0.0, "Estimación", "https://www.aliexpress.com/wholesale?SearchText=AA%20rechargeable%20batteries", "Alimentación del transmisor FlySky"),
    ("Juguete 3B", "Helicóptero plástico Tiendas 3B (ULTRAX RC / temporada)", 1, 129.00, 199.00, 0.0, "Referencia tienda física MX", "https://www.tiendas3b.com/", "NO apto como radio de avión exterior (sin salidas servo, alcance interior/IR); útil para vuelo indoor o autopsia 1S"),
]


def make_sheet1():
    headers = [
        "Etapa", "Pieza / modelo", "Cant.", "MXN mín/u", "MXN máx/u",
        "g/u avión", "MXN mín total", "MXN máx total", "g avión",
        "Evidencia", "Enlace / búsqueda", "Criterio",
    ]
    rows = [(32, [("str", h, 1, None) for h in headers])]
    links = []
    for idx, item in enumerate(COMPRAS_ITEMS, start=2):
        et, name, qty, lo, hi, g, ev, url, note = item
        rows.append((34, [
            ("str", et, 2, None),
            ("str", name, 2, None),
            ("num", qty, 3, None),
            ("num", lo, 4, None),
            ("num", hi, 4, None),
            ("num", g, 3, None),
            ("f", f"C{idx}*D{idx}", 5, round(qty * lo, 2)),
            ("f", f"C{idx}*E{idx}", 5, round(qty * hi, 2)),
            ("f", f"C{idx}*F{idx}", 6, round(qty * g, 2)),
            ("str", ev, 2, None),
            ("str", url, 3, None),
            ("str", note, 2, None),
        ]))
        links.append((f"K{idx}", url))
    widths = [16, 46, 8, 14, 14, 12, 15, 15, 11, 26, 44, 52]
    return build_sheet(widths, rows, links)


def make_sheet2():
    headers = ["Presupuesto incremental · MXN", "Mínimo", "Máximo", "Masa avión (g)", "Notas"]
    rows = [(32, [("str", h, 1, None) for h in headers])]
    stages = [
        ("1", "Ruta DIY Etapa 1 completa (TX+RX+motor+batería+estructura; sin flete)"),
        ("2", "Incremento Etapa 2: cuarto canal (alerones)"),
        ("3", "Incremento Etapa 3: estabilización IMU + telemetría (S3 en banco)"),
        ("Herramientas", "Inversión única de taller (cautín, multímetro, báscula 0.1 g, EPP)"),
        ("Alternativa RC", "Solo bloque de radio comercial 1S (FS-i6X + FS2A 0.9g + ESC 1S + pilas)"),
        ("Juguete 3B", "Referencia helicóptero Tiendas 3B (solo vuelo indoor / disección; no sumar)"),
    ]
    sums = {}
    for st, _ in stages:
        lo_s = round(sum(it[2] * it[3] for it in COMPRAS_ITEMS if it[0] == st), 2)
        hi_s = round(sum(it[2] * it[4] for it in COMPRAS_ITEMS if it[0] == st), 2)
        g_s = round(sum(it[2] * it[5] for it in COMPRAS_ITEMS if it[0] == st), 2)
        sums[st] = (lo_s, hi_s, g_s)

    for r_idx, (st, note) in enumerate(stages, start=2):
        lo_s, hi_s, g_s = sums[st]
        rows.append((34, [
            ("str", st, 2, None),
            ("f", f"SUMIF(Compras!A2:A31,A{r_idx},Compras!G2:G31)", 5, lo_s),
            ("f", f"SUMIF(Compras!A2:A31,A{r_idx},Compras!H2:H31)", 5, hi_s),
            ("f", f"SUMIF(Compras!A2:A31,A{r_idx},Compras!I2:I31)", 7, g_s),
            ("str", note, 2, None),
        ]))
    diy_lo = round(sums["1"][0] + sums["2"][0] + sums["3"][0], 2)
    diy_hi = round(sums["1"][1] + sums["2"][1] + sums["3"][1], 2)
    diy_g = round(sums["1"][2] + sums["2"][2] + sums["3"][2], 2)
    rows.append((34, [
        ("str", "Acumulado DIY Etapas 1–3", 2, None),
        ("f", "SUM(B2:B4)", 5, diy_lo),
        ("f", "SUM(C2:C4)", 5, diy_hi),
        ("f", "SUM(D2:D4)", 7, diy_g),
        ("str", "Excluye herramientas, radio comercial y juguete 3B", 2, None),
    ]))
    # Replace rows 2..8 (indices 0..6 in COMPRAS_ITEMS) and row 12 (index 10) with Alternativa RC
    rep_idxs = list(range(0, 7)) + [10]
    rep_lo = sum(COMPRAS_ITEMS[i][2] * COMPRAS_ITEMS[i][3] for i in rep_idxs)
    rep_hi = sum(COMPRAS_ITEMS[i][2] * COMPRAS_ITEMS[i][4] for i in rep_idxs)
    rep_g = sum(COMPRAS_ITEMS[i][2] * COMPRAS_ITEMS[i][5] for i in rep_idxs)
    rc_lo = round(sums["1"][0] - rep_lo + sums["Alternativa RC"][0], 2)
    rc_hi = round(sums["1"][1] - rep_hi + sums["Alternativa RC"][1], 2)
    rc_g = round(sums["1"][2] - rep_g + sums["Alternativa RC"][2], 2)
    rows.append((36, [
        ("str", "Avión Etapa 1 con Radio Comercial 1S", 2, None),
        ("f", "B2-SUM(Compras!G2:G8)-Compras!G12+B6", 5, rc_lo),
        ("f", "C2-SUM(Compras!H2:H8)-Compras!H12+C6", 5, rc_hi),
        ("f", "D2-SUM(Compras!I2:I8)-Compras!I12+D6", 7, rc_g),
        ("str", "Reemplaza TX DIY + ESP32-C3 + Buck-Boost + MOSFET por FlySky FS-i6X + FS2A 1S + ESC 1S (¡ahorra 3.4 g en vuelo!)", 2, None),
    ]))
    pb_lo = COMPRAS_ITEMS[4][2] * COMPRAS_ITEMS[4][3]
    pb_hi = COMPRAS_ITEMS[4][2] * COMPRAS_ITEMS[4][4]
    rows.append((34, [
        ("str", "Etapa 1 DIY sin power bank", 2, None),
        ("f", "B2-Compras!G6", 5, round(sums["1"][0] - pb_lo, 2)),
        ("f", "C2-Compras!H6", 5, round(sums["1"][1] - pb_hi, 2)),
        ("f", "D2", 7, sums["1"][2]),
        ("str", "Si ya cuentas con batería USB estable para el mando en tierra", 2, None),
    ]))
    rows.append((34, [
        ("str", "Referencia presupuesto Etapa 1", 2, None),
        ("num", 1000.0, 4, None),
        ("num", 1000.0, 4, None),
        ("str", "", 2, None),
        ("str", "Umbral orientativo de comparación (no incluye envíos)", 2, None),
    ]))
    rows.append((34, [
        ("str", "Margen DIY Etapa 1 vs $1,000", 2, None),
        ("f", "B11-B2", 5, round(1000.0 - sums["1"][0], 2)),
        ("f", "C11-C2", 5, round(1000.0 - sums["1"][1], 2)),
        ("str", "", 2, None),
        ("str", "Positivo = debajo de $1,000; negativo = excedente", 2, None),
    ]))
    return build_sheet([36, 17, 17, 18, 72], rows)


def make_sheet3():
    headers = ["Componente (ejemplo Etapa 1C DIY)", "Masa g", "x mm desde borde ataque CMA", "Momento g·mm", "Nota"]
    rows = [(32, [("str", h, 1, None) for h in headers])]
    parts = [
        ("Estructura espuma", 20.0, 27.0, "CG original medido en Fase 0 antes de cortar"),
        ("Motor 8520 + hélice", 6.0, -60.0, "En nariz (delante del borde de ataque => x negativo)"),
        ("Receptor ESP32-C3", 2.0, 20.0, "Cerca del borde de ataque bajo el ala"),
        ("Buck-boost 3.3 V", 1.5, 20.0, "Junto al receptor (se omite en Ruta Comercial FS2A 1S)"),
        ("Microservos x2", 3.4, 30.0, "Centrados cerca del CG; evitar cola"),
        ("Etapa MOSFET + C_bulk", 2.0, 0.0, "Cerca del motor y batería con cables cortos"),
        ("LiPo 1S 250 mAh", 7.0, 5.0, "Pieza móvil principal para ajustar el CG sin lastre"),
        ("Conectores y switch maestro", 1.5, 10.0, "Corte general antes del bus BAT+ y divisor"),
        ("Varillaje, horns y soporte", 4.0, 35.0, "Pesar varillas, bisagras y adhesivo aplicados"),
    ]
    for idx, (name, m, x, note) in enumerate(parts, start=2):
        rows.append((32, [
            ("str", name, 2, None),
            ("num", m, 3, None),
            ("num", x, 3, None),
            ("f", f"B{idx}*C{idx}", 7, round(m * x, 2)),
            ("str", note, 2, None),
        ]))
    calc_rows = [
        ("TOTAL", ("f", "SUM(B2:B10)", 7, 47.4), ("str", "", 2, None), ("f", "SUM(D2:D10)", 7, 542.0), "Masa total en orden de vuelo Etapa 1C"),
        ("CG longitudinal resultante (mm)", ("f", "IF(B11>0,D11/B11,0)", 7, 11.43), ("str", "", 2, None), ("str", "", 2, None), "Confirmar siempre en balancín físico"),
        ("Cuerda media aerodinámica CMA (mm)", ("num", 85.0, 3, None), ("str", "", 2, None), ("str", "", 2, None), "85 mm (p. ej. raíz 100 mm / punta 70 mm)"),
        ("Envergadura b (mm)", ("num", 450.0, 3, None), ("str", "", 2, None), ("str", "", 2, None), "Medida de punta a punta"),
        ("Área alar real S (dm²)", ("num", 3.825, 3, None), ("str", "", 2, None), ("str", "", 2, None), "0.5 * b * (cr + ct) / 10000"),
        ("CG objetivo (% CMA)", ("num", 0.27, 8, None), ("str", "", 2, None), ("str", "", 2, None), "Hipótesis inicial entrenador (25–30%); manda el planeo"),
        ("CG objetivo (mm)", ("f", "B13*B16", 7, 22.95), ("str", "", 2, None), ("str", "", 2, None), "Distancia detrás del borde de ataque de la CMA"),
        ("CG actual (% CMA)", ("f", "IF(B13>0,B12/B13,0)", 9, 0.1345), ("str", "", 2, None), ("str", "", 2, None), "13.5% está muy adelantado si la batería queda en x=5 mm"),
        ("Posición teórica batería para objetivo (mm)", ("f", "IF(B8>0,(B11*B17-(D11-D8))/B8,0)", 7, 82.98), ("str", "", 2, None), ("str", "", 2, None), "Si no cabe en cabina, acercar motor al ala o retrasar servos"),
        ("Carga alar (g/dm²)", ("f", "IF(B15>0,B11/B15,0)", 7, 12.39), ("str", "", 2, None), ("str", "", 2, None), "Vacío: 5.23 g/dm²; vigilar <13–15 g/dm² en 45 cm"),
        ("Alargamiento geométrico AR", ("f", "IF(B15>0,(B14/100)^2/B15,0)", 7, 5.29), ("str", "", 2, None), ("str", "", 2, None), "AR = b² / S; gobierna la resistencia inducida"),
        ("Empuje estático medido (gf)", ("num", 25.0, 3, None), ("str", "", 2, None), ("str", "", 2, None), "Medir en banco con báscula; nunca sostener en mano"),
        ("Relación empuje / peso (T/W)", ("f", "IF(B11>0,B22/B11,0)", 7, 0.53), ("str", "", 2, None), ("str", "", 2, None), "0.50–0.80 ideal para entrenador con ascenso cómodo"),
        ("CLmáx estimado", ("num", 0.90, 3, None), ("str", "", 2, None), ("str", "", 2, None), "Unificado en PDF, Web y dimensionar.py"),
        ("Densidad del aire ρ (kg/m³)", ("num", 1.20, 3, None), ("str", "", 2, None), ("str", "", 2, None), "1.225 mar | 1.05 Bajío | 0.98 CDMX"),
        ("Velocidad de pérdida estimada Vs (m/s)", ("f", "IF(AND(B15>0,B24>0,B25>0),SQRT(2*B11/1000*9.81/(B25*B15/100*B24)),0)", 7, 4.74), ("str", "", 2, None), ("str", "", 2, None), "En CDMX (ρ=0.98) sube a 5.25 m/s (+11%)"),
        ("Corriente media en crucero mixto (A)", ("num", 1.40, 3, None), ("str", "", 2, None), ("str", "", 2, None), "Unificado con Web, PDF y dimensionar.py"),
        ("Capacidad nominal LiPo (mAh)", ("num", 250.0, 3, None), ("str", "", 2, None), ("str", "", 2, None), "LiPo 1S alta descarga (≥25C)"),
        ("Fracción utilizable segura", ("num", 0.80, 8, None), ("str", "", 2, None), ("str", "", 2, None), "Dejar 20% reserva para proteger la celda (≥3.5 V reposo)"),
        ("Autonomía teórica (min)", ("f", "IF(B27>0,B28/1000*B29/B27*60,0)", 7, 8.57), ("str", "", 2, None), ("str", "", 2, None), "Tiempo orientativo a crucero parcial"),
    ]
    for label, c_b, c_c, c_d, note in calc_rows:
        rows.append((32, [("str", label, 2, None), c_b, c_c, c_d, ("str", note, 2, None)]))
    return build_sheet([38, 16, 25, 18, 58], rows)


def make_sheet4_rutas_rc():
    headers = [
        "Opción de Radio Control",
        "Avión Etapa 1 mín (MXN)",
        "Avión Etapa 1 máx (MXN)",
        "Masa avión (g)",
        "Alcance exterior típico",
        "Salidas Servo 50 Hz",
        "Qué enseña / Ventaja clave",
        "Veredicto técnico AeroLab",
    ]
    rows = [(34, [("str", h, 1, None) for h in headers])]
    rows.append((42, [
        ("str", "Ruta A · DIY AeroLab (ESP32 TX + ESP32-C3 RX ESP-NOW)", 2, None),
        ("f", "Resumen!B2", 5, 913.16),
        ("f", "Resumen!C2", 5, 1821.00),
        ("f", "Resumen!D2", 7, 47.4),
        ("str", "40–80 m (línea de vista limpia)", 2, None),
        ("str", "Sí (3–4 canales PWM + telemetría)", 2, None),
        ("str", "Máximo aprendizaje de programación, ADC, PWM, protocolos RF, failsafe e IMU", 2, None),
        ("str", "RECOMENDADA PARA APRENDER INGENIERÍA EN MESA. En vuelo exige prueba estricta de alcance y parque amplio.", 2, None),
    ]))
    rows.append((42, [
        ("str", "Ruta B · Comercial 1S (FlySky FS-i6X + micro-RX FS2A + ESC 1S)", 2, None),
        ("f", "Resumen!B9", 5, 1750.00),
        ("f", "Resumen!C9", 5, 2569.00),
        ("f", "Resumen!D9", 7, 44.0),
        ("str", "300–500+ m (AFHDS 2A salto frec.)", 2, None),
        ("str", "Sí (4 canales proporcionales + trims/expo)", 2, None),
        ("str", "Ahorra 3.4 g en el avión (no usa Buck-Boost), gimbals precisos, sirve en simulador PC y futuros aviones", 2, None),
        ("str", "LA MEJOR PARA VOLAR SEGURO Y REUTILIZAR. Inversión inicial mayor, cero dolores de cabeza de RF.", 2, None),
    ]))
    rows.append((42, [
        ("str", "Caso Tiendas 3B · Helicóptero plástico ULTRAX RC (temporada)", 2, None),
        ("f", "Resumen!B7", 5, 129.00),
        ("f", "Resumen!C7", 5, 199.00),
        ("str", "No aplica en exterior", 2, None),
        ("str", "8–15 m indoor (IR se ciega al sol / RF corta)", 2, None),
        ("str", "NO (solo puentes H para micromotores con engranes)", 2, None),
        ("str", "Muy barato; ideal para practicar suavidad de gas en sala o diseccionar batería 3.7V, engranes y giróscopo", 2, None),
        ("str", "NO USAR COMO RADIO DONANTE DE AVIÓN EXTERIOR. Sin servos, sin elevador proporcional y riesgo de pérdida al sol.", 2, None),
    ]))
    rows.append((42, [
        ("str", "Ruta C · Avión espuma donante 2CH exterior (tipo FX-801 / Z50)", 2, None),
        ("num", 380.00, 4, None),
        ("num", 680.00, 4, None),
        ("num", 38.0, 3, None),
        ("str", "80–120 m (2.4 GHz propietario)", 2, None),
        ("str", "No (vira por empuje diferencial de 2 motores)", 2, None),
        ("str", "Permite volar rápido en parque con bajo presupuesto; electrónica ya ajustada de fábrica", 2, None),
        ("str", "Válida para volar rápido a bajo costo, pero NO enseña superficies de control (elevador/timón/alerones).", 2, None),
    ]))
    rows.append((42, [
        ("str", "Ruta D · Estándar abierto Pro (RadioMaster Pocket ELRS 2.4 GHz)", 2, None),
        ("num", 2100.00, 4, None),
        ("num", 2950.00, 4, None),
        ("num", 47.5, 3, None),
        ("str", ">1,000 m (ExpressLRS + telemetría)", 2, None),
        ("str", "Sí (receptores PWM ER4/EPW5; piden 4.5-8.4V)", 2, None),
        ("str", "Estándar actual en drones FPV y aeromodelismo avanzado, gimbals Hall y EdgeTX", 2, None),
        ("str", "Excelente a futuro para aviones 2S+/drones; en micro-1S sub-50g el RX requiere booster 5V y pesa un poco más.", 2, None),
    ]))
    return build_sheet([40, 18, 18, 16, 26, 28, 46, 52], rows)


def make_sheet5_bitacora():
    headers = ["Fecha", "Fase", "Prueba", "Criterio de aceptación", "Medición / resultado", "Estado", "Único cambio siguiente"]
    rows = [(32, [("str", h, 1, None) for h in headers])]
    items = [
        ("0", "Planeo libre sin electrónica", "3 planeos rectos y suaves desde ~1.5 m; medir distancia L/D y CG original"),
        ("0", "Simulación gradual de carga", "Añadir plastilina/monedas en el CG hasta ~45-48 g sin flexión ni picado brusco"),
        ("1A", "Enlace, centrado y failsafe en mesa", "SIN hélice: servos sin saltos, corte <250 ms al apagar TX y prohibición de rearme solo"),
        ("1B", "Planeo controlado sin motor", "Elevador arriba al tirar stick; timón derecha al dar derecha; planeo recto controlado"),
        ("1C", "Potencia, empuje y anti-brownout", "Banco fijo con gafas: I_pico dentro de margen, V_mín >= 3.3 V moviendo servos+motor"),
        ("1C", "Prueba de alcance terrestre (Range Check)", ">=60-80 m en tierra con antena en peor orientación sin parpadeos ni cortes"),
        ("1C", "Primer vuelo supervisado", "Zona despejada legal (reglas AFAC), viento <10 km/h, lanzamiento contra el viento"),
        ("2", "Cuarto canal: alerones", "Alerones en oposición correcta, recorridos suaves (±35-45%), ala sin torsión"),
        ("3", "Estabilización IMU en banco", "DLPF activo, signo de corrección opuesto a la inclinación y switch inmediato a manual"),
    ]
    for f_id, test, crit in items:
        rows.append((34, [
            ("str", "", 2, None),
            ("str", f_id, 2, None),
            ("str", test, 2, None),
            ("str", crit, 2, None),
            ("str", "", 2, None),
            ("str", "Pendiente", 2, None),
            ("str", "", 2, None),
        ]))
    return build_sheet([14, 10, 32, 52, 28, 14, 34], rows)


def main() -> None:
    with zipfile.ZipFile(XLSX_PATH, "r") as zin:
        preserved = {
            name: zin.read(name)
            for name in ["docProps/core.xml", "xl/theme/theme1.xml", "xl/styles.xml", "_rels/.rels"]
        }

    s1_xml, s1_rels = make_sheet1()
    s2_xml, _ = make_sheet2()
    s3_xml, _ = make_sheet3()
    s4_xml, _ = make_sheet4_rutas_rc()
    s5_xml, _ = make_sheet5_bitacora()

    workbook_xml = (
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        "<workbookPr/><workbookProtection/>"
        '<bookViews><workbookView visibility="visible" minimized="0" showHorizontalScroll="1" '
        'showVerticalScroll="1" showSheetTabs="1" tabRatio="600" firstSheet="0" activeTab="0" autoFilterDateGrouping="1"/></bookViews>'
        "<sheets>"
        '<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="Compras" sheetId="1" state="visible" r:id="rId1"/>'
        '<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="Resumen" sheetId="2" state="visible" r:id="rId2"/>'
        '<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="Peso y CG" sheetId="3" state="visible" r:id="rId3"/>'
        '<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="Rutas RC" sheetId="4" state="visible" r:id="rId4"/>'
        '<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="Bitácora" sheetId="5" state="visible" r:id="rId5"/>'
        "</sheets>"
        '<calcPr calcId="124519" fullCalcOnLoad="1"/></workbook>'
    )

    wb_rels = (
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>'
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>'
        '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>'
        '<Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet5.xml"/>'
        '<Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
        '<Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>'
        "</Relationships>"
    )

    content_types = (
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/worksheets/sheet5.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>'
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
        '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
        "</Types>"
    )

    app_xml = (
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" '
        'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">'
        "<Application>AeroLab v0.4</Application></Properties>"
    )

    tmp_out = XLSX_PATH.with_suffix(".tmp.xlsx")
    with zipfile.ZipFile(tmp_out, "w", zipfile.ZIP_DEFLATED) as zout:
        for name, data in preserved.items():
            zout.writestr(name, data)
        zout.writestr("docProps/app.xml", app_xml)
        zout.writestr("[Content_Types].xml", content_types)
        zout.writestr("xl/workbook.xml", workbook_xml)
        zout.writestr("xl/_rels/workbook.xml.rels", wb_rels)
        zout.writestr("xl/worksheets/sheet1.xml", s1_xml)
        zout.writestr("xl/worksheets/_rels/sheet1.xml.rels", s1_rels)
        zout.writestr("xl/worksheets/sheet2.xml", s2_xml)
        zout.writestr("xl/worksheets/sheet3.xml", s3_xml)
        zout.writestr("xl/worksheets/sheet4.xml", s4_xml)
        zout.writestr("xl/worksheets/sheet5.xml", s5_xml)

    tmp_out.replace(XLSX_PATH)
    print("Generado:", XLSX_PATH)


if __name__ == "__main__":
    main()
