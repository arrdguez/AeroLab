# Auditoría Técnica y Mejoras Implementadas — AeroLab (v0.3 → v0.4)

> **Rama activa:** `propuestas/mejoras-v04` (creada desde `main` @ baseline intacto `AeroLab v0.3` `bc5adf8`)
> **Estado:** Mejoras `P0`, `P1`, `P2` y `P3` **implementadas, compiladas y verificadas** con suite automatizada (`tests/test_consistencia.py`). Lista la matriz de la Sección 3 para contrastar con propuestas de un segundo modelo.

---

## 1. Diagnóstico General del Proyecto Actual (v0.3)

**Fortalezas notables que deben preservarse:**
- **Enfoque pedagógico y de seguridad sobresaliente:** Las *Puertas de Avance* progresivas (`0 → 1A → 1B → 1C → 2 → 3`), la separación clara de roles adulto/niño (10–13 años) y la honestidad epistemológica (distinguir modelos didácticos de CFD o certificación real) son ejemplares.
- **Portabilidad cero-instalación:** `AeroLab_Web_v03.html` funciona 100% offline en un solo archivo de ~70 KB sin dependencias externas ni CDN, con visualizaciones interactivas en Canvas 2D/3D y SVG.
- **Criterio de ingeniería en el enlace experimental:** `RX.ino` ya contempla paquete empaquetado con `magic`, `session` aleatoria, contador monotónico `seq`, cifrado ESP-NOW (`PMK`/`LMK`), timeout de failsafe (`200 ms`) y prohibición de rearmado automático si no se recibe antes estado desarmado con gas bajo (`p.gas <= 30`).

Sin embargo, al cruzar línea por línea el código, los esquemas, el Excel y el manual, aparecen **brechas críticas de hardware/firmware, divergencias numéricas entre artefactos, limitaciones funcionales en el laboratorio web y oportunidades de mejora pedagógica y de mantenibilidad**.

---

## 2. Propuestas Priorizadas de Mejora

### Prioridad P0 — Críticas: Hardware, Seguridad Eléctrica y Firmware (`Anexos_tecnicos/firmware/` y `diagramas/`)

#### P0.1. Mapa de pines unificado y seguro para `ESP32-C3 SuperMini` (evitar incompatibilidad con `IMU.ino` y pines bloqueados)
- **Problema detectado:**
  - `IMU/IMU.ino` (línea 7) ejecuta `Wire.begin(21, 22)` pensado para ESP32 clásico. En el receptor objetivo **ESP32-C3 SuperMini**, **`GPIO22` no existe**, `GPIO20/21` son `UART0` y `GPIO18/19` son `USB D-/D+` nativos.
  - En `RX/RX.ino` (línea 9) se asignan `MOTOR=4, E=5, R=6, A=7`. En el ESP32-C3, `ADC1` solo cubre `GPIO0..GPIO4` (`ADC2` en `GPIO5` no es utilizable de forma fiable con Wi-Fi/ESP-NOW activo), y `GPIO2`, `GPIO8`, `GPIO9` son *strapping pins*.
- **Mejora propuesta:**
  - Definir desde la Fase 1A un **pinout único de extremo a extremo (Etapas 1 a 3)** para el `ESP32-C3 SuperMini` que no obligue a recablear al añadir telemetría o IMU:
    - `GPIO0` (`ADC1_CH0`): Divisor de tensión de batería `VBAT`.
    - `GPIO1` y `GPIO10`: Bus `I²C` (`SDA` / `SCL`) para `MPU6050` en Etapa 3.
    - `GPIO3`: `PWM Motor` (con pull-down externo de `100 kΩ` para garantizar corte durante el arranque).
    - `GPIO4`: `LED externo` de estado/enlace (o usar `GPIO8` onboard solo como indicador auxiliar cuidando el strapping).
    - `GPIO5`, `GPIO6`, `GPIO7`: `PWM Servos` (Elevador, Timón, Alerones).
  - Hacer que `IMU.ino` soporte compilación condicional (`#if CONFIG_IDF_TARGET_ESP32C3`) con el mismo pinout del receptor.

#### P0.2. Visibilidad de MAC por USB CDC nativo y diagnóstico de enlace en `RX.ino` / `TX.ino`
- **Problema detectado:**
  - El `ESP32-C3 SuperMini` utiliza **USB Serial/JTAG interno**, no un chip UART puente externo. En `RX.ino` (línea 23), `Serial.println(WiFi.macAddress())` se ejecuta una sola vez en `setup()` pocos milisegundos tras energizar, antes de que el sistema operativo abra el puerto CDC, y cuando `peer` sigue en `{0,0,0,0,0,0}` con `encrypt=true`, `ready` queda en `false` y `loop()` retorna en silencio (`if(!ready){safe();delay(10);return;}`). El usuario ve el Monitor Serie en blanco sin saber la MAC ni la causa del fallo.
- **Mejora propuesta:**
  - Cuando `!ready` o mientras no exista enlace, imprimir cada `2000 ms` por `Serial` la MAC local, el canal Wi-Fi y el diagnóstico exacto (`"Configura MAC peer[] != 00:00:00:00:00:00"`), además de documentar en `firmware/LEEME.md` la opción obligatoria `USB CDC On Boot: Enabled` en Arduino IDE para `ESP32C3 Dev Module`.

#### P0.3. Detección de cursor/cable roto, filtrado ADC y calibración asistida en `TX.ino`
- **Problema detectado:**
  - `TX.ino` (líneas 13–17 y 33) toma una sola muestra `analogRead()` sin filtrado y hace `constrain(raw, mn[k], mx[k])`. Si se suelta el cable de GND o 3.3 V de un potenciómetro/joystick (`raw <= 15` o `raw >= 4080`, o pin flotante), `constrain()` lo convierte silenciosamente en **100% de gas o deflexión máxima de superficie**.
- **Mejora propuesta:**
  - Añadir resistencias pull-down débiles (`100 kΩ`–`220 kΩ`) en entradas críticas (especialmente gas) y ventana de plausibilidad eléctrica en `TX.ino`: si `raw < FAULT_MIN` o `raw > FAULT_MAX`, activar `sensorFault = true`, forzar `arm = 0` y `gas = 0`, y reportar el eje afectado por serie.
  - Añadir sobremuestreo (promedio/mediana de 4–8 lecturas) + filtro exponencial ligero, y opciones en `TX` de **Dual Rates** (p. ej. interruptor principiante `±40%` vs normal `±70%`), ** Subtrim** y **Expo** suave, en lugar de dejar `constrain(..., 1300, 1700)` fijo dentro de `RX.ino`.

#### P0.4. Protección contra *back-powering* en el divisor `VBAT` y capacitancia *bulk* en el bus 1S (`esquematicos.py` y `.mmd`)
- **Problema detectado:**
  - En `03_accesorios.mmd` y `esquematicos.py` (`05_divisor`), el divisor `100 kΩ / 100 kΩ` conecta `BAT+ 1S` directo a `ADC1`. Si el usuario coloca un interruptor solo a la entrada del regulador `3.3 V` (`VDD = 0 V` en el ESP32-C3), el nodo `ADC1` sigue recibiendo `~2.1 V`, violando `V_IO <= VDD + 0.3 V` a través de los diodos ESD internos. Además, conviene recordar explícitamente configurar `analogSetPinAttenuation(PIN_VBAT, ADC_11db)` y usar `analogReadMilliVolts()` (calibrado en fábrica en eFuse del ESP32-C3, rango hasta `~2500 mV`).
  - En `06_motor_brushed` falta un **capacitor de reserva (*bulk*) `100–220 µF >= 6.3 V` low-ESR** entre `BAT+` y `GND` cerca de la etapa de potencia para amortiguar transitorios de conmutación del motor 8520 + arranque de servos y evitar *brownouts* a media batería.
- **Mejora propuesta:**
  - Colocar explícitamente un **interruptor/conector maestro en `BAT+`** aguas arriba de todas las ramas (incluido el divisor `VBAT`) en `01_brushed.mmd`, `02_brushless.mmd`, `03_accesorios.mmd` y `esquematicos.py`.
  - Añadir el capacitor *bulk* `C_bulk 100–220 µF` en `06_motor_brushed` y **pre-renderizar los archivos `.svg`** en `Anexos_tecnicos/diagramas/` para que estén disponibles sin instalar Python ni `schemdraw`.

#### P0.5. Integridad de paquete (`CRC16`), histéresis de reconexión, filtro `DLPF` en MPU6050 y telemetría ESP-NOW de retorno
- **Mejora propuesta:**
  - Añadir campo `uint8_t version` y `uint16_t crc16` al `struct Packet`, y exigir al menos `3` paquetes válidos consecutivos tras pérdida de enlace antes de habilitar `allowArm`.
  - En `IMU.ino`, configurar explícitamente el filtro digital interno del MPU6050 (`registro 0x1A DLPF_CFG = 3` → `44 Hz` o `4` → `21 Hz`) y las escalas `±250 °/s` / `±2 g`; sin `DLPF`, las vibraciones mecánicas del motor 8520 introducen *aliasing* severo a `100 Hz` de muestreo.
  - Aprovechar la bidireccionalidad de **ESP-NOW** en una variante avanzada `1C+/3D` para que `RX` envíe cada `200–500 ms` un paquete ligero de telemetría (`vbat_mv`, `rssi`, `armed`, `packet_loss`) al `TX`, alertando en tierra antes de agotar la LiPo 1S o salir de alcance.

---

### Prioridad P1 — Consistencia Física, BOM Local y Funcionalidad Web (`AeroLab_Web_v03.html`, `Compras_y_balance.xlsx`, `dimensionar.py`)

#### P1.1. Unificar parámetros físicos entre PDF, Web, Excel y `dimensionar.py`
- **Divergencias detectadas hoy:**
  1. `CLmáx` y `ρ` por defecto: el PDF (pág. 3), la Web y el Excel usan `CLmáx = 0.90`, `ρ = 1.20 kg/m³` → **$V_s = 4.74\text{ m/s}$**; en cambio `dimensionar.py` usa `CLmáx = 0.80`, `ρ = 1.225 kg/m³` → **$V_s = 4.98\text{ m/s}$**.
  2. Autonomía de ejemplo: el PDF (pág. 7), la Web y `dimensionar.py` usan `I_media = 1.4 A` y `80%` utilizable → **$8.57\text{ min}$**; el Excel (`Peso y CG`, filas 26–29) usa `1.5 A` y `75%` utilizable → **$7.50\text{ min}$**.
- **Mejora propuesta:**
  - Unificar todos los artefactos en un único conjunto canónico de parámetros de referencia (p. ej. un archivo `datos_referencia.json` validado por un test automatizado contra `dimensionar.py`, `Compras_y_balance.xlsx` y `AeroLab_Web`).

#### P1.2. Corregir la brecha de la Ruta Comercial ("Alternativa RC") en 1S para el mercado mexicano
- **Problema detectado:**
  - En `Compras_y_balance.xlsx` (filas 27–29) y en la Web (`baseBOM`), la ruta comercial suma `FlySky FS-i6X` (`$1,299 MXN`), `4 pilas AA` (`$40–$80 MXN`) y un `AIO micro brushed` listado en **`$0.00 MXN`** (`GBP 48` sin convertir, tienda de Reino Unido). El receptor `FS-iA6B` incluido con la radio pesa ~15 g y requiere `4.0–6.5 V` (no opera seguro directo en LiPo 1S).
- **Mejora propuesta:**
  - Sustituir o complementar el AIO de `GBP 48` por una combinación **1S real, ligera y fácil de conseguir en México/AliExpress**:
    - Micro-receptor **FS2A 4CH PWM AFHDS 2A** (`~0.9 g`, opera a `3.3–10 V` / 1S, `~$120–$190 MXN`).
    - Micro-ESC **brushed 1S 5A** (`~1.0–1.5 g`, `~$60–$110 MXN`) + los mismos 2 microservos 1S de Etapa 1.
  - Con esto el presupuesto de la Ruta Comercial queda completo, sin partidas en `$0`, y con masa embarcada real de `~5.8 g`. Añadir también nota informativa sobre **ExpressLRS (ELRS 2.4 GHz PWM)** como estándar moderno alternativo.

#### P1.3. Añadir **Importación JSON**, **Bitácora de Vuelo/Banco** e **Impresión de Ficha Pre-Vuelo** en `AeroLab_Web_v03.html`
- **Problema detectado:**
  - La aplicación web permite *Exportar* `.json` (`AeroLab_ficha.json`), pero **no permite *Importar* ese `.json`** para restaurar el progreso en otro navegador o teléfono en el campo de vuelo, ni persiste las ediciones de la tabla de masas (`parts` en `#balance`) en `localStorage`.
  - Tampoco incluye en la Web la **Bitácora de ensayos** que sí aparece en el Excel (hoja `Bitácora`) y en la pág. 12 del PDF.
- **Mejora propuesta:**
  - Añadir botón **"Importar ficha (.json)"** (con validación de esquema y retrocompatibilidad con `aerolab03_*`), persistir la tabla de componentes de `Peso y CG` en `localStorage`, incorporar una pestaña/panel de **Bitácora de Ensayos y Vuelos** exportable a CSV/JSON, y añadir hoja de estilos `@media print` para imprimir en 1 página la ficha del avión + lista de verificación pre-vuelo.

---

### Prioridad P2 — Mejoras Pedagógicas y de Modelado Aerodinámico en la Web (`AeroLab_Web_v03.html` + Manual)

#### P2.1. Asistente geométrico de ala trapezoidal (Cuerda raíz/punta → Área y CMA)
- **Problema detectado:**
  - El PDF en Fase 0 (pág. 4) pide medir `Cuerda raíz / punta`, pero la Web pide introducir directamente `CMA (mm)` y `Área alar real (dm²)` sin calcularlos. Casi todos los planeadores de espuma de 30–50 cm tienen alas trapezoidales o con estrechamiento.
- **Mejora propuesta:**
  - Añadir en la *Ficha de tu avión* entradas opcionales de `Cuerda raíz (mm)` y `Cuerda punta (mm)` que calculen automáticamente el área trapezoidal $S = \frac{b(c_r+c_t)}{2}$ y la cuerda media aerodinámica $\text{CMA} = \frac{2}{3}c_r\frac{1+\lambda+\lambda^2}{1+\lambda}$ ($\lambda = c_t/c_r$) junto con el desplazamiento longitudinal del borde de ataque de la CMA cuando hay flecha, permitiendo igualmente ajuste manual si el ala es elíptica.

#### P2.2. Conectar el experimento físico de planeo de Fase 0 con el Laboratorio 01 (Polar simplificada $L/D$ y tasa de descenso)
- **Problema detectado:**
  - En el Laboratorio 01 (`#vuelo`) solo se calcula $L$, pero no la resistencia $D$ ni la relación de planeo $L/D$.
- **Mejora propuesta:**
  - Incorporar una polar parabólica didáctica ($C_D = C_{D0} + \frac{C_L^2}{\pi e \text{AR}}$) y un mini-estimador experimental de **Fase 0**: al ingresar la **altura de lanzamiento** (p. ej. `1.5 m`), la **distancia horizontal recorrida** (p. ej. `11.0 m`) y el **tiempo de planeo** (p. ej. `2.1 s`) medidos por el niño en el parque, la Web estima directamente la relación de planeo real $L/D \approx d/h = 7.3$, la velocidad media $V \approx 5.29\text{ m/s}$ y la tasa de descenso del planeador real.

#### P2.3. Selector de altitud local para densidad del aire ($\rho$) y alertas geométricas en Peso y CG
- **Mejora propuesta:**
  - Añadir junto al slider de $\rho$ presets educativos por altitud (`Nivel del mar 0 m → 1.225 kg/m³`, `1,500 m → 1.06 kg/m³`, `2,240 m CDMX/Altiplano → 0.98 kg/m³`) para visualizar el incremento real en velocidad de pérdida (+11–12% en altiplano).
  - En `#balance`, añadir límites configurables de cabina (`x_min`, `x_max` disponibles para la batería) para alertar cuando `Calcular posición de batería` arroje una coordenada inviable (como los `82.98 mm` del ejemplo si la cabina termina en `45 mm`), sugiriendo acortar el morro del motor o reubicar RX/servos, más un estimador opcional del volumen de cola horizontal $V_H$ y margen estático.

---

### Prioridad P3 — Arquitectura del Repositorio, Mantenibilidad y Verificación Automatizada

#### P3.1. Des-minificar fuentes Web manteniendo un único `.html` portable de salida
- **Problema detectado:**
  - `AeroLab_Web_v03.html` concentra 70 KB en solo **91 líneas**, lo que dificulta revisiones `git diff`, auditorías entre ramas y mantenimiento colaborativo.
- **Mejora propuesta:**
  - Formatear limpiamente el HTML/CSS/JS (o mantener `src/` legible + un script `build_web.py` con librería estándar de Python que genere `AeroLab_Web.html` en un solo archivo autocontenido sin requerir Node.js ni npm).

#### P3.2. Fuente reproducible del Manual PDF y suite de validación (`tests/` + CI)
- **Problema detectado:**
  - `AeroLab_Manual_v03.pdf` es un binario sin código fuente editable en el repo; el firmware nunca ha pasado por un compilador en CI; y los cálculos están triplicados entre Python, JS y Excel sin pruebas cruzadas.
- **Mejora propuesta:**
  - Incorporar la fuente editable del manual (HTML imprimible / Typst / Markdown) para regenerar el PDF sin desincronizarse de la Web.
  - Añadir `platformio.ini` (o script con `arduino-cli`) con entornos `tx_esp32`, `rx_esp32c3` e `imu_esp32c3` para garantizar que los tres sketches compilan sin errores ni warnings.
  - Añadir `tests/test_consistencia.py` (`pytest` / `unittest`) que valide las ecuaciones de `dimensionar.py`, verifique las fórmulas de `Compras_y_balance.xlsx` y compruebe paridad numérica con el modelo de la Web.

---

## 3. Matriz de Contraste Crítico ("con pinzas") frente al Brief de DeepSeek

> **Trazabilidad en Git:**
> - `main` (`bc5adf8`): Baseline original intacto `AeroLab v0.3`.
> - `propuestas/mejoras-v04` (`aba3f6e`): Primera iteración completa `AeroLab v0.4` (Gemini).
> - `propuestas/v04-contraste-deepseek`: Rama derivada donde se evalúa rigurosamente la propuesta de DeepSeek, se ejecutan simulaciones reales (`Ngspice`, `FreeCAD`, `SolidCraft`) y se profundizan las ecuaciones y explicaciones didácticas del Manual PDF.

| Eje | Propuesta Base v0.4 (`aba3f6e`) | Propuesta Externa (DeepSeek) | Evaluación Ingeniería ("con pinzas") y Decisión |
|---|---|---|---|
| **A1 · Caída 1S, *Brownout* y `C_bulk`** | Modelo óhmico $\Delta V = I_{\text{pico}} R_s = 0.31\text{ V}$ ($3.70 \to 3.39\text{ V}$) + `C_bulk 220 µF` + Buck-Boost `3.3 V` | Exige que en SPICE $V_{\text{BAT,min}} > 3.45\text{ V}$ bajo pico de $3.1\text{ A}$ desde $V_{\text{oc}}=3.3\text{--}4.2\text{ V}$ con $R_s=0.10\;\Omega$ y $C_{\text{bulk}}=220\;\mu\text{F}$ | **CORREGIDO CON PINZAS (Error físico de DeepSeek):** Por Ley de Ohm, a $V_{\text{oc}}=3.70\text{ V}$ y $3.098\text{ A}$, la caída DC es $0.310\text{ V} \Rightarrow V_{\text{BAT}}=3.390\text{ V} < 3.45\text{ V}$. Como $\tau = R_s C_{\text{bulk}} = 22\;\mu\text{s}$, `220 µF` **filtra el rizado PWM de 10 kHz ($T=100\;\mu\text{s}$)**, NO una descarga de varios segundos. Lo que evita el *brownout* es el **Buck-Boost 3.3 V** (opera hasta $V_{\text{in}}\approx 2.7\text{ V}$, margen real $+690\text{ mV}$ a $3.7\text{ V}$ y $+490\text{ mV}$ a $3.5\text{ V}$). Además, añadimos persistencia temporal (`1.5 s`) a `LOW_BAT_MV` en `RX.ino` para que un acelerón puntual no dispare falsa alarma. |
| **A2–A4 · Buck-Boost, Divisor ADC y MOSFET en `Ngspice`** | Esquemáticos SVG + cálculo analítico | Simular en `Ngspice` (`brownout.cir`, `buckboost.cir`, `divisor.cir`, `mosfet.cir`), corte $f_c\approx 32\text{ Hz}$ y reparto de carga con $C_{\text{sample}}$ del ADC | **ADOPTADO:** Excelente aporte. `Ngspice` está instalado localmente; simulamos los 4 circuitos reales y añadimos al Manual PDF la ecuación y explicación del filtro RC ($R_{\text{Th}}=50\text{ k}\Omega$, $f_c=31.8\text{ Hz}$) y por qué `100 nF` elimina el error de muestreo del ADC SAR. |
| **B1–B3 / D1 · CAD 3D y Fórmula del Punto Neutro** | Heurístico simplificado `npPct = 25 + 40.3 * V_H` en `app.js` | Validar geometría/CG/varillaje en `FreeCAD` + `SolidCraft` (STEP) y derivar $x_{\text{NP}}$ real con $a_t/a_w$ y *downwash* $\partial\varepsilon/\partial\alpha$ | **ADOPTADO:** Gran hallazgo. Tanto `freecadcmd` como `solidcraft-cli` están disponibles. Reemplazamos el heurístico por la ecuación aerodinámica clásica $\frac{x_{\text{NP}}}{\text{CMA}} = 0.25 + \eta_h V_H \frac{a_h}{a_w}(1 - \frac{d\varepsilon}{d\alpha})$ con alargamientos finitos, logrando margen estático en $8\text{--}15\%$ y explicándola intuitivamente en el PDF. |
| **C1–C4 · Firmware, Core 3.0.7, `secrets.h` y CI** | `platformio.ini` tenía `espressif32@^6.9.0` (core 2.x) y `RX.ino` salía mudo si fallaba `ledcAttach` | Alinear `platformio.ini` con Arduino-ESP32 `3.0.7`, imprimir error de `ledcAttach`, extraer `secrets.h` y añadir GitHub Actions CI + check en `tests/` | **ADOPTADO AL 100%:** `espressif32@6.9.0` en efecto compilaba core 2.x (donde no existe la nueva firma `ledcAttach` de `3.0.7`). Corregimos `platformio.ini` (`pioarduino` `51.03.07` = core `3.0.7`), verificamos con `arduino-cli` si el core está en caché, añadimos `secrets.h.example` y `.github/workflows/ci.yml`. |
| **D2–D5 · Mejora profunda del Manual PDF (Fórmulas + Explicaciones)** | Manual PDF v0.4 de 12 págs. | Unificar ejemplo Fase 0 (`11.0 m / 2.1 s`), limpiar fallback en `build_web.py`, documentar ADC y sección de Validación por Simulación | **ADOPTADO Y AMPLIADO (Prioridad #1 del usuario):** Enriquecemos a fondo el Manual PDF con desgloses paso a paso de todas las fórmulas (Aerodinámica, Punto Neutro y *downwash*, Cinemática exacta del varillaje, Constante de tiempo RC/PWM vs caída óhmica DC, Reparto de carga del ADC, Conmutación MOSFET + diodo Schottky) y tabla/gráficas reales de validación SPICE + CAD. |

