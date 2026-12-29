// AeroLab v0.4 - Transmisor de banco/campo experimental (ESP32 Dev Module)
// Arduino-ESP32 3.0.7. Incluye CRC16, sobremuestreo ADC, detección de cable suelto,
// Dual-Rates / Expo suave y recepción de telemetría VBAT desde el avión.
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <esp_random.h>

struct __attribute__((packed)) Packet {
  uint32_t magic;    // 0x41455234 ("AER4")
  uint32_t session;  // Sesión aleatoria por arranque
  uint32_t seq;      // Contador monotónico
  uint16_t gas;      // 0..1000
  uint16_t elev;     // 1000..2000 us
  uint16_t rud;      // 1000..2000 us
  uint16_t ail;      // 1000..2000 us
  uint8_t  flags;    // bit0: arm, bit1: highRate, bit2: sensorFault
  uint16_t crc16;    // CRC-16/CCITT-FALSE
};

struct __attribute__((packed)) TelemetryPacket {
  uint32_t magic;    // 0x54454C34 ("TEL4")
  uint32_t rxSeq;
  uint16_t vbatMv;
  uint8_t  state;    // bit0: rxArmed, bit1: lowBat
  uint16_t crc16;
};

// 1) Copia secrets.h.example -> secrets.h en Anexos_tecnicos/firmware/ para configurar
//    MAC y claves privadas sin subirlas a Git. Si no existe, compila con valores de banco.
#if __has_include("../secrets.h")
  #include "../secrets.h"
#elif __has_include("secrets.h")
  #include "secrets.h"
#endif

#ifndef AEROLAB_RX_MAC
  #define AEROLAB_RX_MAC {0, 0, 0, 0, 0, 0}
#endif
#ifndef AEROLAB_PMK
  #define AEROLAB_PMK {0xA1,0x22,0xC3,0x44,0x55,0x66,0x77,0x88,0x99,0xAA,0xBB,0xCC,0xDD,0xEE,0xF0,0x10}
#endif
#ifndef AEROLAB_LMK
  #define AEROLAB_LMK {0x19,0x28,0x37,0x46,0x55,0x64,0x73,0x82,0x91,0xA0,0xB1,0xC2,0xD3,0xE4,0xF5,0x06}
#endif

uint8_t peer[6] = AEROLAB_RX_MAC;
uint8_t pmk[16] = AEROLAB_PMK;
uint8_t lmk[16] = AEROLAB_LMK;

// Pines ADC1 en ESP32 clásico (alimentar potenciómetros a 3.3 V NUNCA a 5 V)
const int PINS[4] = {32, 33, 34, 35}; // 0:Gas, 1:Elevador, 2:Timón, 3:Alerón
const int PIN_ARM = 27;               // Interruptor a GND = solicitar armado
const int PIN_RATE = 26;              // Interruptor a GND = Dual-Rate alto (±75%), libre = Entrenador (±40%)

// Calibración ADC (ajustar midiendo tus joysticks reales a 3.3 V)
int mn[4]      = {180, 180, 180, 180};
int mid[4]     = {2048, 2048, 2048, 2048};
int mx[4]      = {3880, 3880, 3880, 3880};
int subtrim[4] = {0, 0, 0, 0}; // Ajuste fino en microsegundos (-80 a +80 us)

// Si activas resistencias serie/pull-down (10k serie + 220k pull-down en gas),
// pon ENABLE_WIRE_FAULT_CHECK = true para detectar cursor abierto cerca de 0 o 4095.
const bool ENABLE_WIRE_FAULT_CHECK = false;
const int FAULT_ADC_MIN = 20;
const int FAULT_ADC_MAX = 4075;

float filt[4] = {180, 2048, 2048, 2048};
uint32_t session = 0, seq = 0, lastSend = 0, lastLog = 0, lastTelemMs = 0;
bool ready = false, peerIsZero = true;
portMUX_TYPE telemMux = portMUX_INITIALIZER_UNLOCKED;
TelemetryPacket lastTelem = {};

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

int readOversampled(int pin) {
  int sum = 0;
  for (int i = 0; i < 4; i++) sum += analogRead(pin);
  return sum / 4;
}

uint16_t mapAxis(int k, float rawF, bool highRate) {
  int v = constrain(int(rawF + 0.5f), mn[k], mx[k]);
  if (k == 0) {
    return uint16_t(map(v, mn[0], mx[0], 0, 1000));
  }
  if (abs(v - mid[k]) < 45) return uint16_t(constrain(1500 + subtrim[k], 1000, 2000));
  float norm = (v < mid[k])
    ? -float(mid[k] - v) / float(max(1, mid[k] - mn[k]))
    :  float(v - mid[k]) / float(max(1, mx[k] - mid[k]));
  norm = constrain(norm, -1.0f, 1.0f);
  // Expo suave 25%: más precisión cerca del centro sin perder recorrido total
  float shaped = 0.75f * norm + 0.25f * norm * norm * norm;
  float spanUs = highRate ? 375.0f : 200.0f; // ±75% (1125..1875) o Entrenador ±40% (1300..1700)
  int us = int(1500.0f + shaped * spanUs) + subtrim[k];
  return uint16_t(constrain(us, 1000, 2000));
}

void onTelemetry(const esp_now_recv_info_t* info, const uint8_t* data, int len) {
  if (len != sizeof(TelemetryPacket) || memcmp(info->src_addr, peer, 6) != 0) return;
  TelemetryPacket t;
  memcpy(&t, data, sizeof(t));
  if (t.magic != 0x54454C34) return;
  if (crc16_ccitt((const uint8_t*)&t, sizeof(t) - sizeof(uint16_t)) != t.crc16) return;
  portENTER_CRITICAL(&telemMux);
  lastTelem = t;
  lastTelemMs = millis();
  portEXIT_CRITICAL(&telemMux);
}

void setup() {
  Serial.begin(115200);
  delay(400);
  pinMode(PIN_ARM, INPUT_PULLUP);
  pinMode(PIN_RATE, INPUT_PULLUP);
  analogReadResolution(12);
  for (int i = 0; i < 4; i++) filt[i] = readOversampled(PINS[i]);

  WiFi.mode(WIFI_STA);
  session = esp_random();
  for (int i = 0; i < 6; i++) if (peer[i] != 0) peerIsZero = false;

  if (esp_wifi_set_channel(6, WIFI_SECOND_CHAN_NONE) != ESP_OK) return;
  if (esp_now_init() != ESP_OK || esp_now_set_pmk(pmk) != ESP_OK) return;
  esp_now_register_recv_cb(onTelemetry);

  if (!peerIsZero) {
    esp_now_peer_info_t p = {};
    memcpy(p.peer_addr, peer, 6);
    memcpy(p.lmk, lmk, 16);
    p.channel = 6;
    p.ifidx = WIFI_IF_STA;
    p.encrypt = true;
    ready = (esp_now_add_peer(&p) == ESP_OK);
  }
  Serial.printf("AeroLab TX v0.4 | MAC local: %s | Listo: %d\n", WiFi.macAddress().c_str(), ready);
}

void loop() {
  uint32_t now = millis();
  if (!ready) {
    if (now - lastLog >= 2000) {
      lastLog = now;
      Serial.printf("[CONFIG] TX MAC=%s | Edita peer[] con la MAC del RX ESP32-C3\n", WiFi.macAddress().c_str());
    }
    delay(20);
    return;
  }

  if (now - lastSend < 20) return; // 50 Hz
  lastSend = now;

  int raw[4];
  bool fault = false;
  for (int i = 0; i < 4; i++) {
    raw[i] = readOversampled(PINS[i]);
    if (ENABLE_WIRE_FAULT_CHECK && (raw[i] < FAULT_ADC_MIN || raw[i] > FAULT_ADC_MAX)) fault = true;
    filt[i] = 0.65f * filt[i] + 0.35f * float(raw[i]);
  }

  bool highRate = (digitalRead(PIN_RATE) == LOW);
  bool armReq = (digitalRead(PIN_ARM) == LOW) && !fault;

  Packet pkt = {};
  pkt.magic = 0x41455234;
  pkt.session = session;
  pkt.seq = ++seq;
  pkt.gas = armReq ? mapAxis(0, filt[0], highRate) : 0;
  pkt.elev = mapAxis(1, filt[1], highRate);
  pkt.rud = mapAxis(2, filt[2], highRate);
  pkt.ail = mapAxis(3, filt[3], highRate);
  pkt.flags = (armReq ? 0x01 : 0x00) | (highRate ? 0x02 : 0x00) | (fault ? 0x04 : 0x00);
  pkt.crc16 = crc16_ccitt((const uint8_t*)&pkt, sizeof(pkt) - sizeof(uint16_t));

  esp_now_send(peer, (const uint8_t*)&pkt, sizeof(pkt));

  if (now - lastLog >= 250) {
    lastLog = now;
    TelemetryPacket t;
    uint32_t tAge;
    portENTER_CRITICAL(&telemMux);
    t = lastTelem;
    tAge = now - lastTelemMs;
    portEXIT_CRITICAL(&telemMux);

    Serial.printf("ADC[%d,%d,%d,%d] gas=%u arm=%d rate=%s fault=%d",
                  raw[0], raw[1], raw[2], raw[3], pkt.gas, armReq, highRate ? "75%" : "40%", fault);
    if (lastTelemMs > 0 && tAge < 1000) {
      Serial.printf(" | RX_ARM=%d VBAT=%.2fV%s",
                    (t.state & 1), t.vbatMv / 1000.0f, (t.state & 2) ? " [BAT BAJA!]" : "");
    }
    Serial.println();
  }
}
