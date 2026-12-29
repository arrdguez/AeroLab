"""Genera SVG de circuitos; requiere schemdraw==0.23. No es PCB ni netlist."""
from pathlib import Path
import schemdraw
import schemdraw.elements as e
OUT = Path(__file__).resolve().parent

def save(d, name):
    d.save(str(OUT / (name + '.svg')))

# LED de prueba: usar un GPIO libre, 3.3 V, LED rojo de baja corriente.
d = schemdraw.Drawing(show=False)
d += e.Dot(open=True).at((0,0)).label('GPIO 3.3 V',loc='left')
d += e.Resistor().right().label('330 ohm')
d += e.LED().down().label('LED rojo')
d += e.Ground()
save(d, '04_led')

# Divisor: conectar solo si la placa esta alimentada; no inyectar tension con placa apagada.
d = schemdraw.Drawing(show=False)
d += e.Dot(open=True).at((0,0)).label('BAT+ 1S',loc='left')
d += e.Resistor().down().label('R1 100k 1%')
d += e.Dot()
node = d.here
d += e.Resistor().down().label('R2 100k 1%')
bottom = d.here
d += e.Ground()
d += e.Line().at(node).right().length(3)
d += e.Dot()
branch = d.here
d += e.Line().right().length(1.7)
d += e.Dot(open=True).label('ADC1',loc='right')
d += e.Capacitor().at(branch).down().toy(bottom).label('100 nF')
d += e.Ground()
save(d, '05_divisor')

# Motor brushed: terminales nombrados; confirmar pinout fisico del transistor.
d = schemdraw.Drawing(show=False)
q = d.add(e.NFet().at((0,0)).label('Q1 NMOS',loc='bottom'))
d += e.Line().at(q.source).down().length(1)
d += e.Ground()
d += e.Line().at(q.drain).up().length(1)
sw = d.here
d += e.Dot()
d += e.Motor().up().length(2.5).label('M1 1S')
plus = d.here
d += e.Dot()
d += e.Line().up().length(.7)
d += e.Dot(open=True).label('BAT+',loc='top')
# Diodo en antiparalelo: anodo en nodo de conmutacion, catodo en BAT+.
x = sw[0]-2.8
d += e.Line().at(sw).to((x,sw[1]))
d += e.Diode().up().toy(plus).label('D1 Schottky')
d += e.Line().to(plus)
# Supresion de ruido del motor: C1 en paralelo, rama a la izquierda del diodo.
x2 = x-2.8
d += e.Line().at(sw).to((x2,sw[1]))
d += e.Capacitor().up().toy(plus).label('C1 100 nF')
d += e.Line().to(plus)
# Gate a la derecha en NFet por defecto; pull-down en el nodo de puerta.
d += e.Line().at(q.gate).right().length(1.2)
g = d.here
d += e.Dot()
d += e.Resistor().right().label('Rg 100 ohm')
d += e.Dot(open=True).label('PWM GPIO',loc='right')
d += e.Resistor().at(g).down().label('Rpd 100k')
d += e.Ground()
save(d, '06_motor_brushed')
