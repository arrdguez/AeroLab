"""Generador reproducible de esquemáticos SVG AeroLab v0.4.

Funciona sin dependencias externas (genera SVG vectorial limpio directamente)
para garantizar que los diagramas siempre puedan regenerarse en cualquier equipo.
No representa un diseño de PCB ni sustituye verificación de hojas de datos.
"""

from pathlib import Path

OUT = Path(__file__).resolve().parent

STYLE = """
  <style>
    .bg { fill: #fbfdfe; stroke: #dce7ea; stroke-width: 1.5; rx: 12; }
    .wire { stroke: #163747; stroke-width: 2.2; fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .pwr { stroke: #b8423b; stroke-width: 2.6; fill: none; stroke-linecap: round; }
    .sig { stroke: #157e83; stroke-width: 2.2; fill: none; stroke-dasharray: 6 4; stroke-linecap: round; }
    .comp { fill: #ffffff; stroke: #163747; stroke-width: 2.2; }
    .node { fill: #163747; }
    .port { fill: #ffffff; stroke: #157e83; stroke-width: 2.2; }
    .title { font: 700 15px system-ui, -apple-system, sans-serif; fill: #123b50; }
    .lbl { font: 600 12.5px system-ui, -apple-system, sans-serif; fill: #163747; }
    .sub { font: 400 11px system-ui, -apple-system, sans-serif; fill: #597482; }
    .warn { font: 600 11px system-ui, -apple-system, sans-serif; fill: #a94437; }
    .ok { font: 600 11px system-ui, -apple-system, sans-serif; fill: #247b6c; }
  </style>
"""


def write_svg(name: str, w: int, h: int, body: str) -> None:
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
        f"{STYLE}<rect class='bg' x='2' y='2' width='{w - 4}' height='{h - 4}'/>{body}</svg>\n"
    )
    (OUT / f"{name}.svg").write_text(svg, encoding="utf-8")


def gnd(x: float, y: float) -> str:
    return (
        f"<line class='wire' x1='{x}' y1='{y}' x2='{x}' y2='{y + 10}'/>"
        f"<line class='wire' x1='{x - 14}' y1='{y + 10}' x2='{x + 14}' y2='{y + 10}'/>"
        f"<line class='wire' x1='{x - 9}' y1='{y + 15}' x2='{x + 9}' y2='{y + 15}'/>"
        f"<line class='wire' x1='{x - 4}' y1='{y + 20}' x2='{x + 4}' y2='{y + 20}'/>"
    )


def gen_04_led() -> None:
    body = f"""
    <text class='title' x='24' y='30'>04 · Indicador LED de estado / enlace (ESP32-C3 GPIO4)</text>
    <text class='sub' x='24' y='48'>Corriente I = (3.3 V − 2.0 V) / 330 Ω ≈ 3.9 mA (seguro para GPIO del ESP32-C3)</text>
    <circle class='port' cx='95' cy='115' r='5'/>
    <text class='lbl' x='24' y='119'>GPIO4 (3.3 V)</text>
    <line class='wire' x1='100' y1='115' x2='175' y2='115'/>
    <rect class='comp' x='175' y='103' width='84' height='24' rx='3'/>
    <text class='lbl' x='190' y='119'>R1 330 Ω</text>
    <line class='wire' x1='259' y1='115' x2='335' y2='115'/>
    <polygon class='comp' points='335,101 335,129 365,115'/>
    <line class='wire' x1='365' y1='100' x2='365' y2='130'/>
    <text class='lbl' x='322' y='92'>LED rojo (Vf ≈ 2 V)</text>
    <path class='sig' d='M348,96 L362,82 M358,96 L372,82'/>
    <line class='wire' x1='365' y1='115' x2='430' y2='115'/>
    {gnd(430, 115)}
    <text class='sub' x='414' y='154'>GND</text>
    """
    write_svg("04_led", 520, 180, body)


def gen_05_divisor() -> None:
    body = f"""
    <text class='title' x='24' y='30'>05 · Telemetría de batería 1S con corte maestro (GPIO0 / ADC1_CH0)</text>
    <text class='sub' x='24' y='48'>Conectar DESPUÉS del interruptor maestro evita inyectar tensión en GPIO0 con el ESP32-C3 apagado</text>
    <circle class='port' cx='60' cy='90' r='5'/>
    <text class='lbl' x='22' y='76'>LiPo 1S+</text>
    <text class='sub' x='22' y='110'>3.0–4.2 V</text>
    <line class='pwr' x1='65' y1='90' x2='120' y2='90'/>
    <circle class='node' cx='120' cy='90' r='3.5'/>
    <line class='pwr' x1='120' y1='90' x2='158' y2='74'/>
    <circle class='node' cx='164' cy='90' r='3.5'/>
    <text class='warn' x='108' y='66'>SW1 Maestro</text>
    <line class='pwr' x1='164' y1='90' x2='250' y2='90'/>
    <circle class='node' cx='250' cy='90' r='4'/>
    <text class='lbl' x='262' y='86'>Bus BAT+ conmutado (a Buck-Boost 3.3 V y potencia)</text>

    <line class='wire' x1='250' y1='90' x2='250' y2='122'/>
    <rect class='comp' x='236' y='122' width='28' height='62' rx='3'/>
    <text class='lbl' x='136' y='156'>R1 100 kΩ 1%</text>
    <line class='wire' x1='250' y1='184' x2='250' y2='210'/>
    <circle class='node' cx='250' cy='210' r='4'/>

    <line class='wire' x1='250' y1='210' x2='250' y2='236'/>
    <rect class='comp' x='236' y='236' width='28' height='62' rx='3'/>
    <text class='lbl' x='136' y='271'>R2 100 kΩ 1%</text>
    <line class='wire' x1='250' y1='298' x2='250' y2='316'/>
    {gnd(250, 316)}

    <line class='sig' x1='250' y1='210' x2='440' y2='210'/>
    <circle class='node' cx='360' cy='210' r='4'/>
    <line class='wire' x1='360' y1='210' x2='360' y2='256'/>
    <line class='wire' x1='342' y1='256' x2='378' y2='256'/>
    <line class='wire' x1='342' y1='266' x2='378' y2='266'/>
    <text class='lbl' x='386' y='265'>C_filt 100 nF</text>
    <line class='wire' x1='360' y1='266' x2='360' y2='316'/>
    {gnd(360, 316)}

    <circle class='port' cx='445' cy='210' r='5'/>
    <text class='lbl' x='458' y='207'>GPIO0 (ADC1_CH0)</text>
    <text class='sub' x='458' y='224'>1.50–2.10 V · ADC_11db (≤ 2.5 V)</text>
    <text class='sub' x='458' y='240'>Fuga: 21 µA @ 4.2 V</text>
    """
    write_svg("05_divisor", 680, 365, body)


def gen_06_motor_brushed() -> None:
    body = f"""
    <text class='title' x='24' y='30'>06 · Etapa de potencia Motor Brushed 1S + desacoplo anti-brownout</text>
    <text class='sub' x='24' y='48'>MOSFET canal N lógico (RDS(on) especificado a VGS = 2.5–3.3 V, p. ej. AO3400A / IRLML6344) + diodo Schottky</text>

    <line class='pwr' x1='80' y1='82' x2='490' y2='82'/>
    <text class='lbl' x='24' y='86'>BAT+</text>

    <!-- C_bulk -->
    <circle class='node' cx='120' cy='82' r='4'/>
    <line class='wire' x1='120' y1='82' x2='120' y2='175'/>
    <line class='wire' x1='102' y1='175' x2='138' y2='175'/>
    <line class='wire' x1='102' y1='185' x2='138' y2='185'/>
    <text class='lbl' x='30' y='165'>C_bulk</text>
    <text class='ok' x='24' y='204'>220 µF ≥6.3V</text>
    <text class='sub' x='24' y='219'>Low-ESR</text>
    <line class='wire' x1='120' y1='185' x2='120' y2='330'/>
    {gnd(120, 330)}

    <!-- C1 100nF across motor -->
    <circle class='node' cx='220' cy='82' r='4'/>
    <line class='wire' x1='220' y1='82' x2='220' y2='132'/>
    <line class='wire' x1='204' y1='132' x2='236' y2='132'/>
    <line class='wire' x1='204' y1='141' x2='236' y2='141'/>
    <text class='sub' x='152' y='140'>C1 100 nF</text>
    <line class='wire' x1='220' y1='141' x2='220' y2='196'/>

    <!-- D1 Schottky freewheeling -->
    <circle class='node' cx='310' cy='82' r='4'/>
    <line class='wire' x1='310' y1='82' x2='310' y2='122'/>
    <line class='wire' x1='296' y1='122' x2='324' y2='122'/>
    <polygon class='comp' points='296,150 324,150 310,122'/>
    <text class='lbl' x='242' y='168'>D1 SS14/SS34</text>
    <line class='wire' x1='310' y1='150' x2='310' y2='196'/>

    <!-- Motor -->
    <circle class='node' cx='420' cy='82' r='4'/>
    <line class='pwr' x1='420' y1='82' x2='420' y2='112'/>
    <circle class='comp' cx='420' cy='139' r='27'/>
    <text class='title' x='411' y='145'>M</text>
    <text class='lbl' x='456' y='136'>Motor 8520 1S</text>
    <text class='sub' x='456' y='152'>+ hélice emparejada</text>
    <line class='wire' x1='420' y1='166' x2='420' y2='196'/>

    <!-- Drain node -->
    <line class='wire' x1='220' y1='196' x2='420' y2='196'/>
    <circle class='node' cx='310' cy='196' r='4'/>
    <circle class='node' cx='420' cy='196' r='4'/>
    <text class='sub' x='430' y='194'>Drenador (D)</text>

    <!-- NMOS Q1 -->
    <line class='wire' x1='420' y1='196' x2='420' y2='236'/>
    <line class='wire' x1='395' y1='236' x2='420' y2='236'/>
    <line class='wire' x1='395' y1='228' x2='395' y2='276'/>
    <line class='wire' x1='385' y1='232' x2='385' y2='272'/>
    <line class='wire' x1='395' y1='268' x2='420' y2='268'/>
    <line class='wire' x1='420' y1='268' x2='420' y2='330'/>
    {gnd(420, 330)}
    <text class='lbl' x='432' y='256'>Q1 NMOS lógico</text>
    <text class='sub' x='432' y='272'>Fuente (S) a GND potencia</text>

    <!-- Gate network -->
    <line class='wire' x1='385' y1='252' x2='300' y2='252'/>
    <circle class='node' cx='332' cy='252' r='4'/>
    <line class='wire' x1='332' y1='252' x2='332' y2='274'/>
    <rect class='comp' x='320' y='274' width='24' height='44' rx='3'/>
    <text class='sub' x='246' y='300'>Rpd 100 kΩ</text>
    <line class='wire' x1='332' y1='318' x2='332' y2='330'/>
    {gnd(332, 330)}

    <rect class='comp' x='232' y='240' width='68' height='24' rx='3'/>
    <text class='lbl' x='240' y='256'>Rg 100 Ω</text>
    <line class='sig' x1='180' y1='252' x2='232' y2='252'/>
    <circle class='port' cx='175' cy='252' r='5'/>
    <text class='lbl' x='162' y='236'>GPIO3 PWM (10 kHz)</text>
    """
    write_svg("06_motor_brushed", 680, 375, body)


def gen_07_pinout_esp32c3() -> None:
    body = """
    <text class='title' x='24' y='30'>07 · Mapa de pines unificado ESP32-C3 SuperMini (Etapas 1 a 3 sin recablear)</text>
    <text class='sub' x='24' y='48'>Evita pines de strapping (GPIO2, GPIO8, GPIO9) y pines USB nativos (GPIO18, GPIO19). Habilita USB CDC On Boot.</text>

    <rect class='comp' x='240' y='72' width='200' height='256' rx='10'/>
    <rect x='305' y='62' width='70' height='18' rx='3' fill='#dce7ea' stroke='#163747' stroke-width='1.5'/>
    <text class='sub' x='318' y='75'>USB-C</text>
    <text class='title' x='275' y='192'>ESP32-C3</text>
    <text class='sub' x='295' y='212'>SuperMini</text>

    <!-- Left side pins -->
    <text class='ok' x='32' y='108'>PWM Elevador (50 Hz) ← GPIO5</text>
    <line class='sig' x1='212' y1='104' x2='240' y2='104'/>

    <text class='ok' x='48' y='138'>PWM Timón (50 Hz) ← GPIO6</text>
    <line class='sig' x1='212' y1='134' x2='240' y2='134'/>

    <text class='ok' x='34' y='168'>PWM Alerones (Et. 2) ← GPIO7</text>
    <line class='sig' x1='212' y1='164' x2='240' y2='164'/>

    <text class='warn' x='28' y='198'>NO USAR (Strapping/LED) · GPIO8</text>
    <line class='wire' x1='222' y1='194' x2='240' y2='194'/>

    <text class='warn' x='32' y='228'>NO USAR (Strapping BOOT) · GPIO9</text>
    <line class='wire' x1='222' y1='224' x2='240' y2='224'/>

    <text class='ok' x='42' y='258'>I²C SCL (IMU Et. 3) ← GPIO10</text>
    <line class='sig' x1='212' y1='254' x2='240' y2='254'/>

    <text class='warn' x='50' y='288'>UART0 RX/TX · GPIO20 / 21</text>
    <line class='wire' x1='222' y1='284' x2='240' y2='284'/>

    <!-- Right side pins -->
    <line class='pwr' x1='440' y1='104' x2='468' y2='104'/>
    <text class='lbl' x='474' y='108'>3V3 ← Salida Buck-Boost 3.3 V (≥600 mA)</text>

    <line class='wire' x1='440' y1='134' x2='468' y2='134'/>
    <text class='lbl' x='474' y='138'>GND ← Estrella común con batería y servos</text>

    <line class='sig' x1='440' y1='164' x2='468' y2='164'/>
    <text class='ok' x='474' y='168'>GPIO0 (ADC1_CH0) ← Divisor VBAT 100k/100k</text>

    <line class='sig' x1='440' y1='194' x2='468' y2='194'/>
    <text class='ok' x='474' y='198'>GPIO1 → I²C SDA (IMU MPU6050 Et. 3)</text>

    <line class='wire' x1='440' y1='224' x2='458' y2='224'/>
    <text class='warn' x='474' y='228'>GPIO2 · NO USAR (Strapping pin)</text>

    <line class='sig' x1='440' y1='254' x2='468' y2='254'/>
    <text class='ok' x='474' y='258'>GPIO3 → PWM Motor 10 kHz (Rpd 100k a GND)</text>

    <line class='sig' x1='440' y1='284' x2='468' y2='284'/>
    <text class='ok' x='474' y='288'>GPIO4 → LED estado externo (330 Ω a GND)</text>
    """
    write_svg("07_pinout_esp32c3", 740, 350, body)


def gen_08_brownout() -> None:
    nocap = (
        "70,262 82,264 92,292 100,278 110,318 120,292 130,332 140,300 150,340 "
        "160,306 170,345 180,312 190,348 200,316 210,351 220,320 230,352 240,324 "
        "250,353 260,326 270,353 280,326 290,352 300,328 310,351 320,330 330,350 "
        "340,331 350,349 360,332 370,348 380,333 390,347 400,334"
    )
    cbulk = (
        "70,255 90,256 110,258 130,260 150,263 170,266 190,270 210,276 230,282 "
        "250,286 270,288 290,290 310,291 330,291 350,291 370,291 390,291 400,291"
    )
    body = f"""
    <text class='title' x='24' y='30'>08 · Simulación ngspice: brownout 1S y el papel de C_bulk</text>
    <text class='sub' x='24' y='48'>Pico real de 3.10 A (motor 2 A PWM 10 kHz + 2 servos + lógica) sobre LiPo 1S con R_s = 0.10 Ω</text>

    <circle class='port' cx='55' cy='95' r='5'/>
    <text class='lbl' x='22' y='80'>LiPo 1S</text>
    <text class='sub' x='22' y='116'>3.70 V</text>
    <line class='pwr' x1='60' y1='95' x2='125' y2='95'/>
    <rect class='comp' x='125' y='83' width='80' height='24' rx='3'/>
    <text class='lbl' x='138' y='99'>R_s 0.10 Ω</text>
    <line class='pwr' x1='205' y1='95' x2='300' y2='95'/>
    <circle class='node' cx='240' cy='95' r='4'/>
    <text class='lbl' x='305' y='91'>Bus BAT+</text>

    <line class='wire' x1='240' y1='95' x2='240' y2='128'/>
    <line class='wire' x1='222' y1='128' x2='258' y2='128'/>
    <line class='wire' x1='222' y1='138' x2='258' y2='138'/>
    <line class='wire' x1='240' y1='138' x2='240' y2='160'/>
    {gnd(240, 160)}
    <text class='lbl' x='270' y='126'>C_bulk 220 µF</text>
    <text class='sub' x='270' y='142'>ESR 35 mΩ · τ = 22 µs</text>

    <line class='wire' x1='400' y1='95' x2='400' y2='115'/>
    <rect class='comp' x='330' y='115' width='140' height='38' rx='4'/>
    <text class='lbl' x='344' y='132'>Carga pico 3.10 A</text>
    <text class='sub' x='344' y='147'>motor + servos + lógica</text>
    <line class='wire' x1='400' y1='153' x2='400' y2='168'/>
    {gnd(400, 168)}

    <text class='title' x='24' y='222'>Tensión real V(BAT) durante el pico (transitoria ngspice)</text>
    <line class='wire' x1='70' y1='240' x2='70' y2='356'/>
    <line class='wire' x1='70' y1='356' x2='640' y2='356'/>
    <line x1='70' y1='284' x2='640' y2='284' stroke='#a94437' stroke-width='1.8' stroke-dasharray='7 5'/>
    <text class='warn' x='646' y='288'>LOW_BAT 3.45 V</text>
    <polyline fill='none' stroke='#b77b36' stroke-width='2' points='{nocap}'/>
    <polyline fill='none' stroke='#157e83' stroke-width='2.4' points='{cbulk}'/>
    <text class='sub' x='90' y='256'>3.70 V</text>
    <text class='sub' x='90' y='368'>0 ms</text>
    <text class='sub' x='600' y='368'>4.5 ms</text>

    <line class='sig' x1='668' y1='300' x2='700' y2='300'/>
    <text class='ok' x='708' y='304'>Con C_bulk: mín 3.40 V</text>
    <text class='sub' x='708' y='319'>rizado 134 mVpp (6.9× menor)</text>
    <line class='sig' x1='668' y1='342' x2='700' y2='342' stroke='#b77b36'/>
    <text class='warn' x='708' y='346'>Sin C_bulk: mín 3.02 V</text>
    <text class='sub' x='708' y='361'>rizado 923 mVpp</text>
    """
    write_svg("08_brownout", 760, 400, body)


def gen_09_buckboost() -> None:
    body = f"""
    <text class='title' x='24' y='30'>09 · Simulación ngspice: Buck-Boost 3.3 V y anti-backpowering</text>
    <text class='sub' x='24' y='48'>Regula 3.3 V @ 600 mA con la celda 1S desde 3.19 V (descarga) hasta 3.89 V (carga)</text>

    <circle class='port' cx='55' cy='105' r='5'/>
    <text class='lbl' x='22' y='90'>LiPo 1S</text>
    <text class='sub' x='22' y='126'>3.0–4.2 V</text>
    <line class='pwr' x1='60' y1='105' x2='120' y2='105'/>
    <circle class='node' cx='120' cy='105' r='4'/>
    <line class='pwr' x1='120' y1='105' x2='150' y2='94'/>
    <circle class='node' cx='156' cy='105' r='4'/>
    <text class='warn' x='104' y='84'>SW1 Maestro</text>
    <line class='pwr' x1='156' y1='105' x2='230' y2='105'/>
    <rect class='comp' x='230' y='77' width='200' height='56' rx='5'/>
    <text class='lbl' x='248' y='100'>Buck-Boost 4 interruptores</text>
    <text class='sub' x='248' y='117'>1 MHz · L = 2.2 µH · C_out = 22 µF</text>
    <line class='pwr' x1='430' y1='105' x2='520' y2='105'/>
    <circle class='port' cx='525' cy='105' r='5'/>
    <text class='lbl' x='540' y='101'>3.3 V lógica</text>
    <text class='sub' x='540' y='118'>600 mA · ESP32-C3</text>

    <rect class='comp' x='230' y='160' width='240' height='40' rx='4'/>
    <text class='lbl' x='244' y='177'>Boost (Vin 3.19 V) → 3.385 V</text>
    <text class='sub' x='244' y='192'>rizado 115 mVpp (3.5%, en el borde)</text>
    <rect class='comp' x='230' y='210' width='240' height='40' rx='4'/>
    <text class='lbl' x='244' y='227'>Buck (Vin 3.89 V) → 3.318 V</text>
    <text class='sub' x='244' y='242'>rizado 5.5 mVpp</text>

    <text class='title' x='520' y='168'>Anti-backpowering en GPIO0</text>
    <text class='warn' x='520' y='190'>Mal: divisor a LiPo con VDD = 0</text>
    <text class='sub' x='520' y='205'>fuga 31 µA · 0.55 V en el pin</text>
    <text class='ok' x='520' y='228'>Bien: SW1 corta antes del divisor</text>
    <text class='sub' x='520' y='243'>fuga 1.9 fA · 0.4 mV en el pin</text>
    """
    write_svg("09_buckboost", 760, 280, body)


if __name__ == "__main__":
    gen_04_led()
    gen_05_divisor()
    gen_06_motor_brushed()
    gen_07_pinout_esp32c3()
    gen_08_brownout()
    gen_09_buckboost()
    print("Generados 6 esquemáticos SVG en", OUT)
