// AeroLab - banco, no vuelo. Arduino-ESP32 3.0.7, ESP32 Dev Module.
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <esp_random.h>
struct __attribute__((packed)) Packet {uint32_t magic, session, seq; uint16_t gas, elev, rud, ail; uint8_t arm;};
// REEMPLAZAR con MAC de RX y claves privadas identicas en ambos sketches.
uint8_t peer[]={0,0,0,0,0,0};
uint8_t pmk[16]={0xA1,0x22,0xC3,0x44,0x55,0x66,0x77,0x88,0x99,0xAA,0xBB,0xCC,0xDD,0xEE,0xF0,0x10};
uint8_t lmk[16]={0x19,0x28,0x37,0x46,0x55,0x64,0x73,0x82,0x91,0xA0,0xB1,0xC2,0xD3,0xE4,0xF5,0x06};
const int pins[]={32,33,34,35}; // ADC1, 3.3 V max
// Sustituir tras calibrar el ADC. Gas: min -> max. Ejes: min/centro/max.
int mn[]={150,150,150,150}, mid[]={2048,2048,2048,2048}, mx[]={3900,3900,3900,3900};
const int ARM=27; uint32_t session, seq=0; bool ready=false; uint32_t last=0, logT=0;
uint16_t axis(int k,int raw){
 int v=constrain(raw,mn[k],mx[k]);
 if(k==0)return map(v,mn[k],mx[k],0,1000);
 if(abs(v-mid[k])<50)return 1500;
 return v<mid[k]?map(v,mn[k],mid[k],1000,1500):map(v,mid[k],mx[k],1500,2000);
}
void setup(){
 Serial.begin(115200); pinMode(ARM,INPUT_PULLUP); analogReadResolution(12); WiFi.mode(WIFI_STA);
 Serial.println(WiFi.macAddress()); session=esp_random();
 if(esp_wifi_set_channel(6,WIFI_SECOND_CHAN_NONE)!=ESP_OK)return;
 if(esp_now_init()!=ESP_OK)return;
 if(esp_now_set_pmk(pmk)!=ESP_OK)return;
 esp_now_peer_info_t p={}; memcpy(p.peer_addr,peer,6); memcpy(p.lmk,lmk,16); p.channel=6; p.ifidx=WIFI_IF_STA; p.encrypt=true;
 ready=esp_now_add_peer(&p)==ESP_OK;
 Serial.println(ready?"TX listo banco":"Editar MAC/clave; error peer");
}
void loop(){
 if(!ready){delay(100);return;} uint32_t now=millis();if(now-last<20)return;last=now;
 int r[4];for(int i=0;i<4;i++)r[i]=analogRead(pins[i]);
 Packet p={0x4145524F,session,++seq,axis(0,r[0]),axis(1,r[1]),axis(2,r[2]),axis(3,r[3]),uint8_t(digitalRead(ARM)==LOW)};
 if(!p.arm)p.gas=0;
 esp_now_send(peer,(uint8_t*)&p,sizeof(p));
 if(now-logT>=250){logT=now;Serial.printf("ADC %d %d %d %d / gas %u armado %u\n",r[0],r[1],r[2],r[3],p.gas,p.arm);}
}
