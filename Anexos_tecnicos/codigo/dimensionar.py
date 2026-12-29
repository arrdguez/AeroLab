"""Calculadora de dimensionamiento preliminar; datos de referencia, no medidos."""
import argparse, math
p=argparse.ArgumentParser(description=__doc__)
for n,v in [('masa',47.4),('area',3.825),('clmax',.8),('rho',1.225),('motor',2),('servos',2),('servo-pico',.25),('logic-pico',.5),('vbat',3.3),('eta',.85),('extra',.01),('mah',250),('media',1.4),('fraccion',.8),('margen',1.25),('resistencia',.1)]:
    p.add_argument('--'+n,type=float,default=v)
a=p.parse_args()
if min(a.masa,a.area,a.clmax,a.rho,a.vbat,a.eta,a.mah,a.media,a.fraccion,a.margen)<=0 or max(a.eta,a.fraccion)>1 or min(a.motor,a.servos,a.servo_pico,a.logic_pico,a.extra,a.resistencia)<0 or a.margen<1: p.error('Entradas fuera del dominio fisico')
w=a.masa/1000*9.81
ip=a.motor+a.servos*a.servo_pico+3.3*a.logic_pico/(a.vbat*a.eta)+a.extra
print(f'Peso: {w:.3f} N; carga alar: {a.masa/a.area:.2f} g/dm2')
print(f'Empuje orientativo: {a.masa*.5:.2f}-{a.masa*.8:.2f} gf')
print(f'Velocidad de perdida (modelo): {math.sqrt(2*w/(a.rho*a.area*.01*a.clmax)):.2f} m/s')
print(f'Pico estimado bateria: {ip:.3f} A; con margen: {ip*a.margen:.3f} A')
print(f'C minimo de diseno: {ip*a.margen/(a.mah/1000):.2f} C')
print(f'Autonomia estimada: {60*a.mah/1000*a.fraccion/a.media:.2f} min')
print(f'Caida de tension bateria+cables: {ip*a.resistencia:.3f} V')
