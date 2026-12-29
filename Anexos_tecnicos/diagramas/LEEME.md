# Diagramas AeroLab
- .mmd: abrir en https://mermaid.live/ (pegar contenido). Rojo: potencia positiva o fases; negro: retorno; azul discontinuo: señal. Son bloques, no esquemas de PCB; las ramas de alimentación llevan ambos conductores y GND común.
- Python 3: `python -m pip install -r requirements.txt`, después `python esquematicos.py`. Genera 3 SVG. Se verificó sintaxis Python; la librería no estuvo disponible en el entorno de creación, por lo que no se verificó render ni API en ejecución. Revisar dibujo y conexiones antes de soldar.
- La variante brushless exige un ESC 1S separado con entrada de mando documentada (PWM o protocolo compatible). No conectar las fases al MOSFET del brushed. El archivo RX.ino de v0.1 no controla un ESC brushless directamente.
