# Firmware AeroLab v0.4 — Banco e Integración Progresiva

Diseñado y verificado por compilación real sobre **Arduino-ESP32 `3.x`** (`3.0.7` – `3.3.x`, API ESP-IDF 5.x) tanto con `arduino-cli` / **Arduino IDE 2.x** como con **PlatformIO** (`pioarduino 51.03.07` en `platformio.ini`).

## 1. Configuración indispensable de placas y `secrets.h`
- **Secretos fuera de Git (`secrets.h`)**: Copia `secrets.h.example` como `secrets.h` en esta misma carpeta (`Anexos_tecnicos/firmware/secrets.h`, ignorado por `.gitignore`) y coloca ahí `AEROLAB_TX_MAC`, `AEROLAB_RX_MAC`, `AEROLAB_PMK` y `AEROLAB_LMK`. Si aún no creas `secrets.h`, ambos sketches compilan limpiamente en modo diagnóstico imprimiendo su MAC cada 2 segundos.
- **`TX/TX.ino` (Mando en tierra)**: Placa `ESP32 Dev Module` (`esp32:esp32:esp32`), velocidad `115200`.
- **`RX/RX.ino` (Receptor embarcado)**: Placa `ESP32C3 Dev Module` (`esp32:esp32:esp32c3:CDCOnBoot=cdc`), **activar obligatoriamente `Tools -> USB CDC On Boot -> Enabled`**.
- **`IMU/IMU.ino` (Laboratorio Etapa 3)**: Compila sin cambios tanto para `ESP32C3 Dev Module` (`SDA=GPIO1`, `SCL=GPIO10`) como para `ESP32 Dev Module` (`SDA=GPIO21`, `SCL=GPIO22`).

## 2. Mapa de pines unificado del `ESP32-C3 SuperMini` (Etapas 1 a 3 sin recablear)
| Pin | Función en AeroLab v0.4 | Notas eléctricas críticas |
|---|---|---|
| `3V3` | Salida regulada Buck-Boost `3.3 V` (`≥600 mA`) | No alimentar desde USB y `3V3` externo simultáneamente. |
| `GND` | Retorno común en estrella | Unir con batería, servos y fuente de `Q1` (MOSFET). |
| `GPIO0` | `ADC1_CH0` ← Divisor `VBAT` (`100k / 100k + 100nF`) | Conectar **después** del interruptor maestro para no inyectar tensión con `VDD=0`. |
| `GPIO1` | `I²C SDA` ↔ `MPU6050` (Etapa 3) | Lógica `3.3 V` exclusivamente. |
| `GPIO3` | `PWM Motor` (`10 kHz`) → `Rg 100 Ω` a puerta MOSFET | Colocar `Rpd 100 kΩ` a `GND` para mantener motor apagado durante el reset. |
| `GPIO4` | `LED estado externo` → `330 Ω` + LED rojo a `GND` | Parpadeo lento = sin MAC; pulso corto = enlace desarmado; fijo = armado; rápido = batería baja. |
| `GPIO5` | `PWM Elevador` (`50 Hz`, `1000–2000 µs`) | Alimentar potencia del servo directo desde `BAT+ 1S` (no desde el pin `3V3`). |
| `GPIO6` | `PWM Timón` (`50 Hz`, `1000–2000 µs`) | Ídem. |
| `GPIO7` | `PWM Alerones` (`50 Hz`, Etapa 2) | Ídem. |
| `GPIO10` | `I²C SCL` ↔ `MPU6050` (Etapa 3) | Lógica `3.3 V`. |
| `GPIO2, 8, 9` | **RESERVADOS (NO USAR)** | Pines de *strapping* del arranque del ESP32-C3 (`GPIO8` tiene el LED onboard invertido). |
| `GPIO18, 19` | **RESERVADOS (NO USAR)** | Líneas `USB D-` y `USB D+` nativas. |

## 3. Emparejamiento y pruebas de seguridad en Fase 1A (SIN hélice)
1. Carga `TX.ino` y `RX.ino` con la batería desconectada. Abre el Monitor Serie (`115200`): cada placa imprime su `MAC local` cada 2 segundos mientras `peer[]` siga en ceros.
2. Copia la MAC del `RX` en `peer[]` de `TX.ino`, y la MAC del `TX` en `peer[]` de `RX.ino`. Personaliza los 16 bytes de `pmk` y `lmk` con valores idénticos en ambos sketches y vuelve a cargar.
3. En `TX`, alimenta los potenciómetros y joysticks **únicamente a `3.3 V`**. Verifica en el Monitor Serie los valores `ADC[gas, elev, rud, ail]` y ajusta `mn[]`, `mid[]` y `mx[]`. El pin `GPIO26` a `GND` selecciona **Dual-Rate alto (`±75%`)**; abierto deja **modo Entrenador (`±40%`)** con Expo suave del `25%`.
4. **Prueba obligatoria de Failsafe y Anti-rearme** (con `ENABLE_MOTOR_OUTPUT = false`, observando LED y servos):
   - Con gas al mínimo y switch de armado (`GPIO27`) desactivado, verifica `armado=0` y pulso corto en el LED del RX.
   - Activa switch de armado con gas `≤ 3%` → el LED queda fijo (`armado=1`) y los servos responden.
   - Apaga o desconecta el `TX` → en `≤ 200 ms` el `RX` pasa a `armado=0`, centra servos a `1500 µs` y apaga motor.
   - Vuelve a encender el `TX` dejando el switch en posición *armado* → **el `RX` NO debe armarse** hasta que pases primero el switch a *desarmado*, bajes gas al mínimo y vuelvas a armar.

## 4. Mejoras respecto a v0.3
- **Integridad `CRC-16/CCITT`** en cada paquete de control y telemetría.
- **Histéresis de reconexión** (`3` paquetes válidos consecutivos antes de permitir rearme).
- **Telemetría bidireccional ESP-NOW (`4 Hz`)**: el `RX` devuelve `VBAT (mV)` y alerta de batería baja (`< 3.45 V` bajo carga) al Monitor Serie del `TX` y mediante parpadeo rápido del LED.
- **Filtro `DLPF 44 Hz` en `IMU.ino`** y compatibilidad dual automática con `ESP32-C3` y `ESP32`.
- **Nota importante de vuelo**: No habilitar `ENABLE_MOTOR_OUTPUT = true` hasta la Fase 1C en bancada fija. Para el primer vuelo al aire libre, realiza siempre una prueba de alcance en tierra (*Range Check* ≥ 60–80 m en distintas orientaciones) o considera la **Ruta Comercial 1S (`FlySky FS-i6X + micro-RX FS2A`)** descrita en el manual.
