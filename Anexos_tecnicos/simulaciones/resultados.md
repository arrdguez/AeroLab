# Resultados de Validación por Simulación — AeroLab v0.4 (SPICE + CAD 3D + Firmware)

> **Regla de rigor:** Todas las cifras de este informe provienen de ejecuciones reales y reproducibles sobre **Ngspice 47** (`ngspice -b`), **FreeCAD 26.3 / OpenCASCADE 7.9.3**, **SolidCraft CLI (Code Mode TypeScript)** y **Arduino-ESP32 `3.x` (`arduino-cli --warnings all`)**. No se empleó CFD (innecesario para un entrenador didáctico de 450 mm a bajo número de Reynolds).

---

## 1. Tabla Resumen de Verificación Cruzada

| Bloque / Ensayo | Archivo / Modelo | Magnitud medida | Valor simulado | Valor analítico / Criterio | Margen / Veredicto |
|---|---|---|---|---|---|
| **A1 · Bus 1S bajo pico 3.10 A** | `brownout.cir` (`Ngspice 47`) | $V_{\text{BAT,mín}}$ con `C_bulk = 220 µF` ($V_{\text{oc}}=3.70\text{ V}$) | **`3.397 V`** | $3.70 - 3.098\times 0.10 = \mathbf{3.390\text{ V}}$ | **`+697 mV`** sobre UVLO Buck-Boost (`2.70 V`) · **APROBADO** |
| **A1 · Supresión rizado 10 kHz** | `brownout.cir` (`Ngspice 47`) | Rizado pico a pico $\Delta V_{pp}$ (con `220 µF` vs sin `220 µF`) | **`134 mVpp`** vs `923 mVpp` | Reducción de picos inductivos y PWM | **Reduce rizado `6.9×`** y evita caída a `3.02 V` · **APROBADO** |
| **A1 · Peor caso fin de vuelo (20%)** | `brownout.cir` (`Ngspice 47`) | $V_{\text{BAT,mín}}$ con $V_{\text{oc}}=3.50\text{ V}$ bajo pico `3.10 A` | **`3.197 V`** | $3.50 - 0.310 = \mathbf{3.190\text{ V}}$ | **`+497 mV`** sobre UVLO Buck-Boost (`2.70 V`) · **APROBADO** |
| **A1 · Tensión en crucero (1.40 A)** | `brownout.cir` (`Ngspice 47`) | $V_{\text{BAT,crucero}}$ a mitad de carga ($V_{\text{oc}}=3.70\text{ V}$) | **`3.560 V`** | `> 3.450 V` (`LOW_BAT_MV`) | **`+110 mV`** sobre umbral de alarma · **APROBADO** |
| **A2 · Regulación Buck-Boost 3.3 V** | `buckboost.cir` (`Ngspice 47`) | Salida a `600 mA` (modo Buck `3.89 V` / Boost `3.19 V`) | **`3.318 V` / `3.385 V`** | `3.30 V ± 3%`, rizado Buck `5.5 mVpp` / Boost `115 mVpp` (3.5%) | Regulación continua en todo el rango 1S · **APROBADO** (rizado Boost en el borde) |
| **A2 · Anti-Backpowering GPIO0** | `buckboost.cir` (`Ngspice 47`) | Corriente inyectada al diodo ESD con `VDD = 0 V` | **`0.00 pA`** (`1.9 fA`) vs `31.0 µA` mal ubicado | `0 µA` (`V_GPIO <= VDD + 0.3 V`) | Switch maestro aguas arriba elimina inyección · **APROBADO** |
| **A3 · Filtro RC Divisor `VBAT`** | `divisor.cir` (`Ngspice 47`) | Corte `-3 dB` ($R_{\text{Th}}=50\text{ k}\Omega, C=100\text{ nF}$) y rechazo a `10 kHz` | **`31.86 Hz`** / **`-55.96 dB`** | $f_c = \frac{1}{2\pi(50\text{k})(100\text{n})} = \mathbf{31.83\text{ Hz}}$ | Rechaza `-50 dB` de ruido PWM sobre el divisor · **APROBADO** |
| **A3 · Muestreo SAR ADC (`8 pF`)** | `divisor.cir` (`Ngspice 47`) | Error en ventana `500 ns` (con `100 nF` vs sin `100 nF`) | **`0.17 mV`** (`0.008%`) vs `625.6 mV` (`29.8%`) | Error `< 5 mV` en `GPIO0` | **`100 nF` mejora la precisión `3,680×`** · **APROBADO** |
| **A4 · Conmutación MOSFET 10 kHz** | `mosfet.cir` (`Ngspice 47`) | $t_{\text{fall}}(V_{DS})$, $V_{DS(\text{on})}$, clampeo Schottky, reset y pico de corriente | **`39 ns`**, **`40.9 mV`**, **`4.11 V`**, $V_{GS,\text{rst}}=\mathbf{32.7\text{ mV}}$, $I_{\text{pico}}=\mathbf{1.73\text{ A}}$ (media 75%: `1.37 A`) | $V_{DS,\text{máx}} \ll 30\text{ V}$, motor OFF en reset | Conmuta en `<0.22%` del período; disipación `<90 mW` · **APROBADO** |
| **B1 · Geometría y CG 3D** | `FreeCAD` + `SolidCraft` (`.step`) | Área alar $S$, $\text{CMA}$, $M_{\text{DIY}}$ y solución de CG sin plomo | **`3.825 dm²`**, **`85 mm`**, **`47.4 g`** | Paridad exacta con `datos_referencia.json` | Morro recortado a `-38 mm`, LiPo en `+41 mm`, servos/varillaje en `+45 mm` → CG real **`21.46 mm = 25.24% CMA`** sin plomo (SM `25.86%`) · **APROBADO** (dentro de `25–28% CMA`) |
| **B2 · Cinemática de Varillaje** | `modelo_planeador_freecad.py` | Deflexión exacta $\delta$ (`r_s=6 mm, r_h=13 mm`) en `±40%` y `±75%` | **`±7.31°`** y **`±13.34°`** | Aprox. lineal `±7.38°` / `±13.85°`, sin *binding* | Relación $\sin < 0.24 \ll 1.0$ (cero bloqueo mecánico) · **APROBADO** |
| **B3 · Cola y Punto Neutro** | `FreeCAD` + `SolidCraft` | $V_H$ ($S_h=0.75\text{ dm}^2, l_h=210\text{ mm}$) y $x_{\text{NP}}/\text{CMA}$ | **`V_H = 0.4844`**, **`x_NP = 51.10%`** (`43.44 mm`) | Cola canónica de la web (misma que `tail_sh=0.75`, `tail_lh=210`) | Margen estático amplio de entrenador **`~24–26%`** (cola grande deliberada) · **APROBADO como entrenador** (fuera de la banda clásica 8–15%, ver §2.3) |
| **C1–C4 · Compilación Firmware** | `TX.ino`, `RX.ino`, `IMU.ino` | Compilación real `arduino-cli --warnings all` (`ESP32` y `ESP32-C3`) | **0 errores, 0 warnings** | Uso Flash: `TX 68%`, `RX 74%`, `IMU 24%` | Alineado con core `3.x`, `secrets.h` y CI · **APROBADO** |

---

## 2. Lecciones Físicas Clave Demostradas por las Simulaciones

### 2.1. Por qué `C_bulk = 220 µF` evita picos de conmutación pero el Buck-Boost evita el *brownout*
Un error conceptual frecuente es creer que un capacitor electrolítico o de polímero de `220 µF` puede sostener el voltaje de la batería por encima de `3.45 V` durante varios segundos cuando el motor y los servos piden `3.10 A`:
- La constante de tiempo frente a la resistencia serie de la batería ($R_s = 0.10\;\Omega$) es únicamente:
  $$\tau = R_s \cdot C_{\text{bulk}} = 0.10\;\Omega \times 220\;\mu\text{F} = 22\;\mu\text{s}$$
- Durante una trepada sostenida de varios segundos con la batería a mitad de carga ($V_{\text{oc}} = 3.70\text{ V}$), la **caída óhmica DC** es inevitablemente $\Delta V_{\text{DC}} = 3.098\text{ A} \times 0.10\;\Omega = 0.310\text{ V}$, situando el bus en **`3.39 V`**.
- **¿Qué hace entonces `C_bulk = 220 µF`?** Su ventana de `22 µs` actúa exactamente en la escala del período PWM de `10 kHz` ($T = 100\;\mu\text{s}$) y de la inductancia de los cables (`120 nH`): sin `C_bulk`, Ngspice demuestra que el bus sufre latigazos de **`923 mVpp`** cayendo hasta `3.02 V`; con `C_bulk = 220 µF` low-ESR, el rizado cae casi 7 veces a **`134 mVpp`** y el mínimo queda clavado en `3.397 V`.
- **¿Por qué se mide `VBAT` bajo carga y con persistencia de `1.5 s`?** En vuelo nunca desconectamos el motor para medir la batería en reposo: medimos la tensión real en bornes bajo corriente. En `RX.ino`, exigir `1.5 s` continuos por debajo de `3.45 V` distingue un acelerón momentáneo de `3.1 A` (`3.39 V` por medio segundo) del agotamiento real en crucero (`1.4 A`, donde `3.45 V` indica que $V_{\text{oc}}$ ya bajó a `~3.59 V`, restando ~20% de reserva).

### 2.2. Por qué el capacitor `100 nF` en el divisor `100 kΩ / 100 kΩ` es obligatorio para el ADC
El divisor `100 kΩ / 100 kΩ` consume apenas `21 µA`, pero presenta una impedancia equivalente de Thévenin $R_{\text{Th}} = 50\text{ k}\Omega$. Cuando el ADC SAR interno del `ESP32-C3` cierra su llave de muestreo durante ~`500 ns` para cargar su capacitor interno ($C_{\text{sample}} \approx 8\text{ pF}$):
- **Sin `100 nF`**: $R_{\text{Th}}$ no logra cargar $C_{\text{sample}}$ a tiempo y la lectura en Ngspice cae de `2.100 V` a **`1.474 V`** (¡un error catastrófico de `-626 mV` en el pin, equivalente a leer `2.95 V` en vez de `4.20 V`!).
- **Con `100 nF`**: El capacitor externo es `12,500 veces` mayor que $C_{\text{sample}}$ y le cede carga instantáneamente; la caída por reparto de carga es apenas $\frac{8\text{ pF}}{100\text{ nF} + 8\text{ pF}} \approx 0.008\%$ (**`0.17 mV`**), además de formar un filtro antialiasing de `31.86 Hz` que atenúa `-50 dB` el ruido de `10 kHz` del motor.

### 2.3. Derivación física del Punto Neutro ($x_{\text{NP}}$) frente a reglas empíricas
Tanto en `FreeCAD` como en `SolidCraft` y en la web se usa la ecuación clásica de estabilidad longitudinal estática (Helmbold + *downwash*):
$$\frac{x_{\text{NP}}}{\text{CMA}} = 0.25 + \eta_h\,V_H\,\frac{a_h}{a_w}\left(1 - \frac{d\varepsilon}{d\alpha}\right), \qquad V_H = \frac{S_h\,l_h}{S\cdot\text{CMA}}$$
Con la cola canónica de la web $S_h = 0.75\text{ dm}^2$ ($b_h=180$, $c_{hr}=50$, $c_{ht}=33.3\text{ mm}$), $l_h = 210\text{ mm}$, $S = 3.825\text{ dm}^2$ y $\text{CMA} = 85\text{ mm}$ se obtiene $V_H = 0.4844$, pendientes 3D de Helmbold $a_w = 4.11\text{ rad}^{-1}$ ($\text{AR}_w = 5.29$) y $a_h = 3.82\text{ rad}^{-1}$ ($\text{AR}_h = 4.32$), gradiente de *downwash* $d\varepsilon/d\alpha = 0.356$ y $\eta_h = 0.90$, situando el Punto Neutro en **`51.10% CMA` (`43.44 mm`)**. Con el CG real alcanzable sin plomo (`25.24% CMA`) el margen estático resulta **`25.86%`**; con CG en el objetivo didáctico `27% CMA` es **`24.1%`**.

**¿Por qué el margen supera la banda clásica de 8–15%?** Es una decisión de diseño deliberada para un **entrenador**: una cola generosa ($V_H \approx 0.48$) da una recuperación de cabeceo muy dócil y tolera errores de CG, a cambio de menor agilidad (más resistente a girar en cabeceo, más tendencia a "quedarse" con la actitud) y algo más de arrastre. Para un avión acrobático se reduciría la cola o se retrasaría el CG hacia el 35–40% CMA; para este proyecto didáctico de primer vuelo, el margen amplio es la opción segura. La fórmula heurística antigua de la web (`25 + 40.3·V_H`) se sustituyó por esta misma derivación para no dar dos Puntos Neutros distintos.

---

## 3. Cómo Reproducir Todas las Simulaciones

```bash
# 1. Electrónica (Ngspice batch)
ngspice -b Anexos_tecnicos/simulaciones/brownout.cir
ngspice -b Anexos_tecnicos/simulaciones/buckboost.cir
ngspice -b Anexos_tecnicos/simulaciones/divisor.cir
ngspice -b Anexos_tecnicos/simulaciones/mosfet.cir

# 1b. Regenerar ondas reales de la web (brownout -> web_src/sim_data.js)
python3 Anexos_tecnicos/simulaciones/extraer_ondas.py

# 1c. Regenerar el modelo CAD paramétrico (FreeCAD headless)
freecadcmd Anexos_tecnicos/simulaciones/modelo_planeador_freecad.py

# 1d. Validar en SolidCraft (MCP run_script con modelo_solidcraft.ts) y exportar
#     → AeroLab_SolidCraft_v04.sc / .step (V_H=0.4844, x_NP=51.10%, SM=24.1%)
solidcraft-cli snapshot --in Anexos_tecnicos/simulaciones/AeroLab_SolidCraft_v04.sc \
  --out Anexos_tecnicos/simulaciones/AeroLab_SolidCraft_v04.png --view iso

# 2. Compilación real de Firmware (Arduino CLI, core esp32:esp32 3.x)
arduino-cli compile --warnings all --fqbn esp32:esp32:esp32 Anexos_tecnicos/firmware/TX
arduino-cli compile --warnings all --fqbn esp32:esp32:esp32c3:CDCOnBoot=cdc Anexos_tecnicos/firmware/RX
arduino-cli compile --warnings all --fqbn esp32:esp32:esp32c3:CDCOnBoot=cdc Anexos_tecnicos/firmware/IMU

# 3. Suite integral de validación cruzada
python3 -m unittest discover -s tests -v
```
