// Demo de sensor independiente; ESP32 Dev Module + MPU6050 a 3.3 V.
// No conecta servos ni motor. Monitor serie 115200; Plotter serie para gráficas.
#include <Wire.h>
#include <math.h>
const int ADDR=0x68; float bx=0,by=0,roll=0,pitch=0;uint32_t prev;
bool getRaw(int16_t *v){Wire.beginTransmission(ADDR);Wire.write(0x3B);if(Wire.endTransmission(false))return false;if(Wire.requestFrom(ADDR,14)!=14)return false;for(int i=0;i<7;i++){uint8_t h=Wire.read(),l=Wire.read();v[i]=int16_t((uint16_t(h)<<8)|l);}return true;}
void setup(){Serial.begin(115200);Wire.begin(21,22);Wire.beginTransmission(ADDR);Wire.write(0x6B);Wire.write(0);if(Wire.endTransmission()){Serial.println("IMU no encontrada");while(true)delay(1000);}delay(200);
 int16_t v[7];int n=0;while(n<300){if(getRaw(v)){bx+=v[4]/131.0f;by+=v[5]/131.0f;n++;}delay(5);}bx/=n;by/=n;prev=micros();}
void loop(){int16_t v[7];if(!getRaw(v)){delay(10);return;}uint32_t now=micros();float dt=(now-prev)*1e-6f;prev=now;
 float ax=v[0],ay=v[1],az=v[2],ra=atan2f(ay,az)*180/PI,pa=atan2f(-ax,sqrtf(ay*ay+az*az))*180/PI;
 if(dt>0.05f){roll=ra;pitch=pa;}else{float alpha=0.5f/(0.5f+dt);roll=alpha*(roll+(v[4]/131.0f-bx)*dt)+(1-alpha)*ra;pitch=alpha*(pitch+(v[5]/131.0f-by)*dt)+(1-alpha)*pa;}
 Serial.printf("roll:%.2f,pitch:%.2f\n",roll,pitch);delay(10);}
