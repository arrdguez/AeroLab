"""Extrae la transitoria de brownout (ngspice) y genera web_src/sim_data.js para la web."""

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SIM = ROOT / "Anexos_tecnicos" / "simulaciones"
CIR = SIM / "brownout.cir"
TMP = Path("/tmp/aerolab_brownout_wave.cir")
OUT = Path("/tmp/aerolab_brownout_wave.txt")
JS = ROOT / "web_src" / "sim_data.js"
BINS = 190


def run_ngspice() -> None:
    src = CIR.read_text(encoding="utf-8")
    i = src.index(".control")
    j = src.index(".endc") + len(".endc")
    ctrl = (
        ".control\nrun\nset filetype=ascii\n"
        f"wrdata {OUT} v(vbat1) v(vbat2)\nquit\n.endc"
    )
    TMP.write_text(src[:i] + ctrl + src[j:], encoding="utf-8")
    subprocess.run(
        ["ngspice", "-b", str(TMP)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def parse():
    rows = []
    for line in OUT.read_text(encoding="utf-8").splitlines():
        p = line.split()
        if len(p) < 4:
            continue
        try:
            t = float(p[0]) * 1000.0
            v1 = float(p[1])
            v2 = float(p[3])
        except ValueError:
            continue
        rows.append((t, v1, v2))
    return rows


def downsample(rows):
    t_end = rows[-1][0]
    bins = [[] for _ in range(BINS)]
    for t, v1, v2 in rows:
        k = min(BINS - 1, int(t / t_end * BINS))
        bins[k].append((t, v1, v2))
    out = {"t": [], "cbulk": [], "nocap": []}
    for b in bins:
        if not b:
            continue
        ts = [x[0] for x in b]
        v1s = [x[1] for x in b]
        v2s = [x[2] for x in b]
        out["t"].append(round(sum(ts) / len(ts), 4))
        out["cbulk"].append(
            [round(min(v1s), 4), round(sum(v1s) / len(v1s), 4), round(max(v1s), 4)]
        )
        out["nocap"].append(
            [round(min(v2s), 4), round(sum(v2s) / len(v2s), 4), round(max(v2s), 4)]
        )
    return out


def main() -> None:
    run_ngspice()
    data = downsample(parse())
    JS.write_text(
        "// Generado por Anexos_tecnicos/simulaciones/extraer_ondas.py (ngspice real).\n"
        "const SIM_BROWNOUT = " + json.dumps(data, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Escrito {JS} ({JS.stat().st_size} bytes, {len(data['t'])} puntos)")


if __name__ == "__main__":
    main()
