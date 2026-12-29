"""Ensambla AeroLab_Web_v04.html (100% autocontenido y legible) desde web_src/ y diagramas SVG."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB_SRC = ROOT / "web_src"
DIAG = ROOT / "Anexos_tecnicos" / "diagramas"
OUT_HTML = ROOT / "AeroLab_Web_v04.html"

# Extract the clean top-down airplane SVG data URI from v03 (or fallback)
OLD_HTML = ROOT / "AeroLab_Web_v03.html"
TOP_URI_FILE = WEB_SRC / "top_plane_uri.txt"

if OLD_HTML.exists() and not TOP_URI_FILE.exists():
    m = re.search(r"(data:image/svg\+xml;base64,[A-Za-z0-9+/=]+)", OLD_HTML.read_text(encoding="utf-8"))
    if m:
        TOP_URI_FILE.write_text(m.group(1), encoding="utf-8")

top_uri = TOP_URI_FILE.read_text(encoding="utf-8").strip()

schematics = {
    "led": (DIAG / "04_led.svg").read_text(encoding="utf-8"),
    "divisor": (DIAG / "05_divisor.svg").read_text(encoding="utf-8"),
    "mosfet": (DIAG / "06_motor_brushed.svg").read_text(encoding="utf-8"),
    "pinout": (DIAG / "07_pinout_esp32c3.svg").read_text(encoding="utf-8"),
}

schem_js = (
    f"const TOP_PLANE_SVG_DATA_URI = {json.dumps(top_uri)};\n"
    f"const EMBEDDED_SCHEMATICS = {json.dumps(schematics, ensure_ascii=False)};\n"
)

tpl = (WEB_SRC / "template.html").read_text(encoding="utf-8")
css = (WEB_SRC / "styles.css").read_text(encoding="utf-8")
data_js = (WEB_SRC / "data.js").read_text(encoding="utf-8")
app_js = (WEB_SRC / "app.js").read_text(encoding="utf-8")

html = (
    tpl.replace("/*__STYLES__*/", css)
       .replace("/*__SCHEMATICS__*/", schem_js)
       .replace("/*__DATA__*/", data_js)
       .replace("/*__APP__*/", app_js)
)

OUT_HTML.write_text(html, encoding="utf-8")
print(f"Generado {OUT_HTML} ({OUT_HTML.stat().st_size / 1024:.1f} KB, {len(html.splitlines())} líneas legibles)")
