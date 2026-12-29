# Diagramas y Esquemáticos AeroLab v0.4

- **Archivos `.mmd` (Mermaid)**: Diagramas de arquitectura funcional (`01_brushed.mmd`, `02_brushless.mmd`, `03_accesorios.mmd`). Código de color: **rojo** = potencia positiva (`BAT+` / `3.3 V`), **negro** = retorno `GND` común en estrella, **azul discontinuo** = señales de control/datos. Incluyen el interruptor maestro aguas arriba de todo el bus `BAT+` (incluido el divisor `VBAT`) para impedir *back-powering* del GPIO con el regulador apagado.
- **Archivos `.svg` pre-renderizados y `esquematicos.py`**: Ejecuta `python3 esquematicos.py` (sin dependencias externas) para regenerar los 4 esquemáticos vectoriales listos para abrir en cualquier navegador:
  - `04_led.svg`: Indicador de estado en `GPIO4`.
  - `05_divisor.svg`: Divisor `100 kΩ / 100 kΩ + 100 nF` hacia `GPIO0 (ADC1_CH0)` tras el interruptor maestro.
  - `06_motor_brushed.svg`: Etapa MOSFET canal N lógico en `GPIO3` con diodo Schottky `SS14/SS34`, filtro `100 nF` en motor y capacitor *bulk* `220 µF` low-ESR anti-brownout.
  - `07_pinout_esp32c3.svg`: Mapa de pines unificado del `ESP32-C3 SuperMini` válido desde Fase 1A hasta Etapa 3 sin recablear.
- **Diagramas isométricos 3D (`isometricos.py` → `10_potencia_iso.svg`, `11_control_iso.svg`)**: cableado completo en vista 3D estilo *breadboard*, generado sin dependencias externas. `10_potencia_iso.svg` sigue el río de la energía (LiPo → SW1 → C_bulk → Buck-Boost → ESP32-C3, y bus 1S → MOSFET/Schottky → motor y servos); `11_control_iso.svg` sigue el río de la información (ESP32-C3 ↔ MPU6050 I²C, divisor VBAT, LED, PWM motor y servos, ESP-NOW). También se convierten a PDF para el manual (`manual_src/fig_06_potencia_iso.pdf`, `fig_07_control_iso.pdf`).
- **Nota brushless**: La variante brushless (`02_brushless.mmd`) requiere un ESC 1S trifásico con protocolo PWM de servo (50 Hz, 1000–2000 µs) o DShot; nunca conectar fases de un motor BLDC a la etapa MOSFET de un motor brushed.
