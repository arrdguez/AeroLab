// AeroLab v0.4 - Receptor ESP32-C3 SuperMini con Pinout Unificado (Etapas 1 a 3)
// Arduino-ESP32 3.0.7, placa "ESP32C3 Dev Module" con "USB CDC On Boot: Enabled".
// Mapa de pines libre de conflictos con strapping (GPIO2/8/9) y USB nativo (GPIO18/19):
//   GPIO0  = ADC1_CH0 divisor VBAT (100k/100k + 100nF tras interruptor maestro)
//   GPIO1  = I2C SDA (reservado para MPU6050 en Etapa 3)
//   GPIO3  = PWM Motor brushed 10 kHz (con Rpd 100k externo a GND)
//   GPIO4  = LED externo de estado (330 ohm a GND)
//   GPIO5  = PWM Servo Elevador (50 Hz)
//   GPIO6  = PWM Servo Timón (50 Hz)
//   GPIO7  = PWM Servo Alerones (50 Hz, Etapa 2)
//   GPIO10 = I2C SCL (reservado para MPU6050 en Etapa 3)
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>

struct __attribute__((packed)) Packet {
  uint32_t magic;    // 0x41455234 ("AER4")
  uint32_t session;
  uint32_t seq;
  uint16_t gas;      // 0..1000
  uint16_t elev;     // 1000..2000 us
  uint16_t rud;      // 1000..2000 us
  uint16_t ail;      // 1000..2000 us
  uint8_t  flags;    // bit0: arm, bit1: highRate, bit2: sensorFault
  uint16_t crc16;
};

struct __attribute__((packed)) TelemetryPacket {
  uint32_t magic;    // 0x54454C34 ("TEL4")
  uint32_t rxSeq;
  uint16_t vbatMv;
  uint8_t  state;    // bit0: armed, bit1: lowBat
  uint16_t crc16;
};

// 1) Copia secrets.h.example -> secrets.h en Anexos_tecnicos/firmware/ para configurar
//    MAC y claves privadas sin subirlas a Git. Si no existe, compila con valores de banco.
#if __has_include("../secrets.h")
  #include "../secrets.h"
#elif __has_include("secrets.h")
  #include "secrets.h"
#endif

#ifndef AEROLAB_TX_MAC
  #define AEROLAB_TX_MAC {0, 0, 0, 0, 0, 0}
#endif
#ifndef AEROLAB_PMK
  #define AEROLAB_PMK {0xA1,0x22,0xC3,0x44,0x55,0x66,0x77,0x88,0x99,0xAA,0xBB,0xCC,0xDD,0xEE,0xF0,0x10}
#endif
#ifndef AEROLAB_LMK
  #define AEROLAB_LMK {0x19,0x28,0x37,0x46,0x55,0x64,0x73,0x82,0x91,0xA0,0xB1,0xC2,0xD3,0xE4,0xF5,0x06}
#endif

uint8_t peer[6] = AEROLAB_TX_MAC;
uint8_t pmk[16] = AEROLAB_PMK;
uint8_t lmk[16] = AEROLAB_LMK;

const int PIN_VBAT  = 0;
const int PIN_MOTOR = 3;
const int PIN_LED   = 4;
const int PIN_ELEV  = 5;
const int PIN_RUD   = 6;
const int PIN_AIL   = 7;

// Por seguridad en Fase 1A (mesa), la salida de motor inicia deshabilitada.
// Cámbiala a true SOLO en Fase 1C con bancada fija, gafas y sin personas en el plano de hélice.
const bool ENABLE_MOTOR_OUTPUT = false;
const bool ENABLE_VBAT_ADC     = true;
const uint16_t LOW_BAT_MV          = 3450; // Alerta de crucero en 1S (con persistencia temporal)
const uint32_t LOW_BAT_PERSIST_MS  = 1500; // Ignora caídas breves (<1.5 s) por acelerones de 3.1 A
const uint32_t FAILSAFE_MS         = 200;

portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
Packet pending = {};
bool fresh = false;

uint32_t lastGood = 0, session = 0, seq = 0, lastLog = 0, lastTelem = 0, lowBatSince = 0;
uint8_t goodStreak = 0;
bool seen = false, armed = false, allowArm = false, ready = false, peerIsZero = true;
const char* initDiag = "OK";
float vbatFiltMv = 3700.0f;

uint16_t crc16_ccitt(const uint8_t* data, size_t len) {
  uint16_t crc = 0xFFFF;
  for (size_t i = 0; i < len; i++) {
    crc ^= uint16_t(data[i]) << 8;
    for (uint8_t b = 0; b < 8; b++) {
      crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : (crc << 1);
    }
  }
  return crc;
}

void writeServoUs(int pin, int us) {
  int clamped = constrain(us, 1000, 2000);
  ledcWrite(pin, uint32_t(clamped) * 16384 / 20000);
}

void applySafeOutputs() {
  ledcWrite(PIN_MOTOR, 0);
  writeServoUs(PIN_ELEV, 1500);
  writeServoUs(PIN_RUD, 1500);
  writeServoUs(PIN_AIL, 1500);
}

void onReceive(const esp_now_recv_info_t* info, const uint8_t* data, int len) {
  if (len != sizeof(Packet) || memcmp(info->src_addr, peer, 6) != 0) return;
  Packet p;
  memcpy(&p, data, sizeof(p));
  if (p.magic != 0x41455234) return;
  if (crc16_ccitt((const uint8_t*)&p, sizeof(p) - sizeof(uint16_t)) != p.crc16) return;
  if (p.gas > 1000 || p.elev < 1000 || p.elev > 2000 || p.rud < 1000 || p.rud > 2000 || p.ail < 1000 || p.ail > 2000) return;
  portENTER_CRITICAL(&mux);
  pending = p;
  fresh = true;
  portEXIT_CRITICAL(&mux);
}

uint16_t sampleVbatMv() {
  if (!ENABLE_VBAT_ADC) return 0;
  // Divisor 100k / 100k => VBAT = 2 * V_GPIO0
  uint32_t mv = analogReadMilliVolts(PIN_VBAT) * 2;
  if (mv < 1500) return 0; // Divisor no conectado
  vbatFiltMv = 0.85f * vbatFiltMv + 0.15f * float(mv);
  return uint16_t(vbatFiltMv + 0.5f);
}

void setup() {
  Serial.begin(115200);
  delay(600); // Permite enumeración de USB CDC nativo en ESP32-C3 SuperMini

  pinMode(PIN_MOTOR, OUTPUT);
  digitalWrite(PIN_MOTOR, LOW);
  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_LED, LOW);

  if (ENABLE_VBAT_ADC) {
    analogReadResolution(12);
    analogSetPinAttenuation(PIN_VBAT, ADC_11db);
  }

  bool pwmOk = ledcAttach(PIN_MOTOR, 10000, 8);
  pwmOk = ledcAttach(PIN_ELEV, 50, 14) && pwmOk;
  pwmOk = ledcAttach(PIN_RUD, 50, 14) && pwmOk;
  pwmOk = ledcAttach(PIN_AIL, 50, 14) && pwmOk;
  applySafeOutputs();

  WiFi.mode(WIFI_STA);
  for (int i = 0; i < 6; i++) if (peer[i] != 0) peerIsZero = false;
  if (!pwmOk) {
    initDiag = "ERROR: Fallo en ledcAttach PWM";
    Serial.printf("AeroLab RX v0.4 | %s\n", initDiag);
    return;
  }
  if (esp_wifi_set_channel(6, WIFI_SECOND_CHAN_NONE) != ESP_OK) {
    initDiag = "ERROR: Fallo en esp_wifi_set_channel(6)";
    Serial.printf("AeroLab RX v0.4 | %s\n", initDiag);
    return;
  }
  if (esp_now_init() != ESP_OK || esp_now_set_pmk(pmk) != ESP_OK) {
    initDiag = "ERROR: Fallo en esp_now_init/pmk";
    Serial.printf("AeroLab RX v0.4 | %s\n", initDiag);
    return;
  }

  if (!peerIsZero) {
    esp_now_peer_info_t p = {};
    memcpy(p.peer_addr, peer, 6);
    memcpy(p.lmk, lmk, 16);
    p.channel = 6;
    p.ifidx = WIFI_IF_STA;
    p.encrypt = true;
    if (esp_now_add_peer(&p) == ESP_OK) {
      ready = (esp_now_register_recv_cb(onReceive) == ESP_OK);
      if (!ready) initDiag = "ERROR: Fallo en esp_now_register_recv_cb";
    } else {
      initDiag = "ERROR: Fallo en esp_now_add_peer";
    }
  } else {
    initDiag = "Configura AEROLAB_TX_MAC en secrets.h";
  }
  Serial.printf("AeroLab RX v0.4 | MAC local: %s | Listo: %d (%s)\n", WiFi.macAddress().c_str(), ready, initDiag);
}

void loop() {
  uint32_t now = millis();

  // Si aún no está listo (MAC en ceros o error de periférico), reporta diagnóstico cada 2 s
  if (!ready) {
    applySafeOutputs();
    digitalWrite(PIN_LED, (now / 800) % 2);
    if (now - lastLog >= 2000) {
      lastLog = now;
      Serial.printf("[DIAG] RX ESP32-C3 MAC=%s | Estado: %s\n", WiFi.macAddress().c_str(), initDiag);
    }
    delay(15);
    return;
  }

  // Failsafe por pérdida de enlace (>200 ms sin paquete válido)
  bool linkActive = seen && (now - lastGood <= FAILSAFE_MS);
  if (!linkActive) {
    armed = false;
    allowArm = false;
    goodStreak = 0;
    applySafeOutputs();
  }

  Packet p;
  bool got = false;
  portENTER_CRITICAL(&mux);
  if (fresh) { p = pending; fresh = false; got = true; }
  portEXIT_CRITICAL(&mux);

  if (got) {
    if (!seen || p.session != session) {
      session = p.session;
      seq = 0;
      armed = false;
      allowArm = false;
      goodStreak = 0;
      seen = true;
      applySafeOutputs();
    }
    if (int32_t(p.seq - seq) > 0) {
      seq = p.seq;
      lastGood = now;
      linkActive = true;
      if (goodStreak < 10) goodStreak++;

      bool txArmSwitch = (p.flags & 0x01) != 0;
      bool txFault     = (p.flags & 0x04) != 0;

      // Exigimos al menos 3 paquetes consecutivos sanos antes de habilitar armado
      if (txFault || !txArmSwitch) {
        armed = false;
        if (!txFault && goodStreak >= 3) allowArm = true;
      } else if (!armed) {
        if (allowArm && goodStreak >= 3 && p.gas <= 30) armed = true;
        allowArm = false;
      }

      if (armed) {
        writeServoUs(PIN_ELEV, p.elev);
        writeServoUs(PIN_RUD, p.rud);
        writeServoUs(PIN_AIL, p.ail);
        uint32_t duty = ENABLE_MOTOR_OUTPUT ? (uint32_t(p.gas) * 255 / 1000) : 0;
        ledcWrite(PIN_MOTOR, duty);
      } else {
        applySafeOutputs();
      }
    }
  }

  uint16_t vbatMv = sampleVbatMv();
  if (vbatMv > 0 && vbatMv < LOW_BAT_MV) {
    if (lowBatSince == 0) lowBatSince = now;
  } else {
    lowBatSince = 0;
  }
  bool lowBat = (lowBatSince != 0) && (now - lowBatSince >= LOW_BAT_PERSIST_MS);

  // Patrón visual en PIN_LED: fijo = armado OK; rápido = batería baja; corto = enlace desarmado
  if (armed && !lowBat) {
    digitalWrite(PIN_LED, HIGH);
  } else if (lowBat) {
    digitalWrite(PIN_LED, (now / 100) % 2);
  } else if (linkActive) {
    digitalWrite(PIN_LED, (now % 1000) < 120 ? HIGH : LOW);
  } else {
    digitalWrite(PIN_LED, LOW);
  }

  // Telemetría bidireccional hacia el TX (4 Hz)
  if (linkActive && (now - lastTelem >= 250)) {
    lastTelem = now;
    TelemetryPacket t = {};
    t.magic = 0x54454C34;
    t.rxSeq = seq;
    t.vbatMv = vbatMv;
    t.state = (armed ? 0x01 : 0x00) | (lowBat ? 0x02 : 0x00);
    t.crc16 = crc16_ccitt((const uint8_t*)&t, sizeof(t) - sizeof(uint16_t));
    esp_now_send(peer, (const uint8_t*)&t, sizeof(t));
  }

  if (now - lastLog >= 250) {
    lastLog = now;
    Serial.printf("enlace=%d armado=%d motorPWM=%d vbat=%umV\n", linkActive, armed, ENABLE_MOTOR_OUTPUT, vbatMv);
  }
  delay(1);
}
