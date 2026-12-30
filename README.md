# AeroLab v0.4 — De planeador de espuma a avión radiocontrolado

Plataforma educativa e interactiva (pensada para un adulto y un joven de 10 a 13 años) que guía paso a paso la conversión de un planeador comercial de espuma (35–50 cm) en un entrenador radiocontrolado, integrando física del vuelo fácil de entender, electrónica 1S, control mecánico y estabilización con IMU.

## Web publicada
**https://arrdguez.github.io/AeroLab/** (GitHub Pages desde `docs/`). El manual PDF está en la misma URL: `https://arrdguez.github.io/AeroLab/AeroLab_Manual_v04.pdf`.

## Dos recursos principales (listos para usar sin conexión)
1. **`AeroLab_Manual_v04.pdf`** (19 páginas): Manual de taller, teoría intuitiva con ecuaciones explicadas símbolo por símbolo, comparativa real de sistemas de Radio Control en México (incluyendo el análisis técnico del helicóptero plástico **ULTRAX RC** de Tiendas 3B, la **Ruta Comercial 1S** con micro-receptor `FS2A` y la **Ruta DIY `ESP32`**), protocolo del primer vuelo y bitácora de campo. Incluye un **camino de lectura recomendado** en la Sección 1 (el mismo que guía la web).
2. **`AeroLab_Web_v04.html`**: Laboratorio interactivo 100% offline en un solo archivo HTML. Ábrelo directamente en Chrome, Edge o Firefox:
   - **1. Ruta y Taller**: 6 puertas de avance con instrucciones prácticas de corte, bisagras y montaje + asistente geométrico de **ala trapezoidal** + importación/exportación JSON e impresión. Incluye la guía interactiva **Camino de lectura**.
   - **2. ¿Qué Radio Elegir?**: Selector interactivo de rutas RC y radiografía técnica del helicóptero **ULTRAX RC** de Tiendas 3B.
   - **3. Aerodinámica**: Flujo animado, curvas $C_L$, $C_D$ y $L/D$, presets de altitud en México (playa vs. Bajío vs. CDMX/Toluca), viraje inclinado y **calculadora real de lanzamiento en el parque (Fase 0)**.
   - **4. Peso y CG**: Subibaja de momentos con verificación del hueco real de cabina, plantillas DIY (`47.4 g`) y Comercial FlySky 1S (`44.0 g`), y estimador de Punto Neutro / Margen Estático.
   - **5. Mandos 3D y Varillaje**: Modelo 3D orbital, Dual-Rates/Expo, osciloscopio PWM de 20 ms, simulador mecánico `r_servo` vs. `r_horn` y calculadora de torsión y peso de varillas de alerones.
   - **6. Simulador 3D**: Vuelo 3D del planeador azul con física 6DOF simplificada, cámara orbital, vectores de fuerzas (peso, sustentación, resistencia, empuje), gráficas en vivo, comparación de CG y parámetros de masa, CG, empuje, envergadura y cuerda.
   - **7. Electrónica Explicada**: qué hace cada componente y por qué importa, en dos ríos (energía e información) con analogías y datos de simulación.
   - **8. Potencia 1S y Pines**: Calculadora de picos, gráfica de caída de tensión (*brownout*), esquemas vectoriales integrados con el **pinout unificado del ESP32-C3 SuperMini** y calculadora de hélices/empuje del motor 8520.
   - **9. Estabilización PID**: Respuesta comparada con/sin PID + efecto de las vibraciones del motor 8520 con y sin filtro digital `DLPF 44 Hz`.
   - **10. Compras (BOM)** y **11. Bitácora y Videos**: Presupuesto editable en MXN y cuaderno de campo exportable a CSV/JSON.

## Licencia y arquitectura
- **`LICENSE`**: licenciamiento explícito (MIT para código/web/firmware, CERN-OHL-S-2.0 para diseño de hardware y CC BY-SA 4.0 para manual y textos). Textos completos en `LICENSES/`.
- **`ARCHITECTURE.md`**: diagrama Mermaid y flujo de datos del proyecto.

## Estructura reproducible del repositorio
- `manual_src/`: Código fuente reproducible en XeLaTeX (`AeroLab_Manual_v04.tex`) y generador de figuras vectoriales (`generar_figuras_manual.py`).
- `web_src/`: Módulos legibles (`template.html`, `styles.css`, `data.js`, `app.js`) y ensamblador `build_web.py` que produce `AeroLab_Web_v04.html`.
- `Anexos_tecnicos/`:
  - `Compras_y_balance.xlsx` (5 hojas con fórmulas dinámicas, incluida `Rutas RC`) y su generador `codigo/actualizar_excel.py`.
  - `codigo/datos_referencia.json` y `codigo/dimensionar.py`: Fuente canónica y calculadora CLI.
  - `diagramas/`: Diagramas Mermaid (`.mmd`), `esquematicos.py` (6 esquemáticos `.svg`), `isometricos.py` (2 diagramas isométricos 3D del cableado completo) y sus `.svg` pre-renderizados.
  - `firmware/`: Sketches `TX/TX.ino`, `RX/RX.ino`, `IMU/IMU.ino` con CRC16, pinout unificado ESP32-C3, telemetría `VBAT`, `DLPF 44 Hz` y `platformio.ini`.
  - `simulaciones/`: Netlists `ngspice` (brownout, divisor VBAT, MOSFET, buck-boost) y modelos CAD 3D (FreeCAD + SolidCraft).
- `tests/test_consistencia.py`: Suite automatizada que valida paridad física, fórmulas Excel, sintaxis/DOM de la Web, firmware y PDF (`python3 -m unittest discover -s tests -v`).
- `PROPUESTAS_MEJORAS.md`: Registro de auditoría `v0.3 → v0.4` y matriz lista para contrastar propuestas de otros modelos.

> **Rama base `main`**: Conserva intacta la versión original `AeroLab v0.3` tal como se recibió.
