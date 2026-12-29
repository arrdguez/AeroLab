# Referencias auditadas | 28/12/2026

Se consultaron las páginas públicas de los proyectos. No se incorporó código de terceros ni se afirma haber compilado o probado sus ejemplos. Antes de reutilizar código: fijar commit y versión de dependencias, revisar licencia, pinout, protocolo, temporización y pruebas; conservar atribución.

| Fuente | Utilidad | Restricción |
|---|---|---|
| [dRehmFlight](https://github.com/nickrehm/dRehmFlight) | Arquitectura de lazo, IMU, mezclas y estabilización | Teensy 4.0/4.1 y MPU6050; no es firmware directo para ESP32-C3. |
| [madflight](https://madflight.com/) | Ejemplos de avión y API de sensores/control; primera opción para etapa avanzada | ESP32, ESP32-S3, RP2040, RP2350, STM32 según documentación; no asumir C3 ni ESP-NOW compatibles. |
| [RCduino](https://github.com/RCduino/RCduino) | Biblioteca de control de vehículos y ejemplos | Repositorio MIT; revisar soporte concreto y pruebas, no evidencia independiente de fiabilidad aeronáutica. |
| [ArduinoNavLights](https://github.com/MKme/ArduinoNavLights) | Lógica de luces y estrobos por canal RC | El README advierte que su PCB no está probado; usar como referencia, no como placa certificada. |
| [WingLights_PPM](https://github.com/EAndocs/WingLights_PPM) | Patrones RGB con PPM | Usa tres canales de control PPM; no compatible automáticamente con ESP-NOW; consumo y masa de tiras excluyen uso inicial. |
| [rc-plane-telemetry](https://github.com/bubi-luka/rc-plane-telemetry) | Sensores y telemetría con Arduino Nano | No trasladar Nano ni protocolo sin revisión; primero lectura local de voltaje. |
| [Schemdraw](https://github.com/cdelker/schemdraw) / [documentación](https://schemdraw.readthedocs.io/en/stable/) | Esquemáticos en Python | Versión objetivo 0.23; dependencia no disponible localmente en creación. |

## Fuentes de componentes y datos
- ESP32-C3: https://documentation.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32c3/schematic-checklist.html — 3.3 V, capacidad de fuente >=500 mA, desacoplo.
- ADC: https://docs.espressif.com/projects/arduino-esp32/en/latest/api/adc.html — rango y calibración.
- Pololu S7V8F3: https://www.pololu.com/product/2122/ y https://www.pololu.com/product/2122/specs — regulador 3.3 V, 0.6 g sin pines, USD 9.95 de referencia, corriente según Vin.
- BETAFPV 0802SE: https://betafpv.com/products/0802se-22000kv-brushless-motors — 19500 KV, 1S, 1.83 g. https://betafpv.com/products/meteor75-brushless-whoop-quadcopter-1s — referencia de hélice 40 mm de dos palas en microdron. No se dispone de curva de empuje/paso para este avión; candidato, no selección final.
