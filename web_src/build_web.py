"""Ensambla AeroLab_Web_v04.html (100% autocontenido y legible) desde web_src/ y diagramas SVG."""

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB_SRC = ROOT / "web_src"
DIAG = ROOT / "Anexos_tecnicos" / "diagramas"
OUT_HTML = ROOT / "AeroLab_Web_v04.html"
DOCS = ROOT / "docs"

TOP_URI_FILE = WEB_SRC / "top_plane_uri.txt"
top_uri = TOP_URI_FILE.read_text(encoding="utf-8").strip()

schematics = {
    "led": (DIAG / "04_led.svg").read_text(encoding="utf-8"),
    "divisor": (DIAG / "05_divisor.svg").read_text(encoding="utf-8"),
    "mosfet": (DIAG / "06_motor_brushed.svg").read_text(encoding="utf-8"),
    "pinout": (DIAG / "07_pinout_esp32c3.svg").read_text(encoding="utf-8"),
    "brownout": (DIAG / "08_brownout.svg").read_text(encoding="utf-8"),
    "buckboost": (DIAG / "09_buckboost.svg").read_text(encoding="utf-8"),
    "potencia_iso": (DIAG / "10_potencia_iso.svg").read_text(encoding="utf-8"),
    "control_iso": (DIAG / "11_control_iso.svg").read_text(encoding="utf-8"),
}

schem_js = (
    f"const TOP_PLANE_SVG_DATA_URI = {json.dumps(top_uri)};\n"
    f"const EMBEDDED_SCHEMATICS = {json.dumps(schematics, ensure_ascii=False)};\n"
)

tpl = (WEB_SRC / "template.html").read_text(encoding="utf-8")
css = (WEB_SRC / "styles.css").read_text(encoding="utf-8")
data_js = (WEB_SRC / "data.js").read_text(encoding="utf-8")
sim_js = (WEB_SRC / "sim_data.js").read_text(encoding="utf-8")
app_js = (WEB_SRC / "app.js").read_text(encoding="utf-8")
sim3d_js = (WEB_SRC / "sim3d.js").read_text(encoding="utf-8")
flight_js = (WEB_SRC / "sim_flight.js").read_text(encoding="utf-8")
lab_extra_js = (WEB_SRC / "lab_extra.js").read_text(encoding="utf-8")

html = (
    tpl.replace("/*__STYLES__*/", css)
    .replace("/*__SCHEMATICS__*/", schem_js)
    .replace("/*__DATA__*/", data_js + "\n" + sim_js)
    .replace("/*__APP__*/", app_js + "\n" + flight_js + "\n" + sim3d_js + "\n" + lab_extra_js)
)

OUT_HTML.write_text(html, encoding="utf-8")
DOCS.mkdir(exist_ok=True)
(DOCS / "index.html").write_text(html, encoding="utf-8")
pdf_src = ROOT / "AeroLab_Manual_v04.pdf"
if pdf_src.exists():
    shutil.copy2(pdf_src, DOCS / pdf_src.name)
print(
    f"Generado {OUT_HTML} ({OUT_HTML.stat().st_size / 1024:.1f} KB, {len(html.splitlines())} líneas legibles)"
)
