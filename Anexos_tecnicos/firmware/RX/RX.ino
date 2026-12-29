// AeroLab - banco, NO vuelo. Arduino-ESP32 3.0.7, ESP32C3 Dev Module.
// GPIO4: LED + 330 ohm a GND. No conectar motor en las primeras pruebas.
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
struct __attribute__((packed)) Packet {uint32_t magic,session,seq;uint16_t gas,elev,rud,ail;uint8_t arm;};
uint8_t peer[]={0,0,0,0,0,0}; // MAC TX
uint8_t pmk[16]={0xA1,0x22,0xC3,0x44,0x55,0x66,0x77,0x88,0x99,0xAA,0xBB,0xCC,0xDD,0xEE,0xF0,0x10};
uint8_t lmk[16]={0x19,0x28,0x37,0x46,0x55,0x64,0x73,0x82,0x91,0xA0,0xB1,0xC2,0xD3,0xE4,0xF5,0x06};
const int MOTOR=4, E=5, R=6, A=7; const bool ENABLE_MOTOR_PWM=false; // LED test: change true only for LED
portMUX_TYPE mux=portMUX_INITIALIZER_UNLOCKED; Packet pending={}; bool fresh=false;
uint32_t lastGood=0,session=0,seq=0;bool seen=false,armed=false,allowArm=false,ready=false;
void servo(int pin,int us){ledcWrite(pin,uint32_t(us)*16384/20000);}
void safe(){ledcWrite(MOTOR,0);servo(E,1500);servo(R,1500);servo(A,1500);}
void receive(const esp_now_recv_info_t* info,const uint8_t* data,int len){
 if(len!=sizeof(Packet)||memcmp(info->src_addr,peer,6))return;Packet p;memcpy(&p,data,sizeof(p));
 if(p.magic!=0x4145524F||p.arm>1||p.gas>1000||p.elev<1000||p.elev>2000||p.rud<1000||p.rud>2000||p.ail<1000||p.ail>2000)return;
 portENTER_CRITICAL(&mux);pending=p;fresh=true;portEXIT_CRITICAL(&mux);
}
void setup(){
 Serial.begin(115200);pinMode(MOTOR,OUTPUT);digitalWrite(MOTOR,LOW);
 bool ok=ledcAttach(MOTOR,10000,8);ok=ledcAttach(E,50,14)&&ok;ok=ledcAttach(R,50,14)&&ok;ok=ledcAttach(A,50,14)&&ok;
 safe(); WiFi.mode(WIFI_STA);Serial.println(WiFi.macAddress()); if(!ok)return;
 if(esp_wifi_set_channel(6,WIFI_SECOND_CHAN_NONE)!=ESP_OK)return;
 if(esp_now_init()!=ESP_OK||esp_now_set_pmk(pmk)!=ESP_OK)return;
 esp_now_peer_info_t p={};memcpy(p.peer_addr,peer,6);memcpy(p.lmk,lmk,16);p.channel=6;p.ifidx=WIFI_IF_STA;p.encrypt=true;
 if(esp_now_add_peer(&p)!=ESP_OK)return;
 ready=esp_now_register_recv_cb(receive)==ESP_OK;
}
void loop(){
 uint32_t now=millis();if(!ready){safe();delay(10);return;}
 if(!seen||now-lastGood>200){armed=false;allowArm=false;safe();}
 Packet p;bool got=false;portENTER_CRITICAL(&mux);if(fresh){p=pending;fresh=false;got=true;}portEXIT_CRITICAL(&mux);
 if(got){
  if(!seen||p.session!=session){session=p.session;seq=0;armed=false;allowArm=false;seen=true;safe();}
  if(int32_t(p.seq-seq)>0){seq=p.seq;lastGood=now;
   if(!p.arm){armed=false;allowArm=true;}
   else if(!armed){if(allowArm&&p.gas<=30)armed=true;allowArm=false;}
   // Servos stay neutral until armed; limited initial throw. Motor output disabled by default.
   if(armed){servo(E,constrain(p.elev,1300,1700));servo(R,constrain(p.rud,1300,1700));servo(A,constrain(p.ail,1300,1700));ledcWrite(MOTOR,ENABLE_MOTOR_PWM?uint32_t(p.gas)*255/1000:0);}
   else safe();
  }
 }
 static uint32_t logT=0;if(now-logT>=250){logT=now;Serial.printf("enlace=%d armado=%d\n",seen&&now-lastGood<=200,armed);}
 delay(1);
}
