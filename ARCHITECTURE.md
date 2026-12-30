# Arquitectura de AeroLab v0.4

Documento de alto nivel para contribuir al proyecto. Idioma principal: español.

## Fuente canónica y flujos

```mermaid
flowchart TD
    DR["Anexos_tecnicos/codigo/datos_referencia.json<br/>(fuente canónica de física, potencia y pinout)"]
    DIM["Anexos_tecnicos/codigo/dimensionar.py"]
    XLS["Anexos_tecnicos/codigo/actualizar_excel.py"]
    XLSX["Compras_y_balance.xlsx"]
    TX["manual_src/AeroLab_Manual_v04.tex<br/>+ generar_figuras_manual.py"]
    PDF["AeroLab_Manual_v04.pdf"]
    FW["Anexos_tecnicos/firmware/<br/>TX, RX, IMU (ESP32-C3)"]
    WEB["web_src/<br/>template.html · styles.css · data.js · app.js<br/>sim_flight.js · sim3d.js · lab_extra.js"]
    BUILD["web_src/build_web.py"]
    HTML["AeroLab_Web_v04.html<br/>(un solo archivo, 100% offline)"]
    DOCS["docs/index.html + docs/AeroLab_Manual_v04.pdf<br/>(GitHub Pages desde main)"]
    TEST["tests/test_consistencia.py"]

    DR --> DIM
    DR --> XLS --> XLSX
    DR --> TX
    TX --> PDF
    DR --> WEB
    WEB --> BUILD --> HTML
    HTML --> DOCS
    PDF --> DOCS
    WEB --> TEST
    FW --> TEST
    XLSX --> TEST
    PDF --> TEST
```

## Componentes

- **Web (`web_src/`)**: se ensambla en un único HTML sin CDN ni dependencias
  externas. `template.html` contiene las secciones; `app.js` la lógica de los
  laboratorios; `data.js` los datos didácticos; `sim_flight.js` la física 6DOF
  simplificada (sin DOM); `sim3d.js` el simulador 3D, cámara, fuerzas y
  gráficas; `lab_extra.js` las calculadoras de hélice/motor y de varillas.
- **Compilación web (`web_src/build_web.py`)**: incrusta estilos, datos, JS y
  esquemáticos SVG en `AeroLab_Web_v04.html` y publica copia en `docs/`.
- **Manual (`manual_src/`)**: XeLaTeX (`AeroLab_Manual_v04.tex`) y figuras
  generadas con Python. El PDF compilado se copia a la raíz y a `docs/`.
- **Firmware (`Anexos_tecnicos/firmware/`)**: sketches de transmisor, receptor
  e IMU para ESP32-C3 con pinout unificado, failsafe y protección de batería.
- **Diseño (`Anexos_tecnicos/diagramas/`, `simulaciones/`)**: esquemáticos SVG,
  diagramas Mermaid, netlists ngspice y modelos CAD.
- **Pruebas (`tests/test_consistencia.py`)**: verifica paridad de fórmulas
  entre JSON, Excel, manual y web; sintaxis/DOM de la web; firmware y PDF.

## Datos y estado del usuario

La web guarda el avance, la bitácora y la BOM en `localStorage` bajo el prefijo
`aerolab04_` (compatible con `aerolab03_`). No hay backend ni telemetría.

## Publicación

GitHub Pages sirve `docs/` desde la rama `main` del repositorio
(`https://arrdguez.github.io/AeroLab/`). Los cambios deben integrarse en
`main` para verse en la web pública.

## Licencias

Ver `LICENSE`: MIT para código/web/firmware, CERN-OHL-S-2.0 para hardware y
CC BY-SA 4.0 para manual y textos.
