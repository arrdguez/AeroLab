"""Suite de validación cruzada AeroLab v0.4 (sin dependencias externas salvo pypdf opcional).

Ejecutar con:
    python3 -m unittest discover -s tests -v
"""
import json
import re
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "Anexos_tecnicos" / "codigo"))
import dimensionar  # noqa: E402


class TestAeroLabConsistencia(unittest.TestCase):
    def setUp(self) -> None:
        self.ref = json.loads(
            (ROOT / "Anexos_tecnicos" / "codigo" / "datos_referencia.json").read_text(encoding="utf-8")
        )

    def test_01_modelo_fisico_canonico(self) -> None:
        av = self.ref["avion_ejemplo"]
        ae = self.ref["aerodinamica"]
        po = self.ref["potencia_1s"]
        res = dimensionar.dimensionar(
            masa=av["masa_etapa_1c_g"],
            envergadura=av["envergadura_mm"],
            area=av["area_dm2"],
            clmax=ae["cl_max"],
            cd0=ae["cd0"],
            oswald_e=ae["oswald_e"],
            rho=ae["rho_ref_kg_m3"],
            motor=po["i_motor_pico_a"],
            servos=po["n_servos"],
            servo_pico=po["i_servo_pico_a"],
            logic_pico=po["i_logica_3v3_pico_a"],
            vbat=po["v_min_diseno"],
            voc=po["v_oc"],
            eta=po["eficiencia_buck_boost"],
            extra=po["i_extra_a"],
            mah=po["capacidad_mah"],
            media=po["i_media_crucero_a"],
            fraccion=po["fraccion_utilizable"],
            margen=po["margen_seguridad"],
            resistencia=po["resistencia_total_ohm"],
        )
        self.assertAlmostEqual(res["vs_m_s"], 4.74, places=2)
        self.assertAlmostEqual(res["carga_alar_g_dm2"], 12.39, places=2)
        self.assertAlmostEqual(res["i_pico_a"], 3.098, places=3)
        self.assertAlmostEqual(res["i_diseno_a"], 3.873, places=3)
        self.assertAlmostEqual(res["autonomia_min"], 8.57, places=2)
        self.assertAlmostEqual(res["caida_v"], 0.310, places=3)

        area_trap, cma_trap = dimensionar.calcular_geometria_trapezoidal(450.0, 100.0, 70.0)
        self.assertAlmostEqual(area_trap, 3.825, places=3)
        self.assertAlmostEqual(cma_trap, 85.88, places=2)

    def test_02_excel_sin_errores_y_paridad(self) -> None:
        xlsx = ROOT / "Anexos_tecnicos" / "Compras_y_balance.xlsx"
        self.assertTrue(xlsx.exists())
        ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
        error_tokens = {"#REF!", "#NAME?", "#VALUE!", "#DIV/0!", "#N/A", "Err:"}
        with zipfile.ZipFile(xlsx) as z:
            wb = ET.fromstring(z.read("xl/workbook.xml"))
            sheet_names = [el.attrib["name"] for el in wb.findall(".//s:sheet", ns)]
            self.assertEqual(sheet_names, ["Compras", "Resumen", "Peso y CG", "Rutas RC", "Bitácora"])

            for s_idx in range(1, 6):
                xml_txt = z.read(f"xl/worksheets/sheet{s_idx}.xml").decode("utf-8")
                for tok in error_tokens:
                    self.assertNotIn(tok, xml_txt, f"Error de fórmula {tok} en sheet{s_idx}")

            # Check canonical Vs (B26) and Flight Time (B30) in sheet3 (Peso y CG)
            s3 = ET.fromstring(z.read("xl/worksheets/sheet3.xml"))
            vals = {c.attrib["r"]: c.findtext("s:v", default="", namespaces=ns) for c in s3.findall(".//s:c", ns)}
            self.assertAlmostEqual(float(vals["B11"]), 47.40, places=2)
            self.assertAlmostEqual(float(vals["B26"]), 4.74, places=2)
            self.assertAlmostEqual(float(vals["B30"]), 8.57, places=2)

    def test_03_web_html_sintaxis_e_ids(self) -> None:
        html_path = ROOT / "AeroLab_Web_v04.html"
        self.assertTrue(html_path.exists())
        html = html_path.read_text(encoding="utf-8")
        m = re.search(r"<script>(.*)</script>", html, re.S)
        self.assertIsNotNone(m)
        script = m.group(1)

        html_ids = set(re.findall(r'id="([A-Za-z0-9_]+)"', html))
        dyn_ctrl_ids = set(re.findall(r"makeControl\('[^']+',\s*'([A-Za-z0-9_]+)'", script))
        dyn_meas_ids = {f"m_{fid}" for fid in ["span", "cr", "ct", "cma", "area", "mass", "origcg", "cabinMax", "notes"]}
        all_dom_ids = html_ids | dyn_ctrl_ids | dyn_meas_ids
        js_ids = set(re.findall(r"\$\('([A-Za-z0-9_]+)'\)", script))
        self.assertEqual(js_ids - all_dom_ids, set(), f"IDs ausentes en DOM: {js_ids - all_dom_ids}")

        with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as tf:
            tf.write(script)
            tmp_js = Path(tf.name)
        try:
            proc = subprocess.run(["node", "--check", str(tmp_js)], capture_output=True, text=True)
            self.assertEqual(proc.returncode, 0, proc.stderr)
        finally:
            tmp_js.unlink(missing_ok=True)

        for keyword in ["ULTRAX RC", "FS2A", "DLPF", "importfile", "wingcanvas"]:
            self.assertIn(keyword, html)

    def test_04_esquematicos_svg_presentes(self) -> None:
        diag = ROOT / "Anexos_tecnicos" / "diagramas"
        for name in ["04_led.svg", "05_divisor.svg", "06_motor_brushed.svg", "07_pinout_esp32c3.svg"]:
            p = diag / name
            self.assertTrue(p.exists(), f"Falta {name}")
            txt = p.read_text(encoding="utf-8")
            self.assertIn("<svg", txt)

    def test_05_firmware_seguridad_y_pinout_c3(self) -> None:
        fw = ROOT / "Anexos_tecnicos" / "firmware"
        tx = (fw / "TX" / "TX.ino").read_text(encoding="utf-8")
        rx = (fw / "RX" / "RX.ino").read_text(encoding="utf-8")
        imu = (fw / "IMU" / "IMU.ino").read_text(encoding="utf-8")

        self.assertIn("crc16_ccitt", tx)
        self.assertIn("crc16_ccitt", rx)
        self.assertIn("PIN_VBAT  = 0", rx)
        self.assertIn("PIN_MOTOR = 3", rx)
        self.assertIn("PIN_ELEV  = 5", rx)
        self.assertIn("CONFIG_IDF_TARGET_ESP32C3", imu)
        self.assertIn("PIN_SDA = 1", imu)
        self.assertIn("PIN_SCL = 10", imu)
        self.assertIn("writeReg(0x1A, 0x03)", imu)  # DLPF 44 Hz

    def test_06_manual_pdf_generado(self) -> None:
        pdf = ROOT / "AeroLab_Manual_v04.pdf"
        docs_pdf = ROOT / "docs" / "AeroLab_Manual_v04.pdf"
        self.assertTrue(pdf.exists())
        self.assertGreater(pdf.stat().st_size, 50_000)
        if docs_pdf.exists():
            self.assertEqual(pdf.stat().st_size, docs_pdf.stat().st_size)
        try:
            from pypdf import PdfReader
            reader = PdfReader(str(pdf))
            self.assertGreaterEqual(len(reader.pages), 12)
            full_txt = "\n".join(pg.extract_text() or "" for pg in reader.pages)
            compact_txt = re.sub(r"\s+", "", full_txt)
            for term in ["ULTRAXRC", "FS2A", "4.74", "8.57", "DLPF", "Helmbold", "Thévenin", "0.17mV", "4.11V"]:
                self.assertIn(term, compact_txt)
        except ImportError:
            pass

    def test_07_artefactos_simulacion_spice_y_cad(self) -> None:
        sim = ROOT / "Anexos_tecnicos" / "simulaciones"
        for fname in [
            "brownout.cir",
            "buckboost.cir",
            "divisor.cir",
            "mosfet.cir",
            "AeroLab_Planeador_v04.step",
            "AeroLab_SolidCraft_v04.step",
            "resultados.md",
        ]:
            self.assertTrue((sim / fname).exists(), f"Falta artefacto de simulación: {fname}")


if __name__ == "__main__":
    unittest.main()
