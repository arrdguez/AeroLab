// Datos canónicos AeroLab v0.4 — sincronizados con Manual PDF, dimensionar.py y Compras_y_balance.xlsx
const TABS = [
  ['ruta', '1. Ruta y Taller'],
  ['radio', '2. ¿Qué Radio Elegir?'],
  ['vuelo', '3. Aerodinámica'],
  ['balance', '4. Peso y CG'],
  ['mandos', '5. Mandos 3D y Varillaje'],
  ['simulador', '6. Simulador 3D'],
  ['electronica', '7. Electrónica Explicada'],
  ['potencia', '8. Potencia 1S y Pines'],
  ['estab', '9. Estabilización PID'],
  ['compras', '10. Compras (BOM)'],
  ['bitacora', '11. Bitácora y Videos']
];

const PHASES = [
  {
    id: '0',
    name: 'Planeador sin electrónica (medir y planear)',
    goal: 'Comprobar que la espuma vuela recto por sí sola y medir su geometría real antes de gastar un peso.',
    lab: 'vuelo',
    why: 'Un motor no arregla un avión chueco ni mal equilibrado: solo hace que choque más rápido. Si lanzándolo con la mano baja en una rampa suave y recta, ya tienes el 70% del éxito.',
    steps: [
      'Pesa el planeador vacío en la báscula de 0.1 g y mide envergadura, cuerda en la raíz (junto al fuselaje) y cuerda en la punta.',
      'Equilíbralo sobre dos lápices o las yemas de los dedos para hallar y marcar con plumón su Centro de Gravedad (CG) original.',
      'En un parque sin viento, lánzalo horizontalmente desde ~1.5 m de altura (ni hacia arriba ni hacia abajo). Mide cuántos metros avanza y cuántos segundos tarda.',
      'Pega gradualmente con cinta de pintor pequeñas monedas o plastilina justo sobre la marca del CG hasta simular ~45 g totales, verificando que el ala no se doble y que siga planeando con nobleza.'
    ],
    checks: [
      'Masa vacía, envergadura, cuerdas, área y CG original medidos y anotados',
      'Ala y cola simétricas, sin alabeos ni grietas (diedro positivo verificado)',
      'Tres planeos suaves y repetibles registrados en la Bitácora (L/D medido)',
      'Prueba de carga gradual (~45 g en el CG) superada sin flexión excesiva'
    ],
    gate: 'PUERTA 0: Si pica bruscamente, sube la nariz y cae, o gira siempre a un lado, ajústalo ahora. No compres ni cortes espuma hasta superar tres planeos limpios.'
  },
  {
    id: '1A',
    name: 'Radio y electrónica en mesa (sin hélice)',
    goal: 'Armar, configurar y poner a prueba el mando, el receptor y los servos sobre la mesa, lejos del avión.',
    lab: 'radio',
    why: 'En mesa es fácil detectar un cable invertido, un servo que zumba o una pérdida de señal sin arriesgar dedos ni romper el avión.',
    steps: [
      'Elige tu ruta de radio en la pestaña "¿Qué Radio Elegir?" (Ruta B Comercial FlySky 1S para volar fácil y seguro, o Ruta A DIY ESP32 para aprender electrónica y código).',
      'Si usas Ruta A DIY: activa "USB CDC On Boot" en Arduino IDE para el ESP32-C3, lee las MAC de ambas placas, cópialas cruzadas en TX.ino y RX.ino y verifica que el LED del RX responda.',
      'Conecta los dos microservos a la línea de batería 1S (con GND común al receptor, nunca al pin de 3.3 V lógico) y céntralos electrónicamente a 1500 µs antes de atornillar sus brazos.',
      'Simula emergencias SIN motor ni hélice: apaga el transmisor y comprueba que en menos de 0.25 s los servos van al centro, el gas cae a cero y NO se rearma solo al volver a encender.'
    ],
    checks: [
      'Polaridad de conectores 1S, tierra común y voltajes comprobados con multímetro',
      'Dos servos centrados a 1500 µs que se mueven suaves y sin zumbar en los topes',
      'Failsafe verificado con cronómetro/vista: corte inmediato al apagar el mando',
      'Bloqueo anti-rearme comprobado (exige bajar gas a cero y rearmar explícitamente)'
    ],
    gate: 'PUERTA 1A: Prohibido montar una hélice en mesa de electrónica. Si usas mando DIY, aún no está listo para volar hasta superar la prueba de alcance exterior.'
  },
  {
    id: '1B',
    name: 'Control mecánico: elevador y timón (planeo RC)',
    goal: 'Cortar superficies de cola, instalar bisagras, servos y varillas, y lograr un planeo dirigido a mano sin motor.',
    lab: 'mandos',
    why: 'Volarlo primero como "planeador radiocontrolado" lanzado a mano a 1 metro del pasto te enseña cómo responde el avión a velocidades lentas y sin el torque de la hélice.',
    steps: [
      'El adulto marca con regla el elevador (parte trasera del estabilizador horizontal, ~25–30% de su cuerda) y el timón vertical, cuidando no cortar el tubo o larguero principal.',
      'Corta un bisel en "V" de ~30° en el borde de bisagra para que la superficie pueda subir y bajar libremente, y únelo con cinta transparente de buena adherencia (bisagra flexible sin escalón).',
      'Fija los dos servos cerca del CG (bajo el ala o cabina, nunca en la cola) con pegamento foam-safe o silicón caliente moderado. Conecta varillas rígidas de alambre/carbono hasta los horns alineados sobre la línea de bisagra.',
      'Verifica sentidos parándote DETRÁS del avión: stick atrás → elevador SUBE; stick derecha → timón va a la DERECHA. Re-equilibra el CG con la batería y haz lanzamientos suaves sobre pasto alto.'
    ],
    checks: [
      'Bisagras flexibles sin juego lateral, horns firmes sobre el eje de giro y varillas sin pandeo',
      'Sentido de giro verificado desde atrás (atrás = elevador sube; derecha = timón derecha)',
      'Recorrido inicial suave (modo Entrenador ±40% o agujero interior del servo y exterior del horn)',
      'CG y balance lateral re-medidos; planeo recto controlado a baja altura sobre pasto'
    ],
    gate: 'PUERTA 1B: Si un servo zumba al final del recorrido, está forzado mecánicamente y agotará la batería causando un reinicio (brownout). Corrige la geometría antes de seguir.'
  },
  {
    id: '1C',
    name: 'Propulsión 1S, banco fijo y primer vuelo',
    goal: 'Instalar motor, etapa de potencia y batería, validar caída de tensión y alcance en tierra, y realizar el estreno.',
    lab: 'potencia',
    why: 'El motor añade peso adelante, vibración y picos de ~2–3 A que pueden tumbar el voltaje de una celda 1S pequeña si los cables o la batería no dan la talla.',
    steps: [
      'Monta el motor coreless 8520 en un soporte rígido en la nariz con ~2° de inclinación hacia abajo y ~2° a la derecha (down/right thrust) para evitar que encabrite al acelerar.',
      'En Ruta DIY suelda el diodo Schottky en antiparalelo, el capacitor cerámico 100 nF en motor y el capacitor C_bulk de 220 µF en el bus BAT+ tras el interruptor maestro. En Ruta FlySky conecta el micro-ESC 1S.',
      ' Con el avión sujeto firmemente en mesa y usando gafas de protección, acelera al máximo durante 15 s mientras mueves ambos servos: verifica que el voltaje no caiga de ~3.3 V ni se reinicie el receptor.',
      'En el campo despejado, haz la Prueba de Alcance (60–80 pasos caminando con el mando en distintas orientaciones). Lanza firme y horizontal CONTRA el viento con 60–70% de gas.'
    ],
    checks: [
      'Prueba estática con gafas superada: sin calentamiento excesivo ni reinicios por caída de tensión',
      'Centro de Gravedad ajustado al 25–28% de la CMA moviendo la batería (sin plomo innecesario)',
      'Prueba de alcance terrestre superada (≥60–80 m sin parpadeos ni cortes en ninguna orientación)',
      'Primer vuelo realizado en zona legal (reglas AFAC), sin viento fuerte y con supervisión adulta'
    ],
    gate: 'PUERTA 1C: Nunca lances hacia arriba al despegar: lanza nivelado hacia el horizonte contra el viento para que el ala gane velocidad sustentadora desde el primer metro.'
  },
  {
    id: '2',
    name: 'Etapa 2: Cuarto canal (alerones)',
    goal: 'Añadir control directo de alabeo en las alas solo cuando el avión de 3 canales ya vuela con total soltura.',
    lab: 'mandos',
    why: 'El timón gira apoyándose en el diedro del ala con cierto retraso; los alerones inclinan las alas de inmediato y permiten corregir rachas laterales con precisión.',
    steps: [
      'Comprueba que tu avión actual no supere ~13 g/dm² de carga alar tras sumar ~3.7 g extra del servo y varillaje de alerones.',
      'Marca alerones en la mitad exterior del borde de salida de cada ala (~20% de la cuerda), corta bisel y coloca bisagra de cinta.',
      'Instala un microservo central en la panza del ala con dos varillas simétricas: al mover el stick a la DERECHA, el alerón DERECHO debe SUBIR y el IZQUIERDO BAJAR.',
      'Revisa el balance lateral (que un ala no pese más que la otra) y estrena con recorridos reducidos (±35%).'
    ],
    checks: [
      'Ala rígida sin torsión tras cortar los alerones; bisagras y horns simétricos',
      'Sentido verificado desde atrás: alabeo derecha → alerón derecho SUBE, izquierdo BAJA',
      'Pico de corriente con 3 servos re-calculado en el simulador de Potencia',
      'Balance longitudinal (CG) y lateral verificados; vuelo coordinado estable'
    ],
    gate: 'PUERTA 2: Si tu planeador tiene mucho diedro (alas en "V" pronunciada), el timón ya genera buen alabeo y los alerones son completamente opcionales.'
  },
  {
    id: '3',
    name: 'Etapa 3: Sensores, IMU y estabilización',
    goal: 'Experimentar con el giroscopio/acelerómetro MPU6050, filtrado de vibraciones y lazo PID en banco.',
    lab: 'estab',
    why: 'Un sistema de control automático solo puede ayudar a un avión que YA es aerodinámica y mecánicamente sano; si el signo o el filtro fallan, provocará oscilaciones violentas.',
    steps: [
      'Conecta el módulo MPU6050 a 3.3 V en los pines unificados del ESP32-C3 (SDA = GPIO1, SCL = GPIO10) y carga IMU.ino.',
      'Comprueba en el Serial Plotter de Arduino que el filtro digital DLPF (44 Hz) esté activo: enciende el motor a medio gas en banco (con cuidado) y verifica que la señal de ángulo no enloquezca por vibración.',
      'Con el motor DESCONECTADO, inclina la nariz del avión hacia abajo: el elevador debe moverse automáticamente hacia ARRIBA para oponerse a la perturbación.',
      'Asegura siempre un canal/interruptor de Bypass Manual instantáneo en el mando para apagar la estabilización en cualquier momento.'
    ],
    checks: [
      'IMU montada firme cerca del CG, ejes alineados y filtro DLPF 44 Hz verificado',
      'Prueba de signo superada sin motor: la superficie siempre se opone a la inclinación',
      'Interruptor de retorno inmediato a modo 100% manual probado y funcional',
      'Nuevo CG medido y primeros ensayos con ganancias bajas sin oscilación'
    ],
    gate: 'PUERTA 3: Jamás copies ganancias PID de un simulador directo al vuelo real ni intentes estabilizar por software un avión con el CG atrasado.'
  }
];

const RC_ROUTES = [
  {
    id: 'comercial1s',
    tag: 'Recomendada para VOLAR seguro',
    tagClass: 'green',
    title: 'Ruta B · Radio Comercial 1S Inteligente (FlySky FS-i6X + Micro-RX FS2A)',
    costAvion: '$1,750 – $2,569 MXN',
    costRadio: '$1,375 – $1,679 MXN (radio + micro-RX + ESC + pilas)',
    massAvion: '44.0 g (¡3.4 g más ligero!)',
    range: '300 – 500+ m reales (salto de frecuencia AFHDS 2A)',
    servos: 'Sí: 4 canales PWM estándar (50 Hz) + trims, Dual-Rate y Expo en pantalla',
    goals: ['volar', 'reutilizar'],
    summary: 'Combina un transmisor real de aeromodelismo con un micro-receptor FS2A de apenas 0.9 g que funciona directo con LiPo 1S (3.3–10 V) y un micro-ESC brushed 1S de 1.2 g. Elimina el regulador Buck-Boost, ahorra peso en el avión, sirve en el simulador de PC (PicaSim) y te durará años para decenas de modelos.',
    watchout: '¡Truco clave! NO montes en el planeador pequeño el receptor grande FS-iA6B (~15 g, requiere ≥4.0 V) que viene en la caja de la FlySky: guárdalo para tu segundo avión más grande y usa el diminuto FS2A 4CH.'
  },
  {
    id: 'diy_esp32',
    tag: 'Recomendada para APRENDER ingeniería',
    tagClass: 'warn',
    title: 'Ruta A · Laboratorio DIY AeroLab (ESP32 TX + ESP32-C3 SuperMini RX)',
    costAvion: '$913 – $1,821 MXN ($833+ si ya tienes power bank)',
    costRadio: '~$453 – $676 MXN (2 placas ESP32 + joysticks + caja)',
    massAvion: '47.4 g',
    range: '40 – 80 m en línea de vista limpia (antena PCB Wi-Fi 2.4 GHz)',
    servos: 'Sí: 3–4 canales PWM + telemetría bidireccional VBAT + CRC16',
    goals: ['aprender', 'presupuesto'],
    summary: 'Construyes desde cero el transmisor y el receptor programando en C++/Arduino sobre protocolo ESP-NOW cifrado. Aprendes conversión ADC, modulación PWM de servos y motor, máquinas de estado de armado, failsafe, telemetría de batería e integración con IMU.',
    watchout: 'Sus joysticks tipo módulo Arduino tienen menos precisión mecánica que una radio comercial y su alcance RF es corto-medio: requiere superar estrictamente la prueba de alcance terrestre (60–80 m) y volar cerca en un parque muy despejado.'
  },
  {
    id: 'heli_3b',
    tag: 'NO apto para avión exterior · Útil en sala',
    tagClass: 'red',
    title: 'Caso Tiendas 3B · Helicóptero plástico ULTRAX RC ("Los Irrepetibles")',
    costAvion: '$129 – $199 MXN (solo juguete en sucursal física 3B)',
    costRadio: 'Incluido en empaque (usa 2 pilas AAA)',
    massAvion: 'No transferible a planeador con servos',
    range: '8 – 15 m interiores (IR se ciega al sol / RF de juguete muy corta)',
    servos: 'NO TIENE salidas de servo (solo drivers para micromotores con engranes)',
    goals: ['3b'],
    summary: 'Juguete coaxial de iniciación con batería interna 3.7 V USB, luces LED y giróscopo de guiñada para interiores. Es muy divertido en sala para que el niño practique suavidad en el dedo del gas y excelente para una "autopsia tecnológica" (ver celda LiPo 1S, tren de engranes y placa COB integrada).',
    watchout: '¿Por qué NO usarlo para motorizar nuestro planeador? 1) Su placa no genera pulsos PWM de 50 Hz para mover servos de elevador/timón; 2) Muchos mandos de 2×AAA usan luz infrarroja (al salir al sol del parque el sensor queda cegado al instante y pierdes el avión); 3) Sus micromotores están pensados para engranes reductores indoor, no para hélice directa contra brisa exterior.'
  },
  {
    id: 'donante_2ch',
    tag: 'Alternativa económica sin servos',
    tagClass: '',
    title: 'Ruta C · Avión de espuma donante 2 canales exterior (tipo FX-801 / Z50)',
    costAvion: '$380 – $680 MXN (listo para volar)',
    costRadio: 'Incluido (2.4 GHz propietario básico)',
    massAvion: '~35 – 42 g',
    range: '80 – 120 m al aire libre',
    servos: 'No: gira acelerando más el motor izquierdo o el derecho (empuje diferencial)',
    goals: ['presupuesto', 'volar'],
    summary: 'A diferencia del helicóptero indoor del 3B, estos aviones de espuma EPP sí traen enlace 2.4 GHz para exterior y dos motores con hélices aéreas. Si se rompe la espuma original, su placa y motores pueden trasplantarse a otro planeador ligero.',
    watchout: 'No tiene elevador ni timón móviles (sube acelerando y baja cortando gas), por lo que enseña mucho menos sobre superficies de control aerodinámico y no escala a 4 canales.'
  },
  {
    id: 'elrs_pro',
    tag: 'Escalable a drones y aviones grandes',
    tagClass: '',
    title: 'Ruta D · Estándar Abierto Moderno (RadioMaster Pocket ELRS 2.4 GHz)',
    costAvion: '$2,100 – $2,950 MXN',
    costRadio: '~$1,650 – $2,150 MXN (mando EdgeTX + receptor PWM ER4)',
    massAvion: '~47.5 g (requiere pequeño booster 5 V o batería 2S)',
    range: '>1,000 m con telemetría completa ExpressLRS',
    servos: 'Sí: 4–5 canales PWM de alta resolución',
    goals: ['reutilizar'],
    summary: 'El estándar abierto más potente hoy si planeas continuar hacia drones FPV o aeromodelos medianos/grandes con sistema operativo EdgeTX y gimbals de efecto Hall.',
    watchout: 'Para un micro-planeador 1S sub-50 g, casi todos los receptores PWM ELRS comerciales piden 4.5–8.4 V, añadiendo un pequeño elevador de voltaje y ~3 g más que el micro-receptor FS2A 1S de FlySky.'
  }
];

const ALTITUDE_PRESETS = [
  { label: 'Nivel del mar (0 m · 1.225)', rho: 1.225 },
  { label: 'Estándar Lab (~200 m · 1.20)', rho: 1.20 },
  { label: 'Bajío / GDL (~1,550 m · 1.05)', rho: 1.05 },
  { label: 'CDMX / Puebla (~2,240 m · 0.98)', rho: 0.98 },
  { label: 'Toluca (~2,660 m · 0.94)', rho: 0.94 }
];

const EXAMPLE_MEASURE = {
  span: 450,
  cr: 100,
  ct: 70,
  cma: 85,
  area: 3.825,
  mass: 20,
  origcg: 27,
  cabinMax: 55,
  notes: 'Ejemplo EPP 45 cm (raíz 100 mm, punta 70 mm)'
};

const BASE_PARTS_DIY = [
  ['Estructura espuma', 20.0, 27],
  ['Motor 8520 + hélice', 6.0, -60],
  ['Receptor (ESP32-C3 / FS2A)', 2.0, 20],
  ['Regulador Buck-Boost 3.3 V', 1.5, 20],
  ['Microservos x2', 3.4, 30],
  ['Driver MOSFET / Micro-ESC', 2.0, 0],
  ['Batería LiPo 1S 250 mAh', 7.0, 5],
  ['Switch maestro y cables', 1.5, 10],
  ['Varillas, horns y soporte', 4.0, 35],
  ['Alerones (servo + varillas Et. 2)', 0.0, 40],
  ['IMU MPU6050 y cables (Et. 3)', 0.0, 23],
  ['Accesorio / LED extra', 0.0, 15]
];

const BASE_BOM = [
  { stage: '1', name: 'ESP32 DevKit TX', qty: 1, lo: 199, hi: 199, g: 0, evidence: 'Precio publicado', url: 'https://www.steren.com.mx/placa-de-programacion-tipo-esp32.html?resenas=todas', note: 'Steren; mando en tierra (Ruta DIY)' },
  { stage: '1', name: 'Joystick ARD-358', qty: 2, lo: 29, hi: 29, g: 0, evidence: 'Precio publicado', url: 'https://www.steren.com.mx/joystick.html', note: 'Alimentar a 3.3 V; calibrar ADC' },
  { stage: '1', name: 'Potenciómetro 10 kΩ lineal', qty: 1, lo: 10, hi: 25, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=10k%20linear%20potentiometer', note: 'Gas sin resorte + pull-down 100k' },
  { stage: '1', name: 'Interruptor armado + Dual-Rate + caja + USB', qty: 1, lo: 35, hi: 85, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=toggle%20switch%20project%20box%20USB%20cable', note: 'Gabinete y controles del TX DIY' },
  { stage: '1', name: 'Power bank USB 5 V (si no se tiene)', qty: 1, lo: 80, hi: 180, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=5V%20USB%20power%20bank', note: 'Solo TX; poner $0 si ya tienes uno' },
  { stage: '1', name: 'ESP32-C3 SuperMini RX sin headers', qty: 1, lo: 86.16, hi: 129, g: 2.0, evidence: 'Precio publicado / peso est.', url: 'https://www.mercadolibre.com.mx/placa-de-desarrollo-esp32-c3-esp32-develop/p/MLM2063845204', note: 'Activar USB CDC On Boot; pinout unificado' },
  { stage: '1', name: 'Buck-boost 3.3 V ≥ 600 mA', qty: 1, lo: 45, hi: 190, g: 1.5, evidence: 'Estimación / ref. Pololu S7V8F3', url: 'https://www.pololu.com/product/2122/', note: 'Para ESP32-C3 en 1S; no usar AMS1117' },
  { stage: '1', name: 'Microservo 1S PA030120-01 o eq.', qty: 2, lo: 70, hi: 150, g: 1.7, evidence: 'Ficha 2.8–4.2 V', url: 'https://en.pz-servos.com/products_detail1/7.html', note: 'PWM 50 Hz 1000–2000 µs directo a 1S' },
  { stage: '1', name: 'Motor coreless 8520 1S + hélice emparejada', qty: 1, lo: 45, hi: 100, g: 6.0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=8520%20brushed%20motor%201S%20RC%20plane%20propeller', note: 'Conjunto con hélice aérea documentada' },
  { stage: '1', name: 'Hélices 65×30 mm y 75×35 mm, 2 palas (push-on 1 mm)', qty: 2, lo: 15, hi: 40, g: 0.6, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=8520%20coreless%20propeller%2065mm%2075mm', note: 'Probar en banco con báscula; cambiar D o paso cambia empuje y corriente' },
  { stage: '1', name: 'Hélice de repuesto idéntica', qty: 1, lo: 10, hi: 30, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=8520%20RC%20airplane%20propeller%20spare', note: 'Repuesto en caja de campo' },
  { stage: '1', name: 'Etapa MOSFET AO3400A + Schottky + C_bulk 220µF', qty: 1, lo: 25, hi: 65, g: 2.0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=AO3400A%20MOSFET%20SS34%20diode%20220uF%20capacitor', note: 'Driver motor 1S con filtro anti-brownout' },
  { stage: '1', name: 'LiPo 1S 250 mAh ≥25C alta descarga', qty: 1, lo: 65, hi: 140, g: 7.0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=1S%20250mAh%2025C%20LiPo%20RC%20airplane', note: 'Verificar polaridad real del conector' },
  { stage: '1', name: 'Cargador 1S 4.2 V (100–250 mA ≤1C)', qty: 1, lo: 45, hi: 100, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=1S%20lipo%20charger%20200mA%204.2V%20micro%20RC', note: 'Nunca usar cargador rápido de 1 A en 250 mAh' },
  { stage: '1', name: 'Conectores, switch maestro, cable 24–30 AWG', qty: 1, lo: 25, hi: 55, g: 1.5, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=JST%20PH%202.0%20connector%20silicone%20wire%2026AWG', note: 'Interruptor antes de todo el bus BAT+' },
  { stage: '1', name: 'Varillas, horns, cinta bisagra y foam-safe', qty: 1, lo: 45, hi: 85, g: 4.0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=micro%20rc%20plane%20control%20horns%20pushrods%20foam%20safe%20glue', note: 'Adhesivo seguro para espuma' },
  { stage: '1', name: 'Planeador espuma EPP 30–50 cm (si ya tienes, $0)', qty: 1, lo: 0, hi: 80, g: 20.0, evidence: 'Ejemplo 45 cm', url: 'https://www.aliexpress.com/wholesale?SearchText=48cm%20EPP%20throwing%20glider', note: 'Preferir espuma EPP flexible' },
  { stage: '2', name: 'Microservo 1S adicional (alerones)', qty: 1, lo: 70, hi: 150, g: 1.7, evidence: 'Estimación', url: 'https://en.pz-servos.com/products_detail1/7.html', note: 'Cuarto canal en Etapa 2' },
  { stage: '2', name: 'Varillaje y horns para alerones', qty: 1, lo: 25, hi: 55, g: 2.0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=micro%20RC%20plane%20linkage%20control%20horn', note: 'Revalidar CG y rigidez alar' },
  { stage: '3', name: 'IMU MPU6050 breakout ligero', qty: 1, lo: 30, hi: 80, g: 2.0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=MPU6050%20GY-521%20module', note: 'I²C 3.3 V en GPIO1/GPIO10 con DLPF 44 Hz' },
  { stage: '3', name: 'Placa ESP32-S3 para banco / avión mayor', qty: 1, lo: 120, hi: 250, g: 0, evidence: 'Estimación', url: 'https://madflight.com/Getting-Started/', note: 'Plataforma madflight en banco (no embarcada)' },
  { stage: '3', name: 'Cableado 30 AWG, divisor VBAT 100k/100k y espuma', qty: 1, lo: 25, hi: 60, g: 1.0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=silicone%20wire%2030AWG%20foam%20tape', note: 'Telemetría GPIO0 y aislamiento IMU' },
  { stage: '2', name: 'Varilla de acero 1.5 mm (torsión de alerones) + tubo guía', qty: 1, lo: 25, hi: 70, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=1.5mm%20steel%20wire%20rod%20ptfe%20tube', note: 'Torsión corta ≤80 mm; 1.5 mm ≈ 13.9 g/m' },
  { stage: '2', name: 'Alambre de acero 0.8–1.0 mm para varillaje (pushrods)', qty: 1, lo: 20, hi: 45, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=0.8mm%201mm%20music%20wire%20rc%20pushrod', note: '1.0 mm = 6.17 g/m; 0.8 mm = 3.95 g/m; pesa tus varillas' },
  { stage: '2', name: 'Bisagras de cinta/poliéster para alerones', qty: 1, lo: 15, hi: 40, g: 0.5, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=hinge%20tape%20foam%20rc%20plane', note: 'Superficie libre sin juego; sella con foam-safe' },
  { stage: 'Herramientas', name: 'Cautín Steren CAU-115A + estaño', qty: 1, lo: 199, hi: 199, g: 0, evidence: 'Precio publicado', url: 'https://www.steren.com.mx/cautin-economico-tipo-lapiz-de-35-watts-con-accesorios.html', note: 'Solo adulto con ventilación' },
  { stage: 'Herramientas', name: 'Multímetro digital', qty: 1, lo: 100, hi: 250, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=digital%20multimeter', note: 'Continuidad, tensión y corriente' },
  { stage: 'Herramientas', name: 'Báscula de bolsillo 0.01 g / 200 g para empuje y varillas', qty: 1, lo: 120, hi: 250, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=0.01g%20pocket%20scale%20200g', note: 'Medir empuje estático en gf y pesar alambres' },
  { stage: 'Herramientas', name: 'Báscula digital 0.1 g y regla', qty: 1, lo: 100, hi: 220, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=0.1g%20digital%20scale', note: 'Indispensable desde Fase 0' },
  { stage: 'Herramientas', name: 'Cutter, gafas protección y bolsa LiPo', qty: 1, lo: 100, hi: 250, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=precision%20hobby%20knife%20safety%20glasses%20lipo%20bag', note: 'Seguridad de corte, hélice y carga' },
  { stage: 'Alternativa RC', name: 'Radio FlySky FS-i6X 2.4 GHz AFHDS 2A', qty: 1, lo: 1150, hi: 1299, g: 0, evidence: 'Mercado MX', url: 'https://www.mercadolibre.com.mx/ofertas?q=flysky+fs-i6x', note: 'Guardar RX grande FS-iA6B para aviones 2S+' },
  { stage: 'Alternativa RC', name: 'Micro-receptor FS2A 4CH PWM (1S 3.3–10V)', qty: 1, lo: 120, hi: 190, g: 0.9, evidence: 'Mercado MX / AliExpress', url: 'https://www.aliexpress.com/wholesale?SearchText=FS2A%204CH%20AFHDS%202A%20receiver', note: 'Ultraligero 0.9 g; elimina el Buck-Boost' },
  { stage: 'Alternativa RC', name: 'Micro-ESC brushed 1S 5A', qty: 1, lo: 65, hi: 110, g: 1.2, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=1S%205A%20micro%20brushed%20ESC', note: 'Reemplaza etapa MOSFET discreta' },
  { stage: 'Alternativa RC', name: '4 pilas AA para mando FlySky', qty: 1, lo: 40, hi: 80, g: 0, evidence: 'Estimación', url: 'https://www.aliexpress.com/wholesale?SearchText=AA%20rechargeable%20batteries', note: 'Energía del transmisor comercial' },
  { stage: 'Juguete 3B', name: 'Helicóptero plástico Tiendas 3B (ULTRAX RC)', qty: 1, lo: 129, hi: 199, g: 0, evidence: 'Sucursal física 3B', url: 'https://www.tiendas3b.com/', note: 'NO apto como radio de avión exterior (sin servos / IR indoor); útil en sala o autopsia 1S' }
];

const PREFLIGHT_CHECKS = [
  'Estructura sana, alas sin torsión, bisagras firmes y horns sin holgura.',
  'Batería LiPo 1S sin hinchazón, cargada a ≤1C y sujeta con velcro/cinta para que no se mueva en vuelo.',
  'Centro de Gravedad (CG) en la marca validada (25–28% CMA) y alas niveladas lateralmente.',
  'Sentido de mandos comprobado DESDE ATRÁS: stick atrás = elevador sube; derecha = timón/alerón derecho sube.',
  'Failsafe comprobado hoy mismo: al apagar mando, el motor corta al instante y no se rearma solo.',
  'Prueba de alcance en tierra superada (≥60–80 m en Ruta DIY) sin pérdidas ni reinicios.',
  'Motor desarmado mientras se sujeta el avión; nadie delante ni en el plano de giro de la hélice.',
  'Parque amplio y legal (lejos de personas, cables, vialidades y aeropuertos según reglas AFAC), viento <10 km/h y lanzamiento nivelado CONTRA el viento.'
];

const VIDEOS_BEFORE = [
  ['https://www.youtube.com/watch?v=T15rrB_MYpQ', 'Centro de gravedad en aviones RC · Joyplanes RC', 'Español · Fase 0', 'Cómo equilibrar el avión y por qué un CG atrasado lo vuelve incontrolable.'],
  ['https://www.youtube.com/watch?v=XxrdhJanotw', 'Superficies de control explicadas · Joyplanes', 'Inglés (subtítulos) · Fase 1B', 'Visualización clara de elevador (cabeceo), timón (guiñada) y alerones (alabeo).'],
  ['https://www.rowlhouse.co.uk/PicaSim/', 'Simulador gratuito PicaSim (PC / móvil)', 'Entrenamiento previo', 'Practica lanzar y aterrizar hacia ti antes de arriesgar tu avión de espuma.']
];

const VIDEOS_BUILD = [
  ['https://www.youtube.com/watch?v=gRSilcB6eZ8', 'Conversión real de planeador de espuma de 48 cm · RC Channel DIY', 'Fase 1C · 3 canales', 'Observa colocación interna de varillas, peso real y diferencia entre versiones.'],
  ['https://www.youtube.com/watch?v=zY7Ge5mlNbE', 'Conversión de planeador de 48 cm con alerones · RC Channel DIY', 'Etapa 2 · 4 canales', 'Corte limpio de alerones, bisagras y varillaje central con un solo microservo.']
];

const TECH_REFS = [
  ['https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/four-forces-on-an-airplane/', 'NASA Glenn · Las cuatro fuerzas del vuelo', 'Aerodinámica', 'Fundamentos físicos de sustentación, peso, empuje y resistencia.'],
  ['https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/espnow.html', 'Espressif · Documentación oficial ESP-NOW', 'Firmware DIY', 'Protocolo sin conexión entre ESP32 y ESP32-C3 con cifrado CCMP.'],
  ['https://documentation.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32c3/schematic-checklist.html', 'Espressif · Guía de diseño de hardware ESP32-C3', 'Electrónica', 'Pines de strapping, USB nativo, ADC1 y requisitos de alimentación 3.3 V ≥500 mA.'],
  ['https://madflight.com/', 'madflight · Controlador de vuelo abierto', 'Etapa 3 avanzada', 'Siguiente escalón en ESP32-S3 / RP2040 para aviones mayores.']
];
